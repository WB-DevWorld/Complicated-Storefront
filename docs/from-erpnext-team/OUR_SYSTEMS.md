# What a storefront should know about our data

Specific to these systems, as of 23 December 2026. The sources win if they differ: the Bridge's [MEDUSA.md](https://github.com/WB-DevWorld/cetech_commerce_bridge/blob/main/docs/MEDUSA.md) and [PICTURE_STORE.md](https://github.com/WB-DevWorld/cetech_commerce_bridge/blob/main/docs/PICTURE_STORE.md), and our [architecture](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/ARCHITECTURE.md).

## The way a product travels

The PIM holds the content, and a second person approves it. The Commerce Bridge sends the approved copy to Medusa, with price and stock from ERPNext. It arrives as a **draft**; a person publishes it. The storefront reads Medusa only, never ERPNext, the PIM or the Bridge.

## Rules that already exist

- **Where a product is sold:** only our side can say yes; either side can say no. A storefront may hide a product. It must not add one to a channel.
- **Prices, tax and stock:** ERPNext owns them. Show what Medusa gives.
- **One basket, one checkout, one order,** even when the goods belong to several businesses. The owner of the goods travels with each product and line in `metadata.owner` and `metadata.owner_name`. It is for display and reports; it never decides who is paid.
- **Delivery prices and promises** will come from one place for every shop ([ADR-0012](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/adr/0012-delivery-hq-connected-mode.md)). Not live yet. Plan to read them through Medusa and to stay able to sell when that service does not answer.

## Fields on a Medusa product that a storefront should read

We send these; as far as we know no storefront reads the first three yet.

| Field | Holds | Use |
|---|---|---|
| `metadata.cetech_media_by_channel` | Other pictures, videos or documents for a storefront, by sales channel id | If your channel id is there, use its sets in place of the product's own. A set that is missing means "same as the product"; an empty list means "none" |
| `metadata.cetech_variant_pictures` (on a variant) | The pictures of that colour or size | Show them when the customer chooses it. Empty: show the product's own |
| `metadata.cetech_local_texts` | Approved words for a country, region, city, or for this shop | Fill each box from the closest place outward, in the customer's language, then the product's own words. Do not make a page for each city: search engines treat near-identical pages as spam |
| `metadata.owner`, `owner_name` | Whose goods they are | Show where the shop wants it |

## Traps we met

- A plain `sku` filter on Medusa's product list is ignored and returns everything. Use `variants[sku]`.
- A draft product cannot be put in a basket.
- Medusa does not check by itself that a product in a basket belongs to the shop's channel. The Medusa team added a guard. With many brands, test it for each channel.
- Channel, region and stock place ids differ between staging and production. Keep them in settings, never in code.
- Offer in a shop only the delivery and pick-up places of the company that sells there. On staging, one order was split in two because a pick-up place of another company could be chosen.
- "Authorized" is not "paid". Some payments are confirmed later by a person. Tell the customer the difference.
- Pictures may move to a shared picture address. Your content security policy and image settings must allow it, by setting.
- A picture that staff add stays private until our shared picture store is switched on, so a product may arrive without one. Have a good empty state.
- Packs of several units are not sent yet.
- Categories are held in the PIM and are not sent to Medusa yet. Your status file already names this. Please write the exact form you need, and we will plan it with the Medusa team.

## Not proven yet

- Nobody has placed many orders at once on the whole chain.
- The newest Bridge parts were tried with stand-ins, not against a live shop.
- Nothing here has served a second public brand yet. Yours will be the first, so expect questions nobody has answered.
