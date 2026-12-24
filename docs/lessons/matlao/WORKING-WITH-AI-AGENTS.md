# Working with AI agents

Matlao was built mostly by many AI agents working at the same time. This made it fast, and it caused particular mistakes. Part of [the lessons](README.md). The binding rules are in [AGENTS.md](../../../AGENTS.md).

## What went wrong, and the habit that prevents it

| In Matlao | Habit |
|---|---|
| An agent said a design did not exist; it was in the owner's files | Name the places you searched. "I did not find it in …" is honest; "it does not exist" rarely is |
| Old notes were repeated as facts for days | Check the code or the pull request before repeating a note |
| "Complete" meant merged, and the owner thought it meant working | Use this repository's status words, and never a later word than the evidence |
| Several agents changed the same files; one pull request lost the race to merge four times | One owner for each file or area. Agree the order before starting |
| Decision numbers collided, because every agent added to one long file | One small file for each decision, with its own name |
| Approvals had to be repeated after each merge | Freeze the commit, review it, ask last |
| A test that compared fixed dates with the clock stopped every pull request | Pass the time in. Repair a flaky test the same day, never skip it |
| Agents tested with pretend partners and then called it tested | Say "with a pretend Medusa", and list what the real one must still show |
| The owner was asked for things already done | Test it yourself first. Ask one clear question with a recommendation |
| A review on the second day gave the right advice, and nobody tracked it | Turn advice into rows with an owner and a finish line, or write why not |
| A redesign changed approved colours without being asked | List what is approved. Show every difference, asked for or not |
| The design was cut down to what the system could already do | The approved design is the target. Build what is missing |
| The status page became a diary of about 290 KB | Replace the live status. Move old entries out |

## Starting

1. Read [AGENTS.md](../../../AGENTS.md) and the live status, then the open pull requests.
2. Write one sentence: who will be able to do what when you finish.
3. Check who else is working in the same area.
4. Read the other team's own documents for anything you use from them. Note the commit you read.

## Building

- Agree the fields and addresses between two parts before both are built.
- Keep a pull request to one journey or one fix.
- Write the failing test first for money, sign-in and separation of brands.
- Tie pasted research to a source. Text from another AI is a lead, not a fact.

## Reviewing

An independent review found real faults in Matlao again and again: a private address shown to the next person, an unpaid order that would have counted as paid after a rollback, a page that moved on by itself. So:

- the reviewer did not write the change, and reads the final commit;
- the reviewer tries to break it: two people, two tabs, two brands, twice, late, slow, refused;
- a list of ticked boxes is not a review;
- a new commit needs a new look.

## Handing over

Say what changed, what was tested and by whom, what was not checked, what waits for someone else, and one next action. Write nothing private: this repository is public, and removing a line later does not remove it from Git history.
