"""The two tables beside docs/architecture/PRODUCT-KINDS.md fit together."""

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

	def test_every_kind_has_facts_and_one_or_more_kinds_of_the_pim(self):
		self.assertEqual({row["kind"] for row in self.matrix}, self.kinds)
		named = [code for row in read("kinds.csv") for code in row["pim_kinds"].split()]
		self.assertEqual(len(named), len(set(named)))
		self.assertTrue(all(row["pim_kinds"] for row in read("kinds.csv")))

	def test_no_line_twice_and_every_condition_said(self):
		lines = [(row["kind"], row["fact"]) for row in self.matrix]
		self.assertEqual(len(lines), len(set(lines)))
		for row in self.matrix:
			self.assertIn(row["level"], {"must", "if", "should"})
			self.assertEqual(row["level"] == "if", bool(row["when"]), row)

	def test_a_fact_means_the_same_everywhere(self):
		same = ("label", "pim_codes", "value", "unit", "may_differ_by_version", "schema_org", "google_feed")
		seen = {}
		for row in self.matrix:
			self.assertEqual(seen.setdefault(row["fact"], [row[x] for x in same]), [row[x] for x in same], row["fact"])


if __name__ == "__main__":
	unittest.main()
