# Storage on a Docker server

How we find out what fills a server's disk, and how old build cache and old images can be removed without touching anything that is needed. The aim is a disk that stays inside agreed limits, not the lowest number.

**State on 24 December 2026:** built, and tested on an empty Docker. **Not installed on any server, and cleaning is switched off** in [the policy](../../ops/storage/policy.staging.json). The first run on a shared server needs that server's owner. Each team decides about its own images.

## The parts

| File | Does | Changes anything? |
|---|---|---|
| [`server-report.sh`](../../ops/storage/server-report.sh) | Reads the whole server once: disks, folders, logs, Docker | No |
| [`storage_care.py`](../../ops/storage/storage_care.py) `report` | What Docker holds, by project, with what uses it, and how long builds take. `--json` for a baseline | No |
| `storage_care.py plan` | What cleaning would remove, and the reason for every image it keeps | No |
| `storage_care.py clean` | Trims the build cache to its limit, and removes a team's own old images | Only what the policy allows |
| `storage_care.py verify` | Shows whether somebody changed the log | No |
| [`policy.staging.json`](../../ops/storage/policy.staging.json) | Who owns which images, the limits, and who agreed to cleaning | |

It needs Python 3.9 or newer and Docker's own commands, nothing else. Where Docker is too old to say whether a build is running, it stops with an error and removes nothing.

## What it can never remove

Volumes, containers, networks and files. This isn't a setting: the program holds a list of the Docker commands it may run, and only two of them remove anything (`docker image rm` without force, and `docker buildx prune` down to a limit). Data that people uploaded, databases and their copies are therefore out of its reach. A volume without a container is shown for a person to review.

It must run as somebody who may use Docker, and such a user has full control of the server. So the protection is this short list and its review, not the user's rights. Never give the program an address on the network.

## When an image may go

All of these, looked at again just before each removal:

1. No container uses it, running or stopped, and no Swarm service, also not as the version it would roll back to.
2. All its names belong to one team in the policy, and that team has `clean: true`.
3. It isn't among the newest `keep` images of that team (never fewer than two).
4. No file under `references` names it. Those are the files where a team notes the releases it may go back to. If one can't be read, nothing of that team goes.
5. It has been unused for `wait_hours` (never under 24) since it was first seen unused. Use in between starts the time again.

Every doubt means it stays. In production, `clean` also needs `--approve` with the name of the exact plan that a person read.

The build cache is shared by all teams. It is trimmed only above its limit or when the disk is short of space, the least recently used first, and not while something is building.

## Watching and stopping it

- **Log:** `log.jsonl` in the state folder. It says what was removed, whose it was and why, before and after. Each line carries a fingerprint of the one before it.
- **Figures:** `storage_care.prom`, for the node exporter's textfile collector.
- **Stop:** create a file named `STOP` in the state folder, or send Ctrl+C. It stops before the next removal. After a crash, the next run starts from a fresh look.

## What the tests show

**VERIFIED** on 24 December 2026, Docker 29.10.2 and 29.4.2, with `ops/storage/test_with_docker.py`. It runs in "Storage tools" when these files change.

| Promise | How it is tested |
|---|---|
| Running applications are unaffected | Same containers, start times and restarts; a running application doesn't miss a second; a stopped one still starts |
| Application and user data are protected | Every file in used and unused volumes has the same fingerprint after cleaning |
| Builds and releases are protected | Cleaning during a build leaves the cache alone, and the build finishes; a release named in a file stays; a Swarm service can still roll back |
| Useful cache is kept | The build used last still takes 0.4 s after trimming, and 3.1 s after emptying everything |
| Ownership and permissions | Other teams' images, unknown ones and shared ones stay; production refuses without a yes to the plan; a policy that others can write is refused |
| No unsafe races | An image that is put to use, or gets a second name, after the plan stays; a second run is refused; containers start and stop all the while without an error |
| Can be watched, checked and stopped | Stopped by file, by signal and by force in the middle; the next run finishes; a changed log is found |

**Not tested:** a Dokploy server, Docker before 29 with the whole set, a server with hundreds of images.

## Docker versions that don't hold a cache limit

Found on 24 December 2026, by building the same three images on ten versions, with their base image stored on the server:

| Docker | Image store | A limit on the cache |
|---|---|---|
| 28.5.2 | overlay2 | works |
| 29.4.2 | overlay2 | works |
| 29.0.4 to 29.9.3 (seven versions tried) | containerd | **has no effect** |
| 29.10.0 and 29.10.2 | containerd | works |

Those versions count a build's working layers as part of an image, and leave them out of the limit. We didn't find it in the release notes we could read. Docker's own automatic limit may have the same gap; that isn't tested. So look at the "Engine" and "Storage" lines of `server-report.sh` before stage 3: "overlayfs" there is the containerd image store, "overlay2" the older one. The program can't mend this: it writes `cache not trimmed` in the log and ends as failed. The way out is Docker 29.10 or newer, which needs the server owner's yes, because an update restarts Docker.

## Stages

1. **Look.** Run `server-report.sh` and `storage_care.py report --json`, twice, a week apart. Keep the results outside this repository.
2. **Dry run.** Run `plan` every day for two weeks. Every team reads what it would remove.
3. **Cache limit,** after the owner's yes: `cache.clean: true`. Compare the build times in `report` for a week before and after.
4. **Images,** team by team, each with its own yes.
5. **Production:** reports only for 30 days, then one approved plan at a time.

Going back at any stage: stop the scheduled job, or set `clean` to `false`. A removed image is fetched again from its registry; an image that was only built on the server must be built again.

## Run the tests

```sh
python3 -m unittest tests.test_storage_care
STORAGE_TEST_DOCKER=throwaway python3 ops/storage/test_with_docker.py
```

The second makes and removes containers and volumes. Never run it where anything matters; it refuses when it finds a container or a volume.
