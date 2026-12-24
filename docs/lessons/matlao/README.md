# Lessons from building Matlao

Matlao is a social app with a shop, built by the owner with AI agents between 9 and 23 December 2026. It uses the same Medusa, AccessLobby and Paystack that this storefront will use. The owner asked for its lessons to be shared here on 23 December 2026.

**These pages are advice for the plan. They approve nothing.** The [rules](../../../AGENTS.md) and the owner's decisions come first, and there is still no store code here until the plan is approved.

| Page | Use it when |
|---|---|
| [Building the storefront](BUILDING-THE-STOREFRONT.md) | You design or build a part: many brands, products, payment, delivery, sign-in, speed |
| [First steps](FIRST-STEPS.md) | You write the plan, or start the first week of building |
| [Working with AI agents](WORKING-WITH-AI-AGENTS.md) | You work here as an agent, or guide several |

## Ten lessons that apply to any project

1. **Merged is not tested.** Early versions of Matlao's shop took test orders. The launch versions were merged without one, and that was easy to overlook. Finish one complete order before adding breadth, and repeat it after every big change.
2. **Give automation a safe test sign-in on day one.** Without it, every signed-in check waited for a person.
3. **Test with the database rights the live app has.** Tests with full rights passed twice while the shared test site failed.
4. **Agree money rules as worked examples before building.** One fee changed about four times after it was built.
5. **List the needs before choosing a platform.** Three shop designs were recommended in one evening because the needs came out one at a time.
6. **Look before you say it is missing.** Search supplied files, decisions, open branches and code, and say which you searched.
7. **Agree the merge order first, and ask for approval last.** An approval covers one exact commit.
8. **Test with the amount of data you hope for.** Slow pages stayed hidden until a copy held a million posts.
9. **A slow partner must not stop your page.** One slow connected shop made visitors wait 15 to 18 seconds.
10. **Keep one short live status, in public.** A status that is also a diary was wrong within days. Until each team had a public page, the owner carried messages between teams by hand.

## What is not copied here

Matlao's full record stays in its own repository: history, lessons from each of its threads, known issues and recommendations. It arrives with [Matlao PR 279](https://github.com/WB-DevWorld/ContentDomains/pull/279), which was open and not merged when this was written. Feed, posts, rankings, promotion and bookings are left out because this project does not have them.

## How sure this is

"In Matlao" sentences are facts from its code, pull requests, decision log or threads. "Here" and "Do this" sentences are our advice for this project. Statements about other teams' systems are as Matlao saw them on 23 December 2026. Check the owning team's own documents before you rely on one.

## Keeping it useful

Add a lesson when something here teaches one: what happened, what to do, and the pull request. Correct advice that proves wrong. Delete what no longer helps.

New findings from Matlao are reviewed every three days. Only those that matter to this project are proposed here, by pull request.
