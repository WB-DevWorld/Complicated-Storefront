import type { Language } from "@/lib/config"

/** Words of the newsletter sign-up, its page and its one email. {shop} is filled in. */
const en = {
  title: "News and offers from {shop}", email: "Your email address", join: "Sign up", leaveEmpty: "Leave this empty",
  consent: "We use your address only to email you news and offers from {shop}. You can stop at any time with the link in every email.", privacy: "How we treat your data",
  sentTitle: "Check your inbox", sentBody: "If that address can get our emails, a message is on its way to it. Press the button in it within three days to finish. Nothing there? Look in your spam folder, or try again tomorrow.",
  confirmTitle: "One more step", confirmBody: "Press the button to get news and offers from {shop} at this address:", confirm: "Yes, sign me up",
  doneTitle: "You are signed up", doneBody: "Thank you. Every email from us has a link to stop.", keepShopping: "Continue shopping",
  e_email: "Please check your email address.", e_wait: "Too many tries. Please wait an hour, then try again.", e_failed: "We could not do that just now. Please try again later.", e_old: "This link has expired or is not complete. Please sign up again.",
  subject: "Please confirm: news and offers from {shop}", mailBody: "Somebody, we hope you, asked for news and offers from {shop} at this address. Press the button to confirm. It works for three days.", mailButton: "Confirm my address",
  mailNot: "Not you? Do nothing. You won’t get our news.",
}
// Written by a machine. A French speaker checks it before a French-speaking country gets a newsletter.
const fr: typeof en = {
  title: "Nouveautés et offres de {shop}", email: "Votre adresse e-mail", join: "S’inscrire", leaveEmpty: "Laissez ce champ vide",
  consent: "Votre adresse sert uniquement à vous envoyer les nouveautés et les offres de {shop}. Vous pouvez arrêter à tout moment avec le lien présent dans chaque e-mail.", privacy: "Comment nous traitons vos données",
  sentTitle: "Consultez votre boîte de réception", sentBody: "Si cette adresse peut recevoir nos e-mails, un message est en route. Appuyez sur le bouton qu’il contient dans les trois jours pour terminer. Rien reçu ? Regardez dans vos courriers indésirables, ou réessayez demain.",
  confirmTitle: "Encore une étape", confirmBody: "Appuyez sur le bouton pour recevoir les nouveautés et les offres de {shop} à cette adresse :", confirm: "Oui, je m’inscris",
  doneTitle: "Vous êtes inscrit(e)", doneBody: "Merci. Chacun de nos e-mails contient un lien pour arrêter.", keepShopping: "Continuer vos achats",
  e_email: "Vérifiez votre adresse e-mail.", e_wait: "Trop d’essais. Attendez une heure, puis réessayez.", e_failed: "Cela n’a pas fonctionné. Réessayez plus tard.", e_old: "Ce lien a expiré ou n’est pas complet. Inscrivez-vous à nouveau.",
  subject: "À confirmer : nouveautés et offres de {shop}", mailBody: "Quelqu’un, sans doute vous, a demandé les nouveautés et les offres de {shop} à cette adresse. Appuyez sur le bouton pour confirmer. Il fonctionne pendant trois jours.", mailButton: "Confirmer mon adresse",
  mailNot: "Ce n’était pas vous ? Ne faites rien. Vous ne recevrez pas nos nouveautés.",
}
const all: Record<Language, typeof en> = { en, fr }
export function newsletterText(language: Language, shop: string) {
  return Object.fromEntries(Object.entries(all[language]).map(([k, v]) => [k, v.replaceAll("{shop}", () => shop)])) as typeof en
}
