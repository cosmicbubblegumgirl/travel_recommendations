let travelData = null;
let routeLookup = {};
let routeOrder = [];

const sectionIds = ["home", "about", "contact"];
const navMap = { home: "nav-home", about: "nav-about", contact: "nav-contact" };

const keywordGroups = {
  beach: ["beach", "beaches", "shore", "shores", "coast", "coasts"],
  temple: ["temple", "temples", "shrine", "shrines", "sanctuary", "sanctuaries", "pagoda", "pagodas"],
  country: ["country", "countries", "nation", "nations"]
};

const arcadeState = { treasureIndex: null, dragonTaps: 0, moonAnswer: "", stars: 0 };

function normalizeText(value) {
  return String(value)
    .toLowerCase()
    .trim()
    .replace(/[^\w\s,]/g, "")
    .replace(/\s+/g, " ");
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function includesKeyword(input, group) {
  return keywordGroups[group].includes(input);
}

async function loadTravelData() {
  try {
    const response = await fetch("travel_recommendation_api.json");
    if (!response.ok) throw new Error("Could not load travel data.");
    travelData = await response.json();

    buildRouteLookup();
    populateRouteOptions();
    renderRouteMap();
    renderRouteList();
  } catch (error) {
    console.error(error);
    showEmptyState("The enchanted atlas could not be loaded. Make sure your JSON file is saved correctly and you are using Live Server.");
  }
}

function showSection(sectionName) {
  sectionIds.forEach((section) => {
    document.getElementById(section).classList.remove("active");
    document.getElementById(navMap[section]).classList.remove("active");
  });

  document.getElementById(sectionName).classList.add("active");
  document.getElementById(navMap[sectionName]).classList.add("active");

  const searchWrap = document.getElementById("searchWrap");
  if (sectionName === "home") searchWrap.classList.remove("hidden");
  else searchWrap.classList.add("hidden");
}

function getLocalTime(timeZone) {
  try {
    return new Date().toLocaleTimeString("en-US", {
      timeZone,
      hour12: true,
      hour: "numeric",
      minute: "numeric",
      second: "numeric"
    });
  } catch {
    return "Time unavailable";
  }
}

function makeCardImage(item) {
  if (item.imageUrl && item.imageUrl.trim() !== "") return item.imageUrl;

  const sky = item.sky || "#2d1b69";
  const glow = item.glow || "#ffd66e";
  const land = item.land || "#ff9edb";
  const sparkle = item.sparkle || "#9ff7f3";
  const icon = item.icon || "✨";
  const title = escapeHtml(item.name || "Mystic Place");

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 560">
      <defs>
        <linearGradient id="g1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${sky}" />
          <stop offset="100%" stop-color="#120f2a" />
        </linearGradient>
      </defs>
      <rect width="900" height="560" fill="url(#g1)"/>
      <circle cx="705" cy="130" r="72" fill="${glow}" opacity="0.95"/>
      <circle cx="178" cy="112" r="8" fill="${sparkle}" opacity="0.9"/>
      <circle cx="250" cy="84" r="5" fill="${sparkle}" opacity="0.7"/>
      <circle cx="335" cy="138" r="6" fill="${sparkle}" opacity="0.8"/>
      <path d="M0 392 C120 330 214 435 334 386 C440 344 502 430 642 360 C735 314 815 340 900 300 L900 560 L0 560 Z" fill="${land}" opacity="0.88"/>
      <path d="M0 440 C160 392 258 470 392 420 C512 376 618 452 760 408 C824 390 860 386 900 372 L900 560 L0 560 Z" fill="#141735" opacity="0.9"/>
      <text x="50%" y="46%" text-anchor="middle" font-size="88">${icon}</text>
      <text x="50%" y="84%" text-anchor="middle" fill="#ffffff" font-size="42" font-family="Arial" font-weight="700">${title}</text>
    </svg>
  `;

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function tagClass(index) {
  if (index === 0) return "tag gold";
  if (index === 1) return "tag mint";
  return "tag pink";
}

function clearDisplay() {
  document.getElementById("resultsHeading").textContent = "";
  document.getElementById("resultsContainer").innerHTML = "";
  const empty = document.getElementById("emptyState");
  empty.style.display = "none";
  empty.textContent = "";
}

function showEmptyState(message) {
  document.getElementById("resultsHeading").textContent = "";
  document.getElementById("resultsContainer").innerHTML = "";
  const empty = document.getElementById("emptyState");
  empty.textContent = message;
  empty.style.display = "block";
}

function mapBeachCard(beach) {
  return {
    ...beach,
    category: "Beach",
    routeable: true
  };
}

function mapTempleCard(temple) {
  return {
    ...temple,
    category: "Temple",
    routeable: true
  };
}

function mapCountrySummary(country) {
  return {
    name: country.name,
    imageUrl: country.imageUrl || "",
    description: country.summary,
    tags: ["Country Match", "Top Highlights"],
    timeZone: country.timeZone,
    realLocation: country.summaryLocation || country.name,
    country: country.name,
    x: country.x,
    y: country.y,
    sky: country.sky,
    glow: country.glow,
    land: country.land,
    sparkle: country.sparkle,
    icon: country.icon || "🌍",
    routeable: false,
    category: "Country"
  };
}

function mapCityCard(city, country) {
  return {
    ...city,
    country: country.name,
    timeZone: city.timeZone || country.timeZone,
    routeable: true,
    category: "City"
  };
}

function getAllCityCards() {
  const cards = [];
  (travelData?.countries || []).forEach((country) => {
    (country.cities || []).forEach((city) => cards.push(mapCityCard(city, country)));
  });
  return cards;
}

function getAllSearchableCards() {
  const beaches = (travelData?.beaches || []).map(mapBeachCard);
  const temples = (travelData?.temples || []).map(mapTempleCard);
  const cities = getAllCityCards();
  return [...beaches, ...temples, ...cities];
}

function renderResults(title, items) {
  const heading = document.getElementById("resultsHeading");
  const container = document.getElementById("resultsContainer");
  const empty = document.getElementById("emptyState");

  heading.textContent = title;
  container.innerHTML = "";
  empty.style.display = "none";
  empty.textContent = "";

  items.forEach((item) => {
    const imageSrc = makeCardImage(item);
    const tagsHtml = (item.tags || [])
      .map((tag, index) => `<span class="${tagClass(index)}">${escapeHtml(tag)}</span>`)
      .join("");

    const actionButton = item.routeable !== false
      ? `<button class="small-btn route" type='button' onclick='addStopToRoute(${JSON.stringify(item.name)})'>Add to Route</button>`
      : `<button class="small-btn info" type='button' onclick='showCountryHighlights(${JSON.stringify(item.name)})'>Show Featured Stops</button>`;

    const card = document.createElement("div");
    card.className = "result-card";
    card.innerHTML = `
      <img src="${imageSrc}" alt="${escapeHtml(item.name)}" />
      <div class="result-body">
        <h3>${escapeHtml(item.name)}</h3>
        <div class="tag-row">${tagsHtml}</div>
        <p>${escapeHtml(item.description)}</p>
        <div class="meta-note">${escapeHtml(item.realLocation || item.country || "")}</div>
        ${item.timeZone ? `<div class="time-pill">Local time: ${escapeHtml(getLocalTime(item.timeZone))}</div>` : ""}
        <div class="card-actions">${actionButton}</div>
      </div>
    `;
    container.appendChild(card);
  });
}

function showCountryHighlights(countryName) {
  const match = (travelData?.countries || []).find(
    (country) => normalizeText(country.name) === normalizeText(countryName)
  );
  if (!match) return;
  renderResults(`${match.name} highlights ✨`, (match.cities || []).map((city) => mapCityCard(city, match)));
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function handleSearch() {
  showSection("home");
  clearDisplay();

  if (!travelData) {
    showEmptyState("The atlas is still waking up. Try again in a moment.");
    return;
  }

  const keyword = normalizeText(document.getElementById("searchInput").value);

  if (!keyword) {
    showEmptyState("Try searching for beach, temple, country, Japan, Kyoto, Toronto, or Whitehaven Beach.");
    return;
  }

  if (includesKeyword(keyword, "beach")) {
    renderResults("Enchanted beach recommendations ✨", (travelData.beaches || []).map(mapBeachCard));
    return;
  }

  if (includesKeyword(keyword, "temple")) {
    renderResults("Sacred temple recommendations ✨", (travelData.temples || []).map(mapTempleCard));
    return;
  }

  if (includesKeyword(keyword, "country")) {
    renderResults("Magical country recommendations ✨", (travelData.countries || []).map(mapCountrySummary));
    return;
  }

  const exactCountry = (travelData.countries || []).find(
    (country) => normalizeText(country.name) === keyword
  );
  if (exactCountry) {
    renderResults(`${exactCountry.name} highlights ✨`, (exactCountry.cities || []).map((city) => mapCityCard(city, exactCountry)));
    return;
  }

  const partialCountry = (travelData.countries || []).find((country) => {
    const countryName = normalizeText(country.name);
    return countryName.includes(keyword) || keyword.includes(countryName);
  });
  if (partialCountry) {
    renderResults(`${partialCountry.name} highlights ✨`, (partialCountry.cities || []).map((city) => mapCityCard(city, partialCountry)));
    return;
  }

  const matches = getAllSearchableCards().filter((card) => {
    const searchable = [
      card.name,
      card.realLocation,
      card.country,
      card.category,
      ...(card.tags || [])
    ].join(" ").toLowerCase();

    return searchable.includes(keyword);
  });

  if (matches.length > 0) {
    renderResults("Matched magical destinations ✨", matches);
    return;
  }

  showEmptyState("No portal opened for that search. Try beach, temple, country, Japan, Italy, Whitehaven Beach, Kyoto, Toronto, or Fushimi Inari Taisha.");
}

function clearResults() {
  document.getElementById("searchInput").value = "";
  clearDisplay();
}

function submitContactForm(event) {
  event.preventDefault();
  alert("Your message has been sent. A magical guide will reply soon ✨");
  event.target.reset();
}

/* Route Builder */

function buildRouteLookup() {
  routeLookup = {};
  getAllSearchableCards().forEach((place) => {
    routeLookup[place.name] = place;
  });
}

function populateRouteOptions() {
  const select = document.getElementById("routeSelect");
  if (!select) return;

  const names = Object.keys(routeLookup).sort((a, b) => a.localeCompare(b));
  select.innerHTML = `<option value="">Choose a destination...</option>`;

  names.forEach((name) => {
    const option = document.createElement("option");
    option.value = name;
    option.textContent = name;
    select.appendChild(option);
  });
}

function addStopFromSelect() {
  const select = document.getElementById("routeSelect");
  if (!select || !select.value) return;
  addStopToRoute(select.value);
}

function addStopToRoute(placeName) {
  if (!routeLookup[placeName]) return;
  if (routeOrder[routeOrder.length - 1] === placeName) return;
  routeOrder.push(placeName);
  renderRouteList();
  renderRouteMap();
}

function clearRoute() {
  routeOrder = [];
  renderRouteList();
  renderRouteMap();
}

function removeRouteStop(index) {
  routeOrder.splice(index, 1);
  renderRouteList();
  renderRouteMap();
}

function renderRouteList() {
  const list = document.getElementById("routeList");
  if (!list) return;

  if (routeOrder.length === 0) {
    list.innerHTML = `<div class="route-empty">Your route is empty. Add stops from the dropdown or from any result card.</div>`;
    return;
  }

  list.innerHTML = routeOrder.map((name, index) => `
    <div class="route-stop">
      <div style="display:flex;align-items:center;gap:10px;">
        <div class="route-badge">${index + 1}</div>
        <span>${escapeHtml(name)}</span>
      </div>
      <button class="small-btn info" type="button" onclick="removeRouteStop(${index})">Remove</button>
    </div>
  `).join("");
}

function getPlaceByName(name) {
  return routeLookup[name] || null;
}

function showMapTooltip(placeName, x, y) {
  const tooltip = document.getElementById("mapTooltip");
  const mapFrame = document.getElementById("mapFrame");
  const place = getPlaceByName(placeName);

  if (!tooltip || !mapFrame || !place) return;

  tooltip.innerHTML = `
    <img src="${makeCardImage(place)}" alt="${escapeHtml(place.name)}" />
    <div class="map-tooltip-body">
      <h4>${escapeHtml(place.name)}</h4>
      <p>${escapeHtml(place.description)}</p>
      <div class="map-tooltip-meta">${escapeHtml(place.realLocation || place.country || "")}</div>
    </div>
  `;
  tooltip.classList.remove("hidden");

  const rect = mapFrame.getBoundingClientRect();
  const localX = x - rect.left;
  const localY = y - rect.top;

  let left = localX + 10;
  let top = localY - 20;

  if (left + 270 > rect.width) left = rect.width - 270;
  if (top + 220 > rect.height) top = rect.height - 220;
  if (top < 10) top = 10;
  if (left < 10) left = 10;

  tooltip.style.left = `${left}px`;
  tooltip.style.top = `${top}px`;
}

function hideMapTooltip() {
  const tooltip = document.getElementById("mapTooltip");
  if (tooltip) tooltip.classList.add("hidden");
}

function bindMapPinHover() {
  document.querySelectorAll(".map-pin").forEach((pin) => {
    pin.addEventListener("mouseenter", (event) => {
      showMapTooltip(pin.getAttribute("data-place"), event.clientX, event.clientY);
    });
    pin.addEventListener("mousemove", (event) => {
      showMapTooltip(pin.getAttribute("data-place"), event.clientX, event.clientY);
    });
    pin.addEventListener("mouseleave", hideMapTooltip);
  });
}

function renderRouteMap() {
  const svg = document.getElementById("routeMap");
  if (!svg) return;

  const basePoints = Object.values(routeLookup);

  const defs = `
    <defs>
      <linearGradient id="oceanGlow" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#0f1b46" />
        <stop offset="100%" stop-color="#271755" />
      </linearGradient>
      <linearGradient id="routeGlow" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#9ff7f3" />
        <stop offset="100%" stop-color="#ffd978" />
      </linearGradient>
      <filter id="softGlow">
        <feGaussianBlur stdDeviation="2.8" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>
  `;

  const ocean = `
    <rect x="0" y="0" width="1000" height="420" fill="url(#oceanGlow)" />
    <circle cx="180" cy="74" r="42" fill="rgba(255,255,255,0.04)" />
    <circle cx="830" cy="68" r="28" fill="rgba(255,255,255,0.03)" />
  `;

  const continents = `
    <g opacity="0.14">
      <ellipse cx="155" cy="150" rx="95" ry="55" fill="#ffffff" />
      <ellipse cx="210" cy="245" rx="85" ry="70" fill="#ffffff" />
      <ellipse cx="500" cy="155" rx="120" ry="58" fill="#ffffff" />
      <ellipse cx="545" cy="250" rx="78" ry="45" fill="#ffffff" />
      <ellipse cx="725" cy="170" rx="120" ry="62" fill="#ffffff" />
      <ellipse cx="805" cy="285" rx="95" ry="60" fill="#ffffff" />
      <ellipse cx="900" cy="345" rx="60" ry="34" fill="#ffffff" />
    </g>
  `;

  const grid = `
    <g opacity="0.12">
      <line x1="0" y1="105" x2="1000" y2="105" stroke="#ffffff" stroke-width="1" />
      <line x1="0" y1="210" x2="1000" y2="210" stroke="#ffffff" stroke-width="1" />
      <line x1="0" y1="315" x2="1000" y2="315" stroke="#ffffff" stroke-width="1" />
      <line x1="250" y1="0" x2="250" y2="420" stroke="#ffffff" stroke-width="1" />
      <line x1="500" y1="0" x2="500" y2="420" stroke="#ffffff" stroke-width="1" />
      <line x1="750" y1="0" x2="750" y2="420" stroke="#ffffff" stroke-width="1" />
    </g>
  `;

  let routeLines = "";
  let routePins = "";
  let routeLabels = "";

  routeOrder.forEach((name, index) => {
    const place = routeLookup[name];
    if (!place) return;

    if (index > 0) {
      const previous = routeLookup[routeOrder[index - 1]];
      if (previous) {
        routeLines += `
          <line
            x1="${previous.x}" y1="${previous.y}"
            x2="${place.x}" y2="${place.y}"
            stroke="url(#routeGlow)"
            stroke-width="4"
            stroke-linecap="round"
            opacity="0.9"
            filter="url(#softGlow)"
          />
        `;
      }
    }

    routePins += `
      <g>
        <circle cx="${place.x}" cy="${place.y}" r="10" fill="#ffd978" opacity="0.18">
          <animate attributeName="r" values="10;15;10" dur="2.6s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.18;0.05;0.18" dur="2.6s" repeatCount="indefinite" />
        </circle>
        <circle cx="${place.x}" cy="${place.y}" r="8.5" fill="#ffd978" opacity="0.96" />
        <circle cx="${place.x}" cy="${place.y}" r="4.5" fill="#2b1456" />
        <text x="${place.x}" y="${place.y + 3}" text-anchor="middle" font-size="9" fill="#ffffff">${index + 1}</text>
      </g>
    `;

    routeLabels += `<text x="${place.x + 12}" y="${place.y - 10}" font-size="11" fill="#f8f6ff">${escapeHtml(place.name)}</text>`;
  });

  const basePins = basePoints.map((place) => `
    <g class="map-pin" data-place="${escapeHtml(place.name)}" transform="translate(${place.x}, ${place.y})" style="cursor:pointer;">
      <circle cx="0" cy="0" r="5.5" fill="rgba(255,255,255,0.2)" />
      <circle cx="0" cy="0" r="3.5" fill="#9ff7f3" />
    </g>
  `).join("");

  svg.innerHTML = `
    ${defs}
    ${ocean}
    ${continents}
    ${grid}
    ${routeLines}
    ${basePins}
    ${routePins}
    ${routeLabels}
  `;

  bindMapPinHover();
}

/* Mini Games */

function openGame(gameName) {
  const modal = document.getElementById("gameModal");
  const content = document.getElementById("gameContent");

  modal.classList.remove("hidden");
  content.innerHTML = renderGame(gameName);

  if (gameName === "explorer") resetTreasureGame();
  if (gameName === "dragon") resetDragonGame();
  if (gameName === "moon") resetMoonGame();
  if (gameName === "stars") resetStarGame();
}

function closeGame() {
  document.getElementById("gameModal").classList.add("hidden");
}

function renderGame(gameName) {
  if (gameName === "explorer") {
    return `
      <div class="game-card">
        <h2>🧭 Explorer’s Guild: Treasure Tiles</h2>
        <p>One of these tiles hides the treasure chest. Pick tiles until you find it.</p>
        <button class="arcade-btn alt" type="button" onclick="resetTreasureGame()">New Treasure Map</button>
        <div id="treasureGrid" class="tile-grid"></div>
        <div id="treasureStatus" class="game-status">Choose a tile to begin your hunt.</div>
      </div>
    `;
  }

  if (gameName === "dragon") {
    return `
      <div class="game-card">
        <h2>🐉 Dragongram: Hatch the Dragon</h2>
        <p>Tap the egg 7 times to hatch your tiny dragon.</p>
        <button class="arcade-btn pink" type="button" onclick="tapDragonEgg()">Tap the Egg</button>
        <button class="arcade-btn alt" type="button" onclick="resetDragonGame()">Start Over</button>
        <div id="dragonStatus" class="game-status">The dragon egg is warm and glowing... taps: 0 / 7</div>
      </div>
    `;
  }

  if (gameName === "moon") {
    return `
      <div class="game-card">
        <h2>🌙 Moonbook: Moon Oracle</h2>
        <p>Guess the secret moon phase chosen by the oracle.</p>
        <button class="arcade-btn alt" type="button" onclick="resetMoonGame()">New Moon</button>
        <div class="moon-choices">
          <button class="arcade-btn" type="button" onclick="guessMoon('New Moon')">New Moon</button>
          <button class="arcade-btn" type="button" onclick="guessMoon('Crescent')">Crescent</button>
          <button class="arcade-btn" type="button" onclick="guessMoon('Half Moon')">Half Moon</button>
          <button class="arcade-btn" type="button" onclick="guessMoon('Full Moon')">Full Moon</button>
        </div>
        <div id="moonStatus" class="game-status">The oracle is ready. Make your guess.</div>
      </div>
    `;
  }

  return `
    <div class="game-card">
      <h2>✨ StarScroll: Catch the Stars</h2>
      <p>Collect 12 stars to complete your magical wish.</p>
      <div id="starCounter" class="star-counter">0 / 12</div>
      <button class="arcade-btn" type="button" onclick="collectStar()">Catch a Star</button>
      <button class="arcade-btn alt" type="button" onclick="resetStarGame()">Reset</button>
      <div id="starStatus" class="game-status">Your scroll is waiting for starlight.</div>
    </div>
  `;
}

function resetTreasureGame() {
  arcadeState.treasureIndex = Math.floor(Math.random() * 9);
  const grid = document.getElementById("treasureGrid");
  const status = document.getElementById("treasureStatus");
  if (!grid || !status) return;

  grid.innerHTML = "";
  for (let i = 0; i < 9; i++) {
    const tile = document.createElement("button");
    tile.className = "tile-btn";
    tile.type = "button";
    tile.textContent = "❔";
    tile.onclick = () => revealTreasure(i, tile);
    grid.appendChild(tile);
  }
  status.textContent = "A new treasure map has appeared. Choose wisely.";
}

function revealTreasure(index, button) {
  const status = document.getElementById("treasureStatus");
  if (!status || button.disabled) return;

  button.disabled = true;
  if (index === arcadeState.treasureIndex) {
    button.textContent = "💎";
    status.textContent = "You found the treasure! The guild celebrates your brilliant discovery ✨";
  } else {
    button.textContent = "🪨";
    status.textContent = "No treasure here — just enchanted pebbles. Keep searching.";
  }
}

function resetDragonGame() {
  arcadeState.dragonTaps = 0;
  const status = document.getElementById("dragonStatus");
  if (status) status.textContent = "The dragon egg is warm and glowing... taps: 0 / 7";
}

function tapDragonEgg() {
  const status = document.getElementById("dragonStatus");
  if (!status) return;

  arcadeState.dragonTaps += 1;
  if (arcadeState.dragonTaps < 7) {
    status.textContent = `Cracks are forming... taps: ${arcadeState.dragonTaps} / 7`;
  } else {
    status.textContent = "The egg bursts open — your tiny dragon has hatched! 🐉✨";
  }
}

function resetMoonGame() {
  const phases = ["New Moon", "Crescent", "Half Moon", "Full Moon"];
  arcadeState.moonAnswer = phases[Math.floor(Math.random() * phases.length)];
  const status = document.getElementById("moonStatus");
  if (status) status.textContent = "The oracle is ready. Make your guess.";
}

function guessMoon(choice) {
  const status = document.getElementById("moonStatus");
  if (!status) return;

  if (choice === arcadeState.moonAnswer) {
    status.textContent = `Correct! The oracle chose ${choice}. Your moon magic is strong 🌙`;
  } else {
    status.textContent = `Not this time. You chose ${choice}, but the oracle chose ${arcadeState.moonAnswer}.`;
  }
}

function resetStarGame() {
  arcadeState.stars = 0;
  updateStarGame();
}

function collectStar() {
  if (arcadeState.stars < 12) arcadeState.stars += 1;
  updateStarGame();
}

function updateStarGame() {
  const counter = document.getElementById("starCounter");
  const status = document.getElementById("starStatus");
  if (!counter || !status) return;

  counter.textContent = `${arcadeState.stars} / 12`;
  status.textContent = arcadeState.stars < 12
    ? "More starlight! Keep collecting glowing wishes."
    : "Wish complete! Your StarScroll is fully enchanted ✨";
}

/* Global bindings */

window.showSection = showSection;
window.handleSearch = handleSearch;
window.clearResults = clearResults;
window.submitContactForm = submitContactForm;
window.addStopFromSelect = addStopFromSelect;
window.addStopToRoute = addStopToRoute;
window.clearRoute = clearRoute;
window.removeRouteStop = removeRouteStop;
window.showCountryHighlights = showCountryHighlights;
window.openGame = openGame;
window.closeGame = closeGame;
window.resetTreasureGame = resetTreasureGame;
window.revealTreasure = revealTreasure;
window.resetDragonGame = resetDragonGame;
window.tapDragonEgg = tapDragonEgg;
window.resetMoonGame = resetMoonGame;
window.guessMoon = guessMoon;
window.resetStarGame = resetStarGame;
window.collectStar = collectStar;

window.addEventListener("DOMContentLoaded", () => {
  loadTravelData();

  const searchInput = document.getElementById("searchInput");
  searchInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") handleSearch();
  });
});