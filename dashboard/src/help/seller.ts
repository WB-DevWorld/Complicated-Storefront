import type { Help } from "./words"

/** For businesses that sell in somebody else's store. How to write one: docs/architecture/HELP-PAGES.md. */
export const SELLER: Help[] = [
  { id: "begin", title: "Begin to sell", say: "From the invitation to the day when customers can buy from you.", at: ["/selling", "/selling/invitation", "/selling/[app]", "/selling/[app]?see=details"], needs: ["sellers"],
    text: `
You need an invitation from the store. It is a link that works for seven days and for one person. Some stores have a page *Sell with us* where you can ask for one.

1. Open the link and sign in with AccessLobby.
2. Fill in who you are and what you want to sell. Customers see only the name at the top.
3. Read the terms. If you agree, tick the box and press “Agree to the terms”.
4. Look at what the store keeps of each sale and how you are paid. Press “Send to the store”. With sending you agree to these figures.

The store then checks you. You read the answer on the same page:

- **Approved:** you can add [offers](seller/offers).
- **Sent back:** the store says what is missing. Change it and send it again.
- **Refused:** the store says why. To try again you need a new invitation.

**Before customers can buy from you,** you need three things: an [offer](seller/offers) that the store has let through, a [way of delivery](seller/delivery), and an [account for your money](seller/account).

Later you can [pause or stop](seller/stop), and [let others help you](seller/people). All the numbers stand under [days and limits](seller/days).`,
    open: [
      { say: "Whether the store's terms are checked by a lawyer. If the page calls them a draft, they are only for a trial.", ask: "The final terms for sellers.", waits: ["lawyer"] }],
    rests: [{ file: "../backend/src/sellers/sellers.service.ts", has: "LINK_DAYS = 7" }] },

  { id: "offers", title: "Add an offer", say: "One product with your price, and what happens after you send it.", at: ["/selling/[app]?see=offers"], needs: ["sellers", "catalogue"],
    text: `
An offer is one product with your price. Only new goods, sold by the piece. While you are new, there is [a limit](seller/days) to how many you can have at once.

1. Press “Make a new offer”.
2. Write the name and a description. Leave out prices and phone numbers.
3. Add pictures. The first one is the one customers see in lists.
4. Type your price, and how many pieces lie on your shelf. Count those too that are sold and not yet sent.
5. For sizes or colours, press “Add a version”. Each has its own price and count.
6. Press “Save and ask the store to look”.

Nobody can buy it until the store has let it through. If the store sends it back, you read why. Change it and ask again.

## Later changes

- A new price or count shows in the shop at once.
- New words, pictures and versions wait until the store has looked. Until then customers see the offer as it was.

**Got new stock?** Count the whole shelf again and type that number. Don't add the new pieces to the old number.

**Not selling it for a while?** Use the button to pause it, under “Stopping”. Ending it for good can't be taken back.` },

  { id: "delivery", title: "Say how your goods reach customers", say: "The ways of delivery, their price, regions and days.", at: ["/selling/[app]?see=delivery"], needs: ["sellers", "delivery"],
    text: `
Customers can't pay for your goods before there is a way for them to arrive.

1. Choose what happens: you deliver, a rider brings it, it goes by bus, or the customer picks it up.
2. Write what customers read, such as *Delivery in Accra*.
3. Choose the whole country or only some regions.
4. Type your price. Write 0 when it costs nothing.
5. For delivery on the same or the next day, say until which hour people have to order.
6. Tick the days without delivery.

A customer pays this once for all they buy from you in one order. Other sellers in the same order have their own delivery.

If the customer pays the rider directly, the choice says so and costs nothing in the shop.

A change counts for new orders. You can switch a way off and on again at any time.` },

  { id: "account", title: "Say where your money goes", say: "Add your bank account or Mobile Money wallet, or change it.", at: ["/business/[place]/account"], needs: ["registry", "receiving"],
    text: `
Nobody can pay for your goods until you have an account here. It can be a bank account or a Mobile Money wallet.

1. Confirm that it is you, with your password or passkey.
2. Choose Mobile Money or a bank, then the network or the bank, and type the number.
3. Press “Show the name on it” and read the name. Is it yours? Then press “Yes, add this account”.

We keep the bank's name, the last digits and the name on the account. We don't keep the whole number.

**The name is another than your business's?** Then the platform looks at it first. Until that is done nobody can pay for your goods.

## Change the account

Your first account counts at once. For another one, add it and then press “Use this one”. It usually counts after three days, and this page shows the day. This protects you if somebody else gets into your account. If it wasn't you, press “Take it back” and tell the store.`,
    open: [
      { say: "Whether every Mobile Money wallet can receive money from sales. If yours is refused, use a bank account.", ask: "Whether a Mobile Money wallet works as the account of a seller. Never tried with Paystack itself.", waits: ["paystack"] }],
    rests: [{ file: "../backend/src/receiving/receiving.service.ts", has: "RECEIVING_WAIT_DAYS || 3" }] },

  { id: "orders", title: "Send an order", say: "Pack, send, and what to do when something goes wrong.", at: ["/business/[place]/orders", "/business/[place]/orders/[part]"], needs: ["registry", "parts"],
    text: `
“To send” shows what is paid and has to go out. Don't send anything that isn't paid.

1. Open the order. The page says at the top what to do now.
2. Pack the goods. “Print the packing slip” gives you the address on paper.
3. Send them. Then write who takes them and the tracking number, if there is one, and press “I have sent this”.
4. When the customer has them, press “It arrived”. The [days for sending goods back](seller/returns) begin then, so press it only when it is true.

- **You can send in several parcels.** Change the number of pieces before you press.
- **The customer picks it up?** Press “Ready to collect”, and later “It was collected”.
- **It came back?** Press “It came back” and say why. Then you can send it again.
- **You can't send it?** Open “Cancel goods” and choose the pieces. The customer gets their price back. This can't be undone.
- **The Delivery Engine carries your goods?** Then you only pack them. The page writes down by itself what happens to them.

Use the customer's address and phone number only for this order. They disappear from the page once the order is finished.` },

  { id: "returns", title: "When goods come back", say: "Agree or refuse, and pay the customer back.", at: [], needs: ["registry", "parts"],
    text: `
Customers can send goods back for some days after delivery. The store decides how many. The usual number is 14. [More about days](seller/days)

1. A customer asks. You find it among your orders, under “Returns”, and read what they send back and why.
2. Press “Agree”, or “Refuse” and say why. The customer reads your words.
3. Wait until the goods are here. Nothing is paid back before that.
4. Press “They are here, pay back”. You can also pay back the delivery.

If the goods never come, press “They aren’t coming”. The customer then gets no money.

**The customer keeps the goods, but something is wrong with them?** Open “Pay back part of the price”.

**The customer isn't content with your answer?** They can open a [dispute](seller/disputes).

**The order is finished?** Then only the store can still pay something back.`,
    open: [
      { say: "Who bears the payment service's fee when money goes back to a customer.", ask: "Who bears the fee of a refund, the seller or the store, when a payment was divided.", waits: ["paystack", "owner"] },
      { say: "Whether a law gives customers more days or other rights than the store does. Where it does, the law counts.", ask: "The rights of customers to send goods back, in each country where sellers sell.", waits: ["lawyer"] }],
    rests: [{ file: "../backend/src/parts/see.ts", has: "RETURN_DAYS = 14" }] },

  { id: "disputes", title: "When a customer complains", say: "Answer in time, offer money, or ask the platform.", at: ["/selling/[app]?see=disputes", "/business/[place]/disputes"], needs: ["sellers"],
    text: `
A customer who isn't content can open a dispute, until 14 days after delivery in most stores. You find it under “Disputes”.

1. **Answer in time.** You usually have three days, and the page names the last one. After that it is decided without your words.
2. Say what happened. The customer and the store read it. Pictures help: add up to six.
3. You can offer to pay something back, or pay back all of it. If the customer accepts, the dispute is over.
4. If you don't agree with each other, the store decides, and you read why.
5. Is the decision wrong? You usually have three days to ask the platform to look again. What the platform decides is final.

In your words and pictures, leave out names, addresses, phone numbers and anything about other customers. Pictures are deleted 90 days after the dispute is over.`,
    open: [
      { say: "How long the words in a dispute are kept.", ask: "How long the words of a dispute are kept after its end.", waits: ["owner"] }],
    rests: [{ file: "../backend/migrations/sellers/0002_disputes.sql", has: "answer_days integer not null default 3" }, { file: "../backend/migrations/sellers/0002_disputes.sql", has: "appeal_days integer not null default 3" }, { file: "../backend/src/sellers/pictures.service.ts", has: "PICTURE_DAYS = 90" }, { file: "../backend/src/sellers/pictures.service.ts", has: "const MOST = 6" }] },

  { id: "ratings", title: "What buyers say about you", say: "Stars, words and your answer.", at: ["/selling/[app]?see=ratings"], needs: ["sellers"],
    text: `
Buyers can give one to five stars once their goods have arrived, for 90 days.

- The stars always count.
- The store reads the words before anybody else. It can leave them out only for certain reasons, such as private details. Few stars is not one of them.
- You can answer. The store reads your answer too, before others see it. Be friendly and short, and don't write anything private about the buyer.`,
    rests: [{ file: "../backend/src/sellers/ratings.service.ts", has: "DAYS = 90" }] },

  { id: "money", title: "Your money", say: "What is yours, what can be paid out, and every movement.", at: ["/business/[place]/money", "/selling/[app]?see=terms"], needs: ["registry", "ledger", "sellers"],
    text: `
“Money” shows what is yours now, what can be paid out, and every sale, fee and refund. “Terms” says what the store keeps of each sale, and which of these two ways your store uses:

- **The store pays you.** You get the money some days after delivery. While you are new it can take longer. It waits while a return or a dispute is open.
- **You get your share of each payment.** What goes back to a customer is then kept from your next sales.

[Where the money goes](seller/account) is another page.

If more went back to customers than you sold, the page says “You owe”.`,
    open: [
      { say: "On which day the money reaches your account, and which fee the payment service takes. Ask the store before you count on a day or an amount.", ask: "The day when a seller's share reaches the account, and who pays the payment service's fee.", waits: ["paystack", "owner"] }] },

  { id: "sells", title: "What sells", say: "What sells best, what is sold out, and what lies too long.", at: ["/business/[place]/sells"], needs: ["registry", "goods"],
    text: `
This page shows what sold in the last days, what is sold out, and what lies on your shelf for long.

- **“Sells best”:** look here first when you order new stock.
- **“Sold out, and it sold lately”:** customers wanted these and couldn't buy them. Count your shelf again when new pieces come, and type the number in the [offer](seller/offers).
- **“Slow, with stock”:** at this pace the stock lasts for more than half a year. Look at the price, the pictures and the words.

Today isn't counted yet. “Not known yet” means that the orders or the stock were not read so far. Come back a day later.` },

  { id: "stop", title: "Pause, or stop selling", say: "A holiday, leaving for good, or a suspension.", at: [], needs: ["sellers"],
    text: `
- **Pause** for a holiday or when you have no stock. Customers can't buy from you, and you can press “Sell again” at any time. Paid orders still have to be sent.
- **Leave this store** closes your place for good. Paid orders still have to be sent or paid back. To sell there again you need a new invitation.
- **Suspended?** The page says why. Nothing new is sold until it is settled. If it is because of new terms, an owner of your business has to read and agree to them, under “Terms”. For anything else, talk to the store.` },

  { id: "people", title: "Let others help you", say: "Give somebody only what they need.", at: ["/business/[place]"], needs: ["registry"],
    text: `
1. Go to “Invite somebody” and tick what they may do, such as sending orders or changing offers.
2. Press “Make an invitation link” and send the link to them yourself. It works once, for seven days, and shows only now.
3. They sign in with their own account. Never share your password.

You can change or remove somebody's access at any time, and it counts at once. Give somebody “Everything, as an owner” only if they may also decide about you.` },

  { id: "days", title: "Days and limits", say: "The usual numbers on one page.", at: [], needs: ["sellers"],
    text: `
The store can choose other numbers. Those on your own pages are the ones that count.

| What | Usually |
|---|---|
| Your invitation works | 7 days |
| You are new for | 90 days |
| Offers at once while you are new | 50 |
| Paid orders not yet sent while you are new | 20 |
| Another account for your money counts after | 3 days |
| Customers can send goods back | 14 days after delivery |
| Customers can open a dispute | From paying until 14 days after delivery |
| You can answer a dispute | 3 days |
| You can ask the platform to look again | 3 days |
| Buyers can rate you | 90 days after delivery |
| New terms: time to agree | At least 14 days. The page names the last day |`,
    open: [
      { say: "How many days pass until you are paid. Your store's own figures count.", ask: "The usual days until a payout, for new sellers and for others.", waits: ["paystack", "owner"] }],
    rests: [{ file: "../backend/migrations/sellers/0001_sellers.sql", has: "new_days integer not null default 90" }, { file: "../backend/migrations/sellers/0001_sellers.sql", has: "new_offers integer not null default 50" }, { file: "../backend/migrations/sellers/0001_sellers.sql", has: "new_orders integer not null default 20" }, { file: "../backend/migrations/sellers/0002_disputes.sql", has: "dispute_days integer not null default 14" }, { file: "../backend/src/receiving/receiving.service.ts", has: "RECEIVING_WAIT_DAYS || 3" }, { file: "../backend/src/sellers/sellers.service.ts", has: "days >= 14 && days <= 180" }, { file: "../backend/src/parts/see.ts", has: "RETURN_DAYS = 14" }, { file: "../backend/src/sellers/ratings.service.ts", has: "DAYS = 90" }] },
]
