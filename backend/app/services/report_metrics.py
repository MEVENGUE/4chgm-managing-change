"""Portfolio figures shared by the executive PDF and its commentary.

The caller supplies the authorized workspace's projects and the reporting date.
Only the selected fields below leave the calculation, never a raw change plan.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from typing import TYPE_CHECKING, Sequence

if TYPE_CHECKING:
    from app.models import Project


_ZERO = Decimal("0.00")
_STATUSES = ("planning", "on-track", "at-risk", "on-hold", "completed")
_ICAP = ("informed", "understand", "support", "participate")


@dataclass(frozen=True, slots=True)
class Survey:
    group_name: str
    date: str
    active: int | None
    population: int
    target: int
    respondents: int
    counts: tuple[int, int, int, int]
    stale: bool


@dataclass(frozen=True, slots=True)
class Row:
    title: str
    owner: str
    phase: str
    status: str
    due_date: str
    progress: int
    risk: int
    impact: int
    planned: Decimal
    spent: Decimal
    projected: Decimal
    late: bool
    blocked: int
    active: int
    population: int
    groups: int
    measured: int
    behind: int
    stale: int
    open_actions: int
    overdue_actions: int
    latest_date: str
    oldest_due: str
    decision: str
    surveys: tuple[Survey, ...] = ()


@dataclass(frozen=True, slots=True)
class Snapshot:
    total: int
    completed: int
    late: int
    undated: int
    at_risk: int
    unassigned: int
    avg_progress: int | None
    risk_counts: tuple[int, int, int]
    statuses: dict[str, int]
    over_budget: int
    measured: int
    groups: int
    behind: int
    stale: int
    overdue_actions: int
    open_actions: int
    blocked: int
    planned: Decimal
    spent: Decimal
    projected: Decimal
    overrun: Decimal
    rows: list[Row]


def _money(amount: float) -> Decimal:
    # Match forecastPortfolio's Math.round(amount * 100) on nonnegative USD
    # values before summing. Decimal addition keeps the cents exact.
    cents = Decimal.from_float(amount * 100).to_integral_value(rounding=ROUND_HALF_UP)
    return cents.scaleb(-2)


def _projected(project: Project) -> Decimal:
    spent = project.budget_spent
    if project.status == "completed":
        return _money(spent)
    if project.progress <= 5 or not spent:
        return _money(max(spent, project.budget_planned))
    return _money(max(spent, spent * 100 / project.progress))


def _has_survey(pulse: dict) -> bool:
    """Usage-only records have no ICAP results. Never turn missing answers into zeros."""
    respondents = pulse.get("respondents")
    return (
        type(respondents) is int and 0 < respondents <= pulse["population"]
        and all(type(pulse.get(key)) is int and 0 <= pulse[key] <= respondents for key in _ICAP)
    )


def _row(project: Project, completed_ids: set[str], today: date) -> Row:
    plan = project.change_plan or {}
    groups = plan.get("groups", [])
    # The validated ISO dates sort chronologically. Select each group's newest
    # observation first, even if it supersedes a measured value with null.
    latest = {}
    latest_surveys = {}
    for pulse in plan.get("pulses", []):
        key = pulse["groupId"]
        if key not in latest or pulse["date"] > latest[key]["date"]:
            latest[key] = pulse
        if (key not in latest_surveys or pulse["date"] > latest_surveys[key]["date"]) and _has_survey(pulse):
            latest_surveys[key] = pulse
    active = population = measured = behind = stale = 0
    latest_date = ""
    surveys = []
    for group in groups:
        survey = latest_surveys.get(group["id"])
        if survey and group.get("name"):
            surveys.append(Survey(
                group_name=group["name"], date=survey["date"], active=survey.get("active"),
                population=survey["population"], target=group["target"], respondents=survey["respondents"],
                counts=tuple(survey[key] for key in _ICAP),
                stale=(today - date.fromisoformat(survey["date"])).days > 28,
            ))
        observation = latest.get(group["id"])
        if not observation or observation.get("active") is None:
            continue
        measured += 1
        active += observation["active"]
        population += observation["population"]
        # Compare counts directly. A rounded 75% can still be below target.
        behind += observation["active"] * 100 < observation["population"] * group["target"]
        stale += (today - date.fromisoformat(observation["date"])).days > 28
        latest_date = max(latest_date, observation["date"])

    pending = [a["dueDate"] for a in plan.get("actions", []) if not a["done"]]
    cutoff = today.isoformat()
    overdue = [day for day in pending if day < cutoff]
    is_open = project.status != "completed"
    due = project.due_date or ""
    return Row(
        title=project.title, owner=project.owner or "", phase=project.phase,
        status=project.status, due_date=due, progress=project.progress,
        risk=project.risk_score, impact=project.impact_score,
        planned=_money(project.budget_planned), spent=_money(project.budget_spent),
        projected=_projected(project), late=is_open and bool(due) and due < cutoff,
        blocked=len(set(project.dependencies or []) - completed_ids) if is_open else 0,
        active=active, population=population, groups=len(groups), measured=measured,
        behind=behind, stale=stale, open_actions=len(pending), overdue_actions=len(overdue),
        latest_date=latest_date, oldest_due=min(overdue, default=""),
        decision=(plan.get("review") or {}).get("decision", ""),
        surveys=tuple(surveys),
    )


def analyze(projects: Sequence[Project], today: date) -> Snapshot:
    """Measure delivery on the whole portfolio, risk on open work only.

    Follow-up actions and adoption remain relevant after delivery. Group counts
    are not unique people, so never sum populations across initiatives.
    """
    completed_ids = {project.id for project in projects if project.status == "completed"}
    rows = [_row(project, completed_ids, today) for project in projects]
    statuses = dict.fromkeys(_STATUSES, 0)
    for row in rows:
        statuses[row.status] = statuses.get(row.status, 0) + 1
    opened = [row for row in rows if row.status != "completed"]
    total = len(rows)
    progress = sum(row.progress for row in rows)
    low = sum(row.risk < 45 for row in opened)
    high = sum(row.risk >= 70 for row in opened)
    return Snapshot(
        total=total, completed=statuses["completed"], late=sum(row.late for row in opened),
        undated=sum(not row.due_date for row in opened), at_risk=statuses["at-risk"],
        unassigned=sum(not row.owner.strip() for row in opened),
        avg_progress=(2 * progress + total) // (2 * total) if total else None,
        risk_counts=(low, len(opened) - low - high, high), statuses=statuses,
        over_budget=sum(project.budget_spent > project.budget_planned for project in projects),
        measured=sum(row.measured for row in rows), groups=sum(row.groups for row in rows),
        behind=sum(row.behind for row in rows), stale=sum(row.stale for row in rows),
        overdue_actions=sum(row.overdue_actions for row in rows),
        open_actions=sum(row.open_actions for row in rows),
        blocked=sum(row.blocked > 0 for row in opened),
        planned=sum((row.planned for row in rows), _ZERO),
        spent=sum((row.spent for row in rows), _ZERO),
        projected=sum((row.projected for row in rows), _ZERO),
        overrun=sum((row.spent - row.planned for row in rows if row.spent > row.planned), _ZERO),
        rows=rows,
    )
