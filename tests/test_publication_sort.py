import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


class PublicationSortTests(unittest.TestCase):
    @unittest.skipUnless(shutil.which("node"), "Node.js is required for publication sorting tests")
    def test_publication_sorting_and_collection_rendering(self):
        result = subprocess.run(
            [shutil.which("node"), "--test", "tests/publication_sort.test.js"],
            cwd=ROOT,
            capture_output=True,
            text=True,
            encoding="utf-8",
            timeout=60,
        )
        self.assertEqual(0, result.returncode, result.stdout + result.stderr)

    @unittest.skipUnless(shutil.which("node"), "Node.js is required for award rendering tests")
    def test_awards_and_project_funding_survive_grb_project_ui_refresh(self):
        sys.path.insert(0, str(ROOT / "scripts"))
        from update_grb_projects import patch_project_ui
        from update_grb_project_content import patch_ui

        with tempfile.TemporaryDirectory() as directory:
            temporary_root = Path(directory)
            app_path = temporary_root / "assets/js/app.js"
            css_path = temporary_root / "assets/css/styles.css"
            for target, source in ((app_path, ROOT / "assets/js/app.js"), (css_path, ROOT / "assets/css/styles.css")):
                target.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(source, target)
            for name, refresh in (
                ("funding", lambda: patch_project_ui(app_path)),
                ("content", lambda: patch_ui(temporary_root)),
            ):
                with self.subTest(updater=name):
                    refresh()
                    result = subprocess.run(
                        [shutil.which("node"), "--test", "--test-name-pattern=awards|project funding", "tests/publication_sort.test.js"],
                        cwd=ROOT,
                        env={**os.environ, "COLLECTION_APP_JS_PATH": str(app_path)},
                        capture_output=True,
                        text=True,
                        encoding="utf-8",
                        timeout=60,
                    )
                    self.assertEqual(0, result.returncode, result.stdout + result.stderr)


if __name__ == "__main__":
    unittest.main()
