/** Words of the page where a business asks to sell in a shop or to open a store of its own. {shop}, {list}, {waits} and {done} are filled in. */
const en = {
  joinUs: "Sell with us", joinIntro: "Tell us about your business. A person reads every request, and writes to you by email if we can go further.",
  joinNothingYet: "This is only a question, not an application. It costs nothing, and it promises nothing, on either side.",
  joinWhat: "What would you like?", join_sell: "Sell my goods in {shop}", join_store: "Open an online store of my own", joinStoreWhere: "For now, stores of your own are possible for businesses in {list}. From another country you can ask all the same, but we can only go further once that changes.",
  joinBusiness: "Name of the business", joinCountry: "Country where it is registered", joinEmail: "Email address for our answer", joinSells: "What do you sell?", joinSellsHelp: "In a few words. Please leave out web addresses, phone numbers and names of people.",
  joinSend: "Send", joinTrap: "Leave this empty",
  joinKept: "We keep only what you type here, and use it only to answer you. We delete it {waits} days after you send it, or {done} days after our answer.",
  joinSent: "We have your request", joinSentBody: "If we can go further, we write to the email address you gave, with a link that begins the sign-up. We never ask for a payment or a password by email.",
  joinAway: "This page can’t be used right now. Please try again in a few minutes.", joinBack: "Back to the shop",
  e_join_details: "Please choose what you would like, and give the business’s name, its country, a correct email address and what it sells, without web addresses.", e_join_again: "Please look at the form once more, and then press the button again.",
  e_join_enough: "We have had many requests today. Please try again tomorrow.", e_join_failed: "Your request was not sent. Please try again in a few minutes.",
}
// Written by a machine. A French speaker checks it before a shop shows this page in French.
const fr: Record<keyof typeof en, string> = {
  joinUs: "Vendre avec nous", joinIntro: "Parlez-nous de votre entreprise. Une personne lit chaque demande et vous écrit par e-mail si nous pouvons aller plus loin.",
  joinNothingYet: "C’est une simple question, pas une candidature. Elle ne coûte rien et n’engage personne.",
  joinWhat: "Que souhaitez-vous ?", join_sell: "Vendre mes articles dans {shop}", join_store: "Ouvrir ma propre boutique en ligne", joinStoreWhere: "Pour le moment, une boutique à vous est possible pour les entreprises de ces pays : {list}. Depuis un autre pays, vous pouvez quand même demander ; nous ne pourrons aller plus loin que si cela change.",
  joinBusiness: "Nom de l’entreprise", joinCountry: "Pays où elle est enregistrée", joinEmail: "Adresse e-mail pour notre réponse", joinSells: "Que vendez-vous ?", joinSellsHelp: "En quelques mots. Merci de ne pas mettre d’adresse web, de numéro de téléphone ni de nom de personne.",
  joinSend: "Envoyer", joinTrap: "Laissez ce champ vide",
  joinKept: "Nous gardons seulement ce que vous écrivez ici, et uniquement pour vous répondre. Nous l’effaçons {waits} jours après votre envoi, ou {done} jours après notre réponse.",
  joinSent: "Nous avons reçu votre demande", joinSentBody: "Si nous pouvons aller plus loin, nous écrivons à l’adresse e-mail que vous avez donnée, avec un lien pour commencer l’inscription. Nous ne demandons jamais de paiement ni de mot de passe par e-mail.",
  joinAway: "Cette page n’est pas disponible pour le moment. Réessayez dans quelques minutes.", joinBack: "Retour à la boutique",
  e_join_details: "Choisissez ce que vous souhaitez, et donnez le nom de l’entreprise, son pays, une adresse e-mail correcte et ce qu’elle vend, sans adresse web.", e_join_again: "Relisez le formulaire, puis appuyez de nouveau sur le bouton.",
  e_join_enough: "Nous avons reçu beaucoup de demandes aujourd’hui. Réessayez demain.", e_join_failed: "Votre demande n’a pas été envoyée. Réessayez dans quelques minutes.",
}
export default { en, fr }
