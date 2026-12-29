"""Validated, aggregate change data stored with a versioned project."""

from datetime import date, datetime, timezone
from typing import Annotated, Literal
from unicodedata import normalize

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StringConstraints, model_validator


def _calendar_day(value: str) -> str:
    try:
        day = date.fromisoformat(value)
    except ValueError:
        raise ValueError("Date invalide.") from None
    if day.isoformat() != value:
        raise ValueError("Format de date attendu AAAA-MM-JJ.")
    return value


Identifier = Annotated[str, Field(pattern=r"^[a-zA-Z0-9_-]{1,64}$")]
CalendarDay = Annotated[str, Field(min_length=10, max_length=10), AfterValidator(_calendar_day)]
Population = Annotated[int, Field(ge=1, le=10_000_000)]
Count = Annotated[int, Field(ge=0, le=10_000_000)]
Person = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
Explanation = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]


class _PlanRecord(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class ChangeGroup(_PlanRecord):
    id: Identifier
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
    size: Population
    stance: Literal["champion", "neutral", "resistant"]
    impact: Literal["low", "medium", "high"]
    signal: Literal["none", "discourse", "routines", "actions", "symbols"]
    evidence: str = Field(max_length=400)
    target: int = Field(ge=1, le=100)


class ChangeAction(_PlanRecord):
    id: Identifier
    groupId: Identifier
    lever: Literal["communication", "training", "support"]
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)]
    owner: Person
    dueDate: CalendarDay
    done: bool


class ChangePulse(_PlanRecord):
    id: Identifier
    groupId: Identifier
    date: CalendarDay
    population: Population
    respondents: Population
    informed: Count
    understand: Count
    support: Count
    participate: Count
    active: Count | None

    @model_validator(mode="after")
    def check_counts(self):
        if self.date > datetime.now(timezone.utc).date().isoformat():
            raise ValueError("La mesure ne peut pas être datée dans le futur.")
        if self.respondents > self.population or (self.active is not None and self.active > self.population):
            raise ValueError("Effectif supérieur à la population mesurée.")
        if max(self.informed, self.understand, self.support, self.participate) > self.respondents:
            raise ValueError("Réponses supérieures au nombre de répondants.")
        return self


class ChangeReview(_PlanRecord):
    decision: Literal["go", "hold", "conditional"]
    authority: Person
    date: CalendarDay
    reason: Explanation
    rollback: Explanation


class ChangePlan(_PlanRecord):
    sponsor: str = Field(max_length=100)
    rationale: str = Field(max_length=600)
    groups: list[ChangeGroup] = Field(max_length=40)
    actions: list[ChangeAction] = Field(max_length=200)
    pulses: list[ChangePulse] = Field(max_length=400)
    review: ChangeReview | None

    @model_validator(mode="after")
    def check_references(self):
        for rows in (self.groups, self.actions, self.pulses):
            if len({row.id for row in rows}) != len(rows):
                raise ValueError("Identifiant en double dans le plan de changement.")
        if len({normalize("NFC", group.name).lower() for group in self.groups}) != len(self.groups):
            raise ValueError("Chaque groupe doit avoir un nom distinct.")
        group_ids = {group.id for group in self.groups}
        if any(row.groupId not in group_ids for rows in (self.actions, self.pulses) for row in rows):
            raise ValueError("Groupe absent du plan de changement.")
        if len({(pulse.groupId, pulse.date) for pulse in self.pulses}) != len(self.pulses):
            raise ValueError("Une seule mesure par groupe et par jour est autorisée.")
        return self
