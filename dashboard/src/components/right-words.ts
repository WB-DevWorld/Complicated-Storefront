/** What each right of the back end is called for people. The names are those of backend/src/registry/rights.ts, and tests/business.test.ts looks that none is missing. */
const WORDS: Record<string, readonly ["seller" | "store", string]> = {
  "seller.see": ["seller", "See its details and how it stands"], "seller.profile": ["seller", "Change its details"], "seller.people": ["seller", "Decide who works there"],
  "orders.see": ["seller", "See its orders, with names and addresses"], "orders.send": ["seller", "Pack and send its orders"], "orders.refund": ["seller", "Pay customers back"],
  "offers.see": ["seller", "See its offers"], "offers.edit": ["seller", "Make and change its offers"], "seller.disputes": ["seller", "Answer customers' complaints"],
  "money.see": ["seller", "See sales, payouts and other amounts"], "account.see": ["seller", "See the accounts its money goes to"], "account.change": ["seller", "Change where its money goes"], "reports.see": ["seller", "See what sells and what is out of stock"], "seller.close": ["seller", "Pause it, or leave the store for good"],
  "store.people": ["store", "Decide who works for the store"], "store.open": ["store", "Open the store to customers, and pause it"], "plan.see": ["store", "See the store's plan and what it owes"], "plan.change": ["store", "Choose another plan"], "sellers.see": ["store", "See the store's sellers"], "sellers.invite": ["store", "Invite sellers"], "sellers.decide": ["store", "Approve, suspend and close sellers"],
  "offers.decide": ["store", "Approve and refuse what sellers offer"], "orders.rules": ["store", "Decide how many days goods can be sent back"], "disputes.decide": ["store", "Decide about complaints"], "ratings.moderate": ["store", "Take down ratings"],
  "payouts.propose": ["store", "Prepare payouts to sellers"], "payouts.approve": ["store", "Approve payouts to sellers"], "ledger.correct": ["store", "Correct the books with a new line"], "ledger.rules": ["store", "Change how the books are kept"],
}
const TITLES = { seller: "As a seller", store: "For the store" }
/** A right that is newer than this dashboard still shows, by its own name. */
export const wordOf = (right: string) => WORDS[right]?.[1] ?? right
export const known = Object.keys(WORDS)
export const inGroups = (rights: string[]) => (["seller", "store"] as const).map((g) => ({ title: TITLES[g], rights: [...known.filter((r) => WORDS[r]![0] === g && rights.includes(r)), ...(g === "store" ? rights.filter((r) => !WORDS[r]) : [])] })).filter((g) => g.rights.length)
