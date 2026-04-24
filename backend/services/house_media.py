r"""
House image: prefer URL (e.g. HA www folder at /local/house.jpg), then local path or SMB.
Simplest: set HA_HOUSE_IMAGE_URL to the image URL; put the file in HA config/www/.
"""
import io
import logging
import os
import re
import time
from datetime import datetime, timezone
from typing import Any
from urllib.parse import urlparse

import httpx
from core.config import settings

logger = logging.getLogger(__name__)

# Filename pattern for house images (case-insensitive)
HOUSE_PATTERN = re.compile(r"^house.*\.jpg$", re.IGNORECASE)


def _get_latest_via_url(image_url: str) -> tuple[bytes, str, float, datetime | None]:
    """
    Fetch the house image from a URL (e.g. HA www folder: http://ha:8123/local/house.jpg).
    Uses HA token if the URL host matches HOME_ASSISTANT_URL.
    """
    parsed = urlparse(image_url)
    if not parsed.scheme or not parsed.netloc:
        raise ValueError(f"Invalid house image URL: {image_url}")

    headers: dict[str, str] = {}
    ha_url = (settings.HOME_ASSISTANT_URL or "").strip().rstrip("/")
    ha_token = (settings.HOME_ASSISTANT_TOKEN or "").strip()
    if ha_url and ha_token:
        try:
            ha_parsed = urlparse(ha_url)
            if ha_parsed.netloc and parsed.netloc == ha_parsed.netloc:
                headers["Authorization"] = f"Bearer {ha_token}"
        except Exception:
            pass

    try:
        resp = httpx.get(image_url, headers=headers or None, timeout=15.0)
        resp.raise_for_status()
    except httpx.HTTPStatusError as e:
        raise RuntimeError(f"House image URL returned {e.response.status_code}: {image_url}") from e
    except httpx.RequestError as e:
        raise RuntimeError(f"Cannot fetch house image URL: {e}") from e

    content = resp.content
    if not content:
        raise RuntimeError("House image URL returned empty response")

    # Filename from URL path (e.g. /local/house.jpg -> house.jpg)
    filename = os.path.basename(parsed.path) or "house.jpg"
    if not filename.lower().endswith((".jpg", ".jpeg")):
        filename = "house.jpg"

    return (content, filename, time.time(), None)


def _is_unc_path(path: str) -> bool:
    """Return True if path is a UNC path (\\\\server\\share or //server/share)."""
    if not path or not isinstance(path, str):
        return False
    p = path.strip()
    return p.startswith("\\\\") or p.startswith("//")


def _parse_unc(path: str) -> tuple[str, str, str]:
    r"""
    Parse UNC path into (server, share, path_inside_share).
    Handles both \\server\share and //server/share; collapses multiple slashes.
    """
    normalized = path.strip().replace("\\", "/")
    if normalized.startswith("//"):
        normalized = normalized[2:]
    # Collapse multiple slashes so \\\\server\\\\share still parses
    normalized = re.sub(r"/+", "/", normalized).strip("/")
    parts = [p for p in normalized.split("/") if p]
    if len(parts) < 2:
        return ("", "", "")
    server = parts[0]
    share = parts[1]
    path_inside = "/".join(parts[2:]) if len(parts) > 2 else ""
    return (server, share, path_inside)


