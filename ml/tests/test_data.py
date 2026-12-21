from pathlib import Path
import re

from ml.datasets.data import LABELS, load
from ml.preprocessing.merchant import parse


def test_fixture_audit():
    names, audit = load()
    assert len(names) == 263
    assert audit["mock_data.sql"]["rows"] == 341
    assert audit["db/demo.sql"]["merchants"] == 16
    assert audit["db/demo.sql"]["rows"] == 2968
    schema = Path("supabase_schema.sql").read_text().split("insert into public.categories")[1].split(";")[0]
    assert set(re.findall(r"\('([^']+)'", schema)) == set(names.values()) == set(LABELS)


def test_descriptor_signals():
    desc = parse("UPI/SWIGGY*388389/MUMBAI INR 1,000.50")
    assert (desc.merchant, desc.reference, desc.city, desc.amount) == ("swiggy", "388389", "mumbai", "1000.50")
    assert parse("ACH/AMAZONPRIME*MONTHLY").recurring
    assert parse("NEFT/EMPLOYER*SALARY").salary
    assert parse("POS/1MG*765432").merchant == "one mg"
    assert parse("UPI/9876543210@okaxis").merchant == ""
    assert parse("UPI/D-MART/DEMO12345").merchant == parse("DMart").merchant
