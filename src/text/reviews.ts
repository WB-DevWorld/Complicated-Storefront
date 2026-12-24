/** Words of the reviews: the stars, the list on a product's page, and the page where a customer writes one. */
const en = {
  reviews: "Customer reviews", outOf5: "out of 5 stars", reviewOne: "review", reviewMany: "reviews", noReviews: "No reviews yet.", shopAnswered: "Answer from", moreReviews: "Show all reviews",
  reviewsRule: "Only people who bought this product here can review it. We check each review before it shows, and we show it whether it is good or bad.",
  writeReview: "Write a review", yourReview: "Your review", yourStars: "Your rating", star5: "Excellent", star4: "Good", star3: "Fair", star2: "Poor", star1: "Very poor",
  reviewWords: "What should other shoppers know?", reviewName: "Name to show", reviewNameHint: "Everybody can read this. A first name is enough.",
  sendReview: "Send review", removeReview: "Delete my review", reviewKeep: "We keep your rating, your words and this name. Please leave out phone numbers, addresses and links.",
  reviewAgain: "If you change it, we check it again before it shows.",
  reviewWaiting: "Thank you. We have your review, and it shows here once we have checked it.", reviewShown: "Your review is on the product’s page.", reviewRemoved: "Your review is deleted.",
  reviewRefused: "We did not show your review. Reason:", "why_off-topic": "it is not about the product", why_insult: "it holds insults or hate", why_private: "it holds somebody’s private details", why_advert: "it holds an advert or a link", why_fake: "we think it is not genuine", why_unlawful: "it may be against the law",
  reviewChange: "You can change it and send it again.",
  reviewNoOrder: "We found no order of this product that is yours, so you can’t review it.", reviewNoOrderGuest: "If you ordered without an account, open this page on the phone or computer you ordered with, within 30 days of the order.",
  reviewSignIn: "Did you order with an account? Sign in, and we find your order.", reviewEarly: "You bought this. You can review it once you have it, from", reviewUnpaid: "You can review this once your order is paid.",
  reviewCantCheck: "We can’t check your orders right now. Please try again in a few minutes.", backToProduct: "Back to the product",
  e_review: "Your review was not saved. Please try again in a few minutes.", e_review_details: "Please choose a rating, write a few words and give a name.",
}
// Written by a machine. A French speaker checks it before a French-speaking country can pay.
const fr: Record<keyof typeof en, string> = {
  reviews: "Avis des clients", outOf5: "étoiles sur 5", reviewOne: "avis", reviewMany: "avis", noReviews: "Aucun avis pour l’instant.", shopAnswered: "Réponse de", moreReviews: "Afficher tous les avis",
  reviewsRule: "Seules les personnes qui ont acheté ce produit ici peuvent donner un avis. Nous vérifions chaque avis avant de l’afficher, qu’il soit bon ou mauvais.",
  writeReview: "Donner un avis", yourReview: "Votre avis", yourStars: "Votre note", star5: "Excellent", star4: "Bon", star3: "Moyen", star2: "Mauvais", star1: "Très mauvais",
  reviewWords: "Que doivent savoir les autres clients ?", reviewName: "Nom à afficher", reviewNameHint: "Tout le monde peut le lire. Un prénom suffit.",
  sendReview: "Envoyer l’avis", removeReview: "Supprimer mon avis", reviewKeep: "Nous gardons votre note, votre texte et ce nom. N’indiquez ni numéro de téléphone, ni adresse, ni lien.",
  reviewAgain: "Si vous le modifiez, nous le vérifions de nouveau avant de l’afficher.",
  reviewWaiting: "Merci. Nous avons reçu votre avis. Il s’affichera ici après vérification.", reviewShown: "Votre avis est sur la page du produit.", reviewRemoved: "Votre avis est supprimé.",
  reviewRefused: "Nous n’avons pas affiché votre avis. Raison :", "why_off-topic": "il ne parle pas du produit", why_insult: "il contient des insultes ou de la haine", why_private: "il contient des informations privées", why_advert: "il contient une publicité ou un lien", why_fake: "nous pensons qu’il n’est pas authentique", why_unlawful: "il est peut-être contraire à la loi",
  reviewChange: "Vous pouvez le modifier et l’envoyer de nouveau.",
  reviewNoOrder: "Nous n’avons trouvé aucune commande de ce produit à votre nom. Vous ne pouvez donc pas donner d’avis.", reviewNoOrderGuest: "Si vous avez commandé sans compte, ouvrez cette page sur l’appareil utilisé pour commander, dans les 30 jours suivant la commande.",
  reviewSignIn: "Vous avez commandé avec un compte ? Connectez-vous et nous retrouverons votre commande.", reviewEarly: "Vous avez acheté ce produit. Vous pourrez donner votre avis une fois reçu, à partir du", reviewUnpaid: "Vous pourrez donner votre avis une fois la commande payée.",
  reviewCantCheck: "Nous ne pouvons pas vérifier vos commandes pour le moment. Réessayez dans quelques minutes.", backToProduct: "Retour au produit",
  e_review: "Votre avis n’a pas été enregistré. Réessayez dans quelques minutes.", e_review_details: "Choisissez une note, écrivez quelques mots et indiquez un nom.",
}
export default { en, fr }
