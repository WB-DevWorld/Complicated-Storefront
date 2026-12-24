"""Proves that the documentation check finds what it should, and lets good documents through."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from check_docs import INDEX, anchors, problems_in  # noqa: E402

FILES = {INDEX, "docs/a.md", "src/lib/config.ts"}


def check(index="[a](docs/a.md)", a="# A page\n", files=FILES):
	return problems_in({INDEX: index, "docs/a.md": a}, files)


class Documents(unittest.TestCase):
	def test_lets_good_documents_through(self):
		self.assertEqual(check(a="# A page\n[index](../PROJECT_KNOWLEDGE_INDEX.md) [here](#a-page) [web](https://example.com/x) `src/lib/config.ts:12` `src/lib/`\n"), [])

	def test_finds_a_link_that_leads_nowhere(self):
		self.assertEqual(len(check(a="[gone](gone.md)")), 1)
		self.assertEqual(len(check(a="[out](../../secret.md)")), 1)

	def test_finds_a_heading_that_is_gone(self):
		self.assertEqual(len(check(index="[a](docs/a.md#old-name)")), 1)

	def test_finds_a_document_missing_from_the_index(self):
		self.assertEqual(check(index="nothing"), [f"docs/a.md: not in {INDEX}"])

	def test_finds_a_file_that_was_renamed(self):
		self.assertIn("docs/a.md:2", check(a="one\n`src/lib/old.ts`")[0])

	def test_leaves_examples_and_patterns_alone(self):
		self.assertEqual(check(a="```\n[x](gone.md) `src/gone.ts`\n```\n`[x](gone.md)` `src/<name>.ts` `deploy-staging`\n"), [])

	def test_lets_a_document_name_a_file_git_ignores(self):
		documents = {INDEX: "[a](docs/a.md)", "docs/a.md": "`docs/live.md` `docs/gone.md`"}
		self.assertEqual(problems_in(documents, FILES, lambda path: path == "docs/live.md"), ["docs/a.md:1: there is no docs/gone.md in this repository"])

	def test_leaves_other_teams_file_names_alone(self):
		name = "docs/lessons/b.md"
		self.assertEqual(problems_in({INDEX: f"[b]({name})", name: "`src/theirs.ts`"}, FILES | {name}), [])

	def test_names_headings_the_way_github_does(self):
		self.assertEqual(anchors("# What's `new`, today?\n## Same\n## Same\n"), {"whats-new-today", "same", "same-1"})


if __name__ == "__main__":
	unittest.main()
