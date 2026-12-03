"""Disposal guidance for each waste category.

Rules differ between cities and countries, so every guide ends with a
reminder to check local rules. Edit this file to match your municipality.
"""

CATEGORY_ORDER = ["plastic", "paper", "metal", "glass", "organic", "other"]

GUIDES = {
    "plastic": {
        "label": "Plastic",
        "color": "#E8B923",
        "bin": "Dry recyclables bin",
        "recyclable": True,
        "summary": "Most rigid plastics (bottles, tubs, jugs) can be recycled once they are clean.",
        "steps": [
            "Empty the item and rinse off food or liquid.",
            "Check the resin code (1 to 7) on the base. Bottles and jugs (1 and 2) are accepted almost everywhere.",
            "Replace the cap on bottles unless your local service says otherwise.",
            "Flatten bottles and tubs to save space, then place them in the dry recyclables bin.",
        ],
        "avoid": [
            "Plastic bags and wrappers in the main bin. Take them to a store drop-off point.",
            "Greasy or heavily soiled containers.",
            "Black plastic and mixed-material packaging, which sorting machines often miss.",
        ],
        "tip": "Reducing beats recycling. A refillable bottle replaces hundreds of single-use ones.",
    },
    "paper": {
        "label": "Paper and cardboard",
        "color": "#2F6FB5",
        "bin": "Dry recyclables bin (paper stream)",
        "recyclable": True,
        "summary": "Clean, dry paper and cardboard are among the easiest materials to recycle.",
        "steps": [
            "Keep it dry. Wet or soaked paper cannot be recycled.",
            "Remove plastic wrapping, tape and staples where you can.",
            "Flatten cardboard boxes.",
            "Place it in the paper or dry recyclables bin.",
        ],
        "avoid": [
            "Paper contaminated with food or grease, such as pizza box lids.",
            "Waxed or plastic-coated paper, used tissues and paper towels.",
            "Shredded paper loose in the bin. Bag it or ask your collector how to handle it.",
        ],
        "tip": "Soiled paper and tissues can usually go to compost if your area has a compost stream.",
    },
    "metal": {
        "label": "Metal",
        "color": "#7A8791",
        "bin": "Dry recyclables bin (metal stream)",
        "recyclable": True,
        "summary": "Aluminium and steel can be recycled again and again without losing quality.",
        "steps": [
            "Empty the can or tin and give it a quick rinse.",
            "Leave labels on. They burn off during processing.",
            "Place steel and aluminium cans in the dry recyclables bin.",
            "Take larger items such as pans, tools and cookware to a scrap collector or recycling centre.",
        ],
        "avoid": [
            "Aerosol cans that are not empty. Check your local hazardous waste rules.",
            "Paint tins with wet paint inside.",
            "Batteries and electronics, which need dedicated e-waste collection.",
        ],
        "tip": "Recycling aluminium uses about 95 percent less energy than making it from raw ore.",
    },
    "glass": {
        "label": "Glass",
        "color": "#2E9E6B",
        "bin": "Glass bin or bottle bank",
        "recyclable": True,
        "summary": "Glass bottles and jars are recyclable indefinitely when kept separate from other waste.",
        "steps": [
            "Empty the bottle or jar and rinse it.",
            "Remove lids and caps and recycle them with metal or plastic.",
            "Sort by colour if your local bottle bank asks for it.",
            "Place it in the glass bin without breaking it.",
        ],
        "avoid": [
            "Window glass, mirrors, drinking glasses and ceramics. They melt at different temperatures and spoil a batch.",
            "Light bulbs and tubes, which need special disposal.",
        ],
        "tip": "If glass is broken, wrap it in newspaper and mark the package so collectors stay safe.",
    },
    "organic": {
        "label": "Organic waste",
        "color": "#8A5A36",
        "bin": "Wet waste or compost bin",
        "recyclable": True,
        "summary": "Food scraps and garden waste can be composted into soil instead of rotting in a landfill.",
        "steps": [
            "Collect food scraps, peels, tea leaves and garden trimmings together.",
            "Drain excess liquid and remove packaging.",
            "Put it in the wet waste bin, or a home compost pit or bin.",
            "Mix in dry leaves or shredded paper to keep home compost balanced.",
        ],
        "avoid": [
            "Plastic bags, including those labelled biodegradable, unless your collector accepts them.",
            "Large amounts of cooked food, meat and dairy in home compost. They attract pests.",
        ],
        "tip": "Composting at home can cut the weight of your household waste by a third or more.",
    },
    "other": {
        "label": "Other or unclear",
        "color": "#5C6660",
        "bin": "Check before you bin",
        "recyclable": False,
        "summary": "This does not clearly match one of the five main streams.",
        "steps": [
            "Retake the photo with the item centred, in good light, on a plain background.",
            "Look for a recycling symbol or material label on the item itself.",
            "Batteries, electronics, bulbs, medicines and chemicals need special collection points.",
            "When nothing else applies, use the general (non-recyclable) waste bin.",
        ],
        "avoid": [
            "Putting items in the recycling bin just to be safe. Contamination can send a whole load to landfill.",
        ],
        "tip": "Your local waste authority usually publishes a list of accepted items on its website.",
    },
}


def get_guide(category: str) -> dict:
    guide = GUIDES.get(category, GUIDES["other"])
    return {"key": category if category in GUIDES else "other", **guide}


def all_guides() -> list[dict]:
    return [get_guide(key) for key in CATEGORY_ORDER]
