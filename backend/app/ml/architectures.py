"""PyTorch architectures — verbatim reconstruction of notebook cell 16.

Hyperparameters (hidden=192, channels=128, kernels 3/4/5, dropout=0.35) match
training exactly so the checkpoints load with ``strict=True``.
"""
from __future__ import annotations

import torch
import torch.nn as nn

N_PRIORITY, N_SEVERITY, N_CATEGORY = 3, 3, 5


class MultiTaskANN(nn.Module):
    """Embedding -> masked mean pooling -> 2 dense layers -> 3 heads."""

    def __init__(self, vocab_size: int, emb_dim: int = 128, hidden: int = 192, dropout: float = 0.35):
        super().__init__()
        self.embedding = nn.Embedding(vocab_size, emb_dim, padding_idx=0)
        self.shared = nn.Sequential(
            nn.Linear(emb_dim, hidden), nn.ReLU(), nn.Dropout(dropout),
            nn.Linear(hidden, 128), nn.ReLU(), nn.Dropout(dropout),
        )
        self.priority_head = nn.Linear(128, N_PRIORITY)
        self.severity_head = nn.Linear(128, N_SEVERITY)
        self.category_head = nn.Linear(128, N_CATEGORY)

    def forward(self, ids: torch.Tensor) -> dict[str, torch.Tensor]:
        emb = self.embedding(ids)
        mask = (ids != 0).unsqueeze(-1).float()
        pooled = (emb * mask).sum(1) / mask.sum(1).clamp(min=1.0)
        h = self.shared(pooled)
        return {
            "priority": self.priority_head(h),
            "severity": self.severity_head(h),
            "issue_category": self.category_head(h),
        }


class MultiTaskTextCNN(nn.Module):
    """Embedding -> Conv1d (k=3,4,5) -> global max pool -> 2 dense layers -> 3 heads."""

    def __init__(self, vocab_size: int, emb_dim: int = 128, channels: int = 128, dropout: float = 0.35):
        super().__init__()
        self.embedding = nn.Embedding(vocab_size, emb_dim, padding_idx=0)
        self.convs = nn.ModuleList(
            [nn.Conv1d(emb_dim, channels, kernel_size=k, padding=k // 2) for k in (3, 4, 5)]
        )
        self.shared = nn.Sequential(
            nn.Linear(channels * 3, 192), nn.ReLU(), nn.Dropout(dropout),
            nn.Linear(192, 128), nn.ReLU(), nn.Dropout(dropout),
        )
        self.priority_head = nn.Linear(128, N_PRIORITY)
        self.severity_head = nn.Linear(128, N_SEVERITY)
        self.category_head = nn.Linear(128, N_CATEGORY)

    def forward(self, ids: torch.Tensor) -> dict[str, torch.Tensor]:
        emb = self.embedding(ids).transpose(1, 2)
        pooled = [torch.max(torch.relu(conv(emb)), dim=2).values for conv in self.convs]
        h = self.shared(torch.cat(pooled, dim=1))
        return {
            "priority": self.priority_head(h),
            "severity": self.severity_head(h),
            "issue_category": self.category_head(h),
        }


ARCHITECTURES = {"ann": MultiTaskANN, "textcnn": MultiTaskTextCNN}

ARCHITECTURE_INFO = {
    "ann": {
        "display_name": "ANN",
        "full_name": "Multi-Task Artificial Neural Network",
        "summary": "Token embeddings are averaged (masking padding) into one vector, then passed through two dense layers into three classification heads.",
        "layers": [
            "Embedding(30,000 × 128, padding_idx=0)",
            "Masked mean pooling over tokens",
            "Linear(128 → 192) + ReLU + Dropout(0.35)",
            "Linear(192 → 128) + ReLU + Dropout(0.35)",
            "Heads: priority(3) · severity(3) · category(5)",
        ],
    },
    "textcnn": {
        "display_name": "TextCNN",
        "full_name": "Multi-Task Text Convolutional Neural Network",
        "summary": "Parallel 1D convolutions with kernel sizes 3, 4 and 5 detect n-gram patterns; global max pooling feeds two dense layers and three heads.",
        "layers": [
            "Embedding(30,000 × 128, padding_idx=0)",
            "Conv1d ×3 (kernels 3/4/5, 128 channels each) + ReLU",
            "Global max pooling → concat (384)",
            "Linear(384 → 192) + ReLU + Dropout(0.35)",
            "Linear(192 → 128) + ReLU + Dropout(0.35)",
            "Heads: priority(3) · severity(3) · category(5)",
        ],
    },
}
