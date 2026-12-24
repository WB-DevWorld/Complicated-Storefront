# Storage on a Docker server

How we keep a server's disk from filling, and what may be removed from it. The shop stores nothing that lasts, so on a server it owns only its images and logs. Staging is shared with other teams, and most of these rules protect them.

**The agreement between the teams** is in [AccessLobby issue 367](https://github.com/WB-DevWorld/AccessLobby/issues/367). All nine teams agreed to the draft of 24 December 2026. If this page and the final text differ, the final text counts.

## The rules

| | |
|---|---|
| **Our own clean-up** | None. No team installs or runs one. One shared report, from Tool Tracker, looks and can't remove anything |
| **Unknown things** | They stay. "Unused", "old" or "no name" doesn't prove that nobody needs something |
| **Volumes** | None is removed on a shared server without the owner's written yes that lists each volume by name, the team's word that it is theirs, and an entry in the log that says which project removed it. The only exception is a volume that a test made itself in the same run. **Decided by the owner** |
| **Commands** | Never `docker volume prune`, `docker system prune`, or a "clean" button. **Never `docker buildx history` on a shared server** ([why](#a-command-that-only-reads-can-stop-a-server)) |
| **Low space** | Below 10 GB free, as `df -h` shows it, builds on that server that can wait do wait |
| **Order** | Stop the growth first: build on GitHub, packages in a layer of their own, limits on logs. Whether anything needs a remover is decided after seven daily reports |

## What the nightly clean-up removes

Dokploy has its own clean-up, on for staging at 23:50 UTC. By [its source](https://github.com/Dokploy/dokploy/blob/canary/packages/server/src/utils/docker/utils.ts), read on 24 December 2026, it removes:

1. every stopped container,
2. then every image that no container uses, also those of stopped apps and older releases,
3. all unused build cache and networks.

It leaves volumes alone. So **a stopped container or an image that exists only on the server is not a way back**, and the clean-up mustn't run while apps are down. Our releases are all in GitHub's registry and can be downloaded again.

## What we measured

On throwaway engines, 24 December 2026. **VERIFIED** there, not on staging.

**Build cache.** Docker 28.5.0 already trims its cache by itself. On an empty 75 GB disk it went from 12 GB to 7.5 GB within 90 seconds of the last build. A limit of 10 GB then freed nothing, and 5 GB freed 3 GB.

**A limit set by command** (`docker buildx prune --max-used-space`) doesn't work everywhere:

| Docker | Image store | The limit |
|---|---|---|
| 28.5.0, 28.5.2, 29.4.2 | overlay2 | works |
| 29.0.4 to 29.9.3 (seven versions tried) | containerd | **has no effect, and no error** |
| 29.10.0, 29.10.2 | containerd | works |

**After a crash of Docker** (killed hard, then started again):

| Restart setting | 28.5.0, 28.5.2, 29.10.2 | An orderly restart, 28.5.0 |
|---|---|---|
| `always` | runs again | runs again |
| `unless-stopped` | **stays stopped** | runs again |

Our compose files say `unless-stopped`. `always` would also start a container that somebody stopped on purpose, so the change is a decision for after the opening ([known issues](../plan/KNOWN-ISSUES.md)).

## A command that only reads can stop a server

On 24 December 2026 at 20:01 UTC another team ran `docker buildx history ls` on the shared staging server, to see whether a build was running. It crashed Docker 28.5.0 there, and 71 containers of several teams stayed stopped. Nobody could repeat the crash on a throwaway engine.

**If it happens again:** start the *existing* containers, databases first (`docker start`). Don't deploy again and don't clean up until every team has written that its apps run. Switch the nightly clean-up off for that night, with the owner's yes.

## What we still owe

By 9 January 2027: measure what a release adds to the disk, mark each healthy release in the registry with its commit and digest, and practise going back on staging. The practice also comes before production starts.
