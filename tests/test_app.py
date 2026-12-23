import io
import sys
from pathlib import Path

import pytest
from openpyxl import load_workbook

sys.path.insert(0, str(Path(__file__).parents[1]))
import app as webapp
import export
import finder
import webcheck


def place(name="Joe's Plumbing", phone="+14235550101", site=None, email=None, social=None,
          cat=("services_and_business", "home_service", "plumbing"), city="Chattanooga",
          street="1 Main St", status="open", conf=0.9, brand=None):
    return {"id": name + str(phone), "name": name, "websites": site and [site], "emails": email and [email],
            "socials": social and [social], "phones": phone and [phone], "brand_id": brand, "brand_name": None,
            "addresses": [{"freeform": street, "locality": city, "region": "US-TN",
                           "postcode": "37402-1234", "country": "US"}],
            "confidence": conf, "operating_status": status,
            "hierarchy": list(cat), "lat": 35.04, "lon": -85.3}


def names(rows, **kw):
    return [x["name"] for x in finder.find_leads(rows, **kw)[0]]


def test_basic_lead():
    lead, = finder.find_leads([place(email="joe@gmail.com")])[0]
    assert (lead["phone"], lead["zip"], lead["state"]) == ("(423) 555-0101", "37402", "TN")
    assert lead["web_status"] == "None found"


@pytest.mark.parametrize("kw", [
    dict(site="https://joes.com"), dict(email="joe@joes.com"), dict(status="permanently_closed"),
    dict(conf=0.2), dict(phone=None), dict(name="Subway #12"), dict(brand="Q1"),
    dict(cat=("cultural_and_historic", "place_of_worship"))])
def test_excluded(kw):
    assert names([place(**kw)]) == []


@pytest.mark.parametrize("site", ["https://www.facebook.com/joe", "https://m.facebook.com/joe", "linktr.ee/joe"])
def test_profile_page_is_not_a_website(site):
    lead, = finder.find_leads([place(site=site)])[0]
    assert lead["social"] == site and lead["web_status"] == "Social page only"


def test_lookalike_host_is_a_website():
    assert finder.own_site(["https://notfacebook.com"]) and not finder.own_site(["", "https://"])


def test_other_listing_has_site():
    other = place("Joe Plumbing Co", site="https://joes.com")
    assert names([place(), other]) == []
    assert names([place(), place(phone="+14235550199", site="https://joes.com")]) == []


def test_duplicates_merge_and_chains_drop():
    leads, _ = finder.find_leads([place(), place("Joes Plumbing LLC", email="joe@gmail.com")])
    assert len(leads) == 1 and leads[0]["email"] == "joe@gmail.com"
    assert names([place("Golden", f"+1423555010{i}", street=str(i)) for i in range(4)]) == []


def test_type_filter():
    assert names([place()], types=["Pet services"]) == []
    assert names([place()], types=["Home services & contractors"])


def test_xlsx_and_text_never_hold_formulas():
    leads, _ = finder.find_leads([place('=HYPERLINK("http://x")')])
    ws = load_workbook(io.BytesIO(export.to_xlsx(leads))).active
    assert ws["A2"].data_type == "s" and ws["C2"].value == "(423) 555-0101"
    assert export.to_text(leads, "\t").splitlines()[1].startswith('"\'=') 


def test_webcheck(monkeypatch):
    lead, = finder.find_leads([place()])[0]
    pages = {"joesplumbing.com": "<p>Call 423.555.0101</p>"}
    monkeypatch.setattr(webcheck, "fetch", pages.get)
    assert webcheck.check(lead) == "joesplumbing.com"
    pages["joesplumbing.com"] = "joesplumbing.com is for sale! 800-555-1212"
    assert webcheck.check(lead) is None
    pages["joesplumbing.com"] = "Joe's Plumbing, serving Chattanooga"
    assert webcheck.check(lead) == "joesplumbing.com"


def test_api_flow(monkeypatch):
    monkeypatch.setattr(finder, "_load", lambda area: [place(), place("Ann's Nails", "+14235550177")])
    monkeypatch.setattr(webcheck, "fetch", {"example.com": "ok", "annsnails.com": "423-555-0177"}.get)
    c = webapp.app.test_client()
    assert c.post("/api/search", json={}).status_code == 400
    q = {"state": "TN", "need_phone": True}
    r = c.post("/api/search", json=q).json
    assert r["stats"]["leads"] == 2
    found = c.post("/api/check", json={"leads": r["leads"], "first": True}).json["found"]
    assert list(found.values()) == ["annsnails.com"]
    webapp.SEARCHES.clear()  # as if another server answered
    x = c.post("/api/export/xlsx", json={"search": q, "exclude": list(found)})
    ws = load_workbook(io.BytesIO(x.data)).active
    assert ws.max_row == 2 and ws["A2"].value == "Joe's Plumbing"
    assert "no-website-leads-tennessee.xlsx" in x.headers["Content-Disposition"]
    assert c.post("/api/export/exe", json={"search": q}).status_code == 404
