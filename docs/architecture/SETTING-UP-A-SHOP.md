# Setting up a shop

How the dashboard leads somebody from a name to a shop that customers can open, without instructions from us. **Built and tested in a real browser with made-up shops. Nobody new to it has tried it yet.**

It is the page **Set up and publish** (`/admin/setup`), in the menu under Shops. "Your work" shows it first to whoever has a shop that isn't public yet.

## The steps

| Step | What is in it | Who |
|---|---|---|
| Look and contact | Design and colours, logo, picture for phones, contact, one line about the shop | The brand |
| Pages | Delivery, returns, privacy and contact. A button makes each page with lines that say what to write there | The brand |
| Home page and links | The home page, a menu at the bottom made from the pages there are, words for search engines, the second language | The brand |
| Address and products | Address, Medusa key, countries where customers may pay | The platform owner. For a shop that [its company opened](OPENING-A-STORE.md) it is called "Address and money", makes itself, and asks its owner for an account, the first products and a way of delivery |
| Publish | What becomes public, whether anything stands in the way, and one button | The platform owner the first time, or the owner of a shop that its company opened; then whoever may publish |

They stand in `dashboard/src/setup.ts` and are worked out from the latest draft each time. Nothing about them is kept, so somebody can stop anywhere, skip a step, or change a shop the ordinary way in between. Only the design's colours, an address and a Medusa key are **needed to open**. The rest is advice.

## Publishing it all at once

`POST /api/shops/<number>/publish-all` publishes the ticked pages, articles and menus and the shop as one change: all of it or nothing. A menu may link to a page that comes out with it.

- **It tries first.** Each time the ticks change, the server does the same work and undoes it, and the page says what stands in the way. The button works only after that.
- **Nobody publishes what they haven't seen.** Each text goes with the time of its last change. If somebody changed it meanwhile, nothing is published.
- **It gives nobody more than before.** The rules of [who may do what](BRANDS-AND-STAFF.md) are asked for each text and for the shop. The platform owner still publishes a shop the first time, except one that [its company opened](OPENING-A-STORE.md).
- **Half-written texts stay behind.** A line that begins with ✎ says what to write there, and can't become public.

A brand that may not open its shop yet presses "Ask the platform owner to open it". That is a line in the shop's history, and the platform owner's first page shows it. No email is sent.

## Tested, and not tested

`dashboard/tests/setup.test.ts` walks the whole way as a platform owner on a computer and a brand on a phone, light and dark, with the automatic WCAG 2.2 AA check on each page. It also tries what each role may not do, two presses at once, and a trial that must change nothing.

**Not tested:** a person who sees it for the first time, and a screen reader used by somebody who relies on one.
