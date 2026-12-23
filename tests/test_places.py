import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).parents[1]))
import finder


def test_city_suggestions():
    assert finder.suggest_cities("chattanoo")[0][:2] == ["Chattanooga", "TN"]
    assert finder.suggest_cities("portland, me")[0][1] == "ME"
    assert finder.suggest_cities("x") == []


def test_too_big_an_area_is_refused(monkeypatch):
    monkeypatch.setitem(finder._state, "blocks", [["f", 0, 900, -86, -85, 35, 36], ["f", 1, 50, 10, 11, 10, 11]])
    monkeypatch.setattr(finder, "MAX_PLACES", 800)
    with pytest.raises(finder.FinderError, match="too big"):
        list(finder._read_places(-85.5, -85.4, 35.1, 35.2))
    monkeypatch.setattr(finder, "_filesystem", lambda: None)
    assert list(finder._read_places(50, 51, 50, 51)) == []
