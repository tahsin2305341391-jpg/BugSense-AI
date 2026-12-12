"""Unit tests for the notebook-compatible preprocessing."""
from app.ml.preprocessing import build_text, encode_text, recommend_team, safe_text, token_stats, tokenize

VOCAB = {"<PAD>": 0, "<UNK>": 1, "app": 2, "crash": 3, "(": 4, ")": 5, "v1.2.3": 6, "42": 7}


def test_safe_text_handles_none_and_nan():
    assert safe_text(None) == ""
    assert safe_text(float("nan")) == ""
    assert safe_text(12) == "12"


def test_build_text_collapses_whitespace():
    assert build_text("  Title\n", "\tBody   text ") == "Title Body text"
    assert build_text("Title", "") == "Title"


def test_tokenizer_matches_training_regex():
    # Identifiers keep . / : + - characters; digits split; punctuation is separate.
    assert tokenize("App CRASH (v1.2.3) 42!", 160) == ["app", "crash", "(", "v1.2.3", ")", "42", "!"]
    assert tokenize("https://x.com/a", 160) == ["https://x.com/a"]


def test_tokenizer_caps_at_three_times_max_len():
    assert len(tokenize("a " * 1000, 10)) == 30


def test_encode_pads_and_maps_unknown():
    ids = encode_text("app crash unknownword", VOCAB, 6)
    assert ids == [2, 3, 1, 0, 0, 0]


def test_encode_truncates():
    assert encode_text("app " * 20, VOCAB, 5) == [2] * 5


def test_token_stats():
    s = token_stats("app foo bar", VOCAB, 2)
    assert s == {"total_tokens": 3, "tokens_used": 2, "unknown_tokens": 1, "truncated": True, "max_len": 2,
                 "sequence": [["app", True], ["foo", False]]}


def test_rule_based_team_matches_notebook():
    assert recommend_team("documentation", "") == "Documentation Team"
    assert recommend_team("question", "") == "Developer Support / Triage"
    assert recommend_team("feature", "") == "Product Engineering Team"
    assert recommend_team("bug", "API returns 500") == "Backend Engineering + QA"
    assert recommend_team("bug", "button misaligned") == "Frontend Engineering + QA"
    assert recommend_team("bug", "segfault on start") == "Engineering + QA"
    assert recommend_team("other", "") == "General Triage Team"
