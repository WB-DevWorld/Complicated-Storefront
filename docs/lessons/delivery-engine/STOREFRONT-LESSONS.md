# Lessons for product pages, carts and checkout

Each one happened in the Delivery Engine project. The number links to the evidence there. "Here" is our suggestion for this storefront. It has not been tried here.

## Caching and brands

**A stored page is a public page.** A cached product page could show one shopper's place and delivery fee to another ([268](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine/pull/268)).
*Here:* this risk is larger with many brands on one app. Put the brand in every cache key. Never render a place, price for one person, name or cart into a page that can be stored. Test with two shoppers and two brands.

**Stored pages outlive their tokens.** A page kept longer than its security token could no longer load delivery options ([279](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine/pull/279)).
*Here:* an installed app can hold old files for days. Fetch tokens when needed, and test opening yesterday's page after today's release.

## Address and delivery

**Accept what people type.** A town typed in full, but not clicked in the list, was treated as another place. One cart editor accepted only codes, so "Ghana" gave no price ([279](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine/pull/279)).
*Here:* match typed names as well as chosen ones, and never show codes to a shopper.

**Changing one field must not clear the others.** Changing country or region lost the delivery choice, and one path cleared name, phone and email (same record).
*Here:* write down what is kept for each change, and test exactly that.

**Do not block people who share an address.** About the 14th shopper behind one internet address got no region list, because of a request limit (same record). Mobile networks and offices put many people behind one address.
*Here:* limit by session as well, set the limit high, and show an honest message.

**Imported places are not verified places.** Open lists contain names a rider cannot find.
*Here:* use the shared [open places data](https://github.com/WB-DevWorld/cetech-open-places) with its status labels, and let a shopper add a landmark in words.

## Cart and checkout

**Never promise what the order does not keep.** A date was shown to shoppers but failed to save, because test ids were simpler than real ones and the error was hidden (same record).
*Here:* after each test order, compare the page, the order in Medusa and the email.

**Say what changed.** The cart said "was removed" when a delivery was only edited (same record).
*Here:* name the change: "Delivery changed to pickup. Total is now ...".

**Show a new price before payment.** The owner chose this over holding prices. The work is open in [278](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine/pull/278).
*Here:* compare the total just before payment. If it differs, show both and ask.

**The page may contain two copies of a part.** An address step was placed in a hidden copy of the order summary, so desktop orders could not finish ([270](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine/pull/270)).
*Here:* if phone and desktop layouts are separate, test an order in each. Do not only look at them.

**Refuse with a reason, and log it.** Several refused checkouts gave no useful message, and staff could not see why.
*Here:* tell the shopper what to do next, and record a reason code for staff, without personal details.

**Do not let someone pay for a missed order.** With payments made by hand, the time to pay can run out while the shopper is paying.
*Here:* the session must live longer than the payment hold. Show the time left, and decide what happens to a late payment before launch.

## Connections

**Every write can arrive twice.** 240 racing requests with 40 keys were used to prove that repeats create nothing twice ([247](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine/pull/247)).
*Here:* send an idempotency key where the other system supports one, and test a double tap and a lost connection.

**Limited places need a real race test.** Ten shoppers tried for four pickup places, and exactly four orders were taken ([258](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine/pull/258)).
*Here:* do the same for the last item in stock, against staging Medusa.

**Read the other team's code before saying it cannot do something.** The other project recorded that a refund feature was missing, and it was there.
*Here:* link the file and the commit you read beside each statement about another system.

## Speed

**Count requests on the full catalogue.** One small badge made every admin page take 11 to 17 seconds ([192](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine/pull/192)). A download that passed with 262 rows failed at about 3,760 products ([196](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine/pull/196)).
*Here:* set a limit for time and number of calls per page, and check it with real-size data on a slow phone connection.

## Testing

**Green tests did not mean "you can buy something".** Products with a supplier or origin could not be bought, while every check was green ([266](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine/pull/266)).
*Here:* the most important check is a completed order in a browser, for each kind of product and each brand.

**Say what was not tested.** A real iPhone, real emails and the real payment page are often left out without a word.
*Here:* end each test record with a "not proven yet" list.
