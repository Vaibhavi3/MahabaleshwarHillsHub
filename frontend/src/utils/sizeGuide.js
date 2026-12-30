// Size & Fit Guide data and parsing.
//
// Product "size" strings come from the supplier catalogue as free text and
// are genuinely messy (e.g. "Peach Pink(36-37)(38-39)(40-41), Pistachio
// Green(36-37)(38-39)" or "One Size (2-4)yrs"). Rather than inventing a
// fixed-format field, we parse the existing string into a best-guess
// category (footwear / kids / sock-length) so we can show a standard,
// clearly-labelled reference chart next to it. The raw text is always
// preserved and shown too, so nothing is ever hidden or overridden.
//
// The conversion numbers below are the commonly published general
// shoe-size/foot-length approximations used across the industry (brands
// vary by a few mm either way) - never a claim specific to this seller's
// own lab-tested measurements.

export const FOOTWEAR_SIZE_CHART = [
  { eu: '36', uk: '3.5', us: '5', cm: '23.0' },
  { eu: '37', uk: '4', us: '6', cm: '23.5' },
  { eu: '38', uk: '5', us: '7', cm: '24.0' },
  { eu: '39', uk: '6', us: '7.5', cm: '24.5' },
  { eu: '40', uk: '6.5', us: '8', cm: '25.0' },
  { eu: '41', uk: '7.5', us: '9', cm: '25.5' },
  { eu: '42', uk: '8', us: '9.5', cm: '26.5' },
  { eu: '43', uk: '9', us: '10', cm: '27.0' },
  { eu: '44', uk: '9.5', us: '10.5', cm: '27.5' },
  { eu: '45', uk: '10.5', us: '11.5', cm: '29.0' },
];

export const KIDS_AGE_CHART = [
  { age: '0-1', label: 'Newborn - 12 months', foot: '~9-12 cm' },
  { age: '0-2', label: 'Newborn - 2 years', foot: '~9-14 cm' },
  { age: '2-4', label: '2 - 4 years', foot: '~14-17 cm' },
  { age: '0-4', label: 'Newborn - 4 years (wide stretch-fit)', foot: '~9-17 cm' },
];

const FOOTWEAR_RANGE_RE = /\((\d{2})\s*-\s*(\d{2})\)/g;
const AGE_RE = /\(?(\d)\s*-\s*(\d)\)?\s*yrs?/gi;
const CM_RE = /(\d{2}(?:\.\d+)?(?:\s*-\s*\d{2}(?:\.\d+)?)?)\)?\s*cm/gi;

/**
 * Figures out which reference chart (if any) fits a product's raw `size`
 * string, and which rows of that chart the listing actually covers, so the
 * guide can highlight them instead of showing a generic table.
 */
export const parseProductSize = (product) => {
  const raw = (product && product.size) || '';

  if (!raw.trim()) {
    return { kind: 'raw', raw: 'One Size', tokens: [] };
  }

  if (/\byrs?\b/i.test(raw)) {
    const tokens = new Set();
    let m;
    AGE_RE.lastIndex = 0;
    while ((m = AGE_RE.exec(raw))) {
      tokens.add(`${m[1]}-${m[2]}`);
    }
    return { kind: 'kids', raw, tokens: Array.from(tokens) };
  }

  if (/cm/i.test(raw)) {
    const tokens = new Set();
    let m;
    CM_RE.lastIndex = 0;
    while ((m = CM_RE.exec(raw))) {
      tokens.add(m[1]);
    }
    return { kind: 'sock', raw, tokens: Array.from(tokens) };
  }

  if (FOOTWEAR_RANGE_RE.test(raw)) {
    const tokens = new Set();
    let m;
    FOOTWEAR_RANGE_RE.lastIndex = 0;
    while ((m = FOOTWEAR_RANGE_RE.exec(raw))) {
      tokens.add(`${m[1]}-${m[2]}`);
    }
    return { kind: 'footwear', raw, tokens: Array.from(tokens) };
  }

  return { kind: 'raw', raw, tokens: [] };
};

/** Whether a chart row's EU size falls inside a matched "36-37" style token. */
export const euInRange = (eu, token) => {
  const [lo, hi] = token.split('-').map(Number);
  const n = Number(eu);
  return n >= lo && n <= hi;
};

/**
 * Compares a customer's saved foot length (cm) against a parsed listing to
 * produce a short, honest fit verdict - never a fabricated "recommended
 * size", just a plain comparison of two real measurements. Kids sizing is
 * deliberately excluded: a saved foot length belongs to the account holder,
 * not necessarily the child the product is for.
 */
export const fitVerdict = (parsed, footLengthCm) => {
  if (!footLengthCm || footLengthCm <= 0) return null;

  if (parsed.kind === 'sock' && parsed.tokens.length > 0) {
    const lengths = parsed.tokens
      .flatMap((t) => t.split('-').map(Number))
      .filter((n) => !Number.isNaN(n));
    if (lengths.length === 0) return null;
    const minLen = Math.min(...lengths);
    const maxLen = Math.max(...lengths);
    if (footLengthCm <= maxLen + 1) {
      return { fit: 'good', text: `Your saved foot length (${footLengthCm} cm) fits this sock's length comfortably.` };
    }
    return {
      fit: 'snug',
      text: `Your saved foot length (${footLengthCm} cm) is longer than this sock's relaxed length (${minLen}-${maxLen} cm) - stretch-knit usually still fits, but it may feel snug.`,
    };
  }

  if (parsed.kind === 'footwear' && parsed.tokens.length > 0) {
    let closest = null;
    let closestDiff = Infinity;
    FOOTWEAR_SIZE_CHART.forEach((row) => {
      const diff = Math.abs(Number(row.cm) - footLengthCm);
      if (diff < closestDiff) {
        closestDiff = diff;
        closest = row;
      }
    });
    if (!closest) return null;
    const available = parsed.tokens.some((t) => euInRange(closest.eu, t));
    if (available) {
      return {
        fit: 'good',
        text: `Your saved foot length (${footLengthCm} cm) matches EU ${closest.eu} (UK ${closest.uk}), available on this listing.`,
      };
    }
    return {
      fit: 'unavailable',
      text: `Your saved foot length (${footLengthCm} cm) matches EU ${closest.eu}, which this listing doesn't currently offer.`,
    };
  }

  return null;
};
