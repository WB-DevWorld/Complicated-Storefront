/** Words of an order in a shop where several businesses sell: each seller's part, its parcels, and what goes back. */
const en = {
  partsTitle: "Your order, seller by seller", partsWhy: "Each seller sends its own part. We show each step once the seller reports it.",
  part_waiting: "Waiting for the payment", part_ready: "Being prepared", part_some: "Partly sent", part_packed: "Packed", part_sent: "On its way", part_collect: "Ready to collect", part_delivered: "Delivered", part_closed: "Delivered", part_collected: "Collected", part_cancelled: "Cancelled",
  parcel: "Parcel", parcelBy: "Sent with", parcelNumber: "Number:", partRefunded: "Paid back to you:",
  back_asked: "You asked to send this back. The seller hasn’t answered yet.", back_agreed: "The seller agreed: please send it back.", back_refused: "The seller can’t take this back.", back_received: "The seller has it again. Your money is on its way.", back_settled: "Sent back, and paid back to you.", back_withdrawn: "This request was taken back.",
  backAnswer: "The seller’s answer:", backUntil: "You can ask to send goods back until {day}.",
  backIntro: "Tell the seller what you would like to send back. You read the answer on your order’s page. Please keep the goods until then.",
  backSent: "The seller has your request", backSentBody: "Nothing is decided yet. You read the answer on your order’s page. Please keep the goods until then.",
  e_return_over: "This can’t be sent back any more: its days are over, or you asked for it before.",
}
// Written by a machine. A French speaker checks it before a French-speaking country can pay.
const fr: Record<keyof typeof en, string> = {
  partsTitle: "Votre commande, vendeur par vendeur", partsWhy: "Chaque vendeur envoie sa partie. Nous affichons chaque étape dès que le vendeur la signale.",
  part_waiting: "En attente du paiement", part_ready: "En préparation", part_some: "Envoyée en partie", part_packed: "Emballée", part_sent: "En route", part_collect: "Prête à être retirée", part_delivered: "Livrée", part_closed: "Livrée", part_collected: "Retirée", part_cancelled: "Annulée",
  parcel: "Colis", parcelBy: "Envoyé avec", parcelNumber: "Numéro :", partRefunded: "Remboursé :",
  back_asked: "Vous avez demandé à renvoyer ceci. Le vendeur n’a pas encore répondu.", back_agreed: "Le vendeur est d’accord : renvoyez les produits.", back_refused: "Le vendeur ne peut pas reprendre ceci.", back_received: "Le vendeur a reçu les produits. Votre remboursement est en route.", back_settled: "Renvoyé et remboursé.", back_withdrawn: "Cette demande a été retirée.",
  backAnswer: "Réponse du vendeur :", backUntil: "Vous pouvez demander un retour jusqu’au {day}.",
  backIntro: "Dites au vendeur ce que vous voulez renvoyer. Vous lirez sa réponse sur la page de votre commande. Gardez les produits jusque-là.",
  backSent: "Le vendeur a reçu votre demande", backSentBody: "Rien n’est encore décidé. Vous lirez la réponse sur la page de votre commande. Gardez les produits jusque-là.",
  e_return_over: "Ceci ne peut plus être renvoyé : le délai est passé, ou vous l’avez déjà demandé.",
}
export default { en, fr }
