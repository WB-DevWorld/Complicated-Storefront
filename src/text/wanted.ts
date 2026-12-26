/** Words for asking for something the shop doesn't have. */
const en = {
  wantBack: "Tell me when it is back", wantVersion: "Ask for another size, colour or kind", wantNew: "Ask for a product we don’t have", wantNewGo: "Ask us to get it",
  wantIntro: "Tell us what you need. We see how many people ask for it, and write to you when we have it or know more. This is not an order: you pay nothing now, and nothing is kept aside.",
  wantThis: "Product:", wantHere: "You can buy this now.", wantHereGo: "Go to the product",
  wantWhat: "What are you looking for?", wantWhatHelp: "The name, the brand, and the size or model if you know them.", wantWhich: "Which size, colour or kind do you need?",
  wantMany: "How many?", wantBuyer: "What is it for?", buyer_retail: "For myself or my home", buyer_bulk: "I need many pieces", buyer_wholesale: "For a business, or to sell again",
  wantPlace: "Your town, or the store where you would collect it", wantBy: "When do you need it? (if there is a date)", wantMore: "Anything else we should know?", wantOptional: "Tell us more (not required)",
  wantSend: "Send my request", wantSent: "We have your request", wantSentBody: "Our staff look into it and write to you at the email or number you gave.",
  e_want_details: "Please say what you need and how many, and give your name and a correct email or phone number.", e_want_failed: "Your request was not sent. Please try again, or use one of the other ways to reach us.",
  e_want_busy: "Your request is still being sent. Please press the button again in a minute, to be sure.", e_want_enough: "We have had many requests today. Please call us or write on WhatsApp instead.",
  e_want_silent: "We could not look this product up just now. Please try again in a minute.",
  talkWanted: "Your request for a product", wantPieces: "How many:", wantStep: "How far it is:", wantExpected: "We expect it around",
  step_asked: "We have your request and are looking into it.", step_buying: "We are buying it.", step_coming: "It is on its way to us.", step_here: "It is here.", step_declined: "We can’t get it.",
  wantLeave: "I don’t need it any more", wantLeft: "You told us that you don’t need this any more. We won’t write to you about it.",
  wantHereMail: "Good news: you asked for {product}, and our shop has it now. You can buy it here:\n{link}\n\nNothing is kept aside for you, so it may sell out.",
  wantBackMail: "Good news: {product} is back in our shop. You can buy it here:\n{link}\n\nNothing is kept aside for you, so it may sell out again.",
  wantMail: "A customer asks for something we don’t have", wantMailMissing: "What is missing:", missing_back: "It is sold out", missing_version: "Another size, colour or kind", missing_new: "A product we don’t sell yet", wantMailBy: "Needed by:", wantMailLost: "The dashboard could not be reached, so this request stands only in this email. Answer the customer yourself, also when it is back.",
}
// Written by a machine. A French speaker checks it before a French-speaking country can pay.
const fr: Record<keyof typeof en, string> = {
  wantBack: "Me prévenir de son retour", wantVersion: "Demander une autre taille, couleur ou version", wantNew: "Demander un produit que nous n’avons pas", wantNewGo: "Demandez-le-nous",
  wantIntro: "Dites-nous ce qu’il vous faut. Nous voyons combien de personnes le demandent, et nous vous écrivons dès que nous l’avons ou en savons plus. Ce n’est pas une commande : vous ne payez rien maintenant, et rien n’est réservé.",
  wantThis: "Produit :", wantHere: "Vous pouvez l’acheter maintenant.", wantHereGo: "Voir le produit",
  wantWhat: "Que cherchez-vous ?", wantWhatHelp: "Le nom, la marque, et la taille ou le modèle si vous les connaissez.", wantWhich: "Quelle taille, couleur ou version vous faut-il ?",
  wantMany: "Combien ?", wantBuyer: "Pour quel usage ?", buyer_retail: "Pour moi ou ma maison", buyer_bulk: "J’en ai besoin en grand nombre", buyer_wholesale: "Pour une entreprise, ou pour revendre",
  wantPlace: "Votre ville, ou le magasin où vous viendriez le chercher", wantBy: "Pour quand ? (s’il y a une date)", wantMore: "Autre chose à nous dire ?", wantOptional: "Dites-nous en plus (facultatif)",
  wantSend: "Envoyer ma demande", wantSent: "Nous avons reçu votre demande", wantSentBody: "Notre équipe s’en occupe et vous écrit à l’e-mail ou au numéro que vous avez donné.",
  e_want_details: "Dites ce qu’il vous faut et combien, et donnez votre nom et un e-mail ou un numéro correct.", e_want_failed: "Votre demande n’a pas été envoyée. Réessayez, ou contactez-nous autrement.",
  e_want_busy: "Votre demande est en cours d’envoi. Appuyez de nouveau sur le bouton dans une minute, pour être sûr.", e_want_enough: "Nous avons reçu beaucoup de demandes aujourd’hui. Appelez-nous ou écrivez-nous sur WhatsApp.",
  e_want_silent: "Nous n’avons pas pu retrouver ce produit pour le moment. Réessayez dans une minute.",
  talkWanted: "Votre demande de produit", wantPieces: "Combien :", wantStep: "Où en est-elle :", wantExpected: "Nous l’attendons vers le",
  step_asked: "Nous avons votre demande et l’étudions.", step_buying: "Nous sommes en train de l’acheter.", step_coming: "Il est en route vers nous.", step_here: "Il est arrivé.", step_declined: "Nous ne pouvons pas l’obtenir.",
  wantLeave: "Je n’en ai plus besoin", wantLeft: "Vous nous avez dit que vous n’en avez plus besoin. Nous ne vous écrirons plus à ce sujet.",
  wantHereMail: "Bonne nouvelle : vous aviez demandé {product}, et notre boutique l’a maintenant. Vous pouvez l’acheter ici :\n{link}\n\nRien n’est réservé pour vous, le stock peut donc s’épuiser.",
  wantBackMail: "Bonne nouvelle : {product} est de retour dans notre boutique. Vous pouvez l’acheter ici :\n{link}\n\nRien n’est réservé pour vous, il peut donc être de nouveau épuisé.",
  wantMail: "Un client demande un produit que nous n’avons pas", wantMailMissing: "Ce qui manque :", missing_back: "Il est épuisé", missing_version: "Une autre taille, couleur ou version", missing_new: "Un produit que nous ne vendons pas encore", wantMailBy: "Pour le :", wantMailLost: "Le tableau de bord n’a pas répondu : cette demande n’existe que dans cet e-mail. Répondez vous-même au client, aussi quand le produit est de retour.",
}
export default { en, fr }
