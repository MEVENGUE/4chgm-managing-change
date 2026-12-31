"""Validate the actual PDF output, including page breaks, Unicode and graphics."""

from datetime import datetime, timezone
from types import SimpleNamespace
from unittest import TestCase

import fitz

from app.services.portfolio_pdf import render_report
from app.services.report_labels import LABELS
from app.services.report_metrics import analyze

STAMP = datetime(2026, 6, 15, 11, 0, tzinfo=timezone.utc)


def initiative(title, **changes):
    defaults = dict(id=title, title=title, phase="Build", status="on-track", progress=50,
                    due_date="2026-07-01", owner="Lou", budget_planned=1000, budget_spent=500,
                    risk_score=71, impact_score=85, dependencies=[], change_plan=None)
    return SimpleNamespace(**{**defaults, **changes})


def plan(active, day="2026-06-11"):
    return dict(
        groups=[dict(id="ops", name="Logistique", target=75, evidence="PRIVATE")],
        pulses=[dict(groupId="ops", date=day, population=80, active=active, respondents=45,
                     informed=42, understand=39, support=34, participate=19)],
        actions=[dict(dueDate="2026-05-01", done=False, title="PRIVATE")],
        review=None, sponsor="PRIVATE",
    )


def document(rows, locale="fr", comment=None):
    raw = render_report(analyze(rows, STAMP.date()), "Nord & Sud", locale, STAMP, comment)
    return fitz.open(stream=raw, filetype="pdf")


class PortfolioPDFTests(TestCase):
    def assert_inside_margins(self, doc):
        for page in doc:
            for x1, y1, x2, y2, text, *_ in page.get_text("words"):
                self.assertTrue(30 <= x1 < x2 <= page.rect.width-30 and
                                14 <= y1 < y2 <= page.rect.height-12, (page.number, text))

    def test_graphs_use_real_denominators_and_separate_actual_and_net(self):
        rows = [
            initiative("ERP", budget_spent=1100.25, change_plan=plan(0)),
            initiative("CRM", change_plan=plan(None)),
            initiative("Archive", status="completed", progress=100, budget_spent=400,
                       change_plan=plan(60, "2026-03-01")),
        ]
        with document(rows) as doc:
            self.assertEqual(len(doc), 6)
            pages = [" ".join(p.get_text().split()) for p in doc]
            self.assertNotIn("PRIVATE", " ".join(pages))
            self.assertIn("100,25 USD", pages[1])
            self.assertIn("+600,50 USD", pages[1])
            self.assertIn("3 600,50 USD", pages[1])
            self.assertIn("0 / 80", pages[3])
            self.assertIn("Sans mesure", pages[3])
            self.assertIn("60 / 80", pages[3])
            self.assertIn("42 % 19/45", pages[4])
            self.assertIn("Objectif 75 %", pages[4])
            self.assertIn("Accompagnez", pages[4])
            self.assertIn("Actualisez", pages[4])
            self.assert_inside_margins(doc)
            for page in doc:
                self.assertGreater(len(page.get_drawings()), 10)

    def test_multilingual_bookmarks_and_optional_comment(self):
        for language, labels in LABELS.items():
            with self.subTest(locale=language), document([
                initiative("供应商 Управление", change_plan=plan(20)),
            ], language, "") as doc:
                titles = [item[1] for item in doc.get_toc()]
                self.assertEqual(titles, [labels[k] for k in ("title", "finance", "risks", "adoption", "survey", "detail")])
                self.assert_inside_margins(doc)
                self.assertIn(labels["fallback"], doc[0].get_text())
                self.assertIn("19/45", doc[4].get_text())

    def test_empty_and_closed_do_not_invent_activity(self):
        with document([]) as doc:
            self.assertEqual(len(doc), 1)
            text = doc[0].get_text()
            self.assertIn("vide", text)
            self.assertNotIn("USD", text)
            self.assertNotIn("%", text)
        with document([initiative("Archives", status="completed", progress=100)]) as doc:
            self.assertEqual(len(doc), 3)
            self.assertEqual([x[1] for x in doc.get_toc()], [LABELS["fr"][k] for k in ("title", "finance", "detail")])

    def test_long_register_paginates_without_losing_projects_or_cents(self):
        rows = [initiative(f"P{i:03} " + "W"*240, owner="L"*100, budget_spent=10**12,
                           progress=6, change_plan=plan(i % 81) if i < 7 else None) for i in range(120)]
        with document(rows) as doc:
            titles = [x[1] for x in doc.get_toc()]
            self.assertEqual(titles.count(LABELS["fr"]["survey"]), 3)
            self.assertEqual(titles.count(LABELS["fr"]["adoption"]), 2)
            start = titles.index(LABELS["fr"]["detail"])
            appendix = " ".join(" ".join(doc[i].get_text().split()) for i in range(start, len(doc)))
            for i in range(len(rows)):
                self.assertEqual(appendix.count(f"P{i:03} "), 1)
            self.assertEqual(appendix.count("16 666 666 666 666,67"), 120)
            self.assert_inside_margins(doc)
