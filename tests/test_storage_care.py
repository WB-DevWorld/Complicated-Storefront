"""The rules of ops/storage/storage_care.py, without Docker. With Docker: ops/storage/test_with_docker.py."""

import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "ops" / "storage"))
import storage_care as care  # noqa: E402

DAY = 86400
T = 1_800_000_000


def policy(**changes):
	project = {"name": "shop", "owner": "Shop team", "images": ["reg/shop"], "clean": True, "keep": 2, "wait_hours": 24, "references": [], **changes}
	return {"environment": "staging", "state": "/tmp/x", "projects": [project]}


def image(n, project="shop", **changes):
	return {"id": f"sha256:{n:064x}", "names": [f"reg/{project}:release-{n}"], "digests": [f"reg/{project}@sha256:{n:064x}"],
		"size": 1000, "since": T + n, "project": project, "used_by": None, **changes}


def verdicts(images, p, first_seen=None, at=T + 10 * DAY):
	lines, waiting = care.decide({"images": images}, care.check_policy(p), first_seen or {}, at)
	return {int(x["id"][7:], 16): x["verdict"] for x in lines}, waiting


class Deciding(unittest.TestCase):
	def setUp(self):
		self.images = [image(n) for n in range(1, 6)]
		self.old = {i["id"]: T for i in self.images}

	def test_keeps_the_newest_and_waits_before_removing(self):
		first, waiting = verdicts(self.images, policy())
		self.assertEqual(first, {1: "wait", 2: "wait", 3: "wait", 4: "keep", 5: "keep"})
		self.assertEqual(len(waiting), 3)
		self.assertEqual(verdicts(self.images, policy(), waiting, T + 10 * DAY + 23 * 3600)[0][1], "wait")
		self.assertEqual(verdicts(self.images, policy(), waiting, T + 11 * DAY)[0][1], "remove")

	def test_releases_of_the_same_second(self):
		first, second = care.seconds("2026-12-24T13:43:38.397938795Z"), care.seconds("2026-12-24T13:43:38.75664151Z")
		self.assertLess(first, second)
		self.assertEqual(care.seconds("2026-12-24T13:43:38.5Z") - care.seconds("2026-12-24T13:43:38Z"), 0.5)
		for i in self.images[2:4]:  # exactly as old: which one is newer can't be known, so both stay
			i["since"] = T + 4
		self.assertEqual(verdicts(self.images, policy(), self.old)[0], {1: "remove", 2: "remove", 3: "keep", 4: "keep", 5: "keep"})

	def test_use_starts_the_waiting_time_again(self):
		self.images[0]["used_by"] = "stopped container old"
		found, waiting = verdicts(self.images, policy(), self.old)
		self.assertEqual(found[1], "keep")
		self.assertNotIn(self.images[0]["id"], waiting)

	def test_every_doubt_means_keep(self):
		for change in ({"project": None}, {"project": "another"}, {"names": []}, {"names": ["reg/shop:a", "reg/shop:b"]}):
			self.assertEqual(verdicts([{**self.images[0], **change}, *self.images[1:]], policy(), self.old)[0][1], "keep", change)
		self.assertEqual(set(verdicts(self.images, policy(clean=False), self.old)[0].values()), {"keep"})

	def test_a_release_file_protects_what_it_names(self):
		with tempfile.TemporaryDirectory() as folder:
			env = Path(folder, "release.env")
			env.write_text(f"IMAGE={self.images[0]['digests'][0]}\nPREVIOUS=release-2\nPASSWORD=secret-word\n")
			lines, _ = care.decide({"images": self.images}, policy(references=[f"{folder}/*.env"]), self.old, T + 10 * DAY)
			self.assertEqual({x["name"][-1]: x["verdict"] for x in lines}, {"1": "keep", "2": "keep", "3": "remove", "4": "keep", "5": "keep"})
			self.assertNotIn("secret-word", json.dumps(lines))
			env.unlink()  # a file that should be there and isn't: nothing of this team goes
			self.assertEqual(set(verdicts(self.images, policy(references=[f"{folder}/*.env"]), self.old)[0].values()), {"keep"})

	def test_a_release_is_known_by_its_short_and_its_long_name(self):
		commit = "73518f8e80271a0123456789abcdef0123456789"
		short, long, number = ({"id": "sha256:" + "0" * 64, "digests": [], "names": ["reg/shop:" + tag]} for tag in (commit[:12], commit, "2"))
		for text, shop, answer in ((commit, short, True), (f"src-{commit[:7]}", long, True), (commit[:7], long, True), ("TAG=2", number, True), ("TAG=12 " + commit, number, False), ("", long, False)):
			self.assertEqual(care.named(text, shop), answer, text)

	def test_cache_waits_for_builds(self):
		def verdict(size, free, building=False, clean=True):
			p = {"cache": {"clean": clean, "max_gb": 10, "min_free_gb": 12}}
			return care.cache_plan({"cache": {"size": size * care.GB}, "disk": {"free": free * care.GB}, "building": building}, p)["verdict"]

		self.assertEqual([verdict(9, 20), verdict(11, 20), verdict(3, 5), verdict(11, 20, True), verdict(11, 20, clean=False)], ["keep", "trim", "trim", "wait", "keep"])


