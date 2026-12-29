# The shop's own search

How the shop finds products for what a customer types, how staff teach it words that mean the same, and what a customer sees when nothing is found. Being found by Google is another subject: [search engines](SEARCH-AND-AI.md). **VERIFIED** against the code and its tests on 25 December 2026.

## What it finds

The shop looks through its own list of products (`src/lib/find.ts`), and Medusa looks through the descriptions. In the shop's list, for each word typed:

| Order | What counts | Example |
|---|---|---|
| 1 | The product's code, whole | "ley20" finds LEY-20 |
| 2 | The word itself, one or many, the start of a word, a part of a word. In the name and brand it counts more than in the facts and categories | "hammers" finds "Hammer" |
| 3 | A small slip, only when nobody sells anything by the word as typed | "hamer" finds "Hammer" |
| 4 | A word that means the same, from the shop's record | "spanner" finds "Wrench" |

- In the shop's list, products that need number 4 come after all those that don't. Products that Medusa finds only by their description come last.
- Suggestions while typing use the same search. Quick order reads each line of a pasted list with the same search, without number 4, and the customer confirms what it found.
- When no product has every word, the shop shows the closest and says so.

"Hamer" and "hammer" both found nothing on staging on 25 December 2026, because none of its products is a hammer or a wrench. The search itself was right.

## Words that mean the same

They are a setting, `search.synonyms` in the shop's record (`src/settings/search.ts`):

```json
"search": { "synonyms": [["spanner", "wrench"], ["cutting disc", "cutting wheel", "cut off wheel"]] }
```

- Each group holds 2 to 12 words or short phrases that mean the same. Every one finds all the others. At most 500 groups.
- Capitals, accents, dashes, and one or many don't matter. A slip in a typed word is forgiven here too.
- A phrase counts only as a whole, in its order: "cutting disc" finds "cut-off wheel", "cutting" alone doesn't.
- The other word must stand whole in the product: "faucet" finds "Garden Tap", never "Masking Tape".
- **Leave out words that are only alike.** Pincers aren't pliers. A word with two meanings brings both: "flashlight" also finds a gas torch, below the real ones.
- Staff change the list in the dashboard, under Words and links, one line for each group. A publisher may publish it. A shop without any group there keeps the list of the server's file.
- A list from the PIM can take its place: the shape is only a list of lists.

**Store staff should confirm the list.** The first one in `config/cetech.json` holds general English words. It has no Ghanaian trade words, because nobody has confirmed any: ask the people at the counter which names customers use, and add them. Two questions to start with: is "filing machine" used for an angle grinder, and "plaster" for wall plaster or for a first-aid plaster? Every record in `config/cetech-staging.json` holds the same list, and a test checks that.

## When nothing is found

The page shows, in this order:

1. "Did you mean", with up to three searches that do find something. It forgives more than the search, such as a wrong first letter, so it only asks. It guesses nothing for more than five words.
2. The first categories, and all products.
3. "Ask on WhatsApp" with the words already in the message, when the record has a number, and the page "contact" when the shop has one.
4. The newest products.

## What people searched for and didn't find

The dashboard shows it, once the shop is measured (`measure`, off for every shop). [Measuring](MEASURING.md) says what is kept, what is dropped, and how to switch it on. A search that finds something by a word that means the same isn't counted as empty.

## Speed

Measured on 25 December 2026 with 4,000 made-up products and about 6,000 different words, one search on one busy test machine, middle of 60 runs, three times, beside the search of `main` that day:

| Search | Before | Now, with the 38 groups |
|---|---|---|
| "hammer" | 4.4 ms | 3.8 ms |
| "hamer" | 7.0 ms | 5.5 ms |
| "spanner" | 6.4 ms (found nothing) | 6.4 ms (finds the wrenches) |
| Six words | 31 ms | 21 ms |

A longer list costs little for a usual search. The worst we could make: ten typed words, each group with one phrase of them and eleven phrases of two words that many products have. Middle of 9 runs, three times:

| Groups of 12 phrases | Before (one run) | Now |
|---|---|---|
| None, only the ten words | | 26 to 35 ms |
| 50 | 2.1 to 2.4 seconds | 56 to 58 ms |
| 500, the most a record may hold | not measured | 106 to 128 ms |

The other phrases are looked up in a ready list of which products have a word, kept beside the list of products, so they cost no second look at every word. "Did you mean" adds about 10 ms for one word, only when nothing was found, and up to 30 ms for several.