def _get_latest_via_smb(
    server: str,
    share: str,
    path_inside: str,
    username: str,
    password: str,
) -> tuple[bytes, str, float, datetime | None]:
    """
    Connect to SMB share, find latest house*.jpg by modification time, read and return
    (file_bytes, filename, mtime, date_from_filename).
    """
    from smb.SMBConnection import SMBConnection

    # Client name can be anything; server name is the remote host
    conn = SMBConnection(
        username or "",
        password or "",
        "home-automation",
        server,
        use_ntlm_v2=True,
    )
    try:
        # Resolve hostname to IP if needed; port 445 is standard SMB
        conn.connect(server, 445)
    except Exception as e:
        logger.exception("SMB connect failed to %s", server)
        raise RuntimeError(f"Cannot connect to {server}: {e}") from e

    try:
        # List files in the share (path_inside is subfolder, e.g. "" or "pics")
        list_path = "/" + path_inside if path_inside else "/"
        try:
            items = conn.listPath(share, list_path)
        except Exception as e:
            logger.exception("SMB listPath failed %s %s", share, list_path)
            raise RuntimeError(f"Cannot list {share}{list_path}: {e}") from e

        # Filter house*.jpg and get last modified (pysmb SharedFile has last_write_time, float epoch)
        candidates: list[tuple[Any, str, float]] = []
        for item in items:
            if item.filename in (".", ".."):
                continue
            if not HOUSE_PATTERN.match(item.filename):
                continue
            try:
                mtime = float(getattr(item, "last_write_time", 0) or 0)
            except (TypeError, ValueError):
                mtime = 0.0
            candidates.append((item, item.filename, mtime))

        if not candidates:
            raise FileNotFoundError(f"No house*.jpg files found in {share}{list_path}")

        # Latest by mtime
        latest = max(candidates, key=lambda x: x[2])
        item, filename, mtime = latest
        remote_path = (list_path.rstrip("/") + "/" + filename).replace("//", "/")

        buf = io.BytesIO()
        try:
            conn.retrieveFile(share, remote_path, buf)
        except Exception as e:
            logger.exception("SMB retrieveFile failed %s %s", share, remote_path)
            raise RuntimeError(f"Cannot read {remote_path}: {e}") from e

        buf.seek(0)
        file_bytes = buf.read()

        # Parse date from filename (e.g. housepic_20260212.jpg)
        date_from_filename = None
        match = re.search(r"(\d{8})", filename)
        if match:
            try:
                date_from_filename = datetime.strptime(match.group(1), "%Y%m%d").date()
            except ValueError:
                pass

        return (file_bytes, filename, mtime, date_from_filename)
    finally:
        try:
            conn.close()
        except Exception:
            pass


def _get_latest_from_local(media_path: str) -> tuple[bytes, str, float, datetime | None]:
    """
    Read latest house*.jpg from local filesystem; return (file_bytes, filename, mtime, date_from_filename).
    """
    import glob

    pattern = os.path.join(media_path, "house*.jpg")
    matching = glob.glob(pattern)
    matching.extend(glob.glob(os.path.join(media_path, "house*.JPG")))
    matching = list(set(matching))

    if not matching:
        raise FileNotFoundError(f"No house*.jpg found in {media_path}")

    latest_path = max(matching, key=lambda p: os.path.getmtime(p))
    filename = os.path.basename(latest_path)
    mtime = os.path.getmtime(latest_path)

    with open(latest_path, "rb") as f:
        file_bytes = f.read()

    date_from_filename = None
    match = re.search(r"(\d{8})", filename)
    if match:
        try:
            date_from_filename = datetime.strptime(match.group(1), "%Y%m%d").date()
        except ValueError:
            pass

    return (file_bytes, filename, mtime, date_from_filename)


# Robot -> relative path under HA media (Image folder) for cleaning map jpg
CLEANING_MAP_PATHS: dict[str, str] = {
    "darth": "Image/Darth Living Room.jpg",
}


def _read_file_via_smb(
    server: str,
    share: str,
    relative_path: str,
    username: str,
    password: str,
) -> tuple[bytes, str]:
    """Read a single file from SMB share by relative path (e.g. Image/Darth Living Room.jpg)."""
    from smb.SMBConnection import SMBConnection

    conn = SMBConnection(
        username or "",
        password or "",
        "home-automation",
        server,
        use_ntlm_v2=True,
    )
    try:
        conn.connect(server, 445)
    except Exception as e:
        logger.exception("SMB connect failed to %s", server)
        raise RuntimeError(f"Cannot connect to {server}: {e}") from e

    try:
        remote_path = relative_path.replace("\\", "/").strip("/")
        if not remote_path:
            raise ValueError("relative_path is empty")
        buf = io.BytesIO()
        conn.retrieveFile(share, remote_path, buf)
        buf.seek(0)
        file_bytes = buf.read()
        filename = os.path.basename(remote_path)
        return (file_bytes, filename)
    except Exception as e:
        logger.exception("SMB retrieveFile failed %s %s", share, relative_path)
        raise RuntimeError(f"Cannot read {relative_path}: {e}") from e
    finally:
        try:
            conn.close()
        except Exception:
            pass


