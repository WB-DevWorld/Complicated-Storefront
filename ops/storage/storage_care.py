#!/usr/bin/env python3
"""Shows what fills a Docker server's disk, and can keep build cache and a team's own old images
inside agreed limits. Guide, with the rules it follows: docs/operations/STORAGE.md

	storage_care.py report  [--policy FILE] [--json]   what is there and who owns it. Changes nothing
	storage_care.py plan     --policy FILE  [--json]   what `clean` would remove, and why. Removes nothing
	storage_care.py clean    --policy FILE  [--approve PLAN]   removes what the plan allows
	storage_care.py verify   --policy FILE             checks that nobody changed the log

It can't delete a volume, a container, a network or a file: ALLOWED below holds every Docker command
it may run. To stop it, create the file STOP in its state folder, or send it Ctrl+C or SIGTERM.
"""

import argparse
import fcntl
import glob
import hashlib
import json
import os
import re
import shutil
import signal
import stat
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

GB = 1000**3
# Every Docker command this program may run. The last two are the only ones that remove anything.
# `image rm` has no --force, so Docker itself refuses an image that a container uses.
ALLOWED = [
	re.compile(p)
	for p in (
		r"info --format \S+",
		r"(ps -aq|image ls -q|service ls -q|volume ls -q) ?(--no-trunc)?",
		r"(container|image|service) inspect( [A-Za-z0-9:._/@-]+)+",
		r"system df -v --format json",
		r"buildx history ls --format json",
		r"buildx prune --force --max-used-space \d+ --min-free-space \d+",
		r"image rm [A-Za-z0-9][A-Za-z0-9:._/@-]*",
	)
]
REPOSITORY = re.compile(r"[a-z0-9][a-z0-9._:-]*(/[a-z0-9._-]+)*")


class Refused(Exception):
	"""A safety rule says no. Nothing more is removed."""


class Stopped(Exception):
	"""Somebody asked it to stop."""


class Gone(Exception):
	"""Some of what was asked for went away meanwhile. Holds the answer for the rest."""


class Docker:
	def __init__(self):
		self.child = None
		self.stopping = False

	def stop(self, *_):
		self.stopping = True
		if self.child:
			self.child.terminate()

	def __call__(self, *args):
		line = " ".join(args)
		if not any(p.fullmatch(line) for p in ALLOWED):
			raise Refused(f"docker {line.split(' --')[0]} is not on the list of allowed commands")
		removes = "rm" in args or "prune" in args
		for attempt in range(1 if removes else 5):
			if attempt:  # "system df" fails now and then while a container is ending. Reading again is harmless.
				time.sleep(0.3)
			self.child = subprocess.Popen(
				["docker", *args], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True
			)
			out, err = self.child.communicate()
			code, self.child = self.child.returncode, None
			if code and self.stopping:
				raise Stopped
			if not code or args[1:2] == ("inspect",):
				break
		if code and out and args[1] == "inspect" and all("no such" in x.lower() for x in err.splitlines() if x.strip()):
			raise Gone(out)
		if code:
			raise RuntimeError(f"docker {args[0]} {args[1] if len(args) > 1 else ''}: {err.strip()[:300]}")
		return out

	def rows(self, *args):
		return [json.loads(line) for line in self(*args).splitlines() if line.strip()]

	def inspect(self, kind, ids):
		"""The details of these things. One that went away since it was listed is left out."""
		if not ids:
			return []
		try:
			return json.loads(self(kind, "inspect", *ids))
		except Gone as error:
			return json.loads(error.args[0])


# ---------- the policy


def load_policy(path):
	"""The policy, or Refused. Limits that would be dangerous are refused, not corrected."""
	file = Path(path)
	info = file.stat()
	if info.st_uid not in (0, os.geteuid()) or info.st_mode & (stat.S_IWGRP | stat.S_IWOTH):
		raise Refused("the policy may only be writable by root or by the user who runs this")
	return check_policy(json.loads(file.read_text()))


