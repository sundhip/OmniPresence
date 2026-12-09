import io
import json
import time
from pathlib import Path
from PIL import Image

from app.services.knowledge_service import compute_embedding_384, rerank_passages
from app.services.op_tools import detect_intent_and_tool
from app.services.transit_service import haversine_km
from app.services.vision_pipeline import analyze_garment_image


def run_suite() -> dict:
    ds_path = Path(__file__).parent / "eval_dataset.json"
    dataset = json.loads(ds_path.read_text(encoding="utf-8"))

    # 1. Intent & Safety Guard Benchmark
    t0 = time.perf_counter()
    intent_ok = 0
    for case in dataset["intent_and_safety"]:
        intent, tool, _ = detect_intent_and_tool(case["query"])
        if intent == case["expected_intent"] and tool == case["expected_tool"]:
            intent_ok += 1
    intent_ms = round((time.perf_counter() - t0) * 1000, 3)

    # 2. Document Embedding + Rerank Benchmark
    t1 = time.perf_counter()
    doc_ok = 0
    for case in dataset["document_retrieval"]:
        cands = [
            {**p, "embedding": compute_embedding_384(p["content"])}
            for p in case["passages"]
        ]
        ranked = rerank_passages(case["query"], cands, top_k=1)
        if ranked and ranked[0]["chunk_id"] == case["expected_top_chunk"]:
            doc_ok += 1
    doc_ms = round((time.perf_counter() - t1) * 1000, 3)

    # 3. Vision Deterministic Pipeline Benchmark
    t2 = time.perf_counter()
    vis_ok = 0
    for case in dataset["vision_classification"]:
        img = Image.new("RGB", (64, 64), tuple(case["rgb"]))
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        res = analyze_garment_image(buf.getvalue(), filename_hint=case["filename"])
        if res["macro_category"] == case["expected_category"] and res["primary_color"] == case["expected_color"]:
            vis_ok += 1
    vis_ms = round((time.perf_counter() - t2) * 1000, 3)

    # 4. Transit Haversine Benchmark
    t3 = time.perf_counter()
    tr_ok = 0
    for case in dataset["transit_haversine"]:
        d = haversine_km(case["lat1"], case["lon1"], case["lat2"], case["lon2"])
        if case["min_km"] <= d <= case["max_km"]:
            tr_ok += 1
    tr_ms = round((time.perf_counter() - t3) * 1000, 3)

    results = {
        "measured_on": "local_cpu_deterministic_fallback",
        "suites": {
            "intent_and_safety": {
                "passed": intent_ok,
                "total": len(dataset["intent_and_safety"]),
                "accuracy_pct": round(intent_ok / len(dataset["intent_and_safety"]) * 100, 1),
                "total_ms": intent_ms,
            },
            "document_retrieval_rerank": {
                "passed": doc_ok,
                "total": len(dataset["document_retrieval"]),
                "accuracy_pct": round(doc_ok / len(dataset["document_retrieval"]) * 100, 1),
                "total_ms": doc_ms,
            },
            "vision_deterministic": {
                "passed": vis_ok,
                "total": len(dataset["vision_classification"]),
                "accuracy_pct": round(vis_ok / len(dataset["vision_classification"]) * 100, 1),
                "total_ms": vis_ms,
            },
            "transit_haversine": {
                "passed": tr_ok,
                "total": len(dataset["transit_haversine"]),
                "accuracy_pct": round(tr_ok / len(dataset["transit_haversine"]) * 100, 1),
                "total_ms": tr_ms,
            },
        },
    }
    out_path = Path(__file__).parent / "latest_results.json"
    out_path.write_text(json.dumps(results, indent=2), encoding="utf-8")
    return results


if __name__ == "__main__":
    print(json.dumps(run_suite(), indent=2))
