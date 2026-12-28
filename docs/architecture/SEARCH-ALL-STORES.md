# Search over all stores

One search over the stores of the platform, the goods of one seller, and the same thing in several stores side by side. The search inside one shop is another subject: [the shop's own search](SHOP-SEARCH.md).

**State, 28 December 2026.** The index and its answers are built in the back end (`backend/src/search/`) and tested. **No page uses it yet, and nothing fills it**, so it is empty and off everywhere. Next come the way from the shops into it, the pages, and the join with stores, sellers and offers of [the back end](BACK-END.md).

## What it keeps

A copy of what each store's own pages show to everybody: name, address, brand, picture, seller's name, price, whether it is in stock, and the words to find it by. No customer, no cost, no number of pieces. All of it can be thrown away and read again, so it needs no copy of its own.

**A store, a country and a currency.** A store's goods are kept once for each currency. A list says in which country the store sells in which currency. Where a store has two price regions with one currency, the first one read counts, and the product's own page has the last word.

## How it is filled

1. A shop's server names the stores it carries and asks which of them need reading (`search/turn`). Each store is given to one server at a time, for 15 minutes at most.
2. It hands over the goods in pieces (`search/goods`), at most 200 at a time. A product that didn't change isn't written again.
3. It says that it is done (`search/done`). Only then does what is no longer sold go, so a reading that stops half way loses nothing.

A store is read again after 10 minutes (`SEARCH_SECONDS`). One that nobody reads for 14 days is removed.

## What it answers

- **Only the stores that the asking page may name.** The page sends their names with each question, so a store that closes, or no longer wants to be found, is gone at once.
- **The same thing in several stores is one line,** with the number of stores that have it. It shows the one that can be bought now, then the cheapest in the page's own currency. The same thing means the same product number in Medusa, never a similar name. Offers of several sellers join here once the area `catalogue` says that their match is proven.
- **Two currencies are never compared.** A filter on the price leaves other currencies out, and a list ordered by price puts them last.
- **What can't be bought now comes last,** as in the shop's own search.
- **Words** are split, and a slip is forgiven, by the same rules as in the shop's own search. The rules stand twice, in `src/lib/find.ts` and `backend/src/search/words.ts`, because the two are separate apps. `backend/tests/search.test.ts` compares them.
- Unlike the shop's own search, it doesn't find a part in the middle of a word: "berry" doesn't find "Blackberry".

## Why Postgres and no search engine

**VERIFIED** on 28 December 2026 with 500,000 made-up offers in 1,000 stores, on a machine with 4 processor cores that did nothing else. The words were spread unevenly, as real ones are.

| Search | Middle of 15 | Slowest |
|---|---|---|
| A usual word | 8 ms | 9 ms |
| Two of the commonest words | 19 ms | 22 ms |
| Everything in one store | 5 ms | 7 ms |
| A slip in a very common word | 154 ms | 170 ms |
| The most common word of all | 336 ms | 381 ms |
| 200 different words, 10 at a time | 193 searches a second | |

Reading all of it in took 39 seconds, and the database had 409 MB. That is enough for the opening, and it spares a server of its own. The usual argument against Postgres, that rules for each row slow the search down, doesn't count here: everything in this index is public.

**Not compared:** a search engine such as Typesense on the same goods. **Look again** when usual searches take over 300 ms, or beyond about a million offers. Only `backend/src/search/` would change.
