# Launch status: storefront, for 26 December 2026

**Last updated: 24 Dec 2026, 01:01 Ghana time (UTC).** Other teams' repositories last read: 24 Dec, 01:01.

**Live copy:** [on the status branch](https://github.com/WB-DevWorld/Complicated-Storefront/blob/claude/project-thread-y0ladg/docs/status/LAUNCH-STATUS.md). The aim is to renew it about every 15 minutes and read the other teams' repositories about every 30 minutes, through 26 December. If the time above is much older than that, a round was missed.

Status words: planned, built, merged, deployed, tested, accepted, production-ready.

## Readiness

**There is no store here to launch on 26 December, and the launch does not need one.** The launch is Matlao's shop, selling through Medusa. No other team's status file lists anything it needs from this repository, so nothing here holds the launch up.

| Part | State |
|---|---|
| The storefront platform | **Planned, not started.** Not part of this launch |
| Repository basics: rules, checks, this status file | **Merged** (PR 1, `9793bfa`). Checks green |

## What this repository owns

A storefront platform, **on the owner's word of 23 Dec**: one Next.js app that serves many brands on their own domains, subdomains or paths, set up from an operator dashboard without code changes. The first shop is meant to be hosted at `intl.cetechbpa.com` (closed to the public) and reached by shoppers at `cetechbpa.com/intl`; we expect it to use Medusa's sales channel "CETECH Next.js shop". This repository does not own Matlao's shop, Medusa, ERPNext, the PIM, the Bridge or AccessLobby.

## Completed

| What | Evidence |
|---|---|
| All launch repositories and their live status files read | List below |
| Repository started | `main`, first commit `f8493e2`, 23 Dec |
| Rules, public-safety check with tests, reader for the other teams' status | [PR 1](https://github.com/WB-DevWorld/Complicated-Storefront/pull/1), `9793bfa`. Merged with green checks; 3 of 3 tests pass; the reader reached all seven repositories |
| The purpose recorded in the README, the rules and here | [PR 2](https://github.com/WB-DevWorld/Complicated-Storefront/pull/2), `8f21806`. Merged 23:02 with green checks |
| Lessons from eight teams (their PRs 3 to 10) read and put together | [PR 11](https://github.com/WB-DevWorld/Complicated-Storefront/pull/11), `512963b`. Merged 24 Dec 00:21 with green checks. Their claims are not checked one by one |
| Update routine set up | A reminder about every 15 minutes, each one setting the next, with an hourly backup that restarts it if a round is missed. The first round ran by itself at 22:52 |

## In progress

| What | State |
|---|---|
| Assessment and step-by-step plan for the store | Reworked for many brands, the `/intl` address and selling to many countries. Waits for the owner's approval; nothing is built before it |

## Outstanding

Nothing here is due by 26 December.

1. The store itself: no app, design, Medusa client or hosting exists.
2. Protection for `main`, so that a change cannot go in without green checks. Proposed; it is a repository setting for the owner to agree.

## Blocked: needs the owner

1. Approve the plan, or change it. No store code is written before that.
2. Agree to the protection of `main` (above).

## Dependencies

| Team | What we need | When | State |
|---|---|---|---|
| **AccessLobby** | **Sign-in for the store** (the owner, 23 Dec: this project uses AccessLobby). A staging registration first, production later | After the plan is approved. **Nothing needed before the launch** | Not requested yet. We must first have a web address with exact sign-in and sign-out return addresses, a DNS TXT record to prove it, and a choice between "any signed-in person" and "by invitation". Return addresses are registered exactly, so how many brand domains share sign-in must be settled in the plan. Their team then reviews and activates it ([their guide](https://github.com/WB-DevWorld/AccessLobby/blob/main/docs/consumer-onboarding.md)) |
| Medusa | A staging key for the channel "CETECH Next.js shop"; later, a channel and key for each brand | After the plan is approved | Channel and key exist, by its documents. Not used by us |
| Medusa | A payment return address and label for each shop. Today there is one return address, for Matlao, and every shop payment is labelled `matlao-shop` | Before this store takes payment | Read in its code. Not requested yet; not a launch matter |
| Delivery HQ (Delivery Engine and ERPNext teams) | One place for delivery prices and promises, for every shop. Its decision (ADR-0012) and a proposed contract, 0.1, were merged in CETECH-ERPNext on 23 Dec | Before this store sells with delivery | Planned by those teams, after the launch. Our plan should use it through Medusa and hold no delivery prices of its own |
| Bridge | Its shop contract for any Medusa shop ([Bridge PR 74](https://github.com/WB-DevWorld/cetech_commerce_bridge/pull/74)). **For that team:** the owner confirmed on 23 Dec that shoppers use the `/intl` path, not a subdomain of its own | Before we connect to Medusa | We have not checked our plan against it yet |
| Bridge | Categories, specifications and search titles sent on to Medusa | Before a public catalogue | The PIM holds them; the Bridge does not send them (read in the code). Not requested yet |

## What other teams need from us

Nothing found in their status files. Eight teams sent [their lessons](../lessons/README.md) on 23 Dec: thank you. If you need something, write it in your own status file with the name "Complicated-Storefront"; we look for it at each reading.

## The other teams, as their files say

We have not checked their live systems, except that staging Medusa's health address answered 200 at about 22:33.

| Team | State, 24 Dec 01:01 | Effect on us |
|---|---|---|
| [Medusa](https://github.com/WB-DevWorld/CETECH_Medusa/blob/claude/project-thread-vemhgr/docs/handover/LAUNCH-STATUS.md) (`6a3b246`) | **Not ready.** Medusa runs on the three new production servers and answers at its address again, with the old production data. Its team reports that a restore from the off-site backup and the crash tests passed (each server in turn, longest pause 30 seconds, 00:26). Still to do there: an alert address, products and the practice order. The opening waits for them, even past 26 December | None now |
| [Matlao](https://github.com/WB-DevWorld/ContentDomains/blob/status/launch-2026-12-26/LAUNCH-STATUS.md) (`4c40f91`) | **Not ready.** Its production release is no longer on hold and goes first. It waits for a signed-in check on staging and the owner's typed approval | None |
| [ERPNext, PIM and Bridge](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/claude/launch-status/docs/status/LAUNCH_STATUS.md) (`9199d47`) | **Not ready.** Production was not updated: the two Deploys did not come, and the old versions went back on at 22:44. Its team reports all tests of the launch version passed (00:19). Next try planned for 24 Dec, before 18:45, and it waits for the owner. Launch stock is not booked | None |
| [AccessLobby](https://github.com/WB-DevWorld/AccessLobby/blob/claude/project-thread-2wrvl3/docs/handoff/LAUNCH-STATUS.md) (`fdd479e`) | **Not fully ready.** Sign-in works. Matlao's client secret step comes on 24 Dec after Matlao's release, then the hosting update, proposed from 18:45 with the owner's yes | None now |
| [Delivery Engine](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine/blob/status/launch-2026-12-26/LAUNCH-STATUS.md) (`0af0f30`) | Its launch part is merged in Medusa and on staging, not yet tested there. The plugin is not part of the launch | None |

## Risks to the launch, seen from here

1. **Everything waits in one line.** ERPNext's update, the hosting update, AccessLobby's secret step and Matlao's release share one production hosting tool and must take turns. The teams agree on the order: Matlao's release, AccessLobby's secret step, ERPNext's update, then the hosting update; products, stock and the practice order follow ERPNext's.
2. **No order has gone from end to end** on the launch versions, by the teams' own files.
3. **New servers over a public holiday.** Medusa's team reports their takeover and restore tests passed, but nobody is alerted yet if one is lost, and they hold no products until ERPNext's production update.
4. **For us:** starting a second shop now would take attention from the launch. We hold it until the owner decides.

## Update log

Newest first. Times are Ghana time (UTC).

| Time | What changed |
|---|---|
| 24 Dec 01:01 | Other teams read (01:01). ERPNext's team reports its launch version passed all tests; every team now waits for the owner's steps on 24 Dec. Nothing changes for us; no open pull requests here |
| 24 Dec 00:45 | No change here: no open pull requests, and the plan still waits for approval. Other teams not read this round |
| 24 Dec 00:29 | Other teams read (00:29). Medusa's team reports its new servers passed the restore and crash tests; the alert address, products and practice order remain. Our PR 11 (lessons) merged at 00:21. Nothing changes for us |
| 24 Dec 00:15 | Eight teams opened pull requests here with lessons for the plan. All read; put together in one pull request |
| 23 Dec 23:57 | Other teams read (23:57). Medusa runs on its new servers with the copied data; tests remain. Matlao's production release is free to go, first in line. Nothing changes for us |
| 23 Dec 23:41 | The owner confirmed the public address `cetechbpa.com/intl`. The Bridge's shop contract is added as a dependency. The plan still waits for approval. Other teams not read this round |
| 23 Dec 23:25 | Other teams read (23:25). Medusa's new servers are being set up. AccessLobby moved its secret step to after Matlao's release, so that release no longer waits for it. Nothing changes for us |
| 23 Dec 23:09 | PR 2 (purpose) merged at 23:02. The plan is reworked and waits for the owner |
| 23 Dec 22:53 | Other teams read (22:52). ERPNext's production was not updated tonight. The hosting update is moved to 24 Dec. Production Medusa does not answer at its address during its move. Delivery HQ added as a later dependency. Our PR 2 (purpose) waits for GitHub to start its check |
| 23 Dec 22:48 | The owner set the purpose: a storefront platform for many brands and addresses. Purpose, dependencies and rules updated; the plan is being reworked |
| 23 Dec 22:36 | PR 1 merged with green checks. Update routine set up |
| 23 Dec 22:36 | First version. Five live status files and seven repositories read. AccessLobby added as a dependency on the owner's word |
