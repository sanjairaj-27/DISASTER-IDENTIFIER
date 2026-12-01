/**
 * ResQ AI — NavIC (IRNSS / NVS) Location Identifier & Validation Engine
 * Pure, dependency-free module shared by the dashboard and test suite.
 * Uses ISRO NavIC regional positioning identifiers (independent of GPS).
 */
((root) => {
  "use strict";

  const ALLOWED_RISKS = new Set(["CRITICAL", "SEVERE", "BLOCKED", "IMMOBILIZED"]);

  const BAND_PROFILES = Object.freeze({
    "L5+S": {
      label: "L5+S",
      accuracyM: 4.12,
      hdop: 1.12,
      iono: "Dual-Freq L5+S (-1.84 m)",
      foot: "7 IRNSS/NVS SVs · Iono corrected",
      sub: "Dual-band lock · ≤10 m SPS target"
    },
    "L1+L5": {
      label: "L1+L5",
      accuracyM: 5.45,
      hdop: 1.24,
      iono: "NVS-01 L1+L5 Model (-2.10 m)",
      foot: "6 IRNSS/NVS SVs · L1 SBOC active",
      sub: "NVS L1+L5 lock · ≤10 m SPS target"
    },
    "S-ONLY": {
      label: "S-Band",
      accuracyM: 7.80,
      hdop: 1.48,
      iono: "Single-Freq S-Band (Klobuchar)",
      foot: "7 IRNSS SVs · Resilient anti-jam",
      sub: "S-band resilient · ≤10 m SPS target"
    }
  });

  const NAVIC_SVS = Object.freeze([
    { name: "IRNSS-1B", prn: "PRN-02", orbit: "GSO 55°E", elev: 52, az: 224, snr: 46, bands: "L5 · S" },
    { name: "IRNSS-1F", prn: "PRN-06", orbit: "GEO 32.5°E", elev: 44, az: 248, snr: 44, bands: "L5 · S" },
    { name: "IRNSS-1I", prn: "PRN-08", orbit: "GSO 55°E", elev: 61, az: 196, snr: 48, bands: "L5 · S" },
    { name: "NVS-01",   prn: "PRN-10", orbit: "GSO 129.5°E", elev: 39, az: 112, snr: 47, bands: "L1 · L5 · S" },
    { name: "IRNSS-1C", prn: "PRN-03", orbit: "GEO 83°E", elev: 74, az: 168, snr: 49, bands: "L5 · S" },
    { name: "NVS-02",   prn: "PRN-11", orbit: "GSO 111.75°E", elev: 56, az: 129, snr: 45, bands: "L1 · L5 · S" }
  ]);

  /** Validate WGS84 / ITRF latitude and longitude bounds. */
  function isValidCoordinate(lat, lon) {
    return (
      typeof lat === "number" &&
      typeof lon === "number" &&
      Number.isFinite(lat) &&
      Number.isFinite(lon) &&
      lat >= -90 &&
      lat <= 90 &&
      lon >= -180 &&
      lon <= 180
    );
  }

  /** Determine Indian/NavIC regional sector code from coordinates. */
  function getRegionCode(lat, lon) {
    if (!isValidCoordinate(lat, lon)) return "EX";
    if (lat >= 8 && lat <= 13.6 && lon >= 74.8 && lon <= 80.5) {
      return lon < 77.6 && lat < 12.8 ? "KL" : "TN";
    }
    if (lat >= 24 && lat <= 28.2 && lon >= 89.5 && lon <= 96.0) return "AS";
    if (lat >= 17.5 && lat <= 22.8 && lon >= 81.3 && lon <= 87.6) return "OD";
    if (lat >= 5 && lat <= 38 && lon >= 55 && lon <= 110) return "IN";
    return "EX";
  }

  /** Encode coordinates into a canonical NavIC Location Identifier. */
  function encodeNavicId(lat, lon) {
    if (!isValidCoordinate(lat, lon)) {
      throw new RangeError("Coordinates out of valid range");
    }
    const region = getRegionCode(lat, lon);
    const latHem = lat >= 0 ? "N" : "S";
    const lonHem = lon >= 0 ? "E" : "W";
    const latCode = Math.round(Math.abs(lat) * 10000).toString().padStart(6, "0");
    const lonCode = Math.round(Math.abs(lon) * 10000).toString().padStart(7, "0");
    return `NAVIC-IN-${region}-${latCode}${latHem}-${lonCode}${lonHem}`;
  }

  /** Compute NavIC regional grid cell reference. */
  function computeGridCell(lat, lon) {
    if (!isValidCoordinate(lat, lon)) return "OUT-OF-BOUNDS";
    const latCell = Math.floor(Math.abs(lat) * 100).toString().padStart(4, "0");
    const lonCell = Math.floor(Math.abs(lon) * 100).toString().padStart(4, "0");
    return `IND-${getRegionCode(lat, lon)}-${latCell}-${lonCell} · ITRF/WGS84`;
  }

  /** Classify whether coordinates fall within NavIC primary or extended footprint. */
  function getCoverageStatus(lat, lon) {
    if (!isValidCoordinate(lat, lon)) {
      return { text: "INVALID COORDINATES", cls: "red-text", inPrimary: false };
    }
    if (lat >= 5 && lat <= 38 && lon >= 55 && lon <= 110) {
      return { text: "PRIMARY ZONE (INDIA + 1500 KM)", cls: "green-text", inPrimary: true };
    }
    if (lat >= -30 && lat <= 50 && lon >= 30 && lon <= 130) {
      return { text: "EXTENDED NAVIC FOOTPRINT", cls: "", inPrimary: false };
    }
    return { text: "OUTSIDE NAVIC COVERAGE", cls: "red-text", inPrimary: false };
  }

  /** Decode either a NavIC Location Identifier string or a `lat, lon` pair. */
  function decodeNavicInput(raw) {
    const text = String(raw || "").trim().toUpperCase();
    const navicMatch = text.match(/^NAVIC-[A-Z]{2}-[A-Z]{2}-(\d{6})([NS])-(\d{7})([EW])$/);
    if (navicMatch) {
      const lat = (parseInt(navicMatch[1], 10) / 10000) * (navicMatch[2] === "S" ? -1 : 1);
      const lon = (parseInt(navicMatch[3], 10) / 10000) * (navicMatch[4] === "W" ? -1 : 1);
      return isValidCoordinate(lat, lon) ? { lat, lon, source: "navic-id" } : null;
    }
    const coordMatch = text.match(/^\s*(-?\d+(?:\.\d+)?)\s*[,;\s]+\s*(-?\d+(?:\.\d+)?)\s*$/);
    if (coordMatch) {
      const lat = parseFloat(coordMatch[1]);
      const lon = parseFloat(coordMatch[2]);
      return isValidCoordinate(lat, lon) ? { lat, lon, source: "coordinates" } : null;
    }
    return null;
  }

  /** Format coordinates cleanly with hemisphere indicators. */
  function formatCoord(lat, lon) {
    if (!isValidCoordinate(lat, lon)) return "Invalid coordinates";
    const latH = lat >= 0 ? "N" : "S";
    const lonH = lon >= 0 ? "E" : "W";
    return `${Math.abs(lat).toFixed(4)}° ${latH}, ${Math.abs(lon).toFixed(4)}° ${lonH}`;
  }

  /** Great-circle Haversine distance in kilometers. */
  function distanceKm(lat1, lon1, lat2, lon2) {
    if (!isValidCoordinate(lat1, lon1) || !isValidCoordinate(lat2, lon2)) return 0;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  /** Sanitize untrusted text for safe display and bounded length. */
  function sanitizeText(value, maxLen = 120) {
    return String(value ?? "")
      .replace(/[\u0000-\u001F\u007F<>]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, maxLen);
  }

  /** Neutralize spreadsheet formula injection when exporting CSV cells. */
  function sanitizeCsvCell(value) {
    const clean = String(value ?? "").replace(/[\r\n]+/g, " ");
    const safe = /^[=+\-@\t\r]/.test(clean) ? `'${clean}` : clean;
    return `"${safe.replace(/"/g, '""')}"`;
  }

  /** Validate and normalize an external detection record (e.g., from CSV/GeoJSON/form). */
  function normalizeDetection(raw, fallbackId) {
    const lat = parseFloat(raw?.lat);
    const lon = parseFloat(raw?.lon);
    if (!isValidCoordinate(lat, lon)) return null;

    const rawRisk = String(raw?.risk || "SEVERE").trim().toUpperCase();
    const risk = ALLOWED_RISKS.has(rawRisk) ? rawRisk : "SEVERE";
    const confNum = parseFloat(raw?.confidence);
    const confidence = Number.isFinite(confNum) ? Math.min(1, Math.max(0, confNum)) : 0.9;
    const prioNum = parseFloat(raw?.priority);
    const priority = Number.isFinite(prioNum) ? Math.min(100, Math.max(0, prioNum)) : 65.0;
    const errNum = parseFloat(raw?.error);
    const error = Number.isFinite(errNum) ? Math.min(100, Math.max(0.1, errNum)) : 4.2;

    return {
      id: sanitizeText(raw?.id || fallbackId || "DET-NEW", 24) || "DET-NEW",
      cls: sanitizeText(raw?.cls || "Imported target", 64) || "Imported target",
      lat: Number(lat.toFixed(6)),
      lon: Number(lon.toFixed(6)),
      confidence,
      risk,
      priority,
      error,
      detail: sanitizeText(raw?.detail || "Verified via NavIC coordinate frame", 140),
      unit: sanitizeText(raw?.unit || "NDRF Rapid Team", 64)
    };
  }

  root.NavIC = Object.freeze({
    ALLOWED_RISKS,
    BAND_PROFILES,
    NAVIC_SVS,
    isValidCoordinate,
    getRegionCode,
    encodeNavicId,
    computeGridCell,
    getCoverageStatus,
    decodeNavicInput,
    formatCoord,
    distanceKm,
    sanitizeText,
    sanitizeCsvCell,
    normalizeDetection
  });
})(typeof window !== "undefined" ? window : globalThis);
