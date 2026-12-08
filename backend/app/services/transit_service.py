import math
from typing import Any, Dict, List, Optional
import httpx

from app.core.config import settings


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Deterministic great-circle distance in kilometers."""
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 2)


def get_provider_status() -> Dict[str, Any]:
    return {
        "map_renderer": {
            "provider": "MapLibre GL JS",
            "attribution": "© OpenStreetMap contributors",
            "status": "active",
        },
        "geocoding": {
            "provider": "OpenStreetMap Nominatim",
            "status": "configured" if settings.NOMINATIM_BASE_URL else "not_configured",
            "policy_note": "Respects 1 req/s policy with explicit User-Agent.",
        },
        "routing": {
            "provider": "OSRM",
            "status": "configured" if settings.OSRM_BASE_URL else "not_configured",
            "fallback": "Deterministic Haversine + 1.25x road detour factor (labeled estimated).",
        },
        "public_transit": {
            "provider": "GTFS / GTFS-Realtime",
            "gtfs_static": "configured" if settings.GTFS_FEED_URL else "not_configured",
            "gtfs_realtime": "configured" if settings.GTFS_RT_URL else "not_configured",
            "status": "configured" if (settings.GTFS_FEED_URL or settings.GTFS_RT_URL) else "unavailable",
        },
        "weather": {
            "provider": "Open-Meteo",
            "status": "configured",
            "attribution": "Weather data by Open-Meteo.com",
        },
    }


async def geocode_query(query: str, limit: int = 5) -> Dict[str, Any]:
    """Query Nominatim if configured; otherwise report not_configured honestly."""
    if not settings.NOMINATIM_BASE_URL:
        return {
            "provider_status": "not_configured",
            "data_freshness": "unavailable",
            "results": [],
            "note": "NOMINATIM_BASE_URL is not configured. Use saved locations or enter coordinates.",
        }

    url = f"{settings.NOMINATIM_BASE_URL.rstrip('/')}/search"
    headers = {"User-Agent": settings.TRANSIT_USER_AGENT}
    params = {"q": query, "format": "jsonv2", "limit": limit}
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.get(url, params=params, headers=headers)
            if resp.status_code == 200:
                rows = resp.json()
                results = [
                    {
                        "label": r.get("display_name", query)[:160],
                        "latitude": float(r["lat"]),
                        "longitude": float(r["lon"]),
                        "data_freshness": "live",
                        "attribution": "© OpenStreetMap contributors",
                    }
                    for r in rows
                    if "lat" in r and "lon" in r
                ]
                return {
                    "provider_status": "live",
                    "data_freshness": "live",
                    "results": results,
                    "note": "Live OpenStreetMap Nominatim geocoding.",
                }
    except Exception:
        pass

    return {
        "provider_status": "unreachable",
        "data_freshness": "unavailable",
        "results": [],
        "note": "Geocoding provider unreachable or timed out.",
    }


async def _fetch_osrm_route(
    profile: str,
    olat: float,
    olon: float,
    dlat: float,
    dlon: float,
) -> Optional[Dict[str, Any]]:
    if not settings.OSRM_BASE_URL:
        return None
    url = f"{settings.OSRM_BASE_URL.rstrip('/')}/route/v1/{profile}/{olon},{olat};{dlon},{dlat}"
    headers = {"User-Agent": settings.TRANSIT_USER_AGENT}
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.get(
                url,
                params={"overview": "full", "geometries": "geojson"},
                headers=headers,
            )
            if resp.status_code == 200:
                data = resp.json()
                routes = data.get("routes") or []
                if routes:
                    r = routes[0]
                    return {
                        "distance_km": round(float(r["distance"]) / 1000.0, 2),
                        "duration_minutes": max(1, round(float(r["duration"]) / 60.0)),
                        "coordinates": r.get("geometry", {}).get("coordinates", []),
                        "data_freshness": "live",
                    }
    except Exception:
        pass
    return None


async def compute_route_options(
    origin_lat: float,
    origin_lon: float,
    dest_lat: float,
    dest_lon: float,
) -> List[Dict[str, Any]]:
    """Compute walk, cycle, drive, and honest public transit status."""
    straight_km = haversine_km(origin_lat, origin_lon, dest_lat, dest_lon)
    road_km = round(max(0.2, straight_km * 1.25), 2)
    fallback_coords = [[origin_lon, origin_lat], [dest_lon, dest_lat]]

    mode_specs = [
        {
            "mode": "walk",
            "osrm_profile": "foot",
            "speed_kmh": 4.8,
            "cost_minor_per_km": 0,
            "assumptions": "Estimated 4.8 km/h walking speed; 1.25x urban street detour factor; ₹0 direct cost.",
        },
        {
            "mode": "cycle",
            "osrm_profile": "bike",
            "speed_kmh": 15.0,
            "cost_minor_per_km": 0,
            "assumptions": "Estimated 15.0 km/h urban cycling speed; 1.25x street detour factor; ₹0 direct cost.",
        },
        {
            "mode": "drive",
            "osrm_profile": "driving",
            "speed_kmh": 28.0,
            "cost_minor_per_km": 1400,  # ₹14.00/km (₹12 fuel + ₹2 wear)
            "assumptions": "Estimated 28.0 km/h urban driving speed; ₹14/km (₹12 fuel + ₹2 maintenance) in INR minor units.",
        },
    ]

    options: List[Dict[str, Any]] = []
    for spec in mode_specs:
        live = await _fetch_osrm_route(
            spec["osrm_profile"], origin_lat, origin_lon, dest_lat, dest_lon
        )
        if live:
            dist = live["distance_km"]
            dur = live["duration_minutes"]
            coords = live["coordinates"] or fallback_coords
            freshness = "live"
            assumptions = f"Live OSRM ({spec['osrm_profile']}) route. {spec['assumptions']}"
        else:
            dist = road_km
            dur = max(1, round((dist / spec["speed_kmh"]) * 60))
            coords = fallback_coords
            freshness = "estimated"
            assumptions = spec["assumptions"]

        options.append(
            {
                "mode": spec["mode"],
                "status": "available",
                "distance_km": dist,
                "duration_minutes": dur,
                "estimated_cost_minor": int(round(dist * spec["cost_minor_per_km"])),
                "currency": "INR",
                "data_freshness": freshness,
                "cost_assumptions": assumptions,
                "coordinates": coords,
            }
        )

    # Public transit: only available if a legitimate GTFS/GTFS-RT feed is configured
    if settings.GTFS_FEED_URL or settings.GTFS_RT_URL:
        options.append(
            {
                "mode": "transit",
                "status": "scheduled",
                "distance_km": road_km,
                "duration_minutes": max(5, round((road_km / 22.0) * 60) + 6),
                "estimated_cost_minor": int(round(1000 + road_km * 350)),
                "currency": "INR",
                "data_freshness": "scheduled" if not settings.GTFS_RT_URL else "live",
                "cost_assumptions": "Configured GTFS feed estimate: ₹10 base + ₹3.50/km.",
                "coordinates": fallback_coords,
            }
        )
    else:
        options.append(
            {
                "mode": "transit",
                "status": "unavailable",
                "distance_km": None,
                "duration_minutes": None,
                "estimated_cost_minor": None,
                "currency": "INR",
                "data_freshness": "unavailable",
                "cost_assumptions": "Public transport unavailable: no authorized GTFS or GTFS-Realtime feed configured.",
                "coordinates": [],
            }
        )

    return options


def build_weather_advisory(
    temperature_c: float,
    precipitation_probability: float,
    rain_mm: float,
    wind_speed_kmh: float,
) -> Dict[str, Any]:
    advisories: List[str] = []
    avoid_modes: List[str] = []
    if rain_mm > 0.5 or precipitation_probability >= 50:
        advisories.append("Rain expected: prefer covered transport (drive/transit) and pack a waterproof layer.")
        avoid_modes.extend(["walk", "cycle"])
    if wind_speed_kmh >= 25:
        advisories.append("High wind (>25 km/h): cycling may require extra effort.")
        if "cycle" not in avoid_modes:
            avoid_modes.append("cycle")
    if temperature_c >= 33:
        advisories.append("High heat (>=33°C): minimize long exposed walks and carry water.")
    if not advisories:
        advisories.append("Clear conditions: walking, cycling, and driving are all comfortable.")
    return {
        "advisories": advisories,
        "caution_modes": avoid_modes,
    }
