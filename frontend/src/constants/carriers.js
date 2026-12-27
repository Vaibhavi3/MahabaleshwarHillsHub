// Common Indian courier partners, for a consistent dropdown when an admin
// records which carrier a shipment went out with. This is a label list
// only - we never guess a per-courier tracking URL, since none of them
// publish a stable, documented deep-link format. Customers instead get
// the carrier name + tracking ID to look up on that courier's own site.
export const CARRIERS = [
  'India Post / Speed Post',
  'Delhivery',
  'DTDC',
  'Blue Dart',
  'Ecom Express',
  'Xpressbees',
  'Shadowfax',
  'Other',
];
