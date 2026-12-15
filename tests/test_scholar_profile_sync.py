import copy
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import Mock, patch


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import update_google_scholar_citation_history as history
import update_scholar as publications


HISTORY_FIXTURE = Path(__file__).with_name("fixtures") / "google_scholar_2026-12-07.json"


class ScholarProfileSyncTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.history_path = Path(self.directory.name) / "history.json"
        self.metrics_path = Path(self.directory.name) / "metrics.json"
        self.snapshot = json.loads(HISTORY_FIXTURE.read_text(encoding="utf-8"))
        self.previous = {
            "citations": 1232,
            "hIndex": 15,
            "i10Index": 25,
            "lastSuccessfulUpdate": "2026-10-26T17:36:08+08:00",
            "source": "Google Scholar",
            "profileUrl": self.snapshot["profileUrl"],
            "status": "update skipped; previous valid values retained",
            "lastAttempt": "2026-12-07T22:35:12+08:00",
        }
        self.write(self.history_path, self.snapshot)
        self.write(self.metrics_path, self.previous)

    @staticmethod
    def write(path, value):
        path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    def saved_bytes(self):
        return self.history_path.read_bytes(), self.metrics_path.read_bytes()

    def assert_rejected(self, candidate):
        previous = self.saved_bytes()
        with self.assertRaises(ValueError):
            history.save_snapshot(candidate, self.history_path, self.metrics_path)
        self.assertEqual(previous, self.saved_bytes())

    def test_saved_december_7_snapshot_repairs_all_metrics_and_original_date(self):
        with patch.object(history.requests, "get", side_effect=AssertionError("Offline repair must not make a request")):
            self.assertTrue(history.sync_profile_metrics(self.history_path, self.metrics_path))
        result = json.loads(self.metrics_path.read_text(encoding="utf-8"))
        self.assertEqual((1246, 16, 25), (result["citations"], result["hIndex"], result["i10Index"]))
        self.assertEqual("2026-12-07T14:35:16.676157Z", result["lastSuccessfulUpdate"])
        self.assertEqual(result["lastSuccessfulUpdate"], result["lastAttempt"])
        self.assertEqual("Google Scholar via SerpAPI", result["source"])
        self.assertEqual("ZYbNQb8AAAAJ", result["profileId"])
        self.assertEqual(self.snapshot, json.loads(self.history_path.read_text(encoding="utf-8")))

    def response_payload(self):
        return {
            "search_parameters": {"engine": "google_scholar_author", "author_id": history.AUTHOR_ID},
            "cited_by": {
                "table": [{"citations": {"all": 1250}}, {"h_index": {"all": 17}}, {"i10_index": {"all": 26}}],
                "graph": self.snapshot["citationsByYear"],
            },
        }

    def run_fetch(self, payload=None, request_error=None):
        response = Mock()
        response.json.return_value = payload if payload is not None else self.response_payload()
        with (
            patch.dict(os.environ, {"SERPAPI_API_KEY": "offline-test-key"}),
            patch.object(history, "OUTPUT_PATH", self.history_path),
            patch.object(history, "METRICS_PATH", self.metrics_path),
            patch.object(history, "utc_now", return_value="2026-12-08T14:35:16Z"),
            patch.object(history.requests, "get", return_value=response, side_effect=request_error) as request,
        ):
            history.main()
        return request

    def test_new_response_reuses_one_existing_serpapi_query_for_both_files(self):
        request = self.run_fetch()
        request.assert_called_once_with(
            history.API_URL,
            params={"engine": "google_scholar_author", "author_id": "ZYbNQb8AAAAJ", "hl": "en", "api_key": "offline-test-key"},
            timeout=90,
        )
        saved = json.loads(self.history_path.read_text(encoding="utf-8"))
        metrics = json.loads(self.metrics_path.read_text(encoding="utf-8"))
        self.assertEqual((1250, 17, 26), (metrics["citations"], metrics["hIndex"], metrics["i10Index"]))
        self.assertEqual(saved["lastSuccessfulUpdate"], metrics["lastSuccessfulUpdate"])
        self.assertEqual(saved["source"], metrics["source"])

    def test_older_snapshot_cannot_replace_newer_homepage_metrics(self):
        newer = {**self.snapshot, "lastSuccessfulUpdate": "2026-12-08T14:35:16Z", "totalCitations": 1250}
        history.save_snapshot(newer, self.history_path, self.metrics_path)
        self.assert_rejected(self.snapshot)

    def test_history_cannot_regress_even_when_homepage_metrics_are_older(self):
        candidate = {**self.snapshot, "lastSuccessfulUpdate": "2026-12-06T14:35:16Z"}
        self.assert_rejected(candidate)

    def test_wrong_profile_id_or_profile_url_retains_both_files(self):
        for change in (
            {"profileId": "wrong-author"},
            {"profileUrl": "https://scholar.google.com/citations?user=wrong-author"},
            {"profileUrl": "https://example.test/citations?user=ZYbNQb8AAAAJ"},
        ):
            with self.subTest(change=change):
                self.assert_rejected({**self.snapshot, **change})

    def test_wrong_response_author_does_not_write_a_claimed_profile_id(self):
        payload = self.response_payload()
        payload["search_parameters"]["author_id"] = "wrong-author"
        before = self.saved_bytes()
        with self.assertRaises(ValueError):
            self.run_fetch(payload)
        self.assertEqual(before, self.saved_bytes())

    def test_incomplete_snapshot_does_not_replace_any_metric_or_date(self):
        for field in ("totalCitations", "hIndex", "i10Index", "lastSuccessfulUpdate", "source", "profileId", "citationsByYear"):
            with self.subTest(field=field):
                candidate = copy.deepcopy(self.snapshot)
                candidate.pop(field)
                self.assert_rejected(candidate)

    def test_incomplete_response_keeps_the_previous_successful_snapshot(self):
        payload = self.response_payload()
        payload["cited_by"]["table"].pop()
        before = self.saved_bytes()
        with self.assertRaises(ValueError):
            self.run_fetch(payload)
        self.assertEqual(before, self.saved_bytes())

    def test_invalid_numbers_dates_and_non_scholar_sources_are_rejected(self):
        future = (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()
        changes = [
            {"source": "OpenAlex"}, {"status": "error"},
            *({"totalCitations": value} for value in (None, -1, True, 1246.5, "", 2**53)),
            *({"lastSuccessfulUpdate": value} for value in ("invalid", "2026-02-30T00:00:00Z", "2026-12-07", "2026-12-07T14:35:16", future)),
        ]
        for change in changes:
            with self.subTest(change=change):
                self.assert_rejected({**self.snapshot, **change})

    def test_equal_timestamp_is_idempotent_but_conflicting_values_are_rejected(self):
        history.sync_profile_metrics(self.history_path, self.metrics_path)
        before = self.saved_bytes()
        self.assertFalse(history.sync_profile_metrics(self.history_path, self.metrics_path))
        self.assertEqual(before, self.saved_bytes())
        self.assert_rejected({**self.snapshot, "hIndex": 17})

    def test_request_failure_retains_all_previous_values_without_exposing_request_url(self):
        before = self.saved_bytes()
        error = history.requests.ConnectionError("https://serpapi.com/search.json?api_key=private-test-value")
        with self.assertRaisesRegex(RuntimeError, "SerpAPI request failed") as result:
            self.run_fetch(request_error=error)
        self.assertNotIn("private-test-value", str(result.exception))
        self.assertEqual(before, self.saved_bytes())

    def test_direct_scrape_updates_only_publications_and_never_profile_metrics(self):
        path = Path(self.directory.name) / "publications.json"
        self.write(path, [{"id": "paper", "title": "Example solar cell paper", "publicationType": "international-journal", "citationCount": 5}])
        html = '<table><tr class="gsc_a_tr"><td><a class="gsc_a_at">Example solar cell paper</a></td><td class="gsc_a_c"><a href="/citations?cites=123">8</a></td></tr></table>'
        before = self.metrics_path.read_bytes()
        with patch.object(publications, "PUBS", path), patch.object(publications, "METRICS", self.metrics_path), patch.object(publications, "fetch_html", return_value=html):
            publications.main([])
        self.assertEqual(8, json.loads(path.read_text(encoding="utf-8"))[0]["citationCount"])
        self.assertEqual(before, self.metrics_path.read_bytes())

    def test_offline_repair_command_does_not_touch_publications_or_make_requests(self):
        with (
            patch.object(publications, "ROOT", Path(self.directory.name)),
            patch.object(publications, "METRICS", self.metrics_path),
            patch.object(publications, "fetch_html", side_effect=AssertionError("No direct scrape")),
            patch.object(history.requests, "get", side_effect=AssertionError("No SerpAPI request")),
        ):
            target = Path(self.directory.name) / "data/google_scholar_citation_history.json"
            target.parent.mkdir()
            self.write(target, self.snapshot)
            publications.main(["--sync-profile-from-history"])
        self.assertEqual(1246, json.loads(self.metrics_path.read_text(encoding="utf-8"))["citations"])

    @unittest.skipUnless(shutil.which("node"), "Node.js is required for Scholar display tests")
    def test_frontend_snapshot_rendering(self):
        result = subprocess.run(
            [shutil.which("node"), "--test", "tests/scholar_metrics.test.js"],
            cwd=ROOT, capture_output=True, text=True, encoding="utf-8", timeout=30,
        )
        self.assertEqual(0, result.returncode, result.stdout + result.stderr)


if __name__ == "__main__":
    unittest.main()
