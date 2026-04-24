"""
Weather API. Fetches current conditions from Open-Meteo (no API key required).
"""
import logging
from fastapi import APIRouter, Depends, HTTPException, status
import httpx

from api.v1.auth import get_current_user_email
from core.config import settings

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/weather", tags=["weather"])

OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast"


@router.get("")
async def get_weather(_email: str = Depends(get_current_user_email)):
    """
    Return current weather (temperature, humidity, wind) from Open-Meteo.
    Uses WEATHER_LAT/WEATHER_LON from config (default Elk Grove, CA).
    """
    lat = settings.WEATHER_LAT
    lon = settings.WEATHER_LON
    params = {
        "latitude": lat,
        "longitude": lon,
        "current": "temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m",
        "temperature_unit": "fahrenheit",
        "wind_speed_unit": "mph",
    }
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            r = await client.get(OPEN_METEO_URL, params=params)
            r.raise_for_status()
            data = r.json()
    except httpx.HTTPError as e:
        logger.warning("Open-Meteo request failed: %s", e)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Unable to fetch weather. Try again later.",
        ) from e

    current = data.get("current") or {}
    return {
        "temperature": current.get("temperature_2m"),
        "humidity": current.get("relative_humidity_2m"),
        "wind_speed": current.get("wind_speed_10m"),
        "wind_direction": current.get("wind_direction_10m"),
        "weather_code": current.get("weather_code"),
        "time": current.get("time"),
    }
