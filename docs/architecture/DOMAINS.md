# Brands' own domains

A brand's owner brings a domain such as `www.brand.com` to a shop in the dashboard, without a release and without the platform owner. Code: `dashboard/src/domains.ts` (what people may do), `dashboard/src/domain-steps.ts` (what happens by itself), `dashboard/src/hosts.ts`, `dashboard/src/proof.ts`, `dashboard/src/cloudflare.ts`.

**State: built, tested with a pretend DNS and a pretend Cloudflare. Not deployed. Never tried with a real domain or a real Cloudflare zone.** Without the settings below, a shop's address works as before.

## The way of a domain

| Status | What it means | What moves it on |
|---|---|---|
| Waiting for the proof | The brand must add a TXT record | The record is seen |
| Proven | The name belongs to this shop here | Cloudflare is asked for a certificate. While that service is off, the platform owner sets up the route and marks the domain as working |
| Waiting for the secure connection | The brand must point the domain here with a CNAME record | Cloudflare says that the hostname and its certificate are both `active` |
| In use | Visitors reach the shop there. The brand's owner may now choose it as the shop's address | |
| Not working | No proof for 30 days, or the proof was gone for 7 days | The record is back: looked for once a day, and by "Check now" |
| Removed | Kept as a note | Add it again |

The dashboard looks after all domains every 3 minutes, one dashboard at a time (a lock in the database that ends with its connection). A new domain is looked up each time, others every hour. "Check now" works once in 15 seconds for a domain.

## Who may do what

Whoever has the permission `domains.manage` in the shop, and the platform owner, add, check, choose and remove. People who work on the shop's content may look. Order staff and other brands' staff see nothing. Nobody can write a status, a token or a proof through the API: a domain can only be added, and each button is checked on the server.

## The proof