def _read_file_from_local(media_path: str, relative_path: str) -> tuple[bytes, str]:
    """Read a single file from local media path by relative path."""
    normalized = relative_path.replace("\\", os.sep).strip(os.sep)
    full_path = os.path.join(media_path, normalized)
    full_path = os.path.normpath(full_path)
    if not full_path.startswith(os.path.normpath(media_path)):
        raise ValueError(f"Path escape: {relative_path}")
    if not os.path.isfile(full_path):
        raise FileNotFoundError(f"File not found: {full_path}")
    with open(full_path, "rb") as f:
        file_bytes = f.read()
    filename = os.path.basename(full_path)
    return (file_bytes, filename)


def get_media_file(relative_path: str) -> tuple[bytes, str]:
    """
    Return (file_bytes, filename) for a file under HA_MEDIA_PATH.
    relative_path is e.g. "Image/Darth Living Room.jpg".
    Supports local path and UNC (SMB).
    """
    media_path = (settings.HA_MEDIA_PATH or "").strip() or r"\\homeassistant\media"
    rel = relative_path.strip().replace("\\", "/").strip("/")
    if not rel:
        raise ValueError("relative_path is empty")

    if _is_unc_path(media_path):
        server, share, path_inside = _parse_unc(media_path)
        if not server or not share:
            raise ValueError(f"Invalid UNC path: {media_path}")
        full_rel = f"{path_inside}/{rel}" if path_inside else rel
        full_rel = re.sub(r"/+", "/", full_rel).strip("/")
        username = (settings.HA_MEDIA_USER or "").strip()
        password = (settings.HA_MEDIA_PASSWORD or "").strip()
        return _read_file_via_smb(server, share, full_rel, username, password)

    full_path = os.path.normpath(os.path.join(media_path, rel))
    base = os.path.normpath(media_path)
    if not full_path.startswith(base):
        raise ValueError(f"Path escape: {relative_path}")
    return _read_file_from_local(media_path, rel)


def get_cleaning_map_image(robot: str) -> tuple[bytes, str]:
    """
    Return (file_bytes, filename) for the robot's cleaning map image from HA Image folder.
    robot e.g. "darth" -> Image/Darth Living Room.jpg.
    """
    rel = CLEANING_MAP_PATHS.get((robot or "").strip().lower())
    if not rel:
        raise ValueError(f"Unknown robot: {robot}")
    return get_media_file(rel)


def get_latest_house_image() -> tuple[bytes, str, float, datetime | None]:
    """
    Return (file_bytes, filename, mtime, date_from_filename) for the house image.
    Prefer HA_HOUSE_IMAGE_URL (HTTP fetch); else HA_MEDIA_PATH (SMB or local).
    """
    image_url = (settings.HA_HOUSE_IMAGE_URL or "").strip()
    if image_url and (image_url.startswith("http://") or image_url.startswith("https://")):
        return _get_latest_via_url(image_url)

    media_path = (settings.HA_MEDIA_PATH or "").strip() or r"\\homeassistant\media"

    if _is_unc_path(media_path):
        server, share, path_inside = _parse_unc(media_path)
        if not server or not share:
            raise ValueError(f"Invalid UNC path: {media_path}")
        username = (settings.HA_MEDIA_USER or "").strip()
        password = (settings.HA_MEDIA_PASSWORD or "").strip()
        return _get_latest_via_smb(server, share, path_inside, username, password)

    if not os.path.exists(media_path):
        raise FileNotFoundError(f"Media path does not exist: {media_path}")

    return _get_latest_from_local(media_path)


