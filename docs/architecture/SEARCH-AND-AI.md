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
| Structured data says only what the page shows. No invented ratings, return rules or delivery times | `src/seo/structured.tsx` |

A new filter's parameter also goes in `ENDLESS` in `src/seo/files.ts`.

## Checking a running shop

`pnpm seo https://example.com/shop` reads robots.txt, the sitemaps and 60 pages, and lists what is wrong. The same checks run on every change (`pnpm test:seo`).

## When a shop opens under a path of another website

Crawlers read robots.txt only at the top of a host name, so the website's owner does this once:

1. Add the lines from `<shop>/robots.txt` to the website's own robots.txt, under `User-agent: *`.
2. Submit `<shop>/sitemap.xml` in Google Search Console and Bing Webmaster Tools.
3. Check that the website's firewall lets search and AI crawlers through to the shop.

## Moving from an old shop

`scripts/redirect-map.ts` matches the old product addresses to the new shop by SKU, then by web path, and writes a list of permanent redirects. What has no single match goes to a second list for a person. The lists stay out of this repository. The redirects are made by the website that owns the old addresses.

1. Redirect only to a page that answers 200 in a country where customers can already pay.
2. Move products in groups, the most visited last. Watch Search Console for two weeks before the most visited.
3. Go straight from the old address to the last one, never through a second redirect.
4. Keep the redirects for at least a year. Never send a missing product to the home page: Google treats that as a missing page.
5. A product whose address changes inside this shop goes in the shop's `redirects`.
