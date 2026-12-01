import shutil
import subprocess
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


if __name__ == "__main__":
    unittest.main()
