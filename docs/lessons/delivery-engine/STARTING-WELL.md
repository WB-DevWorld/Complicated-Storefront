# Starting well

What the Delivery Engine project would do differently, applied to this storefront before any store code exists. These are recommendations. The plan and its approval belong to the owner and this team.

## 1. One shop, one product, one paid order

**There:** general engines came first. After almost six months, no live shop used the plugin.
**Here:** a dashboard that can set up any brand is the same kind of temptation. Start with one brand, one sales channel, one product and one test payment, from page to order in Medusa.
**Then prove "many":** add a second, very different brand as configuration only. If that needs a code change, the design is wrong, and it is still cheap to fix.

## 2. Settle the questions that change the design

The other project built a way to hold delivery prices. One answer from the owner later made it unnecessary. For this storefront, these answers change the design most:

| Question | Why it matters |
| --- | --- |
| How do many brand domains share one sign-in? | AccessLobby registers exact return addresses |
| Where does a shopper return after payment, for each brand? | Medusa has one return address and one payment label today |
| Does each brand have its own sales channel and key? | It decides how one brand's data is kept from another |
| Is a path such as `/intl` a brand, a country or both? | It decides routing, cookies, caching and search addresses |
| What happens when a price or delivery charge changes during checkout? | The Delivery Engine's owner chose: show the new price and ask before payment, no hold |

Ask each one in a sentence, with a recommended answer.

## 3. Keep other teams' facts with their owners

**There:** the plugin kept its own delivery rules, and a shared delivery service is now planned for all shops.
**Here:** rule 4 in [AGENTS.md](../../../AGENTS.md) already says this. Hold it for delivery too: read prices and promises through Medusa, and store none. Ask for one small call, use it for real, then ask for the next.

## 4. Small steps, merged the same day

**There:** 23 pull requests were stacked, each needing the one before. When the plan changed, none of the later ones could be used.
**Here:** no more than two unmerged steps in a row. Put unfinished work behind a switch, and give each switch a date for its removal.

## 5. Checks that would catch a real failure

Have these before the second feature:

- [ ] A browser test that buys a product, for two brands, at phone and desktop width
- [ ] A test that brand A's page, cart, cookie and cache never contain brand B's data
- [ ] A made-up catalogue as large as the real one
- [ ] Checks on every branch that takes pull requests. The other project had two branches where none ran at first
- [ ] Our own copy of any tool that is pinned to an exact version
- [ ] A rehearsed way back to the previous version

## 6. Write less, and keep it true

**There:** 297 documents, about 485,000 words, and a "start here" page that pointed to finished work.
**Here:** one status page, one list of decisions, one set of rules. Put evidence in the pull request. When a page stops being true, archive it that day.

## 7. Working with several AI agents

- One coordinator, and one keeper for each shared thing: status page, version number, database changes.
- An approval is the owner's own words, with the exact version and place. Pass on those words. An agent's "yes" is not an approval.
- "Reviewed" means opened and read. List what was skipped.
- Read the live branch or site before acting, not yesterday's note.
- Whoever opens a pull request sets the reminder to merge or chase it. One important fix sat green for seven hours.
- When stopping, write the branch, the next step and the reason.

## What to do now, and what can wait

| Now, with the plan | Later |
| --- | --- |
| Answer the five questions in part 2 | Dashboard for operators |
| Choose the first shop and the very different second one | Offline features beyond what installing needs |
| Write the ten or so shopper cases that mean "it works" | Search, reviews, promotions |
| Agree to protect `main` | More brands |
