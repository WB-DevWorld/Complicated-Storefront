# Load tests

How much of the platform one computer carried, with made-up shops, products, orders and offers. The targets for January 2028: 1,000 stores, one of them with 200 sellers; 500,000 products; 500 pages a second; 20,000 orders in one hour, which is 5.6 a second.

**Read the numbers as one computer's.** A server is slower or faster. The Medusa here is a pretend one that always answers after 30 ms, so its own limits are **not** in any number, except under [Buying, with the real Medusa](#buying-with-the-real-medusa). Only up to ten buyers were measured on a server.

## Run them

By hand, one at a time, on a computer that does nothing else. GitHub's checks never run them. They start everything they need on this computer, and stop it again. **Never point them at a real address.**

| Command | Build first | What it does |
|---|---|---|
| `pnpm test:scale pages` | the shop | One copy of the shop with 1,000 shops in its settings. Visitors come at a fixed rate that rises step by step, and don't wait for each other: of 100 pages 15 home pages, 35 lists, 40 products, 10 searches. A page counts from when it should have been asked for. `COPIES=2` measures two copies |
| `pnpm test:scale products` | the shop | 50,000 to 200,000 products in one shop. Then 1,000 shops with 500 each, opened one after the other in one copy |
| `REDIS=<path of redis-server> pnpm test:scale copies` | the shop | Five copies of the shop (`COPIES`). One visitor sends 350 forms, spread over all of them: with a store that the copies share, while it hangs, is gone and is back, and without one |
| `pnpm test:scale orders` | `backend/` | Notices of orders into the built back end with its worker and a real Postgres: at a steady rate, and all at once. One marketplace has 200 sellers. At the end every order, part, amount and ledger entry is counted |
| `pnpm test:scale search` | `backend/` | 500,000 offers of 1,000 stores in [the search over all stores](../architecture/SEARCH-ALL-STORES.md), typical questions alone and 20 at once, and Postgres' plan for the slowest |

Each file begins with its settings, such as `RATES` or `ORDERS`. The last two need Postgres' programs on the computer (tried with those of Debian's folder, `/usr/lib/postgresql`). They fail on a wrong count, an error, or another shop's goods on a page, and never because a computer is slow. The one exception: `pages` fails when not even its first step passes.

## Results

**VERIFIED** on 28 December 2026, code of the shop and the back end as in commit `1ab76d8`, and the rows with 1,000 shops visited again with the pull request that added this page, Node 22.24, 4 cores of an Intel Xeon at 2.10 GHz, 16 GB. Other work on the computer took about 0.1 core. The asking program and the pretend Medusa ran on the same 4 cores.