def get_house_image_metadata() -> dict[str, Any]:
    """
    Return metadata dict: filename, modified_timestamp, modified_datetime (UTC ISO),
    date_from_filename (ISO date string or None). Raises on failure.
    """
    _, filename, mtime, date_from_filename = get_latest_house_image()
    utc_dt = datetime.fromtimestamp(mtime, tz=timezone.utc)
    return {
        "filename": filename,
        "modified_timestamp": mtime,
        "modified_datetime": utc_dt.isoformat(),
        "date_from_filename": date_from_filename.isoformat() if date_from_filename else None,
    }


def get_house_image_debug_info() -> dict[str, Any]:
    """
    Return debug info (path, source, files found, latest file, errors).
    Does not raise; returns dict with error key on failure.
    """
    image_url = (settings.HA_HOUSE_IMAGE_URL or "").strip()
    if image_url and (image_url.startswith("http://") or image_url.startswith("https://")):
        try:
            _, filename, mtime, _ = get_latest_house_image()
            return {
                "source": "url",
                "url": image_url,
                "path_exists": True,
                "latest_file": {"filename": filename, "modified_time": mtime},
            }
        except Exception as e:
            return {
                "source": "url",
                "url": image_url,
                "error": str(e),
                "exception_type": type(e).__name__,
            }

    media_path = (settings.HA_MEDIA_PATH or "").strip() or r"\\homeassistant\media"

    try:
        if _is_unc_path(media_path):
            server, share, path_inside = _parse_unc(media_path)
            source = "smb"
            path_exists = True  # We don't probe SMB here to avoid extra connection
            # Try to get latest so we can report it
            try:
                _, filename, mtime, _ = get_latest_house_image()
                return {
                    "media_path": media_path,
                    "source": source,
                    "path_exists": path_exists,
                    "server": server,
                    "share": share,
                    "path_inside_share": path_inside or "/",
                    "latest_file": {
                        "filename": filename,
                        "modified_time": mtime,
                        "modified_datetime": str(mtime),
                    },
                    "total_files_found": 1,
                }
            except Exception as e:
                return {
                    "media_path": media_path,
                    "source": source,
                    "server": server,
                    "share": share,
                    "path_inside_share": path_inside or "/",
                    "error": str(e),
                    "exception_type": type(e).__name__,
                }

        # Local path
        path_exists = os.path.exists(media_path)
        if not path_exists:
            return {
                "error": "Media path does not exist",
                "media_path": media_path,
                "path_exists": False,
                "source": "local",
                "config_ha_media_path": settings.HA_MEDIA_PATH,
                "current_working_directory": os.getcwd(),
            }

        import glob

        pattern = os.path.join(media_path, "house*.jpg")
        matching = glob.glob(pattern)
        matching.extend(glob.glob(os.path.join(media_path, "house*.JPG")))
        matching = list(set(matching))

        if not matching:
            return {
                "error": "No house*.jpg files found",
                "media_path": media_path,
                "pattern": pattern,
                "path_exists": True,
                "source": "local",
                "matching_files": [],
            }

        file_details = []
        for p in matching:
            try:
                mtime = os.path.getmtime(p)
                file_details.append({
                    "filename": os.path.basename(p),
                    "full_path": p,
                    "modified_time": mtime,
                    "modified_datetime": str(mtime),
                })
            except Exception as e:
                file_details.append({"filename": os.path.basename(p), "full_path": p, "error": str(e)})

        latest_path = max(matching, key=lambda p: os.path.getmtime(p))
        latest_mtime = os.path.getmtime(latest_path)

        return {
            "media_path": media_path,
            "pattern": pattern,
            "path_exists": True,
            "source": "local",
            "total_files_found": len(matching),
            "latest_file": {
                "filename": os.path.basename(latest_path),
                "full_path": latest_path,
                "modified_time": latest_mtime,
                "modified_datetime": str(latest_mtime),
            },
            "all_files": sorted(file_details, key=lambda x: x.get("modified_time", 0), reverse=True),
        }
    except Exception as e:
        logger.exception("House image debug failed for %s", media_path)
        return {
            "error": str(e),
            "media_path": media_path,
            "exception_type": type(e).__name__,
        }
