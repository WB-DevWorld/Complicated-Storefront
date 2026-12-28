# Copies elsewhere, and a lost server

How everything we can't fetch again is kept with a second provider, and how it comes back. What each part stores, and what happens when it is lost, is in [operations](OPERATIONS.md#copies-and-recovery).

**State on 28 December 2026: built, and tried on throwaway containers only. On no server, and no copy goes anywhere.** Switching it on needs the owner: a bucket with a second provider costs money.

## What we promise ourselves

| When | We may lose | Back within |
|---|---|---|
| Somebody deletes the wrong thing | 5 minutes | 1 hour |
| A server or its whole provider is gone | 15 minutes | 8 hours |

These are the goals for January 2028. The copies below reach the second row's 15 minutes. **Not reached yet:** the 5 minutes, which need the database's own log of changes (a managed PostgreSQL has it, or WAL archiving). Neither time has been measured on a real server.

## What is copied

A small container beside a database, from [`recovery/copies/`](../../recovery/copies/Dockerfile), looks every 15 minutes whether anything changed. If so, it sends one copy: a dump of each database, the list of roles, the settings typed on the server, and a note that says what belongs to it.

- **Locked before it leaves.** With [age](https://age-encryption.org), for one or more public keys. The private key is never on a server. Whoever gets the bucket, or the server, can't read a copy.
- **A key that can only add.** The server can't list, read or delete what it sent, so a break-in there can't destroy the copies. The bucket must also keep earlier versions, because a key that writes can write over a name.
- **Complete or not there.** The note is sent last. A copy without one is not counted.
- **Proven once a day.** The first copy of a day is restored into an empty Postgres inside the container, and every table's rows are counted, before it is sent. The number of rows of every copy stands in its note.
- **Never fills the disk.** A copy needs room for the dumps, at most as much as the databases themselves. The daily proof needs twice their size and 300 MB. Before it writes anything it adds that up, and stops with a line in the log when it is more than `COPIES_SPACE` or would leave less than 2 GB free.
- **Kept by the bucket's own rules:** `recent/` 3 days, `daily/` 35 days, `monthly/` 180 days.

**The roles are a part of the copy for a reason.** They belong to the whole Postgres and not to one database, so the dump of the back end's database alone can't be restored on a new server: it stops at `role "…" does not exist`. The older copies on the server itself (`backups`) don't hold them; those can be restored only after the back end has started once and made its roles.

## Settings

The full list is at the top of `recovery/copies/keep.mjs`.

| Setting | What | Secret |
|---|---|---|
| `DATABASES`, `PGHOST`, `PGUSER`, `PGPASSWORD`, `PGDATABASE` | What to copy, and how to reach it. `backend?` may not be made yet, and is then named in the log and the note. Any other name that is missing is a fault, and so is one that was there before | The password |
| `COPIES_NAME` | Which service this is, such as `staging/dashboard` | No |
| `COPIES_TO` | Public keys (`age1…`), a space between. Any one of their private keys opens the copies | No |
| `COPIES_ENDPOINT`, `COPIES_BUCKET`, `COPIES_REGION` | The bucket, by the S3 way | Not on GitHub |
| `COPIES_KEY_ID`, `COPIES_KEY` | A key that may only write into this bucket | Yes |
| `COPIES_SPACE` | How many MB of the server's disk a copy may take while it is made, 2000 when left out | No |
| `COPIES_PING` | An address that expects to hear from us, and tells the owner when it hears nothing | Yes |
| `COPIES_MINUTES` | How often, 15 when left out | No |
| `KEEP_<NAME>` | A setting of the service, kept in the copy as `<NAME>` | Yes |

What it says in the log, one JSON line each: `copy_sent`; `copy_failed` with the reason and never a row of data; `copy_slow` when a copy takes more than half the time between two. `copy_slow` that stays means that whole dumps no longer fit, and that it is time for the database's own log of changes. The container is unhealthy after an hour without a good copy.

## Bring a copy back

You need Docker, a key that may **read** the bucket, and the private key in a file. Do it on the new server, or on the owner's computer.

```bash
docker run --rm --env-file bucket.env <image> node fetch.mjs list staging/dashboard
docker run --rm --env-file bucket.env -v "$PWD/key.txt:/key.txt:ro" -v copy:/work <image> node fetch.mjs fetch staging/dashboard newest /work/copy
```

`bucket.env` holds the five `COPIES_` settings of the bucket, with the reading key. Instead of `newest`, a time such as `20280118T0915` (UTC) gives the newest copy made at or before it: the one from before the mistake.

Then, into an empty Postgres of the same major version, in this order: the roles, the databases, the rest of the service.

```bash
psql -U dashboard -f roles.sql          # without passwords; "role dashboard already exists" is no fault
createdb -U dashboard -O backend backend
pg_restore --exit-on-error -U dashboard -d backend backend.dump
pg_restore --exit-on-error -U dashboard -d dashboard dashboard.dump
```

Before the service starts, count every table against the copy's note, with the new database's `PGHOST`, `PGUSER` and `PGPASSWORD`: `node check.mjs /work/copy` in the same image.

The roles come without their passwords. The one of `dashboard` is the new database's own, and `backend-database` sets the one of `backend` again at the next deploy, from the settings.

`settings.env` holds what was typed in the Environment tab, ready for a compose file. **Never start a service with these settings to practise:** it would write to the real systems. The daily proof doesn't use them. When you are done, delete the private key and the opened copy from that computer.

## Try it

`node recovery/try-copies.mjs <image>` takes less than a minute and needs Docker only, after `pnpm install` in `recovery/copies`. It makes a database with roles and protected rows, copies it into a real bucket (SeaweedFS), checks that the server's key can't look and a stranger's key can't open, removes the server, and brings everything back on a new one. The workflow "Copies elsewhere" runs it for every change.
