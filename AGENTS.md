# Rules for agents working here

Read [the status file](docs/status/LAUNCH-STATUS.md) first. Everything else is in [the knowledge index](PROJECT_KNOWLEDGE_INDEX.md).

1. **Building has started.** On 24 December 2026 the owner asked for the CETECH shop with full retail, quantity prices and online checkout. It opens in January 2028, together with the platform (the owner, 27 December 2026); no day is named. What we need from the other teams is in [the requests](docs/plan/REQUESTS-TO-TEAMS.md). Production, real payments, keys and anything customers see still wait for the owner.
2. **The other repositories belong to other teams.** Read them; never edit them. Write what we need from a team in our status file.
3. **This repository is public.** No keys, server addresses, personal names or business figures. In documents, say "the owner".
4. **One owner for each fact.** The PIM owns product content; ERPNext owns prices, stock and the books; Medusa owns baskets, checkout and orders; AccessLobby owns who a person is. What outside businesses sell is never in the PIM or ERPNext: the back end owns it ([offers](docs/architecture/OFFERS.md)). The storefront keeps no second copy of any of them.
5. **No brand in the code.** Brand names, domains, URL paths and brand assets are configuration, found at run time from the address the visitor used. One brand's data never reaches another's.
6. **Status words:** planned, built, merged, deployed, tested, accepted, production-ready. Never use a later word than the evidence supports, and say what was not checked.
7. **Merge only with green checks.** Never skip or weaken a check. Money, sign-in, customer data and anything in production wait for the owner.
8. The live status is on the branch `claude/project-thread-y0ladg`. Each update carries its date and time.
9. **Stay in your area.** [Areas and owners](docs/architecture/AREAS-AND-OWNERS.md) says who owns which files, and which system owns which fact.
10. **Every change updates its documents in the same pull request,** by the table in [DOCUMENTATION_MAINTENANCE.md](DOCUMENTATION_MAINTENANCE.md). A new document gets a row in the index. Merge each finished piece as soon as its checks are green, and ask for what you need when you need it.
11. **Learn with the other teams.** Before you solve something hard, search [their lessons](docs/lessons/README.md) and [the shared page of all teams](https://github.com/WB-DevWorld/POII/issues/446). Write down what you learned, technical or not, in [LESSONS_LEARNED.md](LESSONS_LEARNED.md) with the change that taught it. [How it reaches the others](DOCUMENTATION_MAINTENANCE.md#learning-with-the-other-teams).
12. **The wish, the code and the reason are three things.** Code shows what exists, never by itself what the owner wants. Where they differ, write it down and ask; don't let the newer code win. Mark what an agent chose as "chosen, not confirmed". When sources disagree: what the owner approved, newest first; then the team's own current documents; then what was verified in the code or by a trial; then old conversations; proposals and new ideas last. Private background: [CLAUDE.md](CLAUDE.md), point 3.
