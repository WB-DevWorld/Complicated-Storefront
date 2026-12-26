/** Words of buying for a business: whose name stands on the invoice. */
const en = {
  buyerAsk: "Buying for a business?", buyerWhy: "We write the business on your invoice. It doesn’t change the prices.",
  buyerName: "Business name", buyerTin: "Tax identification number, TIN (optional)", buyerFor: "Bought for",
}
// Written by a machine. A French speaker checks it before a French-speaking country can pay.
const fr: Record<keyof typeof en, string> = {
  buyerAsk: "Vous achetez pour une entreprise ?", buyerWhy: "Nous écrivons l’entreprise sur votre facture. Les prix restent les mêmes.",
  buyerName: "Nom de l’entreprise", buyerTin: "Numéro d’identification fiscale, TIN (facultatif)", buyerFor: "Acheté pour",
}
export default { en, fr }
