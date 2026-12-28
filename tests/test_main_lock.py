"""The lock on main waits for jobs by their names. A name that no job has would stop every pull request for ever."""
import json
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
from only_documents import only_documents  # noqa: E402

read = lambda name: (ROOT / ".github" / name).read_text(encoding="utf-8")


class MainLock(unittest.TestCase):
    def test_waits_for_exactly_the_jobs_of_checks_yml(self):
        rules = {r["type"]: r.get("parameters") for r in json.loads(read("rulesets/main.json"))["rules"]}
        waits = [c["context"] for c in rules["required_status_checks"]["required_status_checks"]]
        jobs = re.findall(r"^  ([a-z-]+):$", read("workflows/checks.yml").split("\njobs:\n")[1], re.M)
        self.assertEqual(sorted(waits), sorted(jobs))
        said = re.search(r"for job in (.+); do", read("workflows/documents.yml")).group(1).split()
        self.assertEqual(sorted(said), sorted(jobs))

    def test_both_files_mean_the_same_by_documents(self):
        for name, word in (("checks.yml", "paths-ignore"), ("documents.yml", "paths")):
            found = re.findall(rf"^    {word}: (.+)$", read(f"workflows/{name}"), re.M)
            self.assertEqual(found, ['["docs/**", "**/*.md"]'] * 2, name)

    def test_only_documents_are_only_documents(self):
        for names in (["README.md"], ["docs/a/b.png", "backend/README.md", ""]):
            self.assertTrue(only_documents(names), names)
        for names in ([], [""], ["README.md", "src/a.ts"], ["src/docs/a.ts"], ["a.mdx"], ["docs"], ["a.md"] * 3000):
            self.assertFalse(only_documents(names), names[:3])


if __name__ == "__main__":
    unittest.main()
