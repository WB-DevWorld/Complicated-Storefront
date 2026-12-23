# Complicated-Storefront

Planned: one installable Next.js storefront (PWA) that serves many brands. An operator sets up each shop's web address, branding and content from a dashboard, with no code change and no separate deployment. It sells through the existing [Medusa backend](https://github.com/WB-DevWorld/CETECH_Medusa), with sign-in through [AccessLobby](https://github.com/WB-DevWorld/AccessLobby). The first shop is meant to be hosted at `intl.cetechbpa.com` and reached at `cetechbpa.com/intl`.

**There is no store code here yet.** The owner set this purpose on 23 December 2026; building waits for the owner's approval of the plan.

**Status:** [live copy](https://github.com/WB-DevWorld/Complicated-Storefront/blob/claude/project-thread-y0ladg/docs/status/LAUNCH-STATUS.md), renewed about every 15 minutes until the 26 December 2026 launch. The copy on `main` is only as new as the last merge.

This repository is public. No secrets, server addresses, personal names or business figures belong in it. Rules for working here: [AGENTS.md](AGENTS.md).

**Before planning or building,** read the [lessons from Matlao](docs/lessons/README.md): what an earlier shop on the same Medusa and sign-in taught us, the questions the plan must answer, and how to work with AI agents.

## Checks

```sh
python3 -m unittest discover -s tests   # proves the safety check stops keys and addresses
python3 scripts/check_public_safe.py    # nothing private in tracked files
scripts/team-status.sh "35 minutes ago" # reads the other launch repositories, never writes
```
