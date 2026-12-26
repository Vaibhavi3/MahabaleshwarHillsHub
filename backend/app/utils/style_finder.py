"""Rule-based "vibe" tagging for the Style Finder quiz (see
app/routes/products.py's /products/style-finder), inspired by Myntra's
"My Stylist"/Maya and Nykaa's "Muse" AI stylists - both guide a shopper
from a broad browse to a handful of picks through a short, conversational
Q&A. This store has no generative-AI stylist (no LLM is called and none
of this claims to be "AI"), so it borrows the UX shape only: a few quick
questions that narrow the real catalogue down by category, recipient and
a "vibe" - never a fabricated recommendation.

`classify_vibe` is a plain keyword count over each product's own name and
image filename (the same descriptive slug already used for alt text and
URLs, e.g. "ai3-elegant-bow-fluffy-slidders-..."). It is deterministic and
reads only real catalogue text - no made-up tags, no ML model, no network
call. A product with no keyword hits (or a tie between vibes) is left
unclassified (None) rather than guessed into a bucket, so "Playful & Cute"
never includes a product that isn't actually playful or cute.
"""
import re
from typing import Optional

VIBE_LABELS = {
    "playful": "Playful & Cute",
    "elegant": "Elegant & Classic",
    "cozy": "Simple & Cozy",
}

_VIBE_KEYWORDS = {
    "playful": [
        "bunny", "rabbit", "rabit", "cat", "kitty", "dog", "doggy", "fox", "sheep",
        "panda", "koala", "reindeer", "penguin", "fish", "fishy", "fishbone", "pizza",
        "unicorn", "crocodile", "crockdile", "chameleon", "chamelon", "heart", "googly",
        "animal", "paw", "bear", "teddy", "snowman", "santa", "dinosaur", "owl",
        "elephant", "swan face", "cute", "face", "3d", "pompom", "pom pom", "pom-pom",
        "character", "star", "moon", "balls", "fruity", "frooty",
    ],
    "elegant": [
        "elegant", "bow", "embroidery", "embroidered", "lace", "satin", "ballet",
        "letter", "fair isle", "stylish", "diamond", "knot", "buffalo plaid",
        "checkered", "plaid", "patterned", "pattern",
    ],
    "cozy": [
        "plain", "solid", "sherpa", "fleece", "fluffy", "basic", "cozy", "plush",
        "soft", "warm", "classic winter",
    ],
}

_WORD_SPLIT_RE = re.compile(r"[\s/_-]+")


def _haystack(name: Optional[str], image_url: Optional[str], description: Optional[str]) -> str:
    slug = ""
    if image_url:
        slug = image_url.rsplit("/", 1)[-1].rsplit(".", 1)[0]
        slug = _WORD_SPLIT_RE.sub(" ", slug)
    parts = [name or "", slug, description or ""]
    return " ".join(parts).lower()


def classify_vibe(name: Optional[str], image_url: Optional[str], description: Optional[str] = None) -> Optional[str]:
    """Returns 'playful' | 'elegant' | 'cozy' | None (no clear match)."""
    haystack = _haystack(name, image_url, description)
    if not haystack.strip():
        return None

    scores = {}
    for vibe, keywords in _VIBE_KEYWORDS.items():
        scores[vibe] = sum(1 for kw in keywords if kw in haystack)

    best_vibe = max(scores, key=lambda v: scores[v])
    best_score = scores[best_vibe]
    if best_score == 0:
        return None
    # A tie between two vibes is genuinely ambiguous - leave unclassified
    # rather than arbitrarily picking one.
    tied = [v for v, s in scores.items() if s == best_score]
    if len(tied) > 1:
        return None
    return best_vibe
