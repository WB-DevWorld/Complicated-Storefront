/** Words of sign-in and the account pages. */
const en = {
  account: "Account", yourAccount: "Your account", hello: "Hello", signIn: "Sign in", signInWith: "Sign in with AccessLobby", createAccount: "Create an account",
  signInWhy: "One account to see your orders and save your addresses. You can also order without one.", signedOutDone: "You are signed out.",
  yourOrders: "Your orders", noOrders: "No orders yet. Orders you make while signed in show here.", placedOn: "Placed on", payment: "Payment", status: "Status", deliverTo: "Delivery address", backToOrders: "All orders",
  yourAddresses: "Your addresses", noAddresses: "No saved addresses for this country yet.", addAddress: "Add an address", saveAddress: "Save address", removeAddress: "Remove",
  detailsAt: "Change your name, email or password", detailsWhere: "These belong to your AccessLobby account.",
  signOutHere: "Sign out of this shop", signOutAll: "Sign out of AccessLobby and connected apps", signOutNote: "Signing out also empties the basket on this device.",
  cantCheck: "We can’t check your sign-in right now", cantCheckBody: "The sign-in service did not answer. You are not signed out. Please try again in a minute. You can still order without signing in.",
  verifyEmail: "Confirm your email address to see your orders", verifyEmailBody: "Your AccessLobby email is not confirmed yet. Confirm it, then sign in again.", verifyEmailGo: "Confirm email",
  emailTaken: "Your orders can’t be shown yet", emailTakenBody: "Another customer account already uses your email address. Please contact us, so that we can sort it out safely.",
  business: "Business account", buyingFor: "You are signed in for", businessNone: "You are shopping for yourself.", businessChoose: "Choose a business", businessChange: "Change", businessEnded: "You are no longer a member of the business you chose.", businessPaused: "This business is suspended in AccessLobby. You can’t act for it now.", businessUnknown: "We couldn’t read your business. Sign in again to try once more.",
  role_owner: "Owner", role_administrator: "Administrator", role_member: "Member",
  pay_captured: "Paid", pay_authorized: "Payment being checked", pay_not_paid: "Not paid", pay_awaiting: "Waiting", pay_refunded: "Refunded", pay_partially_refunded: "Partly refunded", pay_canceled: "Cancelled",
  ship_not_fulfilled: "Not sent yet", ship_partially_fulfilled: "Partly packed", ship_fulfilled: "Packed", ship_partially_shipped: "Partly sent", ship_shipped: "On its way", ship_partially_delivered: "Partly delivered", ship_delivered: "Delivered", ship_canceled: "Cancelled",
  p_denied: "This shop has not let you in with your AccessLobby account. Please contact us.", p_suspended: "Your AccessLobby account is suspended. Contact AccessLobby support.", p_signup_closed: "This shop is not taking new accounts at the moment. You can still order without one.",
  p_ended: "Your sign-in ended before we could finish. Please sign in again.", p_expired: "This sign-in took too long or was already used. Please sign in again.", p_cancelled: "Sign-in was not finished. Nothing was changed.", p_busy: "Too many tries. Please wait a minute, then try again.",
  p_unavailable: "The sign-in service did not answer. Please try again soon. You can still order without signing in.", p_signed_in_elsewhere: "You are signed out of this shop. We could not reach AccessLobby, so other apps in this browser may still be signed in.", p_setup: "Sign-in is not working in this shop at the moment. You can still order without it.",
}
// Written by a machine. A French speaker checks it before a French-speaking country can pay.
const fr: Record<keyof typeof en, string> = {
  account: "Compte", yourAccount: "Votre compte", hello: "Bonjour", signIn: "Se connecter", signInWith: "Se connecter avec AccessLobby", createAccount: "Créer un compte",
  signInWhy: "Un seul compte pour voir vos commandes et enregistrer vos adresses. Vous pouvez aussi commander sans compte.", signedOutDone: "Vous êtes déconnecté(e).",
  yourOrders: "Vos commandes", noOrders: "Aucune commande pour l’instant. Les commandes passées en étant connecté(e) apparaissent ici.", placedOn: "Passée le", payment: "Paiement", status: "État", deliverTo: "Adresse de livraison", backToOrders: "Toutes les commandes",
  yourAddresses: "Vos adresses", noAddresses: "Aucune adresse enregistrée pour ce pays.", addAddress: "Ajouter une adresse", saveAddress: "Enregistrer l’adresse", removeAddress: "Retirer",
  detailsAt: "Modifier votre nom, votre e-mail ou votre mot de passe", detailsWhere: "Ils appartiennent à votre compte AccessLobby.",
  signOutHere: "Se déconnecter de cette boutique", signOutAll: "Se déconnecter d’AccessLobby et des applications liées", signOutNote: "La déconnexion vide aussi le panier sur cet appareil.",
  cantCheck: "Nous ne pouvons pas vérifier votre connexion pour le moment", cantCheckBody: "Le service de connexion n’a pas répondu. Vous n’êtes pas déconnecté(e). Réessayez dans une minute. Vous pouvez toujours commander sans vous connecter.",
  verifyEmail: "Confirmez votre adresse e-mail pour voir vos commandes", verifyEmailBody: "Votre e-mail AccessLobby n’est pas encore confirmé. Confirmez-le, puis reconnectez-vous.", verifyEmailGo: "Confirmer l’e-mail",
  emailTaken: "Vos commandes ne peuvent pas encore être affichées", emailTakenBody: "Un autre compte client utilise déjà votre adresse e-mail. Contactez-nous pour régler cela en toute sécurité.",
  business: "Compte professionnel", buyingFor: "Vous êtes connecté(e) pour", businessNone: "Vous achetez pour vous-même.", businessChoose: "Choisir une entreprise", businessChange: "Modifier", businessEnded: "Vous n’êtes plus membre de l’entreprise choisie.", businessPaused: "Cette entreprise est suspendue dans AccessLobby. Vous ne pouvez pas agir pour elle.", businessUnknown: "Nous n’avons pas pu lire votre entreprise. Reconnectez-vous pour réessayer.",
  role_owner: "Propriétaire", role_administrator: "Administrateur", role_member: "Membre",
  pay_captured: "Payée", pay_authorized: "Paiement en cours de vérification", pay_not_paid: "Non payée", pay_awaiting: "En attente", pay_refunded: "Remboursée", pay_partially_refunded: "Remboursée en partie", pay_canceled: "Annulée",
  ship_not_fulfilled: "Pas encore envoyée", ship_partially_fulfilled: "Emballée en partie", ship_fulfilled: "Emballée", ship_partially_shipped: "Envoyée en partie", ship_shipped: "En route", ship_partially_delivered: "Livrée en partie", ship_delivered: "Livrée", ship_canceled: "Annulée",
  p_denied: "Cette boutique n’a pas accepté votre compte AccessLobby. Contactez-nous.", p_suspended: "Votre compte AccessLobby est suspendu. Contactez l’assistance AccessLobby.", p_signup_closed: "Cette boutique n’accepte pas de nouveaux comptes pour le moment. Vous pouvez commander sans compte.",
  p_ended: "Votre connexion s’est terminée trop tôt. Reconnectez-vous.", p_expired: "Cette connexion a pris trop de temps ou a déjà servi. Reconnectez-vous.", p_cancelled: "La connexion n’est pas terminée. Rien n’a changé.", p_busy: "Trop d’essais. Attendez une minute, puis réessayez.",
  p_unavailable: "Le service de connexion n’a pas répondu. Réessayez bientôt. Vous pouvez toujours commander sans vous connecter.", p_signed_in_elsewhere: "Vous êtes déconnecté(e) de cette boutique. AccessLobby n’a pas répondu : d’autres applications de ce navigateur sont peut-être encore connectées.", p_setup: "La connexion ne fonctionne pas dans cette boutique pour le moment. Vous pouvez commander sans vous connecter.",
}
export default { en, fr }
