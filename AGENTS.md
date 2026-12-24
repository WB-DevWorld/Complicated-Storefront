# Rules for agents working here

Read [the status file](docs/status/LAUNCH-STATUS.md) first. Everything else is in [the knowledge index](PROJECT_KNOWLEDGE_INDEX.md).

1. **Building has started.** On 24 December 2026 the owner asked for the CETECH shop with full retail, quantity prices and online checkout by 26 December. What we need from the other teams is in [the requests](docs/plan/REQUESTS-TO-TEAMS.md). Production, real payments, keys and anything customers see still wait for the owner.
2. **The other repositories belong to other teams.** Read them; never edit them. Write what we need from a team in our status file.
3. **This repository is public.** No keys, server addresses, personal names or business figures. In documents, say "the owner".
4. **One owner for each fact.** The PIM owns product content; ERPNext owns prices, stock and the books; Medusa owns baskets, checkout and orders; AccessLobby owns who a person is. The storefront keeps no second copy of any of them.
5. **No brand in the code.** Brand names, domains, URL paths and brand assets are configuration, found at run time from the address the visitor used. One brand's data never reaches another's.
6. **Status words:** planned, built, merged, deployed, tested, accepted, production-ready. Never use a later word than the evidence supports, and say what was not checked.
7. **Merge only with green checks.** Never skip or weaken a check. Money, sign-in, customer data and anything in production wait for the owner.
8. The live status is on the branch `claude/project-thread-y0ladg`. Each update carries its date and time.
9. **Stay in your area.** [Areas and owners](docs/architecture/AREAS-AND-OWNERS.md) says who owns which files, and which system owns which fact.
10. **Every change updates its documents in the same pull request,** by the table in [DOCUMENTATION_MAINTENANCE.md](DOCUMENTATION_MAINTENANCE.md). A new document gets a row in the index. Merge each finished piece as soon as its checks are green, and ask for what you need when you need it.
