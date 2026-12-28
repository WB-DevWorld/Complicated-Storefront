type Names = { business: string; store: string | null; place: string | null }
/** A place as a seller belongs to one business and stands in the store of another, so both are named. */
export const calledOf = (n: Names) => (n.place ? `${n.place} in ${n.store}` : n.store ?? n.business)
export const kindOf = (n: Names) => (n.place ? `The place of ${n.business} as a seller in ${n.store}` : n.store ? `A store of ${n.business}` : "The whole business, with all its stores and places")
