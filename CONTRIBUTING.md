# Contributing

For people and AI agents alike. The rules come first: [AGENTS.md](AGENTS.md). All documents: [the index](PROJECT_KNOWLEDGE_INDEX.md).

## Before you start

1. Read [the status](docs/status/LAUNCH-STATUS.md) and look at the [open pull requests](https://github.com/WB-DevWorld/Complicated-Storefront/pulls). Somebody may be doing it already.
2. Find who owns the files: [areas and owners](docs/architecture/AREAS-AND-OWNERS.md).
3. Start the shop on your computer: [development guide](docs/engineering/DEVELOPMENT.md).

## The way of a change

1. **Branch** from the newest `main`.
2. **Make one change.** Small enough that a reader understands it in ten minutes. Something unfinished may be merged if it is switched off.
3. **Test it.** `pnpm typecheck && pnpm test`, then the suites your change touches: [testing](docs/engineering/TESTING.md). A repair gets a test that failed before.
4. **Update its documents** in the same pull request: [which ones](DOCUMENTATION_MAINTENANCE.md#what-to-update).
5. **Read your whole diff.** Look for files you didn't mean to add, and for anything private.
6. **Open a pull request.** The title says what changes for the reader. The text says what was tested **and what was not**.
7. **Merge when the checks are green.** Merge `main` into your branch first if others changed the same files. Money, sign-in, customer data and production wait for the owner's yes, given for that change.

## Don't

- Edit another team's repository. Ask in [the requests](docs/plan/REQUESTS-TO-TEAMS.md).
- Skip or weaken a check to get something in.
- Rewrite history that others have, or force-push to a shared branch.
- Edit branches that start with `deploy-`. The workflows write them.
- Write "done" for something that is only merged. Use the words of [AGENTS.md](AGENTS.md), rule 6.

## Being reviewed

The reviewer asks: can this lose money or an order? Can one brand or person see another's data? Does it work without scripts, by keyboard, on a slow phone and in both languages? Which document did it make wrong?

## Questions and weaknesses

A question or a fault: open an issue. A weakness somebody could use: [SECURITY.md](SECURITY.md).

The repository has no licence yet, so its code may be read here but not reused elsewhere without the owner's yes.
