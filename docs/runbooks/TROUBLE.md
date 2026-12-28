# When there is trouble

What to do for each kind, step by step. For whoever answers customers, whoever pays back, and whoever is woken. Who that is: [the jobs](../operations/SUPPORT-AND-NIGHT-DUTY.md).

**State on 28 December 2026:** put together from the runbooks of this repository and the other teams' answers. The steps for "the shop is away" and "close payment" were rehearsed on one computer. **No member of staff has tried any of it:** that is what [the practice day](PRACTICE-DAY.md) is for.

## Find your page

| At night, or something is broken | A customer has a problem | A seller, in a shop that has them |
|---|---|---|
| [The alarm rings: the shop is away](#the-shop-is-away) | [Paid, and no order](#paid-and-no-order) | [A seller doesn't send](#a-seller-doesnt-send) |
| [The alarm rings: something keeps failing](#something-keeps-failing) | [Charged twice](#charged-twice) | [Customer and seller don't agree](#customer-and-seller-dont-agree) |
| [The alarm is silent](#the-alarm-is-silent) | [Paid, and the goods are gone](#paid-and-the-goods-are-gone) | [A seller harms customers](#a-seller-harms-customers) |
| [Customers can't pay](#customers-cant-pay) | [The parcel didn't come](#the-parcel-didnt-come) | [A payout is wrong](#a-payout-is-wrong) |
| [Prices are wrong](#prices-are-wrong) | [Wants to send something back](#wants-to-send-something-back) | |
| [Somebody saw another person's data](#somebody-saw-another-persons-data) | [The refund hasn't come](#the-refund-hasnt-come) | |
| [Too many visitors, or robots](#too-many-visitors-or-robots) | [A bank complaint](#a-bank-complaint) | |
| | [Can't sign in](#cant-sign-in) | |
| | ["Delete my data"](#delete-my-data) | |
| | [Somebody pretends to be the shop](#somebody-pretends-to-be-the-shop) | |

## Always

1. **Say "I have it"** in the duty group, and since when customers feel it. One person leads.
2. **Stop the harm before you look for the cause.** When you aren't sure whether money is safe, [close payment](HOSTING.md#close-payment). It needs nobody's yes, orders already paid still arrive, and it can be opened again.
3. **Write down the time and what you did,** one line for each step.
4. **Don't** restart everything, clean up a server, change a price by hand, or release something new at night. Going back to the release before is allowed.
5. **Nothing private in a chat or a public issue:** the order's number, never a name, phone number, card or key.
6. **Stuck for 30 minutes?** Call the second called. If money or personal data is at risk, also whoever decides.

**Never ask a customer** for a card number, a PIN or a code that came by SMS. To be sure whose order it is, ask for the order's number **and** the email or phone number on it, and compare them in Medusa. Don't read out what stands there.

## At night, or something is broken

### The shop is away

*The alarm says "not answering", with what and since when.*

1. Open the shop on your phone, with Wi-Fi off. It opens: watch for five minutes. The alarm says "answers again" by itself.
2. Read which lines the alarm names:

   | It names | Look at |
   |---|---|
   | "The shop's server", with everything else | Step 3 |
   | Only "The shop's front page" | Cloudflare and `/intl`: [the shop is down](../operations/OPERATIONS.md#the-shop-is-down), point 2 |
   | "The product list" or "A product page", but not the server | Medusa. Go to step 5 |
   | "Medusa, the shop system" | Step 5 |

3. **Dokploy,** the shop's service. Stopped: press Deploy. Running: open Logs and read the newest lines. All services on that server away: the server itself is down, so look at the company that runs it, and call whoever decides.
4. **Was there a release in the last hours?** Go back: the workflow "Release to production", action `back`, with the link to the standing yes. GitHub can take a while to begin. Somebody who may push can do the same from a computer: `node deploy/release.mjs back production`.
5. **Medusa is away:** call Medusa's team. Customers see the shop without products, and nobody can order. If it answers now and then, close payment until its team says that it is well: a payment in the middle of a fault is the worst case.
6. **It answers again:** open the front page, a product and the basket yourself. If you closed payment, whoever decides says when it opens.
7. **In the morning:** look for [paid without an order](#paid-and-no-order) in that time, and write [the lesson](../operations/OPERATIONS.md#when-there-is-an-incident).

**What customers see meanwhile:** "Back in a moment". Longer than an hour: answer on WhatsApp with the words [below](#words-to-send).

### Something keeps failing

*The alarm says "something keeps failing". The shop answers, but the same thing went wrong several times within ten minutes.* If "not answering" stands in the title, start with [the shop is away](#the-shop-is-away).

| It names | What it means | Do |
|---|---|---|
| "Orders that aren't made" | Three times or more a customer reached the end and got no order. Some may have paid | **Close payment at once,** then [customers can't pay](#customers-cant-pay) from step 1. Look for [paid without an order](#paid-and-no-order) since the time in the alarm |
| "Pages or forms that fail" | Five or more pages or forms ended in a fault of ours | Read the newest lines in the shop's log. A release in the last hours: go back, as in [the shop is away](#the-shop-is-away), step 4. None: open the front page, a product, the basket and the search yourself. If only one page fails and nobody loses money, it can wait until the morning |
| "Signing in" | Ten or more sign-ins failed | [Can't sign in](#cant-sign-in), step 3. Guests can order, so nobody needs to be woken for it at night |

"Works again" comes by itself when it hasn't gone wrong that often for ten minutes. At night, with few visitors, that can also mean that nobody tried. So try it yourself before you go back to sleep.

### The alarm is silent

*No "all is well" by 08:00.*

1. Open the shop yourself. It is the only watch you have now, so look every hour until this is repaired.
2. Open ntfy on the phone: is the topic still there, is the phone online, has the phone switched the app off to save battery?
3. Did the other phone get it? Then it is your phone. If neither did, start the workflow "Alarm" with `on`. "The alarm is on" must then come within about two minutes, each time that you start it.
4. It doesn't come: the run's log on GitHub says why. Most likely the key of the ntfy account has ended.

### Customers can't pay

*Several customers say so, or `complete_failed` repeats in the log.* One customer whose card is refused is no fault of ours: they try another card, or ask their bank.

1. Look at [Paystack's status page](https://status.paystack.com): "Transactions" for Ghana, and "Checkout".
2. **Paystack has a fault:** close payment, so that customers read "you can't pay here for a short while" instead of failing. Their baskets stay. Open it again when Paystack says that it is over. For the yes, call whoever decides.
3. **Paystack is well:** put something in the basket and go as far as Paystack's page, without paying. Where does it stop?
   - Before Paystack's page: read the shop's log ([what each line means](../operations/OPERATIONS.md#what-the-log-says)). Mostly it is Medusa: call its team.
   - After paying: **close payment at once.** People may be paying without getting an order.
4. Afterwards look for [paid without an order](#paid-and-no-order) since the first complaint.

### Prices are wrong

*A price is plainly too low or too high, or zero.*

1. **One product:** a PIM Manager ticks "Not Sold Online" for it, or somebody sets it to draft in Medusa. **Many products:** close payment.
2. Call ERPNext's team. Prices come from ERPNext through the Bridge and Medusa. Don't correct one in Medusa: the next update overwrites it.
3. Write down the products, the wrong price and the hour it began.
4. **Orders already paid at the wrong price:** pack nothing of them. Whoever decides chooses: honour the price, or cancel, which pays everything back. Then call each customer the same day.

### Somebody saw another person's data

*A customer sees a name, address or order that isn't theirs, a list was sent to the wrong person, or a key or password may be known to others.*

1. **Call whoever decides, at any hour.** Before you repair anything.
2. **Stop it.** A page that shows it: take the shop off with "Switch the shop's path on or off", `off`. A login or key: switch the person off, or replace the key where it was made, then on the server, then restart.
3. **Keep the evidence.** Don't delete logs, and don't restart more than you must. Save the log lines, the release from `/healthz`, and the time. In the private list, not in GitHub.
4. **Write down:** what was seen, by whom, of how many people, from when to when.
5. **The law has a deadline, and whoever decides keeps to it.** Ghana's Data Protection Act, 2012 (Act 843), section 31, asks that the Data Protection Commission **and** the people concerned are told "as soon as reasonably practicable" ([the act](https://ghalii.org/akn/gh/act/2012/843/eng@2012-05-18); the Commission has [a form](https://dataprotection.org.gh/wp-content/uploads/2025/07/INCIDENT-BREACH-REPORT-FORM-DPC-SAMPLE.pdf)). A new law was in preparation in 2026. We haven't found out whether it is in force, and other countries' laws can apply to their customers. **Call a lawyer the same day.**
6. Tell nobody outside "nothing happened" until that is known.

### Too many visitors, or robots

*Pages are slow, or `shop_busy` goes on for more than a few minutes.* Customers with a basket are served first, by themselves. Follow [too many requests](HOSTING.md#too-many-requests). Never switch on Bot Fight Mode: it can stop Medusa's messages about orders.

## A customer has a problem

Answer first, repair after: "We have your message, and we are looking into it" within the hour if you can. Words to copy are [below](#words-to-send).

### Paid, and no order

*The money is gone from the card or phone, and the customer has no order.*

1. Ask for the email or phone number they used, the amount, the time, and Paystack's reference from its receipt.
2. **Medusa:** search the orders for that email or phone. There it is: send the customer its number. The page they closed was only the last one.
3. **Not there:** search the payment in Paystack.

   | Paystack says | Then |
   |---|---|
   | Failed or abandoned | Nothing was taken by us. A bank may show it as held for some days. Tell the customer, and to ask their bank if it doesn't come back |
   | Success, less than 30 minutes ago | Wait. Medusa compares its orders with Paystack every 15 minutes |
   | Success, longer ago | Give Medusa's team the reference. Don't make the order by hand, and don't refund yet: an order made late **and** a refund is the worst of both |
   | Success, and Medusa's team says that no order will come | Refund it **in Paystack**, because Medusa has nothing to refund. Tell the customer |

4. Close it only when the customer has an order or the refund is made. Two of these in one day: treat it as [customers can't pay](#customers-cant-pay).

### Charged twice

1. Look in Paystack for both payments, with their references. One of them is often only held and "failed": then the bank gives it back.
2. **Two orders in Medusa:** ask which one the customer wants. Cancel the other **before it is packed**. That refunds it, so don't refund again.
3. **One order, two successful payments:** give both references to Medusa's team, so that the right one is refunded. **INFERRED:** the one without an order is refunded in Paystack. Nobody has had this case.

### Paid, and the goods are gone

*Two people bought the last piece, or the shelf is empty.*

1. Look in ERPNext whether another store has it.
2. Call the customer the same day. Offer, in this order: wait until a named day, another product, all the money back.
3. Money back: cancel the order in Medusa. That refunds everything, delivery too. For a part of an order, refund that part under **Payments**.
4. Tell goods and books that the count was wrong.

If Medusa refused the order because the last piece went meanwhile, there is a payment and no order: [as above](#paid-and-no-order). The shop has told the customer that the goods are gone, and shows them the payment reference to send us. **They may not have paid:** Medusa refuses before it looks, so search the reference in Paystack first. If new stock comes in while such a payment is open, the customer's next look at that page can still make the order. So refund in Paystack before you book the stock in, or agree with the customer to wait for it.

### The parcel didn't come

1. Open the order in the dashboard. Which step is it at, and since when?
2. **Not sent:** give it to orders, now, and tell the customer the day.
3. **Sent, not delivered:** call the rider, or the bus station. Then the customer.
4. **Marked as delivered, and the customer says no:** ask the rider when, where and to whom. Ask the customer who else is at the address. Don't call anybody a liar. Not found by the next working day: whoever decides chooses between sending again and paying back.
5. Nobody was at home, the fare was refused, not collected: [the table for orders](SENDING-ORDERS.md#when-something-goes-wrong).

### Wants to send something back

- **Changed their mind:** within 14 days, unused, in the original packaging. Sending it back is taken off the refund.
- **Wrong, damaged or faulty:** there is no fixed rule for now. Ask for photos, don't refuse, and ask whoever decides each time.

Then [step by step](../architecture/CUSTOMER-SUPPORT.md#a-return-step-by-step): agree, tell the customer, check the goods when they arrive, refund in Medusa **without** recording a return there, stock and credit note in ERPNext, tell the customer. An order that was marked as shipped and comes back unopened from the rider or station: [here](SENDING-ORDERS.md#when-something-goes-wrong).

### The refund hasn't come

1. Medusa, the order, **Payments**: was it refunded, when, how much?
2. **No:** do it now, and say sorry.
3. **Yes:** look in Paystack for the refund's state. "Processed": it is on its way through the bank. Give the customer the date, the amount and the reference to show the bank. "Failed", or still waiting after ten working days: write to Paystack's support with the reference.
4. **Mobile Money that staff confirmed by hand:** Medusa only writes the refund down. Somebody has to send the money.

Never refund a second time because the first is slow.

### A bank complaint

*An email from Paystack: a customer told their bank that they don't recognise or didn't get something. Also called a chargeback or dispute.*

**48 hours, then the money is gone.** A business in Ghana has 48 hours to answer. After that Paystack accepts for us and takes the full amount ([deadlines](https://support.paystack.com/hc/en-us/articles/11407574743324-How-chargebacks-work-during-public-holidays-and-weekends), [how to answer](https://support.paystack.com/en/articles/2125698), read on 28 December 2026). The clock stands still at the weekend, and **not** on a public holiday from Monday to Thursday.

1. Open **Disputes** in Paystack, and the order in Medusa.
2. **They are right,** or it was refunded or never sent: accept. Then cancel what isn't sent. **Never also refund it:** the bank pays them.
3. **They got the goods:** decline, with proof. Paystack wants a receipt or proof of delivery with the customer's name, the amount, the first six and last four digits of the card, the day of payment and what was delivered. It says that chats and emails with the customer aren't enough.
4. Not sure: call the customer. Many only didn't recognise the name on the statement. Ask them to tell their bank so. Still answer in time, best on the same day.
5. Tell goods and books. Three in one week: tell whoever decides, because somebody may be buying with stolen cards. Look for orders of the same person that aren't sent yet, and hold them.

**So keep proof of every delivery:** who took it, when, and the rider's note or a signature.

### Can't sign in

1. They can order without an account. Say so first.
2. Password, code or email: the sign-in page's own "forgot" steps. We can't see or set a password, and never ask for one.
3. Several people at once, or `sign_in_failed` repeats in the log: tell AccessLobby's team. Guests can still order.

### "Delete my data"

1. Make sure who asks, as in [Always](#always). Answer that you have it, and by when.
2. Give it to whoever decides. Invoices usually have to be kept, so promise an answer, and not that everything will be deleted.
3. What is ours can go at once: the conversation in the dashboard (the shop's owner deletes it), and their review. Once it is switched on, the platform's owner does all of our part on [one page](../architecture/ONE-PERSONS-DATA.md#doing-it), which also gives them a copy.
4. The other systems are [done by hand](../architecture/ONE-PERSONS-DATA.md#what-stays-to-do-by-hand). **Their teams haven't agreed to it yet**, and a lawyer has to confirm what must stay.

### Somebody pretends to be the shop

*A false page, number or message that asks for money.*

1. Ask for a picture of the message, and its number or address. Don't open the link.
2. Tell the customer: we never ask for a PIN or a code. If they paid: call the bank or Mobile Money company **now**.
3. Tell whoever decides. They report it to the site or the network, and put a warning on the shop's page.

## A seller, in a shop that has them

**Not in use.** No shop takes other sellers yet. On 28 December 2026 [joining and suspending](../architecture/SELLERS.md), sending, paying back and payouts for each seller are merged and switched off. Complaints are built, and not merged yet. Look at this part again before the first seller joins.

### A seller doesn't send

1. Write to the seller, with the order's number and a day: two working days.
2. Tell the customer the same.
3. The day has passed: cancel that seller's part. Its money goes back to the customer, and [the other sellers' parts go on](../architecture/ORDER-PARTS.md).
4. The second time in a month: whoever looks after sellers pauses their new orders.

### Customer and seller don't agree

1. The customer opens a complaint on their order, until 14 days after delivery. That part's money waits from then on.
2. The seller has 3 days to answer or offer money. If both agree, it is over.
3. No agreement: the judge reads both sides, asks for what is missing, and decides from what each can show. Late, wrong or broken goods with proof: for the customer. Delivered as described, with proof: for the seller. A seller's silence alone decides nothing.
4. Write the reason in two or three sentences that both can read, without a name of staff.
5. Either side can ask the platform within 3 days. Its word is final.
6. The program pays back. Don't refund in Medusa by hand, or it is paid twice.

### A seller harms customers

*Forbidden, false or dangerous goods, or several customers cheated.*

1. Suspend the seller first, with a reason that they can read. New orders stop; paid ones are still delivered or paid back.
2. Take the offer down, and stop the payout.
3. Dangerous goods: call everybody who bought them, the same day, and whoever decides.
4. Listen to the seller before closing the place for good.

### A payout is wrong

1. **Not paid yet:** stop it. **Paid already:** don't send a second one to make up for it.
2. Compare with [what the seller earned](../architecture/SELLER-LEDGER.md) order by order.
3. Correct it with a correction, a reason and a second person's yes. Nothing is ever changed or deleted there.

## Words to send

Change them to fit. Never promise a day that nobody has confirmed.

| When | Words |
|---|---|
| The shop is away | Our shop is not opening at the moment, and we are working on it. Orders you have already paid for are safe. We will write here when it is back. |
| Payment is closed | You can't pay in our shop for a short while. Your basket is kept. Please try again later today. If you have already paid, you don't need to do anything. |
| Paid, no order | Thank you for telling us. We are looking for your payment now. Please send us the time, the amount and the reference on your receipt. Please don't pay again. We will answer by … |
| Goods are gone | We are sorry: the … you ordered has sold out, and we should have seen it earlier. You can wait until …, choose something else, or have all your money back. Which do you prefer? |
| Late parcel | Your order … left us on … and should reach you on … . We are sorry for the delay. |
| Refund made | We paid back GHS … on … . Your bank or Mobile Money company can need some days to show it. The reference is … |
| We don't know yet | We don't have the answer yet. We will write again by …, also if we still don't know. |
