# Lessons that hold for any project

The number in brackets is the lesson in [our full list](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/knowledge/LESSONS_LEARNED.md), with the pull requests behind it.

## Talking to other systems

**Try every outside call once for real before you build on it.** (L-11) Our tests used a stand-in for Medusa that behaved as we expected. The real one ignores a filter it does not know and returns every product, so our first product was refused as a duplicate. **Do:** record real answers and replay them in tests. Treat "everything came back" as a possible answer.

**Test from the place that will do the work.** (L-07) "Test connection" passed on one machine; the jobs ran on another that could not reach the shop. For you: a call that works on a laptop or at build time proves nothing about the server or the edge.

**A signed message is a hint. Read the record yourself.** (L-13) Our order messages name only what changed. Late, repeated and out-of-order messages then do no harm.

**Agree the format in a file, before either side builds.** (L-12)

**Accepted is not visible.** (L-14) A product can be accepted by the shop and still be a draft, lack its picture, or carry a field no page reads. **Do:** check the page a customer sees, for each brand.

**Round once, in one place.** (L-19) Two systems that both round will differ by the smallest coin. Show the figures the checkout gives you; do not work them out again.

## Building

**One owner for each fact.** (L-20) It ended most of our arguments. When two teams want a say: one can say yes, both can say no.

**New behaviour starts switched off, with a test that off changes nothing.** (L-24) It let us merge days before a launch. Keep one list of the switches and of who turns each on; ours has grown without one.

**The shared layer before the second page.** (L-33) One way to describe a page, its empty state and its first button.

**Show the job, not the data model.** (L-31) Our menu had 33 links named after record types. It matters for your operator dashboard: "Open a new shop" is a job; "Channels", "Themes" and "Domains" are tables.

**Give the real reason and the next step.** (L-32) One of our messages called a picture "private" when a web address was missing.

**A button without a choice does the most, not the least.** (L-18) "Send now" sent everything. For many brands: any action must say which brand, and how many.

## Releasing

**Read the server's log before you write the fix.** (L-01) We merged a retry for a "slow registry". It was a login without permission.

**A run started by GitHub's own workflow token starts no other workflow.** (L-04) It stopped our release tags. Our review then found it had also stopped our tests on the built image for two days, without a red mark anywhere. **Do:** after automating a chain, look that the last link really ran, and notice when an expected check is missing.

**One tag, one image. Take the fingerprint from the registry and prove it with a pull.** (L-05)

**Rehearse on a copy of real data.** (L-06) Tests start from an empty system and cannot tell you the order of the set-up steps.

**Watch that the result arrived, not that the job started.** (L-08)

**A step that needs one person needs a time, a limit and a way back.** (L-09) Two of our release windows closed unused. The announced limit and the way back kept that harmless.

**Choose the launch version a week ahead.** (W-14) Ours changed three times in one day, and each change repeated every check.

## Working in parallel, people or AI agents

**One request, one owner.** (W-15) The same broad message to about ten threads made double work.

**Say which files, decision number and environment you will touch, before the first commit.** (L-41) It worked every time we did it.

**One owner for each environment.** (L-40) A rehearsal once replaced the staging database in the middle of another team's test.

**Avoid one long changelog.** (L-42) Nearly all our merge conflicts were in that file. One small file for each change avoids it.

**A gap without an owner stays a gap.** (L-44) A review named a missing part; nobody was given it, and it waited until the owner asked.

**Read what the owner has already written.** (L-45) We designed something they had decided weeks before.

**"I approve everything" covers building and merging,** not production, deletion or anything that reaches a customer. (L-46)

**Say what was not tried.** (L-49) "Tested with a stand-in, not with a real key" is the most useful line in a report.

## Added on 25 December 2026

**A missing list is not an empty list.** (L-65) An order from an older Medusa carries no list of holidays. Read as "no holidays", that would promise a delivery on one. **Do:** write in each contract what missing, empty and unreadable mean, and test all three. For you: a missing list of pictures or details is "not sent", not "none".

**A new meaning needs a new name.** (L-66) One field had held the closed weekday before it was to hold holidays, and older orders still carry the old kind of value.

**Agree ten worked examples, not only the rule.** (L-67) "Next day, if paid by 5 pm" was counted differently by four systems until they shared one table of example dates.

**Keep empty, zero and unknown apart.** (L-71) A number box left empty was saved as 0 and passed as an answer.

**Read numbers the way people type them.** (L-72) "12,50" was saved as 1250. Where two readings are possible, ask and show both. For you: every number box in the dashboard.

**The stop goes first.** (L-75) Our changes went out oldest first, so "sold out" could wait hours behind ordinary updates. The repair is merged and not released yet; until then, ask for stock again before payment.

**Two newcomers found in a day what our own walks had not.** (L-77) They met 23 points in screens that we had walked in every role. For you: let somebody who has never seen the dashboard open a brand, and only watch.
