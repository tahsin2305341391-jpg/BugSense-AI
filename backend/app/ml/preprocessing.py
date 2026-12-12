"""Text preprocessing — an exact port of the training notebook (cells 7, 12 and 31).

Do NOT change anything here without retraining: the vocabulary indices in
models/vocabulary.json were produced by exactly this tokenizer.

Notebook reference:
    TOKEN_RE = re.compile(r"[a-zA-Z_][a-zA-Z0-9_./:+-]*|[0-9]+|[^\\s]")
    def tokenize(text): return TOKEN_RE.findall(safe_text(text).lower())[:MAX_LEN*3]
    def encode_text(text):
        ids = [vocab.get(tok, 1) for tok in tokenize(text)[:MAX_LEN]]
        return ids + [0] * (MAX_LEN-len(ids))
    predict_issue: text = (safe_text(title)+' '+safe_text(body)).strip()
"""
from __future__ import annotations

import re
from typing import Mapping, Sequence

PAD_ID = 0
UNK_ID = 1
TOKEN_RE = re.compile(r"[a-zA-Z_][a-zA-Z0-9_./:+-]*|[0-9]+|[^\s]")


def safe_text(value: object) -> str:
    """Mirror of notebook ``safe_text`` (None/NaN -> empty string)."""
    if value is None:
        return ""
    try:
        if value != value:  # NaN check without pandas
            return ""
    except Exception:  # pragma: no cover - exotic objects
        pass
    return str(value)


def build_text(title: str, body: str = "") -> str:
    """Combine title and body exactly like training.

    Training used ``title.strip() + ' ' + body.strip()`` followed by whitespace
    collapsing; the notebook's ``predict_issue`` used ``(title + ' ' + body).strip()``.
    Both yield identical token sequences because the tokenizer ignores whitespace.
    We apply the training form so the stored text is clean.
    """
    text = f"{safe_text(title).strip()} {safe_text(body).strip()}"
    return re.sub(r"\s+", " ", text).strip()


def tokenize(text: str, max_len: int) -> list[str]:
    return TOKEN_RE.findall(safe_text(text).lower())[: max_len * 3]


def encode_text(text: str, vocab: Mapping[str, int], max_len: int) -> list[int]:
    ids = [vocab.get(tok, UNK_ID) for tok in tokenize(text, max_len)[:max_len]]
    return ids + [PAD_ID] * (max_len - len(ids))


def token_stats(text: str, vocab: Mapping[str, int], max_len: int) -> dict:
    """Transparency info returned with each prediction."""
    all_tokens = TOKEN_RE.findall(safe_text(text).lower())
    used = all_tokens[:max_len]
    unknown = sum(1 for t in used if t not in vocab)
    return {
        "total_tokens": len(all_tokens),
        "tokens_used": len(used),
        "unknown_tokens": unknown,
        "truncated": len(all_tokens) > max_len,
        "max_len": max_len,
        # Exactly the sequence fed to the model (before padding), with vocabulary membership.
        "sequence": [[t, t in vocab] for t in used],
    }


def recommend_team(category: str, text: str) -> str:
    """Rule-based team suggestion — copied from notebook cell 31. NOT a trained model."""
    text = safe_text(text).lower()
    if category == "documentation":
        return "Documentation Team"
    if category == "question":
        return "Developer Support / Triage"
    if category == "feature":
        return "Product Engineering Team"
    if category == "bug":
        if any(w in text for w in ["api", "server", "database", "backend", "500 error"]):
            return "Backend Engineering + QA"
        if any(w in text for w in ["button", "layout", "css", "screen", "interface", "ui"]):
            return "Frontend Engineering + QA"
        return "Engineering + QA"
    return "General Triage Team"


def class_lists(config: Mapping) -> dict[str, Sequence[str]]:
    return {
        "priority": config["priority_classes"],
        "severity": config["severity_classes"],
        "issue_category": config["category_classes"],
    }
