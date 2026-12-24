# Lessons that hold for any project

Chosen from 43 in the Medusa project because they apply before the first line of a storefront is written. "What happened" is from that project. "Here" is our recommendation for this one.

## Planning

| Lesson | What happened | Here |
|---|---|---|
| **Start with what others must deliver** (LL-060) | All was ready except products, which needed another team | You wait for a staging key, categories and specifications from the Bridge, sign-in from AccessLobby and a payment label for each shop. Ask for all four when the plan is approved, not when you reach them |
| **Settle business rules first** (LL-001) | Two rules changed within a week of building | Before the data model: who sells in each country, in which currency, with whose payment account and returns rule? |
| **One real sale before the second feature** | Features were added in parallel; the first real sale was still ahead | One brand, one real product, one test payment, one order in ERPNext. The dashboard and second brand come after |
| **Do not let a business word become an identifier** (LL-014) | A renamed company broke delivery four days later | Give each brand a fixed neutral id. Name, domain and path are labels that may change |

## Building

| Lesson | What happened | Here |
|---|---|---|
| **Refuse unsafe settings at start** (LL-002) | Medusa will not start with a live key on staging | Refuse a brand without a key, currency, return address or legal details. Do not fall back to another brand |
| **New behaviour is off until set up** (LL-003) | Large features merged safely early | Same, for each brand |
| **Test re-running set-up with a new setting** (LL-010) | A provider added later was not switched on | Test creating a brand, creating it again, then changing one field |
| **A new setting must reach the server** (LL-031) | A setting missing from one compose file vanished silently | Compare the settings in code with those in the deploy files, in a test |
| **"Placed" is not "paid"** (LL-015) | Three systems used the word differently | Agree one table of states before the order page. Show "waiting for payment" as its own state |

## Checking and releasing

| Lesson | What happened | Here |
|---|---|---|
| **Protect `main` before the first feature** (LL-025) | Documents described protection that did not exist | Your status file proposes it already. Do it now, while the repository is small, and read the setting back |
| **Test a gate with a real approval** (LL-024) | The first real approval was refused | If you copy our gate, use the repaired version, which asks GitHub for the person's permission |
| **A skipped check must say so** (LL-034) | A green check had skipped its main part | Missing settings make a check fail or warn |
| **The site says which version it runs** (LL-027) | `/release` ended arguments | Build it on day one |
| **A whole purchase as an automatic test** (LL-028) | It found faults before staging did | Buy as a visitor of brand A, then prove that nothing of A appears at brand B |
| **Test what people do outside your screens** (LL-016) | A standard Admin button defeated our timer | Staff will cancel, capture and refund in Medusa's own Admin. Your order page must follow |

## Working together

| Lesson | What happened | Here |
|---|---|---|
| **Read every branch before saying "missing"** (LL-042) | We reported a finished feature as not done | Your status reader reads one named file for each team. For claims about code, fetch all branches |
| **Ask for sign-ins and approvals together, first** (LL-050) | Tests waited about ten hours | One list at the start of the day, with what each item unlocks |
| **Parallel branches collide in shared documents** (LL-043) | Two threads added the same decision number | Reserve numbers; one thread owns merges |
| **Record words, not guesses** (LL-051) | Short answers were read too widely, twice | Quote the owner's words beside your reading |
| **One screen at a time** (LL-053) | Long set-up steps were not clear | Menu path, a table of setting and value, and what success looks like |
