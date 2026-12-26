import type { Block } from "@/settings/content"

/**
 * What a new text can begin with: the parts that such a text needs, in a good order, and in each a line that
 * says what to write there. The lines begin with a mark. publish.ts takes no text that still has one, so
 * nothing half-written, and nothing nobody checked, comes before customers.
 */
export const MARK = "✎"
type Lang = "en" | "fr"
export type Start = { id: string; name: string; for: string; kind: "articles" | "pages"; body: Record<Lang, Block[]>; /** A landing page is made of parts. */ parts?: true }

const h = (text: string): Block => ({ kind: "heading", level: 2, text: [{ text }] })
const p = (text: string): Extract<Block, { kind: "paragraph" }> => ({ kind: "paragraph", text: [{ text: `${MARK} ${text}` }] })
const steps = (...all: string[]): Block => ({ kind: "list", numbered: true, items: all.map((text) => [{ text: `${MARK} ${text}` }]) })
const short = (...all: string[]): Block => ({ kind: "short", points: all.map((x) => `${MARK} ${x}`) })
const asked = (title: string, ...all: [string, string][]): Block => ({ kind: "questions", title, questions: all.map(([ask, answer]) => ({ ask: `${MARK} ${ask}`, answer: [p(answer)] })) })
const table = (title: string, head: string[], ...rows: string[][]): Block => ({ kind: "table", title, head, rows: rows.map((r) => [`${MARK} ${r[0]}`, ...r.slice(1)]) })
const from = (name: string): Block => ({ kind: "sources", sources: [{ name: `${MARK} ${name}` }] })

