# Shops on any web domain sign their customers in through one door of the platform

Chosen by the builders, 28 December 2026. **Built, switched off everywhere.** AccessLobby calls it a good design and asked for changes ([its answer](https://github.com/WB-DevWorld/AccessLobby/issues/431)). Its owner's yes is still awaited, and no shop uses the door before that.

**Context.** Every shop's address needs a registration of its own at AccessLobby: a DNS record, a form and a person who checks it. That works for three shops. It doesn't for a store that a business opens by itself, on a web domain of its own, and expects to use within minutes. A browser also keeps each domain's cookies apart, so a sign-in at one domain can't simply be read at another.

**Decision.** The platform has one address, the door, with one registration. A shop whose record says `"signIn": { "door": true }` sends its customers there. The door takes them to AccessLobby and back, and hands the finished sign-in to the shop as a pass. A pass opens in one shop, once and for two minutes, in the browser that began. Before a shop of an outside company learns who somebody is, the door asks that person on its own page. [How it works](../architecture/SIGN-IN.md#the-door-for-shops-on-any-domain).

**Looked at instead.**

- *One registration for each shop, filed through AccessLobby's own calls.* AccessLobby's plan for its own companies' shops. Each new address still waits for a DNS record and a person, and shops of other companies are left out. A shop that needs its own name at AccessLobby can still have one: both ways work side by side.
- *One registration that lists every shop's address.* AccessLobby refused this, and rightly: any of those shops could then finish a sign-in that belongs to another. Here AccessLobby returns people to one address only, and a pass is locked to its shop and its browser.
- *A sign-in service of our own between AccessLobby and the shops* (an OpenID provider). One more place with accounts, keys and sessions to protect, for something a signed note does.
- *One cookie for all shops.* Browsers don't allow it across domains, and it would let shops follow people.

**What follows.**

- A new store needs no registration, no DNS record for sign-in and no person at AccessLobby.
- All these shops run on our server, and the door locks their sign-ins with one key (`SIGN_IN_DOOR_SECRET`). A shop that runs somebody else's code must never use the door: it needs a registration of its own.
- AccessLobby's pages show the platform's name, not the shop's, and in a person's list of connected apps all door shops are one line. The door's own page names the shop.
- We first believed that "all shops run our code" makes every shop's domain safe. It doesn't: whoever holds the domain can put a server in front of ours. AccessLobby found it before any shop used the door ([lesson](../../LESSONS_LEARNED.md#our-code-ran-everywhere-and-the-domain-still-wasnt-ours)).
- When the door is down, no shop behind it can take a new sign-in. It is the same app as the shops, so it is down only when they are. People who are signed in stay so.
- Think again if AccessLobby offers registrations without a person's check, or if stores begin to bring code of their own.

**Evidence.** `tests/web/sign-in-door.test.ts` and `tests/unit/sign-in-door.test.ts`. On 28 December 2026 at 09:17 UTC one account and a second person went through three shops on three domains, with the app on our computer, a pretend Medusa and AccessLobby's real staging sign-in: 19 of 19 steps (`tests/live/shared.mjs … door`). With the door's question for a shop of another company it was 20 of 20, at 13:42 UTC.
