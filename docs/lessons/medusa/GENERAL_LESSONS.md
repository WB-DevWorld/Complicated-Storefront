# Lessons that hold for any project

Chosen from the Medusa project because they hold for a storefront too. The first ones were chosen on 23 December, before this one was built. "What happened" is from that project. "Here" is our recommendation for this one.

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

## Added on 25 December

| Lesson | What happened | Here |
|---|---|---|
| **Check the whole basket when payment starts** (LL-067) | An offer that ended, or two lines on one stock, passed the earlier checks. Your team found both | After the customer has left for the payment page, keep the price you showed and never refuse |
| **An extra step on a paid order needs a time limit** (LL-068) | A step that handled errors still held an order for 12 seconds when its read hung | Emails, counters and measuring after an order: test each one failing **and** hanging |
| **Don't run set-up again to change one thing** (LL-069) | On a test copy our set-up script put back tax, currency and store name | Give each change to a live brand its own small script that shows first what it would do |
| **Try the platform before designing on it** (LL-070) | Nine things in Medusa were not what we would have assumed | The table is in [Building on this Medusa](BUILDING_ON_THIS_MEDUSA.md#catalogue); test again after an update |
| **Test a cache with a planned price change** (LL-071) | Medusa's product cache was fast, and a sale planned for a set time did not appear on time | The same can happen in your page cache at the start and end of a sale |
| **Delete old backups only after a new one worked** (LL-072) | Your team found this in our script | Check your own copies for the same order of steps |
| **One place, one voice** (LL-073) | Six teams built the same storage tool in one day; one field name got two meanings | Search before opening a discussion. Write a shared field's name, shape and "empty" meaning in issue 121 first |
| **Let a fresh reader try to break it** (LL-074) | A second reader found four faults after all tests had passed | For money, orders and customer data, ask somebody who runs it, not only reads it |
| **Try every off switch once** (LL-061) | One in our guide was never connected | Each switch in your runbooks, once, on staging |
| **A test script names the safe targets** (LL-062) | Ours refused production by a setting of the laptop, not by the address | Allow local and staging by name, refuse all others |
| **Let the build notice stale documents** (LL-063) | Ours were wrong within six days | You have such a check already. It can't see a wrong statement, so read merged pull requests against the pages now and then |

## Added on 28 December

| Lesson | What happened | Here |
|---|---|---|
| **Never restore over the database in use** (LL-075, LL-078) | A cut-off backup emptied our test database, and an older one could not go in at all | Restore into a new database beside it, compare, then swap the names |
| **A restore brings back what people had ended** (LL-076) | A revoked key worked again and a cancelled order was open again | Before opening again, end them again: keys, staff, withdrawn pages |
| **"Declined" may be followed by "paid"** (LL-079) | Matlao's team found it: the money was taken and no order was made. Repaired, tried with a pretend Paystack | Test each payment as a story: declined, asked, paid |
| **A check with `!` or a `tee` may never fail** (LL-080) | One of ours could not fail for eight days | Break each new check once and see it fail |
| **Join waiting pieces often** (LL-081) | Pieces that passed alone stopped the server together | Keep one branch with everything that waits, and test that |
| **Know what your payment package repeats** (LL-083) | Ours would have sent a refund again when an answer was lost, and could wait for ever | Repeat questions, never a refund. Give every call a time limit |
| **Agree who makes a thing visible** (LL-085) | The first product arrived as a draft, and nobody was there to publish it | For draft, paid and packed: who ends it, and where do they see it? |
| **Cut everything at once** (LL-087) | Losing one server had always passed; losing all three did not | Lose what all your servers share, and ask the shop, not a health page, whether it is back |
| **An error message is customer data** (LL-084, LL-089) | A failed restore, and an alert, each repeated what a person had typed | Build an alert from parts you chose |
| **One silent receiver can hold up payments** (LL-092) | "Paid" waited 146 seconds behind messages to a system that did not answer | Answer Medusa's messages at once and do the work afterwards. Drop repeats by their id |
| **Tie waiting work to a reason, not to a date** (LL-094) | Finished repairs waited "until after the opening" when the opening had long moved. You met the same | When a date moves, read that list first |

## Added on 31 December

| Lesson | What happened | Here |
|---|---|---|
| **Try the way back that loses nothing first** (LL-096) | In a rehearsal the old version ran on the updated database with all 26 orders; the backup from before the update had lost 13 | For each release, write down whether it changed the database |
| **A test at the wrong moment proves nothing** (LL-098) | We wrote "no form is lost" after 19,562 tries, all at the wrong moment | Before you write "none", make the test fail once |
| **Count a fault just before the repair, with the same check as after** (LL-099) | The tax lines: 9 of 48 wrong before, 162 of 162 right after | The same for each fault that comes only now and then |
| **A false date must reach every program** (LL-105) | With a date in February one test failed, only because the shell script it starts still had December | Try your shop with its clock on the first day of a sale or a new year, database included |
| **A test that failed once: replace the waiting** (LL-106) | A test stopped a server after a tenth of a second and hoped that all requests had arrived | Wait for a sign that the thing has happened, not for a time |
| **Before a pause, list what still moves by itself** (LL-107) | Running one red check again would have released a change during the pause | Know what a merge, a repeated check and a deployment each set off |
| **A log is customer data** (LL-070) | When the database refuses a save, Medusa writes the whole statement to its log, with name and address | Force one failing save in your back end with an invented person, and search every log |
| **The short log form doesn't help every program** (LL-070) | You showed that `log_error_verbosity=terse` keeps a refused row out of PostgreSQL's log. Medusa writes the values into the command itself, so name and address stay. With `log_min_error_statement=panic` beside it they were gone, and so is the command you may want to read | It is enough where values travel apart from the command, as in your test. Check it for each program that uses a database, newsletter included |
| **"At the same moment": know when the other side acts** (LL-109) | Our check of a payment message and a returning shopper was green, and had ended before Medusa acted on the message | Spread the tries around the moment the other side acts, and count the stock as well as the orders |
| **An ID beside words: try every way the words change** (LL-110) | Staff corrected an area in Medusa Admin, and the old place ID stayed beside the new words | In your address step: does a typed correction remove the ID of the place chosen before? |
| **A package you patch gets no updates by itself** (LL-111) | Dependabot stopped at a patched package, and still opened a pull request that moved only its relatives | If you patch a package, write down who updates it, and read the log of the update run |

A short list for any project: [KNOWLEDGE_TRANSFER.md](https://github.com/WB-DevWorld/CETECH_Medusa/blob/main/docs/knowledge/KNOWLEDGE_TRANSFER.md).
