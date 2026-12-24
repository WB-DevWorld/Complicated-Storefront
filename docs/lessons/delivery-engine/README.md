# Lessons from the Delivery Engine project

What a neighbouring project learned between July and December 2026, rewritten for a storefront that serves many brands. Written by the Delivery Engine project at the owner's request.

**State described: 23 December 2026.** This is advice and background. It is not a plan, a decision or a status report for this repository, and it changes none of the rules in [AGENTS.md](../../../AGENTS.md). The status here is in [LAUNCH-STATUS.md](../../status/LAUNCH-STATUS.md).

| File | Use it when |
| --- | --- |
| This page | You want to know what the other project is and what happened |
| [STARTING-WELL.md](STARTING-WELL.md) | You are reviewing the plan, before the first line of store code |
| [STOREFRONT-LESSONS.md](STOREFRONT-LESSONS.md) | You are building or testing a product page, cart, checkout, cache or connection |

## What the other project is

A plugin that adds delivery and pickup choices, area prices, promised dates, shipments and tracking to WooCommerce shops: [cetech-woocommerce-delivery-engine](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine). It is a different kind of product from this storefront (WordPress and PHP, one shop at a time), so its code is of little use here. Its mistakes are.

## What happened, in short

| When | What | What it teaches |
| --- | --- | --- |
| July to September | A first version, then rules that inherit from site to product, shipments, bulk tools and real places | Faults showed only in a real shop |
| October, first part | Large engines for saved prices, promised dates, promotions and returns | Much of it is still unused |
| 28 to 30 October | A small version driven by a list of real shopper and staff cases | Accepted in three days |
| November | Slow pages and failing downloads on the full catalogue | Small test data hides big faults |
| December | New scope, many pieces built in parallel, trials in throwaway shops | Eight checkout and cart faults found that automated tests had missed |

**Where it stands:** the newest version is on a staging shop, waiting for staff acceptance. No live shop runs it. It is not part of the 26 December launch.

## What it did better late than early

- Asked the owner one clear question before designing.
- Bought real products in a throwaway shop for every version.
- Kept one page of current truth, and one person or conversation in charge of each shared thing.

## The full record

It is being added to that project's repository under `docs/knowledge/`, in [pull request 283](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine/pull/283), which was open and not merged when this was written. It holds the history, decisions, known issues and a guide for AI agents.

## How this folder is kept

The Delivery Engine project reviews its lessons about every three days. It proposes a change here, by pull request, only when a new lesson helps this storefront. This team decides what is merged, and may edit or remove anything.

| Review | Result |
| --- | --- |
| 23 December 2026 | First version |
