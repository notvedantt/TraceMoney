"""Exact matches after normalization. Short substrings can match unrelated brands."""
from ml.datasets.data import LABELS
from ml.preprocessing.merchant import Descriptor

BRANDS = {
    "Food & Dining": "swiggy|zomato|starbucks|dominos|kfc|mcdonalds|chaayos|chai point|pizza hut|barbeque nation|cafe coffee day",
    "Transport": "ola|uber|rapido|best bus|mumbai metro|delhi metro|hp petrol|indian oil|namma yatri",
    "Shopping": "amazon|amazon india|flipkart|myntra|ajio|croma|decathlon|nykaa|meesho|h m|reliance digital",
    "Subscriptions": "amazon prime|netflix|spotify|apple music|youtube premium|disney hotstar|sony liv|zee5",
    "Entertainment": "bookmyshow|pvr cinemas|inox cinema|wonderla",
    "Health": "apollo pharmacy|one mg|practo consultation|medplus pharmacy|fortis",
    "Utilities": "airtel broadband|jio recharge|mseb electricity|piped gas|rent|tata power|bharat gas",
    "Groceries": "bigbasket|blinkit|d mart|zepto|natures basket|country delight|swiggy instamart",
    "Travel": "irctc|makemytrip|goibibo|yatra|air india|indigo airlines",
    "Education": "udemy|coursera",
    "Transfers": "bank transfer|self transfer|account transfer|funds transfer",
    "Income / Allowance": "salary|salary credit|payroll deposit|bank interest|interest credit|family allowance|monthly allowance|pension credit|stipend",
    "Investments": "zerodha|groww|upstox|mutual fund sip|ppf contribution|fixed deposit",
    "Rewards": "cashback|cash back|cashback credit|rewards credit|reward points redemption",
    "Refunds": "refund|refund credit|payment reversal|reversal|purchase refund",
    "Others": "atm withdrawal|bank charges",
}
RULES = {name: label for label, names in BRANDS.items() for name in names.split("|")}


def lookup(desc: Descriptor):
    return "Income / Allowance" if desc.salary else RULES.get(desc.merchant)


CREDIT_ONLY = {"Income / Allowance", "Rewards", "Refunds"}


def allowed_labels(direction):
    if direction == "credit":
        return [label for label in LABELS if label in CREDIT_ONLY or label == "Transfers"]
    if direction == "debit":
        return [label for label in LABELS if label not in CREDIT_ONLY]
    return LABELS
