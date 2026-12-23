"""Look for a website the dataset missed, by trying the obvious domain names."""
import re
import urllib.request
from concurrent.futures import ThreadPoolExecutor

from finder import digits, key

HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; website-check/1.0)"}
SUFFIXES = r"\b(llc|inc|co|corp|ltd|pllc|the)\b\.?"


def fetch(domain):
    """Return the homepage's HTML, or None if there is no working site."""
    for url in (f"https://{domain}", f"http://{domain}"):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=6) as r:
                return r.read(400_000).decode("utf-8", "replace")
        except Exception:  # DNS, TLS, timeouts, bad HTML: all mean "no usable site here"
            continue
    return None


def online():
    return fetch("example.com") is not None


def guesses(lead):
    name = lead["name"].lower().replace("&", " and ")
    short = key(re.sub(SUFFIXES, " ", name))
    names = [short, key(name), short + key(lead["city"])]
    return [f"{n}.com" for n in dict.fromkeys(names) if 4 <= len(n) <= 40]


def matches(html, lead):
    """Only count a site as theirs if it shows their phone, or their name and city."""
    text = re.sub(r"(?s)<(script|style).*?</\1>|<[^>]+>", " ", html)
    page_digits = re.sub(r"[^\d]", "", re.sub(r"[\s().+-]", "", html))
    if any(digits(p) and digits(p) in page_digits for p in lead["phone"].split(",")):
        return True
    flat = key(text)
    name = key(re.sub(SUFFIXES, " ", lead["name"].lower()))
    return bool(len(name) >= 6 and lead["city"] and name in flat and key(lead["city"]) in flat)


def check(lead):
    for domain in guesses(lead):
        html = fetch(domain)
        if html and matches(html, lead):
            return domain
    return None


def check_many(leads):
    with ThreadPoolExecutor(20) as pool:
        return list(pool.map(check, leads))
