# Sign-in with AccessLobby: what to know before you plan

**Written 23 December 2026 from AccessLobby's main at `5cacb18`.** The authoritative guides are AccessLobby's [quick start for apps](https://github.com/WB-DevWorld/AccessLobby/blob/main/docs/peers/README.md), [error list](https://github.com/WB-DevWorld/AccessLobby/blob/main/docs/peers/errors.md) and [integration contract](https://github.com/WB-DevWorld/AccessLobby/blob/main/docs/integration-contract-v0.1.md). If this page differs, they win. Nothing has been registered for this storefront.

## Who does what

| AccessLobby | The store |
| --- | --- |
| Signs people in, and says who they are | Keeps its own customer record and permissions |
| Says whether they may enter the app | Decides what they may see, buy or manage |
| Ends sign-ins everywhere | Ends its own session when told or when a check fails |

## The rules that new teams break most often

1. **Match people by `person.id` from `GET /v1/me`, never by email.** Email addresses change and can pass to someone else. Store the issuer, the subject, the person ID and your own customer ID together.
2. **Never link an existing customer because the email matches.** The person must prove control of the old account first.
3. **Being signed in gives no role.** Staff and operator rights belong to the store.
4. **Register exact addresses.** No wildcards and no query strings. The callback, sign-out and session-ending addresses of one registration share one origin.
5. **Staging and production are separate.** Separate registrations, secrets and accounts. Nothing carries across.
6. **Token work happens on the server.** Use the code flow with PKCE, `state` and `nonce`, and check both tokens.
7. **Renew carefully, and only after review.** Agree it with AccessLobby first. A renewal token works once: store the new one at each renewal, allow one renewal at a time per sign-in across all your servers, and never retry with a used one. A used token ends the sign-in. Keep them encrypted on the server ([rules](https://github.com/WB-DevWorld/AccessLobby/blob/main/docs/integration-contract-v0.1.md#refresh-tokens)).
8. **An outage is not a sign-out, and not permission either.** Allow a short, fixed grace for reading. Refuse anything that spends money or changes an account until the check works again.
9. **Know every state.** For an app that asks about organizations, the answer can be *not chosen*, *chosen*, *none* or *ended*. Treating them alike tells people something untrue.
10. **Clear the previous person's data when somebody else signs in** on the same device: basket, addresses, saved pages.

## Many brands and addresses

This is the decision to settle in the plan. One registration has its callback on one origin, and its hostname is proved with a DNS record.

| Option | Good | Less good |
| --- | --- | --- |
| One registration for each brand address | Simple and separate; each brand can be stopped alone | Every new brand needs a registration, a DNS record, a review and an activation. That is not "no code and no deployment" for the operator |
| One sign-in address for the whole platform, which then hands the person to the brand | New brands need nothing from AccessLobby | You must build a safe handover: a short-lived code used once, tied to one brand and one browser. It needs its own security review |

**Our suggestion:** start with one registration for the first shop. Discuss the second option with the AccessLobby team before the second brand, because it may be better solved once, on their side. Neither pattern has been built or tested for a many-brand store.

For the first shop, the visible address and the hosting address differ. Register the address that the **visitor's browser** uses, build every link from a configured origin, and never from the request's `Host` header. Give cookies a name of your own and limit them to the shop's path, because the other site shares the hostname.

## What you can use today

| Tool | Where | Note |
| --- | --- | --- |
| Public guide | `/developers` on the AccessLobby website | On staging. Production still runs an earlier release, so check it there before relying on it |
| Code kit for Node.js and Next.js | [`packages/node-kit`](https://github.com/WB-DevWorld/AccessLobby/blob/main/packages/node-kit/README.md) | Handles sign-in, session checks and sign-out. Not on npm. Read its limits: short sessions, one origin, and no linking of existing accounts |
| Example app | [`examples/reference-consumer`](https://github.com/WB-DevWorld/AccessLobby/tree/main/examples/reference-consumer) | Shows the flow without a framework |
| Link for switching apps | `/switch` | One ordinary link; on staging |

## Before you ask for a staging registration

- [ ] The exact callback and sign-out addresses, as the visitor's browser sees them
- [ ] Someone who can add a DNS TXT record for that hostname
- [ ] The choice between "any signed-in person" and "by invitation"
- [ ] The decision on brands and addresses above
- [ ] A place on the server for secrets, never in this repository
- [ ] One ordinary test account and one for an operator

## Prove these on staging, in this order

1. A new person joins, returns to the page they came from, and has one customer record.
2. The same person signs in again and gets the same record, also after changing their email address.
3. Signing out ends the store's session. Signing out everywhere ends it too.
4. A suspended person, a refused person and an outage each get their own message.
5. Two tabs that renew at the same moment stay signed in.
6. A person of one brand gets nothing from another.
