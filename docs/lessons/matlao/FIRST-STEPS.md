# First steps

What we would do if Matlao started again, turned into an order for this project. Advice for the plan; part of [the lessons](README.md). The owner's approval of the plan still comes before any store code.

## Questions the plan must answer first

Matlao answered several of these after building. Each one changes the design.

| Question | Why it cannot wait | Who answers |
|---|---|---|
| Who is the seller, and who receives the money, for each brand? | Payment labels, receipts, returns and the books | The owner |
| Which brands and countries come first, and in which currency is each charged? | A payment account can only charge the currencies it is approved for | The owner, with the payment provider |
| Can people buy without an account? | Decides bag, orders and support | The owner |
| Does one person have one account across brands, and what does each brand see? | Privacy and sign-in | The owner and AccessLobby |
| How does a new brand's address get its sign-in return address, payment return address and Medusa channel? | "No code change" depends on it | AccessLobby and Medusa teams |
| Is `/intl` a path of another site or only a link to its own address? | Cookies, install and caching | The owner, after a small trial |
| Which system owns pages, menus and brand pictures? | Avoids two places that disagree | The plan |
| Who may open a shop, change its settings and refund an order? | Rights in the dashboard | The owner |

## An order that would have saved time

**1. Agree.** One page: who it is for, one buyer's story from first visit to refund, what is left out. Worked money examples. One table saying which system owns each fact.

**2. Prove the risky joins.** Small trials, each ending in "yes, it works" or "no": two made-up brands from one app; sign-in on two addresses; one test payment that returns to the right shop; the `/intl` address.

**3. Lay the base.** One command to start everything. Checks for types, tests and build. A browser test that runs in CI. A staging site that fetches its own releases and reports its commit, so that nothing depends on one person's computer being awake. A test sign-in for automation. Alerts.

**4. Build one complete order.** Product, bag, delivery, payment, stock, dispatch, cancel, refund. For two brands, on a phone, signed in. Someone who did not build it completes it.

**5. Then widen.** Search and catalogue size, the operator dashboard, more payment choices, more brands. One at a time, each with the same journey test.

**6. Open small.** Invite a few buyers. Watch, fix the most common stops, then open.

## Finished means

- [ ] A person named in the record completed the journey, with the date and the commit.
- [ ] It was tried with the real test systems, not only stand-ins, or the record says which were stand-ins.
- [ ] It works at 390 and 1440 px, by keyboard, on slow data, and when a partner does not answer.
- [ ] The second brand works too, and sees nothing of the first.
- [ ] Staging reports the commit that contains it.

## What not to build early

- Our own copy of prices, stock, orders or customers.
- A second checkout or a second payment route before the first has passed.
- A page editor that can do everything. Start with the few settings the first two shops need.
- Holding money for other sellers. Ask a lawyer and the payment provider first.
