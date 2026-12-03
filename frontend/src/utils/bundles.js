// Mirrors backend/app/utils/bundles.py exactly, for instant cart/checkout
// messaging. This is display-only - the backend recomputes the same
// discount from the server-side cart at order creation and is the only
// thing that actually charges it, so nothing here needs to be trusted.
//
// `bundles` is the list returned by GET /bundles, each with an `items`
// array of { product: { id, price }, quantity }.
export function computeBundleDiscount(items, bundles) {
  const available = {};
  const priceByProduct = {};
  items.forEach((item) => {
    available[item.id] = (available[item.id] || 0) + item.quantity;
    priceByProduct[item.id] = item.price;
  });

  const consumed = {};
  const applied = [];
  let discountAmount = 0;

  (bundles || []).forEach((bundle) => {
    if (!bundle.items || bundle.items.length === 0) return;
    let times = null;
    bundle.items.forEach(({ product, quantity }) => {
      const have = available[product.id] || 0;
      const possible = quantity > 0 ? Math.floor(have / quantity) : 0;
      times = times === null ? possible : Math.min(times, possible);
    });
    if (!times) return;

    const regularTotal =
      bundle.items.reduce((sum, { product, quantity }) => sum + (priceByProduct[product.id] || product.price) * quantity, 0) *
      times;
    const bundleTotalPrice = bundle.bundle_price * times;
    const savings = Math.round(Math.max(0, regularTotal - bundleTotalPrice) * 100) / 100;
    if (savings <= 0) return;

    bundle.items.forEach(({ product, quantity }) => {
      const used = quantity * times;
      available[product.id] -= used;
      consumed[product.id] = (consumed[product.id] || 0) + used;
    });

    discountAmount += savings;
    applied.push({ bundleId: bundle.id, title: bundle.title, times, savings });
  });

  return { amount: Math.round(discountAmount * 100) / 100, consumed, applied };
}
