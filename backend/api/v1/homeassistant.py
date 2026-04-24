"""
Home Assistant proxy API. Auth-protected; returns HA entity states to the frontend.
"""
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import Response

from pathlib import Path
import logging

from api.v1.auth import get_current_user_email
from core.config import settings, get_env_file_path
from services import homeassistant as ha
from services import energy_history
from services import house_media
from datetime import date, datetime

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/homeassistant", tags=["homeassistant"])


def _ha_configured() -> bool:
    url = (settings.HOME_ASSISTANT_URL or "").strip()
    token = (settings.HOME_ASSISTANT_TOKEN or "").strip()
    return bool(url and token)


@router.get("/status")
async def homeassistant_status():
    """Return whether Home Assistant is configured (URL + token set). No auth so you can open in browser. No secrets."""
    env_path = get_env_file_path()
    env_file_exists = Path(env_path).exists()
    url_set = bool((settings.HOME_ASSISTANT_URL or "").strip())
    token_set = bool((settings.HOME_ASSISTANT_TOKEN or "").strip())
    return {
        "configured": _ha_configured(),
        "debug": {
            "env_file_path": env_path,
            "env_file_exists": env_file_exists,
            "url_set": url_set,
            "token_set": token_set,
        },
    }


@router.get("/dashboard")
async def dashboard_entities(_email: str = Depends(get_current_user_email)):
    """
    Return entity states needed for the dashboard (weather, sun, sensor).
    Smaller payload than /entities. Returns empty list if HA is not configured.
    """
    try:
        states = await ha.get_states_for_dashboard()
        return states
    except Exception as e:
        import logging
        logging.getLogger(__name__).exception("Home Assistant request failed")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Unable to reach Home Assistant. Check server configuration.",
        ) from e


@router.get("/entities")
async def list_entities(
    domain: str | None = Query(None, description="Filter by domain, e.g. light, sensor"),
    _email: str = Depends(get_current_user_email),
):
    """
    List entity states from Home Assistant. Optional domain filter.
    Returns empty list if HA is not configured.
    """
    try:
        states = await ha.get_states(domain=domain)
        return states
    except Exception as e:
        # Do not leak HA URL or token; log server-side only
        import logging
        logging.getLogger(__name__).exception("Home Assistant request failed")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Unable to reach Home Assistant. Check server configuration.",
        ) from e


@router.get("/logbook")
async def get_logbook(
    offset: int = Query(0, ge=0, description="Zero-based offset into the logbook entries"),
    limit: int = Query(50, ge=1, le=50, description="Maximum number of entries to return (max 50)"),
    _email: str = Depends(get_current_user_email),
):
    """
    Return recent Home Assistant logbook entries (core log / activity).

    Entries are sorted newest-first and paginated using `offset` and `limit`.
    The underlying Home Assistant API is still called with its default
    time window (typically last 24 hours).
    """
    try:
        entries = await ha.get_logbook_entries(offset=offset, limit=limit)
        return entries
    except Exception as e:
        logger.exception("Home Assistant logbook request failed")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Unable to reach Home Assistant. Check server configuration.",
        ) from e


@router.get("/entities/{entity_id:path}")
async def get_entity(
    entity_id: str,
    _email: str = Depends(get_current_user_email),
):
    """
    Get a single entity state from Home Assistant.
    entity_id should be in HA form, e.g. light.living_room.
    """
    if not (entity_id or "").strip():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="entity_id required")
    try:
        state = await ha.get_entity(entity_id.strip())
        if state is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Entity not found")
        return state
    except HTTPException:
        raise
    except Exception as e:
        import logging
        logging.getLogger(__name__).exception("Home Assistant request failed")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Unable to reach Home Assistant. Check server configuration.",
        ) from e


@router.get("/house-image-debug")
async def get_latest_house_image_debug():
    """
    Debug endpoint: Returns info about house images found without serving the file.
    Works for both UNC (SMB) and local paths. No auth.
    """
    return house_media.get_house_image_debug_info()


