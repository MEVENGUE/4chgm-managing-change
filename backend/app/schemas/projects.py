from datetime import date
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.schemas.change_plan import ChangePlan

Score = Annotated[int, Field(ge=0, le=100, strict=True)]
Amount = Annotated[float, Field(ge=0, le=1e12, allow_inf_nan=False, strict=True)]
Label = Annotated[str, Field(min_length=1, max_length=64)]
Labels = Annotated[list[Label], Field(max_length=40)]


class ProjectCreate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    title: str = Field(min_length=1, max_length=255)
    description: str = Field(default="", max_length=10000)
    status: Literal["planning", "on-track", "at-risk", "completed", "on-hold"] = "planning"
    risk_score: Score = 0
    impact_score: Score = 0
    health_score: Score = 0
    budget_planned: Amount = 0
    budget_spent: Amount = 0
    progress: Score = 0
    owner: str = Field(default="", max_length=128)
    phase: Label = "Discovery"
    start_date: str = ""
    due_date: str = ""
    tags: Labels = Field(default_factory=list)
    dependencies: list[Label] = Field(default_factory=list, max_length=200)
    change_plan: ChangePlan | None = None

    @model_validator(mode="after")
    def check_fields(self):
        for day in (self.start_date, self.due_date):
            if day and date.fromisoformat(day).isoformat() != day:
                raise ValueError("Format de date invalide")
        if self.start_date and self.due_date and self.due_date < self.start_date:
            raise ValueError("Échéance antérieure à la date de début")
        if len(set(self.dependencies)) != len(self.dependencies):
            raise ValueError("Dépendance dupliquée")
        return self


class OrganizationSetup(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    name: str = Field(min_length=2, max_length=255)
    industry: str = Field(min_length=1, max_length=128)
    size: Label
    departments: Labels
    tools: Labels
    cloud: Labels
    methodology: Label
    goals: Labels
    maturityScore: Score


class ProjectUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    title: str | None = None
    description: str | None = None
    status: str | None = None
    risk_score: int | None = None
    impact_score: int | None = None
    health_score: int | None = None
    budget_planned: float | None = None
    budget_spent: float | None = None
    progress: int | None = None
    owner: str | None = None
    phase: str | None = None
    start_date: str | None = None
    due_date: str | None = None
    tags: list[str] | None = None
    dependencies: list[str] | None = None
    change_plan: ChangePlan | None = None


class ProjectResponse(BaseModel):
    version: int
    id: str
    workspace_id: str
    name: str
    description: str
    owner: str
    status: str
    phase: str
    progress: int
    budgetPlanned: float
    budgetSpent: float
    riskScore: int
    impactScore: int
    startDate: str
    dueDate: str
    dependencies: list[str]
    tags: list[str]
    changePlan: ChangePlan | None = None