def check_policy(policy):
	def need(ok, why):
		if not ok:
			raise Refused("policy: " + why)

	def number(value, low):
		return type(value) in (int, float) and value >= low

	known = {"environment", "state", "cache", "projects", "max_images_per_run"}
	need(set(policy) <= known, f"unknown setting {sorted(set(policy) - known)}")
	need(policy.get("environment") in ("development", "staging", "production"), "environment is missing")
	need(str(policy.get("state", "")).startswith("/"), "state must be a full path")
	need(number(policy.get("max_images_per_run", 10), 0), "max_images_per_run must be a number")
	cache = policy.get("cache")
	if cache is not None:
		need(set(cache) == {"clean", "max_gb", "min_free_gb"}, "cache needs clean, max_gb and min_free_gb")
		need(type(cache["clean"]) is bool, "cache.clean must be true or false")
		need(number(cache["max_gb"], 5), "cache.max_gb must be at least 5, or every build starts cold")
		need(number(cache["min_free_gb"], 0), "cache.min_free_gb must be a number")
	seen = {}
	for project in policy.get("projects", []):
		name = project.get("name")
		allowed = {"name", "owner", "images", "clean", "keep", "wait_hours", "references"}
		need(name and project.get("owner"), "every project needs a name and an owner")
		need(set(project) <= allowed, f"{name}: unknown setting {sorted(set(project) - allowed)}")
		need(type(project.get("clean", False)) is bool, f"{name}: clean must be true or false")
		if project.get("clean"):
			need(type(project.get("keep")) is int and project["keep"] >= 2, f"{name}: keep must be 2 or more")
			need(number(project.get("wait_hours"), 24), f"{name}: wait_hours must be 24 or more")
			need(isinstance(project.get("references"), list), f"{name}: name the files that hold its releases, or []")
		for repo in project.get("images", []):
			need(REPOSITORY.fullmatch(repo), f"{name}: {repo!r} must be one full image name, without * or a tag")
			need(repo not in seen, f"{repo} belongs to both {seen.get(repo)} and {name}")
			seen[repo] = name
	return policy


# ---------- looking


def repository(ref):
	ref = ref.split("@")[0]
	return ref.rsplit(":", 1)[0] if ":" in ref.rsplit("/", 1)[-1] else ref


def seconds(text):
	"""Docker's times, with up to nine digits after the point."""
	# The part after the point matters: it is what tells two releases of the same second apart.
	text = re.sub(r"\.(\d+)", lambda m: "." + m[1][:6].ljust(6, "0"), text)
	return datetime.fromisoformat(text.replace("Z", "+00:00")).timestamp()


def size(text):
	number, unit = re.fullmatch(r"([\d.]+)\s*([kKMGT]?)i?B", text).groups()
	return round(float(number) * 1000 ** " KMGT".index(unit.upper() or " "))


