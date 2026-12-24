import type { Language } from "./config"

const en = {
  choose: "Choose your country", chooseWhy: "Prices, delivery and payment depend on where you are.", continueTo: "Continue to",
  search: "Search products", go: "Search", products: "Products", results: "results", none: "No products found.", empty: "Products are being added. Please come back soon.",
  from: "From", each: "each", about: "about", rateAt: "Estimate only, from the exchange rate of", yourBank: "Your bank sets the final rate.",
  noPrice: "Price on request", inStock: "In stock", outOfStock: "Out of stock", quantity: "Quantity", add: "Add to basket", choices: "Choose", soldBy: "Sold by",
  bulk: "Buy more, pay less", pieces: "Pieces", priceEach: "Price each", andMore: "or more",
  basket: "Basket", basketEmpty: "Your basket is empty.", keepShopping: "Continue shopping", remove: "Remove", update: "Update", items: "Items", delivery: "Delivery", total: "Total", taxIn: "Included in the total",
  checkout: "Checkout", noCheckout: "Online payment is not open for your country yet. You can still look at the products.",
  address: "Your details", email: "Email", first: "First name", last: "Last name", phone: "Phone", street: "Address", street2: "Area, landmark or digital address (optional)", city: "Town or city", province: "Region", postal: "Postal code (optional)", next: "Continue",
  chooseDelivery: "Choose delivery", noDelivery: "There is no delivery choice for this address yet.", free: "Free",
  pay: "Check and pay", payNow: "Pay", change: "Change",
  thanks: "Thank you. We have your order.", orderNo: "Order number", sentTo: "We will contact you at",
  waiting: "We are checking your payment", waitingBody: "Your payment has not been confirmed yet. If you have paid, do not pay again. Check again in a minute.", checkAgain: "Check again", backToPay: "Back to payment",
  checkingBody: "If you have paid, your payment is safe and is being checked. Open the shop in the browser where you ordered to see your order.",
  country: "Country", prev: "Previous", nextPage: "Next",
  e_stock: "There are not enough of this product in stock.", e_not_sold: "A product is no longer sold in this shop. Remove it to continue.", e_refused: "That could not be done. Please check and try again.",
  e_no_answer: "The shop did not answer. Please try again.", e_details: "Please fill in every required box.", e_total: "The total has changed. Please check it before you pay.", e_pay_no_answer: "We could not start the payment. Please try again.",
}
type Text = { [K in keyof typeof en]: string }
// Written by a machine. A French speaker checks it before a French-speaking country can pay.
const fr: Text = {
  choose: "Choisissez votre pays", chooseWhy: "Les prix, la livraison et le paiement dépendent de votre pays.", continueTo: "Continuer vers",
  search: "Rechercher des produits", go: "Rechercher", products: "Produits", results: "résultats", none: "Aucun produit trouvé.", empty: "Les produits arrivent. Revenez bientôt.",
  from: "À partir de", each: "l’unité", about: "environ", rateAt: "Estimation seulement, au taux de change du", yourBank: "Votre banque fixe le taux final.",
  noPrice: "Prix sur demande", inStock: "En stock", outOfStock: "En rupture de stock", quantity: "Quantité", add: "Ajouter au panier", choices: "Choisir", soldBy: "Vendu par",
  bulk: "Achetez plus, payez moins", pieces: "Pièces", priceEach: "Prix unitaire", andMore: "ou plus",
  basket: "Panier", basketEmpty: "Votre panier est vide.", keepShopping: "Continuer vos achats", remove: "Retirer", update: "Mettre à jour", items: "Articles", delivery: "Livraison", total: "Total", taxIn: "Compris dans le total",
  checkout: "Commander", noCheckout: "Le paiement en ligne n’est pas encore ouvert pour votre pays. Vous pouvez consulter les produits.",
  address: "Vos coordonnées", email: "E-mail", first: "Prénom", last: "Nom", phone: "Téléphone", street: "Adresse", street2: "Quartier ou point de repère (facultatif)", city: "Ville", province: "Région", postal: "Code postal (facultatif)", next: "Continuer",
  chooseDelivery: "Choisissez la livraison", noDelivery: "Aucune livraison n’est encore proposée pour cette adresse.", free: "Gratuit",
  pay: "Vérifier et payer", payNow: "Payer", change: "Modifier",
  thanks: "Merci. Nous avons bien reçu votre commande.", orderNo: "Numéro de commande", sentTo: "Nous vous contacterons à",
  waiting: "Nous vérifions votre paiement", waitingBody: "Votre paiement n’est pas encore confirmé. Si vous avez payé, ne payez pas une deuxième fois. Vérifiez à nouveau dans une minute.", checkAgain: "Vérifier à nouveau", backToPay: "Retour au paiement",
  checkingBody: "Si vous avez payé, votre paiement est en sécurité et en cours de vérification. Ouvrez la boutique dans le navigateur utilisé pour commander.",
  country: "Pays", prev: "Précédent", nextPage: "Suivant",
  e_stock: "Le stock est insuffisant pour ce produit.", e_not_sold: "Un produit n’est plus vendu dans cette boutique. Retirez-le pour continuer.", e_refused: "Cette action a échoué. Vérifiez et réessayez.",
  e_no_answer: "La boutique n’a pas répondu. Réessayez.", e_details: "Remplissez toutes les cases obligatoires.", e_total: "Le total a changé. Vérifiez-le avant de payer.", e_pay_no_answer: "Le paiement n’a pas pu commencer. Réessayez.",
}
const all: Record<Language, Text> = { en, fr }
export const text = (language: Language) => all[language]
export function errorText(t: Text, code: string | undefined) {
  const key = `e_${code}`
  return key in t ? t[key as keyof Text] : undefined
}
