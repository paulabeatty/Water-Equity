(() => {
  "use strict";

  const mapElement = document.getElementById("map");
  const systemList = document.getElementById("system-list");
  const detailPanel = document.getElementById("detail-panel");
  const searchInput = document.getElementById("system-search");
  const countBadge = document.getElementById("system-count");
  const filters = [...document.querySelectorAll(".filter")];

  let systems = [];
  let activeFilter = "all";
  let selectedId = null;
  let layers = [];
  let map;

  const formatNumber = new Intl.NumberFormat("en-US");

  function riskClass(level) {
    return level.toLowerCase();
  }

  function vulnerabilityColor(score) {
    if (score >= 65) return "#d58b32";
    if (score >= 50) return "#82b6a7";
    return "#78b9a9";
  }

  function metricValues() {
    const activeViolations = systems.reduce((sum, item) => sum + item.activeViolations, 0);
    const highVulnerability = systems.filter((item) => item.vulnerability >= 65).length;
    const population = systems.reduce((sum, item) => sum + item.population, 0);

    document.getElementById("metric-systems").textContent = systems.length;
    document.getElementById("metric-violations").textContent = activeViolations;
    document.getElementById("metric-vulnerability").textContent = highVulnerability;
    document.getElementById("metric-population").textContent = formatNumber.format(population);
  }

  function filteredSystems() {
    const query = searchInput.value.trim().toLowerCase();

    return systems.filter((item) => {
      const matchesQuery =
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.pwsid.toLowerCase().includes(query);
      const matchesFilter =
        activeFilter === "all" ||
        (activeFilter === "violations" && item.activeViolations > 0) ||
        (activeFilter === "vulnerable" && item.vulnerability >= 65);

      return matchesQuery && matchesFilter;
    });
  }

  function renderSystemList() {
    const visible = filteredSystems();
    countBadge.textContent = visible.length;

    if (!visible.length) {
      systemList.innerHTML = '<p class="detail-empty p">No systems match this view.</p>';
      return;
    }

    systemList.innerHTML = visible
      .map(
        (item) => `
          <button class="system-card ${item.id === selectedId ? "is-selected" : ""}" data-id="${item.id}" type="button">
            <span class="system-card__icon" aria-hidden="true">≈</span>
            <span>
              <strong>${item.name}</strong>
              <span>${formatNumber.format(item.population)} people · ${item.activeViolations} active</span>
            </span>
            <span class="risk-pill risk-pill--${riskClass(item.riskLevel)}">${item.riskLevel}</span>
          </button>
        `
      )
      .join("");

    systemList.querySelectorAll(".system-card").forEach((button) => {
      button.addEventListener("click", () => selectSystem(button.dataset.id, true));
    });
  }

  function renderDetail(item) {
    const scoreColor = vulnerabilityColor(item.vulnerability);
    const indicatorRows = [
      ["Heat exposure", item.indicators.heat],
      ["Drought risk", item.indicators.drought],
      ["Infrastructure", item.indicators.infrastructure],
      ["Equity indicators", item.indicators.equity],
    ]
      .map(
        ([label, value]) => `
          <div class="indicator">
            <span>${label}</span>
            <span class="indicator-track"><i style="--width:${value}%;--bar-color:${scoreColor}"></i></span>
            <strong>${value}</strong>
          </div>
        `
      )
      .join("");

    detailPanel.innerHTML = `
      <div class="detail-header">
        <div class="detail-kicker">
          <span>Public water system</span>
          <span class="risk-pill risk-pill--${riskClass(item.riskLevel)}">${item.riskLevel}</span>
        </div>
        <h2>${item.name}</h2>
        <p>${item.county} · PWSID ${item.pwsid}</p>
      </div>

      <section class="detail-section">
        <div class="detail-section-title">
          <h3>System snapshot</h3>
        </div>
        <div class="stat-grid">
          <div class="stat"><strong>${formatNumber.format(item.population)}</strong><span>People served</span></div>
          <div class="stat"><strong>${item.activeViolations}</strong><span>Active violations</span></div>
          <div class="stat"><strong>${item.resolved12m}</strong><span>Resolved, 12 mo.</span></div>
          <div class="stat"><strong>${item.vulnerability}</strong><span>Vulnerability score</span></div>
        </div>
      </section>

      <section class="detail-section">
        <div class="detail-section-title">
          <h3>EPA violation summary</h3>
          <a href="https://echo.epa.gov/" target="_blank" rel="noreferrer">EPA ECHO ↗</a>
        </div>
        <div class="violation-summary">
          <span class="violation-summary__icon">${item.activeViolations ? "!" : "✓"}</span>
          <span>
            <strong>${item.status}</strong>
            <span>${item.contaminant}. Demonstration summary — verify current SDWIS records.</span>
          </span>
        </div>
      </section>

      <section class="detail-section">
        <div class="detail-section-title">
          <h3>Heat & drought vulnerability</h3>
        </div>
        <div class="score-row">
          <span class="score-ring" style="--score:${item.vulnerability};--score-color:${scoreColor}">${item.vulnerability}</span>
          <span>
            <strong>${item.riskLevel} vulnerability</strong>
            <span>Composite of heat exposure, drought risk, infrastructure, and equity indicators.</span>
          </span>
        </div>
        <div class="indicator-list">${indicatorRows}</div>
        <p class="source-note">Pilot scoring is illustrative and should be replaced with validated local climate, water supply, infrastructure, and demographic datasets.</p>
      </section>
    `;
  }

  function clearMapLayers() {
    layers.forEach((layer) => map.removeLayer(layer));
    layers = [];
  }

  function renderMap() {
    clearMapLayers();
    const visible = filteredSystems();

    visible.forEach((item) => {
      const fill = vulnerabilityColor(item.vulnerability);
      const polygon = L.polygon(item.geometry, {
        color: item.activeViolations ? "#d95d4c" : "#ffffff",
        weight: item.activeViolations ? 3 : 2,
        opacity: 0.9,
        fillColor: fill,
        fillOpacity: item.id === selectedId ? 0.68 : 0.48,
      });

      polygon.bindTooltip(
        `<p class="popup-title">${item.name}</p><p class="popup-meta">${item.activeViolations} active violation${item.activeViolations === 1 ? "" : "s"} · ${item.vulnerability} vulnerability score</p>`,
        { direction: "top", opacity: 0.95 }
      );
      polygon.on("click", () => selectSystem(item.id, false));
      polygon.addTo(map);
      layers.push(polygon);

      if (item.activeViolations > 0) {
        const marker = L.circleMarker(item.center, {
          radius: 8,
          color: "#ffffff",
          weight: 2,
          fillColor: "#dc584a",
          fillOpacity: 1,
        });
        marker.bindPopup(
          `<p class="popup-title">${item.name}</p><p class="popup-meta">${item.activeViolations} active violation${item.activeViolations === 1 ? "" : "s"}<br>${item.contaminant}</p>`
        );
        marker.on("click", () => selectSystem(item.id, false));
        marker.addTo(map);
        layers.push(marker);
      }
    });
  }

  function selectSystem(id, flyTo) {
    selectedId = id;
    const item = systems.find((system) => system.id === id);
    if (!item) return;

    renderSystemList();
    renderDetail(item);
    renderMap();

    if (flyTo) {
      map.flyTo(item.center, 10, { duration: 0.7 });
    }
  }

  function initializeMap() {
    map = L.map(mapElement, {
      zoomControl: false,
      attributionControl: true,
      scrollWheelZoom: true,
    }).setView([33.46, -112.03], 9);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);

    L.control.zoom({ position: "topleft" }).addTo(map);
  }

  function bindControls() {
    searchInput.addEventListener("input", () => {
      renderSystemList();
      renderMap();
    });

    filters.forEach((button) => {
      button.addEventListener("click", () => {
        activeFilter = button.dataset.filter;
        filters.forEach((item) => item.classList.toggle("is-active", item === button));
        renderSystemList();
        renderMap();
      });
    });

    document.getElementById("reset-view").addEventListener("click", () => {
      map.flyTo([33.46, -112.03], 9, { duration: 0.7 });
    });
  }

  async function initialize() {
    if (!window.L) {
      mapElement.innerHTML =
        '<div class="detail-empty"><h2>Map library unavailable</h2><p>Check your network connection and reload this page.</p></div>';
      return;
    }

    initializeMap();
    bindControls();

    try {
      const response = await fetch("data/maricopa-pilot.json");
      if (!response.ok) throw new Error(`Data request failed (${response.status})`);
      const data = await response.json();
      systems = data.systems;
      metricValues();
      renderSystemList();
      renderMap();
    } catch (error) {
      systemList.innerHTML =
        '<p class="detail-empty p">Pilot data could not be loaded. Run this app from a local web server.</p>';
      console.error(error);
    }
  }

  initialize();
})();
