from __future__ import annotations

import json
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlparse

import requests


AUTHOR_ID = "ZYbNQb8AAAAJ"
API_URL = "https://serpapi.com/search.json"
OUTPUT_PATH = Path("data/google_scholar_citation_history.json")
METRICS_PATH = Path("data/scholar_metrics.json")
SOURCE = "Google Scholar via SerpAPI"


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def as_nonnegative_int(value: Any) -> int | None:
    if isinstance(value, bool) or not isinstance(value, (int, str)):
        return None
    if isinstance(value, str) and not value.strip().isdecimal():
        return None
    number = int(value)
    return number if 0 <= number <= 2**53 - 1 else None


def success_time(value: Any) -> datetime:
    if not isinstance(value, str) or "T" not in value:
        raise ValueError("Snapshot has no valid lastSuccessfulUpdate timestamp.")
    try:
        timestamp = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        raise ValueError("Snapshot has an invalid lastSuccessfulUpdate timestamp.") from None
    if timestamp.utcoffset() is None:
        raise ValueError("Snapshot timestamp must include its timezone.")
    if timestamp > datetime.now(timezone.utc) + timedelta(minutes=5):
        raise ValueError("Snapshot timestamp is in the future.")
    return timestamp


def validated_profile_metrics(snapshot: dict[str, Any]) -> dict[str, Any]:
    """Validate the complete saved Scholar snapshot before mapping any homepage field."""
    if not isinstance(snapshot, dict) or snapshot.get("schemaVersion") != 1:
        raise ValueError("Unsupported Google Scholar snapshot schema.")
    if snapshot.get("status") != "success" or snapshot.get("source") != SOURCE:
        raise ValueError("Snapshot is not a successful Google Scholar SerpAPI response.")
    if snapshot.get("profileId") != AUTHOR_ID:
        raise ValueError("Snapshot profile ID does not match the configured Scholar author.")
    profile_url = urlparse(str(snapshot.get("profileUrl") or ""))
    if (
        profile_url.scheme != "https"
        or profile_url.hostname != "scholar.google.com"
        or profile_url.path != "/citations"
        or parse_qs(profile_url.query).get("user") != [AUTHOR_ID]
    ):
        raise ValueError("Snapshot profile URL does not match the configured Scholar author.")
    success_time(snapshot.get("lastSuccessfulUpdate"))
    metrics = {}
    for field, target in (("totalCitations", "citations"), ("hIndex", "hIndex"), ("i10Index", "i10Index")):
        value = as_nonnegative_int(snapshot.get(field))
        if value is None:
            raise ValueError(f"Snapshot has no valid {field} value.")
        metrics[target] = value
    graph = snapshot.get("citationsByYear")
    if not isinstance(graph, list) or not graph:
        raise ValueError("Snapshot has no annual citation history.")
    years = set()
    for row in graph:
        year = as_nonnegative_int(row.get("year")) if isinstance(row, dict) else None
        count = as_nonnegative_int(row.get("citations")) if isinstance(row, dict) else None
        if year is None or count is None or year < 1900 or year in years:
            raise ValueError("Snapshot has an invalid annual citation history.")
        years.add(year)
    return {
        **metrics,
        "profileId": AUTHOR_ID,
        "profileUrl": snapshot["profileUrl"],
        "source": snapshot["source"],
        "lastSuccessfulUpdate": snapshot["lastSuccessfulUpdate"],
    }


def read_existing(path: Path) -> dict[str, Any]:
    if not path.exists():
        return {}
    value = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(value, dict):
        raise ValueError(f"Existing {path.name} is not a JSON object.")
    return value


def require_current_snapshot(candidate: dict[str, Any], previous: dict[str, Any]) -> None:
    if not previous.get("lastSuccessfulUpdate"):
        return
    incoming_time = success_time(candidate["lastSuccessfulUpdate"])
    previous_time = success_time(previous["lastSuccessfulUpdate"])
    if incoming_time < previous_time:
        raise ValueError("Older Scholar snapshot skipped; previous values and date retained.")
    if incoming_time == previous_time:
        for field in ("citations", "hIndex", "i10Index"):
            if field in previous and previous[field] != candidate[field]:
                raise ValueError("Conflicting Scholar values share the previous snapshot timestamp.")


def homepage_metrics(snapshot: dict[str, Any], previous: dict[str, Any]) -> dict[str, Any]:
    profile = validated_profile_metrics(snapshot)
    require_current_snapshot(profile, previous)
    return {
        **previous,
        **profile,
        "status": "success",
        "lastAttempt": profile["lastSuccessfulUpdate"],
    }


