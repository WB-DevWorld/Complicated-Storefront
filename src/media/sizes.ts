/**
 * How wide the main picture of a product page is, for the browser to choose a size from. `wide` holds the
 * conditions for larger screens, `phone` the width on all others: the real one, without the page's margins.
 * Beyond two dots for each point nobody sees a difference, so the sharpest phones are told three quarters
 * of it. Otherwise an ordinary Android phone fetches the largest copy, several times the data for the same look.
 */
export const mainSizes = (wide: string, phone: string) => `${wide}, (min-resolution: 2.5dppx) calc((${phone}) * 0.75), calc(${phone})`
