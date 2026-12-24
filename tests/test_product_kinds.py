"""The three tables beside docs/architecture/PRODUCT-KINDS.md fit together."""

import csv
import unittest
from pathlib import Path

FOLDER = Path(__file__).parent.parent / "docs/architecture/product-kinds"


def read(name):
	with (FOLDER / name).open(encoding="utf8", newline="") as file:
		return list(csv.DictReader(file))


class ProductKinds(unittest.TestCase):
	def setUp(self):
		self.kinds = {row["kind"] for row in read("kinds.csv")}
		self.matrix = read("matrix.csv")
		self.rules = read("categories.csv")

	def test_every_kind_has_facts_and_categories(self):
		self.assertEqual({row["kind"] for row in self.matrix}, self.kinds)
		self.assertEqual({row["kind"] for row in self.rules}, self.kinds)

	def test_every_main_category_of_google_has_a_kind(self):
		roots = {row["path"] for row in self.rules if " > " not in row["path"]}
		self.assertEqual({row["path"].split(" > ")[0] for row in self.rules}, roots)
		self.assertEqual(len(roots), 21)

	def test_no_line_twice_and_every_condition_said(self):
		lines = [(row["kind"], row["fact"]) for row in self.matrix]
		self.assertEqual(len(lines), len(set(lines)))
		self.assertEqual(len(self.rules), len({row["path"] for row in self.rules}))
		for row in self.matrix:
			self.assertIn(row["level"], {"must", "if", "should"})
			self.assertEqual(row["level"] == "if", bool(row["when"]), row)

	def test_a_fact_means_the_same_everywhere(self):
		same = ("label", "value", "unit", "may_differ_by_version", "schema_org", "google_feed")
		seen = {}
		for row in self.matrix:
			self.assertEqual(seen.setdefault(row["fact"], [row[x] for x in same]), [row[x] for x in same], row["fact"])


if __name__ == "__main__":
	unittest.main()
