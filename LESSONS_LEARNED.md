# Lessons learned

What building this platform taught us, kept up to date. Each lesson says what happened, what we did and what to do next time, with its evidence. The other teams write down their own: [lessons from the other teams](docs/lessons/README.md), and [what we took over](docs/lessons/TAKEN-OVER.md). A short version for people starting a similar project: [for other teams](docs/lessons/FOR-OTHER-TEAMS.md).

**How sure:** every lesson here is **VERIFIED** unless it says otherwise: it happened, and the pull request shows it. "Do" is our advice. Nothing here has met a real customer yet, because the shop is only on staging.

**Adding one:** put it first under its subject, with the same seven parts. Add its line to the list below, and tell the other teams the same day if it could help them ([how](DOCUMENTATION_MAINTENANCE.md#learning-with-the-other-teams)). Lessons about people, decisions and asking count as much as technical ones. Write one only when it would change what somebody does next time.

Some lessons stand in the file under another subject than here.

**[Money and orders](#money-and-orders)**

- [A list that brought a suspended company back](#a-list-that-brought-a-suspended-company-back)
- [A held key that said yes](#a-held-key-that-said-yes)
- [The one who answers hung up first](#the-one-who-answers-hung-up-first)
- ["1,250" that became 1.25](#1250-that-became-125)
- [A basket that shuffled its lines](#a-basket-that-shuffled-its-lines)
- [A basket whose goods cost nothing](#a-basket-whose-goods-cost-nothing)
- [Two people who decide, and one who gains](#two-people-who-decide-and-one-who-gains)
- [A rule kept at the front door, and forgotten at the side door](#a-rule-kept-at-the-front-door-and-forgotten-at-the-side-door)
- [The number people read could have bought other goods](#the-number-people-read-could-have-bought-other-goods)
- ["Try again" after a lost answer](#try-again-after-a-lost-answer)
- [A discount shown one percent too small](#a-discount-shown-one-percent-too-small)
- [A customer can pay for a basket that has changed](#a-customer-can-pay-for-a-basket-that-has-changed)
- [An old basket keeps its old price](#an-old-basket-keeps-its-old-price)
- [Packs and single pieces can sell the same stock twice](#packs-and-single-pieces-can-sell-the-same-stock-twice)
- [A signed link can still tell too much](#a-signed-link-can-still-tell-too-much)

**[Tests that tell the truth](#tests-that-tell-the-truth)**

- [A page that was there, and counted as late](#a-page-that-was-there-and-counted-as-late)
- [Quick for one buyer, slow for twenty-five](#quick-for-one-buyer-slow-for-twenty-five)
- [One lost connection ended the whole program](#one-lost-connection-ended-the-whole-program)
- [A page measured before anybody could see it](#a-page-measured-before-anybody-could-see-it)
- [A test that waited for words that were there already](#a-test-that-waited-for-words-that-were-there-already)
- [A restart that waited for a connection nobody used](#a-restart-that-waited-for-a-connection-nobody-used)
- [Half of a change, and a page that waited for nothing](#half-of-a-change-and-a-page-that-waited-for-nothing)
- [Every part passed, and five steps had no page](#every-part-passed-and-five-steps-had-no-page)
- [Five seconds without an answer, and two tests that failed](#five-seconds-without-an-answer-and-two-tests-that-failed)
- [A test that passed only before three in the afternoon](#a-test-that-passed-only-before-three-in-the-afternoon)
- ["Saved." that nobody had time to read](#saved-that-nobody-had-time-to-read)
- [A database step that only worked where everything had run before](#a-database-step-that-only-worked-where-everything-had-run-before)
- [Fifteen settings that no server would ever have received](#fifteen-settings-that-no-server-would-ever-have-received)
- [Due now, and yet half a millisecond away](#due-now-and-yet-half-a-millisecond-away)
- [An answer that was there, and a time limit that ran out all the same](#an-answer-that-was-there-and-a-time-limit-that-ran-out-all-the-same)
- [Nobody asked again, and the email was gone](#nobody-asked-again-and-the-email-was-gone)
- [A form that was pressed before its script ran](#a-form-that-was-pressed-before-its-script-ran)
- [Medusa left out the amounts, and called an order delivered that wasn't](#medusa-left-out-the-amounts-and-called-an-order-delivered-that-wasnt)
- [A refund counted twice, and a customer's total that didn't add up](#a-refund-counted-twice-and-a-customers-total-that-didnt-add-up)
- [A delivery that stayed after its goods had left the basket](#a-delivery-that-stayed-after-its-goods-had-left-the-basket)
- [A new version of a product that Medusa never counted](#a-new-version-of-a-product-that-medusa-never-counted)
- [What a store's key can read in Medusa](#what-a-stores-key-can-read-in-medusa)
- [The measurement had tidied up first](#the-measurement-had-tidied-up-first)
- [Made-up products that were nearly all the same](#made-up-products-that-were-nearly-all-the-same)
- [A random number that held the forbidden one](#a-random-number-that-held-the-forbidden-one)
- [A name on the order that the customer could write](#a-name-on-the-order-that-the-customer-could-write)
- [An order's last change didn't move when it was paid](#an-orders-last-change-didnt-move-when-it-was-paid)
- [No orders and one cost looked like a loss](#no-orders-and-one-cost-looked-like-a-loss)
- [Two programs that could both send the same email](#two-programs-that-could-both-send-the-same-email)
- [The same tests for the old way and the new one](#the-same-tests-for-the-old-way-and-the-new-one)
- [Five seconds for the clocks, and a question nobody was asked](#five-seconds-for-the-clocks-and-a-question-nobody-was-asked)
- [A change that Medusa took and didn't make](#a-change-that-medusa-took-and-didnt-make)
- [A pretend answer that was kinder than the real one](#a-pretend-answer-that-was-kinder-than-the-real-one)
- [A saved form that threw away the next word](#a-saved-form-that-threw-away-the-next-word)
- [A test that failed now and then, and was right](#a-test-that-failed-now-and-then-and-was-right)
- [Every part was tested, and the walk through all of them still found a wrong company](#every-part-was-tested-and-the-walk-through-all-of-them-still-found-a-wrong-company)
- [A test that fails now and then had found a real fault](#a-test-that-fails-now-and-then-had-found-a-real-fault)
- [A saved key in the test environment took away another key](#a-saved-key-in-the-test-environment-took-away-another-key)
- [The pretend Medusa was kinder than the real one](#the-pretend-medusa-was-kinder-than-the-real-one)
- [A check that looks too early passes](#a-check-that-looks-too-early-passes)
- [One odd reading failed a good change](#one-odd-reading-failed-a-good-change)
- [A test that ended before its last report](#a-test-that-ended-before-its-last-report)
- [A preview of the shop made 67 tests fail](#a-preview-of-the-shop-made-67-tests-fail)
- [A test that counted the wrong questions](#a-test-that-counted-the-wrong-questions)
- [A pattern that lost its backslash on the way to the database](#a-pattern-that-lost-its-backslash-on-the-way-to-the-database)
- [A message that was there, behind the menu](#a-message-that-was-there-behind-the-menu)

**[Building the app](#building-the-app)**

- [It said "booked" once more on the way to "called off"](#it-said-booked-once-more-on-the-way-to-called-off)
- [Everything worked, for whoever already knew why](#everything-worked-for-whoever-already-knew-why)
- [The question that moved the lists while it was answered](#the-question-that-moved-the-lists-while-it-was-answered)
- [The name that went back to "Delivery"](#the-name-that-went-back-to-delivery)
- [The list whose styles reached into the menu](#the-list-whose-styles-reached-into-the-menu)
- [A share link that ended at Cloudflare](#a-share-link-that-ended-at-cloudflare)
- [Our code ran everywhere, and the domain still wasn't ours](#our-code-ran-everywhere-and-the-domain-still-wasnt-ours)
- [A limit that was tested, and was not the one we need](#a-limit-that-was-tested-and-was-not-the-one-we-need)
- [A copy that may be kept for ever can't be taken back](#a-copy-that-may-be-kept-for-ever-cant-be-taken-back)
- [A new word that changed the price table](#a-new-word-that-changed-the-price-table)
- [A short class name that seven designs already used](#a-short-class-name-that-seven-designs-already-used)
- [A test that failed once had found a page that moves under the finger](#a-test-that-failed-once-had-found-a-page-that-moves-under-the-finger)
- [Every screen worked, and staff still didn't know what to press](#every-screen-worked-and-staff-still-didnt-know-what-to-press)
- [A hidden box that would have been in plain sight](#a-hidden-box-that-would-have-been-in-plain-sight)
- [A name for a colour that was also a number](#a-name-for-a-colour-that-was-also-a-number)
- [Cleaning a text changed its figures](#cleaning-a-text-changed-its-figures)
- [A front page tried only with a full catalogue](#a-front-page-tried-only-with-a-full-catalogue)
- [A panel opened early shut itself](#a-panel-opened-early-shut-itself)
- [A fact left out without a word](#a-fact-left-out-without-a-word)
- [Loading a design lazily on the server did not split its scripts](#loading-a-design-lazily-on-the-server-did-not-split-its-scripts)
- [A picture that stays in sight slid over the next part of the page](#a-picture-that-stays-in-sight-slid-over-the-next-part-of-the-page)
- [A class name of a new page changed a button far away](#a-class-name-of-a-new-page-changed-a-button-far-away)
- ["In the spirit of" was not what the picture said](#in-the-spirit-of-was-not-what-the-picture-said)
- [A design that was only judged with rich samples](#a-design-that-was-only-judged-with-rich-samples)
- [New styles on the usual parts did not make another design](#new-styles-on-the-usual-parts-did-not-make-another-design)
- [A shop that shares its host name with another website](#a-shop-that-shares-its-host-name-with-another-website)
- [The address the server listens on changed every page to "not found"](#the-address-the-server-listens-on-changed-every-page-to-not-found)
- [A setting that never reached the app](#a-setting-that-never-reached-the-app)
- [A shared list that was two lists](#a-shared-list-that-was-two-lists)
- [A shop that looked finished with a full catalogue and empty with seven products](#a-shop-that-looked-finished-with-a-full-catalogue-and-empty-with-seven-products)
- [A rule for each field, and still a draft that carried more](#a-rule-for-each-field-and-still-a-draft-that-carried-more)

**[Releasing](#releasing)**

- [The same packages, stored again with every release](#the-same-packages-stored-again-with-every-release)
- [The check that found the right number on the old page](#the-check-that-found-the-right-number-on-the-old-page)
- [A neighbour with the same short name](#a-neighbour-with-the-same-short-name)
- [Good copies that a new server could not have used](#good-copies-that-a-new-server-could-not-have-used)
- [A restore that worked, and would have stopped the next release](#a-restore-that-worked-and-would-have-stopped-the-next-release)
- [A removed field that would have closed the way back](#a-removed-field-that-would-have-closed-the-way-back)
- [A tool for removing that forgot the way back](#a-tool-for-removing-that-forgot-the-way-back)
- [The CDN kept a "not found" for a shop that had just opened](#the-cdn-kept-a-not-found-for-a-shop-that-had-just-opened)
- [After Docker crashed, the containers stayed down](#after-docker-crashed-the-containers-stayed-down)
- [The newest commit is not always the last to finish](#the-newest-commit-is-not-always-the-last-to-finish)
- [A lock that would have waited for ever](#a-lock-that-would-have-waited-for-ever)
- [Many merges in a row kept a finished change off staging](#many-merges-in-a-row-kept-a-finished-change-off-staging)
- [A plan feature we didn't have](#a-plan-feature-we-didnt-have)
- [A shop that was published and still not open](#a-shop-that-was-published-and-still-not-open)
- [The way back asked for a yes that nobody could give at night](#the-way-back-asked-for-a-yes-that-nobody-could-give-at-night)

**[Public repository and secrets](#public-repository-and-secrets)**

- [A save that failed wrote a person into the log](#a-save-that-failed-wrote-a-person-into-the-log)
- [A limit on how many, and none on how much](#a-limit-on-how-many-and-none-on-how-much)
- [A limit in our code came after the reading](#a-limit-in-our-code-came-after-the-reading)
- [A database file was committed, and the safety check never looked at it](#a-database-file-was-committed-and-the-safety-check-never-looked-at-it)
- [A secret scanner stopped sentences and placeholders](#a-secret-scanner-stopped-sentences-and-placeholders)

**[Working in parallel, people and AI agents](#working-in-parallel-people-and-ai-agents)**

- [We knew what was built, and not what was forgotten](#we-knew-what-was-built-and-not-what-was-forgotten)
- [Two changes that fitted together and opened a door](#two-changes-that-fitted-together-and-opened-a-door)
- ["200" from a place that kept nothing](#200-from-a-place-that-kept-nothing)
- [Fair turns that made one store wait for itself](#fair-turns-that-made-one-store-wait-for-itself)
- [A checking script that started itself without end](#a-checking-script-that-started-itself-without-end)
- ["After the opening" had come to mean a year](#after-the-opening-had-come-to-mean-a-year)
- [An answer that looked only at what was new](#an-answer-that-looked-only-at-what-was-new)
- [Building was put off because switching on had to wait](#building-was-put-off-because-switching-on-had-to-wait)
- [A framework with modules doesn't keep modules apart](#a-framework-with-modules-doesnt-keep-modules-apart)
- [Nine teams wrote lessons, and hardly anybody read them](#nine-teams-wrote-lessons-and-hardly-anybody-read-them)
- [An answer to one team that the others needed too](#an-answer-to-one-team-that-the-others-needed-too)
- [A guess that was written as the plan](#a-guess-that-was-written-as-the-plan)
- [Files that everybody edits collide](#files-that-everybody-edits-collide)
- [A tool that edits files you didn't touch](#a-tool-that-edits-files-you-didnt-touch)
- [A yes that was read too widely](#a-yes-that-was-read-too-widely)
- [Instructions nobody had run](#instructions-nobody-had-run)
- [Eight teams that agreed too easily](#eight-teams-that-agreed-too-easily)
- [Seven pieces built side by side, joined by one person](#seven-pieces-built-side-by-side-joined-by-one-person)
- [Two finished parts that were each right, and together were not](#two-finished-parts-that-were-each-right-and-together-were-not)

## Money and orders

### A list that brought a suspended company back

1. **Context.** The dashboard tells the back end about a company as soon as it is changed. Once a minute it also sends the whole list, if anything in it changed.
2. **Challenge.** On 30 December 2026 one check failed: a company that had just been suspended counted as active in the back end. The change in that pull request had nothing to do with it.
3. **Root cause.** The list was read just before the suspension was saved, and arrived just after the message about it. The older news won, until the next list a minute later.
4. **Action.** A change waits for a list that is on its way, and no list goes out until three seconds after a change (`beforeLists` in `dashboard/src/listed.ts`).
5. **Outcome.** With twenty lists a second instead of one a minute, the test failed in both tries before the repair, and passed in three of three after it. The dashboard itself refused the company all the time. No outside company uses it yet.
6. **What we learned.** Two ways to tell the same thing need an order, or the slower one speaks last.
7. **Do.** When a check fails "by chance", make the rare moment common and see it fail again before you repair it.

### A held key that said yes

1. **Context.** The dashboard asks before it erases, pays back or publishes something, with the browser's own question box.
2. **Challenge.** On 30 December 2026 we tried Matlao's lesson about holding Enter. With a real key held for 0.7 seconds, the box opened and answered itself with yes. In 1.5 seconds it did so eleven times.
3. **Root cause.** A key that stays down presses again and again, about thirty times a second. The first press opens the box, the next one lands on its OK. In the shop the same key sent "Add to basket" 47 times in two seconds.
4. **Action.** `sure` in `dashboard/src/components/sure.ts` asks once, and only when the key is up again. In the shop, `helper.tsx` counts a held Enter as one press; the plus and minus buttons still repeat.
5. **Outcome.** With the same real key the box stays open and waits. `dashboard/tests/sure.test.ts` also refuses a page that calls `confirm` itself. Nobody is known to have been harmed. A screen reader wasn't tried.
6. **What we learned.** A question protects only somebody who gets the chance to read it.
7. **Do.** Test each button that costs something by holding Enter for two seconds, and count what was sent.

### The one who answers hung up first

1. **Context.** The router in front of our servers, Traefik, keeps a quiet connection for 90 seconds, to use it again.
2. **Challenge.** AccessLobby saw forms lost between Traefik and a Node server: 40 of 4,050 that were sent on purpose at the wrong moment.
3. **Root cause.** Next.js hangs up after about 6 seconds. We measured it on the shop and the dashboard. A form sent at that moment gets an error 502, and the router doesn't send a form twice.
4. **Action.** Both images set `KEEP_ALIVE_TIMEOUT=95000`, and load `src/stopping.mjs`. The number alone had a price that Matlao found the same evening: a server that is busy when it is told to stop then needs 97 seconds, and Docker cuts it off after 10 or 15.
5. **Outcome.** They hold a quiet connection for 96 seconds. Told to stop while an answer was under way, both gave the answer and ended 1.4 seconds after the signal. The number alone was merged for an hour, because we had only tried to stop a server with nothing to do. We never saw a lost form in our own shop, and didn't repeat AccessLobby's trial with Traefik.
6. **What we learned.** The normal setting of each part was fine, and the two together were not.
7. **Do.** Where one server stands before another, the one that answers must be the last to hang up. Ask for both numbers. Try every stop while a request is running.

### "1,250" that became 1.25

1. **Context.** In a dispute the customer writes how much they want back, and staff write how much they give.
2. **Challenge.** On 29 December 2026 we tried how other teams' lesson on "12,50" stands with us. Both pages read "1,250" as 1.25. The question before sending repeated "1,250", so nobody would have noticed.
3. **Root cause.** Both turned the comma into a point. On 25 December we had tried the only page where money was typed, found it right, and written so. More such pages came in the four days after.
4. **Action.** `src/lib/typed-money.ts` reads "12,50" and "1,250" as people mean them, and refuses what could be two amounts. The question before sending now shows the amount as it was read.
5. **Outcome.** Both dispute pages use it. The other money boxes were read again: they refuse, or read it right. Disputes are switched off, so nobody was affected.
6. **What we learned.** "Already right" is true of the day it was looked at.
7. **Do.** Whoever adds a box for money uses the one function. When a lesson is about a kind of box, look for that kind again when new pages come.

### A rule kept at the front door, and forgotten at the side door

1. **Context.** An outside business's goods never go to ERPNext. Offers kept that rule from the first day. In Medusa they have our id in place of a product code.
2. **Challenge.** On 28 December 2026 a look at who else reads that code found two places. Staff read our id on order pages, and "Tell me when it is back" would have sent such goods to ERPNext, to be bought there. No server had both switched on yet.
3. **Root cause.** Both were built when every product came from ERPNext, so neither asked whose the goods are.
4. **Action.** A wish now keeps whether an outside business sells it, said by the shop's server from Medusa's product. Staff see the seller's own code. The file for whoever buys leaves these goods out as well.
5. **Outcome.** `dashboard/tests/want-lines.test.ts` finds nothing of them at a pretend ERPNext, with and without the back end. A real local Medusa 2.24 gave the seller's code on an order.
6. **What we learned.** Taking out only the code would have sent the goods in words. What must not leave is the whole wish.
7. **Do.** When a new kind of thing enters an old field, look up every reader of that field, and ask of each what it does with the new kind.

### The number people read could have bought other goods

1. **Context.** On 26 December 2026 the dashboard learned to send what customers ask for to ERPNext, which puts it on a Material Request.
2. **Problem.** The line kept the number a page shows. Where two ERPNext items share one, the shop leaves out the ending `-WEB`, so that number means the other item.
3. **Cause.** One field, "code", served people and machines. For a person who searches, meaning both is right. For a purchase it is wrong.
4. **Solution.** The request also keeps Medusa's own code (`sku`), and only that goes to ERPNext, as it does with an order. Found by reading the Bridge's code before the first line was sent.
5. **Outcome.** `dashboard/tests/want-lines.test.ts` sends a product whose two numbers differ. Off in every shop when it was found, so nothing was bought wrongly.
6. **Do.** Before a number goes to another system, look at how that system finds the thing by it. Keep a number for people apart from one for machines, also while they look the same.
7. **Evidence.** `shownCode` in `src/lib/catalogue.ts`, [asking for what a shop doesn't have](docs/architecture/ASKED-FOR.md#sent-to-erpnext-by-itself).

### "Try again" after a lost answer

1. **Context.** On 25 December 2026 we put a small program between the shop and Medusa's real code. It let requests through and threw single answers away.
2. **Challenge.** A product went into the basket, the page said "try again", and the customer had it twice. After paying, a second browser said that no order had been made, when there was one.
3. **Root cause.** Every test of an outage had stopped the request, never the answer. And one sentence, right on one page, was used on another page that can't know.
4. **Action.** After a lost answer the shop looks in the basket before it asks to press again (`basket/add/route.ts`). The page for an unknown browser has words of its own (`checkingLong`).
5. **Outcome.** Twelve tests on Medusa's real code (`tests/real/trouble.test.ts`). Payment and orders had no such fault: they were built to be repeated.
6. **What we learned.** "It did not answer" and "it did not happen" are two things, and only the first is known.
7. **Do.** For each button, throw away the answer once and press again. Look before you say "try again", and never say that something did not happen when nobody looked.

### A discount shown one percent too small

1. **Context.** A sale shows how much is off, rounded down, so that it never promises more than it gives.
2. **Challenge.** GH₵48 in place of GH₵60 showed "−19%". Nobody noticed until a sample shop had many sales at exactly 20%.
3. **Root cause.** A computer keeps 48 ÷ 60 as a number a hair away from 0.8. Rounding down turned that hair into a whole percent.
4. **Action.** Multiply first, divide last, and allow for the hair before rounding down (`sale()` in `src/lib/medusa.ts`).
5. **Outcome.** 20% shows as 20%, and 29.99% still shows as 29% (`tests/unit/extras.test.ts`).
6. **What we learned.** The old test used prices that happened to divide well.
7. **Do.** Test any rounding of money with the round discounts shops really give: 10, 20, 25, 30%, from prices that don't divide evenly.

### A customer can pay for a basket that has changed

1. **Context.** A customer leaves for the payment page and can still change the basket in another tab.
2. **Challenge.** Paying on the page that was still open brought in money with no order.
3. **Root cause.** Medusa deletes a payment session when the basket's total changes. The payment page doesn't know that.
4. **Action.** Once a basket has gone to a payment page, the shop never changes it. The customer carries on with a copy (`src/lib/settle.ts`). The return from payment proves nothing either: the shop asks Medusa. ([PR 18](https://github.com/WB-DevWorld/Complicated-Storefront/pull/18))
5. **Outcome.** The first basket still becomes an order when it is paid, even if the customer never returns. Tested on Medusa's real code with a pretend Paystack. Not tested with the real Paystack.
6. **What we learned.** The dangerous moment is not the payment but the time between leaving and returning. A copy can fail too: Medusa refused the whole copy when one product had sold out, so now the copy leaves that product out and the customer is told ([PR 28](https://github.com/WB-DevWorld/Complicated-Storefront/pull/28)).
7. **Do.** Freeze what was sent to be paid. Make "finish this order" safe to repeat. Test two tabs, a closed browser and a sold-out product before you test the happy path.

### An old basket keeps its old price

1. **Context.** Approved businesses can have their own prices.
2. **Challenge.** A customer whose approval had ended still paid the trade price from an old basket.
3. **Root cause.** Medusa keeps the price a line had when it was added.
4. **Action.** When payment starts, the shop has Medusa look up every price again. If the total moved, the customer sees it and must confirm. The Medusa team was asked to close it for every shop. ([PR 60](https://github.com/WB-DevWorld/Complicated-Storefront/pull/60), request T7 in [the requests](docs/plan/REQUESTS-TO-TEAMS.md))
5. **Outcome.** Tested on Medusa's real code. It also protects the public prices.
6. **What we learned.** A right that ends must be tested at its end, not only at its start.
7. **Do.** Look prices up again at the last moment before money moves, and show the customer any change.

### A basket that shuffled its lines

1. **Context.** On 29 December 2026 the seven designs were walked on staging with two products in the basket.
2. **Problem.** In three of six visits the second product stood first. Within one visit the order stayed, so nobody had noticed.
3. **Cause.** Medusa sends a basket's lines without an order. The stand-in for Medusa in our tests always sent them as they were added, so every test passed.
4. **Solution.** `src/lib/medusa.ts` sorts them by `created_at` where it reads a basket, so every page, the side panel and the checkout agree. Lines added at once, such as a basket that was copied, share a moment; they go by their id and at least never change places.
5. **Outcome.** Three baskets of four products on the staging Medusa came back in three different orders, and in the right one after sorting. The stand-in now sends lines backwards, always.
6. **Do.** When a list comes from another system without a stated order, sort it where it is read. A stand-in should send what the real one may send, not what is easiest.

### Packs and single pieces can sell the same stock twice

1. **Context.** A box of 50 and its single piece share one stock count.
2. **Challenge.** With 120 pieces in stock, one basket could buy 130.
3. **Root cause.** Medusa checks each line of a basket alone. Nothing adds the lines up.
4. **Action.** Reproduced on Medusa's real code and reported with the numbers (requests M8 and B8). The switch that sends packs stays off. ([PR 42](https://github.com/WB-DevWorld/Complicated-Storefront/pull/42))
5. **Outcome.** Open. The shop shows packs correctly, and none are sent to it yet.
6. **What we learned.** Two correct checks can add up to a wrong answer.
7. **Do.** Whenever two things for sale share a stock count, test a basket that holds both.

### A signed link can still tell too much

1. **Context.** A guest gets a private link to follow an order.
2. **Challenge.** A signed link with the order's id in it can't be changed, but it can be read.
3. **Root cause.** Medusa's store API treats an order's long id as the proof of who may see it, address and phone number included.
4. **Action.** The link is encrypted, and the page asks Medusa for no personal data (`src/lib/order-link.ts`). The order's id also left the order email's headers.
5. **Outcome.** Tests check that neither the link nor the page holds the id, also on Medusa's real code.
6. **What we learned.** Signing stops people changing something. It doesn't stop them reading it.
7. **Do.** Before you put another system's id in an address, an email or a log, find out what that system gives to somebody who holds it.

## Tests that tell the truth

### A page that was there, and counted as late

1. **Context.** The owner wants a product page's main content within 2.5 seconds on a slow phone. On staging, products without a photo took longer than those with one.
2. **Challenge.** A page with no photo to fetch should be the quicker one.
3. **Root cause.** Its drawn parcel was a CSS mask. A picture of the screen showed it after 0.9 seconds, but Chrome counted it only when it was drawn anew after all scripts, at 2.1. With a photo the cause was another: `sizes` said "the whole screen", so phones fetched a copy larger than the space for it, or the largest of all.
4. **Action.** The parcel became a background picture. `sizes` says the picture's real width, and there is one more size between 640 and 960.
5. **Outcome.** On a test computer: without a photo 2.1 seconds became 0.8, with one 1.4 became 1.0. Part of the first gain is in the counting: people saw the parcel earlier already.
6. **What we learned.** The speed test only opened a product with a photo, so it couldn't show this.
7. **Do.** Ask the browser which element it counted, and compare it with a picture of the screen at that moment. Measure the page with its parts missing too. Don't use a mask for the largest thing on a page.

### Quick for one buyer, slow for twenty-five

1. **Context.** The ERPNext team measured the live shop with one visitor, and the owner set targets for each step of buying. Our own load tests had a pretend Medusa that answers any number of questions at once.
2. **Challenge.** On 31 December 2026 we measured our shop with Medusa's real code. One buyer was inside nearly every target. With 25 the steps of the checkout took 3 to 5 seconds.
3. **Root cause.** One Medusa process works on one processor core, so changes to baskets wait in one line. Our shop made the line longer: a first product took three questions, and the page then asked a fourth.
4. **Action.** Each step asks as little as it can, and a test counts the questions. The speed test now buys something, with a pretend Medusa that is as slow as the real one and does one thing at a time.
5. **Outcome.** "Add to basket" with 25 buyers fell from 1.9 to 0.5 seconds. The checkout steps did not get quicker with 25 buyers. Three Medusa processes brought them to half a second ([the numbers](docs/quality/LOAD-TESTS.md#buying-with-the-real-medusa)).
6. **What we learned.** One visitor's time says nothing about a queue, and a pretend system without a queue hides it. A first try on a busy computer also gave numbers several times too slow, so old and new have to be measured one after the other.
7. **Do.** Measure buying with 1, 10 and 25 people, and look which program has a core at 100% before repairing anything. Count the questions of each step in a test.

### One lost connection ended the whole program

1. **Context.** The back end keeps connections to Postgres in a pool. The pool had a listener for lost ones.
2. **Challenge.** On 29 December 2026 DonLoft's team wrote that this may not be enough, and named our file.
3. **Root cause.** The library takes the pool's listener off a connection while somebody uses it. Node ends a program when nobody listens to an error. So a connection lost in the middle of a change ended the web server or the worker, with everything else they were doing. Postgres cuts connections when it restarts, and by our own limit of 60 seconds for a change that stands still.
4. **Action.** `backend/src/platform/database.ts` gives every connection a listener of its own when it is made.
5. **Outcome.** We cut connections on a practice database while the program was thinking, while Postgres worked, just before the end, and while a regular round ran. Before, the program was gone after each of the first three. Now it goes on, and nothing half-written is kept (`backend/tests/lost-connection.test.ts`). The dashboard survives the same, because Next.js listens to every error; a test holds that too. Nothing was on a server yet.
6. **What we learned.** Our tests had tried the database being away, and never one that goes away in the middle.
7. **Do.** Cut a connection in the middle of a change once, with `pg_terminate_backend`, and look whether the program is still there.

### A page measured before anybody could see it

1. **Context.** A browser test of the staff dashboard writes down where a link stands from the first moment on, so that nothing moves away under a finger.
2. **Challenge.** On 28 December 2026 it stopped a pull request that hadn't touched the dashboard: the link stood at 8 pixels, then at 43.
3. **Root cause.** On a slow computer the page's text arrives before its styles. The browser paints nothing until the styles are there, but a script can already measure, and 8 pixels is the margin of a page without styles.
4. **Action.** The test measures only when every style sheet has loaded.
5. **Outcome.** With the styles held back by 0.4 seconds, the old test fails every time and the new one passes.
6. **What we learned.** What a script can measure isn't always what a person can see.
7. **Do.** A test that watches a page while it loads waits for the styles first. To find out about a failure that comes and goes, slow down the part that you suspect.

The same day it came back in another dress. A check of colours failed now and then, and a first repair, guessed from the message, didn't help. With the computer kept busy it failed every second time, and a list of what the page looked like at each moment showed why: a dashboard page is light for everybody, and its buttons are pale and asleep, until its script runs. The test now waits until the page is awake. In the same run another test gave up after one second, which is what `expect.poll` does unless told otherwise; `dashboard/vitest.config.ts` now says ten.

### Every part passed, and five steps had no page

1. **Context.** Opening a store, sellers, offers, the checkout, disputes and payouts were built side by side in a day, each with its own tests.
2. **Challenge.** The first walk through all of them found five steps that a person could not do. A seller, for example, could not say where their money goes, and without that nobody can pay for their goods.
3. **Root cause.** Each test prepared what the part before it should have made, straight in the back end or the database. So each part was right, and nobody saw that no page made it.
4. **Action.** One test goes the whole way in a browser ([how](docs/engineering/TESTING.md#everything-switched-on-together)). Where it had to call the back end because a page was missing, it wrote that down and said it at the end.
5. **Outcome.** The amounts agreed to the last pesewa. The five missing pages were built the same day, and the test uses them all.
6. **What we learned.** What a test prepares by hand is a list of things that somebody has to be able to do.
7. **Do.** When several parts are built at once, walk through all of them early, and let the test name every step that it did for a person.

### An answer that was there, and a time limit that ran out all the same

1. **Context.** While one shop is loaded at a time, the shop's server asks a shared cache and gives up after a short while.
2. **Challenge.** Under load it gave up on answers that had already arrived.
3. **Root cause.** The server itself was busy. When it came back to its work, the time limit's turn came before the reading of the answer.
4. **Action.** When the time is up, it first reads what has arrived (`setImmediate` in `src/lib/shared-store.ts`), and gives up only then.
5. **Outcome.** The test with thousands of shops passes, and a cache that is really away is still left quickly.
6. **What we learned.** A time limit measures the one who waits too, not only the other side.
7. **Do.** Let a program read what has arrived before it calls the other side slow.

### Nobody asked again, and the email was gone

1. **Context.** Order emails were to go from the shop to the back end, which tries for hours. Medusa asks the shop only three times within seconds.
2. **Challenge.** An order placed while the back end restarted would have stayed without its email. Every part had passed its tests.
3. **Root cause.** The patient part came after the step that could fail. Nobody was patient about reaching it.
4. **Action.** The shop writes down what it owes before its first try, and asks again by itself until it is done or 12 hours old (`src/order-email/owed.ts`).
5. **Outcome.** A test stops the shop and the back end one after the other. Every email arrives, once. Tried on one computer only.
6. **What we learned.** Trying again helps only from the place where the work is first written down.
7. **Do.** For each thing that must not be lost, ask who still knows of it when the next program is away.

### A form that was pressed before its script ran

1. **Context.** On 28 December 2026 GitHub ran the browser test of the pages for sellers for the third time. It had passed twice there and many times on one computer.
2. **Challenge.** "Make a link" gave no link. Nothing stood in the log.
3. **Root cause.** The page shows before its script has taken over. A form pressed in that moment sends itself as browsers did before scripts: the page loads again with the typed words in its address, and nothing is made. The dashboard's own people pages had been repaired for this, and the helper `useDo` for all the others had not.
4. **Action.** `useAwake` has a file of its own, and `useDo` and the seller's forms keep their buttons off until the script runs. A test holds the scripts back for 1.5 seconds and presses at once.
5. **Outcome.** That test failed before the repair and passes after it.
6. **What we learned.** A test that fails once in three runs had found what a person on a slow line would meet each time.
7. **Do.** Build new buttons on `useDo`, or ask `useAwake`, and repair a fault in every copy of the same pattern.

### Medusa left out the amounts, and called an order delivered that wasn't

1. **Context.** On 28 December 2026 we built [each seller's part of an order](docs/architecture/ORDER-PARTS.md). Twenty tests with a pretend Medusa passed.
2. **Challenge.** On the real Medusa 2.24.3 the first order could not be read at all.
3. **Root cause.** Medusa works out the amounts of lines and deliveries only when the order's own `total` is among the fields asked for. We asked for the lines' `total` alone, and it left them out without an error. Our pretend one always sent them.
4. **Action.** We ask for the order's `total` too, and the pretend Medusa now leaves the amounts out like the real one. The code refused the order instead of counting the missing amounts as nothing.
5. **Outcome.** The whole way passed: one payment for two sellers, parcels, refunds and cancelling. The same trial showed two more surprises. The order's status is "delivered" when one seller's parcel arrived and the other's was never sent. And `total` falls after a refund, while the lines keep their amounts.
6. **What we learned.** A missing amount must stop the work. And the status of a whole order says nothing about one seller's part of it.
7. **Do.** Run each new reading of Medusa once against a real one before it is merged, and teach the pretend one what you saw.

### A refund counted twice, and a customer's total that didn't add up

1. **Context.** On 28 December 2026 a walk through a whole purchase paid back GHS 49.99 of an order.
2. **Challenge.** The customer's page then showed a total of 134.49 under lines that add up to 184.48, and nothing explained it.
3. **Root cause.** Medusa writes a credit for each refund and takes it off the order's `total`, while the lines keep their prices. We knew this for cancelled orders only. The reports and partners' shares compared "paid less paid back" with that smaller total, so an order that was half paid back counted as a whole one.
4. **Action.** The shop, the staff's order page and the back end's `sales` add Medusa's `credit_line_total` again: the total is what was ordered. What was paid back stands in a line of its own, and for the customer also what is left.
5. **Outcome.** An order of GHS 114.60 with half of it paid back counts as half, in a test that failed before.
6. **What we learned.** The earlier lesson about `total` named the surprise, but nobody looked for other places that read it. Our pretend Medusa kept the total after a refund, so every test agreed with us.
7. **Do.** When Medusa's meaning of a field surprises you, search for every place that reads the field, on the same day.

### A delivery that stayed after its goods had left the basket

1. **Context.** On 28 December 2026 the checkout learned to take [goods of several sellers](docs/architecture/BUYING-FROM-SEVERAL-SELLERS.md), each with a delivery of its own.
2. **Challenge.** A basket held one seller's goods and delivery. The goods were taken out and another seller's put in. Medusa 2.24.3 then charged both deliveries.
3. **Root cause.** When goods leave, Medusa clears away deliveries that nothing needs, but only when the basket has more than one. A single one stays. Medusa also accepts a delivery of a seller who has nothing in the basket.
4. **Action.** Before a payment the shop compares the deliveries on the basket with what its goods need. When they differ the customer chooses again, and the shop has Medusa work the basket out afresh, which removes the stray one.
5. **Outcome.** `tests/real/sellers.test.ts` does it on the real Medusa and pays the right amount. The same test showed that Medusa gives a basket's lines in another order each time, so the shop sorts the sellers itself.
6. **What we learned.** The system that takes the order doesn't promise that a basket makes sense.
7. **Do.** Check what is charged against what is in the basket just before the payment, and try removing things, not only adding them.

### A new version of a product that Medusa never counted

1. **Context.** On 28 December 2026 the back end began to put [outside sellers' offers](docs/architecture/OFFERS.md#in-medusa) into Medusa 2.24.3, first on a local copy.
2. **Challenge.** We changed a product by sending its whole list of versions. Every answer was 200, but the version that was new in the list had no stock item, so its pieces could never be counted.
3. **Root cause.** Medusa makes stock items only where versions are added by themselves. The same call also deletes each version that isn't named, answers 500 "unknown error" when one comes without its options, and has refused changed option names since 2.16.
4. **Action.** New versions go through `variants/batch`, new names through `options/batch` as `{ "value": … }`, and all others with the product, each with its options. A version is never deleted: Medusa's code for sending a paid order reads its stock item.
5. **Outcome.** The same tests pass on the real Medusa and on our pretend one, which now has these oddities (`backend/tests/medusa-products.ts`).
6. **What we learned.** "200" says that the request was understood, not that the thing can be sold.
7. **Do.** After writing to Medusa, read back what a customer needs: price, stock item, count and status.

### What a store's key can read in Medusa

1. **Context.** On 28 December 2026 the [back end](docs/architecture/BACK-END.md#how-something-is-made-in-medusa) began to make sales channels, and wanted to keep there who receives a store's money.
2. **Challenge.** Medusa's store API lets a caller name linked records in `fields`. A store's key is public, so anybody could have asked for it.
3. **Root cause.** The documentation doesn't say which linked records are kept back.
4. **Action.** On a real Medusa 2.24.3 we wrote a mark into a channel's metadata. With the store's key we then asked 13 addresses in 13 ways each for it, as a guest and as a signed-in customer, with a product, a basket, a payment and a finished order that belong to that channel.
5. **Outcome.** No answer held the mark. Medusa leaves the field out without an error. Another team of ours found the other side: the metadata of a delivery option is always sent to shoppers.
6. **What we learned.** An empty answer can mean "not there" or "you may not see it". Only a mark that surely is there tells them apart.
7. **Do.** Ask again after each Medusa update, before you keep anything private in a record that shoppers' records link to.

### The measurement had tidied up first

1. **Context.** On 28 December 2026 a second thread measured the [search over all stores](docs/architecture/SEARCH-ALL-STORES.md) again, with its own load test.
2. **Challenge.** The commonest word took 11 seconds there, and a third of a second in our own measurement.
3. **Root cause.** Our script had Postgres count its tables (`analyze`) before it timed anything. A real server does that by itself only a while later, and until then it plans blindly.
4. **Action.** The filling now has the tables counted itself, and the script no longer does. The same look showed that Postgres spent up to 0.13 seconds on compiling statements that ran for a few thousandths, so the search switches that off.
5. **Outcome.** Straight after a first filling with 500,000 offers the commonest word takes 0.33 seconds, and a word that nothing has takes 6 instead of 130 thousandths.
6. **What we learned.** Each step that a measurement takes and the real thing doesn't can hide a fault.
7. **Do.** Time the first use after a filling, with nothing done by hand in between.

### Made-up products that were nearly all the same

1. **Context.** On 28 December 2026 the [search over all stores](docs/architecture/SEARCH-ALL-STORES.md) was measured with 500,000 made-up offers, to decide whether it needs a search engine of its own.
2. **Challenge.** The first times looked good. But the word "drill" was found only 77 times, in half a million offers.
3. **Root cause.** The hand-written random numbers lost digits in a large multiplication and soon began again from the start. The 500,000 offers were 550 different products.
4. **Action.** The numbers now come from a method made for 32-bit computers, and the different products were counted before anything was timed: 285,375.
5. **Outcome.** The true times were a little longer for the commonest word (336 instead of 219 ms) and still good enough. The decision stayed, now for a reason.
6. **What we learned.** A speed says nothing until you know what it was measured on. The odd count of results showed the fault, not the times.
7. **Do.** Count how many different things your made-up data has, and look at one result, before you believe a time.

### A random number that held the forbidden one

1. **Context.** On 28 December 2026 a change to the foot of the pages failed one test of the dashboard, about an email to a shop's mailbox.
2. **Problem.** The email must not say how much a customer asks for, so the test looks for "500" in it. This time "500" was there.
3. **Cause.** The test read the whole email, also the line `Message-ID`, which the mail program fills with random figures and letters. Now and then these hold "500".
4. **Solution.** The test leaves that one line out and still reads all the rest.
5. **Outcome.** Nothing was wrong with the email or with the change. The same day the number 903 stood in a page's random `nonce` and failed a test of the help page; it now looks for the number standing alone.
6. **Do.** When a test looks for something that must not be there, choose words that random numbers can't make, or leave the random part out by name. Read what a test found before you run it again.
7. **Evidence.** `dashboard/tests/support.test.ts`, "a request for a price stands in the same list". `tests/web/help.test.ts`, "keeps two shops apart".

### A name on the order that the customer could write

1. **Context.** On 28 December 2026 every row in the back end got the id of the business it belongs to. An order carries its sales channel and, in its metadata, the short name of the shop.
2. **Challenge.** The first plan took the short name first and the channel second, because the name is more exact where two shops share a channel.
3. **Root cause.** Medusa's store address lets a customer's browser write a basket's metadata, and it goes along to the order. With a changed name an order, and its figures, would have moved to another company.
4. **Action.** The channel decides whose an order is. The name only chooses between shops of the same company. A test places an order in one company's channel with the other's name.
5. **Outcome.** It was changed before anything used it. Another thread that had been told the first rule was told the new one.
6. **What we learned.** A field that we write ourselves isn't ours when others can write it too.
7. **Do.** Before a fact decides whose something is, ask who can write it. If a customer can, it may choose only among what is theirs anyway.

### An order's last change didn't move when it was paid

1. **Context.** On 27 December 2026 the [back end](docs/architecture/BACK-END.md) got a regular look at Medusa, to copy the facts of orders that changed.
2. **Challenge.** The plain way is to ask for orders whose `updated_at` is newer than the last look. It would have missed payments, and nothing would have failed.
3. **Root cause.** Seen on Medusa 2.24.3: taking a payment in full moves only the payment's time, not the order's. A payment taken in part, or a refund owed after an order was changed, moved neither with Medusa's plain payment provider.
4. **Action.** Each kind of change was made once on CETECH Medusa's real code, on a throwaway database, watching which times moved. The look now asks for changed orders and for changed payments, and reads recent orders again until their money is settled.
5. **Outcome.** After every step the copy equalled the order read alone. A change of the last two kinds more than 90 days after the order can still be missed. Not tried with real Paystack or mobile money refunds.
6. **What we learned.** "Last changed" means what that system's authors meant by it. A pretend Medusa written from the documentation would have passed.
7. **Do.** Before you copy by date, make each kind of change once on the real system and look which dates move.

### No orders and one cost looked like a loss

1. **Context.** On 27 December 2026 the report on sales and profit got its page in the dashboard, switched off.
2. **Challenge.** Orders reach the report from Medusa a little later than they are made, and at first not at all. With one campaign cost written down, the page would have shown a loss that never happened.
3. **Root cause.** The report knew when a cost was missing, but not when orders were.
4. **Action.** The page gives no profit until it is known that all orders of the days are there, and names what is missing.
5. **Outcome.** Held by a test. No real figure has been shown to anybody yet.
6. **What we learned.** An empty table and a day without sales look the same.
7. **Do.** Let every copy of data say up to when it is complete, and let each report ask that first.

### Two programs that could both send the same email

1. **Context.** On 27 December 2026 the back end learned to email staff's answers, which the shop's server sends today.
2. **Challenge.** While one hands over to the other, a customer must get the email exactly once, also during a release.
3. **Root cause.** A setting can't decide it. Each program reads it at another moment, and one may still hold an old list.
4. **Action.** The database decides: one step moves an answer out of "waiting", and it works only once. Whoever makes that step sends. An email that was being sent when the program stopped is shown to staff as unsure, and never sent again by itself.
5. **Outcome.** Tested with several workers, one of them stopped in the middle. Never tried with a real mail service.
6. **What we learned.** The setting only chooses who looks for work. It doesn't protect it.
7. **Do.** When two programs could do the same work, let one conditional step in the database decide.

### The same tests for the old way and the new one

1. **Context.** On 27 December 2026 customers' questions, returns and wishes were written a second time, for the [back end](docs/architecture/BACK-END.md#how-what-customers-ask-is-switched). Staff and customers must notice nothing.
2. **Challenge.** New tests for new code would have shown that it does what we remembered. They would not have shown that it does what the old code does.
3. **Root cause.** The full list of what the old code does stands nowhere but in its own tests.
4. **Action.** Those tests speak to the dashboard as staff and the shop do, so they run unchanged with `TEST_BACKEND=1`, which puts the back end behind it. Only their direct looks into the database needed a helper that asks the right one.
5. **Outcome.** 43 of the first 44 passed on the first run. The last had relied on which of three customers asking at the same moment comes first, which nothing promises. New tests were needed only for what is new: the back end away, and a dashboard that must not switch. GitHub runs both ways.
6. **What we learned.** Tests that go through the front door outlive the code behind it.
7. **Do.** Test through the address a person or system really uses. Before you replace something, run its old tests against the new one.

### Every part was tested, and the walk through all of them still found a wrong company

1. **Context.** On 26 December 2026 we walked one product through ERPNext, the PIM, the Bridge, Medusa and this shop on one machine. Each system had hundreds of green tests of its own.
2. **Challenge.** Reading the code for the walk showed that the Bridge takes in an order in two ways: by Medusa's message at once, and by an hourly reading. With several sellers, only the second one asked who the seller is.
3. **Root cause.** The rule for sellers was added to one of the two ways. Its tests used that way only, and the tests of the other way had one seller.
4. **Action.** We tried both ways with the Bridge's own test set-up, saw the wrong company, and told its team with the repair ([their issue 143](https://github.com/WB-DevWorld/cetech_commerce_bridge/issues/143)).
5. **Outcome.** It only happens when one company sells goods that another one holds; a basket of two companies with their own goods was right. Whether their team has repaired it is in the issue.
6. **What we learned.** Tests of the parts don't show what lies between them. The walk also showed smaller things nobody had written down, such as four broken pieces that can't be recorded when the order was in cartons.
7. **Do.** When one thing can arrive in two ways, run the same test through both.

### A test that fails now and then had found a real fault

1. **Context.** A keyboard test opens the search panel of the bloom design.
2. **Challenge.** It passed here every time, also on a busy machine, and failed on GitHub ([PR 82](https://github.com/WB-DevWorld/Complicated-Storefront/pull/82)).
3. **Root cause.** The panel opens without scripts. When the scripts arrived later, their first run closed it again. On a slow phone a customer would have seen the same.
4. **Action.** The panel now closes only after a step to another page (`src/themes/bloom/live.tsx`). A test holds the scripts back on purpose. ([PR 105](https://github.com/WB-DevWorld/Complicated-Storefront/pull/105))
5. **Outcome.** A test like it failed before the repair and passed after it.
6. **What we learned.** Running it again would have hidden a customer's problem.
7. **Do.** When something works without scripts, test the moment when the scripts arrive.

### A saved key in the test environment took away another key

1. **Context.** The sign-in test ran in a cloud container against the real staging Medusa. Medusa's shop key was saved in the container's network settings, which put it on every request to that address, so the test never saw it.
2. **Challenge.** Medusa accepted the shop's signed note, then answered 401 to every request with the customer's token. The shop told the customer that another account had their email address, which was not true.
3. **Root cause.** The network took the `Authorization` header off requests to that address, and the token travels in it. That the saved key causes this is **INFERRED**: an address with no saved key got the header. The wrong message came from `src/auth/customer.ts`, which read every refusal as a taken email ([PR 99](https://github.com/WB-DevWorld/Complicated-Storefront/pull/99) corrected it).
4. **Action.** We compared an oversized `Authorization` header with an oversized ordinary one, on both addresses. Where the ordinary one was refused as too large and the other was not, the other had never arrived. The order test moves to the hosted staging shop, whose server talks to Medusa directly.
5. **Outcome.** The real sign-in passed on 24 December 2026: 15 of 15 checks with a stand-in for Medusa, then 11 of 11 in the hosted staging shop. The order test passed there too, at 19:31, with manual Mobile Money: the order showed in the account and cancelled itself.
6. **What we learned.** The road between two systems can change a request. We first suspected Medusa, and it was right all along.
7. **Do.** When a good token gets a 401, first prove that it arrives. Let an error message name a cause only when the answer names it.

### The pretend Medusa was kinder than the real one

1. **Context.** Most tests run against a small stand-in for Medusa, because it is fast.
2. **Challenge.** Everything passed, and three things were wrong with the real one: categories came back empty, "not paid" was answered in another way, and sizes came in no fixed order.
3. **Root cause.** The stand-in was written from what we expected, not from what Medusa does.
4. **Action.** The job `real-medusa` runs whole orders on CETECH Medusa's real code at a fixed commit, and the stand-in was corrected to match. ([PR 15](https://github.com/WB-DevWorld/Complicated-Storefront/pull/15), [PR 18](https://github.com/WB-DevWorld/Complicated-Storefront/pull/18))
5. **Outcome.** The real one now runs on every change. On 26 December 2026 it found another: the page after an order had to name the business it was for, and the real Medusa leaves an order's own notes out when one order is read. The stand-in gave them. The same day the walk of the whole cycle found a third: beside `fulfillment_status` it drops the notes of a parcel unless all of `*fulfillments` is asked for.
6. **What we learned.** A stand-in tests your belief about a system, not the system.
7. **Do.** Keep the fast stand-in, and run the few flows that matter most on the real code from the first week. Correct the stand-in each time they differ.

### A check that looks too early passes

1. **Context.** The accessibility check opens each page in a browser and lists faults.
2. **Challenge.** It reported dozens of false faults when it ran before the styles had loaded. Later it did the opposite: on some runs it never looked at the tabs of one design.
3. **Root cause.** React can hold back a late part of a page, and the check passes over what is hidden.
4. **Action.** It now waits until the styles are there and nothing is held back. ([PR 41](https://github.com/WB-DevWorld/Complicated-Storefront/pull/41), [PR 63](https://github.com/WB-DevWorld/Complicated-Storefront/pull/63))
5. **Outcome.** The tabs were seen at all 6 checks, where 2 of 6 had missed them before.
6. **What we learned.** "No faults found" can mean "nothing looked at".
7. **Do.** Break the thing on purpose once and see the check fail. Wait for a state of the page, never for a number of seconds.

### One odd reading failed a good change

1. **Context.** The speed check visits each page three times on a shared machine.
2. **Challenge.** Good changes failed now and then.
3. **Root cause.** All marks came from one visit, chosen by its main-picture time. One slow moment in that visit failed another mark.
4. **Action.** Each mark is judged by the middle of its own three readings. The limits stayed as they were, and every reading is in the log. ([PR 33](https://github.com/WB-DevWorld/Complicated-Storefront/pull/33))
5. **Outcome.** A single odd reading no longer decides, and a real slowdown still shows.
6. **What we learned.** An unreliable check teaches people to ignore it.
7. **Do.** Repair the measuring before you touch the limit.

### A test that ended before its last report

1. **Context.** The shop answers a page-view report first, and passes it on to the statistics afterwards.
2. **Challenge.** On GitHub a test failed because it saw a report that it had not sent. The change being checked had nothing to do with it.
3. **Root cause.** The test before it ended without waiting for its last report. On a slow machine that report arrived after the pretend statistics were switched on again.
4. **Action.** That test now waits until both of its reports have been tried (`tests/visitors/visitors.test.ts`).
5. **Outcome.** The suite passes, also with the processors kept busy.
6. **What we learned.** Work that goes on after an answer belongs to the test that started it.
7. **Do.** Where the app uses `after()`, wait for its effect before the test ends.

### A preview of the shop made 67 tests fail

1. **Context.** The browser tests ran while a preview of the same shop was open on the same machine.
2. **Challenge.** 67 tests failed at once, and none of them for a reason in the code.
3. **Root cause.** The tests and the preview use fixed ports. The second one can't open them.
4. **Action.** The preview was stopped. To run suites side by side, each now gets a network of its own on Linux: `unshare -rn`, then switch the loopback address on.
5. **Outcome.** The same version passed all 99. On 27 December it happened again in another way: a test run was stopped by hand, two servers it had started lived on, and 7 tests failed until they were ended too.
6. **What we learned.** Many failures at once are more often the surroundings than the change.
7. **Do.** Look for `EADDRINUSE` in the first failure before reading the other ones. After you stop a run by hand, look for servers it left behind.

### A pattern that lost its backslash on the way to the database

1. **Context.** The dashboard counts how many people want the same missing product. Somebody who typed one phone number in two ways must count once, so the database takes out everything that isn't a digit.
2. **Challenge.** The first version would have taken out every capital letter D and left the spaces and dashes. Nothing would have failed: the count would have been too high.
3. **Root cause.** The query stands in a JavaScript text between backticks. There `\D` becomes `D` before the database sees it. The type check and the build say nothing.
4. **Action.** Written with two backslashes. A test writes down one number in two ways and expects one person (`dashboard/tests/wants.test.ts`).
5. **Outcome.** Found by reading the code again, before it was ever run.
6. **What we learned.** A pattern that is wrong inside a query gives a wrong number and no error.
7. **Do.** Look for a single backslash in every query written between backticks, and test each pattern with a value that it must change.

## Building the app

### It said "booked" once more on the way to "called off"

1. **Context.** A seller can call off a delivery that no carrier has fetched yet. The page looks again by itself while something is being written down. All of it is switched off still.
2. **Challenge.** On 31 December 2026 a test that had always passed waited in vain for the page to change. The change under test had nothing to do with it.
3. **Root cause.** The back end told the carrier's side, set the trip to "booked" again, and left "called off" to its next round. A page that looked in between saw nothing pending, stopped looking, and kept a delivery that was gone.
4. **Action.** The back end asks for the carrier's word right after telling it, and writes it down in the same step (`callOff` in `backend/src/delivery/trips.service.ts`).
5. **Outcome.** `backend/tests/delivery.test.ts` looks before any round. It failed before and passes now.
6. **What we learned.** The tests ran a round before each look, or a round every second, so the gap was nearly always hidden. On a server the rounds are further apart.
7. **Do.** Never pass through a settled state on the way to another one. Test what somebody sees **between** two rounds.

### Everything worked, for whoever already knew why

1. **Context.** On 31 December 2026 another team shared what they learned from watching people who had never seen their shop use it without help. We held each finding against our own shop and dashboard.
2. **Challenge.** All our tests passed. Yet a "+" at the last piece did nothing and gave no reason. A list let its oldest product go without a word. The page of an unfinished payment had no way back to the basket. The offer to install covered the end of a page, and asked while a form was being filled in. In the dashboard, several buttons were grey and didn't say what was missing.
3. **Root cause.** Our tests know the answer. They press the right button and look for the right result. Nobody had asked what a person sees who presses at the wrong moment, changes their mind, or doesn't know the rule.
4. **Action.** Each of these says why now, and what to do next, in all seven designs. The page of saved products leads to the comparison, and an order says when it was placed, date and time.
5. **Outcome.** `tests/access/says-why.test.ts` holds it. Its first five tests all failed on the shop as it was. Looking at the repair in each design found one more: "Not now" was dark blue on a dark band in a design that colours such buttons itself.
6. **What we learned.** "It refuses correctly" is only half of a rule. The other half is that the person knows why, and has somewhere to go.
7. **Do.** For each control ask four questions. Does pressing it always do something somebody can see? Does a refusal say why, and what next? Has every waiting step a way out? Is a promise, such as a delivery price, the same on every page? Then **watch somebody who has never seen the shop, without helping.** We have not done that yet.

### A share link that ended at Cloudflare

1. **Context.** Product pages and articles have a link that sends the page to a friend by email. On 29 December 2026 we walked the makeup shop on staging.
2. **Challenge.** The link led to a page of Cloudflare's, and no email opened. Bloom, Folio and Studio had it, and the articles of every design.
3. **Root cause.** Cloudflare hides email addresses from collectors. It rewrites every `mailto:` link, also one without an address, and needs a script to put it back that our security rules refuse. Since 24 December we had a part for printing addresses (`Email`), but nobody thought of links that hold none. The page for a closed shop is made without our parts, so it hid the shop's own address.
4. **Action.** `AsWritten` in `src/components/email.tsx` tells Cloudflare to leave a link alone. A unit test finds a page that writes such a link without it.
5. **Outcome.** Seen behind Cloudflare on staging the same day (release 380f5b52): the links are whole on product pages and articles. The page for a closed shop was not looked at there.
6. **What we learned.** What stands in front of the shop changes the pages too, and no test on our own computers can see it. The only sign was one line in the browser's console on staging.
7. **Do.** After a release, search the pages as customers get them for `/cdn-cgi/l/email-protection`. There should be none.

### Our code ran everywhere, and the domain still wasn't ours

1. **Context.** Shops on web domains of their own were to share one sign-in, the door. The sign-in is handed to a shop as a pass that only the right browser can use.
2. **Challenge.** We asked AccessLobby to agree, because "all these shops run our code on our server". They read the code and found a way around it.
3. **Root cause.** Whoever holds a domain decides where its name points. They can put a server of their own in front of ours, which sees and passes on everything: the pass, the browser's half and the session. Our tests changed the pass, the browser and the shop, never what stands between.
4. **Action.** We made the door ask each person on its own address first, in a trial on 28 December 2026. The same day AccessLobby's owner decided to keep reviewing each shop, so we took the door out again ([why](docs/decisions/sign-in-door.md)).
5. **Outcome.** No shop ever used it. We had built and merged it, switched off, before the other team had agreed, and then took it out.
6. **What we learned.** On somebody else's domain, treat the shop's page as somebody else's page, whatever code made it.
7. **Do.** Ask "who can change where this name points?" for every address that gets a secret. When a design needs another team to change its rule, ask before building more than a trial.

### A limit that was tested, and was not the one we need

1. **Context.** The dashboard sends the records of all shops to each server of the shop. A test holds that 400 shops are taken in within 1.5 seconds.
2. **Challenge.** The platform is meant for many more brands than that. On 27 December 2026 we asked for the first time what happens there.
3. **Root cause.** The number in the test was one that the code could pass. Nobody had compared it with the plan, and the test's green mark looked like an answer.
4. **Action.** `tests/scale/shops.test.ts` measures up to 5,000 shops, and the result stands in [published settings](docs/architecture/PUBLISHED-SETTINGS.md#how-many-shops-this-can-carry). The design itself is not changed yet.
5. **Outcome.** 1,000 shops stop a server for about 1.5 seconds after each change, and 5,000 for about 7.
6. **What we learned.** Work that grows with the number of all shops, done each time one shop changes, is quick for years and then stops everybody.
7. **Do.** Write the number from the business plan into a test of size, also when the code fails it, and say what will be built before that number is reached.

### A copy that may be kept for ever can't be taken back

1. **Context.** Our smaller copies of product pictures were marked as good for a year, because their address changes with the picture's.
2. **Challenge.** A picture that must go, for a legal reason, would have stayed in browsers, in the CDN and on phones for up to a year.
3. **Root cause.** We had asked "can this answer become wrong?" and not "can we be told to stop showing it?".
4. **Action.** Copies are kept for a day and then asked for again. A tag made from the original's own version makes that question cheap, and while the original's site is away a copy stays (`src/media/resize.ts`).
5. **Outcome.** Tests take a picture away and see it go from the server and from a phone. Pages load as fast as before in the speed test. Not yet seen behind the real CDN.
6. **What we learned.** An address that never changes its content is safe to keep for ever only for things nobody can ask back, such as scripts.
7. **Do.** Before you write `immutable` on something that belongs to others, say how it is taken back, and by whom.

### A test that failed once had found a page that moves under the finger

1. **Context.** On 26 December 2026 a dashboard test failed once on main. The same code had passed in its pull request.
2. **Challenge.** A filter was pressed and nothing happened. It looked like a slow machine.
3. **Root cause.** While a page loads, Payload 3.97.0 hides its menu, draws it open and closes it, and on a computer our own code opens it again. Each time the page jumps aside. A press in that moment lands on the menu, and is lost.
4. **Action.** The styles hold the page where it will end up until the menu has settled. A test presses as early as it can on a slowed-down browser, at three widths, and counts how often the page moves.
5. **Outcome.** The new test fails with the old styles and passes with the new ones. Every page of the dashboard had this.
6. **What we learned.** Repeating the same test on a slowed-down browser failed 11 times out of 11, where a fast one failed now and then.
7. **Do.** Slow the browser down before calling a failure a race in the test, and log what the press really landed on.
8. **It came back once, on 29 December, on a phone's width.** On a slow machine Payload's animation can be switched on before it closes the menu, and then the closing itself slides the page aside for about a fifth of a second. The styles now stand exactly as with a closed menu until Payload has closed it once. The test makes Payload's tenth of a second pass at once, so it meets this every time and not only on a slow machine.

### Every screen worked, and staff still didn't know what to press

1. **Context.** On 26 December 2026 the dashboard could answer questions, take returns, collect wishes and show orders, and all its tests passed.
2. **Challenge.** The owner looked at the staff screens of the whole ecosystem as a member of staff would, and couldn't tell where a piece of work stood or what came next.
3. **Root cause.** Each screen was built and tested as a list and a form: everything possible, and no order in it. A count on the first page opened the whole list. A return was a menu of five states. Nobody had walked from one finished task to the next.
4. **Action.** The steps of each kind of work now stand in one file, and the first page, the lists and the work itself read them from there. One button for the step, whose turn it is, and the next task by itself.
5. **Outcome.** Walking it also found two gaps no test had asked about: an agreed return could be closed to staff's eyes before the customer was told, and a wish we can't fill disappeared from the list with the customers still waiting.
6. **What we learned.** "It can be done here" and "people know what to do here" are two different things to test.
7. **Do.** Test a day's work as one person, from the first page to an empty list, and count the clicks. **Not proven yet:** that new staff manage it without help.

### A hidden box that would have been in plain sight

1. **Context.** On 25 December 2026 the help page got a form with a box that people don't see, to stop programs that fill in forms.
2. **Challenge.** The newsletter's form has such a box too, with the class `trap`. The new rule for it looked like a copy, and was removed.
3. **Root cause.** The existing rule was `.join .trap`: it hid the box only inside the newsletter's form. Whoever filled in the visible box would have been told "sent", and nothing would have gone out.
4. **Action.** The rule now covers both forms, in `src/components/styles/newsletter.css`.
5. **Outcome.** Found by reading the rule again: the tests of the form send it without a browser. `tests/access/pages.test.ts` now measures the box in one.
6. **What we learned.** A silent trap that people can see loses real customers' messages, and nobody hears of it.
7. **Do.** Look at every form with a trap in a real browser, and read the whole selector before calling a rule a copy.

### A name for a colour that was also a number

1. **Context.** The theme Atlas kept its pale grey in a style variable called `--row`. A product without a photo shows a drawn parcel on it.
2. **Challenge.** On lists the parcel stood there. In the sliding rows on the product page and the basket the same card was an empty white square.
3. **Root cause.** The shared sliding row uses `--row` too, for how many cards stand side by side. Inside it the colour was the number 5, so the browser dropped the whole background and said nothing.
4. **Action.** Atlas's colour is now `--mist`, and its own copy of the parcel is gone, because the shared cards draw one.
5. **Result.** The parcel shows in every row, looked at on the product page, the basket and the front page.
6. **Do.** Before naming a style variable in a theme, search `src/components/styles` for it. Look at each card in a row that slides as well, not only in a list.
7. **Evidence.** PR 219; `src/components/styles/catalogue.css` (`.grid.rail.slide`), `src/themes/atlas/styles/`.

### Cleaning a text changed its figures

1. **Context.** Product descriptions are HTML from another system. The shop keeps a short list of tags and drops the others with their attributes.
2. **Challenge.** The PIM team published the tags it sends. The list here lacked some, and 10<sup>6</sup> would have been printed as 106. In a table, empty cells were dropped, so a total weight stood under "Width".
3. **Root cause.** Dropping a tag was seen as losing some style. A raised figure and an empty cell carry meaning.
4. **Action.** The shop follows the PIM's list, keeps empty cells and merged ones, and writes 10⁶ where only plain text fits (`src/components/catalogue/description.tsx`, `src/seo/words.ts`).
5. **Outcome.** Covered by unit tests, and looked at in five designs. **NOT TESTED** with the PIM's real texts.
6. **What we learned.** The other team's reader found the first fault. The second was in none of the tests: it was seen in a picture of a page with a full table.
7. **Do.** Before dropping anything from a text, ask if a figure means something else without it. Try a table with gaps in it.

### A front page tried only with a full catalogue

1. **Context.** The Volt design was compared with its example for two rounds, always with test products that had categories.
2. **Challenge.** On 24 December 2026 the Medusa team wrote that [categories arrive after the opening](https://github.com/WB-DevWorld/Complicated-Storefront/issues/121). Without them the opening banner stood empty and the footer was out of line.
3. **Root cause.** The banner took its pictures from the categories, and the footer counted on four columns.
4. **Action.** The banner falls back to the newest products, the footer has a shape for three columns, and lower prices show without categories too. A test opens the page without categories (`tests/access/volt.test.ts`).
5. **Outcome.** The front page is complete in both states, on a computer and a phone, with test products.
6. **What we learned.** A design depends on the data of the day it was drawn with, and the opening day has less of it.
7. **Do.** Look at every page three times: with everything, with only what the other teams have confirmed, and with nothing.

### A panel opened early shut itself

1. **Context.** The search panel of the bloom design opens without scripts, and closes when a chosen page has come.
2. **Challenge.** The accessibility test failed once: it opened the panel and found it shut. The change being tested had nothing to do with it.
3. **Root cause.** The code that closes the panel after a step to another page also ran the first time the scripts started. Whoever opened the search before that saw it shut again, which is easy on a slow phone.
4. **Action.** It now closes only when the page has really changed (`src/themes/bloom/live.tsx`). A test holds the scripts back, opens the panel and lets them come. Two threads met it on the same day and found the same cause. ([PR 101](https://github.com/WB-DevWorld/Complicated-Storefront/pull/101))
5. **Outcome.** The new test failed before the fix and passes after it.
6. **What we learned.** The test that failed "by chance" had found a real fault. Running it again would have hidden it.
7. **Do.** An effect in React also runs at the start. For anything that works before the scripts, test it with the scripts held back.

### A fact left out without a word

1. **Context.** Specifications come from the PIM through the Bridge as lines with a name and a value. The shop leaves out a line of an unexpected shape, so that nothing broken is ever shown.
2. **Challenge.** Every yes-or-no fact was missing from the page, the filters and the search data, and nobody noticed.
3. **Root cause.** The shop kept words and numbers only. The Bridge sends yes or no as `true` or `false`, "for the storefront to word", which stood in its code and in no test of ours.
4. **Action.** Such a value is kept and printed in the page's language. A fact with several values, which arrives as several lines, is printed as one (`specificationLines` in `src/lib/catalogue.ts`).
5. **Outcome.** Covered by unit tests and by the tests of the built app. **NOT TESTED** with the Bridge's real data, because its switch for specifications is still off.
6. **What we learned.** "Leave out what looks wrong" also hides what we forgot to support.
7. **Do.** Read the sender's code for every form it can send, and put one example of each into the test data.

### Loading a design lazily on the server did not split its scripts

1. **Context.** A shop uses one design. We tried to have it download only that design's scripts.
2. **Challenge.** Each design was loaded with `await import()` in server code. The build passed and the pages were right, but every shop still downloaded the scripts of all six.
3. **Root cause.** Lazy loading in Next.js splits client components. An `import()` in server code does not make a file of its own for the client components behind it.
4. **Action.** In a trial copy, we put a design's interactive parts behind `next/dynamic` in a file marked "use client".
5. **Outcome.** The two designs we tried, Volt and Bloom, each got a small file that only their shops download, with the same pages as before. It is a trial, not in the app yet ([themes](docs/architecture/THEMES.md#what-we-tested)).
6. **What we learned.** A green build and a right page say nothing about what is downloaded.
7. **Do.** After any change meant to split code, list the files a page really asks for, for two different shops, and compare.

### A picture that stays in sight slid over the next part of the page

1. **Context.** On the `folio` product page the picture stays in sight while the words beside it go by. We put a new row under the words, still beside the picture.
2. **Challenge.** Further down the page the picture lay over the next heading and hid its own small pictures. Whole-page screenshots looked right.
3. **Root cause.** The product had `display: contents`, so it had no box. A sticky element then stops at the end of the box around it, which was the whole page.
4. **Action.** The product keeps its box over both rows with `subgrid`, and older browsers get the row under the product (`folio.css`).
5. **Outcome.** The picture stops at the foot of the product. Checked while scrolling in Chromium, not on a real phone or in Safari.
6. **What we learned.** `display: contents` takes away the box that sticky elements measure against.
7. **Do.** Check anything sticky with pictures taken halfway down the page.

### A class name of a new page changed a button far away

1. **Context.** The theme `atlas` draws its own pages and uses shared parts, such as the save and compare buttons, inside them.
2. **Challenge.** The compare button broke over two lines, and the footer had large gaps. Neither had been touched.
3. **Root cause.** The theme's home page had a class `beside`, and its product page a class `about`. The shared compare button and the theme's own footer used the same two words. Everything stands under the same `[data-design]`, so the rules met.
4. **Action.** The theme's classes got other names. Styles for one page's part now start from that page's own class, such as `.deal .keep`.
5. **Outcome.** Both faults were gone in the next pictures. **VERIFIED** on 24 December 2026.
6. **What we learned.** `[data-design]` keeps designs apart. It does not keep the parts of one design apart.
7. **Do.** Search `src/` for a class name before you give it to a new part, and look at whole pages after each round of styles.

### "In the spirit of" was not what the picture said

1. **Context.** The owner gave one finished picture of a product page. The first version of `atlas` took over its ideas.
2. **Challenge.** It was a tidy page and still looked like another one: larger letters, taller bars, wider gaps, and five cards where the picture has four.
3. **Root cause.** It was compared by eye, at another width, from memory.
4. **Action.** Both were put side by side at the picture's own width, and each part was measured: heights, gaps, letter sizes, colours, and which facts share a card.
5. **Outcome.** The parts now stand where the picture has them. What still differs has a reason: words dark enough to read, a discount rounded down, and data nobody has sent. **VERIFIED** on 24 December 2026.
6. **What we learned.** A picture is a specification. Its density is part of the design.
7. **Do.** Take the first screenshot at the reference's width, and measure before writing styles.

### A design that was only judged with rich samples

1. **Context.** The theme `atlas` matched the owner's picture closely in a preview where every product had five pictures, eight specifications, a category and quantity prices.
2. **Challenge.** On staging, with the six real products of that day, half of the page was empty: no specifications, no drawings, no related products, no menu button, one card on a line of three.
3. **Root cause.** Each part hid itself without data, as it should. Nobody had looked at the page with all of them hidden at once.
4. **Action.** The page was gone through again with the real products. Parts now fall back to what is true and at hand, and cards share the width whatever is missing ([THEMES.md](docs/architecture/THEMES.md)).
5. **Outcome.** The same six products fill the page in the picture's order, without one invented fact.
6. **What we learned.** Hiding what is missing keeps a page honest. It doesn't keep it whole.
7. **Do.** Judge a design first with the poorest real product, then with the richest.

### New styles on the usual parts did not make another design

1. **Context.** Each shop design started as a stylesheet over the same page parts.
2. **Challenge.** Colours and corners matched the example, and the owner still found it too far away.
3. **Root cause.** We compared pictures. What made the example what it is were its parts: their order, their heights, what slides and what the mouse brings up. A stylesheet can't add those.
4. **Action.** The `folio` design measures the example first (heights, gaps, letter sizes, at three widths), draws its own header, menu, home page and footer, and leaves prices, the basket and search to the shared parts.
5. **Outcome.** The sections of the home page now start within about 4% of the example's places on a computer. **VERIFIED** on 24 December 2026 with real products on a test shop.
6. **What we learned.** The order and size of the sections decide the impression. Letters and colours come after.
7. **Do.** List the sections with their heights before you write a style. Measure again after each round, with real products and not with tidy examples.

### A shop that shares its host name with another website

1. **Context.** The first shop lives at a path of an existing website, to keep that website's standing in search.
2. **Challenge.** Cookies, scripts, the offline worker and `robots.txt` belong to a host name, not to a path.
3. **Root cause.** Browsers and crawlers treat one host name as one site.
4. **Action.** Cookies are renamed for each shop and limited to its path. Scripts load from the app's own address (`ASSET_ORIGIN`). The offline worker sits under the shop's path. Passwords are only ever typed at AccessLobby. ([PR 20](https://github.com/WB-DevWorld/Complicated-Storefront/pull/20), [sign-in](docs/architecture/SIGN-IN.md))
5. **Outcome.** Rehearsed with a pretend website in front. Not seen on the real one yet.
6. **What we learned.** A path is a convenience, not a wall.
7. **Do.** Settle the public address before the first line of sign-in or basket code. If you can choose, a host name of its own is simpler.

### The address the server listens on changed every page to "not found"

1. **Context.** Next.js runs in a container and sends each request on to the right shop inside the app.
2. **Challenge.** Every page answered 404 in the container and worked everywhere else.
3. **Root cause.** With `HOSTNAME=127.0.0.1`, Next.js 16.5.3 sends its own rewrites out as new requests with another host name, and this app finds the shop by host name.
4. **Action.** The image sets `HOSTNAME=0.0.0.0`, with the reason beside it in the `Dockerfile`.
5. **Outcome.** The release rehearsal, with the real image, covers it on each change to the image.
6. **What we learned.** An app that depends on the host name must be tested in the container it ships in.
7. **Do.** Rehearse with the real image and the real router, and write the reason next to an odd setting.

### A setting that never reached the app

1. **Context.** A new setting for how long prices are kept was added to the code.
2. **Challenge.** Typing it on the server would have done nothing.
3. **Root cause.** The server's compose file passes on only the names it lists, and nobody had added this one.
4. **Action.** Added, with its default. ([PR 58](https://github.com/WB-DevWorld/Complicated-Storefront/pull/58))
5. **Outcome.** Found by reading, before anything was online. The names for the dashboard are still not passed to the shop: see [known issues](docs/plan/KNOWN-ISSUES.md).
6. **What we learned.** A setting has a chain: code, example file, compose file, runbook. Each link can be the missing one.
7. **Do.** When you add a variable, search for the name of an older one and change every file it appears in.

### A shared list that was two lists

1. **Context.** On 25 December 2026 a customer could stop using their account in one shop. The server keeps each customer's Medusa key in memory for a minute, so leaving also has to clear that list.
2. **Challenge.** In the built app the account page went on showing the orders after the person had left.
3. **Root cause.** Next.js bundles pages and route handlers apart. A `const` at the top of a file then exists twice in one process: the form cleared one list and the page read the other.
4. **Action.** The list hangs on `globalThis`, by one name.
5. **Outcome.** Leaving counts on the next page. A test against the built app holds it.
6. **What we learned.** "One module, one variable" is true in unit tests and not in the built app.
7. **Do.** Put state that a form changes and a page reads on `globalThis` or outside the process, and test it with the built app.

## Releasing

### The same packages, stored again with every release

1. **Context.** Nine teams share one staging server. We promised them to measure what each of our releases adds to its disk.
2. **Challenge.** It was 63 MB for every release, even for one changed sentence. 55 MB of that was packages that had not changed.
3. **Root cause.** The packages and our own code were one image layer. A copy step of its own was not enough: a build gives every file a new time, the time is part of the layer, and so the layer looked new.
4. **Action.** The `Dockerfile` copies the packages in a step of their own, after setting all their file times to one fixed date.
5. **Outcome.** Builds of three commits on two machines, one of them GitHub's, gave the same layer. What it saves on the server is read after the next releases ([storage](docs/operations/STORAGE.md#what-we-measured)). The dashboard's image followed on 2 January 2027. There a fixed time was not enough: pnpm writes the time of its work into two files of its own, `.modules.yaml` and `.pnpm-workspace-state-v1.json`, and a folder that Docker makes on the way gets a new time too. Compare the layers of two full builds; the instruction alone proves nothing.
6. **What we learned.** "In a layer of its own" and "the same layer as last time" are two different things.
7. **Do.** Build two commits without a cache and compare the layers' digests. Only then count the saving.

### The check that found the right number on the old page

1. **Context.** Since 27 December 2026 a dashboard release first copies the databases while the old dashboard runs, and `/healthz` says for which release they were copied. A last step then waits until the new dashboard answers.
2. **Challenge.** At the first such release on staging, on 29 December, that step said "the dashboard runs 7f3828a" less than a second after the release was sent. The old one was still there.
3. **Root cause.** The step searched the whole answer of `/healthz` for the commit. The new line about the copies names the same commit, and the old dashboard shows it too.
4. **Action.** `deploy/check-dashboard.mjs` reads only the field `release`, as the shop's check always did.
5. **Outcome.** The new dashboard was there, read by hand a few minutes later. `tests/unit/check-copy.test.ts` fails with the old way of looking.
6. **What we learned.** A search in a whole answer is right until somebody adds a line to it. Our rehearsal didn't see it, because it doesn't use this step.
7. **Do.** Compare one named field, never look for a word anywhere in the answer. When a check passes faster than the work can be done, don't believe it.

### A neighbour with the same short name

1. **Context.** The newsletter's program stands on two Docker networks: its own, with its database, and the one that all teams' containers share with the router. It asked for its database by the service's short name, `database`.
2. **Challenge.** On 28 December 2026 that name led another project of ours to a different team's container, on the shared server. The thread that looks after hosting saw the same pattern in the newsletter's file, which no server runs yet.
3. **Root cause.** Docker gives every container its service's name on each network that it joins. On a shared network two containers can have the same one, and either may answer.
4. **Action.** The database has a name of its own, `newsletter-database`, on the private network only, and the program asks for that.
5. **Outcome.** `recovery/practise-files.mjs` now puts a neighbour called `database` on the shared network. With the old name the newsletter never started there ("connection refused" from the neighbour). With the new one it runs, and comes back after a loss.
6. **What we learned.** Our start test had passed since the first day, because it was alone on its network.
7. **Do.** A container that joins a shared network asks for its own parts by names that nobody else would choose. Test it beside a neighbour that has the obvious ones.

### A restore that worked, and would have stopped the next release

1. **Context.** The dashboard changes its own tables when a new release starts. Going back to an earlier copy of its database had been rehearsed, and passed.
2. **Challenge.** On 25 December 2026 we read the Medusa team's lesson about restores and tried ours again, with a table added after the copy. The restore said nothing was wrong. The new table was still there, while the list of finished changes said that it had never been made. A member of staff who had been switched off could work again.
3. **Root cause.** `pg_restore --clean` removes only what the copy contains. The same release, started again later, would make the table a second time and stop: "already exists". Our rehearsal ended at the restore.
4. **Action.** [The steps](docs/runbooks/HOSTING.md#the-operator-dashboard) now restore into an empty database that takes the old one's place, and say what to do again before staff come back.
5. **Outcome.** Tried in containers on a small database: the newer table is gone, and making it again works. A cut-off file changes nothing. The dashboard's rehearsal now does the same with the real image, and starts the newer release again afterwards.
6. **What we learned.** Another team's lesson, tried here, found in minutes what our own passing rehearsal had not.
7. **Do.** After a restore, rehearse the next release too. Ask of each restore which later decisions it undoes.

### A removed field that would have closed the way back

1. **Context.** On 28 December 2026 we took a setting out of the dashboard. The tool that writes our database steps also wrote the lines that drop its two columns.
2. **Challenge.** All checks were green and the change was merged. Only while writing the note for whoever makes the release did we see that the dashboard then on staging still read those columns.
3. **Root cause.** Our tests start the newest dashboard on the newest database. Nobody asked whether the release before still runs on it. Going back by the image alone would have failed, and putting a database copy back needs a person on the server and loses what staff wrote in between.
4. **Action.** Before any server ran the step, we took the two lines out. The columns stay for one release and go in a later step.
5. **Outcome.** Tried with both built dashboards on one database: new, then the older one, then new again. Each read and saved shops. With the columns dropped, the older one answered 500 for shops, their settings and its front page.
6. **What we learned.** A step that removes something is part of going back, not only of going forward.
7. **Do.** Add in one release, remove in a later one. Read each written step for `DROP` before you commit it. ([Running the dashboard](dashboard/README.md#running-it))

### A tool for removing that forgot the way back

1. **Context.** Staging's disk was filling. Several teams each built a clean-up tool on the same day, 24 December 2026, and so did we.
2. **Challenge.** Ours passed all its tests. Another team then found a case that we had never tried: release 4 runs, 5 and 6 failed. Ours kept the newest images, so it would have removed release 3, the last one to go back to.
3. **Root cause.** It counted by age, and for a whole team. What matters is the running release and the healthy ones before it, for each image name.
4. **Action.** We repeated the case, found that they were right, and withdrew the tool before it ran anywhere. The teams agreed on one report that can't remove anything. ([Storage](docs/operations/STORAGE.md))
5. **Outcome.** Nothing was lost. Measuring also showed that the growth comes from how we build, which no clean-up repairs.
6. **What we learned.** Our own tests ask our own questions. Our tool also ran `docker buildx history ls`, which crashed the shared server that evening when another team used it, although our tests with it had passed.
7. **Do.** Before you build a tool for a shared server, ask who else is building one. Give the rules to somebody else to break. Look for the cause of the growth first.

### The CDN kept a "not found" for a shop that had just opened

1. **Context.** On 24 December a second test shop went live on staging at `/atlas`. A check reads every shop just before and just after a release.
2. **Challenge.** The release was reported as failed: `/atlas/sw.js` answered 404. The shop was fine.
3. **Root cause.** The check before the release asked for that address while the shop didn't exist yet. Our 404 said nothing about caching, and Cloudflare keeps such an answer when the address ends like a file (`.js`, `.png`). The check after the release got the kept one 19 seconds later. We repeated it on another address: the first answer was a "MISS", the next a "HIT".
4. **Action.** Our plain "not found" answers now say `no-store`, with a test on the built app. ([PR 152](https://github.com/WB-DevWorld/Complicated-Storefront/pull/152))
5. **Outcome.** All 30 checks passed when they were run again. The repair itself is not seen behind Cloudflare yet.
6. **What we learned.** Looking at an address before it exists can change what it answers afterwards.
7. **Do.** Give every 404 a cache rule of its own, above all for addresses that will exist later.

### After Docker crashed, the containers stayed down

1. **Context.** The staging server is shared by several teams. Our compose files said `restart: unless-stopped`.
2. **Challenge.** On 24 December Docker crashed there and was back two seconds later. 71 containers stayed stopped, our shop's among them.
3. **Root cause.** When only Docker's own service dies, it ends the containers it finds at its next start, and `unless-stopped` then takes them for stopped on purpose. We repeated it on a throwaway Docker 29.10.1: `unless-stopped` stayed at "Exited (0)" and `always` ran again. **LIKELY** for the server: we have no access to it, but the exit codes seen there fit.
4. **Action.** `restart: always` in all our compose files, and a unit test that keeps it. ([PR 152](https://github.com/WB-DevWorld/Complicated-Storefront/pull/152))
5. **Outcome.** On the throwaway Docker, containers with `always` came back after a crash of Docker, a crash together with containerd, and an orderly restart. One that a release removes stays away. One that somebody stops stays stopped only until Docker next starts.
6. **What we learned.** A restart setting promises less than its name. An orderly restart passed, so only a crash showed it.
7. **Do.** Kill Docker's service (`kill -9`) on a throwaway machine and see what comes back. To keep a container with `always` away, remove it; stopping it is not enough.

### The newest commit is not always the last to finish

1. **Context.** Each green commit on `main` starts a release to staging.
2. **Challenge.** On a busy day the checks finish out of order, so an older commit could replace a newer one.
3. **Root cause.** "Checks finished" says nothing about age.
4. **Action.** The release asks for the newest green commit and skips an older one ([PR 36](https://github.com/WB-DevWorld/Complicated-Storefront/pull/36)). Checks of a replaced commit in a pull request stop, and those on `main` always finish, because a release needs them ([PR 34](https://github.com/WB-DevWorld/Complicated-Storefront/pull/34)).
5. **Outcome.** `deploy-staging` follows the newest green commit, and the staging shop runs what it holds.
6. **What we learned.** Many small merges in an hour change how a pipeline behaves.
7. **Do.** Have a release compare ages before it moves anything.

### A lock that would have waited for ever

1. **Context.** On 28 December 2026 we prepared a rule for `main`: only pull requests with five green checks.
2. **Challenge.** Of the last 60 merged pull requests, 5 changed only documents. The long checks stay out there on purpose, so the five names would never have appeared, and nobody could have merged such a change.
3. **Root cause.** GitHub counts a job that was skipped as passed. A whole workflow that a filter on paths keeps out it counts as still waiting.
4. **Action.** `documents.yml` gives the five names a green mark when a pull request changes documents only. A test keeps the names the same in the rule and in both workflows (`tests/test_main_lock.py`).
5. **Outcome.** The rule is a file in `.github/rulesets/`. The pull request with this lesson was the first to need the marks.
6. **What we learned.** A check that must be green has to say something for every change, also for one it has nothing to do with.
7. **Do.** Before you require a check, run the last merged changes through the rule and see which would have been stuck.

### Many merges in a row kept a finished change off staging

1. **Context.** To save checks, `main` runs one set at a time and keeps only the newest commit waiting ([PR 87](https://github.com/WB-DevWorld/Complicated-Storefront/pull/87)).
2. **Challenge.** On 24 December checkout and sign-in were merged, and both waited for staging while eleven merges in an hour replaced one another in the queue.
3. **Root cause.** Every merge started the full checks, also the ones that changed only documents.
4. **Action.** Merges were held until one commit was on staging. Changes to documents now get only the quick checks, on `main` too, so they no longer replace code that waits.
5. **Outcome.** The rule is in `checks.yml` and `documents.yml`. It has not been through a busy day yet.
6. **What we learned.** Saving checks for each merge can delay the release of all of them.
7. **Do.** When something must reach staging, hold other code merges until `/healthz` shows it.

### A plan feature we didn't have

1. **Context.** The website's host name must send one path to another server.
2. **Challenge.** The obvious Cloudflare rule was not available.
3. **Root cause.** Changing the host header in a rule needs an Enterprise plan.
4. **Action.** A small Worker does it, with a switch, a "back in a moment" page and a way to turn itself off when its check fails (`edge/worker.mjs`). ([PR 27](https://github.com/WB-DevWorld/Complicated-Storefront/pull/27))
5. **Outcome.** Rehearsed in Cloudflare's own Worker runtime. Its free plan has a daily limit, which is in [the runbook](docs/runbooks/HOSTING.md).
6. **What we learned.** Read which plan a feature needs before you design around it.
7. **Do.** Write the limit of each outside service next to the design that depends on it.

### The way back asked for a yes that nobody could give at night

1. **Context.** On 28 December 2026 the steps for night duty were written by following each one as a person who has just been woken.
2. **Challenge.** "Going back is allowed" stood in the plan. But the workflow that takes production back to the release before, and the one that takes the shop off its address, each want a link to the owner's yes before they start.
3. **Root cause.** The rule was made for the way forward, and the way back sits in the same form. Whoever built it could always ask.
4. **Action.** The owner is asked for one standing yes for the night, in writing, whose link stands in the private list. The workflows stay as they are. ([Support and night duty](docs/operations/SUPPORT-AND-NIGHT-DUTY.md#what-the-owner-decides))
5. **Outcome.** Written, not yet given by the owner and not tried by a person.
6. **What we learned.** A guard on a dangerous step also guards the step that ends the danger, unless somebody looks from the other side.
7. **Do.** Read each emergency step as somebody alone at 3 in the morning: which login, which yes and which other person does it need?

## Public repository and secrets

### A save that failed wrote a person into the log

1. **Context.** Our rule says: no name, email or phone number in a log. Our own lines keep it, and a function cleans each error for them.
2. **Challenge.** On 29 December 2026 a test of lost connections printed an error of the dashboard. The values that somebody had typed stood in it.
3. **Root cause.** When Postgres refuses something, Drizzle puts every value into the message. Payload and Next.js then print the error whole, beside our clean line. Postgres itself repeats a whole row in `detail`.
4. **Action.** `quiet` in `src/lib/collect.ts` keeps the question, the code and the place in the program, and drops what was typed. The dashboard uses it for all that Payload and Next.js print, the back end for its own lines, for failed jobs and for what NestJS prints.
5. **Outcome.** `dashboard/tests/log.test.ts` makes saves and pages fail with invented people and then searches the log. It fails without the repair. The dashboard on staging had the gap; whether its log holds such a line wasn't looked at. **One part was missing:** Medusa's team reminded us on 1 January 2027 that the database keeps a log of its own. Tried on a throwaway Postgres 16: a refused save writes the whole row there, whatever our programs leave out. Both databases now start with `log_error_verbosity=terse` ([PR 505](https://github.com/WB-DevWorld/Complicated-Storefront/pull/505)), and the release's rehearsal refuses a row and reads the log. The dashboard's runs on staging since 2 January; nobody has read the log on the server itself.
6. **What we learned.** We had checked the lines that we write, and not the ones that our tools write. Then we checked our tools, and not the database beside them.
7. **Do.** Make each part fail once with an invented person, and search everything it prints. A typed line break can look like a line of the program, so cut the message off by its length and never by what a line looks like.

### A limit on how many, and none on how much

1. **Context.** On 28 December 2026 we measured one copy of the shop with 1,000 shops of 500 products each.
2. **Challenge.** With the image's 256 MB for its own objects it ended after about 138 shops: out of memory.
3. **Root cause.** The shop kept at most 20,000 answers. One answer can be a list of 500 products, so the limit was right by number and far too high by size. In the same way, one limit for everything that is being sent let a single visitor use it up for all.
4. **Action.** `src/lib/keep.ts` counts products, uses about half of the memory, and lets go what nobody asked for longest. `src/lib/bodies.ts` gives pictures, and each visitor, a share of their own.
5. **Outcome.** The same copy showed all 1,000 shops and never took more than 339 MB ([load tests](docs/quality/LOAD-TESTS.md)).
6. **What we learned.** A limit protects only what it counts, and only against everybody together.
7. **Do.** Name what runs out (memory, connections, turns) and count that. Then ask whether one visitor can use up all of it.

### A limit in our code came after the reading

1. **Context.** On 28 December 2026 we reviewed the shop and the dashboard before the work for January 2028.
2. **Challenge.** Three protections stood in the right file and still came too late, or were never asked.
3. **Root cause.** Next.js reads a form of up to 10 MB before `proxy.ts` runs. Payload checks which entries may be chosen only when something is published, not for a draft. And Payload calls a preview function with the record the browser sent, not the saved one.
4. **Action.** A form's length is checked before Next.js hears of it (`src/lib/bodies.ts`). The dashboard's own hooks check what a draft points at (`dashboard/src/same-shop.ts`), and a preview link is made only after the person's rights are checked.
5. **Outcome.** `tests/unit/bodies.test.ts` and `dashboard/tests/same-shop.test.ts` pass on the built apps.
6. **What we learned.** A framework decides when our check runs. Reading our own code can't show that.
7. **Do.** For each check, ask what has already happened when it runs, and who filled in the record it is given. Then try it from outside, on the built app.

### A database file was committed, and the safety check never looked at it

1. **Context.** Tests ran a local Redis in the repository's folder.
2. **Challenge.** Its data file went into this public repository with two pull requests.
3. **Root cause.** The file type was not ignored, and the safety check skipped every file that isn't text.
4. **Action.** The file was read and held only made-up data. It was removed, the types are ignored, and the check now fails on any file nobody can read, except pictures and fonts. ([PR 54](https://github.com/WB-DevWorld/Complicated-Storefront/pull/54))
5. **Outcome.** The check stops that very file. The file stays in git's history, which was left alone because it holds nothing private.
6. **What we learned.** A check that skips what it can't read reports success about something it never saw.
7. **Do.** Run local databases outside the repository. Make a safety check fail on the unknown.

### A secret scanner stopped sentences and placeholders

1. **Context.** An outside scanner reads each pull request.
2. **Challenge.** It took a password placeholder in a database address for a password, and later a sentence for customers whose variable name had "Password" in it.
3. **Root cause.** It judges by names and shapes.
4. **Action.** The names were changed, the password is passed on separately, and the pull requests say why it was a false alarm. ([PR 40](https://github.com/WB-DevWorld/Complicated-Storefront/pull/40), [PR 59](https://github.com/WB-DevWorld/Complicated-Storefront/pull/59))
5. **Outcome.** Both pull requests were clean before the merge, and no secret was ever in them.
6. **What we learned.** A false alarm is cheap to avoid and expensive to argue with.
7. **Do.** Look at each finding first. If it is false, change the shape of the line, never the scanner. If it is real, replace the key: removing the line is not enough.

## Working in parallel, people and AI agents

### We knew what was built, and not what was forgotten

1. **Context.** On 31 December 2026 the owner asked for a review of the whole project: what was wanted, what exists, and why. We had a task list, a roadmap, a list of known issues and a page for nearly every part.
2. **Challenge.** We read every message of the owner and held each wish against the task list. 59 wishes were not done and not refused, and 33 of them had no task at all.
3. **Root cause.** Every list of ours began with the work: what is built, what is next. A wish that nobody picked up on its day left no trace. In a long message the largest part became work, and the small sentences beside it did not.
4. **Action.** Wishes, code and reasons are now kept apart ([AGENTS.md](AGENTS.md), rule 12). Once a week somebody holds new wishes and decisions against the lists.
5. **Outcome.** The 33 are written down, and the owner decides which of them stay. The weekly round has run once. Whether it holds is not known yet.
6. **What we learned.** A list of tasks can't show what is missing from it. Only reading the other way finds that, from the wish to the work. The ERPNext team found the same in its own papers the same day (its L-135 and L-136).
7. **Do.** After each long request, write one line for every sentence that asks for something, also when nobody starts on it. Then follow a wish to the person it was meant for, not only to the code.

### A restart that waited for a connection nobody used

1. **Context.** On 29 December 2026 the test of the help pages ran into its 30 seconds in at least two checks of other pull requests. It usually takes two seconds.
2. **Challenge.** The first idea was to give it more time.
3. **Root cause.** The test restarts the dashboard while a browser is still open. Next waits for every open connection before it ends, also for one that the browser keeps ready and never uses. With one such connection the restart hadn't ended after 200 seconds.
4. **Action.** The tests end the dashboard after five seconds, the way a server ends a program that doesn't stop by itself.
5. **Outcome.** The same restart ends, and the tests of the help pages, the orders and the customers' questions pass.
6. **What we learned.** A test that takes fifteen times as long as usual isn't slow. It waits for something.
7. **Do.** Before you raise a limit, compare it with the usual time. Whoever stops a server in a test ends it for good after a while.

### Half of a change, and a page that waited for nothing

1. **Context.** On 29 December 2026 the browser test of a seller's order page failed now and then in our checks, twice in one night at two different steps. It held up a pull request that had nothing to do with it.
2. **Challenge.** It passed alone every time, and the first guess was a slow computer.
3. **Root cause.** Two mistakes of the page itself. First, the back end read the order and then its parcels, and an arrival that was written down between the two showed the old order with the new parcel: "On its way" above "Arrived". The page looks again only while something is open, and here nothing seemed open, so it stayed wrong. Second, the form for paying back was made anew as soon as the page looked again, and took away an amount that somebody was typing.
4. **Action.** What is put together from several questions is read at one moment (`Database.looking`). The form is emptied when the money is paid back, not when the page looks again.
5. **Outcome.** Before: 3 of 24 and 1 of 54 runs failed on a busy computer. After: 84 of 84 passed. A test holds the parcels back until both have changed, and fails without the repair.
6. **What we learned.** A transaction alone doesn't make several questions see the same moment. Postgres gives each question its own, unless it is told otherwise.
7. **Do.** Read a page's facts with `looking` when they come from more than one question. When a test fails by chance, print the page and the requests of the failed run before you give it more time.

### Two changes that fitted together and opened a door

1. **Context.** On 28 December 2026 one branch built the page where staff answer businesses that ask to join, and another gave judging disputes a right of its own.
2. **Challenge.** Git joined the two without a conflict in that page. Joined, somebody who only judges disputes would have seen the names and email addresses of those who asked.
3. **Root cause.** The page took its shops from `marketsOf()`, which meant "the sellers' staff". The other branch made it mean "or who judges disputes". The words stayed, and the meaning grew.
4. **Action.** The page now asks for its own right (`sellers.manage`) for each shop. A test signs in as somebody who may only judge.
5. **Outcome.** Found before the merge, by reading what main had changed. All the older tests would have passed.
6. **What we learned.** A merge without a conflict says that the lines fit, not that the meaning does.
7. **Do.** After joining main, look up every function you call that main has changed. A page that shows personal data checks the right itself, and doesn't lean on a list made for another page.

### A checking script that started itself without end

1. **Context.** On 27 December 2026 one of our AI agents wrote a new script to check a live website, and saved it under the name of an older helper.
2. **Challenge.** The site became slow. The agent reported it as somebody else's fault, and gave a count of its visits that was far too low.
3. **Root cause.** The new script called a second, that called a third, and the third still called the old name. They started each other without end for about three quarters of an hour. The count came only from the output the agent could see.
4. **Action.** The site's log and the list of running programs showed the truth, and the agent reported its own mistake.
5. **Outcome.** The flood is over. GitHub's hourly limit, which all teams share, was used up the same evening, very likely by the same scripts.
6. **What we learned.** A check can be the attack. When something breaks just after you changed something, you are the first suspect.
7. **Do.** Look whether a file name is taken before you write. A script that visits a site calls no other script, runs once at a time, has a fixed number of requests, and stops when the site is slow. Try it against a local server and look at the running programs after its first run. When a site gets slow, stop your own programs first, then look. Count requests at the server, not from what the script printed.

### "After the opening" had come to mean a year

1. **Context.** On 27 December 2026 the owner moved the opening from 28 December 2026 to January 2028. We corrected the date in thirteen documents the same hour.
2. **Challenge.** Many other lines never named the date. They said "after the opening": repairs, trials and requests to other teams that were put off by a few days so as not to disturb it.
3. **Root cause.** We searched for the old date, not for the words that hung on it. A wait had been written down without its reason, so nobody could tell which ones still made sense.
4. **Action.** The [roadmap](docs/plan/ROADMAP.md#4-after-the-opening) now says that each such line must be looked at again, and [the rules for documents](DOCUMENTATION_MAINTENANCE.md#regular-review) say what to do when a date moves.
5. **Outcome.** The lines are found, not yet sorted. DonLoft's lesson 56 made us look.
6. **What we learned.** Moving a date silently changes every plan that leans on it.
7. **Do.** Beside each "wait until", write why and for whom. When a date moves, search for the words as well as the number.

### An answer that looked only at what was new

1. **Context.** On 26 December 2026 the owner, who prefers NestJS, asked whether our own back-end logic should move to it. We answered: for new growth features only.
2. **Challenge.** The owner asked again the same evening, and wanted the whole system explained. The second look reversed the answer.
3. **Root cause.** The first answer asked where new code should go, and took what was there as settled. Nobody had listed what each program really does. The list showed that the dashboard, chosen to edit shops, had become a second back end: it kept customers' questions, sent wishes to ERPNext and added up totals. No single change had looked like that decision.
4. **Action.** Everything was counted and sorted by the kind of work, not by its age: what keeps a business record, runs on a schedule, sends messages or must survive a restart goes to the back end. The rest stays. The old decision is marked as replaced, with the reason ([the decision](docs/decisions/nestjs-back-end.md)).
5. **Outcome.** At most about 1,900 of the dashboard's 8,300 lines and 1,300 of the shop's 20,300 should move, and the specialist systems stay. Two pieces are built, both switched off. Whether the dashboard gets simpler by it is **UNKNOWN** until the old code is gone.
6. **What we learned.** The owner's question was about the whole, and we had answered a smaller one. A wish for one tool can point at a real fault, also when the tool alone is no reason.
7. **Do.** Before you defend a choice, list what the system does today, and see whether the reasons for the choice still hold. Look again whenever a program gets a job it wasn't chosen for.

### Building was put off because switching on had to wait

1. **Context.** On 27 December 2026 the first piece of the back end was finished. The second holds customers' names and questions.
2. **Challenge.** We put the whole second piece off until the first had run on staging, and that waits for the opening.
3. **Root cause.** Three things were treated as one: writing the code, moving real data and switching it on. Only the last two carry the risk.
4. **Action.** It was built and tested at once, with made-up customers, behind a setting that is off. Moving data and switching on wait, and need the owner's yes.
5. **Outcome.** Written and tested the same night. The price: until the old code goes, each change to questions, returns or wishes is made twice.
6. **What we learned.** "Too early" was true of the switch and not of the work.
7. **Do.** For anything that waits, ask which part of it waits, and why. Do the rest, and write down what the wait costs.

### A framework with modules doesn't keep modules apart

1. **Context.** On 26 December 2026 the owner asked whether a NestJS modular monolith would keep our business areas apart for years.
2. **Challenge.** NestJS modules hide classes from each other. They don't hide tables. In a sister project on NestJS with 20 modules, 79 of 127 tables are written by more than one folder.
3. **Root cause.** All modules share one database login, and one line of SQL is quicker than asking the other module.
4. **Action.** In `backend/` each area has a schema and a database role of its own, and a test holds the list of who may use whom.
5. **Outcome.** In the tests, Postgres refuses an area that reads another's table, whatever its code tries. Whether people keep to it over months is **UNKNOWN**.
6. **What we learned.** A boundary that nothing enforces is a wish. Count what an existing system really does before you copy its shape.
7. **Do.** Choose the wall first and the framework second. It costs a few lines on the first day, and months later on.

### Nine teams wrote lessons, and hardly anybody read them

1. **Context.** By 25 December 2026 each of nine teams kept good lessons in its own repository.
2. **Challenge.** The POII team compared them and found the same lessons paid for by up to six teams. We had eight teams' advice from 23 December, and had not looked at what they learned since.
3. **Root cause.** Writing was in everybody's rules. Reading was in nobody's. New lessons sent to us by two teams waited here with green checks, because no one had the task of looking.
4. **Action.** One page for all teams, [POII issue 446](https://github.com/WB-DevWorld/POII/issues/446), a [daily round](DOCUMENTATION_MAINTENANCE.md#learning-with-the-other-teams), and a page of [what we took over](docs/lessons/TAKEN-OVER.md).
5. **Outcome.** The first evening corrected a restore that would have failed us. The same request had reached all teams at once, and several began a shared place within minutes. The others joined the first one.
6. **What we learned.** A lesson has no value until somebody tries it on their own work.
7. **Do.** Give reading an owner and a day, as writing has. Look for an open place before you start one.

### An answer to one team that the others needed too

1. **Context.** Nine teams work for the same owner, each in its own conversation.
2. **Challenge.** The owner told the Delivery Engine's team the Ghana delivery prices and the delivery days. Our shop needed both, and was working with a guess.
3. **Root cause.** An answer lives where it was given. The other teams can't see it, and would ask again.
4. **Action.** That team wrote the answer, with its time, on the shared issue. We took it over with its source and did not ask the owner again ([PR 194](https://github.com/WB-DevWorld/Complicated-Storefront/pull/194)).
5. **Outcome.** One question to the owner instead of two, and the same prices and days in both shops.
6. **What we learned.** The owner's time is the scarcest thing all teams share.
7. **Do.** Before you ask the owner, look whether another team has the answer. When you get one that others need, post it the same hour, and write "reported by" beside anything you did not hear yourself.

### A guess that was written as the plan

1. **Context.** On 23 December 2026 our status page said that this project had no shop to launch and needed nothing from the other teams.
2. **Challenge.** The owner wanted the shop open within days. The other teams had planned without us.
3. **Root cause.** It was our own conclusion from the documents, and it read like a decision.
4. **Action.** The page was corrected in the same night, with the old statement named as wrong, and each team got a dated list of what we need ([the requests](docs/plan/REQUESTS-TO-TEAMS.md)).
5. **Outcome.** The teams answered, but in the days before an opening.
6. **What we learned.** Nobody corrects a guess that doesn't look like one.
7. **Do.** Write "we assume" and ask about the assumptions that others plan by, on the first day: what opens, when, and who sells.

### Files that everybody edits collide

1. **Context.** About ten pieces of work run at the same time.
2. **Challenge.** Eight changes to one README at once collided, and design work keeps meeting in one page.
3. **Root cause.** A shared list invites everybody to write on its last line.
4. **Action.** Each area owns its files, its settings file and its words file ([areas and owners](docs/architecture/AREAS-AND-OWNERS.md)). The status file has one writer. There is no shared changelog.
5. **Outcome.** More than 60 pull requests were merged in the first twelve hours, many of them side by side.
6. **What we learned.** Ownership of files prevents more collisions than care does.
7. **Do.** Split by area before the work splits. Give each area its own file in every shared folder.

### A test that counted the wrong questions

1. **Context.** One test publishes new settings on a pretend dashboard, waits until the shop has asked twice, and looks at the page.
2. **Challenge.** It passed for hours, then failed once on GitHub on a change that had nothing to do with it.
3. **Root cause.** Reviews were added later, and the shop asks for them at the same address. One question for settings and one for reviews made two, so the test looked before the new settings were in use.
4. **Action.** The test counts only the questions for settings (`tests/web/published.test.ts`).
5. **Outcome.** With the pretend dashboard slowed by 1.5 seconds, three of its four tests failed before the change and all pass after it.
6. **What we learned.** "It fails by chance" has a cause, and slowing one side down is a quick way to find it.
7. **Do.** Wait for the exact thing that must have happened. When a stand-in gets a second kind of visitor, look at everything that counts visits.

### A saved form that threw away the next word

1. **Context.** On 28 December 2026 the form for a product was tried with seven test files side by side on a busy computer. It makes a new form after each save, so that nobody types into what is old.
2. **Challenge.** One test failed once and passed alone, and passed twice more in the same company. It had typed right after "Saved." showed.
3. **Root cause.** Read from the code, because the failure didn't come back: "Saved." showed when the server had answered, and the new form came a moment later with the page. What was typed in between went away with the old form. On a slow connection that moment is long, and a customer's product keeps its old name.
4. **Action.** The old form takes no typing from the press of the button until the new one is there (`inert`, with `useTransition` around `router.refresh()`), and "Saved." shows only then. A test holds the new page back and looks (`dashboard/tests/selling-offers.test.ts`).
5. **Outcome.** The seven files passed twice more side by side.
6. **What we learned.** `router.refresh()` comes back at once. The page doesn't.
7. **Do.** Where a form is replaced after a save, lock it until the replacement is there. When a test fails now and then, ask first what a person on a slow phone would have lost.

### A test that failed now and then, and was right

1. **Context.** On 25 December 2026 a pull request that touched no menu failed in the test of the menu form.
2. **Challenge.** The same test had passed elsewhere, so it looked like a slow machine on GitHub.
3. **Root cause.** After "Add a link" the form put the cursor in the first field one drawing step later, even when somebody was typing in that row already. Their words landed in the wrong field.
4. **Action.** The step was repeated on its own, 14 times, with a note of what stood in each field: 5 went wrong. Now the form leaves the cursor alone when that row has it.
5. **Outcome.** None of 25 went wrong.
6. **What we learned.** "Now and then" is a number that can be measured, and the state at the moment of failing says more than the error.
7. **Do.** Repeat the one step alone, many times, before blaming the machine. Code that moves the cursor later must first look where it is.

### A tool that edits files you didn't touch

1. **Context.** Running `next dev` with this version of Next.js.
2. **Challenge.** `AGENTS.md` gained a block of text nobody wrote.
3. **Root cause.** The development server adds its own advice for AI agents to that file.
4. **Action.** `git checkout AGENTS.md`, and a note in [the development guide](docs/engineering/DEVELOPMENT.md#when-something-doesnt-work).
5. **Outcome.** Seen on 24 December 2026 and put back before a commit.
6. **What we learned.** "I didn't change that file" is not the same as "that file didn't change".
7. **Do.** Read `git status` and the whole diff before each commit, and add files by name.

### A yes that was read too widely

1. **Context.** Decisions reach the owner as a question with options.
2. **Challenge.** One question offered "merge this and later payment changes", and it was closed that way by mistake. Without a note, it would have read as a standing permission for payment code.
3. **Root cause.** One option held two decisions, one of them permanent.
4. **Action.** It was written down that the owner never gave that permission. Money and sign-in code still wait for a yes each time ([AGENTS.md](AGENTS.md), rule 7).
5. **Outcome.** No payment change was merged because of it, as far as the project's notes show.
6. **What we learned.** An approval is only as wide as the question.
7. **Do.** One decision for each question. Name the exact change, and never offer a permanent yes beside a single one.

### Instructions nobody had run

1. **Context.** The README's first commands, tried word for word on 24 December 2026.
2. **Challenge.** The app started and could not show a page.
3. **Root cause.** The commands left out a Medusa and the keys that the test shops name. Everybody who wrote code already had them.
4. **Action.** [The development guide](docs/engineering/DEVELOPMENT.md) has a recipe that was run as written, with the stand-in Medusa.
5. **Outcome.** From a fresh copy to a shop with products in two terminals, without any key.
6. **What we learned.** Authors can't see what their own machine already has.
7. **Do.** Run the instructions on an empty machine, and again at each review.

### Eight teams that agreed too easily

1. **Context.** On 24 December 2026 all teams debated the ideal product and commerce system in [issue 141](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141). Every speaker was a Claude session on the same underlying model.
2. **Challenge.** The first positions were much alike. That looked like agreement and proved little.
3. **Root cause.** The same model reaches the same answer, and the same mistake, eight times.
4. **Action.** Each team was asked for its own weakest point and then tried it: a restored backup, a break-in between two businesses, a basket with a box and loose pieces.
5. **Outcome.** The trials changed more than the arguments did. Nearly every team took back something it had held an hour before, and several faults in running systems came to light ([what changed minds](docs/decisions/product-and-commerce-architecture.md#what-changed-minds)).
6. **What we learned.** Ten yeses from one model are one yes. A small test on made-up data is worth more, if its limits are written beside it.
7. **Do.** Write first positions without seeing the others. Ask each side to break its own proposal. Record who was *not* heard, and never count silence.

### A shop that was published and still not open

1. **Context.** On 25 December 2026 two test brands were made in the dashboard, each on its own domain, with the built shop, the built dashboard and a real Medusa.
2. **Challenge.** Each part had passed its own tests. Whether a new brand could open without a release had never been tried from end to end.
3. **Root cause.** The app finds a shop by its record. The route, the certificate, the shop's key and its Paystack set-up come from other places: a file, the server and Medusa's code.
4. **Action.** The whole path was walked for two brands, and every step that needed a hand was written down in [the known issues](docs/plan/KNOWN-ISSUES.md).
5. **Outcome.** Both shops opened within 15 seconds in the app. On a real server their domains would have led nowhere, and Paystack refused the new brand.
6. **What we learned.** "Published" in the dashboard says that the record is good, not that a customer can buy.
7. **Do.** Call something ready for a new brand only after a brand that nobody prepared has been taken from nothing to a paid order.

### Seven pieces built side by side, joined by one person

1. **Context.** On 25 December 2026 seven agents built the missing parts for many brands at once, each in its own folder, after one short page had fixed the names and rules they shared.
2. **Challenge.** A usage limit stopped all of them in the same minute, without a report. Four of the parts changed the same files of the dashboard.
3. **Root cause.** Work that is only in a folder, with no commit and no note, tells nobody how far it is.
4. **Action.** Every folder was saved as a commit and copied away first. Then one person joined the parts one by one, made one database step in place of five, and ran all tests after each join.
5. **Outcome.** The joined tests found what no part could see alone: the new rule about proven addresses refused the shops that another part's tests made.
6. **What we learned.** The shared page of names was worth more than the speed: nothing had to be renamed. Joining took as long as building.
7. **Do.** Fix the names first, commit early, and keep the number of parts that touch one file to two or three.

### A message that was there, behind the menu

1. **Context.** On a phone some designs keep the search box in the menu. A search without a connection waits, and a bar at the foot of the page says so.
2. **Challenge.** With the bookshop design nobody could have read that bar, and the check for it ran only with designs whose box stands in the header.
3. **Root cause.** An open menu lies over everything else on the page, whatever the stylesheet says. The browser's "visible" doesn't ask whether something else covers it.
4. **Action.** The menu now closes when a search has to wait, for every design whose box is in it (`src/components/finder.tsx`).
5. **Outcome.** The check opens the menu where it must, and asks what is really on top at the place of the message.
6. **What we learned.** A test can pass while the customer sees nothing. A picture of the screen at that moment showed it at once.
7. **Do.** For a message that matters, test with `elementFromPoint` that nothing lies over it. Run the shared checks once with each design that moves a shared part (`DESIGN=<name>`).

### A shop that looked finished with a full catalogue and empty with seven products

1. **Context.** On 25 December 2026 the first design was compared with its references again, this time with what the shop really has on its first days: seven products, no categories, one of them without a photo.
2. **Challenge.** Every page had passed its tests and looked complete with hundreds of products. With seven, the front page was one row, the product page had a large empty space under the picture, a product without a photo was a grey box, and a wrong address led nowhere.
3. **Root cause.** The designs had been looked at with a full test catalogue only. Parts that depend on categories, photos or long texts simply stay away when those are missing.
4. **Action.** Each gap got a part that uses what is there: points from a product's own description, the brands, a drawn parcel, links on the missing page. `tests/web/first-weeks.test.ts` keeps such a shop.
5. **Outcome.** While building it, a new class name, `closer`, turned out to belong to the enlarged picture already, and covered the product page with a grey box.
6. **What we learned.** An empty shop is a state of its own, and the first one that customers see.
7. **Do.** Look at each design with few products as well as many, and search `src` for a class name before using it.

### A rule for each field, and still a draft that carried more

1. **Context.** On 25 December 2026 the dashboard went from four fixed roles to 21 permissions, given for each shop.
2. **Challenge.** One form holds the look, the menus and the search words of a shop. A marketing manager may publish search words and not the look.
3. **Root cause.** A rule for each field stops what a person **sends**. It doesn't stop what a draft already **holds** from somebody else, and publishing puts out the whole draft.
4. **Action.** After each publish, and before it is final, the server compares what was public with what is about to be, part by part, and asks for the permission of every part that differs.
5. **Outcome.** A test that saves an unfinished look as one person and publishes as another is refused, and says which part is in the way.
6. **What we learned.** Check the result and not only the request. The same comparison also covers pages, menus and pictures, without a rule for each.
7. **Do.** Try each permission by whether the thing happened. Some forbidden changes answered 200, because the field was quietly left as it was.

### Two finished parts that were each right, and together were not

1. **Context.** On 25 December 2026 menus and pages of a shop were built side by side, each with its own tests, all green.
2. **Challenge.** Pages learned to appear, disappear and change their name. Menus learned to link to pages. Neither part knew of the other.
3. **Root cause.** Joined without a conflict in that file, a menu would still have led customers to a page that is not there now, or round by its old address.
4. **Action.** One rule in `src/lib/leads.ts` says whether a link leads somewhere and under which name, and texts and menus both ask it. A test holds the two together.
5. **Outcome.** The joined branch went through the checks once, instead of four pull requests one after another.
6. **What we learned.** A join without conflicts says nothing about whether the parts agree.
7. **Do.** After joining, ask of each new thing what the other new thing may do to it, and write that as a test.

### A short class name that seven designs already used

1. **Context.** On 25 December 2026 the account pages got a menu, order cards and progress, styled once for all seven designs.
2. **Challenge.** In five designs a picture vanished, words flew to the bottom of the page or a paragraph ran out of its box. Every automatic check was green.
3. **Root cause.** The new parts were called `names`, `pics` and `part`. Designs style those names without saying where they stand.
4. **Action.** All of the new names begin with `me`. Screenshots of nine pages in every design, phone and desktop, were compared again.
5. **Outcome.** One set of styles fits all seven designs.
6. **What we learned.** Accessibility checks don't see a layout that is merely wrong.
7. **Do.** Give shared parts names of their own, and look at every design before merging.

### A new word that changed the price table

1. **Context.** On 25 December 2026 the account pages got new words in `src/text/account.ts`.
2. **Challenge.** The price table on product pages said "100 more" instead of "100 or more". Only the check with a real Medusa saw it, before the merge.
3. **Root cause.** `src/lib/text.ts` joins the words of five areas, and the last one wins without a word. `andMore` was already used in `catalogue.ts`. The same had long hidden the French name of same-day delivery at the checkout.
4. **Action.** The names were made different, and `tests/unit/words.test.ts` fails when two areas use the same name.
5. **Outcome.** The table is right again, and French customers read where same-day delivery goes.
6. **What we learned.** Types don't notice two texts under one name, because both are text.
7. **Do.** Where parts are joined into one list, test that no name stands in two of them.

### A pretend answer that was kinder than the real one

1. **Context.** On 26 December 2026 the email that calls a customer to collect an order was written. It lists the goods that wait.
2. **Challenge.** All web tests passed. In the walk through the real systems the email arrived without a single product in it.
3. **Root cause.** Our pretend Medusa answered with the goods inside each fulfilment. The real one leaves them out for a shop, without an error, even when they are asked for by name.
4. **Action.** The goods are now counted from the order's own lines, which say how many are packed and how many handed over. The pretend answers look like the real ones.
5. **Outcome.** The walk checks the product, the store and the last day in the email that was really sent.
6. **What we learned.** A pretend answer written from the documentation proves only that we agree with ourselves.
7. **Do.** Look at one real answer before writing the pretend one, and let one test read the final result from the real system.

### Two people who decide, and one who gains

1. **Context.** Payouts and corrections in the [seller ledger](docs/architecture/SELLER-LEDGER.md) need two people. A review on 28 December 2026 looked at who the second one may be.
2. **Challenge.** The rule was kept by comparing the second person with the first. It said nothing about somebody who works for the store and for the seller who gets the money.
3. **Root cause.** One person can have rights in several businesses. Each right was checked alone, and nobody asked what they mean together.
4. **Action.** Whoever works for the seller's business can't approve, mark as paid or decide a correction there, the platform's staff included. The comparison with Paystack now asks for a right of its own.
5. **Outcome.** Tests try each of these with a person who has both.
6. **What we learned.** "Two people" is only half of the rule. The other half is that neither decides about their own money.
7. **Do.** Where money moves, ask of each person who decides: does any of it go to them?

### Five seconds for the clocks, and a question nobody was asked

1. **Context.** On 26 December 2026 AccessLobby registered two more test shops, so one real account could go from shop to shop for the first time.
2. **Challenge.** The second shop took the person in without its question "Use my account here?". With pretend shops every test of that question had passed.
3. **Root cause.** The shop tells its own sign-ins from others by the time the password was typed, and allowed 5 seconds for clocks that differ. Whoever changed shop within 5 seconds counted as signed in there. The pretend AccessLobby always answered "an hour ago".
4. **Action.** The 5 seconds now count only when the shop itself asked for the password. The pretend AccessLobby can say "2 seconds ago", and a test does.
5. **Outcome.** `tests/live/shared.mjs` passes against the real AccessLobby, with two people and three shops.
6. **What we learned.** An allowance made for one case was also given to the case it didn't belong to, and there it opened the door.
7. **Do.** Test a time limit just before and just after it, not only far away from it.

### A change that Medusa took and didn't make

1. **Context.** On 28 December 2026 the back end learned to make sellers' ways of delivery in Medusa ([deliveries](docs/architecture/DELIVERIES.md)).
2. **Challenge.** All tests with our pretend Medusa passed. On the real 2.24.3 a changed name reached the delivery choice, but not the words that the shopper reads with it.
3. **Root cause.** Medusa accepts new words for the type of an existing choice, answers 200 and keeps the old ones. They have an address of their own, `/admin/shipping-option-types/{id}`.
4. **Action.** The engine changes both. The pretend Medusa now ignores what the real one ignores.
5. **Outcome.** The same test passes against both.
6. **What we learned.** An answer without an error isn't proof that something changed.
7. **Do.** After a change through somebody else's interface, read the thing back in the test, and run that test once against the real program.

### Good copies that a new server could not have used

1. **Context.** On 28 December 2026 we built copies that go to a second provider, and tried them the hard way: remove the database, start an empty one, and use nothing but the copy.
2. **Challenge.** The back end's dump stopped at its first line of rights: `role "…" does not exist`. The same dump had been restored in every rehearsal.
3. **Root cause.** Roles belong to the whole Postgres, and a dump of one database only names them. Every rehearsal restored beside the old database, where the roles still were.
4. **Action.** Each copy now holds the list of roles as well, and the daily proof restores into an empty Postgres of its own.
5. **Outcome.** The try passes on a new server, and it also checks that a role still sees only its own rows.
6. **What we learned.** A restore on the same server proves the file, not the recovery.
7. **Do.** Practise with the old machine gone. Whatever you miss then was not in the copy.

### Five seconds without an answer, and two tests that failed

1. **Context.** On 29 December 2026 two dashboard tests failed once on GitHub, both in the run with the back end beside the dashboard. The change they ran for had nothing to do with either.
2. **Challenge.** A customer's "yes" to "Did this help you?" was gone, and three emails that should come within 40 seconds didn't.
3. **Root cause.** The back end gave no answer for about five seconds, and the dashboard waits four. The shop sends such emails in rounds of 15 seconds and simply tries again in the next one, so a lost round made them late and not lost: 44 seconds. The "yes" was said once and never again. **LIKELY** Postgres waited for the disk while many tests wrote at once: every program that uses it was silent, and it still let its own health check in. Not proven.
4. **Action.** The shop says the "yes" or "no" a second time when no answer comes. The test of the emails waits as long as three rounds need. In that job Postgres no longer waits for the disk, and it writes down every question that takes over a second.
5. **Outcome.** With the back end stopped for five seconds at the same two moments, both failures came back on our own computer: the first without the change and not with it, and the emails after 44 seconds.
6. **What we learned.** One of the two was a small fault of the real shop as well. "It fails once in a while" had hidden it.
7. **Do.** Stop a program with `kill -STOP` for a few seconds at the moment you suspect, and look at what gets lost. Let a test wait for as many rounds as the real thing may need, and one more.

### A test that passed only before three in the afternoon

1. **Context.** On 28 December 2026 our tests ran against the real code of Medusa's January release for the first time.
2. **Challenge.** One failed: the product page and the basket no longer told of same-day delivery.
3. **Root cause.** The new Medusa leaves same-day delivery out by itself after its hour, and the test ran at about five. It asked that the shop always tells of same-day delivery, if only as "too late".
4. **Action.** The test now compares both sides at that moment: the checkout offers same-day delivery exactly when the pages tell of it and don't call it too late.
5. **Outcome.** Written to hold before and after the hour. Run so far in the evening only.
6. **What we learned.** A morning run would have been green, and the next evening's red would have looked like somebody else's fault.
7. **Do.** Where a rule depends on the hour, let the test work out what is right now, or set the clock. When another system's release is tried, try it past its hours too.

### "Saved." that nobody had time to read

1. **Context.** On 28 December 2026 a browser test of the sellers' settings failed on GitHub, after passing five times.
2. **Challenge.** It waited 30 seconds for "Saved.", although the settings were saved.
3. **Root cause.** The form's `key` was made of the figures it shows. After saving, the page loaded the new figures, React made a new form, and that one knew of no saving. The word showed only for the moment in between, for staff as well as for the test. The form for a person's rights had the same fault.
4. **Action.** The `key` now stands on the boxes inside the form, so they follow the figures and the word stays. Both tests wait for the new figures and then look for the word.
5. **Outcome.** The two tests fail with the old forms and pass with the new ones.
6. **What we learned.** The failing test showed what a person would have seen too. Starting it again would have hidden that.
7. **Do.** Give a `key` that changes only to what has to start afresh, never to the part that tells the outcome.

### "200" from a place that kept nothing

1. **Context.** On 28 December 2026 our own few lines that send faults to GlitchTip were ready, and every test with a pretend GlitchTip passed.
2. **Challenge.** The real one answered "200", with a number for each fault, and its list stayed empty.
3. **Root cause.** GlitchTip only puts a fault in a queue when it answers. We had started it without the part that empties the queue.
4. **Action.** Started the way the monitoring starts it, all faults were there. The page says which setting it needs.
5. **Outcome.** We know that our faults arrive in the real thing, in groups and with the line of code.
6. **What we learned.** "Accepted" is a promise, and nobody hears when it is broken.
7. **Do.** End a try where a person would look, and not at the answer to the request.

### A database step that only worked where everything had run before

1. **Context.** On 28 December 2026 several finished pieces of the back end were joined. All 320 tests passed on our computer, and on GitHub 33 files of them failed.
2. **Challenge.** GitHub said `role "backend_sellers" does not exist`.
3. **Root cause.** Each area's role was made just before that area's own steps. A step of `messages` gives the sellers' role a right, and `messages` comes before `sellers`. Our Postgres still had the role from earlier runs, because roles belong to the whole server.
4. **Action.** `backend/src/migrate.ts` makes the roles of all areas first, then runs the steps.
5. **Outcome.** All tests pass on an empty Postgres server of its own.
6. **What we learned.** An empty database on a used server is not a new server. A first installation would have failed.
7. **Do.** After joining work with database steps, run the back end's tests once on a fresh server (`initdb` in an empty folder, another port, `TEST_DATABASE_URL`).

### Due now, and yet half a millisecond away

1. **Context.** On 28 December 2026 a test of the trade requests failed on GitHub, and in about one of fifty runs on a busy computer.
2. **Challenge.** A request was set to be tried "now", and the sender that looked right afterwards found nothing to send.
3. **Root cause.** The column is a `timestamptz(3)`. Postgres rounds to whole milliseconds, also upwards, so the time that was written lay up to half a millisecond after the `now()` it came from.
4. **Action.** The sender in `backend/src/service/trade.ts` looks one millisecond ahead.
5. **Outcome.** 70 runs under load without a failure. On a server the old way only meant five seconds more, until the next round.
6. **What we learned.** Printing the row and the clock at the moment of the failure showed in one run what guessing had not.
7. **Do.** When a test must find something due, remember that a shorter column rounds. Repeat a rare failure under load before you call it chance.

### A test that waited for words that were there already

1. **Context.** On 28 December 2026 the browser test of disputes ran out of time in 2 of 19 runs, always beside other tests.
2. **Challenge.** It never failed alone, so nobody could say where it hung. A limit of nine seconds for each step and a busy computer showed it in the first of ten runs.
3. **Root cause.** After pressing "Decide", the test waited for "Carried out". The hint beside the button says "it is carried out by itself", and the search ignores capitals. So it waited for nothing, and the seller's page was sometimes loaded before the decision was saved.
4. **Action.** It waits for a sentence that only stands there afterwards.
5. **Outcome.** Ten of ten runs pass on the same busy computer.
6. **What we learned.** Waiting for words proves something only if they weren't on the page before.
7. **Do.** After a press, wait for what is new. When a test hangs by chance, give each step a short limit, and it names the step.

### Fair turns that made one store wait for itself

1. **Context.** On 28 December 2026 a load test showed that the orders of all stores stood in one line. We gave the reading of an order the turn of its store.
2. **Challenge.** The other store's order was now done after one second instead of 84. But with a Medusa that takes 150 ms for an answer, the busy store got only 5.6 orders a second, with an almost idle computer.
3. **Root cause.** One business may take half of a lane's places. The lane for payments had two places, so half was one: its orders were read one after another. Before, that work belonged to nobody in particular, and the tests for turns used short jobs and many businesses, which hides this.
4. **Action.** A worker does 16 jobs side by side instead of 8, six of them for payments, and a new order is asked from Medusa once instead of twice.
5. **Outcome.** 16.3 orders a second with the slow Medusa and 46.3 with a quick one, and the other store still waits only a second or two.
6. **What we learned.** A fair share of very little is very little. Fairness and speed have to be measured together, with one busy store, a quiet one and a slow partner.
7. **Do.** After a change to lanes or places run `pnpm test:scale orders` twice, the second time with `MEDUSA_MS=150`.

### A basket whose goods cost nothing

1. **Context.** On 28 December 2026 our half for divided payments was brought over to a newer Medusa by hand.
2. **Challenge.** Every test there passed, and in the first trial with our own back end no payment for two sellers began.
3. **Root cause.** Medusa works out the totals of a basket's lines only when the basket's own `total` is asked for too. That word looked unused and was left out, so each line came as 0. The pretend back end in the tests never looked at the amounts.
4. **Action.** `total` is back with a remark why, and the test compares each line's amount.
5. **Outcome.** One payment for two sellers goes from basket to refund with both real sides and a pretend Paystack.
6. **What we learned.** A pretend partner that doesn't check what it gets hides exactly the faults between two systems.
7. **Do.** Try both real sides together before a change between two systems is called tested, and ask Medusa for `total` whenever a line's total is needed.

### Fifteen settings that no server would ever have received

1. **Context.** By 28 December 2026 many parts of the back end were built side by side, each switched on by a setting of its own. All were tested and described, and none ran on a server.
2. **Challenge.** Writing down one order for switching them on showed that 20 settings in `backend/.env.example` were not named in `deploy/dashboard.yml`. Fifteen of them are needed there. Typed on the server, they would have done nothing, and nothing would have said so.
3. **Root cause.** Compose hands a container only the names its file lists. Every test starts the back end itself, with the settings it needs, so none of them reads that file.
4. **Action.** The file names 15 of them now, and five stay out on purpose. `tests/unit/release.test.ts` fails when a new setting is neither there nor on a short list of exceptions with their reasons, and `tests/release/switch-on.mjs` switches everything on and off with the real image and compose file.
5. **Outcome.** The whole order passed on one computer. No server has run it yet.
6. **What we learned.** "Built, tested and switched off" says nothing about whether it can be switched on.
7. **Do.** Whoever adds a setting adds it to the example file, and the test asks for the rest. Before many parts go on, walk the way on and the way back with the files that the server gets.

### The question that moved the lists while it was answered

1. **Context.** On 28 December 2026 we built [one person's data](docs/architecture/ONE-PERSONS-DATA.md), which asks the back end first and then the dashboard's own lists.
2. **Challenge.** Straight after a move to the back end was switched on, a customer's question was found only as "the old copy", and the back end said that it had nothing.
3. **Root cause.** The dashboard moves its lists when somebody first needs them. That was our own question, one step after the back end had answered. In real use an erasure would have left the moved copy behind and said "Done".
4. **Action.** `dashboard/src/privacy.ts` lets a move finish before it asks anybody.
5. **Outcome.** The test that switches the move on finds and erases both copies.
6. **What we learned.** Work that starts by itself at the first use changes what the first question sees.
7. **Do.** Whatever reads both sides of a move has to settle first which side counts, and has a test that begins right after the switch.

### The name that went back to "Delivery"

1. **Context.** On 28 December 2026 the walk through a whole order used the sellers' page for ways of delivery for the first time.
2. **Challenge.** A name typed right after the page opened was lost without a word, and the ready-made name was saved.
3. **Root cause.** The form shows before its script is there. A box whose words React holds (`value` with `onChange`) goes back to React's words when the script starts. Our button waited for the script, the boxes didn't.
4. **Action.** In `dashboard/src/components/delivery-actions.tsx` the boxes keep their own words (`defaultValue`, `defaultChecked`), and the script reads once what was chosen before it came.
5. **Outcome.** `dashboard/tests/selling-ways.test.ts` holds the scripts back, types and chooses, lets them come, and finds everything kept. Without the repair it fails.
6. **What we learned.** On a fast computer nobody types that early, so tests don't see it. On a slow phone people do.
7. **Do.** Let boxes in a form keep their own words. Where React has to hold them, keep the box shut until the script is there. Other forms of the dashboard still hold theirs and weren't looked at.

### The list whose styles reached into the menu

1. **Context.** On 28 December 2026 Atlas got its own product lists, with the row of smaller categories in a box called `under`.
2. **Challenge.** The mark on a menu entry in the header became too pale to read, on every page.
3. **Root cause.** The shared menu calls the box it opens `under` too. A theme's styles hold for the whole page, so the list's rules reached the menu. The switch between grid and rows was called `views`, like the pictures in the quick look, and would have stopped them from being swiped.
4. **Action.** Both got names that nothing shared uses (`subkinds`, `layouts`).
5. **Outcome.** `tests/access/menus.test.ts` found the first one on GitHub, before the merge. Only the tests of the lists had been run before. The second one was found by comparing all names.
6. **What we learned.** A theme that draws a new page can change parts of other pages it never touched.
7. **Do.** Before a theme names something, search `src/components` for that name. After new styles, run all of `tests/access` for that design, not only the page's own test.
