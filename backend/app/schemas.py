"""Pydantic request/response schemas."""
from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

ModelName = Literal["ann", "textcnn"]


class PredictRequest(BaseModel):
    title: str = Field(..., min_length=3, max_length=300, description="Issue title")
    body: str = Field("", max_length=20000, description="Issue description / body")
    model: ModelName = "ann"

    @field_validator("title")
    @classmethod
    def _title_not_blank(cls, v: str) -> str:
        if len(v.strip()) < 3:
            raise ValueError("Title must contain at least 3 non-whitespace characters")
        return v.strip()

    @field_validator("body")
    @classmethod
    def _strip_body(cls, v: str) -> str:
        return v.strip()


class TaskResult(BaseModel):
    prediction: str
    confidence: float
    probabilities: dict[str, float]


class TokenInfo(BaseModel):
    total_tokens: int
    tokens_used: int
    unknown_tokens: int
    truncated: bool
    max_len: int
    sequence: list[tuple[str, bool]] = []


class PredictionOut(BaseModel):
    model_config = ConfigDict(protected_namespaces=())

    id: int
    created_at: datetime
    title: str
    body: str
    model: ModelName
    priority: TaskResult
    severity: TaskResult
    issue_category: TaskResult
    recommended_team: str
    team_assignment_method: Literal["rule-based"] = "rule-based"
    inference_ms: float
    tokens: TokenInfo | None = None


class PredictionSummary(BaseModel):
    id: int
    created_at: datetime
    title: str
    model: str
    priority: str
    priority_confidence: float
    severity: str
    severity_confidence: float
    category: str
    category_confidence: float
    recommended_team: str
    inference_ms: float


class PredictionPage(BaseModel):
    items: list[PredictionSummary]
    total: int
    page: int
    page_size: int
    pages: int


class ErrorBody(BaseModel):
    code: str
    message: str
    details: object | None = None


class ErrorResponse(BaseModel):
    error: ErrorBody
