#!/usr/bin/env python3
"""This repository is public. Fail if a tracked file holds a server address, a sign-in to a
server, a private email address or anything that looks like a key.

The same check as cetech_pim and cetech_commerce_bridge use. The site names under
cetechbpa.com are allowed here, because the guides name them.

Addresses for examples and tests: 192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24 (RFC 5737).
Names of staff and business figures cannot be recognised by a script: leave them out by hand.
The report names the file and line, never the value, because the log is public too.
"""

import ipaddress
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKIP = {"scripts/check_public_safe.py"}
PICTURES = {".png", ".jpg", ".jpeg", ".webp", ".avif", ".gif", ".ico", ".woff2"}
ALLOWED_NETS = [
	ipaddress.ip_network(net)
	for net in (
		"127.0.0.0/8",
		"0.0.0.0/32",
		"10.0.0.0/8",
		"192.0.2.0/24",
		"198.51.100.0/24",
		"203.0.113.0/24",
		# The public name servers the CI workflow uses.
		"1.1.1.1/32",
		"8.8.8.8/32",
	)
]
# Cloudflare's published networks (https://www.cloudflare.com/ips). Only a whole network passes, as
# it is written there. One address inside it is still stopped: it could be ours.
CLOUDFLARE = {
	"173.245.48.0/20", "103.21.244.0/22", "103.22.200.0/22", "103.31.4.0/22", "141.101.64.0/18",
	"108.162.192.0/18", "190.93.240.0/20", "188.114.96.0/20", "197.234.240.0/22", "198.41.128.0/17",
	"162.158.0.0/15", "104.16.0.0/13", "104.24.0.0/14", "172.64.0.0/13", "131.0.72.0/22",
}
IPV4 = re.compile(r"(?<![\w.])(\d{1,3}(?:\.\d{1,3}){3})(?![\w.])")
# A four-part version number, such as "WOOCS 1.5.7.1", reads like an address.
VERSION_BEFORE = re.compile(r"(?:\bv|version|==|@v|WOOCS)\s*$", re.I)
RULES = (
	("a sign-in to a server", re.compile(r"\b(?:root|ubuntu|debian|admin)@\d{1,3}(?:\.\d{1,3}){3}")),
	("an old practice host", re.compile(r"\bdedyn\.io\b", re.I)),
	("a private email address", re.compile(r"@(?:gmail|googlemail|yahoo|hotmail|outlook|icloud)\.", re.I)),
	("an NFS share id", re.compile(r"share-[0-9a-f]{8}-[0-9a-f]{4}-", re.I)),
	("a private key", re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----")),
	("a GitHub token", re.compile(r"\b(?:ghp|gho|ghs|ghu|ghr|github_pat)_[A-Za-z0-9_]{20,}")),
	("a WooCommerce key", re.compile(r"\bc[ks]_[0-9a-f]{40}\b")),
	("an AI provider key", re.compile(r"\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{32,}")),
	("a payment provider key", re.compile(r"\b[sp]k_live_[A-Za-z0-9]{20,}")),
	("a Medusa secret key", re.compile(r"\bsk_[0-9a-f]{64}\b")),
	("an AWS key", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
	("an encryption key", re.compile(r"encryption_key\"?\s*[:=]\s*\"?[A-Za-z0-9_\-=]{20,}")),
)


def problems_in(text):
	"""(line number, what it looks like) for each line that should not be public."""
	found = []
	for number, line in enumerate(text.splitlines(), 1):
		for match in IPV4.finditer(line):
			if VERSION_BEFORE.search(line[: match.start()]):
				continue
			network = re.match(r"/\d+", line[match.end() :])
			if network and match.group(1) + network.group() in CLOUDFLARE:
				continue
			try:
				address = ipaddress.ip_address(match.group(1))
			except ValueError:
				continue
			if not any(address in net for net in ALLOWED_NETS):
				found.append((number, "a real internet address (use one from 192.0.2.0/24)"))
		found += [(number, label) for label, rule in RULES if rule.search(line)]
	return found


def unreadable(name):
	"""What is wrong with a tracked file that is not text. Nothing, for a picture or a font."""
	if Path(name).suffix.lower() in PICTURES:
		return []
	return ["not text, so nobody can see what is in it (a database dump?)"]


def main():
	listed = subprocess.run(["git", "ls-files", "-z"], cwd=ROOT, capture_output=True, text=True, check=True)
	names = [name for name in listed.stdout.split("\0") if name and name not in SKIP]
	problems = []
	for name in names:
		try:
			text = (ROOT / name).read_text(encoding="utf-8")
		except UnicodeDecodeError:
			problems += [f"{name}: {label}" for label in unreadable(name)]
			continue
		except (IsADirectoryError, FileNotFoundError):
			continue
		problems += [f"{name}:{number}: {label}" for number, label in problems_in(text)]
	if problems:
		print("This repository is public. Put a placeholder in these places, or take the file out:", file=sys.stderr)
		print("\n".join(problems), file=sys.stderr)
		return 1
	print(f"Public-safety check passed: {len(names)} tracked files.")
	return 0


if __name__ == "__main__":
	sys.exit(main())
