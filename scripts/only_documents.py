"""Says whether a change touches documents only: file names on standard input, one a line. Ends with 0 for yes, 1 for no.

The same rule as `paths-ignore` in .github/workflows/checks.yml. GitHub names no more than 3,000 files
of a pull request, so a list that long, and an empty one, count as no.
"""
import sys


def only_documents(names: list[str]) -> bool:
    names = [n for n in names if n]
    return 0 < len(names) < 3000 and all(n.startswith("docs/") or n.endswith(".md") for n in names)


if __name__ == "__main__":
    yes = only_documents(sys.stdin.read().split("\n"))
    print("Only documents changed" if yes else "More than documents changed")
    sys.exit(0 if yes else 1)
