# Help for people who run a store or sell in one

Short pages in plain words, for people who have never seen our dashboard. Code: `dashboard/src/help/`, `dashboard/src/components/help.tsx`, and `dashboard/tests/help.test.ts`, which keeps the pages true.

**State, 28 December 2026: built, switched off, on no server.** The 17 pages for store owners are written, those for sellers follow. VERIFIED in a browser at phone size, with the automatic WCAG 2.2 AA check on each page. **Not tried by anybody who runs a store.**

## Where they live, and how somebody finds them

| | |
|---|---|
| All pages | `/help` on the dashboard's address |
| For those who run a store | `/help/store/<page>`, texts in `dashboard/src/help/store.ts` |
| For those who sell in somebody else's store | `/help/seller/<page>`, texts in `dashboard/src/help/seller.ts` |

- **The link "Help with this page"** stands at the top of the dashboard, of `/business` and of `/selling`. It opens the page of the screen it stands on, and on a screen without one it says "Help" and opens the list. Which page belongs to which screen is said once, in the page's own `at`.
- **It opens in a new tab,** so a form that somebody has begun stays as it is.
- **No sign-in is needed,** because somebody may be stuck before that. The pages know nobody and show nothing of a store. So they can't name a store's own figures: they say "usually", or point to the page where the figure stands.
- **A page of a screen that is switched off isn't there either,** and nor are links to it. Its `needs` names the words of `BACKEND_PARTS`.

**Switch on:** the word `help` in `BACKEND_PARTS` on the dashboard. It needs no back end. **Go back:** take the word out, and pages and links are gone.

## Writing a page

`dashboard/src/help/words.ts` explains each part of a page. The rules:

- **One page for one thing that somebody wants to do.** First what they get, then the steps, then what can go wrong. Short sentences and everyday words.
- **What stands on the screen goes in “curly quotes”,** word for word. An example is written in *italics*.
- **Never write a promise that isn't settled.** What waits for Paystack, a lawyer or the owner goes into `open`. The reader sees one honest sentence under "Not settled yet", and `ask` says what has to be answered, by whom. All that is open: `grep -n "ask:" dashboard/src/help/*.ts`.
- **A number or a rule comes from code.** Name the line in `rests`.
- No figure of a plan, no price and no name of a company: this repository is public.

## How they stay true

`dashboard/tests/help.test.ts` runs with every change of the dashboard and fails when:

| It says | Do |
|---|---|
| A screen has no page | Write one, or say in `WITHOUT` why it needs none |
| Quoted words are on none of the page's screens | A button got another name. Read the page as a user would, and correct it |
| "read it again, because … is no longer in …" | A number or a rule changed. Correct the text, then the line in `rests` |
| Nothing leads to a page, or a link leads nowhere | Link it from the page where somebody would look for it |

**What no test sees:** steps that changed while their buttons kept their names. So whoever changes what a screen does reads its page in the same pull request ([the rule](../../DOCUMENTATION_MAINTENANCE.md)). When an open question is answered, take it out of `open` and write the answer into the text.

## Not there yet

- The sellers' pages.
- French. The dashboard itself is in English only.
- Pictures of the screens. They would be out of date with every change.
- A person who has never seen the dashboard, trying it with these pages.
