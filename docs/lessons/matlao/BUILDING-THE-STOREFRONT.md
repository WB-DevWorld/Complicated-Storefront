# Building the storefront: what Matlao already learned

Each part gives what happened in Matlao, and what to do here. Part of [the lessons](README.md).

## Many brands from one app

- **In Matlao,** the first subject, hair, was written into the article prompt, the list of open subjects and shop defaults. Opening a second subject is now a project of its own.
- **Do this:** build with two made-up brands from the first day, with different names, colours, currencies, languages and addresses. A test fails if either name appears in code.
- **In Matlao,** a shared browser showed one person's address to the next after a change of account ([PR 251](https://github.com/WB-DevWorld/ContentDomains/pull/251)).
- **Do this:** put the brand and the account in every cache key, bag, saved item, log line and background job. Find the brand from the web address on the server. Never accept it from the page. Test that brand A's bag, orders and customers cannot be reached through brand B.
- **Do this for shared caches:** public pages may be cached for each brand and address. Never cache a page that contains a person's data.
- **Path hosting needs an early trial.** A shop reached at a path of another site (`/intl`) shares cookies, service worker scope, install identity and redirects with that site. Matlao had its own address, so it did not test this. Prove it with an empty page before choosing the design.

## Settings and the operator dashboard

- **In Matlao,** the owner asked for every price and number to be changeable without code, and that worked well.
- **Do this:** show an operator what is missing before a shop can open, for example "no delivery option" or "no return address". Keep a preview, a history of changes and a way back.
- **In Matlao,** several features stayed off because a setting was missing and nobody could see which.
- **Do this:** record for each switch who may turn it on, what it needs, and how to know that it worked. Passwords and keys are never dashboard text fields that can be read back.

## Products

- **In Matlao,** descriptions from the ERP arrived as HTML and showed code marks to shoppers ([PR 277](https://github.com/WB-DevWorld/ContentDomains/pull/277)).
- **Do this:** agree the exact format of every field with the team that owns it. Allow only a short list of safe tags, clean on the server, and test with real exported products.
- **In Matlao,** the rule became: the upstream system can say no, the shop can say no, only the upstream can say yes.
- **Do this:** an operator may hide a product here, never make one sellable. The PIM keeps content, ERPNext keeps price and stock.
- **In Matlao,** the whole product list was read from each store, up to 1,000 products.
- **Do this:** page and search in Medusa from the start.
- **Do this:** design for a missing photo, one variant, thirty variants, no stock and a very long name.

## Bag, checkout and payment

- **In Matlao,** a manual Mobile Money order is "authorised" in Medusa at once, before anyone has seen the money ([PR 263](https://github.com/WB-DevWorld/ContentDomains/pull/263)).
- **Do this:** an order is paid only when the full amount is captured. Read it back from Medusa. Do not send goods before that.
- **In Matlao,** a stray dot in a webhook address left a paid order waiting.
- **Do this:** treat a webhook as a hint. A scheduled check asks again, also for payments that arrive a day late. Never ask the buyer to press "I have paid".
- **In Matlao,** a payment service in test mode could not be told apart from a live one at first ([PR 275](https://github.com/WB-DevWorld/ContentDomains/pull/275), still open on 23 December).
- **Do this:** carry a test-or-live mark with each payment and refuse a mismatch.
- **Each shop needs its own return address and payment label.** On 23 December the shared Medusa had one, for Matlao. This is already in our [status](../../status/LAUNCH-STATUS.md) and must be solved before this shop takes money.
- **Do this:** let the server set every price. Give each order attempt one key, so a double press or a lost connection cannot create two orders.
- **In Matlao,** a refusal from Medusa was first shown as "did not answer", and the bag was cleared.
- **Do this:** separate "refused, and why" from "no answer, we are checking". Keep the bag until the order is confirmed.
- **In Matlao,** the page moved to the payment step while someone was still typing an address, because the step was both stored and worked out.
- **Do this:** keep the step in the web address and change it only when the buyer presses a button. Keep what they typed if the page reloads.
- **Ask for a phone number before payment** when an order is delivered. Matlao had to add it later.

### Test each of these

Paid by card. Paid by hand and confirmed. Paid by hand and rejected. Paid late. Paid twice. Browser closed during payment. Last item bought by two people. Price changed while in the bag. Cancelled before and after payment. Part refund. Refund refused by the provider.

## Delivery, returns and policies

- **In Matlao,** old delivery options were hidden in the app, but orders placed directly in Medusa could still use them.
- **Do this:** put the rule in the shared system. This shop shows what Medusa offers and keeps no prices of its own, also when Delivery HQ takes over.
- **Do this:** never promise a time that has passed. In Matlao, same-day delivery can still be chosen after closing. Medusa must say when an option is closed.
- **In Matlao,** legal research changed the first advice about returning opened hair products.
- **Do this:** settle who the seller is for each brand, then returns, delivery and privacy texts, before the first sale. Say plainly if no lawyer has read them.

## Sign-in

- **In Matlao,** people are matched by AccessLobby's own number, never by email. That kept accounts safe when the staging address changed, but everyone got a new account.
- **Do this:** store both the provider's address and the person's number. Plan how the first administrator gets in after a change.
- **Do this:** a visitor can look, search and fill a bag without signing in. Whether they may also pay as a guest is a question for the plan.
- **Return addresses are exact.** Agree with AccessLobby how a new brand's address is added before promising "no code change" to operators.
- **AccessLobby says who someone is. Medusa says which orders are theirs.** Check the order's owner on the server on every request. A brand's operator sees only that brand.
- **In Matlao,** the installed app's background worker sent each sign-in visit twice. The one-time answer was already used, so people who had signed in correctly saw "This sign-in expired".
- **Do this:** keep sign-in and payment return addresses out of the background worker, and test both with the app installed.
- **Expect sign-in to fail or be slow.** Show why, keep the bag, and bring the person back to the same page.

## Speed and phones

- **In Matlao,** pages loaded their data before sign-in was known and then again. Fixing that and joining small requests cut the feed from 15 requests to 8.
- **Do this:** draw public pages on the server. Aim for one or two rounds of requests on each page, and count them before and after a change.
- **In Matlao,** the shop waited for the slowest connected store.
- **Do this:** set the longest wait for each partner. Show the last known list and refresh it behind the page. Always check price and stock again before payment.
- **In Matlao,** a new private link for each photo view meant nothing was cached, and a daily provider limit blanked the pictures.
- **Do this:** give public product pictures addresses that never change, in several sizes, behind a cache.
- **Installing:** an access wall in front of the test site blocked the install files. Test install and updates on a real Android phone and a real iPhone, for each brand address. Never store account, bag or payment answers in the offline cache.

## Running it

- Keep the same finished image for staging and production, and record which commit each one runs.
- Alert when a release or a backup fails, **and** when none has succeeded for a set time. Matlao's failures were found by chance.
- After adding a check, see it fail once. Two of Matlao's approval checks never started, because GitHub now blocks the `pull_request_target` trigger in public repositories unless a setting allows it. This repository is public too.
- Never cancel a run on the main branch. Merges in quick succession cancelled each other in Matlao, and staging stood still.
- Measure how long the site is away during a release. Changing the order of steps cut Matlao's gap from about 17 seconds to under 0.6.
- Watch disk space. A full disk stopped releases.
- Practise a restore and a way back before the first customer.
- On a shared server change only this project's own files and containers.
