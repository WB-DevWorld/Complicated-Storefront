import type { CheckoutFacts } from "@/commerce/checkout"
import { CheckoutView } from "@/components/checkout-view"
import { themeOf } from "@/themes/registry"

/** One step of the checkout, as the shop's theme draws it. */
export async function Step({ facts }: { facts: CheckoutFacts }) {
  const theme = await themeOf(facts.w.shop)
  return theme?.Checkout ? <theme.Checkout facts={facts} settings={theme.values} /> : <CheckoutView facts={facts} />
}
