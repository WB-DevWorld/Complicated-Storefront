# Trying the shop with real phones and a screen reader

What a program can't try, as a short list for people. The programs already walk every page on a phone's size, find the faults that [axe](STANDARDS.md) can find, and make a whole order by keyboard ([testing](../engineering/TESTING.md)).

**State on 28 December 2026: nobody has done it, and nobody is named.** It is needed before a shop opens ([pass marks](../plan/PASS-MARKS.md), Access and Offline).

## Before

- The staging shop, with payment in test mode and Paystack's test card. No real money, and made-up names and addresses.
- **An iPhone** with Safari and **an Android phone** with Chrome. For the second one take a cheap or old phone, because that is what many customers have.
- Mobile data, not only Wi-Fi.
- For the screen reader: **somebody who uses one every day.** People who only switch it on for the test get stuck on the program and not on the shop. VoiceOver is on every iPhone, TalkBack on most Android phones. NVDA with Firefox on a Windows computer is a good third.
- Somebody who watches, writes down, and doesn't help for two minutes.

## Each phone, about 20 minutes

| # | Do | It has passed when |
|---|---|---|
| 1 | Open the shop on mobile data. Choose the country | You can read and press everything without zooming, and nothing moves away under your finger |
| 2 | Search with a spelling mistake, open a product, swipe through its pictures | The product is found, and the pictures are sharp and come quickly |
| 3 | Put two products in the basket, change a number, take one away | The basket shows what you did, and its total is right |
| 4 | Fill in the checkout with the phone's own suggestions for name, address and phone | The keyboard fits each box (numbers for a phone), the page doesn't zoom, and the keyboard never hides the button for good |
| 5 | Pay with the test card. On the way, look into another app and come back | You come back to "We have your order", and there is one order |
| 6 | Open the link to the order again from the browser's history | The order is there |
| 7 | Put the shop on the home screen and open it from there | It opens with its own name and picture |
| 8 | Look at three pages, switch on flight mode, and open them again. Then open the basket | The three pages open. The basket says that there is no connection, and shows nothing old as if it were true |
| 9 | Turn the phone on its side, and set the phone's text to its largest size | Nothing is cut off, and you can still order |

## With a screen reader, about 45 minutes

Give the task, and not the way: "Buy a tin of paint and have it sent to your home." Only then look at the single points.

| # | Do | It has passed when |
|---|---|---|
| 1 | Find a product by search | The number of results is said, and suggestions while typing can be heard and chosen |
| 2 | Choose a size, and put it in the basket | Name, price, choice and stock are said. After pressing, the person **hears** that it is in the basket |
| 3 | Go to the checkout, and leave the phone number empty on purpose | The fault is said with the name of the box, and the person gets to that box without searching |
| 4 | Choose a delivery | Each choice is said with its price, and the new total can be heard |
| 5 | Pay with the test card | They know at every moment whether they have paid. Paystack's own page isn't ours: write down what is wrong there separately |
| 6 | Find the order number, and what happens next | Both are found within a minute |
| 7 | Open the menu and the filters, and close them again | They come back to where they were |

**The mark:** the person makes the order alone. Where they needed help, or guessed, the step has not passed, also when the order was made.

## Writing it down

One line for each step that didn't pass: phone and its version, browser, the page, what the person expected, and what happened. A picture of the screen helps if no real name is on it. Faults go to [known issues](../plan/KNOWN-ISSUES.md), and the day and the result into the state above, without the names of the people.
