import type { Help } from "./words"

/** For businesses that run a store of their own. How to write one: docs/architecture/HELP-PAGES.md. */
export const STORE: Help[] = [
  { id: "open", title: "Open your store", say: "From the invitation to a store that customers can visit.", at: ["/admin/open", "/admin"], needs: ["opening"],
    text: `
Nobody sees your store until you publish it. You can stop after any step and go on another day.

1. Open the invitation link that the platform sent you, and sign in. The link works once and for seven days.
2. Go to “Open a new shop”. Type the name that customers see.
3. Look at the short name under it. It becomes part of your web address, and you can't change it once the store is public.
4. You may see the question “Who sells in it?”. Choose “Only this company” for a store of your own, or “Other businesses too” for a [marketplace](store/sellers). You can't change this later.
5. Choose how you want to pay for the store, and then a plan. [More about plans](store/plan)
6. Press “Make the shop”. That takes about a minute.
7. Follow the steps under “Set up and publish”. [How the steps work](store/set-up)

**Before customers can buy,** your store needs four things: an [account for your money](store/account), a [way of delivery](store/delivery), at least one [product](store/products), and to be published.

Customers order without an account of their own. They give their name and address with each order.

**The link doesn't work any more?** Ask the platform for a new one.`,
    rests: [{ file: "src/people.ts", has: "older than seven days" }] },

  { id: "set-up", title: "Set up and publish", say: "The five steps, and what is needed before you can publish.", at: ["/admin/setup"],
    text: `
Five steps lead you from an empty store to a public one. The top of the page shows where you are and whose turn it is.

| Step | What you do |
|---|---|
| “Look and contact” | Choose a design and colours, add your logo, and say how customers reach you |
| “Pages” | Write about delivery, returns, privacy and contact |
| “Home page and links” | Choose what customers see first, and link your pages |
| “Address and money” | Add the [account for your money](store/account), your first [products](store/products) and a [way of delivery](store/delivery) |
| “Publish” | Look at everything once more, and make it public |

- **“Needed to open”** stands beside what can't wait. All the rest you can do later.
- **“Begin this page”** makes a page with lines that say what to write there. Put your own words in their place. A page that still has such lines can't become public.
- **“Look at the draft as a customer”** shows your store as it will be, before anybody else sees it.

## Publish

1. Go to the last step.
2. Tick what should become public. The page checks at once whether something stands in the way.
3. Press “Publish the shop”.

Later changes wait in the same place until you publish them too.

**You see “The platform owner’s turn”?** Then the platform does the next step, and you can go on with the others.` },

  { id: "look", title: "Change texts, pictures and the look", say: "Pages, articles, menus and what customers see first.", at: ["/admin/texts", "/admin/collections/pages", "/admin/collections/articles", "/admin/collections/topics", "/admin/collections/menus", "/admin/collections/pictures", "/admin/collections/shops"],
    text: `
You find everything that customers read under “Words and pictures” in the menu.

- **“Pages”** are for what stays, such as delivery and returns.
- **“Articles”** are for advice and news. You can choose a later day, and customers see the article from then on.
- **“Menus”** decide where the links at the top and at the bottom lead.
- **“Pictures”** holds what you have added. Use only pictures that are yours, or that you may use.
- The design, the colours and your contact details are under “Shops”. Open your store there.

**“Save draft”** keeps your work, and customers see nothing of it. **“Publish”** makes it public.

“All texts” shows in one list what customers see, what isn't public yet, and what could be better.

**Something went wrong?** Open the text and look under “History”. You can bring back an earlier version.` },

  { id: "account", title: "Say where your money goes", say: "Add the bank account or wallet that your sales are paid into.", at: ["/admin/money"], needs: ["opening"],
    text: `
Nobody can pay in your store before you say where the money goes. You do this under “Money and plan”.

1. Press “Confirm that it is you”, and sign in again. The page asks for this because it is about money.
2. Choose Mobile Money or a bank, and then the network or the bank.
3. Type the number and press “Show the name on it”.
4. Read the name. Is it your business? Then press “Yes, add this account”.

We keep the bank's name, the name on the account and the last digits. We don't keep the whole number.

**The name is another than your business's?** You can still add the account. The platform looks at it before customers can pay.

## Change the account

Your first account counts at once. Another one counts after three days or more, and the page names the day. Until then the money goes to the old account.

Every owner of the store gets an email about the change where emails are switched on. **It wasn't you?** Press “Take it back” and tell the platform at once.

[What your plan costs](store/plan) stands on the same page.`,
    open: [
      { say: "When the payment service pays your sales out to your account, and what it keeps for each payment. Ask the platform before you count on a day or an amount.", ask: "On which day a store's own sales reach its account, and which fee is taken from them.", waits: ["paystack", "owner"] },
      { say: "Whether every Mobile Money wallet can receive a store's sales. If yours is refused, use a bank account.", ask: "Whether a Mobile Money wallet works as the account of a store. Never tried with Paystack itself.", waits: ["paystack"] }],
    rests: [{ file: "../backend/src/receiving/receiving.service.ts", has: "RECEIVING_WAIT_DAYS || 3" }] },

  { id: "plan", title: "Your plan and what it costs", say: "Three ways to pay for your store, and how to change.", at: [], needs: ["opening"],
    text: `
First you choose how to pay, and then a plan of that way:

- **“A fixed price each month”** stays the same, whatever you sell.
- **“A share of each sale”** costs nothing until you sell.
- **“A lower price each month, and a smaller share of each sale”** is some of each.

The price stands beside each plan, before you choose it. So do the number of products, people and web addresses that go with it, and whether the first days or months cost less. Such a beginning counts once for each business, and not again for a second store.

## Change your plan

1. Go to “Money and plan” and open “Change the plan”.
2. Choose, and press “Choose this plan”.

If this month is charged already, the new plan begins with the next one. The page shows from when.

**A smaller plan takes nothing away.** Your products and people stay. You only can't add more than the plan allows.

**A price changes?** You keep the terms that you agreed to, until you choose a plan again.`,
    open: [
      { say: "How you pay the monthly price. The store shows what is to pay, and nothing is taken by itself.", ask: "How a store pays its monthly price. Nothing collects it yet, and the figures aren't typed in.", waits: ["owner"] },
      { say: "How prices are shown in Ghana. They are worked out in cedis from a price in dollars, and may still change before the first store pays.", ask: "Whether a plan priced in dollars and shown in cedis is allowed in Ghana.", waits: ["lawyer"] }] },

  { id: "delivery", title: "Say how goods reach customers", say: "Ways of delivery, where they go, and what they cost.", at: ["/admin/delivery"], needs: ["opening", "delivery"],
    text: `
Customers can't order before there is a way for the goods to reach them. You set this under “Deliveries”.

1. Choose what happens: somebody brings it, it goes to a bus station, a rider brings it, or “The customer picks it up”.
2. Write what customers read, such as *Delivery in Accra*.
3. Choose the whole country, or “Only some regions”.
4. Type the price. Write 0 when it costs nothing.
5. Do you want to give free delivery for large orders? Type the amount from which it is free.
6. For the same or the next day, say until which hour people have to order.
7. Tick the days without delivery, and press “Add it”.

You can add several ways, and customers choose one.

- **The customer pays the rider directly?** Choose the way that says so. Then nothing is added to the order for delivery.
- **Not for now?** Press “Switch off”. “Switch on” brings it back.

A change shows after about a minute and counts for new orders. Before your first product is in the store, it waits for that product.` },

  { id: "products", title: "Add and change products", say: "Put something on sale, change its price, and count your stock.", at: ["/business/[store]/products", "/admin/shop-products"], needs: ["registry", "catalogue"],
    text: `
You find your products on the page of your store under “Businesses and their people”. Choose the store there, and then “Products”.

1. Press “Add a product”.
2. Write the name and a description, as a customer would say it. Leave out prices and phone numbers.
3. Add pictures. The first one is the one that customers see in lists.
4. Type the price, and how many pieces you have.
5. For sizes or colours, press “Add a version, such as another size or colour”. Each one has its own price and count.
6. Press “Save”, and then “Save and put on sale”.

You see “Save and ask to show it” instead? Then somebody else in your store decides what is sold.

## Later

- **A new price or count** shows in the store as soon as you save it.
- **New words, pictures and versions** show after “Save and show to customers”.
- **New stock?** Count everything on your shelf again, also what is sold and not yet sent. Type that number, and don't add it to the old one.
- **Not selling it for a while?** Pause it under “Stopping”. “End it for good” can't be taken back.

Only new goods, sold by the piece. Your plan says how many products you can have.

**The page says “They come from the PIM”?** Then your products are looked after in another system, and you can't change them here.` },

  { id: "orders", title: "Pack and send orders", say: "What to do from a paid order until the customer has it.", at: ["/business/[store]/orders", "/business/[store]/orders/[part]", "/admin/orders"], needs: ["registry", "parts"],
    text: `
“To send” shows what is paid and has to go out. Send nothing that isn't paid. An order comes to this list by itself once it is.

1. Open the order. “What to do now” says what comes next.
2. Pack the goods. “Print the packing slip” gives you the address on paper.
3. Send them. Write who takes them and the tracking number, if there is one. Then press “I have sent this”.
4. Press “It arrived” once the customer has them. The days for sending goods back begin then, so press it only when it is true.

- **You send it in several parcels?** Change the number of pieces before you press.
- **The customer comes for it?** Press “Ready to collect”, and later “It was collected”.
- **It came back?** Press “It came back” and say why. Then you can send it again.
- **You can't send it?** Open “Cancel goods”, choose the pieces and press “Cancel and pay back”. This can't be undone.
- **The customer wants to send something back?** Read [when goods come back](store/money-back).
- **It says “Test”?** No real money was paid. Send nothing.

Use the customer's address and phone number only for this order. They disappear from the page once it is finished.

**Do other businesses sell in your store?** Then you see their orders here too. Each seller sends their own goods. Look at “Orders that need a person” first, if it is there.

**Your goods go through ERPNext?** Then follow the steps that stand beside each order in the dashboard, under “Orders”.` },

  { id: "money-back", title: "When goods come back, or money does", say: "Returns, and paying back a part of the price.", at: [], needs: ["registry", "parts"],
    text: `
Customers can send goods back for some days after delivery. You find such orders under “Returns”.

1. Open the order, and read what comes back and why.
2. Press “Agree”, or “Refuse” and say why. The customer reads your words.
3. Wait until the goods are here. Nothing is paid back before that.
4. Look at the goods and press “They are here, pay back”. You choose whether the delivery is paid back too.

The goods never come? Press “They aren’t coming”. The customer then gets no money.

**The customer keeps the goods, but something is wrong with them?** Open “Pay back part of the price”.

**Money that is paid back can't be fetched again.** So read the amount before you press.

## How many days

Your store says for how many days goods can come back. It is 14 at first. On the page with your orders, under “Sending goods back”, somebody with the right to it can change the number. The new number counts for new orders only.

Write the same number on your page about returns.`,
    open: [
      { say: "Who bears the payment service's fee when money goes back to a customer. The service doesn't return its fee, so a refund may cost you something.", ask: "Who bears Paystack's fee and the refund itself: the store, the seller or the platform.", waits: ["paystack", "owner"] },
      { say: "Whether the law gives your customers more days or more rights than your store does.", ask: "Which rights to send goods back the law gives customers, in Ghana and in each country that is sold to.", waits: ["lawyer"] }],
    rests: [{ file: "../backend/migrations/parts/0001_parts.sql", has: "14 where there is no row" }] },

  { id: "questions", title: "Answer your customers", say: "Questions, requests to send something back, and ready-made answers.", at: ["/admin/requests", "/admin/collections/ready-answers"],
    text: `
What customers write in your store comes to “Customers’ questions”. Urgent ones stand first, and then whoever has waited longest.

1. Open a question. The top of the page says what to do next.
2. Write your answer, or put in a ready-made one and change what is needed.
3. Press “Send answer”, or “Send and close” when nothing is left to do.

- **“Keep as a note for staff”** is only for your colleagues. The customer never sees it.
- **The customer gave no email?** Then nobody tells them about your answer. Call them or write to them too.
- **You give the same answer often?** Save it under “Ready-made answers”.

The store's history says who opened a question, because it shows the customer's name and contacts. Open only what you need for your work.

**Nothing comes in?** Somebody has to switch this on in the store's settings, under “Help”.` },

  { id: "reviews", title: "Reviews of your products", say: "Show them, refuse them for a good reason, and answer.", at: ["/admin/collections/reviews"],
    text: `
Only people who bought the product can write a review. Nobody sees it before somebody of your store has read it.

1. Open the review and read it.
2. Choose “Show it”, or “Refuse it” with a reason. The customer reads the reason.
3. Save it.

**Show every honest review,** also one with few stars. Hiding bad ones misleads your customers, and many countries forbid it.

You can write an answer. Everybody can read it, so leave out what you know about the customer or the order.` },

  { id: "numbers", title: "How your store is doing", say: "Visits, what sells, and what is left after costs.", at: ["/admin/totals", "/admin/goods", "/admin/profit", "/business/[store]/sells", "/admin/wants", "/admin/referrals", "/admin/collections/referrers", "/admin/customers"],
    text: `
| Page | What it tells you |
|---|---|
| “From visits to orders” | How many people came, and at which step they stopped |
| “What sells” | What sells best, what is sold out, and what lies on the shelf |
| “Sales and profit” | What came in, what it cost, and what is left |
| “Asked for” | What customers want and you don't have |
| “Customers” | Who has ordered |
| “Referral partners” | Who sends you customers, and which orders came that way |

You see only the pages that are switched on and that you may read.

- **Today isn't in the numbers** for sales, because the day isn't over.
- **“Sales and profit” shows no profit while a cost is missing.** It lists what is missing, so that no wrong number stands there.
- These pages help you to decide. They are not your books, and not for your taxes.` },

  { id: "people", title: "Let others work with you", say: "Invite people, choose what they may do, and end it again.", at: ["/admin/people", "/business/[store]", "/business/[business]"],
    text: `
Never share your password. Give everybody an access of their own.

## For the dashboard

Here people look after texts, pictures, customers' questions and numbers.

1. Go to “People and shops”. Under “Invite somebody” choose a role, such as “Customer support”.
2. Press “Make an invitation link”.
3. Send the link to that person yourself. It works once, for seven days, and shows only now.

“What you may do” shows everybody their own access.

## For products, orders and money

These have a list of their own, under “Businesses and their people”. Choose the store there, tick what the person may do, and send them the link in the same way.

**Somebody who does both needs both invitations.** And when somebody leaves, take them out in both places.

## Good to know

- Give only what somebody needs for their work. You can add more later.
- Somebody helps for a short time? Choose a last day, and the access ends by itself.
- A change counts at once.
- Make somebody an owner only if they may do everything, and also decide about you.
- Your plan can limit how many people work in the store.`,
    rests: [{ file: "../backend/src/registry/people.ts", has: "older than seven days" }] },

  { id: "close", title: "Close the store for a while", say: "For a holiday, or when something is wrong.", at: ["/admin/people?see=shop"],
    text: `
1. Go to “People and shops” and choose “Closing and data”.
2. Press “Close this shop for now”.

Customers then find a short page that says the store is closed. They can still open the pages of orders they have made. **Paid orders still have to be sent.**

“Open the shop again” ends it. Both reach your customers within about 15 seconds.

**Only one product is the problem?** Then [pause that product](store/products) and leave the store open.

On the same page “Download the shop’s data” gives you a file with your settings, texts and history. Orders and customers aren't in it.` },

  { id: "web-address", title: "Use your own web address", say: "Bring a domain such as www.brand.com to your store.", at: ["/admin/collections/domains"],
    text: `
Your store has an address from the first day. If you own a domain, customers can find the store there.

1. Go to “Domains” and add your domain, best with www in front.
2. The page shows a record. Copy it to the place where you bought the domain, in the settings called DNS.
3. Come back and press “Check now”. This record shows us that the domain is yours.
4. The page then says what to do next, such as adding a second record.
5. Once the domain works, press “Use it as the shop's address”.

It can take some hours until a new record is seen everywhere. We look again by ourselves, so you don't have to wait on the page.

**Leave the records where they are.** Without them the domain stops working after some days, and the store goes back to its first address.

The first address goes on working and leads people to the new one.` },

  { id: "sellers", title: "Let others sell in your store", say: "Invite sellers, check them, and set the terms.", at: ["/admin/sellers"], needs: ["sellers"],
    text: `
This is for a marketplace, a store where other businesses sell too. The platform opens it for new sellers.

## Before the first seller

Go to “Terms and settings”.

1. Say which commission you keep, and the other figures that a new seller is offered.
2. Publish the terms for sellers. A lawyer has to check them first. The text that stands there is only a start.

## A new seller

1. Under “Invite a seller” press “Make a link”, and send it to one person yourself.
2. They say who they are, agree to the terms and send it to you.
3. Open their application. Is this who they say they are, and may they sell this?
4. Press “Approve”, “Send back” or “Refuse”. For the last two you say why, and the seller reads it.

With your approval they can begin at once. [You look at each offer](store/offers) before customers see it.

## Later

- **New figures** count for sellers who come afterwards. Those you have keep what they agreed to.
- **New terms** have to be agreed to by every seller, by a day that you choose.
- **“Suspend”** stops new sales at once. Paid orders are still sent or paid back.
- **“Close for good”** can't be undone.

Nobody decides about a seller they work for themselves. Ask a colleague.`,
    open: [
      { say: "Whether your store or the platform checks new sellers. At first it is your store, and the platform can overrule you.", ask: "Who checks new sellers and who judges disputes: the store at first, and the platform can overrule it.", waits: ["owner"] },
      { say: "The words of the terms. No lawyer has checked them, so they are only for a trial with sellers you know.", ask: "The terms for sellers.", waits: ["lawyer"] },
      { say: "Which commission is usual. Nothing is suggested to you.", ask: "Whether the platform suggests or limits a commission.", waits: ["owner"] }] },

  { id: "asking", title: "Answer a business that asks to sell", say: "What to check before you say yes, and how the link reaches them.", at: ["/admin/joining"], needs: ["joining", "sellers"],
    text: `
In a marketplace, other businesses can ask on a page of your store whether they may sell there. The platform switches that page on. The requests wait under “Asking to join”.

1. Open the request and read what the business sells.
2. **Find out whether they really wrote.** Anybody can type any name and any email address. Look up the business's phone number or website yourself, not in the request, and ask there.
3. Press “Yes, make a link”, or “No”.
4. After a yes, press “Copy the link” and send it to them yourself. The link works once and for seven days.

Your yes only invites them. They sign in, say who they are and agree to the terms. You check that under “Sellers”, and nobody sells before. [More about sellers](store/sellers)

**No email goes out by itself,** neither after a yes nor after a no. Write to the business if you want them to know.

**The link is lost?** Open the request again and press “Make a new link”. The old one still works until its seven days are over. You can withdraw it under “Sellers”.

A request is deleted by itself 90 days after it came in, or 30 days after your answer.` },

  { id: "offers", title: "Look at what sellers offer", say: "Let an offer into your store, or send it back.", at: ["/admin/offers"], needs: ["catalogue"],
    text: `
Nothing of another seller shows in your store before somebody of yours has looked. What waits stands under “Sellers' offers”.

1. Open the offer. Beside each change you see what customers see now.
2. Go through the four questions on the page, such as whether the goods are real and may be sold here.
3. Press “Show it in the shop”, or say what has to change and press “Send it back”. The seller reads your words.

A new price or a new number of pieces counts at once, without you. New words, pictures and versions come here first, and customers see the old ones until you decide.` },

  { id: "disputes", title: "Decide a dispute", say: "When a customer and a seller don't agree.", at: ["/admin/sellers?see=disputes"], needs: ["sellers"],
    text: `
This is about goods of other sellers. For what your store sells itself, the customer writes to you under “Customers’ questions”.

1. First the seller has some days to answer. The page names the last one.
2. After that it is your turn. Read what both have written, and look at the pictures.
3. Something is missing? Write to both of them.
4. Under “Decide” type how much the customer gets back. Write 0 for nothing. Say why, because both of them read it.

Your decision isn't carried out at once. For some days both can ask the platform to look again, and what the platform decides is final.

- **They can agree without you.** The seller can offer an amount, and the customer can accept it.
- **An email didn't go out?** The page shows it. Send it again, or tell the person in another way and press “I have told them”. Their days begin only then.
- **You work for this seller yourself?** Then a colleague has to decide.

Pictures are deleted 90 days after the dispute is over.`,
    open: [
      { say: "How many days each side has. Your store can choose them under “Terms and settings”.", ask: "The days of a dispute: 14 to open one, 3 to answer, 3 to ask the platform. The builders chose them.", waits: ["owner"] },
      { say: "How long the words of a dispute are kept.", ask: "How long the words of a dispute, and the details of refused applicants, are kept.", waits: ["lawyer", "owner"] }],
    rests: [{ file: "src/components/seller-disputes.tsx", has: "They are deleted 90 days after the dispute is over." }] },

  { id: "ratings", title: "Read what buyers say about sellers", say: "Before everybody else can read it.", at: ["/admin/sellers?see=ratings"], needs: ["sellers"],
    text: `
Buyers can give a seller one to five stars, and write a few words.

- **The stars always count.** Nobody can take them away.
- **The words** wait until you have read them. Press “Show it”, or choose why they aren't shown. Few stars is no reason.
- **The seller's answer** waits for you in the same way.

Nobody decides about a seller they work for themselves.` },

  { id: "sellers-money", title: "Your sellers' money", say: "What belongs to whom, and how a payout is made.", at: ["/business/[store]/money", "/business/[store]/money/rules"], needs: ["registry", "ledger"],
    text: `
This page is for a store where other businesses sell too. It shows what belongs to each seller now, and what is left for the store.

Which of two ways your store uses stands under “How money is handled here”:

- **“At once, from Paystack”:** each seller gets their share with every payment. You have no payouts to make.
- **“Later, in a payout”:** the money waits, and you pay it out as below.

## Make a payout

It takes two people, so that nobody pays money out alone.

1. Choose the seller and press the button that begins with “Prepare a payout”.
2. Another person opens “Payouts to finish” and presses “Approve”.
3. Pay the amount yourself, in the bank or at Paystack. **This page sends no money.**
4. Press “It is paid” and write down the reference of the bank.

It didn't work? Press “It wasn’t paid” and say why. The money is the seller's again.

## Something is wrong in the books

Open the seller, and then “Ask for a correction”. A second person has to say yes. Nothing is ever deleted: a correction is a new line.

Money of an order waits while a return or a dispute is open.`,
    open: [
      { say: "After how many days sellers are paid, and which of the two ways is allowed. Promise your sellers no day yet.", ask: "The days until a payout (7, and 14 while a seller is new, are the builders' choice), and whether sellers' money may wait in the platform's account at all.", waits: ["paystack", "lawyer", "owner"] },
      { say: "Whether the platform may take payments for other businesses. Until that is answered, only trials with test payments are possible.", ask: "Whether the platform may take payments for other businesses, and with which permission.", waits: ["lawyer", "paystack"] },
      { say: "Who bears the payment service's fee, and what happens when a seller owes money after a refund.", ask: "Who bears Paystack's fee and refunds of divided payments, and whether debt may be kept back from later sales.", waits: ["paystack", "lawyer", "owner"] }] },
]
