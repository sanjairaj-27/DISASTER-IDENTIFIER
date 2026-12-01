(() => {
  "use strict";

  const {
    BAND_PROFILES,
    NAVIC_SVS,
    isValidCoordinate,
    encodeNavicId,
    computeGridCell,
    getCoverageStatus,
    decodeNavicInput,
    formatCoord,
    distanceKm,
    sanitizeText,
    sanitizeCsvCell,
    normalizeDetection
  } = window.NavIC;

  const MAX_UPLOAD_BYTES = 100 * 1024 * 1024;

  const TILE_LAYERS = {
    street: {
      url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
      attribution: "© OpenStreetMap",
      maxZoom: 19
    },
    satellite: {
      url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      attribution: "© Esri World Imagery",
      maxZoom: 18
    },
    topo: {
      url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
      attribution: "© OpenTopoMap",
      maxZoom: 17
    }
  };

  const SCENARIOS = {
    chennai: {
      key: "chennai",
      crumb: "Chennai Urban Flood",
      region: "CHENNAI, TAMIL NADU",
      missionId: "ISRO-DMSP-UAV-09",
      image: "./assets/chennai-uav.svg",
      center: [13.0825, 80.2712],
      rescuer: { callsign: "NDRF Boat Unit Alpha", lat: 13.0817, lon: 80.2698 },
      corridorName: "NH-48 → Link Road B",
      hazardZone: { lat: 13.0820, lon: 80.2720, radius: 90, label: "R-14 blocked flood zone · NavIC mask" },
      broadcast: "IMD / CWC CH-09: Adyar & Cooum river levels +0.6 m above danger mark. Broadcast via NavIC L5/S safety-of-life frame.",
      detections: [
        { id: "DET-101", cls: "Person · group of 4", lat: 13.0827, lon: 80.2707, confidence: 0.94, risk: "CRITICAL", priority: 96.5, error: 3.4, detail: "Rooftop stranded · rising water", unit: "NDRF Boat Unit Alpha" },
        { id: "DET-102", cls: "Building · clinic", lat: 13.0831, lon: 80.2712, confidence: 0.91, risk: "SEVERE", priority: 68.3, error: 4.1, detail: "Ground floor inundated (1.4 m)", unit: "SDRF Pump & Medical Team" },
        { id: "DET-103", cls: "Road · segment R-14", lat: 13.0819, lon: 80.2720, confidence: 0.97, risk: "BLOCKED", priority: 62.1, error: 5.2, detail: "Bridge approach submerged", unit: "Traffic & Barricade Unit" },
        { id: "DET-104", cls: "Vehicle · ambulance", lat: 13.0822, lon: 80.2718, confidence: 0.88, risk: "IMMOBILIZED", priority: 44.0, error: 3.8, detail: "Engine flooded · crew safe", unit: "Recovery Tow Unit 03" }
      ]
    },
    wayanad: {
      key: "wayanad",
      crumb: "Wayanad Landslide",
      region: "WAYANAD, KERALA",
      missionId: "ISRO-DMSP-UAV-14",
      image: "./assets/wayanad-uav.svg",
      center: [11.5310, 76.1350],
      rescuer: { callsign: "NDRF Mountain Rescue 2", lat: 11.5292, lon: 76.1331 },
      corridorName: "SH-29 → Ridge Bypass Trail",
      hazardZone: { lat: 11.5321, lon: 76.1362, radius: 110, label: "Chooralmala debris flow zone · NavIC mask" },
      broadcast: "GSI / KSDMA KL-04: High soil saturation & landslide warning in Wayanad ghat sector. Broadcast via NavIC L5/S frame.",
      detections: [
        { id: "DET-201", cls: "Person · group of 6", lat: 11.5310, lon: 76.1350, confidence: 0.95, risk: "CRITICAL", priority: 97.8, error: 3.9, detail: "Isolated near tea estate ridge", unit: "NDRF Mountain Rescue 2" },
        { id: "DET-202", cls: "Building · shelter school", lat: 11.5315, lon: 76.1356, confidence: 0.90, risk: "SEVERE", priority: 74.0, error: 4.3, detail: "Structural wall fracture · 18 evacuees", unit: "Structural Assessment Unit" },
        { id: "DET-203", cls: "Road · Bailey bridge link", lat: 11.5321, lon: 76.1362, confidence: 0.96, risk: "BLOCKED", priority: 69.5, error: 4.8, detail: "Debris accumulation 2.3 m deep", unit: "BRO Earthmoving Detachment" },
        { id: "DET-204", cls: "Vehicle · excavator", lat: 11.5304, lon: 76.1358, confidence: 0.87, risk: "IMMOBILIZED", priority: 46.2, error: 4.0, detail: "Trapped in mudslide apron", unit: "Heavy Recovery Rig" }
      ]
    },
    guwahati: {
      key: "guwahati",
      crumb: "Guwahati River Flood",
      region: "GUWAHATI, ASSAM",
      missionId: "ISRO-DMSP-UAV-21",
      image: "./assets/guwahati-uav.svg",
      center: [26.1445, 91.7362],
      rescuer: { callsign: "SDRF Hovercraft Alpha", lat: 26.1430, lon: 91.7345 },
      corridorName: "River Channel East → Ghat 3",
      hazardZone: { lat: 26.1455, lon: 91.7378, radius: 120, label: "Bharalu overflow basin · NavIC mask" },
      broadcast: "CWC / ASDMA AS-11: Brahmaputra gauge +1.1 m above warning level. NavIC S-band telemetry active for river craft.",
      detections: [
        { id: "DET-301", cls: "Person · group of 5", lat: 26.1445, lon: 91.7362, confidence: 0.93, risk: "CRITICAL", priority: 95.4, error: 3.7, detail: "Stranded on ferry terminal roof", unit: "SDRF Hovercraft Alpha" },
        { id: "DET-302", cls: "Building · power substation", lat: 26.1450, lon: 91.7369, confidence: 0.92, risk: "SEVERE", priority: 78.2, error: 4.1, detail: "Transformer yard waterlogged", unit: "APDCL Emergency Crew" },
        { id: "DET-303", cls: "Road · AT Road junction", lat: 26.1455, lon: 91.7378, confidence: 0.95, risk: "BLOCKED", priority: 64.8, error: 4.9, detail: "1.6 m standing floodwater", unit: "Assam Police Diversion Unit" },
        { id: "DET-304", cls: "Vehicle · relief truck", lat: 26.1438, lon: 91.7371, confidence: 0.89, risk: "IMMOBILIZED", priority: 49.0, error: 3.9, detail: "Axle submerged · supplies intact", unit: "NDRF Logistics Convoy" }
      ]
    },
    puri: {
      key: "puri",
      crumb: "Puri Cyclone Surge",
      region: "PURI, ODISHA",
      missionId: "ISRO-DMSP-UAV-33",
      image: "./assets/puri-uav.svg",
      center: [19.8135, 85.8312],
      rescuer: { callsign: "ODRAF Rapid Boat Team", lat: 19.8122, lon: 85.8296 },
      corridorName: "Marine Drive → Sector B Lane",
      hazardZone: { lat: 19.8142, lon: 85.8325, radius: 130, label: "Coastal storm surge belt · NavIC mask" },
      broadcast: "IMD / INCOIS OD-07: Severe cyclonic wind 115 km/h & +1.4 m coastal surge. NavIC L5/S alert active.",
      detections: [
        { id: "DET-401", cls: "Person · group of 3", lat: 19.8135, lon: 85.8312, confidence: 0.96, risk: "CRITICAL", priority: 96.1, error: 3.5, detail: "Coastal watchtower cut off by surge", unit: "ODRAF Rapid Boat Team" },
        { id: "DET-402", cls: "Building · health post", lat: 19.8139, lon: 85.8319, confidence: 0.90, risk: "SEVERE", priority: 72.4, error: 4.2, detail: "Roof sheeting lost · backup power on", unit: "ODRAF Medical Support" },
        { id: "DET-403", cls: "Road · Marine Drive breach", lat: 19.8142, lon: 85.8325, confidence: 0.97, risk: "BLOCKED", priority: 66.0, error: 4.7, detail: "Dune breach & fallen power poles", unit: "CESU & PWD Clearance" },
        { id: "DET-404", cls: "Vehicle · generator van", lat: 19.8129, lon: 85.8321, confidence: 0.86, risk: "IMMOBILIZED", priority: 43.5, error: 3.9, detail: "Blocked by fallen trees", unit: "NDRF Chainsaw & Tow Team" }
      ]
    }
  };

  const AGENTS = [
    { icon: "✦", name: "NavIC georeferencing agent", desc: "L5+S ground coordinate & ID projection", state: "LOCKED" },
    { icon: "◈", name: "Vision detection agent", desc: "UAV object & flood damage classification", state: "READY" },
    { icon: "▤", name: "Satellite fusion agent", desc: "Cartosat / RISAT flood extent masks", state: "READY" },
    { icon: "⌁", name: "Spatial analysis agent", desc: "Road access & NavIC corridor scoring", state: "READY" },
    { icon: "➤", name: "Emergency planning agent", desc: "Priority ranking & NDRF dispatch", state: "READY" }
  ];

  const RISK_COLORS = {
    CRITICAL: "#e45252",
    SEVERE: "#e5a92e",
    BLOCKED: "#8b5dc5",
    IMMOBILIZED: "#4284dc"
  };

  const RISK_PREFIX = {
    CRITICAL: "P",
    SEVERE: "B",
    BLOCKED: "!",
    IMMOBILIZED: "V"
  };

  let currentScenarioKey = "chennai";
  let currentScenario = SCENARIOS.chennai;
  let rescuerPos = { ...SCENARIOS.chennai.rescuer };
  let moveRescuerMode = false;
  let currentBand = "L5+S";
  let selectedDetectionId = "DET-101";
  const approvedIds = new Set();
  let lastTriggerElement = null;
  let detections = SCENARIOS.chennai.detections.map((d) => ({ ...d }));

  const notifications = [
    {
      text: "NavIC L5+S dual-frequency lock acquired (7 SVs · HDOP 1.12 · Chennai Primary Zone).",
      time: "Just now"
    },
    {
      text: "IMD / CWC Flood Alert received over NavIC Safety-of-Life broadcast frame.",
      time: "2 min ago"
    },
    {
      text: "Rescuer NDRF Boat Unit Alpha live at NAVIC-IN-TN-130817N-0802698E.",
      time: "4 min ago"
    }
  ];

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = String(text);
    return node;
  }

  function buildPopupElement(titleText, lines) {
    const wrap = document.createElement("div");
    wrap.appendChild(el("strong", "", titleText));
    lines.forEach((line) => {
      wrap.appendChild(document.createElement("br"));
      const span = el("span", line.mono ? "mono" : "", line.text);
      if (line.bold) span.style.fontWeight = "700";
      wrap.appendChild(span);
    });
    return wrap;
  }

  // --- Toast & Notifications ---
  let toastTimer = null;
  function showToast(msg) {
    const toast = document.getElementById("toast");
    toast.textContent = msg;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
  }

  function pushNotification(text) {
    notifications.unshift({ text: sanitizeText(text, 160), time: "Just now" });
    renderNotifications();
    document.getElementById("notifBadge").classList.remove("hidden");
  }

  function renderNotifications() {
    const container = document.getElementById("notifList");
    container.replaceChildren();
    notifications.slice(0, 8).forEach((n) => {
      const item = el("div", "notif-item", n.text);
      item.appendChild(el("small", "", n.time));
      container.appendChild(item);
    });
  }

  // --- Clock ---
  function updateClock() {
    document.getElementById("clock").textContent =
      new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false
      }).format(new Date()) + " IST";
  }

  // --- Render NavIC Panel ---
  function renderConstellation() {
    const svList = document.getElementById("svList");
    svList.replaceChildren();

    NAVIC_SVS.forEach((sv) => {
      const activeBand =
        currentBand === "S-ONLY"
          ? "S (2498 MHz)"
          : currentBand === "L1+L5" && !sv.bands.includes("L1")
          ? "L5 (1176 MHz)"
          : sv.bands;

      const card = el("div", "sv-card");
      const top = el("div", "sv-top");
      top.append(el("b", "", `${sv.name} (${sv.prn})`), el("span", "", `${sv.snr} dB-Hz`));

      const meta = el("div", "sv-meta", `${sv.orbit} · El ${sv.elev}° · ${activeBand}`);
      const track = el("div", "snr-track");
      const fill = el("div", "snr-fill");
      fill.style.width = `${Math.min(100, sv.snr * 2)}%`;
      track.appendChild(fill);

      card.append(top, meta, track);
      svList.appendChild(card);
    });
  }

  function updateNavicReadout(lat, lon, label) {
    const navicId = encodeNavicId(lat, lon);
    const cov = getCoverageStatus(lat, lon);
    const profile = BAND_PROFILES[currentBand];

    document.getElementById("navicQueryInput").value = navicId;
    document.getElementById("activeNavicId").textContent = navicId;
    document.getElementById("activeGridCell").textContent = computeGridCell(lat, lon);

    const covEl = document.getElementById("activeCoverage");
    covEl.textContent = cov.text;
    covEl.className = cov.cls;

    document.getElementById("activeIono").textContent = profile.iono;

    if (label) {
      document.getElementById("incidentRegionLabel").textContent = label.toUpperCase();
      document.getElementById("activeScenarioCrumb").textContent = `${label} · NavIC`;
    }
  }

  function updateMapFooterReadout() {
    const resNavic = encodeNavicId(rescuerPos.lat, rescuerPos.lon);
    document.getElementById("mapCursorReadout").textContent =
      `Rescuer: ${resNavic} (${formatCoord(rescuerPos.lat, rescuerPos.lon)})`;
  }

  function applyBandProfile() {
    const p = BAND_PROFILES[currentBand];
    const chip = document.getElementById("topNavicChip");
    chip.replaceChildren(el("i"), document.createTextNode(` NavIC ${p.label} · 7 SVs · HDOP ${p.hdop}`));

    const kpiAcc = document.getElementById("kpiAccuracy");
    kpiAcc.replaceChildren(document.createTextNode(p.accuracyM.toFixed(2)), el("span", "unit", "m"));

    const kpiSub = document.getElementById("kpiAccuracySub");
    const [badgeText, rest] = p.sub.split(" · ");
    kpiSub.replaceChildren(el("b", "green-text", badgeText), document.createTextNode(` · ${rest}`));

    document.getElementById("kpiAccuracyFoot").textContent = p.foot;
    document.getElementById("activeIono").textContent = p.iono;
    renderConstellation();
  }

  // --- UAV Visual Imagery Panel ---
  function renderUavPanel() {
    const img = document.getElementById("uavImage");
    img.src = currentScenario.image;
    img.alt = `${currentScenario.crumb} UAV aerial disaster reconnaissance orthophoto`;

    const crit = detections.find((d) => d.risk === "CRITICAL") || detections[0];
    const warn = detections.find((d) => d.risk === "SEVERE") || detections[1] || detections[0];

    document.getElementById("uavCaption").textContent =
      `${currentScenario.missionId} · Nadir orthophoto tagged with NavIC ${currentBand} coordinates`;
    document.getElementById("uavHudId").textContent = encodeNavicId(crit.lat, crit.lon);
    document.getElementById("uavHudMeta").textContent = `ALT 120m · ${currentBand} LOCK`;

    const boxCrit = document.getElementById("uavBoxCrit");
    boxCrit.textContent = `${crit.id} · ${crit.cls.split("·")[0].trim()} (${Math.round(crit.confidence * 100)}%)`;
    boxCrit.onclick = () => selectDetection(crit.id, true);

    const boxWarn = document.getElementById("uavBoxWarn");
    boxWarn.textContent = `${warn.id} · ${warn.cls.split("·")[0].trim()} (${Math.round(warn.confidence * 100)}%)`;
    boxWarn.onclick = () => selectDetection(warn.id, true);
  }

  // --- Maps Setup (Incident Map + India Geographic Map) ---
  let map = null;
  let activeBaseLayer = null;
  let markerLayer = null;
  let overlayLayer = null;
  let rescuerMarker = null;
  let locatorMarker = null;

  let indiaMap = null;
  let indiaMarkersLayer = null;

  function setMapBaseLayer(layerKey) {
    if (!map || !window.L) return;
    const cfg = TILE_LAYERS[layerKey] || TILE_LAYERS.street;
    if (activeBaseLayer) map.removeLayer(activeBaseLayer);
    activeBaseLayer = L.tileLayer(cfg.url, {
      maxZoom: cfg.maxZoom,
      attribution: cfg.attribution
    }).addTo(map);
  }

  function initMaps() {
    const mapContainer = document.getElementById("map");
    const indiaContainer = document.getElementById("indiaMap");

    if (!window.L) {
      mapContainer.replaceChildren(
        el("div", "map-offline-fallback", "Map tiles offline. NavIC Location IDs, rescuer coordinates, and exports remain active.")
      );
      indiaContainer.replaceChildren(
        el("div", "map-offline-fallback", "India geographic map unavailable offline.")
      );
      return;
    }

    map = L.map("map", { zoomControl: true }).setView(currentScenario.center, 16);
    setMapBaseLayer("street");

    overlayLayer = L.layerGroup().addTo(map);
    markerLayer = L.layerGroup().addTo(map);

    map.on("click", (e) => {
      const { lat, lng } = e.latlng;
      if (moveRescuerMode) {
        moveRescuerMode = false;
        const btn = document.getElementById("moveRescuerModeBtn");
        btn.classList.remove("active-mode");
        btn.setAttribute("aria-pressed", "false");
        rescuerPos = { ...rescuerPos, lat, lon: lng };
        renderMapOverlays();
        renderRescuerMarker(true);
        renderPriorityPlan();
        updateMapFooterReadout();
        pushNotification(`Rescuer ${rescuerPos.callsign} moved to ${encodeNavicId(lat, lng)}.`);
        showToast(`Rescuer moved to ${encodeNavicId(lat, lng)}`);
      } else {
        pinNavicLocation(lat, lng, true);
      }
    });

    renderMapOverlays();
    renderMapMarkers();
    renderRescuerMarker(false);
    updateMapFooterReadout();

    // India Geographic & NavIC Coverage Map
    indiaMap = L.map("indiaMap", { zoomControl: true, scrollWheelZoom: false }).setView([21.0, 82.0], 4);
    L.tileLayer(TILE_LAYERS.street.url, {
      maxZoom: 12,
      attribution: "© OpenStreetMap"
    }).addTo(indiaMap);

    // NavIC Primary Coverage Footprint (~1,500 km around India)
    L.circle([21.5, 81.5], {
      radius: 2150000,
      color: "#147a5d",
      weight: 2,
      dashArray: "6 6",
      fillColor: "#147a5d",
      fillOpacity: 0.06
    })
      .addTo(indiaMap)
      .bindPopup("ISRO NavIC Primary Coverage Zone (India + 1,500 km)");

    indiaMarkersLayer = L.layerGroup().addTo(indiaMap);
    renderIndiaMapMarkers();
  }

  function renderIndiaMapMarkers() {
    if (!indiaMap || !indiaMarkersLayer) return;
    indiaMarkersLayer.clearLayers();

    Object.values(SCENARIOS).forEach((sc) => {
      const isCurrent = sc.key === currentScenarioKey;
      const dot = el("div", "map-det-dot", isCurrent ? "★" : "•");
      dot.style.background = isCurrent ? "#0d9488" : "#e45252";
      dot.style.width = isCurrent ? "24px" : "18px";
      dot.style.height = isCurrent ? "24px" : "18px";
      const icon = L.divIcon({
        className: "",
        html: dot.outerHTML,
        iconSize: [24, 24],
        iconAnchor: [12, 12]
      });

      const marker = L.marker(sc.center, { icon }).addTo(indiaMarkersLayer);
      marker.bindPopup(
        buildPopupElement(sc.crumb, [
          { text: encodeNavicId(sc.center[0], sc.center[1]), mono: true },
          { text: `Rescuer: ${sc.rescuer.callsign}` }
        ])
      );
      marker.on("click", () => {
        if (sc.key !== currentScenarioKey) loadScenario(sc.key);
      });
    });
  }

  function renderMapOverlays() {
    if (!map || !overlayLayer) return;
    overlayLayer.clearLayers();

    const target = detections.find((d) => d.id === selectedDetectionId) || detections[0];
    const hz = currentScenario.hazardZone;

    if (target) {
      const midLat = (rescuerPos.lat + target.lat) / 2 + 0.00015;
      const midLon = (rescuerPos.lon + target.lon) / 2 - 0.0001;
      L.polyline(
        [
          [rescuerPos.lat, rescuerPos.lon],
          [midLat, midLon],
          [target.lat, target.lon]
        ],
        { color: "#0d9488", weight: 4, dashArray: "7 7" }
      )
        .addTo(overlayLayer)
        .bindPopup(
          buildPopupElement(currentScenario.corridorName, [
            { text: `From Rescuer: ${encodeNavicId(rescuerPos.lat, rescuerPos.lon)}`, mono: true },
            { text: `To ${target.id}: ${encodeNavicId(target.lat, target.lon)}`, mono: true }
          ])
        );
    }

    L.circle([hz.lat, hz.lon], {
      radius: hz.radius,
      color: "#8b5dc5",
      fillColor: "#8b5dc5",
      fillOpacity: 0.12
    })
      .addTo(overlayLayer)
      .bindPopup(hz.label);
  }

  function renderRescuerMarker(openPopup = false) {
    if (!map) return;
    if (rescuerMarker) map.removeLayer(rescuerMarker);

    const rescuerIcon = L.divIcon({
      className: "",
      html: '<div class="map-rescuer-dot" title="Rescuer Unit">R</div>',
      iconSize: [30, 30],
      iconAnchor: [15, 15]
    });

    const target = detections.find((d) => d.id === selectedDetectionId) || detections[0];
    const dist = target ? distanceKm(rescuerPos.lat, rescuerPos.lon, target.lat, target.lon).toFixed(2) : "0.00";
    const navicId = encodeNavicId(rescuerPos.lat, rescuerPos.lon);

    rescuerMarker = L.marker([rescuerPos.lat, rescuerPos.lon], { icon: rescuerIcon, zIndexOffset: 600 })
      .addTo(map)
      .bindPopup(
        buildPopupElement(`Rescuer · ${rescuerPos.callsign}`, [
          { text: navicId, mono: true },
          { text: formatCoord(rescuerPos.lat, rescuerPos.lon) },
          { text: `Distance to ${target ? target.id : "target"}: ${dist} km`, bold: true }
        ])
      );

    if (openPopup) rescuerMarker.openPopup();
  }

  function pinNavicLocation(lat, lon, fromClick = false) {
    if (!isValidCoordinate(lat, lon)) return;
    const navicId = encodeNavicId(lat, lon);
    updateNavicReadout(lat, lon);
    document.getElementById("mapCursorReadout").textContent =
      `Map pin: ${navicId} (${formatCoord(lat, lon)})`;

    const formLat = document.getElementById("formLat");
    const formLon = document.getElementById("formLon");
    if (formLat && formLon) {
      formLat.value = lat.toFixed(4);
      formLon.value = lon.toFixed(4);
      document.getElementById("formNavicPreview").textContent = navicId;
    }

    if (map) {
      if (locatorMarker) map.removeLayer(locatorMarker);
      const pinIcon = L.divIcon({
        className: "",
        html: '<div class="navic-pin-dot"></div>',
        iconSize: [16, 16],
        iconAnchor: [8, 8]
      });
      const dist = distanceKm(rescuerPos.lat, rescuerPos.lon, lat, lon).toFixed(2);
      locatorMarker = L.marker([lat, lon], { icon: pinIcon })
        .addTo(map)
        .bindPopup(
          buildPopupElement("NavIC Location Pin", [
            { text: navicId, mono: true },
            { text: formatCoord(lat, lon) },
            { text: `Dist from Rescuer: ${dist} km` }
          ])
        )
        .openPopup();
      if (!fromClick) {
        map.setView([lat, lon], 16);
      }
    }
  }

  function renderMapMarkers() {
    if (!map || !markerLayer) return;
    markerLayer.clearLayers();

    detections.forEach((d) => {
      const color = RISK_COLORS[d.risk] || "#3978ed";
      const glyph = RISK_PREFIX[d.risk] || "•";
      const navicId = encodeNavicId(d.lat, d.lon);

      const dot = el("div", "map-det-dot", glyph);
      dot.style.background = color;
      const icon = L.divIcon({
        className: "",
        html: dot.outerHTML,
        iconSize: [27, 27],
        iconAnchor: [13, 13]
      });

      const marker = L.marker([d.lat, d.lon], { icon }).addTo(markerLayer);
      marker.bindPopup(
        buildPopupElement(`${d.id} · ${d.cls}`, [
          { text: navicId, mono: true },
          { text: d.detail },
          { text: `Priority ${d.priority.toFixed(1)}`, bold: true }
        ])
      );
      marker.on("click", () => selectDetection(d.id, false));
    });
  }

  // --- KPIs, Detections Table & Priority Plan ---
  function renderKpis() {
    const peopleCount = detections
      .filter((d) => d.cls.toLowerCase().includes("person") || d.risk === "CRITICAL")
      .reduce((sum, d) => {
        const match = d.cls.match(/(\d+)/);
        return sum + (match ? parseInt(match[1], 10) : 1);
      }, 0);
    const assetCount = detections.filter((d) => d.risk === "SEVERE" || d.risk === "IMMOBILIZED").length;
    const roadCount = detections.filter((d) => d.risk === "BLOCKED").length;

    const topCrit = detections.find((d) => d.risk === "CRITICAL") || detections[0];
    const assetList = detections.filter((d) => d.risk === "SEVERE" || d.risk === "IMMOBILIZED");
    const roadDet = detections.find((d) => d.risk === "BLOCKED");

    document.getElementById("kpiPeople").textContent = String(peopleCount).padStart(2, "0");
    if (topCrit) {
      document.getElementById("kpiPeopleSub").replaceChildren(
        el("b", "red-text", "Critical"),
        document.createTextNode(` · ${topCrit.detail}`)
      );
    }

    document.getElementById("kpiAssets").textContent = String(assetCount).padStart(2, "0");
    document.getElementById("kpiAssetsSub").textContent = assetList.length
      ? assetList.map((a) => a.cls.split("·").pop().trim()).join(" · ")
      : "No structural assets flagged";

    document.getElementById("kpiRoads").textContent = String(roadCount).padStart(2, "0");
    document.getElementById("kpiRoadsSub").textContent = roadDet ? roadDet.cls : "All corridors passable";

    document.getElementById("navDetectionCount").textContent = String(detections.length);
  }

  function renderDetectionsTable() {
    const filter = document.getElementById("riskFilter").value;
    const list = filter === "ALL" ? detections : detections.filter((d) => d.risk === filter);
    const rows = document.getElementById("detectionRows");
    rows.replaceChildren();

    list.forEach((d) => {
      const navicId = encodeNavicId(d.lat, d.lon);
      const tr = document.createElement("tr");

      const tdNavic = document.createElement("td");
      tdNavic.appendChild(el("span", "navic-id-pill", navicId));

      const tdRisk = document.createElement("td");
      tdRisk.appendChild(el("span", `risk ${d.risk.toLowerCase()}`, d.risk));

      const tdAction = document.createElement("td");
      const btn = el("button", "small-btn locate-btn", "Locate");
      btn.type = "button";
      btn.setAttribute("aria-label", `Locate ${d.id} on map`);
      btn.addEventListener("click", () => selectDetection(d.id, true));
      tdAction.appendChild(btn);

      tr.append(
        el("td", "det-id", d.id),
        el("td", "object-cell", d.cls),
        tdNavic,
        el("td", "coord", formatCoord(d.lat, d.lon)),
        el("td", "confidence", `${Math.round(d.confidence * 100)}%`),
        tdRisk,
        el("td", "score", d.priority.toFixed(1)),
        tdAction
      );
      rows.appendChild(tr);
    });
  }

  function renderPriorityPlan() {
    const d = detections.find((item) => item.id === selectedDetectionId) || detections[0];
    if (!d) return;

    const navicId = encodeNavicId(d.lat, d.lon);
    const dist = distanceKm(rescuerPos.lat, rescuerPos.lon, d.lat, d.lon);
    const etaMin = Math.max(3, Math.round(dist * 5.2 + 2));
    const isApproved = approvedIds.has(d.id);

    document.getElementById("stagingHubTitle").textContent = `Rescuer · ${rescuerPos.callsign}`;
    document.getElementById("stagingHubNavic").textContent = `${encodeNavicId(rescuerPos.lat, rescuerPos.lon)} · live unit fix`;
    document.getElementById("corridorName").textContent = currentScenario.corridorName;

    document.getElementById("dispatchTitle").textContent = `${d.risk === "CRITICAL" ? "Rescue" : "Respond to"} ${d.cls}`;
    document.getElementById("dispatchSub").textContent = `${d.id} · ${navicId} · ${d.detail}`;

    const corridorEl = document.getElementById("dispatchCorridor");
    corridorEl.replaceChildren(
      document.createTextNode(`${dist.toFixed(2)} km · estimated ${etaMin} min `),
      el("span", "safe", "PASSABLE")
    );

    document.getElementById("dispatchTargetTitle").textContent = `${d.id} · Target location`;
    document.getElementById("dispatchTargetCoord").textContent = `${navicId} (${formatCoord(d.lat, d.lon)})`;
    document.getElementById("dispatchUnit").textContent = d.unit || rescuerPos.callsign;
    document.getElementById("dispatchScore").textContent = `${d.priority.toFixed(1)} / 100`;

    const badge = document.getElementById("dispatchBadge");
    const callout = document.getElementById("dispatchCallout");
    const approveBtn = document.getElementById("approveBtn");
    if (isApproved) {
      badge.textContent = "APPROVED (DEMO)";
      badge.classList.add("approved");
      callout.classList.add("approved");
      approveBtn.replaceChildren(document.createTextNode("✓ Dispatch logged locally "), el("span", "", "✓"));
    } else {
      badge.textContent = d.risk === "CRITICAL" ? "P1 HIGH" : d.risk;
      badge.classList.remove("approved");
      callout.classList.remove("approved");
      approveBtn.replaceChildren(document.createTextNode("Review & approve dispatch "), el("span", "", "→"));
    }
  }

  function selectDetection(id, panMap = true) {
    const d = detections.find((item) => item.id === id);
    if (!d) return;
    selectedDetectionId = d.id;
    renderPriorityPlan();
    renderMapOverlays();
    renderRescuerMarker(false);
    updateNavicReadout(d.lat, d.lon);
    if (panMap && map) {
      map.setView([d.lat, d.lon], 17);
      markerLayer.eachLayer((layer) => {
        const ll = layer.getLatLng();
        if (Math.abs(ll.lat - d.lat) < 1e-5 && Math.abs(ll.lng - d.lon) < 1e-5) {
          layer.openPopup();
        }
      });
    }
  }

  /** Switch the entire dashboard to a different disaster problem/scenario. */
  function loadScenario(key) {
    const scenario = SCENARIOS[key];
    if (!scenario) return;

    currentScenarioKey = key;
    currentScenario = scenario;
    rescuerPos = { ...scenario.rescuer };
    detections = scenario.detections.map((d) => ({ ...d }));
    selectedDetectionId = detections[0].id;
    approvedIds.clear();

    document.getElementById("problemSelect").value = key;
    document.querySelectorAll(".chip-btn").forEach((chip) => {
      chip.classList.toggle("active", chip.dataset.problem === key);
    });

    document.getElementById("missionSubtitle").textContent =
      `UAV computer vision + satellite change analysis · NavIC mission ${scenario.missionId}`;
    document.getElementById("broadcastText").textContent = scenario.broadcast;
    document.getElementById("riskFilter").value = "ALL";

    if (locatorMarker && map) {
      map.removeLayer(locatorMarker);
      locatorMarker = null;
    }

    renderKpis();
    renderDetectionsTable();
    renderPriorityPlan();
    renderUavPanel();
    renderMapOverlays();
    renderMapMarkers();
    renderRescuerMarker(false);
    renderIndiaMapMarkers();
    updateNavicReadout(detections[0].lat, detections[0].lon, scenario.region);
    updateMapFooterReadout();
    document.getElementById("activeScenarioCrumb").textContent = `${scenario.crumb} · NavIC`;

    if (map) {
      map.setView(scenario.center, 16);
    }

    pushNotification(`Loaded ${scenario.crumb} (${scenario.missionId}) · Rescuer ${rescuerPos.callsign} staged.`);
    showToast(`Switched problem: ${scenario.crumb}`);
  }

  function renderAgents() {
    const list = document.getElementById("agentList");
    list.replaceChildren();
    AGENTS.forEach((a) => {
      const card = el("div", "agent");
      const info = document.createElement("div");
      info.append(el("b", "", a.name), el("small", "", a.desc));
      card.append(el("span", "agent-icon", a.icon), info, el("span", "agent-state", a.state));
      list.appendChild(card);
    });
  }

  // --- Modal Helpers ---
  const modal = document.getElementById("modal");
  const incidentForm = document.getElementById("incidentForm");

  function openConfirmModal(title, body, confirmLabel, onConfirm) {
    lastTriggerElement = document.activeElement;
    incidentForm.hidden = true;
    document.getElementById("modalSymbol").textContent = "✓";
    document.getElementById("modalTitle").textContent = title;
    document.getElementById("modalText").textContent = body;
    const confirmBtn = document.getElementById("confirmModal");
    confirmBtn.textContent = confirmLabel || "Confirm demo action";
    confirmBtn.onclick = () => {
      closeModal();
      if (onConfirm) onConfirm();
    };
    modal.classList.add("open");
    confirmBtn.focus();
  }

  function openNewIncidentModal() {
    lastTriggerElement = document.activeElement;
    incidentForm.hidden = false;
    document.getElementById("modalSymbol").textContent = "✦";
    document.getElementById("modalTitle").textContent = "Add NavIC-tagged incident";
    document.getElementById("modalText").textContent =
      "Enter detection details or use the coordinates from your last map click. A NavIC Location Identifier is generated automatically.";
    const confirmBtn = document.getElementById("confirmModal");
    confirmBtn.textContent = "Add incident";

    const latInput = document.getElementById("formLat");
    const lonInput = document.getElementById("formLon");
    if (!locatorMarker) {
      latInput.value = (currentScenario.center[0] + 0.0006).toFixed(4);
      lonInput.value = (currentScenario.center[1] - 0.0006).toFixed(4);
    }

    const updatePreview = () => {
      const lat = parseFloat(latInput.value);
      const lon = parseFloat(lonInput.value);
      document.getElementById("formNavicPreview").textContent = isValidCoordinate(lat, lon)
        ? encodeNavicId(lat, lon)
        : "Coordinates out of range";
    };
    updatePreview();
    latInput.oninput = updatePreview;
    lonInput.oninput = updatePreview;

    confirmBtn.onclick = () => {
      const lat = parseFloat(latInput.value);
      const lon = parseFloat(lonInput.value);
      if (!isValidCoordinate(lat, lon)) {
        showToast("Please enter valid latitude (-90..90) and longitude (-180..180).");
        return;
      }
      const risk = document.getElementById("formRisk").value;
      const priorityMap = { CRITICAL: 94.2, SEVERE: 71.5, BLOCKED: 64.0, IMMOBILIZED: 48.5 };
      const prefixNum = currentScenarioKey === "chennai" ? 101 : 501;
      const nextId = `DET-${prefixNum + detections.length}`;

      const normalized = normalizeDetection(
        {
          id: nextId,
          cls: document.getElementById("formClass").value || "Person · stranded",
          lat,
          lon,
          confidence: 0.92,
          risk,
          priority: priorityMap[risk] || 75.0,
          error: BAND_PROFILES[currentBand].accuracyM,
          detail: document.getElementById("formDetail").value || "Reported via command centre",
          unit: rescuerPos.callsign
        },
        nextId
      );

      if (!normalized) {
        showToast("Invalid incident parameters.");
        return;
      }

      detections.unshift(normalized);
      renderKpis();
      renderDetectionsTable();
      renderMapMarkers();
      selectDetection(nextId, true);
      const navicId = encodeNavicId(lat, lon);
      pushNotification(`New incident ${nextId} pinned at ${navicId}.`);
      showToast(`${nextId} added with NavIC ID ${navicId}`);
      closeModal();
    };
    modal.classList.add("open");
    document.getElementById("formClass").focus();
  }

  function closeModal() {
    modal.classList.remove("open");
    if (lastTriggerElement && typeof lastTriggerElement.focus === "function") {
      lastTriggerElement.focus();
      lastTriggerElement = null;
    }
  }

  // --- Data Ingestion Parser ---
  function handleUploadedFiles(fileList) {
    const files = [...fileList];
    if (!files.length) return;

    const status = document.getElementById("uploadStatus");
    const preview = document.getElementById("uploadPreview");
    preview.replaceChildren();

    const acceptedSummaries = [];
    files.forEach((file) => {
      if (file.size > MAX_UPLOAD_BYTES) {
        showToast(`${file.name} exceeds the 100 MB limit.`);
        return;
      }
      acceptedSummaries.push(`${sanitizeText(file.name, 48)} (${(file.size / 1024).toFixed(1)} KB)`);

      if (file.type.startsWith("image/")) {
        const img = document.createElement("img");
        const objUrl = URL.createObjectURL(file);
        img.src = objUrl;
        img.alt = sanitizeText(file.name, 48);
        img.onload = () => URL.revokeObjectURL(objUrl);
        preview.appendChild(img);
      } else if (/\.(geojson|json|csv)$/i.test(file.name)) {
        const reader = new FileReader();
        reader.onload = () => {
          const text = String(reader.result || "");
          let importedCount = 0;
          try {
            if (file.name.toLowerCase().endsWith(".csv")) {
              const lines = text.trim().split(/\r?\n/).slice(1);
              lines.forEach((line) => {
                const cols = line.split(",");
                const rec = normalizeDetection(
                  {
                    id: cols[0],
                    cls: (cols[1] || "").replaceAll('"', ""),
                    lat: cols[2],
                    lon: cols[3],
                    confidence: cols[4],
                    risk: cols[5],
                    priority: cols[6],
                    error: cols[7],
                    detail: `Imported from ${file.name}`
                  },
                  `DET-${101 + detections.length}`
                );
                if (rec) {
                  detections.push(rec);
                  importedCount += 1;
                }
              });
            } else {
              const parsed = JSON.parse(text);
              const items = parsed?.features
                ? parsed.features.map((f) => ({
                    lat: f?.geometry?.coordinates?.[1],
                    lon: f?.geometry?.coordinates?.[0],
                    ...(f?.properties || {})
                  }))
                : Array.isArray(parsed)
                ? parsed
                : [];
              items.forEach((item) => {
                const rec = normalizeDetection(
                  {
                    id: item.detection_id || item.id,
                    cls: item.object_class || item.cls,
                    lat: item.lat,
                    lon: item.lon,
                    confidence: item.confidence,
                    risk: item.risk_status || item.risk,
                    priority: item.priority_score || item.priority,
                    error: item.positional_error_m || item.error,
                    detail: item.detail || `Imported from ${file.name}`
                  },
                  `DET-${101 + detections.length}`
                );
                if (rec) {
                  detections.push(rec);
                  importedCount += 1;
                }
              });
            }

            if (importedCount > 0) {
              renderKpis();
              renderDetectionsTable();
              renderMapMarkers();
              pushNotification(`Imported ${importedCount} record(s) from ${file.name} with NavIC Location IDs.`);
              showToast(`Imported ${importedCount} NavIC-tagged record(s)`);
            }
          } catch {
            showToast(`Could not parse ${sanitizeText(file.name, 32)}`);
          }
        };
        reader.readAsText(file);
      }
    });

    status.textContent = acceptedSummaries.length
      ? `${acceptedSummaries.join(" · ")} — processed locally with NavIC ID assignment.`
      : "No valid files selected (max 100 MB).";
  }

  // --- Exports ---
  function download(name, content, type) {
    const a = document.createElement("a");
    const url = URL.createObjectURL(new Blob([content], { type }));
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  }

  function buildFeatureCollection() {
    const profile = BAND_PROFILES[currentBand];
    return {
      type: "FeatureCollection",
      metadata: {
        mission_id: currentScenario.missionId,
        incident: currentScenario.crumb,
        location_identifier_system: "ISRO NavIC (IRNSS)",
        navic_band_mode: currentBand,
        hdop: profile.hdop,
        mean_positional_error_m: profile.accuracyM,
        rescuer_unit: rescuerPos.callsign,
        rescuer_navic_id: encodeNavicId(rescuerPos.lat, rescuerPos.lon),
        simulation: true
      },
      features: detections.map((d) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [d.lon, d.lat] },
        properties: {
          detection_id: d.id,
          navic_location_id: encodeNavicId(d.lat, d.lon),
          navic_grid_cell: computeGridCell(d.lat, d.lon),
          object_class: d.cls,
          confidence: d.confidence,
          priority_score: d.priority,
          risk_status: d.risk,
          positional_error_m: d.error,
          detail: d.detail,
          timestamp_utc: new Date().toISOString()
        }
      }))
    };
  }

  // --- Theme Toggle ---
  function applyTheme(theme) {
    const isDark = theme === "dark";
    document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
    const btn = document.getElementById("themeToggleBtn");
    if (btn) {
      btn.textContent = isDark ? "☀ Light" : "🌙 Dark";
      btn.setAttribute("aria-pressed", String(isDark));
    }
    try {
      localStorage.setItem("disaster_zones_theme", isDark ? "dark" : "light");
    } catch {}
  }

  // --- Event Wiring ---
  function wireEvents() {
    document.getElementById("themeToggleBtn").addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
      applyTheme(current === "dark" ? "light" : "dark");
    });
    document.getElementById("problemSelect").addEventListener("change", (e) => {
      loadScenario(e.target.value);
    });

    document.querySelectorAll(".chip-btn").forEach((chip) => {
      chip.addEventListener("click", () => {
        if (chip.dataset.problem) loadScenario(chip.dataset.problem);
      });
    });

    document.getElementById("mapLayerSelect").addEventListener("change", (e) => {
      setMapBaseLayer(e.target.value);
      showToast(`Map layer switched to ${e.target.selectedOptions[0].text}`);
    });

    document.getElementById("locateRescuerBtn").addEventListener("click", () => {
      if (map) {
        map.setView([rescuerPos.lat, rescuerPos.lon], 17);
        renderRescuerMarker(true);
      }
      updateNavicReadout(rescuerPos.lat, rescuerPos.lon);
      showToast(`Centered on ${rescuerPos.callsign}`);
    });

    document.getElementById("moveRescuerModeBtn").addEventListener("click", () => {
      moveRescuerMode = !moveRescuerMode;
      const btn = document.getElementById("moveRescuerModeBtn");
      btn.classList.toggle("active-mode", moveRescuerMode);
      btn.setAttribute("aria-pressed", String(moveRescuerMode));
      showToast(moveRescuerMode ? "Click anywhere on the map to reposition the Rescuer unit" : "Rescuer move mode cancelled");
    });

    document.getElementById("toggleHudBtn").addEventListener("click", () => {
      const hud = document.getElementById("uavHud");
      const hidden = hud.classList.toggle("hidden");
      const btn = document.getElementById("toggleHudBtn");
      btn.textContent = hidden ? "◈ NavIC HUD: OFF" : "◈ NavIC HUD: ON";
      btn.setAttribute("aria-pressed", String(!hidden));
    });

    document.getElementById("bandSelect").addEventListener("change", (e) => {
      if (!BAND_PROFILES[e.target.value]) return;
      currentBand = e.target.value;
      applyBandProfile();
      renderUavPanel();
      showToast(`NavIC receiver switched to ${BAND_PROFILES[currentBand].label}`);
    });

    const resolveHandler = () => {
      const val = document.getElementById("navicQueryInput").value;
      const parsed = decodeNavicInput(val);
      if (!parsed) {
        showToast("Enter a valid NavIC ID (e.g. NAVIC-IN-TN-130827N-0802707E) or lat, lon.");
        return;
      }
      pinNavicLocation(parsed.lat, parsed.lon, false);
      showToast(`Resolved ${encodeNavicId(parsed.lat, parsed.lon)}`);
    };

    document.getElementById("resolveNavicBtn").addEventListener("click", resolveHandler);
    document.getElementById("navicQueryInput").addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        resolveHandler();
      }
    });

    document.getElementById("acquireNavicBtn").addEventListener("click", () => {
      const active = detections.find((d) => d.id === selectedDetectionId) || detections[0];
      pinNavicLocation(active.lat, active.lon, false);
      pushNotification(`NavIC L5+S receiver re-synced at ${encodeNavicId(active.lat, active.lon)} (42 ns timing).`);
      showToast("NavIC L5+S constellation fix refreshed (7 SVs locked)");
    });

    document.getElementById("refreshBtn").addEventListener("click", () => {
      updateClock();
      const btn = document.getElementById("refreshBtn");
      btn.textContent = "✓ NavIC synced";
      showToast("NavIC telemetry & rescuer coordinates refreshed");
      setTimeout(() => {
        btn.textContent = "↻ Refresh NavIC fix";
      }, 1400);
    });

    document.getElementById("fitMap").addEventListener("click", () => {
      if (map && detections.length) {
        const pts = [...detections.map((d) => [d.lat, d.lon]), [rescuerPos.lat, rescuerPos.lon]];
        map.fitBounds(pts, { padding: [35, 35] });
      }
    });

    document.getElementById("riskFilter").addEventListener("change", renderDetectionsTable);

    document.getElementById("approveBtn").addEventListener("click", () => {
      const d = detections.find((item) => item.id === selectedDetectionId) || detections[0];
      const navicId = encodeNavicId(d.lat, d.lon);
      openConfirmModal(
        "Review simulated NavIC dispatch",
        `Proposed: ${rescuerPos.callsign} (${encodeNavicId(rescuerPos.lat, rescuerPos.lon)}) to ${d.id} at ${navicId}. Logs approval locally without contacting live emergency services.`,
        "Approve demo dispatch",
        () => {
          approvedIds.add(d.id);
          renderPriorityPlan();
          pushNotification(`Dispatch approved locally for ${d.id} (${navicId}).`);
          showToast(`Demo dispatch approved for ${d.id}`);
        }
      );
    });

    document.getElementById("newIncidentBtn").addEventListener("click", openNewIncidentModal);
    document.getElementById("closeModal").addEventListener("click", closeModal);
    document.getElementById("cancelModal").addEventListener("click", closeModal);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal();
    });

    document.getElementById("dismissBanner").addEventListener("click", () => {
      document.getElementById("demoBanner").remove();
    });

    const notifBtn = document.getElementById("notifBtn");
    const notifPopover = document.getElementById("notifPopover");
    notifBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = notifPopover.classList.toggle("open");
      notifBtn.setAttribute("aria-expanded", String(open));
    });
    document.getElementById("clearNotifBtn").addEventListener("click", () => {
      document.getElementById("notifBadge").classList.add("hidden");
      notifPopover.classList.remove("open");
      notifBtn.setAttribute("aria-expanded", "false");
    });
    document.addEventListener("click", (e) => {
      if (!e.target.closest(".notif-wrap")) {
        notifPopover.classList.remove("open");
        notifBtn.setAttribute("aria-expanded", "false");
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (modal.classList.contains("open")) closeModal();
        notifPopover.classList.remove("open");
        notifBtn.setAttribute("aria-expanded", "false");
      }
    });

    document.querySelectorAll(".nav-item").forEach((link) => {
      link.addEventListener("click", () => {
        document.querySelectorAll(".nav-item").forEach((l) => l.classList.remove("active"));
        link.classList.add("active");
      });
    });

    const fileInput = document.getElementById("fileInput");
    const uploadZone = document.getElementById("uploadZone");
    fileInput.addEventListener("change", (e) => handleUploadedFiles(e.target.files));
    uploadZone.addEventListener("dragover", (e) => {
      e.preventDefault();
      uploadZone.classList.add("dragover");
    });
    uploadZone.addEventListener("dragleave", () => uploadZone.classList.remove("dragover"));
    uploadZone.addEventListener("drop", (e) => {
      e.preventDefault();
      uploadZone.classList.remove("dragover");
      handleUploadedFiles(e.dataTransfer.files);
    });

    document.getElementById("geojsonBtn").addEventListener("click", () => {
      download(
        `resq-ai-${currentScenario.key}-navic.geojson`,
        JSON.stringify(buildFeatureCollection(), null, 2),
        "application/geo+json"
      );
      showToast("Exported NavIC GeoJSON detections");
    });

    document.getElementById("jsonBtn").addEventListener("click", () => {
      const payload = detections.map((d) => ({
        ...d,
        incident: currentScenario.crumb,
        navic_location_id: encodeNavicId(d.lat, d.lon),
        navic_band_mode: currentBand,
        rescuer_navic_id: encodeNavicId(rescuerPos.lat, rescuerPos.lon)
      }));
      download(`resq-ai-${currentScenario.key}-navic.json`, JSON.stringify(payload, null, 2), "application/json");
      showToast("Exported NavIC Detection JSON");
    });

    document.getElementById("downloadCsv").addEventListener("click", () => {
      const head = "id,navic_location_id,class,latitude,longitude,confidence,risk,priority,error_m";
      const body = detections.map((d) =>
        [
          sanitizeCsvCell(d.id),
          sanitizeCsvCell(encodeNavicId(d.lat, d.lon)),
          sanitizeCsvCell(d.cls),
          d.lat,
          d.lon,
          d.confidence,
          sanitizeCsvCell(d.risk),
          d.priority,
          d.error
        ].join(",")
      );
      download(`resq-ai-${currentScenario.key}-navic.csv`, [head, ...body].join("\n"), "text/csv");
      showToast("Exported NavIC Detection CSV");
    });

    document.getElementById("reportBtn").addEventListener("click", () => {
      const profile = BAND_PROFILES[currentBand];
      const summary = [
        "DISASTER ZONES — NAVIC INCIDENT SUMMARY",
        `Incident: ${currentScenario.crumb} (${currentScenario.region})`,
        `Mission: ${currentScenario.missionId} | Positioning: ISRO NavIC (${currentBand})`,
        `Rescuer Unit: ${rescuerPos.callsign} @ ${encodeNavicId(rescuerPos.lat, rescuerPos.lon)}`,
        `Mean positional error: ${profile.accuracyM.toFixed(2)} m (HDOP ${profile.hdop})`,
        "",
        "NAVIC DETECTIONS",
        ...detections.map(
          (d) =>
            `${d.id} | ${encodeNavicId(d.lat, d.lon)} | ${d.cls} | ${formatCoord(d.lat, d.lon)} | ${d.risk} | priority ${d.priority}`
        ),
        "",
        "RECOMMENDATION",
        `Prioritize ${detections[0].id} (${encodeNavicId(detections[0].lat, detections[0].lon)}) via ${currentScenario.corridorName}.`,
        "",
        "DISCLAIMER: Simulated NavIC telemetry for prototype demonstration only."
      ].join("\n");
      download(`resq-ai-${currentScenario.key}-summary.txt`, summary, "text/plain");
      showToast("Exported NavIC Incident Summary");
    });
  }

  // --- Boot ---
  try {
    const savedTheme = localStorage.getItem("disaster_zones_theme");
    if (savedTheme === "dark") applyTheme("dark");
  } catch {}
  updateClock();
  setInterval(updateClock, 1000);
  renderKpis();
  renderDetectionsTable();
  renderPriorityPlan();
  renderUavPanel();
  renderAgents();
  renderNotifications();
  applyBandProfile();
  updateNavicReadout(detections[0].lat, detections[0].lon, currentScenario.region);
  document.getElementById("activeScenarioCrumb").textContent = `${currentScenario.crumb} · NavIC`;
  initMaps();
  wireEvents();

  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
})();
