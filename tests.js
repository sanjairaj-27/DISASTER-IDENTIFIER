(() => {
  "use strict";

  const N = window.NavIC;
  const results = [];

  function assert(condition, message) {
    if (!condition) throw new Error(message || "Assertion failed");
  }

  function assertEqual(actual, expected, message) {
    if (actual !== expected) {
      throw new Error(`${message || "Mismatch"}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    }
  }

  function test(name, fn) {
    try {
      fn();
      results.push({ name, passed: true });
    } catch (err) {
      results.push({ name, passed: false, error: err.message });
    }
  }

  test("encodeNavicId encodes Chennai coordinates into canonical TN NavIC ID", () => {
    assertEqual(N.encodeNavicId(13.0827, 80.2707), "NAVIC-IN-TN-130827N-0802707E", "Chennai ID");
  });

  test("encodeNavicId encodes Wayanad, Guwahati, and Puri regional prefixes", () => {
    assertEqual(N.encodeNavicId(11.5310, 76.1350), "NAVIC-IN-KL-115310N-0761350E", "Wayanad KL");
    assertEqual(N.encodeNavicId(26.1445, 91.7362), "NAVIC-IN-AS-261445N-0917362E", "Guwahati AS");
    assertEqual(N.encodeNavicId(19.8135, 85.8312), "NAVIC-IN-OD-198135N-0858312E", "Puri OD");
  });

  test("decodeNavicInput roundtrips NavIC IDs and raw coordinate strings", () => {
    const idParsed = N.decodeNavicInput("navic-in-tn-130827n-0802707e");
    assert(idParsed && Math.abs(idParsed.lat - 13.0827) < 1e-4 && Math.abs(idParsed.lon - 80.2707) < 1e-4, "ID decode");
    assertEqual(idParsed.source, "navic-id", "Source type");

    const coordParsed = N.decodeNavicInput("11.5310, 76.1350");
    assert(coordParsed && coordParsed.lat === 11.531 && coordParsed.lon === 76.135, "Coord decode");
    assertEqual(coordParsed.source, "coordinates", "Coord source type");
  });

  test("decodeNavicInput rejects invalid coordinates and malformed NavIC strings", () => {
    assertEqual(N.decodeNavicInput("95.0000, 80.0000"), null, "Latitude > 90");
    assertEqual(N.decodeNavicInput("NAVIC-IN-TN-999999N-0802707E"), null, "Encoded lat > 90");
    assertEqual(N.decodeNavicInput("<script>alert(1)</script>"), null, "Script injection string");
  });

  test("getCoverageStatus distinguishes Primary, Extended, and Outside NavIC zones", () => {
    assertEqual(N.getCoverageStatus(13.0827, 80.2707).inPrimary, true, "Chennai primary");
    assertEqual(N.getCoverageStatus(35.6762, 129.0).text, "EXTENDED NAVIC FOOTPRINT", "Extended footprint");
    assertEqual(N.getCoverageStatus(40.7128, -74.006).text, "OUTSIDE NAVIC COVERAGE", "Outside coverage");
  });

  test("distanceKm computes expected distance between Staging Hub West and DET-101", () => {
    const km = N.distanceKm(13.0817, 80.2698, 13.0827, 80.2707);
    assert(km > 0.1 && km < 0.2, `Expected ~0.148 km, got ${km}`);
  });

  test("sanitizeText strips angle brackets and control characters", () => {
    assertEqual(N.sanitizeText("  <img src=x onerror=alert(1)> Clinic\n "), "img src=x onerror=alert(1) Clinic", "Sanitized text");
  });

  test("sanitizeCsvCell neutralizes spreadsheet formula injection prefixes", () => {
    assertEqual(N.sanitizeCsvCell("=CMD('calc')"), `"'=CMD('calc')"`, "Equals prefix");
    assertEqual(N.sanitizeCsvCell("+1+1"), `"'+1+1"`, "Plus prefix");
    assertEqual(N.sanitizeCsvCell("Safe value"), `"Safe value"`, "Normal cell");
  });

  test("normalizeDetection clamps numeric fields and enforces allowed risk enum", () => {
    const rec = N.normalizeDetection({
      id: "DET-999",
      cls: "<script>bad</script>Person",
      lat: "13.08",
      lon: "80.27",
      confidence: "4.5",
      risk: "UNKNOWN_RISK",
      priority: "999"
    });
    assert(rec !== null, "Valid coordinates should normalize");
    assertEqual(rec.risk, "SEVERE", "Fallback risk enum");
    assertEqual(rec.confidence, 1, "Clamped confidence");
    assertEqual(rec.priority, 100, "Clamped priority");
    assert(!rec.cls.includes("<") && !rec.cls.includes(">"), "Angle brackets stripped");
    assertEqual(N.normalizeDetection({ lat: 999, lon: 80 }), null, "Invalid lat rejected");
  });

  const passedCount = results.filter((r) => r.passed).length;
  const summary = document.getElementById("testSummary");
  summary.textContent = `${passedCount} / ${results.length} tests passed`;
  summary.className = `summary ${passedCount === results.length ? "pass" : "fail"}`;

  const list = document.getElementById("testResults");
  results.forEach((r) => {
    const li = document.createElement("li");
    li.className = r.passed ? "pass" : "fail";
    li.textContent = r.passed ? `✓ PASS: ${r.name}` : `✗ FAIL: ${r.name} — ${r.error}`;
    list.appendChild(li);
  });
})();
