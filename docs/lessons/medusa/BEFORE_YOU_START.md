# If we were starting this storefront

Recommendations from the Medusa team. Your plan and the owner decide. **Written on 23 December, before this storefront was built;** kept for the next brand and the next shop. What changed since is marked.

## Our four largest regrets

1. **We built wide before we sold once.** A dozen features stood ready before one real product did.
2. **We designed before the business had answered.** Seller and tax both changed in the first week.
3. **We described protection before switching it on.**
4. **We worked fast on what we could do alone**, while another team's step decided the date.

More, by area: [WHAT_WE_WOULD_DO_DIFFERENTLY.md](https://github.com/WB-DevWorld/CETECH_Medusa/blob/main/docs/knowledge/WHAT_WE_WOULD_DO_DIFFERENTLY.md).

## An order of work

| Step | Do | Go on when |
|---|---|---|
| 0 | Wait for the Matlao launch. A second shop now takes attention from it. *Replaced on 24 Dec: the owner opens both shops on 28 December* | Matlao's first real order is checked and refunded |
| 1 | Get one page of answers: brands, countries, currencies, seller, payment account, returns, who edits what | The owner has answered in writing |
| 2 | Protect `main`, require checks, add `/release`, set one path to staging | A deliberately failing change cannot be merged |
| 3 | **Send your requests** to Medusa, the Bridge and AccessLobby together | Each team has given a date or a no |
| 4 | One brand, one country, on staging: see, basket, delivery, test payment, order in ERPNext | One order seen in every system, then cancelled |
| 5 | A second brand **by settings only** | No code changed, and tests show nothing crosses between brands |
| 6 | The operator dashboard | An operator sets up a brand without help |
| 7 | A second country | Prices, tax, payment and returns come from their owners |

Step 5 comes before the dashboard because a dashboard over the wrong brand model is expensive to change.

## Questions to answer early

1. Can one basket hold goods of two brands? We suggest no.
2. The first shop is served under a path of an existing site. Which system owns the rest of that site, and who handles cookies, the installable app's scope, and page addresses under the path?
3. Sign-in return addresses are registered exactly. How will a new brand's domain get sign-in without waiting for another team each time?
4. Who may publish a brand, and who may only edit it?
5. What does a shopper see when Medusa, Paystack or sign-in is away?

## Parts you can reuse

Read them, copy what fits, and change the names. They were written for one backend and are not a library.

| Need | Look at |
|---|---|
| Stop unsafe settings at start | [launch-checks.ts](https://github.com/WB-DevWorld/CETECH_Medusa/blob/main/src/lib/launch-checks.ts) |
| Pretend Paystack for automatic tests | [fake-paystack.cjs](https://github.com/WB-DevWorld/CETECH_Medusa/blob/main/scripts/fake-paystack.cjs) |
| A whole purchase as a script, and the exact calls in order | [smoke-checkout.mjs](https://github.com/WB-DevWorld/CETECH_Medusa/blob/main/scripts/smoke-checkout.mjs) |
| Check delivery prices from outside without ordering | [check-delivery.mjs](https://github.com/WB-DevWorld/CETECH_Medusa/blob/main/scripts/check-delivery.mjs) |
| The Mobile Money screens' calls | [check-momo.mjs](https://github.com/WB-DevWorld/CETECH_Medusa/blob/main/scripts/check-momo.mjs) |
| Owner's yes for risky files | [owner-gate.mjs](https://github.com/WB-DevWorld/CETECH_Medusa/blob/main/scripts/owner-gate.mjs) and [CONTINUOUS-DELIVERY.md](https://github.com/WB-DevWorld/CETECH_Medusa/blob/main/docs/handover/CONTINUOUS-DELIVERY.md) |
| A quality gate with four honest answers | [QUALITY-GATE.md](https://github.com/WB-DevWorld/CETECH_Medusa/blob/main/docs/quality/QUALITY-GATE.md) |
| Working habits for agents | [AI_AGENT_GUIDE.md](https://github.com/WB-DevWorld/CETECH_Medusa/blob/main/docs/knowledge/AI_AGENT_GUIDE.md) |

## Never repeat

- Building a second shop's payments on the first shop's label and return address.
- Treating a placed order, or a returning browser, as a payment.
- Moving a public name before what is behind it has been tested.
- Copying prices, tax or delivery rules into the storefront "for now".
- Saying "done" for something that is only merged.
