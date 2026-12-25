/** Words of what a customer can do with a basket or an order besides paying: send the basket to somebody, buy an order again. */
const en = {
  shareBasket: "Send this basket to somebody",
  shareBasketWhy: "Is somebody else paying? They open this link and get the same products in their own basket, at the prices of that day. The link holds the products and quantities, and nothing about you.",
  shareBasketLink: "Link to these products", shareCopy: "Copy link", shareCopied: "Copied", shareWhatsapp: "Send with WhatsApp", shareWords: "Products picked at {shop}:",
  sharedTitle: "Products picked for you", sharedBody: "Somebody sent you this list. These are today’s prices. Nothing is in your basket until you press the button.",
  sharedHave: "Your basket already has products in it. They stay there, and these are added to them.",
  sharedAdd: "Put these in my basket", sharedNot: "Can’t be ordered now", sharedGone: "A product that is no longer sold here",
  sharedBroken: "This link is not complete", sharedBrokenBody: "Ask the person who sent it to copy the whole link and send it again.",
  againTitle: "Buy again", againAdd: "Put these in the basket again", againWhy: "At today’s prices. What is in your basket already stays there.", againOnly: "only", againHad: "you ordered",
}
// Written by a machine. A French speaker checks it before a French-speaking country can pay.
const fr: Record<keyof typeof en, string> = {
  shareBasket: "Envoyer ce panier à quelqu’un",
  shareBasketWhy: "Quelqu’un d’autre paie ? Avec ce lien, cette personne retrouve les mêmes produits dans son propre panier, aux prix du jour. Le lien contient les produits et les quantités, et rien sur vous.",
  shareBasketLink: "Lien vers ces produits", shareCopy: "Copier le lien", shareCopied: "Copié", shareWhatsapp: "Envoyer par WhatsApp", shareWords: "Produits choisis chez {shop} :",
  sharedTitle: "Des produits choisis pour vous", sharedBody: "Quelqu’un vous a envoyé cette liste. Ce sont les prix d’aujourd’hui. Rien n’est dans votre panier tant que vous n’appuyez pas sur le bouton.",
  sharedHave: "Votre panier contient déjà des produits. Ils y restent, et ceux-ci s’y ajoutent.",
  sharedAdd: "Mettre dans mon panier", sharedNot: "Non disponibles pour le moment", sharedGone: "Un produit qui n’est plus vendu ici",
  sharedBroken: "Ce lien n’est pas complet", sharedBrokenBody: "Demandez à la personne qui l’a envoyé de copier le lien en entier et de le renvoyer.",
  againTitle: "Acheter à nouveau", againAdd: "Remettre dans le panier", againWhy: "Aux prix d’aujourd’hui. Ce que votre panier contient déjà y reste.", againOnly: "seulement", againHad: "commandé :",
}
export default { en, fr }
