from datetime import date, timedelta
from decimal import Decimal
from unittest import TestCase

from app.models import Project
from app.services.report_metrics import Survey, analyze


TODAY = date(2025, 3, 16)


def day(delta):
    return (TODAY + timedelta(days=delta)).isoformat()


def project(title, **changes):
    data = dict(id=title, title=title, status="on-track", owner="Lou", phase="Build",
                due_date=day(30), progress=50, risk_score=20, impact_score=90,
                budget_planned=120000, budget_spent=60000, dependencies=[], change_plan=None)
    return Project(**{**data, **changes})


def pulse(active, age=4, group="ops", population=80):
    return dict(groupId=group, date=day(-age), population=population, active=active)


def plan(*pulses, actions=()):
    return dict(
        groups=[dict(id="ops", size=80, target=75, evidence="internal observation")],
        pulses=list(pulses), actions=list(actions), sponsor="internal sponsor",
        rationale="internal rationale", review=None,
    )


def action(due, done=False):
    return dict(done=done, dueDate=day(due), title="internal task", owner="internal owner")


class ReportMetricsTests(TestCase):
    def test_nord_sud_matches_connected_portfolio_and_copilot(self):
        projects = [
            project("ERP Nord", change_plan=plan(pulse(0))),
            project("CRM Sud", budget_planned=10000, budget_spent=10000.01,
                    dependencies=["ERP Nord"], change_plan=plan(pulse(None), actions=[action(-2)])),
            project("Archives", status="completed", progress=100, change_plan=plan(pulse(60, 40))),
            project("Migration réseau", owner="Léa", risk_score=92, status="at-risk",
                    due_date=day(-1), budget_spent=125000),
            project("Formation agence", owner="Léa Recette", status="planning", phase="Discovery",
                    progress=0, risk_score=0, impact_score=0, budget_planned=20000,
                    budget_spent=3500, due_date=""),
        ]
        result = analyze(projects, TODAY)
        self.assertEqual([row.title for row in result.rows], [p.title for p in projects])
        self.assertEqual(result.statuses, {"planning": 1, "on-track": 2, "at-risk": 1,
                                           "on-hold": 0, "completed": 1})
        self.assertEqual((result.total, result.completed, result.avg_progress), (5, 1, 50))
        self.assertEqual((result.late, result.undated, result.at_risk, result.unassigned), (1, 1, 1, 0))
        self.assertEqual(result.risk_counts, (3, 0, 1))
        self.assertEqual((result.over_budget, result.blocked), (2, 1))
        self.assertEqual(result.planned, Decimal("390000.00"))
        self.assertEqual(result.spent, Decimal("258500.01"))
        self.assertEqual(result.projected, Decimal("470000.02"))
        self.assertEqual(result.overrun, Decimal("5000.01"))
        self.assertEqual((result.groups, result.measured, result.behind, result.stale), (3, 2, 1, 1))
        self.assertEqual((result.open_actions, result.overdue_actions), (1, 1))
        erp, crm, archives = result.rows[:3]
        self.assertEqual((erp.measured, erp.active, erp.population, erp.behind), (1, 0, 80, 1))
        self.assertEqual((crm.measured, crm.active, crm.population, crm.latest_date), (0, 0, 0, ""))
        self.assertEqual((crm.blocked, crm.oldest_due), (1, day(-2)))
        self.assertEqual((archives.active, archives.stale, archives.latest_date), (60, 1, day(-40)))
        self.assertNotIn("internal", repr(result))

    def test_empty_never_fabricates_percentages_or_costs(self):
        portfolio = analyze([], TODAY)
        self.assertEqual(portfolio.rows, [])
        self.assertEqual(portfolio.risk_counts, (0, 0, 0))
        self.assertEqual(list(portfolio.statuses.values()), [0] * 5)
        self.assertIsNone(portfolio.avg_progress)
        for value in (portfolio.planned, portfolio.spent, portfolio.projected, portfolio.overrun):
            self.assertIsInstance(value, Decimal)
            self.assertEqual(str(value), "0.00")

    def test_latest_by_group_and_original_populations_not_current_sizes(self):
        change = plan(pulse(749, 28, population=1000), pulse(4, 50), pulse(None, 1, "sales"),
                      pulse(20, 29, "it", 20), pulse(60, 12, "sales"))
        change["groups"].extend([dict(id="sales", size=300, target=80), dict(id="it", size=3, target=100)])
        row = analyze([project("A", change_plan=change)], TODAY).rows[0]
        self.assertEqual((row.groups, row.measured, row.stale, row.behind), (3, 2, 1, 1))
        self.assertEqual((row.active, row.population, row.latest_date), (769, 1020, day(-28)))
        self.assertEqual(change["pulses"][0]["active"], 749)

    def test_latest_complete_icap_survey_per_group_is_independent_of_usage(self):
        answers = dict(respondents=10, informed=9, understand=7, support=5, participate=0)
        change = plan(
            dict(pulse(0, 29, "it", 20), **answers),
            dict(pulse(None, 28), **answers, notes="internal note"),
            dict(pulse(50, 36), **answers),
            dict(pulse(None, 1, "it"), respondents=12, informed=10),
            {**pulse(7, 2, "sales"), **answers, "participate": 11},
            pulse(None, 1, "hr"),
        )
        change["groups"][0]["name"] = "Opérations"
        change["groups"].extend([dict(id="it", name="IT", target=80, size=100),
                                 dict(id="sales", name="Ventes", target=90, size=80),
                                 dict(id="hr", name="RH", target=60, size=80)])
        row = analyze([project("A", change_plan=change)], TODAY).rows[0]
        self.assertEqual(row.surveys, (
            Survey("Opérations", day(-28), None, 80, 75, 10, (9, 7, 5, 0), False),
            Survey("IT", day(-29), 0, 20, 80, 10, (9, 7, 5, 0), True),
        ))
        self.assertEqual((row.groups, row.measured, row.active, row.stale), (4, 1, 7, 0))
        self.assertNotIn("internal", repr(row))

    def test_risk_boundaries_and_post_delivery_follow_up(self):
        change = plan(actions=[action(-7), action(-2), action(-20, True), action(0), action(3)])
        change["review"] = dict(decision="conditional", reason="internal reason", authority="internal committee")
        projects = [
            project("A", status="at-risk", risk_score=44, due_date=day(0), owner=""),
            project("B", status="on-hold", risk_score=45, due_date=day(-1)),
            project("C", risk_score=69),
            project("D", risk_score=70, dependencies=["A", "B", "B", "E"]),
            project("E", status="completed", risk_score=100, due_date=day(-1), dependencies=["C"],
                    change_plan=change, owner=""),
        ]
        result = analyze(projects, TODAY)
        self.assertEqual(result.risk_counts, (1, 2, 1))
        self.assertEqual((result.at_risk, result.unassigned, result.late, result.blocked), (1, 1, 1, 1))
        self.assertEqual([row.blocked for row in result.rows], [0, 0, 0, 2, 0])
        self.assertEqual((result.open_actions, result.overdue_actions), (4, 2))
        self.assertEqual(result.rows[-1].oldest_due, day(-7))
        self.assertEqual(result.rows[-1].decision, "conditional")
        self.assertNotIn("internal", repr(result))

    def test_forecast_uses_each_rounded_line_and_preserves_cents(self):
        items = [
            project("A", budget_planned=20, budget_spent=1, progress=5),
            project("B", budget_planned=0, budget_spent=0.1, progress=0),
            project("C", budget_planned=20, budget_spent=0, progress=90),
            project("D", budget_planned=5, budget_spent=0.2, progress=6),
            project("E", budget_planned=0, budget_spent=0.01, progress=8),
            project("F", budget_planned=0, budget_spent=0.01, progress=8),
        ]
        result = analyze(items, TODAY)
        self.assertEqual([str(r.projected) for r in result.rows], ["20.00", "0.10", "20.00", "3.33", "0.13", "0.13"])
        self.assertEqual(result.projected, Decimal("43.69"))
        self.assertEqual(result.overrun, Decimal("0.12"))
        self.assertEqual(result.spent, Decimal("1.32"))
        self.assertEqual(analyze(items[:2], TODAY).avg_progress, 3)
