"""Dynalite panel for Home Assistant."""

from .constants import DEV, FILE_HASH


def locate_dir() -> str:
    """Return the location of the frontend files."""
    return __path__[0]


def get_build_id() -> str:
    """Return the Dynalite panel build id."""
    if DEV:
        return "dev"
    return FILE_HASH