def look(docker, policy):
	"""Everything on the server that takes space, with what uses it. Read only."""
	root = docker("info", "--format", "{{.DockerRootDir}}").strip()
	swarm = docker("info", "--format", "{{.Swarm.LocalNodeState}}").strip() == "active"
	manager = swarm and docker("info", "--format", "{{.Swarm.ControlAvailable}}").strip() == "true"
	containers = docker.inspect("container", docker("ps", "-aq", "--no-trunc").split())
	images = {i["Id"]: i for i in docker.inspect("image", sorted(set(docker("image", "ls", "-q", "--no-trunc").split())))}
	services = docker.inspect("service", docker("service", "ls", "-q").split()) if manager else []
	usage = json.loads(docker("system", "df", "-v", "--format", "json"))
	builds = docker.rows("buildx", "history", "ls", "--format", "json")

	used = {}  # image id or reference: what uses it
	for c in containers:
		name = f"{'running' if c['State']['Running'] else 'stopped'} container {c['Name'].lstrip('/')}"
		for key in (c["Image"], c["Config"]["Image"]):
			used.setdefault(key, name)
	for s in services:
		for spec in ("Spec", "PreviousSpec"):  # the previous one is what a rollback starts
			ref = ((s.get(spec) or {}).get("TaskTemplate", {}).get("ContainerSpec") or {}).get("Image")
			if ref:
				# Swarm writes name:tag@digest. Any of its parts may be how the image is known here.
				for key in {ref, ref.split("@")[0], repository(ref) + "@" + ref.split("@")[-1]}:
					used.setdefault(key, f"service {s['Spec']['Name']}" + (" (rollback)" if spec == "PreviousSpec" else ""))

	owner = {repo: p for p in policy.get("projects", []) for repo in p.get("images", [])}
	found = []
	for id_, i in images.items():
		tags, digests = i.get("RepoTags") or [], i.get("RepoDigests") or []
		owners = {(owner.get(repository(r)) or {}).get("name") for r in tags + digests} or {None}
		found.append({
			"id": id_, "names": tags or digests, "digests": digests, "size": i["Size"],
			"since": max(seconds(i["Created"]), seconds((i.get("Metadata") or {}).get("LastTagTime") or "1970-01-01T00:00:00Z")),
			"project": owners.pop() if len(owners) == 1 else None,
			"used_by": next((used[k] for k in [id_, *tags, *digests] if k in used), None),
		})
	mounts = {}
	for c in containers:
		for m in c["Mounts"]:
			if m["Type"] == "volume":
				mounts.setdefault(m["Name"], []).append(c["Name"].lstrip("/"))
	disk = shutil.disk_usage(root)
	cache = usage.get("BuildCache") or []
	done = [b for b in builds if b["status"] == "Completed"]
	return {
		"at": now(), "disk": {"total": disk.total, "free": disk.free, "used_percent": round(100 * (1 - disk.free / disk.total), 1)},
		"images": found,
		"volumes": [
			{"name": v["Name"][:12] + "…" if re.fullmatch(r"[0-9a-f]{64}", v["Name"]) else v["Name"],
			 "size": size(v["Size"]) if v["Size"] != "N/A" else None, "used_by": mounts.get(v["Name"], []),
			 "class": "persistent, in use" if v["Name"] in mounts else "persistent, no container: a person must review it"}
			for v in usage.get("Volumes") or []
		],
		"containers": {"running": sum(c["State"]["Running"] for c in containers), "stopped": sum(not c["State"]["Running"] for c in containers)},
		"cache": {"size": sum(size(c["Size"]) for c in cache), "not_shared_with_images": sum(size(c["Size"]) for c in cache if c["Shared"] == "false"), "records": len(cache)},
		# Either sign is enough. Docker also refuses to remove a record that a build is using.
		"building": any(b["status"] == "Running" for b in builds) or any(c["InUse"] == "true" for c in cache),
		"builds": {"known": len(done), "median_seconds": median([seconds(b["completed_at"]) - seconds(b["created_at"]) for b in done])},
	}


