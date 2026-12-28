import type { Language } from "@/lib/config"

/** The one page of a shop that is closed for now. */
const en = { title: "This shop is closed for now", body: "You can't look around or order here at the moment. Please come back later.", paid: "Have you ordered already? Your order stays as it is, and the private link to it still works.", ask: "Questions?" }
// Written by a machine. A French speaker checks it with the rest of the shop's French.
const fr: typeof en = { title: "Cette boutique est fermée pour le moment", body: "Vous ne pouvez ni la visiter ni y commander actuellement. Revenez plus tard.", paid: "Vous avez déjà commandé ? Votre commande est conservée, et son lien privé fonctionne toujours.", ask: "Des questions ?" }
const all: Record<Language, typeof en> = { en, fr }
export const closedText = (language: Language) => all[language]
