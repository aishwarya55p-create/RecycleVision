"""Maps ImageNet class names to waste categories.

Used only when no fine-tuned model is present (see train.py). Phrases are
matched on word boundaries against the lower-cased ImageNet label, and the
first category that matches wins, so more specific categories come first.
"""

import re

KEYWORDS: dict[str, list[str]] = {
    "glass": [
        "beer bottle", "wine bottle", "whiskey jug", "beer glass", "goblet",
        "red wine", "vase", "perfume", "pitcher", "beaker", "sunglass",
        "sunglasses", "hourglass", "wine glass", "lens cap",
    ],
    "metal": [
        "can opener", "milk can", "ashcan", "caldron", "frying pan", "wok",
        "dutch oven", "coffeepot", "teapot", "cocktail shaker", "ladle",
        "spatula", "strainer", "cleaver", "hammer", "screw", "nail",
        "padlock", "chain", "safety pin", "hook", "thimble", "corkscrew",
        "screwdriver", "hatchet", "combination lock", "tin can", "measuring cup",
    ],
    "plastic": [
        "water bottle", "pop bottle", "pill bottle", "water jug",
        "plastic bag", "bucket", "soap dispenser", "lotion", "sunscreen",
        "hair spray", "diaper", "balloon", "shower cap", "hamper", "crate",
        "face powder", "lipstick", "syringe", "bubble", "swimming trunks",
        "Band Aid", "bib", "tray",
    ],
    "paper": [
        "envelope", "carton", "paper towel", "book jacket", "notebook",
        "binder", "comic book", "menu", "toilet tissue", "packet",
        "mailbag", "crossword puzzle", "jigsaw puzzle", "pencil box",
        "paper bag", "newspaper", "web site",
    ],
    "organic": [
        "banana", "orange", "lemon", "strawberry", "pineapple", "pomegranate",
        "fig", "jackfruit", "custard apple", "granny smith", "broccoli",
        "cauliflower", "zucchini", "cucumber", "bell pepper", "head cabbage",
        "artichoke", "cardoon", "mushroom", "corn", "hay", "bagel", "pretzel",
        "cheeseburger", "hotdog", "pizza", "burrito", "guacamole", "french loaf",
        "dough", "mashed potato", "meat loaf", "carbonara", "trifle", "potpie",
        "hot pot", "ice cream", "chocolate sauce", "espresso", "eggnog",
        "consomme", "acorn", "acorn squash", "butternut squash",
        "spaghetti squash", "buckeye", "agaric", "bolete", "gyromitra",
        "stinkhorn", "hen-of-the-woods", "earthstar", "coral fungus",
    ],
}

_PATTERNS = {
    category: [re.compile(rf"\b{re.escape(p.lower())}\b") for p in phrases]
    for category, phrases in KEYWORDS.items()
}


def map_label(label: str) -> str | None:
    """Return the waste category for an ImageNet label, or None if unmapped."""
    text = label.lower()
    for category, patterns in _PATTERNS.items():
        if any(p.search(text) for p in patterns):
            return category
    return None
