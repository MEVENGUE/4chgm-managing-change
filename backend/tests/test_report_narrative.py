"""The report explanation uses the same figures as the graphs in every locale."""

from datetime import date
from string import Formatter
from types import SimpleNamespace
from unittest import TestCase

from app.services.report_metrics import analyze
from app.services.report_labels import LANGUAGES
from app.services.report_narrative import _COPY, narrative


def project(name, **changes):
    defaults = dict(
        id=name, title=name, phase="Build", status="on-track", progress=50,
        owner="PRIVATE", due_date="2025-03-30", budget_planned=100, budget_spent=50,
        risk_score=15, impact_score=40, dependencies=[], change_plan=None,
    )
    return SimpleNamespace(**{**defaults, **changes})


def report(*items, language="fr"):
    snapshot = analyze(items, date(2025, 3, 16))
    return narrative(snapshot, language, lambda amount: f"{amount:.2f} USD")


class NarrativeTests(TestCase):
    def test_six_locales_share_fields_and_have_bounded_plain_text(self):
        for key, translations in _COPY.items():
            self.assertEqual(len(translations), len(LANGUAGES), key)
            placeholders = [{v for _, v, _, _ in Formatter().parse(t) if v} for t in translations]
            for t, fields in zip(translations, placeholders):
                self.assertEqual(fields, placeholders[0], key)
                self.assertNotRegex(t, r"[:;—]")
        summaries = set()
        for code in LANGUAGES:
            with self.subTest(locale=code):
                for values in [report(language=code), report(project("A" * 255, budget_spent=130.01,
                                                                     due_date="2025-02-13"), language=code)]:
                    self.assertSetEqual(set(values), {"summary", "finance", "risk", "adoption", "next", "method"})
                    for key, value in values.items():
                        self.assertTrue(value.strip())
                        self.assertNotRegex(value, r"\{\w+\}|PRIVATE|None|NaN")
                        self.assertLessEqual(len(value), 230 if key == "summary" else 260)
                summaries.add(values["summary"])
                self.assertIn("…", values["risk"])
                self.assertIn("30.01 USD", values["summary"])
        self.assertEqual(len(summaries), 6)

    def test_empty_zero_and_offset_budgets_are_distinct(self):
        empty = report()
        self.assertNotIn("USD", empty["finance"])
        self.assertNotIn("%", empty["summary"])
        self.assertIn("nul", report(project("ERP", budget_planned=0))["summary"])
        offset = report(project("CRM", budget_spent=100.01),
                        project("Archives", status="completed", progress=100, budget_planned=200, budget_spent=40))
        self.assertIn("dépassements", offset["summary"])
        self.assertIn("Archives", offset["finance"])
        self.assertIn("160.00 USD", offset["finance"])
        self.assertIn("CRM", offset["next"])

    def test_forecast_does_not_confuse_project_and_portfolio_overrun(self):
        result = report(project("Migration", budget_spent=90, risk_score=92, due_date="2025-03-14"),
                        project("Archives", status="completed", risk_score=99, budget_spent=40))
        self.assertIn("20.00 USD", result["summary"])
        for value in ("130.00 USD", "220.00 USD", "Migration", "80.00 USD"):
            self.assertIn(value, result["finance"])
        self.assertIn("92/100", result["risk"])
        self.assertIn("14/03/2025", result["risk"])
        self.assertIn("Migration", result["next"])
        self.assertNotIn("Archives", result["risk"])

    def test_follow_up_after_delivery_and_incomplete_coverage(self):
        plan = dict(
            groups=[dict(id="ops", target=75), dict(id="it", target=80)],
            pulses=[dict(groupId="ops", date="2025-01-01", active=0, population=10)],
            actions=[dict(dueDate="2025-02-01", done=False, title="PRIVATE"),
                     dict(dueDate="2024-01-01", done=True, title="PRIVATE")],
        )
        item = project("ERP", status="completed", progress=100, budget_spent=100, change_plan=plan)
        result = report(item)
        self.assertIn("Aucune initiative ouverte", result["risk"])
        self.assertIn("01/02/2025", result["next"])
        self.assertIn("1 groupe sur 2", result["adoption"])
        self.assertIn("sous son objectif", result["adoption"])
        self.assertIn("28 jours", result["adoption"])
        self.assertNotIn("PRIVATE", str(result))
        plan["pulses"][0]["active"] = None
        self.assertIn("inconnu", report(item)["adoption"])
        plan["actions"] = []
        self.assertIn("actualisez", report(item)["next"])
        plan["pulses"][0].update(active=0, date="2025-03-15")
        self.assertIn("freine", report(item)["next"])
