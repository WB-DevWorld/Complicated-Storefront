#!/usr/bin/env python3
"""Fail if the documents have lost touch with the repository: a broken link or heading, a document
missing from PROJECT_KNOWLEDGE_INDEX.md, or a file name in a document that no longer exists.

The rules and how to repair a finding: DOCUMENTATION_MAINTENANCE.md. Web addresses are not opened,
because a check that needs other people's servers fails for reasons that are not ours.
"""

import re
import subprocess
import sys
import unicodedata
from pathlib import Path
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parents[1]
INDEX = "PROJECT_KNOWLEDGE_INDEX.md"
# About other repositories: written by their teams, or to them. The file names in them are not ours.
OTHERS = (
	"docs/lessons/", "docs/from-erpnext-team/", "src/auth/kit/",
	"docs/plan/REQUESTS-TO-TEAMS.md", "docs/plan/DELIVERY-ANSWERS.md", "docs/plan/MEDUSA-CUSTOMER-SIGN-IN.md",
)
# A name in backticks is taken for a file of ours when it starts with one of these.
OURS = ("src/", "dashboard/", "deploy/", "edge/", "backend/", "recovery/", "config/", "scripts/", "tests/", "docs/", ".github/")
LINK = re.compile(r"!?\[(?:[^\[\]]|\[[^\[\]]*\])*\]\(\s*<?([^)\s>]+)>?(?:\s+\"[^\"]*\")?\s*\)")
NAME = re.compile(r"`([^`\s]+)`")
HEADING = re.compile(r"^#{1,6}\s+(.*?)\s*#*$")


def lines_of(text):
	"""(line number, line) without fenced code, which may show links that are only examples."""
	fence = None
	for number, line in enumerate(text.splitlines(), 1):
		mark = re.match(r"\s*(`{3,}|~{3,})", line)
		if mark and fence is None:
			fence = mark.group(1)
		elif mark and mark.group(1).startswith(fence):
			fence = None
		elif fence is None:
			yield number, line


def anchors(text):
	"""The names GitHub gives to the headings of a document."""
	found, count = set(), {}
	for _, line in lines_of(text):
		heading = HEADING.match(line)
		if not heading:
			continue
		words = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", heading.group(1)).strip().lower()
		kept = "".join(c for c in words if c in " -_" or unicodedata.category(c)[0] in "LN" or unicodedata.category(c) == "Mn")
		name = kept.replace(" ", "-")
		again = count.get(name, 0)
		count[name] = again + 1
		found.add(f"{name}-{again}" if again else name)
	return found


def problems_in(documents, files, ignored=lambda path: False):
	"""documents: name -> text of every Markdown file. files: every tracked file. ignored: is a file kept out
	of git on purpose, so that a document may still name it? Gives a list of findings."""
	folders = {str(parent) for name in files for parent in Path(name).parents}
	exists = lambda name: name in files or name in folders  # noqa: E731
	found, indexed = [], {INDEX}
	for name, text in sorted(documents.items()):
		for number, line in lines_of(text):
			# Code is taken out first, so that a link shown as an example is not followed.
			for match in LINK.finditer(re.sub(r"`[^`]*`", "code", line)):
				target = unquote(match.group(1))
				if re.match(r"[a-z][a-z0-9+.-]*:", target, re.I) or target.startswith("//"):
					continue
				where, _, heading = target.partition("#")
				path = name if not where else resolve(name, where)
				if path is None or not exists(path):
					found.append(f"{name}:{number}: the link to {target} leads nowhere")
					continue
				if name == INDEX:
					indexed.add(path)
				if heading and path in documents and heading.lower() not in anchors(documents[path]):
					found.append(f"{name}:{number}: {path} has no heading #{heading}")
			if name.startswith(OTHERS):
				continue
			for match in NAME.finditer(line):
				path = re.sub(r":\d+(-\d+)?$", "", match.group(1)).rstrip("/")
				if path.startswith(OURS) and not re.search(r"[*<>{}$…\[\]]", path) and not exists(path) and not exists(resolve(name, path)) and not ignored(path):
					found.append(f"{name}:{number}: there is no {path} in this repository")
	found += [f"{name}: not in {INDEX}" for name in sorted(documents) if name not in indexed]
	return found


def resolve(name, target):
	"""The tracked name a link points to, or None when it leaves the repository."""
	parts = [] if target.startswith("/") else list(Path(name).parent.parts)
	for part in target.strip("/").split("/"):
		if part == "..":
			if not parts:
				return None
			parts.pop()
		elif part not in ("", "."):
			parts.append(part)
	return "/".join(parts) or "."


def left_out(path):
	return subprocess.run(["git", "check-ignore", "-q", "--", path], cwd=ROOT).returncode == 0


def main():
	listed = subprocess.run(["git", "ls-files", "-z"], cwd=ROOT, capture_output=True, text=True, check=True)
	files = {name for name in listed.stdout.split("\0") if name and (ROOT / name).is_file()}
	documents = {name: (ROOT / name).read_text(encoding="utf-8") for name in files if name.endswith(".md")}
	problems = problems_in(documents, files, left_out)
	if problems:
		print("The documents don't match the repository. How to repair it: DOCUMENTATION_MAINTENANCE.md", file=sys.stderr)
		print("\n".join(problems), file=sys.stderr)
		return 1
	print(f"Documentation check passed: {len(documents)} documents.")
	return 0


if __name__ == "__main__":
	sys.exit(main())
