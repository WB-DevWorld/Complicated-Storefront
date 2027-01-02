# Copies elsewhere, and a lost server

How everything we can't fetch again is kept with a second provider, and how it comes back. What each part stores, and what happens when it is lost, is in [operations](OPERATIONS.md#copies-and-recovery).

**State on 28 December 2026: built, and tried on throwaway containers only. On no server, and no copy goes anywhere.** The owner chose Backblaze B2 on 28 December 2026, and opens the account and the bucket. Nothing is switched on before the shop has its own production server: [the plan](#the-plan-for-production).

## What we promise ourselves

| When | We may lose | Back within |
|---|---|---|
| Somebody deletes the wrong thing | 5 minutes | 1 hour |
| A server or its whole provider is gone | 15 minutes | 8 hours |

These are the goals for January 2028. The copies below reach the second row's 15 minutes. **Not reached yet:** the 5 minutes, which need the database's own log of changes (a managed PostgreSQL has it, or WAL archiving). Neither time has been measured on a real server.

## What is copied

A small container beside a database, from [`recovery/copies/`](../../recovery/copies/Dockerfile), looks every 15 minutes whether anything changed. If so, it sends one copy: a dump of each database, the list of roles, an archive of each folder of files that no database holds, the settings typed on the server, and a note that says what belongs to it.

- **Locked before it leaves.** With [age](https://age-encryption.org), for one or more public keys. The private key is never on a server. Whoever gets the bucket, or the server, can't read a copy.
- **A key that can only add.** The server can't list, read or delete what it sent, so a break-in there can't destroy the copies. A key that writes can still write over a name, or hide it. So the bucket keeps what was hidden or written over for 14 days more: whoever finds a break-in later than that has lost the newer copies.
- **Complete or not there.** The note is sent last. A copy without one is not counted.
- **Proven once a day.** The first copy of a day is restored into an empty Postgres inside the container, and every table's rows are counted, before it is sent. The archives are read once more in every copy. The number of rows of every copy stands in its note.
- **Never fills the disk.** A copy needs room for the dumps, at most as much as the databases themselves. The daily proof needs twice their size and 300 MB. Before it writes anything it adds that up, and stops with a line in the log when it is more than `COPIES_SPACE` or would leave less than 2 GB free.
- **Kept by the bucket's own rules:** `recent/` 3 days, `daily/` 35 days, `monthly/` 180 days.

**The roles are a part of the copy for a reason.** They belong to the whole Postgres and not to one database, so the dump of the back end's database alone can't be restored on a new server: it stops at `role "…" does not exist`. The older copies on the server itself (`backups`) don't hold them; those can be restored only after the back end has started once and made its roles.

## The plan for production

**The owner's decision, 28 December 2026:** when the shop goes live on its own production server, there are locked copies every hour, kept at Backblaze. Nothing is switched on before that server exists. The bucket, its keys and every change on a server need the owner's own yes at that time.

| | Asked for | This plan |
|---|---|---|
| How often | Every hour | Every 15 minutes when something changed, so an hour is the most. Nothing is sent while nothing changes. `COPIES_MINUTES=60` would make it hourly, and then up to an hour could be lost |
| Locked | Yes | Before it leaves the server, for a key that only the owner has |
| Where | Backblaze | Backblaze B2, in a bucket that the server can only add to |
| How long | Not said | All of the last 3 days, one a day for 35 days, one a month for 180 days, and 14 days more for what was hidden or written over |

What must be in the copies then, and what is missing today:

| What lives on our servers | In the copies? |
|---|---|
| The dashboard's database, pictures included, and the back end's: shops, staff's work, questions, requests, partners, sellers | Yes, with the roles and the typed settings. `deploy/dashboard.yml` holds the service |
| The dashboard's compose file for production | **Missing.** `deploy/render.mjs` makes only the one for staging. Its copies come with it. It needs the public names and the sign-in's registration for production first |
| The shop's typed settings | Yes, once production's compose file has the parts for many brands (`manyBrands` in `deploy/render.mjs`). `deploy/compose.yml` holds the service. Until then the owner keeps them in the password manager |
| The shop's marks of order emails: sent, and still owed | Yes, in the same way. Without them a customer could get one email twice, or never. No order is lost |
| The newsletter's list and its pictures | Yes. `deploy/newsletter/compose.yml` holds the service. It runs on Postgres 17, so it has an image of its own |
| Orders, customers and payments, prices and stock | Not ours: the teams of Medusa and ERPNext copy them. Ask both before the opening how often, and when they last brought one back |

**Before the first real order,** in this order: the server; the owner's yes to the bucket and the keys; the missing parts above; copies on; the log says `"proven":true`; one copy brought back on another machine; and somebody is told when copies stop (`COPIES_PING`).

## Settings

The full list is at the top of `recovery/copies/keep.mjs`.

| Setting | What | Secret |
|---|---|---|
| `DATABASES`, `PGHOST`, `PGUSER`, `PGPASSWORD`, `PGDATABASE` | What to copy, and how to reach it. `backend?` may not be made yet, and is then named in the log and the note. Any other name that is missing is a fault, and so is one that was there before | The password |
| `FOLDERS` | Folders of files, as `name=/path`, mounted read-only. A folder that is missing or can't be read is a fault | No |
| `COPIES_NAME` | Which service this is, such as `staging/dashboard` | No |
| `COPIES_TO` | Public keys (`age1…`), a space between. Any one of their private keys opens the copies | No |
| `COPIES_ENDPOINT`, `COPIES_BUCKET`, `COPIES_REGION` | The bucket, by the S3 way | Not on GitHub |
| `COPIES_KEY_ID`, `COPIES_KEY` | A key that may only write into this bucket | Yes |
| `COPIES_SPACE` | How many MB of the server's disk a copy may take while it is made, 2000 when left out | No |
| `COPIES_PING` | An address that expects to hear from us, and tells the owner when it hears nothing | Yes |
| `COPIES_MINUTES` | How often, 15 when left out | No |
| `KEEP_<NAME>` | A setting of the service, kept in the copy as `<NAME>` | Yes |

What it says in the log, one JSON line each: `copy_sent`; `copy_failed` with the reason and never a row of data; `copy_slow` when a copy takes more than half the time between two. `copy_slow` that stays means that whole dumps no longer fit, and that it is time for the database's own log of changes. The container is unhealthy after an hour without a good copy.

## Switch it on

Not before [the plan](#the-plan-for-production) says so, and not on staging either.

The service `elsewhere` stands in the compose files of [the dashboard](../../deploy/dashboard.yml), [the shops](../../deploy/compose.yml) and [the newsletter](../../deploy/newsletter/compose.yml), behind the Compose profile of that name. Without the setting it isn't there. Nothing waits for it, and when the bucket is away the services and their releases go on. Each is switched on by itself, with the same bucket and keys. Their copies lie apart, as `staging/dashboard`, `staging/shop` and `production/newsletter`.

1. The owner opens an account with a provider that is not the server's, and makes the bucket with its rules and its two keys [from code](#servers-in-code). By hand it must become the same: private, `recent/` hidden after 3 days, `daily/` after 35 and `monthly/` after 180, what is hidden deleted 14 days later, one key that may only write and one that may only list and read.
2. The owner makes the private key on their own computer and keeps it in the password manager and once on paper: `age-keygen -o key.txt`, or without that tool `docker run --rm <image> node -e "import('age-encryption').then(async a => { const k = await a.generateIdentity(); console.log(k, await a.identityToRecipient(k)) })"`. The first is private. The second, `age1…`, is `COPIES_TO`.
3. In the Environment tab: the `COPIES_` settings with the writing key, and `COMPOSE_PROFILES` as `elsewhere`, or `backend,elsewhere` for a dashboard with the back end. Then Deploy.
4. The log says `copy_sent` with `"proven":true` within a few minutes. Then bring that copy back once, as below.

The copy holds every setting that the compose file asks for, so a new server gets them all. Only the `COPIES_` settings themselves are left out: a server that is only practising must not be able to write among the real copies.

## The whole server is gone

1. Rent a server [from code](#servers-in-code) and let Dokploy set it up ([hosting](../runbooks/HOSTING.md)).
2. In an empty folder there: `docker-compose.yml` from the branch `deploy-dashboard-staging`, [`recovery/rebuild.sh`](../../recovery/rebuild.sh), `bucket.env` with the reading key, and `key.txt` with the private key.
3. `sh rebuild.sh staging/dashboard newest docker-compose.yml <project>`, with the project name of the service in Dokploy, so that Dokploy finds the same volumes at its next Deploy. It fetches the copy, opens it, starts an empty database, puts roles and databases back, counts every row, and starts the rest. It stops at the first fault, and refuses a database that holds something already.
4. Paste `settings.env` into the Environment tab, type the `COPIES_` settings again, and point the address at the new server.
5. Remove `key.txt`, `bucket.env`, `settings.env` and the folder `copy`.

**Practised on 28 December 2026** between two throwaway machines with a Docker of their own, with made-up data (`recovery/practise.mjs`): 43 seconds from the loss until the new one answered with the same release, the same shops and the same numbers. That is without renting a server, downloading images and changing the address, and the databases were small. The workflow "Dashboard rehearsal" repeats it every month and for every change that could break it.

**The shops and the newsletter** come back in the same way, with their own compose file and the names `staging/shop` and `production/newsletter`. The newsletter needs `setup.sql` beside its file. The script fills the volume that has the archive's name, and stops when something is in it already. Practised the same day on one machine, under another project name (`recovery/practise-files.mjs`): the shop's settings and its notes about order emails were back in 3 seconds, the newsletter's list and pictures in 31. "Release rehearsal" and "Copies elsewhere" repeat them.

**Not practised:** on a real server, or from a real provider.

## Servers in code

[`recovery/servers/`](../../recovery/servers/server/main.tf) describes what we rent, for [OpenTofu](https://opentofu.org). Nothing has been rented with it, and no server that runs today was made by it.

| Folder | What it makes | Whose keys it needs |
|---|---|---|
| `server/` | One Ubuntu server at an OpenStack provider such as OVHcloud. Its firewall: web for everybody, ssh only for the addresses given. The first start: Dokploy and the owner sign in with their keys, nobody with a password. Its names at Cloudflare | The provider's openrc file (`OS_…`), and `CLOUDFLARE_API_TOKEN` that may edit this one zone |
| `bucket/` | The bucket for the copies at Backblaze B2, how long it keeps them, and its two keys | `B2_APPLICATION_KEY_ID`, `B2_APPLICATION_KEY` |

They are apart on purpose: whoever holds the servers' keys can't touch the copies.

**What is typed is private.** Names, addresses and sizes go into a file `<server>.tfvars`, which Git leaves out like the state. The state is always locked with `TF_VAR_passphrase`. Keep the folder where the private key of the copies is kept, and not on a server. A lost state loses no server: `tofu import` takes each part in again.

**Rent a server.** On the owner's computer, in `recovery/servers/server/`, with a workspace named like the server:

```bash
tofu init
tofu workspace new shop-2
tofu plan -var-file=shop-2.tfvars -out=shop-2.tfplan    # read it: this is what will cost money
tofu apply shop-2.tfplan
```

Leave `addresses` empty at first. Give the address it prints to Dokploy, let Dokploy set the server up, and bring the service there. Only when it answers, add its names to `addresses` and apply again. That moves visitors. A name that exists at Cloudflare already is taken in with `tofu import` first, or the provider refuses.

**It never takes a server away.** A plan that would do so stops, and so do the values of one server in the workspace of another. A newer Ubuntu in the settings changes nothing on a server that runs: at OpenStack a new image wipes the disk in place. To move to a newer one, rent a second server, bring the service there and give the first back by hand.

**The bucket:** the same in `recovery/servers/bucket/`, then `tofu output -json write` for the servers' key and `tofu output -json read` for the reading key, which goes into the password manager.

**Checked on 28 December 2026:** the first start ran on a throwaway Ubuntu 24.04 with the real cloud-init. Both keys came in as `root`, and without a key nobody did. The firewall's rules and the refusals were planned with a made-up provider. The workflow "Servers in code" repeats the plans for every change. **Not tried:** a real account at any of the three providers, and whether Backblaze takes copies with a key that may only write. If it refuses, its own page names `listAllBucketNames` as the right to add.

## Bring a copy back

You need Docker, a key that may **read** the bucket, and the private key in a file. Do it on the new server, or on the owner's computer.

```bash
docker run --rm --env-file bucket.env <image> node fetch.mjs list staging/dashboard
docker run --rm --env-file bucket.env -v "$PWD/key.txt:/key.txt:ro" -v copy:/work <image> node fetch.mjs fetch staging/dashboard newest /work/copy
```

`bucket.env` holds the five `COPIES_` settings of the bucket, with the reading key. Instead of `newest`, a time such as `20280118T0915` (UTC) gives the newest copy made at or before it: the one from before the mistake.

`rebuild.sh` does the rest for a whole server. By hand, into an empty Postgres of the same major version, in this order: the roles, the databases, the rest of the service.

```bash
psql -U dashboard -f roles.sql          # without passwords; "role dashboard already exists" is no fault
createdb -U dashboard -O backend backend
pg_restore --exit-on-error -U dashboard -d backend backend.dump
pg_restore --exit-on-error -U dashboard -d dashboard dashboard.dump
```

Files come back into their empty volume, with their owners: `tar -xpf <name>.tar -C <the volume>` as root.

Before the service starts, count every table against the copy's note, with the new database's `PGHOST`, `PGUSER` and `PGPASSWORD`: `node check.mjs /work/copy` in the same image.

The roles come without their passwords. The one of `dashboard` is the new database's own, and `backend-database` sets the one of `backend` again at the next deploy, from the settings.

`settings.env` holds what was typed in the Environment tab, ready for a compose file. **Never start a service with these settings to practise:** it would write to the real systems. The daily proof doesn't use them. When you are done, delete the private key and the opened copy from that computer.

## Try it

`node recovery/try-copies.mjs <image>` takes about a minute and needs Docker only, after `pnpm install` in `recovery/copies`. It makes a database with roles and protected rows, copies it into a real bucket (SeaweedFS), checks that the server's key can't look and a stranger's key can't open, removes the server, and brings everything back on a new one. The workflow "Copies elsewhere" runs it for every change.

It does so for PostgreSQL 16, 17 and 18, and publishes an image for each. Nothing in this repository runs on 18: that image is for the owner's data platform, which names it by its digest and keeps its own service and steps.