def median(values):
	return sorted(values)[len(values) // 2] if values else None


def now():
	return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


# ---------- deciding


def referenced(project):
	"""The text of the files that say which releases this project may go back to. Never printed."""
	text = []
	for pattern in project.get("references", []):
		files = glob.glob(pattern)
		if not files:
			raise Refused(f"{pattern} doesn't exist, so its releases are unknown")
		for file in files:
			try:
				text.append(Path(file).read_text(errors="replace"))
			except OSError as error:
				raise Refused(f"{file} can't be read, so its releases are unknown") from error
	return "\n".join(text)


def named(text, image):
	"""Does this text name the image: by its fingerprint, its tag, or a commit that one of them shortens?"""
	words = set(re.findall(r"[A-Za-z0-9_.-]+", text))
	commits = re.findall(r"(?<![0-9A-Za-z])[0-9a-f]{7,64}(?![0-9A-Za-z])", text)
	for name in [image["id"], *image["digests"], *image["names"]]:
		part = re.split("[:@]", name)[-1] if repository(name) != name else ""
		if part and (part in words or any(w in part or (len(part) >= 7 and part in w) for w in commits)):
			return True
	return False


def decide(seen, policy, first_seen, at):
	"""One line for every image: keep, wait or remove, and the reason. Every doubt means keep."""
	projects = {p["name"]: p for p in policy.get("projects", [])}
	newest, notes, unclear = {}, {}, {}
	for name, p in projects.items():
		mine = sorted((i for i in seen["images"] if i["project"] == name), key=lambda i: -i["since"])
		last = mine[: p.get("keep", 0)][-1:]  # images exactly as old as the last one kept stay too
		newest[name] = {i["id"] for i in mine if last and i["since"] >= last[0]["since"]}
		try:
			notes[name] = referenced(p)
		except Refused as error:
			unclear[name] = str(error)
	lines, candidates = [], {}
	for i in seen["images"]:
		p = projects.get(i["project"])
		tag = i["names"][0] if i["names"] else ""
		if i["used_by"]:
			verdict, why = "keep", f"in use by {i['used_by']}"
		elif not p:
			verdict, why = "keep", "no single known owner"
		elif not p.get("clean"):
			verdict, why = "keep", f"{p['owner']} hasn't agreed to automatic cleaning"
		elif len(i["names"]) != 1:
			verdict, why = "keep", "it has more than one name, or none"
		elif i["id"] in newest[p["name"]]:
			verdict, why = "keep", f"one of the {p['keep']} newest of {p['name']}"
		elif p["name"] in unclear:
			verdict, why = "keep", unclear[p["name"]]
		elif named(notes[p["name"]], i):
			verdict, why = "keep", "named in a release file"
		else:
			candidates[i["id"]] = first_seen.get(i["id"], at)
			ready = candidates[i["id"]] + p["wait_hours"] * 3600
			verdict = "remove" if at >= ready else "wait"
			why = f"older than the {p['keep']} newest of {p['name']}, and nothing uses it"
			if verdict == "wait":
				why += f"; may go after {datetime.fromtimestamp(ready, timezone.utc):%Y-%m-%d %H:%M} UTC"
		lines.append({"id": i["id"], "name": tag or i["id"][:19], "size": i["size"], "project": i["project"], "verdict": verdict, "why": why})
	lines.sort(key=lambda x: (x["verdict"] != "remove", x["verdict"] != "wait", -x["size"]))
	return lines, candidates


def cache_plan(seen, policy):
	c = policy.get("cache")
	if not c:
		return {"verdict": "keep", "why": "the policy sets no limit"}
	size_, free = seen["cache"]["size"], seen["disk"]["free"]
	over = size_ > c["max_gb"] * GB or free < c["min_free_gb"] * GB
	why = f"cache {gb(size_)} of {c['max_gb']} GB, disk {gb(free)} free, wanted {c['min_free_gb']} GB"
	if not over:
		return {"verdict": "keep", "why": why}
	if not c["clean"]:
		return {"verdict": "keep", "why": why + "; cleaning is switched off"}
	if seen["building"]:
		return {"verdict": "wait", "why": why + "; a build is running"}
	return {"verdict": "trim", "why": why + "; the least recently used goes first"}


def plan(docker, policy, state, at=None):
	seen = look(docker, policy)
	at = time.time() if at is None else at
	lines, candidates = decide(seen, policy, state.first_seen(), at)
	removable = [x for x in lines if x["verdict"] == "remove"][: policy.get("max_images_per_run", 10)]
	cache = cache_plan(seen, policy)
	# The same work always has the same name, so a yes can't be used for other work.
	key = json.dumps([policy, sorted(x["id"] for x in removable), cache["verdict"]], sort_keys=True)
	return {"plan": hashlib.sha256(key.encode()).hexdigest()[:12], "seen": seen, "images": lines, "remove": removable, "cache": cache, "candidates": candidates}


# ---------- the record


class State:
	"""The state folder: the lock, the log, the waiting times and the figures for monitoring."""

	def __init__(self, folder):
		self.folder = Path(folder)
		self.log_file = self.folder / "log.jsonl"

	def open(self):
		self.folder.mkdir(mode=0o750, parents=True, exist_ok=True)
		self.lock = open(self.folder / "lock", "w")
		try:
			fcntl.flock(self.lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
		except BlockingIOError:
			self.lock.close()
			raise Refused("another run is busy") from None

	def stopped(self):
		return (self.folder / "STOP").exists()

	def first_seen(self):
		try:
			return json.loads((self.folder / "waiting.json").read_text())
		except FileNotFoundError:
			return {}

	def write(self, name, text):
		part = self.folder / (name + ".part")
		part.write_text(text)
		part.replace(self.folder / name)

	def log(self, event, **facts):
		"""Each line holds a fingerprint of the one before it, so a changed or lost line shows."""
		last = "start"
		if self.log_file.exists():
			lines = self.log_file.read_text().splitlines()
			last = hashlib.sha256(lines[-1].encode()).hexdigest() if lines else last
		line = json.dumps({"at": now(), "event": event, **facts, "after": last}, ensure_ascii=False)
		with open(self.log_file, "a") as f:
			f.write(line + "\n")
			f.flush()
			os.fsync(f.fileno())

	def verify(self):
		last = "start"
		lines = self.log_file.read_text().splitlines()
		for number, line in enumerate(lines, 1):
			try:
				ok = json.loads(line)["after"] == last
			except (ValueError, KeyError):
				ok = False
			if not ok:
				raise Refused(f"line {number} of the log doesn't follow the line before it")
			last = hashlib.sha256(line.encode()).hexdigest()
		return len(lines)

	def metrics(self, seen, ok):
		"""For the node exporter's textfile collector."""
		values = {
			"storage_care_disk_free_bytes": seen["disk"]["free"], "storage_care_build_cache_bytes": seen["cache"]["size"],
			"storage_care_images": len(seen["images"]), "storage_care_volumes_without_container": sum(not v["used_by"] for v in seen["volumes"]),
			"storage_care_last_run_timestamp_seconds": int(time.time()), "storage_care_last_run_ok": int(ok),
		}
		self.write("storage_care.prom", "".join(f"# TYPE {k} gauge\n{k} {v}\n" for k, v in values.items()))


# ---------- cleaning


def clean(docker, policy, state, *more, **options):
	"""Remove what the plan allows. Only one run at a time."""
	state.open()
	try:
		return clean_alone(docker, policy, state, *more, **options)
	finally:
		state.lock.close()


def clean_alone(docker, policy, state, approve=None, at=None, before_each=lambda: None):
	"""One thing at a time, looking again before each."""
	made = plan(docker, policy, state, at)
	work = bool(made["remove"]) or made["cache"]["verdict"] == "trim"
	# The waiting time starts when something is first seen to be unused, and starts again if it was used since.
	state.write("waiting.json", json.dumps(made["candidates"]))
	if policy["environment"] == "production" and work and approve != made["plan"]:
		raise Refused(f"production needs a yes to this exact plan: --approve {made['plan']}")

	def go_on():
		if docker.stopping or state.stopped():
			raise Stopped

	free = made["seen"]["disk"]["free"]
	state.log("start", plan=made["plan"], environment=policy["environment"], free=free, cache=made["seen"]["cache"]["size"])
	removed, ok = [], True
	try:
		for item in made["remove"]:
			before_each()
			go_on()
			again = plan(docker, policy, state, at)
			line = next((x for x in again["images"] if x["id"] == item["id"]), None)
			if not line or line["verdict"] != "remove" or line["name"] != item["name"]:
				state.log("kept", image=item["name"], why=line["why"] if line else "it is already gone")
				continue
			# Looking at a whole server takes a second. This last question takes a blink.
			newest = docker.inspect("image", [item["id"]])
			if not newest or (newest[0].get("RepoTags") or newest[0].get("RepoDigests")) != [item["name"]]:
				state.log("kept", image=item["name"], why="its names changed just now")
				continue
			state.log("removing", image=item["name"], id=item["id"], size=item["size"], project=item["project"], why=item["why"])
			try:
				# By its id: if somebody gives the name to a new image meanwhile, that one stays.
				docker("image", "rm", item["id"])
				removed.append(item["name"])
				state.log("removed", image=item["name"])
			except RuntimeError as error:
				ok = False
				state.log("kept", image=item["name"], why=str(error))
		if made["cache"]["verdict"] == "trim":
			before_each()
			go_on()
			seen = look(docker, policy)
			again = cache_plan(seen, policy)
			if again["verdict"] == "trim":
				limit = policy["cache"]
				state.log("trimming cache", size=seen["cache"]["size"], why=again["why"])
				try:
					docker("buildx", "prune", "--force", "--max-used-space", str(int(limit["max_gb"] * GB)), "--min-free-space", str(int(limit["min_free_gb"] * GB)))
					left = look(docker, policy)
					if left["cache"]["size"] >= seen["cache"]["size"] and cache_plan(left, policy)["verdict"] == "trim":
						ok = False
						state.log("cache not trimmed", why="the limit had no effect: images use what is left, or this Docker counts wrongly (29.0 to 29.9 with the containerd image store)")
				except RuntimeError as error:
					ok = False
					state.log("cache not trimmed", why=str(error))
			else:
				state.log("cache kept", why=again["why"])
		go_on()
	except Stopped:
		state.log("stopped", by="STOP file" if state.stopped() else "signal", removed=len(removed))
		ok = False
	except RuntimeError as error:  # Docker stopped answering: leave everything else alone
		state.log("failed", why=str(error), removed=len(removed))
		ok = False
	after = look(docker, policy)
	state.log("end", ok=ok, removed=len(removed), free=after["disk"]["free"], gained=after["disk"]["free"] - free, cache=after["cache"]["size"])
	state.metrics(after, ok)
	return {"plan": made["plan"], "ok": ok, "removed": removed, "free_before": free, "free_after": after["disk"]["free"],
		"cache_before": made["seen"]["cache"]["size"], "cache_after": after["cache"]["size"]}


# ---------- printing


def gb(value):
	return "unknown" if value is None else f"{value / GB:.2f} GB"


def show(seen):
	d, c, b = seen["disk"], seen["cache"], seen["builds"]
	print(f"{seen['at']}  disk {d['used_percent']}% used, {gb(d['free'])} free of {gb(d['total'])}")
	print(f"Build cache  {gb(c['size'])}, of which {gb(c['not_shared_with_images'])} belongs to no image")
	print(f"Builds       {b['known']} known, half took under {b['median_seconds'] or 0:.0f} s. Building now: {'yes' if seen['building'] else 'no'}")
	print(f"Containers   {seen['containers']['running']} running, {seen['containers']['stopped']} stopped")
	groups = {}
	for i in seen["images"]:
		g = groups.setdefault(i["project"] or "no known owner", [0, 0, 0])
		g[0] += 1
		g[1] += bool(i["used_by"])
		g[2] += i["size"]
	print("\nImages by project (layers that images share are counted more than once)")
	for name, (count, used, total) in sorted(groups.items(), key=lambda x: -x[1][2]):
		print(f"  {name:28} {count:4} images, {used:3} in use  {gb(total):>12}")
	print("\nVolumes: this program never removes one")
	for v in sorted(seen["volumes"], key=lambda v: -(v["size"] or 0)):
		print(f"  {gb(v['size']):>12}  {v['name']:44} {', '.join(v['used_by']) or 'NO CONTAINER: a person must review it'}")


def main():
	parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
	parser.add_argument("command", choices=("report", "plan", "clean", "verify"))
	parser.add_argument("--policy")
	parser.add_argument("--json", action="store_true")
	parser.add_argument("--approve", metavar="PLAN")
	args = parser.parse_args()
	docker = Docker()
	signal.signal(signal.SIGTERM, docker.stop)
	signal.signal(signal.SIGINT, docker.stop)
	try:
		if args.command != "report" and not args.policy:
			parser.error("this command needs --policy")
		policy = load_policy(args.policy) if args.policy else {}
		if args.command == "report":
			seen = look(docker, policy)
			print(json.dumps(seen)) if args.json else show(seen)
			return 0
		state = State(policy["state"])
		if args.command == "verify":
			print(f"The log is whole: {state.verify()} lines")
		elif args.command == "plan":
			made = plan(docker, policy, state)
			if args.json:
				print(json.dumps(made))
				return 0
			print(f"Plan {made['plan']} for {policy['environment']}. Nothing was removed.")
			print(f"Build cache: {made['cache']['verdict']}. {made['cache']['why']}")
			for x in made["images"]:
				print(f"  {x['verdict']:6} {gb(x['size']):>9}  {x['name']}: {x['why']}")
		else:
			result = clean(docker, policy, state, args.approve)
			print(json.dumps(result))
			return 0 if result["ok"] else 1
	except Refused as error:
		print(f"Refused: {error}", file=sys.stderr)
		return 3
	except Stopped:
		print("Stopped before anything was removed", file=sys.stderr)
		return 1
	except (RuntimeError, OSError, ValueError, KeyError) as error:
		print(f"Failed: {error}", file=sys.stderr)
		return 1
	return 0


if __name__ == "__main__":
	sys.exit(main())
