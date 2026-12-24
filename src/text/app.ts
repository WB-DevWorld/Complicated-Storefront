import type { Language } from "@/lib/config"

/** Words of the installed app and of having no connection. */
const en = {
  offlineTitle: "No connection", offlineBody: "Check your mobile data or Wi-Fi, then try again.", tryAgain: "Try again",
  keptList: "Pages you can still read",
  offlineBar: "You have no connection. You can order again when it is back.",
  keptBar: "You have no connection. This is a saved copy: prices and stock may have changed.",
  install: "Put this shop on your phone's home screen.", installYes: "Install", notNow: "Not now",
}
// Written by a machine. A French speaker checks it with the rest of the shop's French.
const fr: Record<keyof typeof en, string> = {
  offlineTitle: "Pas de connexion", offlineBody: "Vérifiez vos données mobiles ou le Wi-Fi, puis réessayez.", tryAgain: "Réessayer",
  keptList: "Pages que vous pouvez encore lire",
  offlineBar: "Vous n’avez pas de connexion. Vous pourrez commander à son retour.",
  keptBar: "Vous n’avez pas de connexion. Ceci est une copie enregistrée : les prix et le stock ont pu changer.",
  install: "Ajoutez cette boutique à l’écran d’accueil de votre téléphone.", installYes: "Installer", notNow: "Plus tard",
}
const all = { en, fr } satisfies Record<Language, unknown>
export const appText = (language: Language): Record<keyof typeof en, string> => all[language]
export type AppText = ReturnType<typeof appText>
