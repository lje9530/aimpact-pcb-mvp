"""Describe the loaded model and its saved evaluation for the 모델 관리 page."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path

from .vision import CLASSES

CODES = {1: "open", 2: "short", 3: "mousebite", 4: "spur", 5: "spurious_copper", 6: "pin_hole", 7: "unclassified"}
DESCRIPTIONS = {
    1: "이어져 있어야 할 회로 패턴이 끊어진 결함입니다.",
    2: "떨어져 있어야 할 두 패턴이 구리로 이어진 결함입니다.",
    3: "패턴 가장자리가 갉아먹은 듯 움푹 파인 결함입니다.",
    4: "패턴 옆으로 구리가 뾰족하게 튀어나온 결함입니다.",
    5: "패턴이 없어야 할 자리에 구리가 남은 결함입니다.",
    6: "패턴이나 구리면에 생긴 작은 구멍입니다.",
    7: "결함 후보로 찾았지만 여섯 유형 중 하나로 정하지 못한 경우입니다.",
}
TYPE_IDS = {name: kind for kind, name in CLASSES.items()}


def _sha256(path: Path) -> str:
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def _by_type(types: dict) -> list[dict]:
    return [{"id": TYPE_IDS[name], **counts} for name, counts in types.items() if name in TYPE_IDS]


def describe(version: str, assets: Path, weights: Path | None, confidence: float, detector=None) -> dict:
    if weights is None:
        return _paired(version, assets)
    sha = _sha256(weights)
    metrics_path = weights.parent.parent / "detector_metrics.json"
    report = json.loads(metrics_path.read_text(encoding="utf-8")) if metrics_path.is_file() else None
    if report and report.get("weights_sha256") != sha:
        report = None
    source = ("validation" if report and abs(report["threshold"] - confidence) < 1e-9
              else "manual" if report else "default")
    card = {"version": version, "mode": "yolo", "method": f"{detector.architecture} 단일 이미지 객체 탐지", "input": f"{detector.image_size} × {detector.image_size}",
            "device": "CPU", "threshold": confidence, "threshold_source": source, "classes": 6,
            "weights": {"file": weights.name, "sha256": sha, "bytes": weights.stat().st_size},
            "dataset": None, "evaluation": None}
    if report:
        test, dataset = report["test"], report["dataset"]["splits"]
        card["dataset"] = {split: dataset[split]["inspection_images"] + dataset[split]["template_controls"] for split in dataset}
        card["evaluation"] = {
            "kind": "detection", "split": "Test", "images": test["positive_images"], "controls": test["template_controls"],
            "iou": test["iou"], "selected": report["threshold"],
            "summary": {
                "location_recall": [test["location_tp"], test["labeled_defects"]],
                "type_recall": [test["type_location_tp"], test["labeled_defects"]],
                "precision": test["type_location_precision"], "f1": test["type_location_f1"],
                "map50": report["standard_detection"]["map50"], "map50_95": report["standard_detection"]["map50_95"],
                "controls_flagged": [test["template_controls_flagged"], test["template_controls"]],
            },
            "by_type": _by_type(test["by_type"]),
            "grid": [{"confidence": row["confidence"], "f1": row["type_location_f1"], "precision": row["type_location_precision"],
                      "recall": row["type_location_recall"]} for row in report["validation_grid"]],
        }
    return card


def _paired(version: str, assets: Path) -> dict:
    card = {"version": version, "mode": "paired", "method": "기준 이미지 비교 + 랜덤 포레스트 후보 분류", "input": "검사·기준 이미지 한 쌍",
            "device": "CPU", "threshold": None, "threshold_source": "validation", "classes": 6,
            "weights": None, "dataset": None, "evaluation": None}
    path = assets / "model.joblib"
    if path.is_file():
        card["weights"] = {"file": path.name, "sha256": _sha256(path), "bytes": path.stat().st_size}
    bench_path = assets / "benchmark.json"
    if not bench_path.is_file():
        return card
    bench = json.loads(bench_path.read_text(encoding="utf-8"))
    test = bench["results"][bench["selected"]]["test"]
    card["threshold"] = test["threshold"]
    card["dataset"] = {split: value["pairs"] for split, value in bench["splits"].items()}
    card["evaluation"] = {
        "kind": "pairs", "split": "Test", "images": bench["splits"]["test"]["pairs"], "selected": test["threshold"],
        "summary": {"precision": test["precision"], "recall": test["recall"], "f1": test["f1"], "type_f1": test["type_f1"],
                    "cpu_ms_median": bench.get("cpu_ms_median")},
        "by_type": _by_type(test["types"]), "grid": [],
    }
    return card
