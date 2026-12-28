# Visitor statistics

How many people visit, from which country, on what device, and what they look at. The owner decided on 24 December 2026 to use one shared [Umami](https://umami.is/docs) for all the company's sites, on the company's own monitoring server. **Built. Umami runs since 24 December 2026.** The staging shop at `/intl` counts since 20:53 UTC that day; every live shop is off. **VERIFIED** on 24 December 2026 against the code, its tests and a real Umami 3.5.1 on a developer's machine. A visit to the staging shop from Ghana arrived in Umami with its pages, country and browser. A second shop on the same host name, with no `visitors` in its record, was visited too and did not appear.

It is not for money, orders, stock or profit. Those come from Medusa and ERPNext.

## How it travels

1. A page tells the shop's own server that it was looked at: `POST /visits`, from `src/visitors/count.tsx`. The browser never talks to Umami, so the security policy stays as it is and no other company's script runs in the shop.
2. The server checks the report, shortens it and passes it on to Umami's `/api/send` (`src/visitors/umami.ts`). The customer's page never waits for that.
3. Umami works out the country, region and city from the visitor's address, and doesn't store the address.

If Umami is away, the count is lost and customers notice nothing.

## What Umami is told

| Told | Never told |
|---|---|
| The page, such as `/intl/gh/en/products/<name>` | The rest of an order's, account's or newsletter link's address: only `…/order`, `…/account`, `…/newsletter` |
| The name of the other website somebody came from | The page there |
| `utm_source`, `utm_medium` and `utm_campaign` of a link | What people searched for, and advertisers' numbers for a click |
| Screen size, language of the browser, kind of browser and device | Name, email, phone, basket, order, sign-in |
| The visitor's address, for the country only | |

- No cookie, and nothing kept on the device.
- A visitor gets a new number in Umami every day, so nobody is recognised the next day. That is a setting of our monitoring server (`SALT_ROTATION: daily` in its compose file): Umami's own default is a new number every month, so another Umami needs the same setting before a privacy page may say "every day". For the same reason a month's "visitors" count a person once for each day they came.
- Somebody whose browser sends Do Not Track or Global Privacy Control is not counted.
- Drafts on the preview address are never counted. Neither is the page where people choose a country.
- Umami deletes records after 25 months. That is a setting of the monitoring server.

**These are records of single visits, not only totals.** So the privacy page must name them before a shop switches this on. A lawyer's view on each country is **UNKNOWN**.

## Switching it on

1. Umami runs. Its set-up and steps are in the repository WB-DevWorld/Monitoring-Stack, README, "Visit statistics".
2. The shop's privacy page says what is recorded, why and for how long.
3. In Umami, add a website for the shop, staging and live apart, and copy its website id. The id is not a secret.
4. In the shop server's Environment tab, add `VISITS_URL`, Umami's address, **before** the record changes: a release refuses to start without a value the record names.
5. In the shop's record in `config/`, then release:

```json
"visitors": { "urlEnv": "VISITS_URL", "websiteId": "00000000-0000-0000-0000-000000000000" }
```

6. Open two pages, and look for them in Umami under **Realtime**.

The server's file sets this. A record from the dashboard can too, for a shop in `SETTINGS_MAY_SELL` that has a page named `privacy`, and only with a variable whose name ends in `VISITS_URL` ([the rules](PUBLISHED-SETTINGS.md#what-cant-go-wrong-for-customers)).

The platform owner can set the same in the dashboard, under Connections, Visitor statistics. Left empty there, the server's file decides.

To switch it off, take the part out of the record.

## What we found out

- **Everybody can look like one visitor.** The router in front of Umami replaces `X-Forwarded-For` with the address of the server that calls. Tried on 24 December 2026: two visitors became one. So the shop sends the address in `X-Visitor-Ip`, which Umami is set to read, and doesn't count a view without an address.
- **Our own browser tests of staging are counted as visitors**, mostly from the United States. So staging's figures show that counting works, not how many people come.
- **The Worker must run in front of a live shop.** It is what says the visitor's address (`x-client-ip`). A shop with an edge key and no Worker counts nobody.
- A browser test that adds a header to every request breaks the shop's files once the offline worker runs, because the browser asks the other host for permission first. It looks as if pages stop counting.
