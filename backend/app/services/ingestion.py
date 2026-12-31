"""Document parsing — Phase 1 text formats; Phase 2 full pipeline."""

from __future__ import annotations

import csv
import io
import json
from typing import Any


SUPPORTED_TEXT = {".txt", ".md", ".csv", ".json", ".log"}
SUPPORTED_BINARY = {".pdf", ".docx", ".pptx", ".xlsx", ".png", ".jpg", ".jpeg", ".webp"}


def _table_rows(table):
    for row in table.rows:
        cells = [cell.text.strip() for cell in row.cells]
        if any(cells):
            yield " | ".join(cells)


def _slide_text(shapes):
    for shape in shapes:
        if shape.has_text_frame and shape.text.strip():
            yield shape.text.strip()
        elif shape.has_table:
            yield from _table_rows(shape.table)
        elif hasattr(shape, "shapes"):
            yield from _slide_text(shape.shapes)


def detect_file_type(file_name: str) -> str:
    ext = ("." + file_name.rsplit(".", 1)[-1].lower()) if "." in file_name else ""
    if ext in SUPPORTED_TEXT:
        return ext.lstrip(".")
    if ext == ".pdf":
        return "pdf"
    if ext == ".docx":
        return "docx"
    if ext == ".pptx":
        return "pptx"
    if ext in {".xlsx", ".xls"}:
        return "xlsx"
    if ext in {".png", ".jpg", ".jpeg", ".webp"}:
        return "image"
    return "unknown"


def extract_text(file_bytes: bytes, file_name: str) -> tuple[str, dict[str, Any]]:
    """Parse document text. Returns (text, metadata)."""
    ext = ("." + file_name.rsplit(".", 1)[-1].lower()) if "." in file_name else ""
    meta: dict[str, Any] = {"file_name": file_name, "parser": "native"}

    if ext in {".txt", ".md", ".log"}:
        text = file_bytes.decode("utf-8", errors="replace")
        meta["word_count"] = len(text.split())
        return text, meta

    if ext == ".json":
        data = json.loads(file_bytes.decode("utf-8", errors="replace"))
        text = json.dumps(data, indent=2)[:50000]
        meta["word_count"] = len(text.split())
        return text, meta

    if ext == ".csv":
        reader = csv.reader(io.StringIO(file_bytes.decode("utf-8", errors="replace")))
        rows = list(reader)
        meta["rows"] = len(rows)
        text = "\n".join(", ".join(r) for r in rows[:500])
        return text, meta

    if ext == ".pdf":
        try:
            import fitz  # pymupdf

            doc = fitz.open(stream=file_bytes, filetype="pdf")
            pages = [page.get_text() for page in doc]
            meta["pages"] = len(pages)
            return "\n\n".join(pages)[:50000], meta
        except Exception as e:
            return "", {"error": str(e), "parser": "pymupdf"}

    if ext == ".docx":
        try:
            from docx import Document as DocxDocument

            doc = DocxDocument(io.BytesIO(file_bytes))
            blocks = []
            for block in doc.iter_inner_content():
                if hasattr(block, "rows"):
                    blocks.extend(_table_rows(block))
                elif block.text.strip():
                    blocks.append(block.text.strip())
            meta["paragraphs"] = len(doc.paragraphs)
            meta["tables"] = len(doc.tables)
            return "\n\n".join(blocks)[:50000], meta
        except Exception as e:
            return "", {"error": str(e), "parser": "python-docx"}

    if ext == ".pptx":
        from pptx import Presentation

        deck = Presentation(io.BytesIO(file_bytes))
        meta.update(parser="python-pptx", slides=len(deck.slides))
        slides = ("\n".join(_slide_text(slide.shapes)) for slide in deck.slides)
        return "\n\n".join(slide for slide in slides if slide)[:50000], meta

    if ext in {".xlsx", ".xls"}:
        try:
            import pandas as pd

            df = pd.read_excel(io.BytesIO(file_bytes))
            meta["rows"] = len(df)
            meta["columns"] = list(df.columns.astype(str))
            return df.head(200).to_csv(index=False)[:50000], meta
        except Exception as e:
            return "", {"error": str(e), "parser": "pandas"}

    if ext in {".png", ".jpg", ".jpeg", ".webp"}:
        try:
            from PIL import Image
            import pytesseract

            img = Image.open(io.BytesIO(file_bytes))
            meta["size"] = img.size
            text = pytesseract.image_to_string(img)
            return text[:50000], meta
        except Exception as e:
            return "", {"error": str(e), "parser": "ocr"}

    return "", {"error": "Unsupported file type"}


def chunk_text(text: str, chunk_size: int = 800, overlap: int = 120) -> list[dict[str, Any]]:
    """Overlap chunking with section awareness (paragraph breaks)."""
    if not 0 <= overlap < chunk_size:
        raise ValueError("Invalid chunk size or overlap")
    chunks: list[dict[str, Any]] = []
    start = 0
    while start < len(text):
        end = min(start + chunk_size, len(text))
        if end < len(text):
            # Prefer a complete paragraph. Long CSV rows and logs still have a hard cap.
            boundary = text.rfind("\n\n", start + max(chunk_size // 2, overlap + 1), end)
            if boundary != -1:
                end = boundary + 2
        part = text[start:end]
        if part.strip():
            chunks.append({"text": part, "section": len(chunks)})
        if end == len(text):
            break
        start = end - overlap
    return chunks
