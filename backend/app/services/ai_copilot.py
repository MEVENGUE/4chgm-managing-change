"""OpenAI copilot, document analysis, and Mermaid generation."""

from __future__ import annotations

import os
from typing import List, Literal, Optional

from pydantic import BaseModel

from app.config import get_settings

settings = get_settings()


class PortfolioContext(BaseModel):
    total: Optional[int] = None
    atRisk: Optional[int] = None
    avgHealth: Optional[int] = None
    overrunPct: Optional[int] = None


class EngineContext(BaseModel):
    locale: Optional[Literal["fr", "en", "de", "zh", "ja", "ru"]] = None
    orgName: Optional[str] = None
    industry: Optional[str] = None
    goals: Optional[List[str]] = None
    workspace: Optional[str] = None
    role: Optional[str] = None
    portfolio: Optional[PortfolioContext] = None


def system_prompt(ctx: Optional[EngineContext] = None) -> str:
    base = (
        "You are 4CHGM, an enterprise transformation copilot. Be concise, strategic and actionable. "
        "Responses must be grounded in the user's organizational context when provided. "
        "Never invent figures, project names, vulnerabilities or savings. "
        "If the supplied data cannot answer the question, explain what is missing."
    )
    if not ctx:
        return base
    parts = [base]
    if ctx.locale:
        languages = {
            "fr": "French", "en": "English", "de": "German",
            "zh": "Simplified Chinese", "ja": "Japanese", "ru": "Russian",
        }
        parts.append(
            f"Respond in {languages[ctx.locale]} unless the user explicitly requests another language. "
            "Keep document titles, proper names and direct quotations in their original language."
        )
    if ctx.orgName:
        parts.append(f"Organization: {ctx.orgName}.")
    if ctx.workspace:
        parts.append(f"Workspace: {ctx.workspace} ({ctx.role or 'user'}).")
    if ctx.portfolio:
        p = ctx.portfolio
        variance = f"{p.overrunPct:+d}%" if p.overrunPct is not None else "unavailable"
        health = p.avgHealth if p.total and p.avgHealth is not None else "unavailable"
        parts.append(
            "Aggregate portfolio snapshot only, without individual project details. "
            f"Initiatives: {p.total if p.total is not None else 'unavailable'}. "
            f"Declared at risk: {p.atRisk if p.atRisk is not None else 'unavailable'}. "
            f"Average health score out of 100: {health}. "
            f"Projected cost variance relative to planned budget, rounded to the nearest percent: {variance}."
        )
    if ctx.goals:
        parts.append(f"Goals: {', '.join(ctx.goals)}.")
    return " ".join(parts)


def openai_chat(messages: list, model: str | None = None) -> str:
    from openai import OpenAI

    client = OpenAI(api_key=settings.openai_api_key or os.getenv("OPENAI_API_KEY"))
    completion = client.chat.completions.create(
        model=model or settings.openai_model,
        messages=messages,
    )
    return completion.choices[0].message.content or ""


def extract_mermaid(text: str) -> str:
    if "```mermaid" in text:
        return text.split("```mermaid", 1)[1].split("```", 1)[0].strip()
    if "```" in text:
        return text.split("```", 1)[1].split("```", 1)[0].strip()
    return text.strip()


def mock_answer(prompt: str, ctx: Optional[EngineContext] = None) -> str:
    # This text is also stored in conversation history, where the mock flag is absent.
    notices = {
        "fr": "L’IA n’est pas configurée. Aucune analyse IA n’a été effectuée. Les raccourcis du portefeuille restent disponibles.",
        "en": "AI is not configured. No AI analysis was performed. Portfolio shortcuts are still available.",
        "de": "Die KI ist nicht eingerichtet. Es wurde keine KI-Analyse durchgeführt. Die Portfolio-Schnellzugriffe bleiben verfügbar.",
        "zh": "尚未配置 AI，未执行 AI 分析。您仍可使用项目组合快捷功能。",
        "ja": "AI が設定されていないため、AI 分析は行われませんでした。ポートフォリオのショートカットは引き続き利用できます。",
        "ru": "ИИ не настроен. Анализ с помощью ИИ не проводился. Быстрые команды портфеля по-прежнему доступны.",
    }
    return notices.get(ctx.locale if ctx else None, notices["fr"])