def sync_profile_metrics(history_path: Path, metrics_path: Path) -> bool:
    """Repair homepage metrics offline using the timestamp of the saved snapshot."""
    snapshot = read_existing(history_path)
    previous = read_existing(metrics_path)
    updated = homepage_metrics(snapshot, previous)
    if updated == previous:
        return False
    write_json_atomic(metrics_path, updated)
    return True


def save_snapshot(snapshot: dict[str, Any], history_path: Path, metrics_path: Path) -> None:
    previous_metrics = read_existing(metrics_path)
    updated = homepage_metrics(snapshot, previous_metrics)
    previous_history = read_existing(history_path)
    require_current_snapshot(updated, {
        **previous_history,
        "citations": previous_history.get("totalCitations"),
    })
    # Both payloads are validated before either file changes. Each replacement
    # writes all three metrics, provenance and the snapshot date together.
    if snapshot != previous_history:
        write_json_atomic(history_path, snapshot)
    if updated != previous_metrics:
        write_json_atomic(metrics_path, updated)


def metric_from_table(payload: dict[str, Any], metric_name: str) -> dict[str, int] | None:
    table = payload.get("cited_by", {}).get("table", [])
    if not isinstance(table, list):
        return None
    for row in table:
        metric = row.get(metric_name) if isinstance(row, dict) else None
        if not isinstance(metric, dict):
            continue
        result: dict[str, int] = {}
        for key in ("all", "since_2021", "since_2020"):
            value = as_nonnegative_int(metric.get(key))
            if value is not None:
                result[key] = value
        return result or None
    return None


def write_json_atomic(path: Path, payload: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + ".tmp")
    try:
        temporary.write_text(
            json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        temporary.replace(path)
    finally:
        temporary.unlink(missing_ok=True)


def main() -> None:
    api_key = os.environ.get("SERPAPI_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError("SERPAPI_API_KEY is not configured in GitHub Actions secrets.")

    try:
        response = requests.get(
            API_URL,
            params={
                "engine": "google_scholar_author",
                "author_id": AUTHOR_ID,
                "hl": "en",
                "api_key": api_key,
            },
            timeout=90,
        )
        response.raise_for_status()
    except requests.RequestException:
        # Request exception URLs can contain the API key.
        raise RuntimeError("SerpAPI request failed; previous Scholar snapshot retained.") from None
    payload: dict[str, Any] = response.json()

    if payload.get("error"):
        raise RuntimeError("SerpAPI returned an error response.")
    parameters = payload.get("search_parameters") or {}
    if parameters.get("author_id") != AUTHOR_ID or parameters.get("engine") != "google_scholar_author":
        raise ValueError("SerpAPI response does not identify the configured Scholar author query.")

    raw_graph = payload.get("cited_by", {}).get("graph", [])
    citations_by_year: list[dict[str, int]] = []
    if isinstance(raw_graph, list):
        for item in raw_graph:
            if not isinstance(item, dict):
                continue
            year = as_nonnegative_int(item.get("year"))
            citations = as_nonnegative_int(item.get("citations"))
            if year is None or citations is None or year < 1900:
                continue
            citations_by_year.append({"year": year, "citations": citations})

    citations_by_year.sort(key=lambda row: row["year"])
    if not citations_by_year:
        raise RuntimeError("SerpAPI returned no Google Scholar annual citation graph.")

    citations_metric = metric_from_table(payload, "citations") or {}
    h_index_metric = metric_from_table(payload, "h_index") or {}
    i10_index_metric = metric_from_table(payload, "i10_index") or {}

    output = {
        "schemaVersion": 1,
        "source": SOURCE,
        "status": "success",
        "profileId": AUTHOR_ID,
        "profileUrl": f"https://scholar.google.com/citations?user={AUTHOR_ID}&hl=en",
        "lastSuccessfulUpdate": utc_now(),
        "totalCitations": citations_metric.get("all"),
        "hIndex": h_index_metric.get("all"),
        "i10Index": i10_index_metric.get("all"),
        "citationsByYear": citations_by_year,
    }

    save_snapshot(output, OUTPUT_PATH, METRICS_PATH)
    print(
        f"Saved {len(citations_by_year)} Scholar annual values and synchronized homepage metrics: "
        f"citations={output['totalCitations']}, h={output['hIndex']}, i10={output['i10Index']}; "
        f"snapshot={output['lastSuccessfulUpdate']}."
    )


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"::warning::Google Scholar profile not updated; previous values and date retained. {exc}", file=sys.stderr)
        sys.exit(1)
