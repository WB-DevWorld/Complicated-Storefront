# Complicated-Storefront

Planned: a web store for CETECH that sells through the existing [Medusa backend](https://github.com/WB-DevWorld/CETECH_Medusa), with sign-in through [AccessLobby](https://github.com/WB-DevWorld/AccessLobby). **There is no store code here yet**, and the purpose still waits for the owner's confirmation.

**Status:** [live copy](https://github.com/WB-DevWorld/Complicated-Storefront/blob/claude/project-thread-y0ladg/docs/status/LAUNCH-STATUS.md), renewed about every 15 minutes until the 26 December 2026 launch. The copy on `main` is only as new as the last merge.

This repository is public. No secrets, server addresses, personal names or business figures belong in it. Rules for working here: [AGENTS.md](AGENTS.md).

## Checks

```sh
python3 -m unittest discover -s tests   # proves the safety check stops keys and addresses
python3 scripts/check_public_safe.py    # nothing private in tracked files
scripts/team-status.sh "35 minutes ago" # reads the other launch repositories, never writes
```
