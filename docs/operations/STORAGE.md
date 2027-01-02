# Storage on a Docker server

How we keep a server's disk from filling, and what may be removed from it. What we own on a server: images, logs, the databases of the dashboard and the back end with their copies, and a few small folders of the shop. Staging is shared with other teams, and most of these rules protect them.

**The agreement between the nine teams** is [in AccessLobby issue 367](https://github.com/WB-DevWorld/AccessLobby/issues/367#issuecomment-8046621645), final since 24 December 2026, with the reasons and every team's tasks. This page is the short version for us. Where they differ, the agreement counts. Every change on a shared server still needs the owner's yes.

## The rules

| | |
|---|---|
| **Our own clean-up** | None. No team installs or runs one. One shared report, from Tool Tracker, looks and can't remove anything |
| **Unknown things** | They stay. "Unused", "old" or "no name" doesn't prove that nobody needs something |
| **Volumes** | None is removed on a shared server without the owner's written yes that lists each volume by name, the team's word that it is theirs, and an entry in the log that says which project removed it. The only exception is a volume that a test made itself in the same run. **Decided by the owner** |
| **Never on a shared server** | `docker buildx history` ([why](#a-command-that-only-reads-can-stop-a-server)), `docker volume prune`, `docker system prune --volumes`, `docker compose down -v`, Dokploy's clean buttons, and Docker's `live-restore` setting: with Swarm on, Docker 28.5.0 then refuses to start |
| **Safe to read with** | `docker ps`, `inspect`, `image ls`, `volume ls`, `network ls`, `service ls`, `info`, `version`, and `df`. `docker system df` is heavy: twice a day at most |
| **Low space** | Below 10 GB free, as `df -h` shows it, builds on that server that can wait do wait. Above it, one at a time, announced in the issue |
| **Second disk** | Staging has one for each team's own backups and exports. No databases. A copy there is still on the same server, so it doesn't replace one elsewhere |
| **Order** | Stop the growth first: build on GitHub, packages in a layer of their own, limits on logs. Whether anything needs a remover is decided after seven daily reports |

## What our own programs clean up

Read in the code on 2 January 2027. "Off" parts do the same once they are switched on. Whoever adds something that grows adds its line here, and says what removes it.

| What | What removes it | After |
|---|---|---|
| Logs of every container we run | Docker, by the limits in our compose files | 50 to 100 MB each |
| The shop's resized pictures | The shop. They are in memory only | 64 MB, the least used first |
| The shop's copies of pictures from the dashboard | `src/media/own.ts` | A day after no shop shows them, or 30 days where shops are loaded one at a time |
| Marks of order emails, and notes of emails still owed | `src/order-email/` | A day, and 12 hours |
| Temporary files of the shop, the dashboard and the back end | They are in memory, inside the container's limit | At every restart |
| Copies of the databases on the same server | The backup containers in `deploy/` | 14 days, but never one of the newest 7. The half of a copy that was stopped goes at the next start |
| Copies at the other provider | The bucket's own rules ([recovery](RECOVERY.md)) | 35 and 180 days |
| Finished jobs, and the notes of who waits for what | `backend/src/platform/events.ts`, each area's own rounds | 30 days for jobs. A job that gave up stays for a person |
| Words of emails, invitations, join requests, search words, pictures of a dispute, daily stock | The back end's rounds ([how long each](../security/SECURITY-AND-PRIVACY.md#personal-data)) | 7 to 90 days, by kind. Stock 400 days |

**Kept on purpose:** orders' parts, the ledger, histories, every version of a page, and the totals of each day. They are records, not rubbish.

**Nothing removes yet:** the file of a picture that staff deleted in the dashboard. An older version of a page may still name it, so it needs a check of all versions first.

## What the nightly clean-up removes

Dokploy has its own clean-up, on for staging at 23:50 UTC. By [its source](https://github.com/Dokploy/dokploy/blob/canary/packages/server/src/utils/docker/utils.ts), read on 24 December 2026, it removes:

1. every stopped container,
2. then every image that no container uses, also those of stopped apps and older releases,
3. all unused build cache and networks.

**Counted for the first time in the night to 25 December 2026** by four teams, whose figures agree: free space on staging went from 9.6 GB to 29 GB, images from 137 to 44 (every one that no container used), and build cache from 6.9 GB to 0. All 74 running containers went on running and all 76 volumes stayed. The job takes about 15 minutes. The builds of the next ninety minutes used about 10 GB of it again (19 GB free at 01:40 UTC).

It leaves volumes alone. So **a stopped container or an image that exists only on the server is not a way back**, and the clean-up mustn't run while apps are down. Our releases are all in GitHub's registry and can be downloaded again. The release before the newest keeps running as our second copy, so its image is never "unused" and going back one release needs no download.

## What we measured

On throwaway engines, 24 December 2026. **VERIFIED** there, not on staging.

**What one release of ours adds**, 25 December 2026:

| | To download | On the disk |
|---|---|---|
| The whole image | 103 MB | not added up |
| New with every release | 23 MB | **about 63 MB** |
| of that, packages that did not change | 20 MB | 55 MB |

The downloads are read from the registry, the same for the seven releases of that day. The disk figures are what Docker 28.5.0 counts for the layers of `bbc58f8`. So a day with ten releases adds about 0.6 GB until the nightly clean-up.

**Since 29 December 2026 the packages have an image layer of their own** (`Dockerfile`), so a release whose packages did not change should add only our own code: about 20 MB on 29 December, where it would have been 78 MB with the packages (Docker's own count; the code has grown since the table above). A separate `COPY` alone saves nothing: every build writes new file times, so the layer looks new. With the times set to a fixed date, builds of three commits on two machines, one of them GitHub's, gave the same layer. "Release rehearsal" prints the layers, so two runs can be compared.

Read from the registry for the first two such releases, `08b3bb2` and `380f5b5` on 29 December: the second one added **4.8 MB to download** and kept the packages' layer. The one before this change needs about 24 MB. A release that changes a package still adds everything once.

**The dashboard's image** has the same since 2 January 2027 (`dashboard/Dockerfile`), for its own packages and the back end's. Two full builds of different code gave the same two layers: 74 MB that stay, and about 25 MB that are new, where all 98 were new before. Measured on one machine, not yet on the server.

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

So our compose files say `always` since [PR 152](https://github.com/WB-DevWorld/Complicated-Storefront/pull/152). It also starts a container that somebody stopped on purpose, whenever Docker restarts ([hosting](../runbooks/HOSTING.md)).

## A command that only reads can stop a server

On 24 December 2026 at 20:01 UTC another team ran `docker buildx history ls` on the shared staging server, to see whether a build was running. It crashed Docker 28.5.0 there, and 71 containers of several teams stayed stopped. They all ran again by 20:37, and no team found lost data. Nobody could repeat the crash on a throwaway engine. AccessLobby found [a known fault in that listing](https://github.com/moby/buildkit/pull/6614), repaired from Docker 29.4.0. That it was this fault is likely, not proven.

**If it happens again:** start the *existing* containers, databases first (`docker start`). Don't deploy again and don't clean up until every team has written that its apps run. Switch the nightly clean-up off for that night, with the owner's yes. AccessLobby looks after the staging server and keeps [the steps](https://github.com/WB-DevWorld/AccessLobby/issues/367).

**In place on staging,** installed by AccessLobby: since 26 December 2026 a guard that refuses the two `history` commands, `docker volume prune` and `docker system prune --volumes`, and a helper that starts apps again after a crash; since 27 December alerts by email to the owner for low space, stopped containers and a restart of Docker. The guard was tried on `volume prune` only, and the helper has never met a real crash there. So the list above still counts. A newer Docker is decided on 5 January 2027.

## Going back, practised

| When | From, to | Seconds | Did the server download the image? |
|---|---|---|---|
| 25 December 2026, 07:18 UTC | `bbc58f8` to `324816c`, the release before | 19 | No, it still ran as the second copy |
| 26 December 2026, 00:16 UTC | `75f3502` to `8888153`, an older one | 21 | **Very probably.** The nightly clean-up removes images nobody uses, and nobody used this one. Free space went from 17.4 to 30.4 GB that night and the build cache was empty, so it very probably ran. Nobody counted it on the server |

Both were read from outside, and the newest release was on again afterwards. The shop has no database of its own, so an old image is enough. To do it again: "Practise going back on staging" ([hosting](../runbooks/HOSTING.md)). Once more before production starts, if the server is a new one.

## The mark of a healthy release

A shop release that passed the check from outside gets a second name in GitHub's registry, `healthy-<commit>-staging`. It names the same image as `<commit>-staging`: compared by digest for the first two, 29 December 2026. A missing mark doesn't prove that a release was bad ([hosting](../runbooks/HOSTING.md)). The dashboard's releases have none.

With this, everything we promised the other teams for 9 January 2027 is done.