- `_shop-verify.<domain>` holds `shop-verify=<token>`. The token is random and new for each domain in each shop, so one shop's proof never counts for another.
- Adding a name reserves nothing. Two brands may add the same one, and the first to prove it gets it. The database itself allows one proven owner for a name. It is free again when that shop removes it or loses it.
- Only a certain answer, "there is no such record", counts as gone. A timeout or a broken DNS server never does. The brand is warned in the dashboard for 7 days before the domain goes out of use. Customers of a shop that uses [the platform's sign-in door](SIGN-IN.md#the-door-for-shops-on-any-domain) can't sign in there from the moment the record is gone, because somebody else may hold the domain now.
- The lookup asks public DNS servers. `DNS_SERVERS` names others, for a server that may not reach them.
- Numbers, inner names, and the platform's own addresses with everything below them are refused: `PLATFORM_DOMAIN`, `PLATFORM_TARGET`, the addresses of the dashboard, the preview and AccessLobby, and those in the file named by `IMPORT_FILE`.

## What the shop is told

With a main domain in use, the record gets `publicOrigin` = that domain, `hosts` = all the shop's domains in use, and `formerHosts` = the addresses it had, which send visitors on. `publicPath` stays as set. `edgeKeyEnv` is left out, because no website in front adds a key there: with it, the shop would redirect every visitor to the same page for ever.

- **A shop that is in the server's file must be named in `SETTINGS_MAY_SELL` before it gets a main domain,** if its record names an `edgeKeyEnv`. Otherwise the shop's server keeps the file's key and such a redirect starts.
- Without a main domain nothing moves. The shop's working domains lead to its address.
- When the main domain stops working, the shop goes back to the address under Address by itself. No other shop can take that address meanwhile.
- Choosing a main domain goes through the same check as a publish (`check` in `dashboard/src/publish.ts`). For the brand's owner, that check leaves out only the four fields named here. Everything else that belongs to the platform owner still stops it.

## An address the platform owner types

Under Address, a new host name is published only when it is in the server's file, below `PLATFORM_DOMAIN`, proven by this shop, or was public for this shop before. For anything else the platform owner ticks "I checked that this address is ours". The tick is taken off after each publish, so it never covers an address that somebody types later. A name that another shop has proven is refused, tick or not. When the address changes and the path stays, the old one is kept under "Earlier host names" and sends visitors on.

We chose the tick over a flat refusal because some addresses are ours and can't be proven here: a website in front, a test server.

## Addresses from the platform

With `PLATFORM_DOMAIN=shops.example.com`, a new shop `blue-door` has `https://blue-door.shops.example.com` at once, also a copy of another shop. It follows the short name until the shop has been public. Names such as `admin` and `www` get none. DNS, a certificate and a route for `*.shops.example.com` must exist first: that is server work, once.

## Switching it on

| Setting of the dashboard | What |
|---|---|
| `PLATFORM_DOMAIN` | Addresses from the platform. Works without the rest |
| `PLATFORM_TARGET` | The name that brands' CNAME records point to, such as `customers.example.com` |
| `CLOUDFLARE_ZONE_ID`, `CLOUDFLARE_API_TOKEN` | The platform's zone, and a token for that zone alone with "SSL and Certificates: Edit" and no other right. Only the owner types it |
| `DNS_SERVERS` | Optional: other DNS servers to ask, with commas |
| `DOMAIN_SECONDS` | Optional: seconds between rounds, 180 when empty. `0` switches them off |

1. In the platform's Cloudflare zone, switch on Cloudflare for SaaS. Make a proxied record for the shop's server and set it as the fallback origin. Make `PLATFORM_TARGET` a proxied CNAME to it. Cloudflare says not to use the zone's own name as a custom hostname.
2. Let Cloudflare add the header `x-platform-key` to these requests, and let the server's router send requests with it to the shop. Never use a catch-all: the router is shared.
3. Type the settings, then try one domain of our own from start to end, removing included.

Nothing here changes what brands add later: Cloudflare settings can come after the first domains are proven.

## What Cloudflare's documentation says

Read on 25 December 2026.

| Question | Answer | Source |
|---|---|---|
| Which Host header reaches our server? | The brand's own domain. Cloudflare "will not alter the Host header by default" | [Connection details](https://developers.cloudflare.com/cloudflare-for-platforms/cloudflare-for-saas/reference/connection-details/) |
| Which SNI? | With a fallback origin, the same as the Host header: the brand's domain. With a custom origin, that origin's name. So we use the fallback origin and send no `custom_origin_server` | the same page |
| Which calls? | `POST`, `GET`, `PATCH` and `DELETE` on `/zones/{zone_id}/custom_hostnames`. Ready when `status` and `ssl.status` are both `active` | [API](https://developers.cloudflare.com/api/resources/custom_hostnames/), [getting started](https://developers.cloudflare.com/cloudflare-for-platforms/cloudflare-for-saas/start/getting-started/) |
| How is the certificate checked? | We use `http`: Cloudflare answers the check itself once the domain points to it, also at a renewal, and the brand adds no more records. The price: a few minutes without a secure connection when a brand moves a domain that is in use. `txt` avoids that but asks for another record. If the domain points here only later, the check must be started again with `PATCH`; the dashboard does that once an hour | [Validate certificates](https://developers.cloudflare.com/cloudflare-for-platforms/cloudflare-for-saas/security/certificate-management/issue-and-validate/validate-certificates/) |
| Can `brand.com` be used? | Not with an A record: apex proxying is a paid add-on of the Enterprise plan. A brand uses `www`, or a DNS service that can point a bare domain (CNAME flattening, ALIAS, ANAME). The form says so | [Plans](https://developers.cloudflare.com/cloudflare-for-platforms/cloudflare-for-saas/plans/) |
| How many? | 100 hostnames are included on the Free, Pro and Business plans, then 0.10 US dollars for each | the same page |

UNKNOWN: which certificate our server must show for "Full (strict)", since the SNI is the brand's domain and the server has no certificate for it. Step 3 above settles it. A brand's CAA record can stop a certificate; Cloudflare's reason is then in the log line `domain_waits`.

## Going back

An older dashboard doesn't know domains: it tells the shop the address under Address again, and brands' domains answer "not found" until the newer one is back. Emptying the Cloudflare settings changes nothing for domains in use.
