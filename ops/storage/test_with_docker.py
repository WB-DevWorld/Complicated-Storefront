#!/usr/bin/env python3
"""The eight promises of storage_care.py, shown on a real Docker that holds nothing else.

	STORAGE_TEST_DOCKER=throwaway python3 ops/storage/test_with_docker.py

NEVER on a server or on a Docker with anything of value: it makes and removes containers, images and
volumes. It refuses to start when there is already a container or a volume.
"""

import json
import os
import shutil
import signal
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import storage_care as care  # noqa: E402

BASE = "busybox:1.37"
LATER = 40 * 86400


def sh(*args, ok=True, **more):
	done = subprocess.run(["docker", *args], capture_output=True, text=True, **more)
	if ok and done.returncode:
		raise AssertionError(f"docker {' '.join(args)}\n{done.stdout}{done.stderr}")
	return done.stdout.strip() if ok else done


class WithDocker(unittest.TestCase):
	@classmethod
	def setUpClass(cls):
		if os.environ.get("STORAGE_TEST_DOCKER") != "throwaway":
			raise SystemExit("Set STORAGE_TEST_DOCKER=throwaway, and only on a Docker you can lose")
		if sh("ps", "-aq") or sh("volume", "ls", "-q"):
			raise SystemExit("This Docker holds containers or volumes: refusing to test on it")
		sh("pull", "-q", BASE)

	def setUp(self):
		self.folder = Path(tempfile.mkdtemp())
		self.addCleanup(shutil.rmtree, self.folder)
		self.addCleanup(self.empty)

	def empty(self):
		for list_, remove in (
			(("ps", "-aq"), ("rm", "-f", "-v")),
			(("volume", "ls", "-q"), ("volume", "rm")),
			(("image", "ls", "-q", "--filter", "reference=test/*"), ("image", "rm", "-f")),
		):
			found = sorted(set(sh(*list_).split()))
			if found:
				sh(*remove, *found, ok=False)

	# ---- things to look after

	def release(self, team, n, megabytes=2):
		"""An image like a release: its own content, on a shared base."""
		context = self.folder / f"{team}-{n}"
		context.mkdir()
		(context / "data").write_bytes(os.urandom(megabytes * 1_000_000))
		(context / "Dockerfile").write_text(f'FROM {BASE}\nCOPY data /data\nCMD ["sh", "-c", "while :; do date +%s >> /beat; sleep 0.2; done"]\n')
		sh("build", "-q", "-t", f"test/{team}:{n}", str(context))
		time.sleep(0.02)
		return f"test/{team}:{n}"

	def policy(self, environment="staging", cache=None, **changes):
		shop = {"name": "shop", "owner": "Shop team", "images": ["test/shop"], "clean": True, "keep": 2, "wait_hours": 24, "references": [], **changes}
		other = {"name": "other", "owner": "Other team", "images": ["test/other"]}
		p = care.check_policy({"environment": environment, "state": str(self.folder / "state"), "projects": [shop, other]})
		return {**p, "cache": cache} if cache else p

	def clean(self, policy=None, **more):
		policy = policy or self.policy()
		state = care.State(policy["state"])
		state.folder.mkdir(exist_ok=True)
		if not (state.folder / "waiting.json").exists():  # as if seen for the first time long ago
			ids = sh("image", "ls", "-q", "--no-trunc").split()
			state.write("waiting.json", json.dumps({i: time.time() - LATER for i in ids}))
		return care.clean(more.pop("docker", None) or care.Docker(), policy, state, **more)

	def log(self):
		return [json.loads(x) for x in (self.folder / "state/log.jsonl").read_text().splitlines()]

	def images(self, team="shop"):
		return sorted(int(t) for t in sh("image", "ls", f"test/{team}", "--format", "{{.Tag}}").split())

	def facts(self):
		"""What may never change: containers, their start times and restarts, and what volumes hold."""
		ids = sh("ps", "-aq", "--no-trunc").split()
		apps = sh("inspect", "-f", "{{.Id}} {{.State.Status}} {{.State.StartedAt}} {{.RestartCount}} {{.Image}}", *ids).splitlines() if ids else []
		data = {}
		for v in sh("volume", "ls", "-q").split():
			data[v] = sh("run", "--rm", "-v", f"{v}:/v:ro", BASE, "sh", "-c", "cd /v && find . -type f -exec sha256sum {} + | sort")
		return sorted(apps), data

	# ---- the eight promises

	def test_1_running_applications_are_unaffected(self):
		for n in range(1, 7):
			self.release("shop", n)
		sh("run", "-d", "--name", "live", "test/shop:1")  # the oldest, on purpose
		sh("create", "--name", "way-back", "test/shop:2")  # stopped, kept as a way back
		before = self.facts()
		result = self.clean()
		self.assertEqual((result["ok"], self.images()), (True, [1, 2, 5, 6]))
		self.assertEqual(self.facts(), before)
		beats = [int(x) for x in sh("exec", "live", "cat", "/beat").split()]
		self.assertLessEqual(max(b - a for a, b in zip(beats, beats[1:])), 1, "the application paused")
		sh("start", "way-back")
		self.assertEqual(sh("inspect", "-f", "{{.State.Running}}", "way-back"), "true")

	def test_2_and_5_application_and_user_data_are_protected(self):
		for n in range(1, 5):
			self.release("shop", n)
		for volume in ("shop_database", "customer_uploads", "left_behind"):
			sh("volume", "create", volume)
			sh("run", "--rm", "-v", f"{volume}:/v", BASE, "sh", "-c", f"mkdir /v/a; echo {volume} > /v/a/1; head -c 300000 /dev/urandom > /v/2")
		sh("run", "-d", "--name", "database", "-v", "shop_database:/v", "-v", "/anonymous", BASE, "sleep", "1000")
		before = self.facts()
		self.assertEqual(len(before[1]), 4)
		self.assertTrue(self.clean(self.policy(cache={"clean": True, "max_gb": 0.001, "min_free_gb": 0}))["removed"])
		self.assertEqual(self.facts(), before)
		seen = care.look(care.Docker(), self.policy())
		self.assertEqual({v["name"]: bool(v["used_by"]) for v in seen["volumes"] if "_" in v["name"]}, {"shop_database": True, "customer_uploads": False, "left_behind": False})

	def test_3_builds_and_releases_are_protected(self):
		for n in range(1, 6):
			self.release("shop", n)
		release_file = self.folder / "release.env"
		release_file.write_text("IMAGE_TAG=3\nPREVIOUS=" + sh("image", "inspect", "-f", "{{index .RepoDigests 0}}", "test/shop:1"))
		slow = self.folder / "slow"
		slow.mkdir()
		(slow / "Dockerfile").write_text(f"FROM {BASE}\nRUN head -c 20000000 /dev/urandom > /a && sleep 5\nRUN sha256sum /a > /b\n")
		build = subprocess.Popen(["docker", "build", "-q", "-t", "test/slow:1", str(slow)], stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
		time.sleep(2)
		result = self.clean(self.policy(cache={"clean": True, "max_gb": 0.001, "min_free_gb": 0}, references=[str(release_file)]))
		self.assertEqual(self.images(), [1, 3, 4, 5], "a release named in the file was removed")
		self.assertNotIn("trimming cache", [x["event"] for x in self.log()], "cache was trimmed during a build")
		self.assertTrue(result["ok"])
		# Even if the check missed the build, Docker doesn't take what a build is using.
		sh("buildx", "prune", "--force", "--max-used-space", "1000", "--min-free-space", "0")
		self.assertIsNone(build.poll(), "the build was over too soon to prove anything")
		out = build.communicate()[0]
		self.assertEqual(build.returncode, 0, out)

	def test_3b_the_way_back_of_a_swarm_service_stays(self):
		if sh("info", "-f", "{{.Swarm.LocalNodeState}}") == "active":
			self.fail("this Docker is already part of a swarm")
		sh("swarm", "init", "--advertise-addr", "127.0.0.1")
		self.addCleanup(sh, "swarm", "leave", "--force")
		for n in range(1, 6):
			self.release("shop", n)
		flags = ("--detach=false", "--no-resolve-image", "-q")
		sh("service", "create", *flags, "--name", "web", "--stop-grace-period", "1s", "test/shop:1")
		sh("service", "update", *flags, "--image", "test/shop:2", "web")
		for c in sh("ps", "-aq", "--filter", "status=exited").split():
			sh("rm", c)  # now nothing but the service's own memory names release 1
		self.assertTrue(self.clean()["ok"])
		self.assertEqual(self.images(), [1, 2, 4, 5])
		sh("service", "rollback", "--detach=false", "-q", "web")
		self.assertIn("test/shop:1", sh("ps", "--format", "{{.Image}}"))

	def test_4_valuable_cache_is_preserved(self):
		def build(name):
			"""Seconds for a build with a slow first stage, whose cache belongs to no image."""
			context = self.folder / name
			context.mkdir(exist_ok=True)
			(context / "Dockerfile").write_text(
				f"FROM {BASE} AS work\nRUN sleep 2; head -c 30000000 /dev/urandom > /{name}\nRUN sha256sum /{name} > /sum\nFROM {BASE}\nCOPY --from=work /sum /sum\n"
			)
			start = time.monotonic()
			sh("build", "-q", "-t", f"test/{name}:1", str(context))
			return time.monotonic() - start

		sh("buildx", "prune", "--all", "--force")
		sh("image", "rm", BASE)  # Docker 29.0 to 29.9 ignores a cache limit for what is built on a stored image: test_4b
		self.addCleanup(sh, "pull", "-q", BASE)
		cold = [build(name) for name in ("idle", "steady", "busy")]
		time.sleep(1)
		warm = build("busy")
		result = self.clean(self.policy(cache={"clean": True, "max_gb": 0.07, "min_free_gb": 0}))
		self.assertLess(result["cache_after"], result["cache_before"])
		after_limit = build("busy")
		sh("buildx", "prune", "--all", "--force")
		after_emptying = build("busy")
		print(f"\n    seconds: cold {cold[2]:.1f}, warm {warm:.1f}, after the limit {after_limit:.1f}, after emptying everything {after_emptying:.1f}"
			f"; cache {result['cache_before'] / 1e6:.0f} to {result['cache_after'] / 1e6:.0f} MB")
		self.assertLess(after_limit, 1.5, "the cache in daily use was lost")
		self.assertGreater(after_emptying, 2)

	def test_4b_a_limit_without_effect_is_reported(self):
		(self.folder / "Dockerfile").write_text(f"FROM {BASE} AS work\nRUN head -c 30000000 /dev/urandom > /a\nRUN sha256sum /a > /sum\nFROM {BASE}\nCOPY --from=work /sum /sum\n")
		sh("buildx", "prune", "--all", "--force")
		sh("build", "-q", "-t", "test/one:1", str(self.folder))
		result = self.clean(self.policy(cache={"clean": True, "max_gb": 0.01, "min_free_gb": 0}))
		reported = "cache not trimmed" in [x["event"] for x in self.log()]
		if result["cache_after"] < result["cache_before"]:
			self.assertTrue(result["ok"])
			self.assertFalse(reported)
		else:
			self.assertFalse(result["ok"], "the limit had no effect, and nobody was told")
			self.assertTrue(reported)

	def test_6_ownership_and_permissions_are_respected(self):
		for n in range(1, 5):
			self.release("shop", n)
			self.release("other", n)
			self.release("stranger", n)
		sh("tag", "test/other:1", "test/shop:99")  # one image, claimed by two teams
		live = self.policy("production")
		with self.assertRaises(care.Refused):
			self.clean(live)
		with self.assertRaises(care.Refused):
			self.clean(live, approve="another-plan")
		self.assertEqual(self.images(), [1, 2, 3, 4, 99])
		plan = care.plan(care.Docker(), live, care.State(live["state"]))["plan"]
		self.assertTrue(self.clean(live, approve=plan)["ok"])
		self.assertEqual(self.images(), [3, 4, 99])
		self.assertEqual((self.images("other"), self.images("stranger")), ([1, 2, 3, 4],) * 2)
		if os.geteuid() == 0:  # somebody without rights to Docker gets nothing through this program
			os.chmod(self.folder, 0o755)
			done = subprocess.run([sys.executable, HERE / "storage_care.py", "report"], capture_output=True, text=True, user=65534, group=65534, extra_groups=[], cwd="/", env={"PATH": os.environ["PATH"], "HOME": "/tmp"})
			self.assertNotEqual(done.returncode, 0)

	def test_7_races_are_safe(self):
		for n in range(1, 8):
			self.release("shop", n)
		step = iter(range(9))

		def meddle():  # after the plan is made, just before each removal
			n = next(step)
			if n == 0:
				sh("run", "-d", "--name", "late", "test/shop:1")
			if n == 1:
				sh("tag", "test/shop:2", "test/shop:22")
			if n == 2:
				with self.assertRaises(care.Refused):  # a second run at the same time
					self.clean()

		result = self.clean(before_each=meddle)
		self.assertEqual(self.images(), [1, 2, 6, 7, 22])
		self.assertEqual(sorted(result["removed"]), ["test/shop:3", "test/shop:4", "test/shop:5"])
		# The last instant, after the last check: Docker itself refuses.
		with self.assertRaises(RuntimeError):
			care.Docker()("image", "rm", sh("image", "inspect", "-f", "{{.Id}}", "test/shop:1"))
		self.assertEqual(sh("inspect", "-f", "{{.State.Running}}", "late"), "true")

	def test_7b_applications_start_and_stop_all_the_while(self):
		for n in range(1, 13):
			self.release("shop", n, 1)
		over, bad, started = threading.Event(), [], []

		def start_and_stop(numbers):
			while not over.is_set():
				for n in numbers:
					done = sh("run", "--rm", "--pull", "never", f"test/shop:{n}", "true", ok=False)
					started.append(n)
					if done.returncode and "No such image" not in done.stderr:
						bad.append(done.stderr)

		threads = [threading.Thread(target=start_and_stop, args=(x,)) for x in ((1, 2, 3), (4, 5, 6))]
		for t in threads:
			t.start()
		try:
			result = self.clean()
		finally:
			over.set()
			for t in threads:
				t.join()
		self.assertEqual(bad, [])
		self.assertGreater(len(started), 5)
		left = self.images()
		self.assertLessEqual({11, 12}, set(left))
		self.assertEqual(len(left) + len(result["removed"]), 12)
		for n in left:
			sh("run", "--rm", "--pull", "never", f"test/shop:{n}", "true")  # what is left is whole

	def test_8_it_can_be_watched_checked_and_stopped(self):
		for n in range(1, 9):
			self.release("shop", n)
		state = self.folder / "state"
		calls = iter(range(99))

		def stop_after_two():
			if next(calls) == 2:
				(state / "STOP").touch()

		result = self.clean(before_each=stop_after_two)
		self.assertEqual((result["ok"], len(result["removed"]), len(self.images())), (False, 2, 6))
		self.assertEqual([x["event"] for x in self.log()], ["start", "removing", "removed", "removing", "removed", "stopped", "end"])
		self.assertEqual(self.clean()["removed"], [])  # still stopped
		(state / "STOP").unlink()

		# The real program, killed in the middle: the next run goes on.
		file = self.folder / "policy.json"
		file.write_text(json.dumps(self.policy()))
		file.chmod(0o600)
		command = [sys.executable, str(HERE / "storage_care.py"), "clean", "--policy", str(file)]
		for how in (signal.SIGTERM, signal.SIGKILL):
			seen = len(self.log())
			run = subprocess.Popen(command, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
			while run.poll() is None and "removing" not in [x["event"] for x in self.log()[seen:]]:
				time.sleep(0.005)
			run.send_signal(how)
			run.communicate()
			self.assertNotEqual(run.returncode, 0)
			if how == signal.SIGTERM:
				self.assertEqual([x["event"] for x in self.log()][-2:], ["stopped", "end"])
		done = subprocess.run(command, capture_output=True, text=True)
		self.assertEqual((done.returncode, self.images()), (0, [7, 8]), done.stderr)
		again = subprocess.run(command, capture_output=True, text=True)
		self.assertEqual(json.loads(again.stdout)["removed"], [])

		self.assertIn("The log is whole", subprocess.run([*command[:2], "verify", *command[3:]], capture_output=True, text=True).stdout)
		self.assertIn("storage_care_last_run_ok 1", (state / "storage_care.prom").read_text())
		for x in self.log():
			if x["event"] == "removing":
				self.assertTrue(x["image"] and x["why"] and x["project"] == "shop")

	def test_looking_changes_nothing(self):
		for n in range(1, 5):
			self.release("shop", n)
		sh("volume", "create", "data")
		sh("run", "-d", "--name", "live", "test/shop:4")
		file = self.folder / "policy.json"
		file.write_text(json.dumps(self.policy()))
		file.chmod(0o600)

		def everything():
			return self.facts(), sorted(sh("image", "ls", "-a", "--no-trunc", "--format", "{{.ID}} {{.Repository}}:{{.Tag}}").splitlines()), sorted(
				(c["ID"], c["Size"], c["LastUsedAt"]) for c in json.loads(sh("system", "df", "-v", "--format", "json"))["BuildCache"]
			), sorted(str(p) for p in self.folder.rglob("*"))

		before = everything()
		for command in ("report", "plan"):
			done = subprocess.run([sys.executable, HERE / "storage_care.py", command, "--policy", file], capture_output=True, text=True)
			self.assertEqual(done.returncode, 0, done.stderr)
		self.assertIn("Nothing was removed", done.stdout)
		self.assertEqual(everything(), before)


if __name__ == "__main__":
	unittest.main(verbosity=2)
