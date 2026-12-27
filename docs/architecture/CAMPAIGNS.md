# Campaigns

An order can say which campaign brought its customer, so that marketing is judged by orders and not by clicks. **Built, and off in every shop.** It counts no money itself. What a campaign cost is written down in the dashboard, under Sales and profit, **with the same words as in its link**, or its orders and its cost don't meet. That page is off too ([how it counts](BACK-END.md#how-the-profit-report-counts)).

## How to make a link

Add three words to any address of the shop: `?utm_source=facebook&utm_medium=paid&utm_campaign=paint_week`. Umami and most advertising tools use the same three.

| Word | Says | Examples |
|---|---|---|
| `utm_source` | Where the link stands. Without it, nothing is kept | `facebook`, `newsletter`, `flyer` |
| `utm_medium` | What kind of link it is | `paid`, `email`, `print` |
| `utm_campaign` | Which campaign | `paint_week` |

A word has 40 characters at most: letters without accents, digits, `.`, `_` and `-`. Capitals become small letters and spaces become `_`, so `Paint Week` and `paint_week` are one campaign. A word that doesn't fit is left out. **Never put a person in a link:** words with an `@` or seven digits in a row are refused, because they may be an email address or a phone number. So advertising tools must fill in a campaign's name, not its number.

An advert without these words that carries the click number of Google, Bing or TikTok counts as `google`, `bing` or `tiktok` with the medium `cpc`. The number itself belongs to one person's click and is never kept.

## How a link is followed

1. The shop keeps the three words and the time in a signed cookie of its own (`sf_<shop>_from`) for as many days as the shop says, 30 when nothing is said. **The newest campaign link counts.** A later visit without such a link changes nothing.
2. When the customer saves their address in the checkout, the basket is marked, and Medusa copies the marks to the order. A basket that is set aside while a payment page is open passes them to its copy.

| On the order (`metadata`) | Holds |
|---|---|
| `campaign_source` | The source, never empty |
| `campaign_medium`, `campaign_name` | The other two words. Missing or empty when the link didn't say |
| `campaign_at` | When the link was opened, in UTC |

An order can carry a [referral code](REFERRALS.md) as well. Whoever reports must credit an order **once**, to the newer of the two, or the same sale is counted twice.

**The marks are a hint, not proof.** Anybody can make a link with any words. An order without marks isn't "direct": it only says that no campaign link was opened in this browser in those days.

## Switch it on

1. The shop's privacy page says that the shop remembers which campaign link was opened, for how long, and that the order carries it. The owner approves the words.
2. Put `"campaigns": { "days": 30 }` in the shop's record in the server's own file. The dashboard has no field for it, and a record from there can't set it.
3. Open a link with the three words, place a test order, and look at the order's metadata in Medusa. The automatic checks do this with CETECH's Medusa and a pretend Paystack. **Not yet done on staging.**

Tests: `tests/unit/campaign.test.ts`, `tests/web/campaigns.test.ts` and `tests/real/order.test.ts`.
