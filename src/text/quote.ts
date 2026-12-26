/** Words of asking for a price for a large quantity. */
const en = {
  quoteTitle: "Ask for a price", quoteProduct: "Need many, or buying for a business? Ask for a price", quoteBasket: "Buying a lot, or for a business? Ask for a price", quoteOrder: "Need more than we have, or a price for the whole list? Ask for a price",
  quoteIntro: "Say what you need and how many, also when it is more than we have in stock. Our sales team reads it and answers with a price. You don’t pay anything now, and nothing is kept aside for you yet.",
  quoteGoods: "What you need", quoteZero: "Leave 0 for what you don’t need.", quoteNow: "Price today, each", quoteNoPrice: "No price yet", quoteGone: "Something in this list is not sold here any more, so it is left out:", quotePieces: "How many",
  quoteWho: "Where can we answer?", quoteName: "Your name", quoteBusiness: "Business name (optional)", quoteTin: "Tax identification number, TIN (optional)", quoteNote: "What should we know? For example by when you need it (optional)",
  quoteSend: "Send the request", quoteSent: "We have your request", quoteSentBody: "Our sales team reads it and answers by email or phone. Nothing is ordered and nothing is agreed yet.", quoteReference: "Your request number", quoteContact: "You can also reach us here:",
  quoteNone: "First choose what you need", quoteNoneBody: "Put products in your basket, or write a list in the quick order. Then ask for a price from there.", quoteNoteLost: "Your note was too long to keep here. Please write it again, or shorter.", quoteKept: "What you wrote is still here.",
  e_quote_goods: "Please say how many you need of at least one product, in whole numbers.", e_quote_details: "Please fill in your name, email address, phone number and town.",
  e_quote_gone: "Something in your list is not sold here any more. Please look at the list and send it again.", e_quote_failed: "Your request was not sent. Please try again, or contact us.",
  e_quote_busy: "Your request is still being sent. Please press the button again in a minute, to be sure.", e_quote_enough: "We have had many requests today. Please contact us instead.",
  quoteMail: "A customer asks for a price", quoteMailPrice: "Price in the shop for this many, each:", quoteMailOwn: "This customer has a business price. For one:", quoteMailNoPrice: "No price in the shop", quoteMailStock: "In stock then:", quoteMailWho: "Who asks:", quoteMailNote: "The customer wrote:",
  quoteMailProven: "Sent by a signed-in customer, and the email address is confirmed.", quoteMailUnproven: "Nobody has checked who this is. The email address was typed and not confirmed.", quoteMailReads: "The customer reads, and shops in:",
  quoteMailAnswer: "An answer to this email goes to the customer. They were told that the sales team will answer with a price, and nothing else. No goods were kept aside, and nothing was ordered.",
}
// Written by a machine. A French speaker checks it before a French-speaking country can pay.
const fr: Record<keyof typeof en, string> = {
  quoteTitle: "Demander un prix", quoteProduct: "Grande quantité, ou achat pour une entreprise ? Demandez un prix", quoteBasket: "Grande quantité, ou achat pour une entreprise ? Demandez un prix", quoteOrder: "Besoin de plus que notre stock, ou d’un prix pour toute la liste ? Demandez un prix",
  quoteIntro: "Dites-nous ce qu’il vous faut et en quelle quantité, même si c’est plus que notre stock. Notre équipe commerciale lit votre demande et répond avec un prix. Vous ne payez rien maintenant, et rien n’est encore réservé pour vous.",
  quoteGoods: "Ce qu’il vous faut", quoteZero: "Laissez 0 pour ce dont vous n’avez pas besoin.", quoteNow: "Prix du jour, par pièce", quoteNoPrice: "Pas encore de prix", quoteGone: "Un produit de cette liste n’est plus vendu ici et a été retiré :", quotePieces: "Quantité",
  quoteWho: "Où pouvons-nous vous répondre ?", quoteName: "Votre nom", quoteBusiness: "Nom de l’entreprise (facultatif)", quoteTin: "Numéro d’identification fiscale, TIN (facultatif)", quoteNote: "Que devons-nous savoir ? Par exemple pour quand (facultatif)",
  quoteSend: "Envoyer la demande", quoteSent: "Nous avons reçu votre demande", quoteSentBody: "Notre équipe commerciale la lit et répond par e-mail ou par téléphone. Rien n’est commandé et rien n’est encore convenu.", quoteReference: "Numéro de votre demande", quoteContact: "Vous pouvez aussi nous joindre ici :",
  quoteNone: "Choisissez d’abord ce qu’il vous faut", quoteNoneBody: "Mettez des produits dans votre panier, ou écrivez une liste dans la commande rapide. Demandez ensuite un prix depuis cette page.", quoteNoteLost: "Votre message était trop long pour être gardé ici. Écrivez-le à nouveau, ou plus court.", quoteKept: "Ce que vous avez écrit est toujours là.",
  e_quote_goods: "Indiquez la quantité d’au moins un produit, en nombres entiers.", e_quote_details: "Indiquez votre nom, votre adresse e-mail, votre téléphone et votre ville.",
  e_quote_gone: "Un produit de votre liste n’est plus vendu ici. Vérifiez la liste et envoyez-la à nouveau.", e_quote_failed: "Votre demande n’a pas été envoyée. Réessayez ou contactez-nous.",
  e_quote_busy: "Votre demande est en cours d’envoi. Appuyez de nouveau sur le bouton dans une minute, pour être sûr.", e_quote_enough: "Nous avons reçu beaucoup de demandes aujourd’hui. Contactez-nous directement.",
  quoteMail: "Un client demande un prix", quoteMailPrice: "Prix dans la boutique pour cette quantité, par pièce :", quoteMailOwn: "Ce client a un prix d’entreprise. Pour une pièce :", quoteMailNoPrice: "Pas de prix dans la boutique", quoteMailStock: "En stock à ce moment :", quoteMailWho: "Qui demande :", quoteMailNote: "Le client a écrit :",
  quoteMailProven: "Envoyé par un client connecté, dont l’adresse e-mail est confirmée.", quoteMailUnproven: "Personne n’a vérifié qui c’est. L’adresse e-mail a été saisie et n’est pas confirmée.", quoteMailReads: "Le client lit, et achète dans :",
  quoteMailAnswer: "Une réponse à cet e-mail va au client. Il sait seulement que l’équipe commerciale répondra avec un prix. Rien n’est réservé et rien n’est commandé.",
}
export default { en, fr }
