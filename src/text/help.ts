/** Words of the help page: how to reach the shop, common questions, and the form. */
const en = {
  help: "Help", helpTitle: "How can we help?", helpReach: "Talk to us", helpOpen: "Opening times", helpShut: "Closed",
  helpSoon: "We answer within {time}.", helpAsked: "Common questions", helpFind: "Search the questions", helpSearch: "Search", helpAll: "Show all questions",
  helpNone: "No question fits these words. Write to us below.", helpNoneHere: "No question fits these words.", helpFrom: "More on this page:",
  helpOrder: "About an order", helpOrders: "See your orders", helpOrderBody: "Open your order from the link in the email about it, and press “Get help with this order” there. Then we know at once which order it is.",
  helpWrite: "Write to us", helpAbout: "What is it about?", helpChoose: "Please choose",
  topic_product: "A product, before I buy", topic_order: "An order I placed", topic_delivery: "Delivery or pick-up", topic_payment: "Paying", topic_return: "Sending something back, or a fault", topic_other: "Something else",
  helpNumber: "Order number (if you have one)", helpName: "Your name", helpEmail: "Your email", helpPhone: "Your phone or WhatsApp number", helpOne: "Fill in at least one of these two, so that we can answer you.",
  helpMessage: "Your message", helpNever: "Never send a card number, a PIN or a code. We don’t ask for them.", helpSend: "Send the message", helpTrap: "Leave this empty",
  helpSent: "We have your message", helpSentBody: "Our staff read it and answer you at the email or number you gave.", helpBack: "Back to the shop",
  helpKept: "What you wrote is still here.", helpLost: "Your message was too long to keep here. Please write it again, or shorter.",
  helpProduct: "Do you have a question about this product?", helpProductGo: "Ask us a question", helpWithOrder: "Get help with this order", helpThis: "About this product:",
  e_help_details: "Please choose what it is about, give your name and a correct email or phone number, and write a message.", e_help_failed: "Your message was not sent. Please try again, or use one of the other ways to reach us.",
  e_help_busy: "Your message is still being sent. Please press the button again in a minute, to be sure.", e_help_enough: "We have had many messages today. Please call us or write on WhatsApp instead.",
  helpMail: "A customer asks", helpMailProduct: "Product:", helpMailOrder: "Order number {number}, sent from the order’s own page.", helpMailTyped: "Order number {number}, typed by the customer. Nobody has checked that it is theirs: make sure before you tell them anything about it.",
  helpMailWrote: "The customer wrote:", helpMailLanguage: "The customer reads:", helpMailEmail: "An answer to this email goes to the customer.", helpMailPhone: "The customer gave no email address. Call or write to the number above.",
}
// Written by a machine. A French speaker checks it before a French-speaking country can pay.
const fr: Record<keyof typeof en, string> = {
  help: "Aide", helpTitle: "Comment pouvons-nous vous aider ?", helpReach: "Nous parler", helpOpen: "Horaires", helpShut: "Fermé",
  helpSoon: "Nous répondons en moins de {time}.", helpAsked: "Questions fréquentes", helpFind: "Chercher dans les questions", helpSearch: "Chercher", helpAll: "Voir toutes les questions",
  helpNone: "Aucune question ne correspond à ces mots. Écrivez-nous ci-dessous.", helpNoneHere: "Aucune question ne correspond à ces mots.", helpFrom: "Plus de détails sur cette page :",
  helpOrder: "À propos d’une commande", helpOrders: "Voir vos commandes", helpOrderBody: "Ouvrez votre commande avec le lien reçu par e-mail, puis appuyez sur « Obtenir de l’aide pour cette commande ». Nous saurons tout de suite de quelle commande il s’agit.",
  helpWrite: "Nous écrire", helpAbout: "De quoi s’agit-il ?", helpChoose: "Choisissez",
  topic_product: "Un produit, avant d’acheter", topic_order: "Une commande passée", topic_delivery: "La livraison ou le retrait", topic_payment: "Le paiement", topic_return: "Un retour ou un défaut", topic_other: "Autre chose",
  helpNumber: "Numéro de commande (si vous en avez un)", helpName: "Votre nom", helpEmail: "Votre e-mail", helpPhone: "Votre numéro de téléphone ou WhatsApp", helpOne: "Remplissez au moins l’un des deux, pour que nous puissions vous répondre.",
  helpMessage: "Votre message", helpNever: "N’envoyez jamais un numéro de carte, un code PIN ou un autre code. Nous ne les demandons pas.", helpSend: "Envoyer le message", helpTrap: "Laissez ceci vide",
  helpSent: "Nous avons reçu votre message", helpSentBody: "Notre équipe le lit et vous répond à l’e-mail ou au numéro que vous avez donné.", helpBack: "Retour à la boutique",
  helpKept: "Ce que vous avez écrit est toujours là.", helpLost: "Votre message était trop long pour être gardé ici. Écrivez-le à nouveau, ou plus court.",
  helpProduct: "Une question sur ce produit ?", helpProductGo: "Poser une question", helpWithOrder: "Obtenir de l’aide pour cette commande", helpThis: "À propos de ce produit :",
  e_help_details: "Choisissez le sujet, donnez votre nom et un e-mail ou un numéro correct, et écrivez un message.", e_help_failed: "Votre message n’a pas été envoyé. Réessayez, ou contactez-nous autrement.",
  e_help_busy: "Votre message est en cours d’envoi. Appuyez de nouveau sur le bouton dans une minute, pour être sûr.", e_help_enough: "Nous avons reçu beaucoup de messages aujourd’hui. Appelez-nous ou écrivez-nous sur WhatsApp.",
  helpMail: "Un client pose une question", helpMailProduct: "Produit :", helpMailOrder: "Commande n° {number}, envoyé depuis la page de la commande.", helpMailTyped: "Commande n° {number}, tapé par le client. Personne n’a vérifié que c’est la sienne : assurez-vous-en avant d’en parler.",
  helpMailWrote: "Le client a écrit :", helpMailLanguage: "Le client lit :", helpMailEmail: "Une réponse à cet e-mail va au client.", helpMailPhone: "Le client n’a pas donné d’e-mail. Appelez ou écrivez au numéro ci-dessus.",
}
export default { en, fr }
