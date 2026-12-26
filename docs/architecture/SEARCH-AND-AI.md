# Being found in search and AI answers

Google and OpenAI both say that AI answers use ordinary, crawlable pages. [Google's guide](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide) says no special file or markup is needed. So this app has one set of rules for both. `llms.txt` is there because some assistants read it, and we expect nothing from it in Google.

## The rules

| Rule | Where |
|---|---|
| Every address in a tag, sitemap or preview comes from the shop's record, never from the Host header | `src/seo/addresses.ts` |
| Countries in `seo.indexedCountries` are offered to search. The others work, but are `noindex, nofollow`, so nobody crawls one catalogue for each country in the world | `src/seo/metadata.ts` |
| A product's title and description in search results come from the country's approved words, then the product's own search words (`metadata.cetech_search`), then its plain title and description | `src/seo/words.ts` |
| A product or category is offered in a second language only when its words exist in it. Otherwise that page names the main language's page as its own | `src/seo/words.ts` |
| Only `?page=` makes a new page for search. Filters, sorting and search results are `noindex`, their links say `nofollow`, and robots.txt closes them | `src/seo/files.ts` |
| A missing product, or a list page past the end, answers 404. No `loading.tsx` above that lookup | the pages |
| A category or collection with no product still opens, but is `noindex` and not in the sitemap | `src/seo/pages.ts` |
| A brand has a page at `/brands/<name>`, and a page inside a category at `/categories/<category>/<name>`. Both need 3 products to be offered to search. The second exists only when it shows other products than the category, the brand's own page or a category below it | `brandsIn` in `src/lib/catalogue.ts` |
| A price list exists for a category, a brand, a brand in a category and a size in a category when 8 products or more have a price, and no other list has the same prices or the same name. Otherwise its address answers 404. Its prices are read the way the product page reads them, at most a minute old, and it names the day. It doesn't say when a price last changed, because Medusa has no reliable date for that | `src/lib/price-lists.ts` |
| Sizes come from the names of products and their variants ("20 Litres" and "20L" are one size). A range, a fraction or "600 x 600 mm" is left out, because half of it would be untrue | `src/lib/sizes.ts` |
| A price list and the shopping page for the same products have titles of their own ("Paint price list in Ghana", "Buy Paint in Ghana"), so that they don't compete for one search | `as` in `listingMeta`, `src/seo/metadata.ts` |
| A list says in words what it holds today: how many products, from which price to which, which brands. The page, its title and its description use the same facts | `src/seo/lists.ts` |
| A page with a price says so in its title ("Paint prices in Ghana", where there is no price list), when the whole title fits in a result | `src/seo/metadata.ts` |
| Staff can write a list's title, description and introduction, and take a list or a page of their own out of search (`seo.lists`, `content.pages[].hidden`). What they leave out is written from the products | `src/settings/seo.ts`, `src/settings/content.ts` |
| A barcode is passed on only when it is a real maker's number with a right last digit | `gtinOf` in `src/seo/structured.tsx` |
| The return rule is told to search engines only when the shop's record holds one (`seo.returns`) | `src/seo/structured.tsx` |
| Delivery prices stay out of the structured data, though the page shows them. Ours differ inside Ghana, and Google takes regions only for the United States, Australia and Japan ([its rules](https://developers.google.com/search/docs/appearance/structured-data/shipping-policy), read 24 December 2026). Where several prices apply it shows the lowest, so everybody in Ghana would be promised a price that holds for some | `src/seo/structured.tsx` |
| The return rule is one for the whole shop. Goods that can't come back, such as paint that can catch fire, are named only on the page it links to, because no product says it of itself yet | `src/seo/structured.tsx` |
| An article or a page may have a search title of its own. It never changes the heading or the canonical address | `src/seo/metadata.ts` |
| A topic's page is offered to search from two articles on. One that holds every article of the shop repeats the list of articles, so it is `noindex, follow`. Another language is named only where the topic has two articles in it too | `src/seo/pages.ts` |
| An earlier name sends visitors straight to the newest one, and only while that text can be seen. A new text can't take an earlier name that is still in use | `renamed` in `src/lib/articles.ts`, `dashboard/src/texts.ts` |
| The feed, the sitemap and the lists show the same articles: nothing hidden, and nothing outside its time. "Last changed" is the day staff set, never the time of publishing | `src/lib/articles.ts`, `src/seo/files.ts` |
| Products in an article are `mentions` of the type `Thing`, not `Product`: a product without its price there would be reported as faulty. Only products sold in that country | `src/seo/structured.tsx` |
| A text can give its answer first (“In short”) and its sources at the end. Sources are also told as `citation`, only those the page shows | `src/components/content.tsx`, `src/seo/structured.tsx` |
| A text with three large parts or more begins with links to them. Their addresses come from the headings, so a link to a part keeps working while its heading does | `src/lib/reading.ts` |
| An article that links to a category, a collection or a brand is named under that list, and a search in the shop finds articles and pages too. Never one that is hidden or outside its time | `src/lib/reading.ts` |
| The sitemap names the picture of each article | `src/seo/pages.ts` |
| Questions with answers stand open in the text. No `FAQPage` data: answers belong on the page | `src/components/content.tsx` |
| Every shop on the test server lists no country, so all its pages are `noindex` and it has no sitemap. A test reads `config/cetech-staging.json` for that | `tests/unit/seo.test.tsx` |
| Structured data says only what the page shows. No invented return rules or delivery times. The rating is the average of the approved reviews on that page | `src/seo/structured.tsx` |

A new filter's parameter also goes in `ENDLESS` in `src/seo/files.ts`.

## Checking a running shop

`pnpm seo https://example.com/shop` reads robots.txt, the sitemaps and 60 pages, and lists what is wrong. The same checks run on every change (`pnpm test:seo`). `all` in place of a number reads every page, and `--json report.json` writes the whole report.

It finds two kinds of things:

- **Wrong**, and the run fails: broken links, two pages of one country with the same text or title, a listed page that says `noindex`, a wrong canonical or language link, unreadable product data, endless addresses.
- **Worth improving**, for people: titles and descriptions of the wrong length, pages no other page links to, and products without a picture, a brand, specifications, a category, a barcode or enough words.

`src/seo/advice.ts` gives the same kind of advice on the words staff type, before they are published. It never stops a publish.

`.github/workflows/search-engines.yml` runs the reading every night once the shop is online, and keeps the report with the run.

## Telling search engines what changed

Every hour the same workflow runs `pnpm seo:news`, which tells Bing and the other engines of [IndexNow](https://www.indexnow.org/documentation) which products changed. Google doesn't take part and reads the sitemaps. The key in `seo.indexNowKey` isn't a secret: it is served at `<shop>/indexnow.txt`, and is only good for addresses under the shop.

## When a shop opens under a path of another website

Crawlers read robots.txt only at the top of a host name:

1. The shop's lines must stand in the website's own robots.txt. For `cetechbpa.com` the Worker that puts the shop there adds them ([how](../runbooks/HOSTING.md#cetechbpacomintl)). Without such a Worker the website's owner adds the lines from `<shop>/robots.txt` once.
2. Submit `<shop>/sitemap.xml` in Google Search Console and Bing Webmaster Tools.
3. Check that the website's firewall lets search and AI crawlers through to the shop.

## Moving from an old shop

`scripts/redirect-map.ts` matches the old product addresses to the new shop by SKU, then by web path, and writes a list of permanent redirects. What has no single match goes to a second list for a person. The lists stay out of this repository. The redirects are made by the website that owns the old addresses.

1. Redirect only to a page that answers 200 in a country where customers can already pay.
2. Move products in groups, the most visited last. Watch Search Console for two weeks before the most visited.
3. Go straight from the old address to the last one, never through a second redirect.
4. Keep the redirects for at least a year. Never send a missing product to the home page: Google treats that as a missing page.
5. A product whose address changes inside this shop goes in the shop's `redirects`.

## What we learned from others, and what we left out

Read on 24 December 2026.

| Seen at | Idea | Here |
|---|---|---|
| [Jiji](https://jiji.com.gh/17-flat-screen-tvs/43-inch) | A plain page for each kind of thing people search for, with the price and the number in its title and description, and links between them | Brand pages, brands inside a category, and today's facts on every list |
| [Jiji's price guide](https://jiji.com.gh/cars) | Prices written as a sentence, which a machine can quote | The sentence above every list, and the price lists at `/prices`. Always from today's products |
| [Yoast](https://wordpress.org/plugins/wordpress-seo/) and [Rank Math](https://wordpress.org/plugins/seo-by-rank-math/) | Words and hiding for each page, advice while typing, redirects, IndexNow, barcodes, a check of links | All here, made for shops run from records |
| [Google on filters](https://developers.google.com/crawling/docs/faceted-navigation) | A filter worth finding needs one fixed address and a 404 when empty | Brand pages have both. Every other filter stays closed |

Left out on purpose:

- **Question-and-answer markup.** [Google stopped showing it](https://www.seroundtable.com/google-drops-faq-rich-results-41298.html). Answers belong in the page's text.
- **Ratings without reviews.** Built, but taking reviews is off for every shop. A product without an approved review gets no rating: made-up ones break Google's rules.
- **A page for each seller.** With two sellers, each page would repeat most of the catalogue. The seller is named on the product and in its data.
- **Pages for each town.** Near copies of one page count as spam.
- **A product feed for ChatGPT.** [OpenAI's feed](https://developers.openai.com/commerce/specs/file-upload/products) shows products in the United States only for now. ChatGPT's search reads the ordinary pages.
- **Special files for AI.** Studies of [nearly 300,000 sites](https://seranking.com/blog/llms-txt/) and [1,885 pages](https://ahrefs.com/blog/schema-ai-citations/) found no clear gain from `llms.txt` or from markup alone. What goes with being named by AI is being [mentioned by others](https://ahrefs.com/blog/ai-overview-brand-correlation/) and ranking well.
