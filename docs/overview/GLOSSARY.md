# Glossary

| Word | Meaning here |
|---|---|
| **AccessLobby** | The sign-in service of the owner's companies. It says who a person is |
| **Bridge**, Commerce Bridge | The program that sends products, prices and stock from ERPNext and the PIM to Medusa, and orders back |
| **Channel**, sales channel | Medusa's name for one shop's list of products. A shop's key opens one channel |
| **Design** | A look a shop can choose, such as `market` or `folio`. One stylesheet, and sometimes parts of its own |
| **Dokploy** | The tool on our servers that runs what the `deploy-` branches describe |
| **Edge key** | A secret that the website in front adds to each request, so the shop knows it came that way |
| **ERPNext** | The business system that owns prices, stock, tax and the books |
| **Handle** | A product's name in its web address |
| **Kit** | AccessLobby's own sign-in code, copied unchanged into `src/auth/kit` |
| **Market** | A country with its prices and rules. In code, also the name of the first design |
| **Matlao** | An earlier shop on the same Medusa, with its own team |
| **Medusa** | The shop system that owns baskets, checkout, payments and orders |
| **Pack** | Several pieces sold as one, such as a box of 50 |
| **Payload** | The open-source program the dashboard is built on |
| **PIM** | Product information: names, texts, pictures and categories |
| **Preview** | A draft of a shop, opened with a signed link that ends after some hours |
| **Publishable key** | Medusa's key for one channel. It is made to be seen by browsers, but we keep it on the server |
| **Quantity price** | A lower price for each piece from a certain number on |
| **Record** | A shop's settings in one JSON object: address, look, countries, payments |
| **Region** | Medusa's group of countries that share a currency |
| **Seller** | The company that sells a product and whose books get the order. It depends on the shop and the currency |
| **Settle** | Asking Medusa to turn a paid basket into an order. Safe to repeat |
| **Shop** | One brand's storefront: a record, with a host name and a path |
| **Trade price** | A price for an approved business |
| **Worker** | Two things: the Cloudflare program in `edge/`, and the offline worker in a customer's browser |
