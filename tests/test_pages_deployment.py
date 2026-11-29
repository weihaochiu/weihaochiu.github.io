"""Exercise Pages cancellation/replacement races without network requests or sleeps."""

import io
import sys
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError


sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import wait_for_pages_deployment as pages


SHA = "a" * 40
OTHER_SHA = "b" * 40


def build(status, sha=SHA):
    return {"commit": sha, "status": status, "error": {"message": None}}


def run(run_id, status="completed", conclusion="success", **overrides):
    return {
        "id": run_id,
        "head_sha": SHA,
        "path": "dynamic/pages/pages-build-deployment",
        "status": status,
        "conclusion": conclusion,
        **overrides,
    }


class PagesDeploymentTests(unittest.TestCase):
    def wait(self, snapshots, timeout=15):
        clock = [0]
        current = [-1]

        def fetch(repository, api_path, token):
            if api_path == "/pages/builds/latest":
                current[0] = min(current[0] + 1, len(snapshots) - 1)
                return snapshots[current[0]][0]
            self.assertIn(f"head_sha={SHA}", api_path)
            return {"workflow_runs": snapshots[current[0]][1]}

        def sleep(seconds):
            clock[0] += seconds

        with (
            patch.object(pages, "github_get", side_effect=fetch),
            patch.object(pages.time, "monotonic", side_effect=lambda: clock[0]),
            patch.object(pages.time, "sleep", side_effect=sleep),
            redirect_stdout(io.StringIO()),
        ):
            result = pages.wait_for_deployment(
                "owner/repo", SHA, "test-token", timeout=timeout, interval=5
            )
        return result, clock[0]

    def test_matching_built_commit_succeeds(self):
        result, elapsed = self.wait([(build("built"), [])])
        self.assertEqual(SHA, result["commit"])
        self.assertEqual(0, elapsed)

    def test_cancelled_duplicate_waits_for_replacement_success(self):
        errored = build("errored")
        errored["error"]["message"] = "Page build failed."
        cancelled = run(1, conclusion="cancelled")
        result, elapsed = self.wait([
            (errored, [cancelled]),
            (errored, [cancelled, run(2, "in_progress", None)]),
            (errored, [cancelled, run(2)]),
        ])
        self.assertEqual(2, result["id"])
        self.assertEqual(10, elapsed)

    def test_errored_build_can_later_become_built(self):
        result, elapsed = self.wait([
            (build("errored"), [run(1, conclusion="cancelled")]),
            (build("building"), [run(2, "in_progress", None)]),
            (build("built"), []),
        ])
        self.assertEqual("built", result["status"])
        self.assertEqual(10, elapsed)

    def test_unrelated_success_does_not_satisfy_deployment(self):
        for unrelated in [
            run(1, head_sha=OTHER_SHA),
            run(2, path=".github/workflows/update-ga4-summary.yml"),
        ]:
            with self.subTest(run=unrelated), self.assertRaises(TimeoutError):
                self.wait([(build("built", OTHER_SHA), [unrelated])])

    def test_in_progress_run_with_success_conclusion_is_not_complete(self):
        with self.assertRaises(TimeoutError):
            self.wait([(build("building"), [run(1, "in_progress")])])

    def test_cancelled_or_failed_runs_never_count_as_success(self):
        for conclusion in ["cancelled", "failure", "timed_out", "action_required"]:
            with self.subTest(conclusion=conclusion):
                with self.assertRaisesRegex(TimeoutError, f"1=completed/{conclusion}"):
                    self.wait([(build("errored"), [run(1, conclusion=conclusion)])])

    def test_no_matching_build_or_runs_times_out(self):
        with self.assertRaisesRegex(TimeoutError, f"expected commit {SHA}"):
            self.wait([(build("built", OTHER_SHA), [])])

    def test_api_permission_error_fails_without_exposing_token(self):
        error = HTTPError("https://api.github.com/", 403, "Forbidden", {}, None)
        with patch.object(pages, "urlopen", side_effect=error):
            with self.assertRaisesRegex(RuntimeError, "HTTP 403") as raised:
                pages.github_get("owner/repo", "/pages/builds/latest", "private-token")
        self.assertNotIn("private-token", str(raised.exception))


if __name__ == "__main__":
    unittest.main()
