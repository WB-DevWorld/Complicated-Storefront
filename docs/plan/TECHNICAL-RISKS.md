# Technical risk register

Risks of the architecture: how parts are cut, joined and run. Asked by the owner on 26 December 2026, first written that day. Faults and daily risks are in [known issues](KNOWN-ISSUES.md), and what stops the opening is in [the opening day](OPENING-DAY.md). A weakness that somebody could use never goes here: [SECURITY.md](../../SECURITY.md).

**Likely** and **harm** are our judgement, not measurements. Look through it at each step of [the way there](../architecture/GROWTH-SERVICE.md#the-way-there).

| # | Risk | Likely | Harm | What holds it back | The sign that it is happening | Who |
|---|---|---|---|---|---|---|
| **The decision itself** | | | | | | |
| R1 | Growth work takes attention from the first sale | High | High | Nothing of the growth service is deployed before the first paid orders | Growth pull requests while a "must" line of the opening waits for us | Owner, all threads |
| R2 | The growth service stays a foundation without use | Medium | Low | Its first use is chosen: the profit report. Three months after the opening we look again, and take it out if nothing else needs it | No second area by then | Lead of the shop |
| R3 | Areas grow together, as in many NestJS programs | Medium | High, slowly | Database roles, and a test with the list of who may use whom | The list gets a new line in every pull request | Reviewer |
| R4 | Somebody rebuilds in the growth service what Medusa or ERPNext own | Medium | High | [Who owns which fact](../architecture/GROWTH-SERVICE.md#who-owns-which-fact) | A table named like a price, a stock or a balance | Reviewer |
| **Money and figures** | | | | | | |
| R5 | A campaign looks good and loses money | High, without care | High | Generated, attributed and profit are three figures. Unknown costs are named, never counted as nothing | A report with "profit" and no line about missing costs | Growth |
| R6 | Two systems show different sales | Medium | Medium | Medusa's order is read again after each notice. ERPNext is the source for the books | A nightly comparison, which must be built with the first report | Growth |
| R7 | A commission or reward is paid twice, or for a returned order | Medium | High | Nothing is paid by the program. ERPNext books, a person approves. Each claim counts once | A claim on a cancelled or refunded order | Owner, growth |
| R8 | Test payments are counted as sales | Medium | Medium | Not solved: Medusa's orders carry no mark of a test payment that we read. Ask Medusa before the first report | Sales on a day without customers | Growth, Medusa |
| **Joining systems** | | | | | | |
| R9 | A notice about an order never comes | Medium | Medium | Notices are hints. The nightly look at Medusa is still **missing** | Fewer orders here than in Medusa | Growth |
| R10 | Medusa's update changes a field we read | Medium | Medium | What it sends is checked and refused when a field is missing, so the job waits and is counted. The shop has tests on Medusa's real code; `growth/` hasn't yet | Jobs that gave up | Growth |
| R11 | Nine teams change shared contracts at the same time | High | High | Requests and answers in writing; tests on a fixed version of Medusa | A field that is "agreed" and never seen | All |
| **Running it** | | | | | | |
| R12 | One more service on servers that share memory | Medium | Medium | Memory limits; its own database; the shop never waits for it | The server's memory above 80 percent | Hosting |
| R13 | Nobody notices that something stopped | High today | High | The alarm from outside is built and off. `/healthz` says how many jobs wait or gave up | Customers tell us first | Owner, hosting |
| R14 | The shop's timers and limits live in one copy's memory | Low at two copies | Medium | Enough for the opening. Work that must not be lost goes to the growth service's jobs | More than two copies | Lead of the shop |
| R15 | A lost database takes campaign and claim records with it | Low | High | Nothing of ours is there yet. A nightly copy and a practised return belong to step 1. Order facts can be read again | A copy older than a day | Hosting |
| **People and rules** | | | | | | |
| R16 | Knowledge sits with AI sessions and one owner | Medium | High | These documents, and tests that hold the rules | A question nobody can answer from the repository | Owner |
| R17 | Following people for advertising breaks a privacy law | Medium | High | No personal data without a written reason. Consent and a lawyer's word before any country's visitors are followed | A feature that needs a cookie and has no privacy page | Owner |
