"""Wait for the GA4 data commit to finish deploying, including replacement builds."""

from __future__ import annotations

import json
import os
import re
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen


PAGES_WORKFLOW_PATH = "dynamic/pages/pages-build-deployment"


def github_get(repository, api_path, token):
    request = Request(
        f"https://api.github.com/repos/{repository}{api_path}",
        headers={
            "Accept": "application/vnd.github+json",
            "Authorization": f"Bearer {token}",
            "X-GitHub-Api-Version": "2026-03-10",
            "User-Agent": "weihaochiu-pages-deployment-check",
        },
    )
    try:
        with urlopen(request, timeout=15) as response:
            return json.load(response)
    except HTTPError as error:
        raise RuntimeError(
            f"GitHub API {api_path} failed with HTTP {error.code}."
        ) from error
    except (URLError, TimeoutError) as error:
        raise RuntimeError(f"Unable to read GitHub API {api_path}.") from error


def wait_for_deployment(repository, expected_sha, token, *, timeout=180, interval=5):
    deadline = time.monotonic() + timeout
    query = urlencode({"head_sha": expected_sha, "per_page": 100})
    last_status = "No Pages build observed."

    while time.monotonic() < deadline:
        build = github_get(repository, "/pages/builds/latest", token)
        last_status = (
            f"Latest Pages build: commit={build.get('commit')} "
            f"status={build.get('status')} "
            f"error={(build.get('error') or {}).get('message') or 'none'}"
        )
        print(last_status, flush=True)
        if build.get("commit") == expected_sha and build.get("status") == "built":
            print(f"GitHub Pages deployed expected commit {expected_sha}.", flush=True)
            return build

        payload = github_get(repository, f"/actions/runs?{query}", token)
        runs = [
            run for run in payload.get("workflow_runs", [])
            if run.get("head_sha") == expected_sha
            and run.get("path") == PAGES_WORKFLOW_PATH
        ]
        run_status = ", ".join(
            f"{run.get('id')}={run.get('status')}/{run.get('conclusion')}"
            for run in runs
        ) or "none"
        last_status += f"; Pages runs for expected commit: {run_status}"
        print(f"Pages runs for expected commit: {run_status}", flush=True)
        for run in runs:
            if run.get("status") == "completed" and run.get("conclusion") == "success":
                print(
                    f"GitHub Pages deployed expected commit {expected_sha} "
                    f"in successful Pages run {run['id']}.",
                    flush=True,
                )
                return run

        # A cancelled duplicate can report 'errored' while its replacement deploys.
        # Keep checking the exact commit until a successful deployment or the deadline.
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            break
        time.sleep(min(interval, remaining))

    raise TimeoutError(
        f"Timed out waiting for GitHub Pages to deploy expected commit {expected_sha}. "
        f"{last_status}"
    )


def main():
    repository = os.getenv("GITHUB_REPOSITORY", "")
    expected_sha = os.getenv("EXPECTED_SHA", "")
    token = os.getenv("GH_TOKEN", "")
    if not re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", repository):
        raise ValueError("GITHUB_REPOSITORY must be owner/repository.")
    if not re.fullmatch(r"[0-9a-f]{40}", expected_sha):
        raise ValueError("EXPECTED_SHA must be a full commit SHA.")
    if not token:
        raise ValueError("GH_TOKEN is required to read Pages builds and Actions runs.")
    wait_for_deployment(repository, expected_sha, token)


if __name__ == "__main__":
    try:
        main()
    except (RuntimeError, TimeoutError, ValueError) as error:
        raise SystemExit(str(error))