| Target | Measured | Calculated from it | Reached? |
|---|---|---|---|
| 500 pages a second | One copy: **35 a second**, in both tries. At 40 it passed in one of two tries, at 45 not. Repeated on the same day: 30 passed in all five tries, 35 in two of four. Two copies: 65 a second, and 70 in neither of two tries. 42 to 47 ms of processor time for a page | About 15 copies and 21 to 23 cores for the pages alone, without Medusa, and with nothing to spare | **Not on one computer like this.** More copies help: two made nearly twice as much. More than two were not tried |
| 1,000 stores | All 1,000 in the settings of every test. With 50 of them visited, as above. With all of them visited, one copy with the image's memory made 10 pages a second, not 20 (97 ms of processor time for a page, because lists are read again). With 2,500 MB, before this change: 20, not 30 | | **Yes** |
| 500,000 products over 1,000 shops | One copy with the image's memory (256 MB for its own objects) showed the list of all 1,000 shops, one after the other, and never took more than 339 MB. The first page of a shop took 0.2 seconds. It keeps about 58,000 products and reads the others again when somebody asks. To keep all 500,000 a copy needs 2,500 MB and takes 2.0 GB | | **Yes** |
| 500,000 products in one shop | The list takes 1.4 GB. Reading it takes 18 to 22 seconds and 2,500 questions to Medusa. A page of all products is quick once it was made, a search takes 0.4 seconds | | **No,** because of the memory. See below |
| 20,000 orders in an hour | All 20,000 in **12 minutes** (706 s) with two workers, 28 a second, every count exact. One worker: 49 a second (1,000 orders). At a steady 5.6 a second one worker was done with an order after 0.7 seconds, 95% within 1.4. With a Medusa that takes 150 ms for an answer, one worker made 16 a second and two made 30. Measured again with [the change below](#orders); before it 24 minutes | | **Yes**, also with a slow Medusa |
| One store with 200 sellers | Orders of two sellers each, and one order with goods of all 200. No order was lost or doubled, also when a notice came twice | | **Yes** |
| Limits that hold over all copies (measured with the pull request that added `LIMITS_URL`) | A visitor may send 60 forms a minute. Of 350, spread over five copies, **60** got through, also with 100 at the same moment. While the store hung or was gone, 300 got through (60 in each copy) and no page failed. The longest anybody waited because the store hung was 0.22 seconds. When it was back: 60 again | | **Yes** |
| Search over 500,000 offers | A usual word 33 to 44 ms, the most common one 206, ten words 395. With 20 people asking at once: 67 mixed answers a second, 95% within 0.7 seconds | | **Yes** for usual words |

"Passed" for pages means: 95 of 100 visitors had their page within a second and nothing went wrong. Visitors whom the shop [asked to come back in a moment](../runbooks/HOSTING.md#too-many-requests) count as not served.

### Pages

One run each, with the image's memory, 50 of the shops visited, and three in ten visitors new.

| Pages a second | Copies | Served within a second | Middle / 95% / 99%, ms | Turned away | Memory of a copy, MB |
|---|---|---|---|---|---|
| 20 | 1 | 100% | 81 / 124 / 148 | 0 of 300 | 322 |
| 30 | 1 | 100% | 87 / 183 / 282 | 0 of 450 | 339 |
| 35 | 1 | 99.4% | 89 / 221 / 286 | 3 of 525 | 329 |
| 45 | 1 | 84.3% | 192 / 600 / 745 | 106 of 675 | 347 |
| 65 | 2 | 96.3% | 135 / 401 / 482 | 36 of 975 | 338 each |
| 70 | 2 | 89.7% | 173 / 450 / 590 | 108 of 1,050 | 347 each |

A copy with more memory for its own objects spends less time on tidying up: at 30 pages a second, a page took 41 to 44 ms of processor time with 256 MB, 37 to 39 with 512 and 33 to 36 with 1,024 (each tried twice). The highest rate stayed about the same.

### Many products in one shop

Times in ms, without drawing the page. In a copy of the shop, one with 10,000 products passed at 10 pages a second and not at 20, one with 20,000 at 5 and not at 10, and one with 50,000 (and 1,024 MB) at 2 and not at 4.

| Products | Memory of the list, MB | Reading it, s | All products, by name | One category | Search, one common word |
|---|---|---|---|---|---|
| 10,000 | 28 | 0.4 | under 1 | under 1 | 14 |
| 50,000 | 137 | 2.1 | under 1 | under 1 | 36 |
| 100,000 | 275 | 4.6 | under 1 | under 1 | 80 |
| 200,000 | 549 | 8.3 | under 1 | under 1 | 137 |
| 500,000 | 1,377 | 22.3 | under 1 | under 1 | 404 |

Measured again on 28 December 2026 after a repair: before it, each page view sorted and counted all products anew, 174 ms at 50,000 and 3,290 at 500,000. The first page after each reading still does ([those times](../architecture/PHONES-SPEED-PICTURES.md#with-many-products)). 1,000 shops with 500 products each still fit in one copy: 341 MB at most. How many pages a second a copy with one large shop makes was measured only before the repair, and those are the numbers above the table.

**How much a copy keeps:** `src/lib/keep.ts` gives lists and products half of what the process may use for its own objects, counted in products, and lets go first what nobody asked for longest. Since the filter by size and colour (28 December), a product in a list takes about 3.4 KB instead of 2.7, so a copy with 256 MB keeps about a fifth fewer products than the 58,000 above. That number is worked out from `pnpm test:scale`; the test with 1,000 shops was not run again. More memory for a copy means fewer questions to Medusa, and nothing else has to be set.

**Where it stops:** `src/lib/catalogue.ts` keeps every product of a visited shop in the memory of each copy. It sorts and counts them once for each reading, while everybody else waits. That is quick up to about 50,000 products in a shop, and nothing is built for more until such a shop is planned ([more on this](../architecture/PHONES-SPEED-PICTURES.md#with-many-products)).

### Orders

Measured again on 28 December 2026 on the same kind of computer, after [stores began to take turns](../architecture/BACK-END.md) (PR 377).

| | Before | Now |
|---|---|---|
| 20,000 orders at once, two workers | 24 minutes | under 10 minutes; 12 since later work of the same day gives each order [two more jobs](../architecture/BACK-END.md) |
| One worker, Medusa takes 30 ms / 150 ms | 8.9 / 2.8 orders a second | 49 / 16 |
| One order of another store, told of last | waited until the end like the rest | 1 to 2 seconds |
| Questions to Medusa for an order | two or three | one |

- **An order's money no longer comes last.** Orders reach the ledger while others still wait.
- **What limits it now** is still waiting for Medusa when it is slow, and otherwise the computer: the workers used 15 ms of processor time for an order, Postgres 46. The four cores were shared with the test itself.
- The back end took in about 1,000 notices a second.

### Buying, with the real Medusa

**VERIFIED** on 31 December 2026: the built shop and CETECH Medusa's own code (`c72c2a7`, production build) with a real Postgres 16 and Redis, all on 4 cores, with seven practice products. Old and new shop code one after the other on the same computer. The targets are [the pass marks for buying](../plan/PASS-MARKS.md).

**Several buyers at once.** Each opens two products, adds both, and goes through basket, address and delivery to the payment page, thinking about 2 seconds between steps, for 40 seconds. Only the server's part, without a phone or a network. Milliseconds: the middle, and three in four.

| Step | 10 buyers, before | 10, now | 25 buyers, before | 25, now | 25, now, three Medusa processes (two tries) |
|---|---|---|---|---|---|
| Add to basket | 400 / 603 | 237 / 428 | 1,869 / 2,843 | 496 / 1,693 | 284 / 402 and 200 / 248 |
| Basket page | 148 / 186 | 161 / 322 | 326 / 745 | 480 / 707 | 148 / 206 and 122 / 147 |
| Checkout page | 68 / 79 | 77 / 104 | 258 / 318 | 221 / 348 | 65 / 98 and 56 / 68 |
| After the address, to the next page | 510 / 1,282 | 630 / 1,145 | 2,293 / 3,828 | **2,648 / 3,629** | 428 / 617 and 418 / 708 |
| After the delivery, to the next page | 839 / 1,717 | 971 / 1,236 | 2,649 / 4,741 | **3,323 / 3,719** | 530 / 698 and 519 / 707 |

- **What limits it is Medusa, not the shop.** One Medusa process works on one processor core, and each change to a basket keeps it busy for 0.1 to 0.2 seconds. More buyers wait in one line. Postgres had nothing to do and the shop used a fifth of a core. A profile of Medusa shows no single slow place.
- **What our shop could do, it does now:** it asks less. That helps "Add to basket" a lot, and the steps of the checkout only with few buyers: with 25 they are as slow as before.
- **More Medusa processes help all of it.** With three (`medusa start --cluster 3`) the old shop code also kept to the targets with 25 buyers. **Don't use that option on a server:** Medusa's team found that in 2.24.3 a stop never reaches its processes. They built their own way, two processes on each server: M20 in [the requests](../plan/REQUESTS-TO-TEAMS.md).
- One earlier try with three processes, while the computer was busy with something else, was three to four times slower and had one fault that nobody looked into. It did not come back in three more tries.

**One buyer on a slowed phone** (processor 4 times slower, 1.6 Mbit/s, 150 ms), the middle of five, from pressing the button:

| Step | Before | Now |
|---|---|---|
| First product into the basket, until it is shown | 887 ms | 504 ms |
| Second product | 845 | 589 |
| Main content of the product, basket and checkout page | 816, 348, 320 | 804, 328, 304 |

**On the staging server.** **VERIFIED** on 1 January 2027, 08:24 to 08:30 UTC, shop release `1fc26607`, one Medusa process, with the yes of Medusa's team. Each time holds the way there and back: a product page alone took about 190 ms, and about 20 on our own computer without that way.

| Step | One buyer on a slowed phone, middle of four | 2 buyers, middle / three in four | 5 buyers | 10 buyers |
|---|---|---|---|---|
| Add to basket | 862 ms, a second product 880 | 492 / 541 | 594 / 662 | 477 / 498 |
| Basket page | 616 | 551 / 557 | 570 / 586 | 502 / 604 |
| Checkout page | 452 | 375 / 1,017 | 378 / 393 | 363 / 385 |
| After the address | 1,327 | 1,118 / 1,479 | 1,398 / 1,450 | 1,143 / 1,452 |
| After the delivery | 1,092 | 1,088 / 1,144 | 1,071 / 1,117 | 1,016 / 1,078 |

- **Every step kept to its target,** and nothing was refused or failed. The slowest of all took 1.7 seconds. The steps after the address and the delivery are a little over "about 1 second".
- **The product page has little to spare.** On the slowed phone, with nothing kept from an earlier visit, its main content took 1.9 to 2.4 seconds for three products with a photograph, one visit each, and 2.2 to 2.7 (middle 2.4) for one without. The limit is 2.5. Repaired the same day and measured on a test computer only, where it took a third off with a photograph and more without ([the numbers](../architecture/PHONES-SPEED-PICTURES.md#pictures)). **On staging with the repair** (**VERIFIED** on 2 January 2027, about 08:25 UTC, release `21e40d3f`): the product without a photograph took 0.8 seconds, middle of four visits (0.8 to 1.3, the first being the slowest), with the page's other pictures blocked. Three pages with a photograph now ask for the 800 copy, on a usual and a sharper phone. How long that photograph takes there was not measured, so that nothing is fetched from the live site.
- **It was a gentle test:** 20 passes to the payment page in all. Ten buyers thought 5.5 seconds between steps, because the shop takes 60 forms a minute from one address. So it says nothing about 25 buyers.

### Search over all stores

500,000 offers came in within 52 to 57 seconds through the back end's own address, and the database had 628 MB. Three things to know:

- **Right after the first filling** the most common word took 11 seconds, until Postgres had counted the small table of countries. The back end now has them counted at once (`search.count_anew()`), and the same word took 0.33 seconds in [another measurement](../architecture/SEARCH-ALL-STORES.md#why-postgres-and-no-search-engine).
- The made-up words are few, about 1,000, so a slip of the finger is easier to understand here than in a real shop.
- The slowest question that a page asks has ten words. Postgres' plan shows why: 53,000 offers have one of them, and all are read, sorted and counted to show 24.

## Not tested

- A server with more than ten buyers, pictures and files. The real Medusa only for [buying](#buying-with-the-real-medusa), and there not the start of a payment with several buyers.
- More than two copies of the shop, or more than three workers.
- A steady rate for longer than a minute.
- Orders that customers place through the checkout at this rate. These tests begin with Medusa's notice.
- The links from Medusa's products to sellers are written into the database by the test, because no function makes them yet.