@router.get("/house-image-metadata")
async def get_latest_house_image_metadata(_email: str = Depends(get_current_user_email)):
    """
    Get metadata about the latest house image (filename, modification time, etc.)
    without serving the file. Works for both UNC (SMB) and local paths.
    """
    try:
        return house_media.get_house_image_metadata()
    except FileNotFoundError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e)) from e
    except (ValueError, RuntimeError) as e:
        logger.exception("House image metadata failed")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(e),
        ) from e
    except Exception as e:
        logger.exception("House image metadata failed")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to retrieve house image metadata",
        ) from e


@router.get("/house-image")
async def get_latest_house_image(_email: str = Depends(get_current_user_email)):
    """
    Serve the latest house*.jpg from HA_MEDIA_PATH.
    When HA_MEDIA_PATH is a UNC path (e.g. \\\\homeassistant\\media), reads via SMB — no Docker mount needed.
    """
    try:
        file_bytes, filename, mtime, _ = house_media.get_latest_house_image()
    except FileNotFoundError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e)) from e
    except (ValueError, RuntimeError) as e:
        logger.exception("House image fetch failed")
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(e)) from e
    except Exception as e:
        logger.exception("House image fetch failed")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to retrieve house image",
        ) from e

    logger.info("Serving latest house image: %s (modified: %s)", filename, mtime)
    return Response(
        content=file_bytes,
        media_type="image/jpeg",
        headers={"Content-Disposition": f'inline; filename="{filename}"'},
    )


@router.get("/cleaning-map-image")
async def get_cleaning_map_image(
    robot: str = Query(..., description="Robot id, e.g. darth"),
    _email: str = Depends(get_current_user_email),
):
    """
    Serve the cleaning map image for a robot from Home Assistant media (Image folder).
    e.g. robot=darth serves Image/Darth Living Room.jpg from HA_MEDIA_PATH.
    """
    try:
        file_bytes, filename = house_media.get_cleaning_map_image(robot)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e)) from e
    except FileNotFoundError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e)) from e
    except (RuntimeError, OSError) as e:
        logger.exception("Cleaning map image fetch failed for robot=%s", robot)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(e),
        ) from e
    except Exception as e:
        logger.exception("Cleaning map image fetch failed for robot=%s", robot)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to retrieve cleaning map image",
        ) from e

    return Response(
        content=file_bytes,
        media_type="image/jpeg",
        headers={"Content-Disposition": f'inline; filename="{filename}"'},
    )


@router.get("/energy-history")
async def get_energy_history(
    from_date: str | None = Query(None, description="Start date (YYYY-MM-DD)"),
    to_date: str | None = Query(None, description="End date (YYYY-MM-DD)"),
    _email: str = Depends(get_current_user_email),
):
    """
    Get historical energy usage and cost data.
    Returns list of daily snapshots with date, usage_kwh, and cost_usd.
    """
    try:
        from_dt = date.fromisoformat(from_date) if from_date else None
        to_dt = date.fromisoformat(to_date) if to_date else None
        
        history = energy_history.get_history(from_date=from_dt, to_date=to_dt)
        return {"data": history}
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid date format. Use YYYY-MM-DD. {str(e)}"
        )
    except Exception as e:
        logger.exception("Failed to retrieve energy history")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to retrieve energy history"
        ) from e


@router.post("/energy-history/record")
async def record_energy_snapshot(_email: str = Depends(get_current_user_email)):
    """
    Manually trigger recording of today's energy snapshot.
    Normally this runs automatically via scheduled job.
    """
    try:
        success = await energy_history.record_today_snapshot()
        if success:
            return {"message": "Energy snapshot recorded successfully"}
        else:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Failed to record snapshot. Check Home Assistant configuration and entity availability."
            )
    except Exception as e:
        logger.exception("Failed to record energy snapshot")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to record energy snapshot"
        ) from e
