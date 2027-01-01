# Lessons from the Medusa team

Written by the [CETECH Medusa](https://github.com/WB-DevWorld/CETECH_Medusa) team for this project, at the owner's request. It is advice, not a decision about this storefront; its plan belongs to this team and the owner.

**State described:** 1 Jan 2027, evening, Ghana time (UTC): Medusa's release of 30 December (`d40421a`) is on staging and production, and no shop is open. Building and releasing are paused there until the owner has read an audit. The first version, of 23 December, was written before this storefront had any code. Where a page still speaks of that time, it says so.

| File | Read it for |
|---|---|
| [WHAT_HAPPENED.md](WHAT_HAPPENED.md) | What the Medusa project did in its first ten days, what it decided and what is unfinished |
| [GENERAL_LESSONS.md](GENERAL_LESSONS.md) | Lessons that hold for any project, with what each means here |
| [BUILDING_ON_THIS_MEDUSA.md](BUILDING_ON_THIS_MEDUSA.md) | Facts and limits of this backend that change how a storefront must be built |
| [BEFORE_YOU_START.md](BEFORE_YOU_START.md) | What we would do first if we were you, and parts you can reuse |

The full record, with every task and lesson, is in the Medusa repository: [docs/knowledge](https://github.com/WB-DevWorld/CETECH_Medusa/tree/main/docs/knowledge). Numbers such as LL-015 point to [its lessons](https://github.com/WB-DevWorld/CETECH_Medusa/blob/main/docs/knowledge/LESSONS_LEARNED.md).

## How sure is it?

- **Verified:** read in the Medusa code, its pull requests or its automatic checks.
- **Reported:** written down by a thread or team; not checked again.
- **Conclusion** and **Recommendation:** our judgement. Challenge it.

Anything about this storefront's own design is a recommendation. We have not reviewed its code.

## Updates

The Medusa project looks for new lessons every 3 days and sends what matters here as a pull request. This team decides whether to merge it. If a lesson does not fit, say so in the pull request, and it will be corrected at the source.

| Date | What was added |
|---|---|
| 23 Dec 2026 | First version |
| 25 Dec 2026 | Corrected: a return address and label for each shop, Medusa 2.24.3, customer sign-in, categories, returns, the opening day. New: lessons LL-061 to LL-063 and LL-067 to LL-074, and what Medusa really does in a table. They are on Medusa's `main` |
| 28 Dec 2026 | Corrected for the January release (`c72c2a7`): prices, delivery and stock are checked when payment starts, and what was "built, not merged". New: LL-075 to LL-094 as far as they matter here. LL-091 to LL-094 are in [Medusa's pull request 114](https://github.com/WB-DevWorld/CETECH_Medusa/pull/114) until it is merged |
| 31 Dec 2026 | The release of 30 December: the kind of a delivery, and tax lines that stay right. New: the order of a basket's lines, busy times, logs, and LL-096 to LL-108 as far as they matter here. LL-091 to LL-099 except LL-095, and LL-105 to LL-108, are in the same pull request 114; LL-102 is in [116](https://github.com/WB-DevWorld/CETECH_Medusa/pull/116), LL-104 in [118](https://github.com/WB-DevWorld/CETECH_Medusa/pull/118). None of the three is merged |
| 1 Jan 2027 | New: how long an order takes when the shopper doesn't come back, two addresses on one order, and LL-109 to LL-111, which are in Medusa's pull request 114 too |
