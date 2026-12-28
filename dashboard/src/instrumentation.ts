/** Runs once when the server starts. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return
  const [{ followDomains }, { followWants }, { followHandOver }, { followService }, { followPartners }, { followOffers }, { followListed }, { followSellers }, { followSold }, { followDelivery }] = await Promise.all([import("./domain-steps"), import("./want-lines"), import("./totals"), import("./service"), import("./partners"), import("./offers"), import("./listed"), import("./sellers"), import("./sold"), import("./delivery")])
  // Loaded only when the first round is due, so that a start never waits for it.
  const ready = async () => {
    const [{ default: config }, { getPayload }] = await Promise.all([import("@payload-config"), import("payload")])
    return getPayload({ config })
  }
  followDomains(ready)
  followWants(ready)
  followHandOver(ready)
  followService(ready)
  followPartners(ready)
  followOffers(ready)
  followListed(ready)
  followSellers(ready)
  followSold(ready)
  followDelivery(ready)
}
