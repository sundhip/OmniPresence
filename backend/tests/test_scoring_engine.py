from datetime import datetime, timedelta
from types import SimpleNamespace
from app.services.scoring_engine import scoring_engine


def test_hard_filters_weather():
    items = [
        SimpleNamespace(id="1", owner_id="u1", category="Outerwear", subcategory="Coats", name="Heavy Winter Parka", seasons=["Winter"], formality="Casual", status="available"),
        SimpleNamespace(id="2", owner_id="u1", category="Bottoms", subcategory="Shorts", name="Summer Linen Shorts", seasons=["Summer"], formality="Casual", status="available"),
        SimpleNamespace(id="3", owner_id="u1", category="Tops", subcategory="Shirts", name="Oxford Shirt", seasons=["Spring", "Summer"], formality="Smart Casual", status="available"),
    ]

    hot_valid = scoring_engine.evaluate_hard_filters(items, occasion="Casual", temp_c=30.0, rain_prob=0.0)
    assert not any(i.name == "Heavy Winter Parka" for i in hot_valid)
    assert any(i.name == "Summer Linen Shorts" for i in hot_valid)

    cold_valid = scoring_engine.evaluate_hard_filters(items, occasion="Casual", temp_c=8.0, rain_prob=0.0)
    assert not any(i.name == "Summer Linen Shorts" for i in cold_valid)


def test_soft_scoring_and_recent_use_penalty():
    pref = SimpleNamespace(
        id="p1",
        user_id="u1",
        style_preferences=["Minimal", "Casual"],
        preferred_colors=["White", "Navy"],
        disliked_colors=[],
    )

    top_recent = SimpleNamespace(
        id="t1", owner_id="u1", category="Tops", subcategory="Shirts", name="White Oxford",
        colors=["White"], formality="Smart Casual", last_worn_date=datetime.utcnow() - timedelta(days=1),
        status="available", notes="", seasons=["Spring", "Summer", "Fall", "Winter"], wear_count=1,
    )
    top_fresh = SimpleNamespace(
        id="t2", owner_id="u1", category="Tops", subcategory="Shirts", name="White Linen",
        colors=["White"], formality="Smart Casual", last_worn_date=datetime.utcnow() - timedelta(days=25),
        status="available", notes="", seasons=["Spring", "Summer", "Fall", "Winter"], wear_count=0,
    )
    bottom = SimpleNamespace(
        id="b1", owner_id="u1", category="Bottoms", subcategory="Trousers", name="Navy Chinos",
        colors=["Navy"], formality="Smart Casual", status="available", notes="", last_worn_date=None,
        seasons=["Spring", "Summer", "Fall", "Winter"], wear_count=0,
    )
    shoes = SimpleNamespace(
        id="s1", owner_id="u1", category="Footwear", subcategory="Sneakers", name="White Leather Sneakers",
        colors=["White"], formality="Casual", status="available", notes="", last_worn_date=None,
        seasons=["Spring", "Summer", "Fall", "Winter"], wear_count=0,
    )

    cand_recent = scoring_engine.score_candidate([top_recent, bottom, shoes], occasion="Dinner", temp_c=22.0, rain_prob=0.0, preference=pref)
    cand_fresh = scoring_engine.score_candidate([top_fresh, bottom, shoes], occasion="Dinner", temp_c=22.0, rain_prob=0.0, preference=pref)

    assert cand_fresh.score > cand_recent.score
    assert "recent_use_balance" in cand_fresh.reason_codes