class Limits(unittest.TestCase):
	def test_unsafe_policies_are_refused(self):
		two = policy()
		two["projects"].append({"name": "other", "owner": "Other team", "images": ["reg/shop"]})
		cache = {"clean": True, "max_gb": 10, "min_free_gb": 12}
		for bad in (
			policy(keep=1), policy(keep=True), policy(wait_hours=1), policy(images=["reg/*"]), policy(images=["reg/shop:latest"]),
			policy(owner=""), policy(references=None), policy(clean="yes"), policy(volumes=["data"]), two,
			{**policy(), "cache": {**cache, "max_gb": 0}}, {**policy(), "cache": {"clean": True}}, {**policy(), "environment": "live"}, {**policy(), "state": "here"},
		):
			with self.assertRaises(care.Refused, msg=json.dumps(bad)):
				care.check_policy(bad)

	def test_only_a_trusted_file_is_a_policy(self):
		with tempfile.TemporaryDirectory() as folder:
			file = Path(folder, "policy.json")
			file.write_text(json.dumps(policy()))
			file.chmod(0o644)
			care.load_policy(file)
			file.chmod(0o666)
			with self.assertRaises(care.Refused):
				care.load_policy(file)

	def test_the_policy_in_this_repository_removes_nothing(self):
		p = care.check_policy(json.loads((ROOT / "ops/storage/policy.staging.json").read_text()))
		self.assertFalse(p["cache"]["clean"] or any(x.get("clean") for x in p["projects"]))

	def test_dangerous_commands_are_not_possible(self):
		for line in (
			"volume rm data", "volume prune -f", "system prune -a", "rm -f app", "container prune", "stop app", "network rm x", "image prune -a",
			"image rm --force x", "image rm -f x", "image rm a b", "builder prune -af", "buildx prune --all --force", "compose down -v", "exec app sh", "run x",
			"image inspect x; rm", "image inspect x\nrm",
		):
			with self.assertRaises(care.Refused, msg=line):
				care.Docker()(*line.split(" "))
		self.assertTrue(set("rmtree unlink rmdir shell=True".split()).isdisjoint((ROOT / "ops/storage/storage_care.py").read_text().replace("(", " ").replace(".", " ").split()))


class Record(unittest.TestCase):
	def test_a_changed_or_lost_line_shows(self):
		with tempfile.TemporaryDirectory() as folder:
			state = care.State(folder)
			for n in range(4):
				state.log("removed", image=f"reg/shop:{n}")
			self.assertEqual(state.verify(), 4)
			lines = state.log_file.read_text().splitlines()
			for changed in ([lines[0], lines[1].replace("shop:1", "shop:9"), *lines[2:]], [lines[0], *lines[2:]], lines[1:]):
				state.log_file.write_text("\n".join(changed) + "\n")
				with self.assertRaises(care.Refused):
					state.verify()

	def test_names_and_sizes(self):
		self.assertEqual([care.repository(r) for r in ("host:5000/a/b:tag", "host:5000/a/b", "a@sha256:1", "a:1@sha256:2")], ["host:5000/a/b", "host:5000/a/b", "a", "a"])
		self.assertEqual([care.size(x) for x in ("0B", "8.19kB", "42MB", "1.5GB")], [0, 8190, 42_000_000, 1_500_000_000])


if __name__ == "__main__":
	unittest.main()