export const STARTS: Start[] = [
  { id: "guide", kind: "articles", name: "Guide", for: "How to do something, step by step", body: {
    en: [short("The answer in one sentence", "What you need", "How long it takes"), h("What you need"), p("The tools and materials, with links to the ones you sell"), h("Step by step"), steps("The first step: what to do, and how to see that it is right", "The next step", "The last step"), { kind: "note", tone: "care", text: `${MARK} What can go wrong or hurt somebody, and how to avoid it` }, asked("Questions people ask", ["A question customers really ask", "The answer, in the first sentence"]), from("Where the facts come from, such as the maker’s instructions")],
    fr: [short("La réponse en une phrase", "Ce qu’il faut", "Le temps nécessaire"), h("Ce qu’il vous faut"), p("Les outils et le matériel, avec des liens vers ceux que vous vendez"), h("Étape par étape"), steps("La première étape : quoi faire, et comment voir que c’est bien fait", "L’étape suivante", "La dernière étape"), { kind: "note", tone: "care", text: `${MARK} Ce qui peut mal tourner ou blesser, et comment l’éviter` }, asked("Questions fréquentes", ["Une question que les clients posent vraiment", "La réponse, dès la première phrase"]), from("D’où viennent les faits, par exemple la notice du fabricant")] } },
  { id: "buying", kind: "articles", name: "Buying guide", for: "Which one fits whom", body: {
    en: [short("Which one fits most people, and why", "Which one fits hard work", "What to look at before you pay"), h("What to look at"), p("The two or three things that make the difference, in plain words"), h("Which one fits which work"), table("Which one fits", ["For", "Look for", "Why"], ["Home use", "", ""], ["Daily work", "", ""]), p("Add “Products” here, with those you would recommend yourself"), h("What it costs to keep"), p("Spare parts, power, fuel, care"), asked("Questions before buying", ["A question customers ask before they buy", "The answer, in the first sentence"]), from("Data sheets or tests behind the figures")],
    fr: [short("Lequel convient à la plupart, et pourquoi", "Lequel convient au travail intensif", "Quoi vérifier avant de payer"), h("Ce qu’il faut regarder"), p("Les deux ou trois points qui font la différence, en mots simples"), h("Lequel pour quel travail"), table("Lequel choisir", ["Pour", "À rechercher", "Pourquoi"], ["La maison", "", ""], ["Tous les jours", "", ""]), p("Ajoutez ici « Products », avec ceux que vous conseilleriez vous-même"), h("Ce que coûte l’entretien"), p("Pièces, électricité, carburant, soin"), asked("Questions avant l’achat", ["Une question que les clients posent avant d’acheter", "La réponse, dès la première phrase"]), from("Fiches techniques ou essais derrière les chiffres")] } },
  { id: "compare", kind: "articles", name: "Comparison", for: "Two or three kinds side by side", body: {
    en: [short("When to take the first", "When to take the second"), h("The difference at a glance"), table("Side by side", ["", "First", "Second"], ["Good for", "", ""], ["Not for", "", ""], ["Care", "", ""]), h("Take the first if"), p("The work and the people it fits"), h("Take the second if"), p("The work and the people it fits"), from("Where the figures come from")],
    fr: [short("Quand prendre le premier", "Quand prendre le second"), h("La différence en un coup d’œil"), table("Côte à côte", ["", "Le premier", "Le second"], ["Idéal pour", "", ""], ["Déconseillé pour", "", ""], ["Entretien", "", ""]), h("Prenez le premier si"), p("Le travail et les personnes à qui il convient"), h("Prenez le second si"), p("Le travail et les personnes à qui il convient"), from("D’où viennent les chiffres")] } },
  { id: "answer", kind: "articles", name: "One question answered", for: "What people type into a search or ask an assistant", body: {
    en: [p("Make the question the title. Answer it here, in one or two sentences that are true without the rest"), h("Why that is so"), p("The reason, with an example"), h("When it is different"), p("The cases where the answer changes"), asked("What people ask next", ["The next question", "The answer, in the first sentence"]), from("Where the answer comes from")],
    fr: [p("Mettez la question dans le titre. Répondez ici, en une ou deux phrases vraies sans le reste"), h("Pourquoi"), p("La raison, avec un exemple"), h("Quand c’est différent"), p("Les cas où la réponse change"), asked("Les questions suivantes", ["La question suivante", "La réponse, dès la première phrase"]), from("D’où vient la réponse")] } },
  { id: "news", kind: "articles", name: "News", for: "Something new in the shop", body: {
    en: [p("What is new, from when, and for whom, in two sentences"), h("What changes for you"), p("What customers can do now that they couldn’t before"), p("Add a “Button” that leads there")],
    fr: [p("Ce qui est nouveau, à partir de quand et pour qui, en deux phrases"), h("Ce qui change pour vous"), p("Ce que les clients peuvent faire maintenant"), p("Ajoutez un « Button » qui y mène")] } },
  { id: "story", kind: "pages", name: "Brand story", for: "Who you are and why people can trust you", body: {
    en: [p("Who you are and what you do, in two sentences"), h("How it began"), p("The year, the place and the reason. Only what is true"), h("What we stand for"), p("Two or three things you do differently, each with an example"), h("The people behind the shop"), p("Names and pictures, of those who said yes to it"), h("Come and see us"), p("Address, opening hours and how to reach you")],
    fr: [p("Qui vous êtes et ce que vous faites, en deux phrases"), h("Nos débuts"), p("L’année, le lieu et la raison. Seulement ce qui est vrai"), h("Nos valeurs"), p("Deux ou trois choses que vous faites autrement, chacune avec un exemple"), h("Les personnes derrière la boutique"), p("Des noms et des photos, avec l’accord de chacun"), h("Venez nous voir"), p("Adresse, horaires et contact")] } },
  { id: "questions", kind: "pages", name: "Questions and answers", for: "What customers ask most", body: {
    en: [asked("Ordering and paying", ["How can I pay?", "The ways to pay that work today"], ["Can I change my order?", "Until when, and how"]), asked("Delivery", ["How long does delivery take?", "Days for each region, as you really deliver"], ["What does it cost?", "The price, or where it stands"]), asked("After buying", ["Can I bring something back?", "The rule, in one sentence, and a link to the page about returns"], ["Is there a guarantee?", "What it covers and for how long"])],
    fr: [asked("Commander et payer", ["Comment payer ?", "Les moyens de paiement qui fonctionnent aujourd’hui"], ["Puis-je changer ma commande ?", "Jusqu’à quand, et comment"]), asked("Livraison", ["Combien de temps prend la livraison ?", "Les jours pour chaque région, comme vous livrez vraiment"], ["Combien coûte-t-elle ?", "Le prix, ou l’endroit où il est indiqué"]), asked("Après l’achat", ["Puis-je rendre un article ?", "La règle en une phrase, et un lien vers la page des retours"], ["Y a-t-il une garantie ?", "Ce qu’elle couvre et combien de temps"])] } },
  { id: "delivery", kind: "pages", name: "Delivery or returns", for: "A rule customers look up", body: {
    en: [short("The rule in one sentence", "How long it takes", "What it costs"), h("How it works"), steps("What the customer does first", "What you do then", "How it ends, and when"), h("What is different"), p("Places, products or cases with another rule"), h("If something goes wrong"), p("Whom to call or write to, and when you answer")],
    fr: [short("La règle en une phrase", "Le délai", "Le coût"), h("Comment ça marche"), steps("Ce que le client fait d’abord", "Ce que vous faites ensuite", "Comment cela se termine, et quand"), h("Les exceptions"), p("Lieux, produits ou cas avec une autre règle"), h("En cas de problème"), p("Qui appeler ou à qui écrire, et quand vous répondez")] } },
  { id: "landing", kind: "pages", parts: true, name: "Landing page", for: "A campaign or a season: banner, promises, products, articles", body: {
    en: [h("Why now"), p("The reason to come today, with facts: what, until when, for whom")],
    fr: [h("Pourquoi maintenant"), p("La raison de venir aujourd’hui, avec des faits : quoi, jusqu’à quand, pour qui")] } },
]

/** The titles of the pages and articles in a record that still have such a line. */
export const unfinished = ({ content = {} }: Record<string, any>): string[] => [...(content.pages ?? []), ...(content.articles ?? [])]
  .filter((x: { body?: unknown; parts?: unknown }) => JSON.stringify([x.body, x.parts]).includes(MARK))
  .map((x: { name: string; title?: Record<string, string> }) => Object.values(x.title ?? {})[0] ?? x.name)
