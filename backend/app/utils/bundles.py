"""
Automatic "Gift Set" bundle discount - inspired by Myntra/Ajio's sock and
innerwear combo packs ("Pack of 3" etc.) and Nykaa's festive gift sets.

A Bundle (see app/models.py) is an admin-curated group of real catalogue
products sold together at a real, admin-set total price. Once a cart holds
a full set of a bundle's items (in the required quantities), the discount
applies automatically - no code needed - the same way the Mix & Match
multibuy discount does (see multibuy.py), and by the same contract: this
module is pure and side-effect free, mirrored exactly on the frontend for
instant cart messaging, with order creation as the only thing that ever
actually charges it.

A product can only be "spent" by one bundle match at a time, so bundles
never double-discount the same units, and the quantity a bundle consumes
is reported back so the caller can exclude it from other automatic
discounts (e.g. multibuy) that must not stack on top of a bundle price.
"""
from typing import Dict, Iterable, List, NamedTuple, Tuple


class BundleItemSpec(NamedTuple):
    product_id: int
    quantity: int


class BundleSpec(NamedTuple):
    id: int
    title: str
    bundle_price: float
    items: Tuple[BundleItemSpec, ...]


class AppliedBundle(NamedTuple):
    bundle_id: int
    title: str
    times: int
    savings: float


class BundleDiscountResult(NamedTuple):
    discount_amount: float
    consumed: Dict[int, int]
    applied: List[AppliedBundle]


def compute_bundle_discount(
    cart_lines: Iterable[Tuple[int, float, int]],
    bundles: Iterable[BundleSpec],
) -> BundleDiscountResult:
    """cart_lines: iterable of (product_id, unit_price, quantity) for each
    distinct cart line. bundles: the store's active Gift Set bundles.
    Returns the total automatic discount, how many units of each product
    were consumed by a matched bundle (to exclude from other automatic
    discounts), and which bundles applied."""
    available: Dict[int, int] = {}
    price_by_product: Dict[int, float] = {}
    for product_id, unit_price, quantity in cart_lines:
        available[product_id] = available.get(product_id, 0) + quantity
        price_by_product[product_id] = unit_price

    consumed: Dict[int, int] = {}
    applied: List[AppliedBundle] = []
    discount_amount = 0.0

    for bundle in bundles:
        if not bundle.items:
            continue
        times = None
        for item in bundle.items:
            have = available.get(item.product_id, 0)
            possible = have // item.quantity if item.quantity > 0 else 0
            times = possible if times is None else min(times, possible)
        if not times:
            continue

        regular_total = sum(
            price_by_product.get(item.product_id, 0) * item.quantity for item in bundle.items
        ) * times
        bundle_total_price = bundle.bundle_price * times
        savings = round(max(0.0, regular_total - bundle_total_price), 2)
        if savings <= 0:
            continue

        for item in bundle.items:
            used = item.quantity * times
            available[item.product_id] -= used
            consumed[item.product_id] = consumed.get(item.product_id, 0) + used

        discount_amount += savings
        applied.append(AppliedBundle(bundle_id=bundle.id, title=bundle.title, times=times, savings=savings))

    return BundleDiscountResult(discount_amount=round(discount_amount, 2), consumed=consumed, applied=applied)
