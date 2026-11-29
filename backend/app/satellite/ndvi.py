"""NDVI computation, validation, and greenness interpretation helpers."""

import math
from dataclasses import dataclass


class NDVIValidationError(ValueError):
    """Raised when NIR/Red reflectance inputs are missing or invalid."""


@dataclass(frozen=True)
class NDVISummary:
    """Aggregated NDVI statistics computed from validated band pairs."""

    ndvi_avg: float
    ndvi_min: float
    ndvi_max: float
    sample_count: int


NDVI_SAFETY_DISCLAIMER = (
    "NDVI reflects vegetation greenness and relative canopy change on the observation date. "
    "It does not independently diagnose crop disease, soil moisture, nutrient deficiency, or irrigation requirements."
)


def calculate_ndvi(nir: float | None, red: float | None) -> float:
    """Compute NDVI = (NIR - Red) / (NIR + Red) with strict validation."""
    if nir is None or red is None:
        raise NDVIValidationError("Both NIR and Red band values are required to compute NDVI.")

    if isinstance(nir, bool) or isinstance(red, bool):
        raise NDVIValidationError("NIR and Red band values must be numeric.")

    try:
        nir_val = float(nir)
        red_val = float(red)
    except (TypeError, ValueError) as exc:
        raise NDVIValidationError("NIR and Red band values must be valid numbers.") from exc

    if not (math.isfinite(nir_val) and math.isfinite(red_val)):
        raise NDVIValidationError("NIR and Red band values must be finite numbers.")

    if nir_val < 0.0 or red_val < 0.0:
        raise NDVIValidationError("Reflectance values cannot be negative.")

    denominator = nir_val + red_val
    if denominator == 0.0:
        raise NDVIValidationError("Cannot compute NDVI when NIR + Red equals zero.")

    ndvi = (nir_val - red_val) / denominator
    return round(max(-1.0, min(1.0, ndvi)), 4)


def summarize_ndvi_samples(
    samples: list[tuple[float | None, float | None]],
) -> NDVISummary:
    """Compute min, max, and average NDVI across validated (nir, red) band pairs."""
    if not samples:
        raise NDVIValidationError(
            "Cannot generate NDVI summary when source band samples are unavailable."
        )

    values = [calculate_ndvi(nir, red) for nir, red in samples]
    return NDVISummary(
        ndvi_avg=round(sum(values) / len(values), 4),
        ndvi_min=min(values),
        ndvi_max=max(values),
        sample_count=len(values),
    )


def describe_vegetation_condition(ndvi: float | None) -> str:
    """Return a plain-language greenness summary without diagnosing agronomic causes."""
    if ndvi is None:
        return (
            "NDVI is unavailable for this observation date (for example due to cloud cover or missing band data)."
        )
    if ndvi < 0.15:
        return (
            "Very low vegetation greenness on this date (typical of bare soil, early emergence, or harvested ground)."
        )
    if ndvi < 0.35:
        return (
            "Low vegetation greenness on this date (sparse or early-stage crop cover)."
        )
    if ndvi < 0.60:
        return (
            "Moderate vegetation greenness on this date (developing leaf canopy)."
        )
    return (
        "High vegetation greenness on this date (dense green leaf cover)."
    )
