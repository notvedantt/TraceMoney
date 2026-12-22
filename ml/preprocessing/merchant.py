"""Local parsing for short merchant names and payment descriptors, not SMS bodies."""
import re
import unicodedata
from dataclasses import dataclass

ALIASES = {
    "dmart": "d mart", "pvr": "pvr cinemas", "mcdonald s": "mcdonalds",
    "amazonprime": "amazon prime", "mmrc": "mumbai metro", "bestbus": "best bus",
    "hpcl": "hp petrol", "iocl": "indian oil", "natbasket": "natures basket",
    "onemg": "one mg", "1mg": "one mg", "mseb": "mseb electricity",
    "mgl": "piped gas", "jio prepaid": "jio recharge", "barbeque": "barbeque nation",
    "employer salary": "salary", "payroll": "salary",
}
CITIES = {"mumbai", "pune", "nashik", "delhi", "bengaluru", "chennai", "hyderabad", "kolkata"}
AMOUNT = re.compile(r"(?:₹|\binr\b|\brs\.?)\s*([\d,]+(?:\.\d{1,2})?)", re.I)
REFERENCE = re.compile(r"\b(?:demo\d+|(?:ref|utr)?\d{5,})\b", re.I)


@dataclass(frozen=True)
class Descriptor:
    merchant: str
    recurring: bool
    salary: bool
    amount: str | None
    city: str | None
    reference: str | None
    rail: str

    @property
    def features(self) -> str:
        return (self.rail + ' ' + self.merchant).strip()


def parse(text: str) -> Descriptor:
    raw = unicodedata.normalize("NFKC", text).casefold()
    rail = re.match(r"^\s*(upi|neft|imps|ach|nach|pos|rtgs|bbps)\b", raw)
    amount = AMOUNT.search(raw)
    raw = AMOUNT.sub(" ", raw)
    reference = REFERENCE.search(raw)
    recurring = bool(re.search(r"\b(ach|nach|ecs|autopay|monthly|mandate)\b", raw))
    salary = bool(re.search(r"\b(salary|payroll)\b", raw))
    # A bare VPA or phone number cannot identify a merchant reliably.
    raw = re.sub(r"[^\s/*]+@[^\s/*]+", " ", raw)
    raw = REFERENCE.sub(" ", raw)
    parts = [part.strip() for part in re.split(r"[/*|]", raw)]
    # Some bank exports append the issuer code after a numeric UPI reference.
    if parts[0] == "upi" and reference and parts[-1] in {"icic", "hdfc", "sbin", "axis"}:
        parts.pop()
    city = next((part for part in reversed(parts[1:]) if part in CITIES), None)
    raw = " ".join(part for part in parts if part != city)
    raw = re.sub(r"\b(upi|pos|neft|imps|ach|nach|rtgs|bbps|ecs|autopay|monthly|mandate|dr|cr|ref|utr)\b", " ", raw)
    name = " ".join(re.sub(r"[\W_]+", " ", raw).split())
    if not any(c.isalpha() for c in name):
        name = ""
    return Descriptor(ALIASES.get(name, name), recurring, salary,
                      amount[1].replace(",", "") if amount else None,
                      city, reference[0] if reference else None, rail[1] if rail else '')
