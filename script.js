/**
 * AgriPulse - Module 2: Farmer Location & Agri-Weather Analytics
 * Pure Vanilla JavaScript implementation with zero external map dependencies.
 */

// State Management
const appState = {
    currentLat: 36.7468,
    currentLon: -119.7726,
    locationName: 'Fresno, California',
    regionDetails: 'Fresno County, United States',
    elevation: 90,
    timezone: 'America/Los_Angeles',
    unitSystem: 'metric', // 'metric' (°C, km/h) or 'imperial' (°F, mph)
    rawWeatherData: null,
    radarAnimationId: null,
    searchDebounceTimer: null
};

// WMO Weather Code Descriptions & Emojis
const WMO_CODES = {
    0: { desc: 'Clear Sky', emoji: '☀️', condition: 'Optimal Sun' },
    1: { desc: 'Mainly Clear', emoji: '🌤️', condition: 'Good Sunlight' },
    2: { desc: 'Partly Cloudy', emoji: '⛅', condition: 'Moderate Sun' },
    3: { desc: 'Overcast', emoji: '☁️', condition: 'High Cloud Cover' },
    45: { desc: 'Foggy', emoji: '🌫️', condition: 'Low Visibility' },
    48: { desc: 'Depositing Rime Fog', emoji: '🌫️', condition: 'High Humidity Fog' },
    51: { desc: 'Light Drizzle', emoji: '🌦️', condition: 'Light Moisture' },
    53: { desc: 'Moderate Drizzle', emoji: '🌧️', condition: 'Mild Rain' },
    55: { desc: 'Dense Drizzle', emoji: '🌧️', condition: 'Wet Crop Foliage' },
    61: { desc: 'Slight Rain', emoji: '🌧️', condition: 'Light Irrigation' },
    63: { desc: 'Moderate Rain', emoji: '🌧️', condition: 'Good Soil Moisture' },
    65: { desc: 'Heavy Rain', emoji: '🌧️', condition: 'Field Saturation Risk' },
    71: { desc: 'Slight Snow', emoji: '🌨️', condition: 'Cold Risk' },
    73: { desc: 'Moderate Snow', emoji: '🌨️', condition: 'Frost Protection Needed' },
    75: { desc: 'Heavy Snow', emoji: '❄️', condition: 'Severe Freeze Risk' },
    80: { desc: 'Rain Showers', emoji: '🌦️', condition: 'Passing Showers' },
    81: { desc: 'Moderate Showers', emoji: '🌧️', condition: 'Variable Rain' },
    82: { desc: 'Violent Showers', emoji: '⛈️', condition: 'Soil Erosion Risk' },
    95: { desc: 'Thunderstorm', emoji: '🌩️', condition: 'Field Caution' },
    96: { desc: 'Thunderstorm with Hail', emoji: '⛈️', condition: 'Crop Damage Risk' }
};

// DOM Element Selectors
const DOM = {
    // Header & Clock
    liveClock: document.getElementById('liveClock'),
    unitCelsius: document.getElementById('unitCelsius'),
    unitFahrenheit: document.getElementById('unitFahrenheit'),
    statusBanner: document.getElementById('statusBanner'),
    bannerMessage: document.getElementById('bannerMessage'),
    bannerIcon: document.getElementById('bannerIcon'),
    bannerClose: document.getElementById('bannerClose'),
    gpsStatusBadge: document.getElementById('gpsStatusBadge'),

    // Search & Geo Controls
    searchInput: document.getElementById('locationSearchInput'),
    searchBtn: document.getElementById('searchBtn'),
    suggestionsList: document.getElementById('suggestionsList'),
    geoBtn: document.getElementById('geoBtn'),
    presetChips: document.querySelectorAll('.chip'),

    // Telemetry & Display Badges
    displayLocationName: document.getElementById('displayLocationName'),
    displayRegionDetails: document.getElementById('displayRegionDetails'),
    displayLat: document.getElementById('displayLat'),
    displayLon: document.getElementById('displayLon'),
    displayElevation: document.getElementById('displayElevation'),
    displayTimezone: document.getElementById('displayTimezone'),
    sourceBadge: document.getElementById('sourceBadge'),
    radarCanvas: document.getElementById('radarCanvas'),
    radarCoordsText: document.getElementById('radarCoordsText'),

    // Advisories
    sprayStatus: document.getElementById('sprayStatus'),
    sprayIcon: document.getElementById('sprayIcon'),
    irrigationStatus: document.getElementById('irrigationStatus'),
    irrigationIcon: document.getElementById('irrigationIcon'),
    frostStatus: document.getElementById('frostStatus'),
    frostIcon: document.getElementById('frostIcon'),

    // Weather Metrics
    lastUpdatedText: document.getElementById('lastUpdatedText'),
    valTemperature: document.getElementById('valTemperature'),
    unitTemp: document.getElementById('unitTemp'),
    valApparentTemp: document.getElementById('valApparentTemp'),
    valTempRange: document.getElementById('valTempRange'),
    conditionEmoji: document.getElementById('conditionEmoji'),
    valCondition: document.getElementById('valCondition'),
    valWeatherCode: document.getElementById('valWeatherCode'),
    valPrecipProb: document.getElementById('valPrecipProb'),
    valWindSpeed: document.getElementById('valWindSpeed'),
    unitWind: document.getElementById('unitWind'),
    windCompassArrow: document.getElementById('windCompassArrow'),
    valWindDirection: document.getElementById('valWindDirection'),
    valHumidity: document.getElementById('valHumidity'),
    valDewPoint: document.getElementById('valDewPoint'),
    humidityStatusTag: document.getElementById('humidityStatusTag'),
    valSoilTemp: document.getElementById('valSoilTemp'),
    unitSoilTemp: document.getElementById('unitSoilTemp'),
    valSoilMoisture: document.getElementById('valSoilMoisture'),
    soilStatusTag: document.getElementById('soilStatusTag'),

    // Forecast Grid
    forecastGrid: document.getElementById('forecastGrid')
};

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
    initClock();
    setupEventListeners();
    initRadarCanvas();
    
    // Load default initial location (Fresno Central Valley preset)
    fetchLocationAndWeather(appState.currentLat, appState.currentLon, appState.locationName, appState.regionDetails);
});

// Real-time Clock
function initClock() {
    function updateTime() {
        const now = new Date();
        DOM.liveClock.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    }
    updateTime();
    setInterval(updateTime, 1000);
}

// Event Listeners Setup
function setupEventListeners() {
    // Search Button & Enter Key
    DOM.searchBtn.addEventListener('click', handleSearchTrigger);
    DOM.searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            handleSearchTrigger();
        }
    });

    // Autocomplete Input Listener (Debounced)
    DOM.searchInput.addEventListener('input', (e) => {
        const query = e.target.value.trim();
        clearTimeout(appState.searchDebounceTimer);
        if (query.length < 2) {
            hideSuggestions();
            return;
        }
        appState.searchDebounceTimer = setTimeout(() => {
            fetchGeocodingSuggestions(query);
        }, 300);
    });

    // Geolocation API Trigger
    DOM.geoBtn.addEventListener('click', handleGeolocationTrigger);

    // Preset Location Chips
    DOM.presetChips.forEach(chip => {
        chip.addEventListener('click', () => {
            const lat = parseFloat(chip.dataset.lat);
            const lon = parseFloat(chip.dataset.lon);
            const name = chip.dataset.name;
            fetchLocationAndWeather(lat, lon, name, 'Agricultural Preset Region');
        });
    });

    // Unit Switcher
    DOM.unitCelsius.addEventListener('click', () => setUnitSystem('metric'));
    DOM.unitFahrenheit.addEventListener('click', () => setUnitSystem('imperial'));

    // Status Banner Close
    DOM.bannerClose.addEventListener('click', () => {
        DOM.statusBanner.classList.add('hidden');
    });

    // Hide dropdown on outside click
    document.addEventListener('click', (e) => {
        if (!DOM.searchInput.contains(e.target) && !DOM.suggestionsList.contains(e.target)) {
            hideSuggestions();
        }
    });
}

// Banner Notification Helper
function showBanner(message, type = 'info', icon = 'ℹ️') {
    DOM.bannerMessage.textContent = message;
    DOM.bannerIcon.textContent = icon;
    DOM.statusBanner.className = `status-banner ${type}`;
    DOM.statusBanner.classList.remove('hidden');
}

// Unit System Toggle
function setUnitSystem(system) {
    if (appState.unitSystem === system) return;
    appState.unitSystem = system;
    
    if (system === 'metric') {
        DOM.unitCelsius.classList.add('active');
        DOM.unitFahrenheit.classList.remove('active');
    } else {
        DOM.unitFahrenheit.classList.add('active');
        DOM.unitCelsius.classList.remove('active');
    }

    if (appState.rawWeatherData) {
        renderWeatherUI(appState.rawWeatherData);
    }
}

// Handle Manual Search Trigger
function handleSearchTrigger() {
    const query = DOM.searchInput.value.trim();
    if (!query) {
        showBanner('Please enter a location name to search.', 'error', '⚠️');
        return;
    }
    hideSuggestions();
    fetchGeocodingSuggestions(query, true); // True to select top result automatically
}

// Open-Meteo Geocoding API Search
async function fetchGeocodingSuggestions(query, autoSelectFirst = false) {
    try {
        const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=en&format=json`;
        const response = await fetch(url);
        if (!response.ok) throw new Error('Geocoding search failed');
        const data = await response.json();

        if (!data.results || data.results.length === 0) {
            showBanner(`No location results found for "${query}". Try another query.`, 'error', '❌');
            hideSuggestions();
            return;
        }

        if (autoSelectFirst) {
            const topResult = data.results[0];
            const name = `${topResult.name}, ${topResult.country || ''}`;
            const sub = [topResult.admin1, topResult.country].filter(Boolean).join(', ');
            fetchLocationAndWeather(topResult.latitude, topResult.longitude, name, sub);
            DOM.searchInput.value = name;
        } else {
            renderSuggestionsList(data.results);
        }
    } catch (err) {
        console.error('Geocoding error:', err);
        showBanner('Unable to resolve location query. Please check your connection.', 'error', '⚠️');
    }
}

// Render Autocomplete Dropdown List
function renderSuggestionsList(results) {
    DOM.suggestionsList.innerHTML = '';
    results.forEach(res => {
        const li = document.createElement('li');
        const regionStr = [res.admin1, res.country].filter(Boolean).join(', ');
        li.innerHTML = `<strong>${res.name}</strong><span class="sub">${regionStr} (${res.latitude.toFixed(2)}°, ${res.longitude.toFixed(2)}°)</span>`;
        li.addEventListener('click', () => {
            DOM.searchInput.value = res.name;
            hideSuggestions();
            fetchLocationAndWeather(res.latitude, res.longitude, `${res.name}, ${res.country || ''}`, regionStr);
        });
        DOM.suggestionsList.appendChild(li);
    });
    DOM.suggestionsList.classList.remove('hidden');
}

function hideSuggestions() {
    DOM.suggestionsList.classList.add('hidden');
}

// Geolocation API Handler ("Use My Location")
function handleGeolocationTrigger() {
    if (!navigator.geolocation) {
        showBanner('Geolocation API is not supported by your browser.', 'error', '⚠️');
        return;
    }

    showBanner('Acquiring precise satellite GPS coordinates...', 'info', '🛰️');
    DOM.gpsStatusBadge.textContent = 'GPS Locating...';
    DOM.gpsStatusBadge.className = 'badge badge-pulse';

    navigator.geolocation.getCurrentPosition(
        async (position) => {
            const lat = position.coords.latitude;
            const lon = position.coords.longitude;
            
            DOM.gpsStatusBadge.textContent = 'GPS Active';
            DOM.gpsStatusBadge.className = 'badge badge-pulse';
            
            showBanner(`GPS Location acquired: ${lat.toFixed(4)}°, ${lon.toFixed(4)}°`, 'success', '🎯');

            // Perform Reverse Geocoding via OpenStreetMap Nominatim
            const locationInfo = await fetchReverseGeocode(lat, lon);
            fetchLocationAndWeather(lat, lon, locationInfo.name, locationInfo.sub);
        },
        (error) => {
            console.warn('Geolocation Error:', error.message);
            DOM.gpsStatusBadge.textContent = 'GPS Offline';
            DOM.gpsStatusBadge.className = 'badge';

            let msg = 'Unable to retrieve location.';
            if (error.code === error.PERMISSION_DENIED) {
                msg = 'Geolocation access denied by user. Please use search or preset chips.';
            } else if (error.code === error.POSITION_UNAVAILABLE) {
                msg = 'Location position unavailable. Try search or preset chips.';
            } else if (error.code === error.TIMEOUT) {
                msg = 'Geolocation request timed out.';
            }
            showBanner(msg, 'error', '⚠️');
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
}

// OpenStreetMap Nominatim Reverse Geocoding API
async function fetchReverseGeocode(lat, lon) {
    try {
        const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`;
        const response = await fetch(url, {
            headers: { 'User-Agent': 'AgriPulse-FarmerDashboard/1.0' }
        });
        if (!response.ok) throw new Error('Reverse geocoding failed');
        const data = await response.json();

        const addr = data.address || {};
        const name = addr.city || addr.town || addr.village || addr.county || addr.state_district || 'Acquired GPS Field';
        const sub = [addr.county || addr.state_district, addr.state, addr.country].filter(Boolean).join(', ');

        return { name, sub };
    } catch (err) {
        console.warn('Nominatim reverse geocode fallback:', err);
        return {
            name: `Farm Position (${lat.toFixed(3)}°, ${lon.toFixed(3)}°)`,
            sub: 'Coordinates acquired via HTML5 Geolocation'
        };
    }
}

// Primary Fetcher: Weather Telemetry from Open-Meteo
async function fetchLocationAndWeather(lat, lon, name, sub) {
    appState.currentLat = lat;
    appState.currentLon = lon;
    appState.locationName = name;
    appState.regionDetails = sub;

    updateLocationDisplay();
    showBanner(`Fetching weather telemetry for ${name}...`, 'info', '⏳');

    try {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&hourly=temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation_probability,soil_temperature_0cm,soil_moisture_0_to_1cm&daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto`;
        
        const response = await fetch(url);
        if (!response.ok) throw new Error('Weather API request failed');
        const data = await response.json();

        appState.rawWeatherData = data;
        appState.elevation = data.elevation || 0;
        appState.timezone = data.timezone || 'UTC';

        updateLocationDisplay(); // Refresh with elevation & timezone
        renderWeatherUI(data);
        showBanner(`Weather telemetry updated for ${name}.`, 'success', '✅');

    } catch (err) {
        console.error('Weather Fetch Error:', err);
        showBanner('Failed to load live weather telemetry from Open-Meteo API.', 'error', '⚠️');
    }
}

// Update Header Badges & Coords Pill
function updateLocationDisplay() {
    DOM.displayLocationName.textContent = appState.locationName;
    DOM.displayRegionDetails.textContent = appState.regionDetails || 'Agricultural District Telemetry';
    
    DOM.displayLat.textContent = `${Math.abs(appState.currentLat).toFixed(4)}° ${appState.currentLat >= 0 ? 'N' : 'S'}`;
    DOM.displayLon.textContent = `${Math.abs(appState.currentLon).toFixed(4)}° ${appState.currentLon >= 0 ? 'E' : 'W'}`;
    DOM.displayElevation.textContent = `${appState.elevation} m`;
    DOM.displayTimezone.textContent = appState.timezone;

    DOM.radarCoordsText.textContent = `TARGET: ${appState.currentLat.toFixed(4)}, ${appState.currentLon.toFixed(4)}`;
}

// Render Weather Telemetry UI & Advisories
function renderWeatherUI(data) {
    const isMetric = appState.unitSystem === 'metric';
    const cw = data.current_weather || {};
    const hourly = data.hourly || {};
    const daily = data.daily || {};

    const nowIso = cw.time;
    const nowIdx = hourly.time ? hourly.time.indexOf(nowIso) : 0;
    const activeIdx = nowIdx >= 0 ? nowIdx : 0;

    // Raw Values
    const rawTempC = cw.temperature ?? 20;
    const windKmH = cw.windspeed ?? 10;
    const windDirDeg = cw.winddirection ?? 0;
    const wmoCode = cw.weathercode ?? 0;

    const humidity = hourly.relative_humidity_2m ? hourly.relative_humidity_2m[activeIdx] : 60;
    const precipProb = hourly.precipitation_probability ? hourly.precipitation_probability[activeIdx] : 0;
    const rawSoilTempC = hourly.soil_temperature_0cm ? hourly.soil_temperature_0cm[activeIdx] : rawTempC - 1;
    const soilMoisture = hourly.soil_moisture_0_to_1cm ? hourly.soil_moisture_0_to_1cm[activeIdx] : 0.22;

    const maxTempC = daily.temperature_2m_max ? daily.temperature_2m_max[0] : rawTempC + 4;
    const minTempC = daily.temperature_2m_min ? daily.temperature_2m_min[0] : rawTempC - 4;

    // Conversions
    const tempVal = isMetric ? rawTempC : celsiusToFahrenheit(rawTempC);
    const tempMaxVal = isMetric ? maxTempC : celsiusToFahrenheit(maxTempC);
    const tempMinVal = isMetric ? minTempC : celsiusToFahrenheit(minTempC);
    const soilTempVal = isMetric ? rawSoilTempC : celsiusToFahrenheit(rawSoilTempC);
    const windVal = isMetric ? windKmH : kmhToMph(windKmH);
    
    // Dew Point Calculation: Td = T - ((100 - RH)/5)
    const rawDewPointC = rawTempC - ((100 - humidity) / 5);
    const dewPointVal = isMetric ? rawDewPointC : celsiusToFahrenheit(rawDewPointC);

    // Weather Code Interpretation
    const wmoInfo = WMO_CODES[wmoCode] || { desc: 'Partly Cloudy', emoji: '⛅', condition: 'Moderate' };

    // Update Telemetry Elements
    DOM.valTemperature.textContent = Math.round(tempVal);
    DOM.unitTemp.textContent = isMetric ? '°C' : '°F';
    DOM.valApparentTemp.textContent = `${Math.round(tempVal)} ${isMetric ? '°C' : '°F'}`;
    DOM.valTempRange.textContent = `Min ${Math.round(tempMinVal)}° / Max ${Math.round(tempMaxVal)}°`;

    DOM.conditionEmoji.textContent = wmoInfo.emoji;
    DOM.valCondition.textContent = wmoInfo.desc;
    DOM.valWeatherCode.textContent = `WMO Code: ${wmoCode}`;
    DOM.valPrecipProb.textContent = `Precipitation: ${precipProb}%`;

    DOM.valWindSpeed.textContent = Math.round(windVal);
    DOM.unitWind.textContent = isMetric ? 'km/h' : 'mph';
    DOM.valWindDirection.textContent = `Dir: ${windDirDeg}° (${getWindCardinal(windDirDeg)})`;
    DOM.windCompassArrow.style.transform = `rotate(${windDirDeg}deg)`;

    DOM.valHumidity.textContent = Math.round(humidity);
    DOM.valDewPoint.textContent = `${Math.round(dewPointVal)}°${isMetric ? 'C' : 'F'}`;
    DOM.humidityStatusTag.textContent = humidity > 75 ? 'High (Fungus Risk)' : humidity < 35 ? 'Dry' : 'Optimal';

    DOM.valSoilTemp.textContent = Math.round(soilTempVal);
    DOM.unitSoilTemp.textContent = isMetric ? '°C' : '°F';
    DOM.valSoilMoisture.textContent = `${soilMoisture.toFixed(2)} m³/m³`;
    
    if (soilMoisture < 0.15) {
        DOM.soilStatusTag.textContent = 'Low Moisture (Dry)';
        DOM.soilStatusTag.className = 'status-tag';
    } else if (soilMoisture > 0.35) {
        DOM.soilStatusTag.textContent = 'Saturated Topsoil';
        DOM.soilStatusTag.className = 'status-tag tag-green';
    } else {
        DOM.soilStatusTag.textContent = 'Good Moisture Level';
        DOM.soilStatusTag.className = 'status-tag tag-green';
    }

    // Last Updated Timestamp
    DOM.lastUpdatedText.textContent = `Updated: ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;

    // Render Advisories
    renderAgriAdvisories(windKmH, precipProb, minTempC, soilMoisture);

    // Render 5-Day Forecast
    renderForecastGrid(daily, isMetric);
}

// Calculation for Agricultural Risk Advisories
function renderAgriAdvisories(windKmH, precipProb, minTempC, soilMoisture) {
    // 1. Crop Spraying Index
    if (windKmH < 15 && precipProb < 30) {
        DOM.sprayStatus.textContent = 'Optimal (Low Drift Risk)';
        DOM.sprayStatus.style.color = 'var(--mint-accent)';
        DOM.sprayIcon.textContent = '✅';
    } else if (windKmH >= 15 && windKmH <= 25) {
        DOM.sprayStatus.textContent = 'Caution (Moderate Wind)';
        DOM.sprayStatus.style.color = 'var(--amber-warning)';
        DOM.sprayIcon.textContent = '⚠️';
    } else {
        DOM.sprayStatus.textContent = 'High Drift Hazard (Do Not Spray)';
        DOM.sprayStatus.style.color = 'var(--rose-danger)';
        DOM.sprayIcon.textContent = '🚫';
    }

    // 2. Irrigation Requirement
    if (soilMoisture < 0.18 && precipProb < 40) {
        DOM.irrigationStatus.textContent = 'Irrigation Recommended Today';
        DOM.irrigationStatus.style.color = 'var(--amber-warning)';
        DOM.irrigationIcon.textContent = '💧';
    } else if (precipProb >= 50) {
        DOM.irrigationStatus.textContent = 'Rain Expected (Hold Irrigation)';
        DOM.irrigationStatus.style.color = 'var(--sky-blue)';
        DOM.irrigationIcon.textContent = '🌧️';
    } else {
        DOM.irrigationStatus.textContent = 'Soil Hydration Adequate';
        DOM.irrigationStatus.style.color = 'var(--mint-accent)';
        DOM.irrigationIcon.textContent = '🌱';
    }

    // 3. Frost / Thermal Warning
    if (minTempC <= 2) {
        DOM.frostStatus.textContent = 'Frost Warning (Protect Tender Crops)';
        DOM.frostStatus.style.color = 'var(--rose-danger)';
        DOM.frostIcon.textContent = '❄️';
    } else if (minTempC <= 5) {
        DOM.frostStatus.textContent = 'Cool Night Expected (Monitor Temp)';
        DOM.frostStatus.style.color = 'var(--amber-warning)';
        DOM.frostIcon.textContent = '🌡️';
    } else {
        DOM.frostStatus.textContent = 'Safe Thermal Conditions';
        DOM.frostStatus.style.color = 'var(--mint-accent)';
        DOM.frostIcon.textContent = '☀️';
    }
}

// 5-Day Forecast Grid Renderer
function renderForecastGrid(daily, isMetric) {
    if (!daily || !daily.time) return;
    DOM.forecastGrid.innerHTML = '';

    const daysCount = Math.min(daily.time.length, 5);
    for (let i = 0; i < daysCount; i++) {
        const dateStr = daily.time[i];
        const dateObj = new Date(dateStr + 'T00:00:00');
        const dayName = i === 0 ? 'Today' : dateObj.toLocaleDateString('en-US', { weekday: 'short' });
        const monthDay = dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

        const maxC = daily.temperature_2m_max[i];
        const minC = daily.temperature_2m_min[i];
        const code = daily.weathercode[i];
        const precip = daily.precipitation_sum ? daily.precipitation_sum[i] : 0;

        const maxVal = Math.round(isMetric ? maxC : celsiusToFahrenheit(maxC));
        const minVal = Math.round(isMetric ? minC : celsiusToFahrenheit(minC));
        const wmo = WMO_CODES[code] || { emoji: '⛅', desc: 'Partly Cloudy' };

        const card = document.createElement('div');
        card.className = 'forecast-card';
        card.innerHTML = `
            <span class="forecast-day">${dayName}</span>
            <span class="forecast-date">${monthDay}</span>
            <span class="forecast-icon">${wmo.emoji}</span>
            <span class="forecast-temp">${maxVal}° <span class="forecast-temp-min">/ ${minVal}°${isMetric ? 'C' : 'F'}</span></span>
            <span class="forecast-rain">☔ ${precip.toFixed(1)} mm</span>
        `;
        DOM.forecastGrid.appendChild(card);
    }
}

// Helper Conversions
function celsiusToFahrenheit(c) {
    return (c * 9 / 5) + 32;
}

function kmhToMph(kmh) {
    return kmh * 0.621371;
}

function getWindCardinal(deg) {
    const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const idx = Math.round(deg / 45) % 8;
    return directions[idx];
}

// Custom Interactive SVG / Canvas Radar Display (No external libraries!)
function initRadarCanvas() {
    const canvas = DOM.radarCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    let angle = 0;

    function draw() {
        const width = canvas.width;
        const height = canvas.height;
        const centerX = width / 2;
        const centerY = height / 2;
        const radius = Math.min(centerX, centerY) - 15;

        // Clear Background
        ctx.fillStyle = '#0b1120';
        ctx.fillRect(0, 0, width, height);

        // Grid Lines
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.15)';
        ctx.lineWidth = 1;

        // Concentric Circles
        for (let r = radius * 0.25; r <= radius; r += radius * 0.25) {
            ctx.beginPath();
            ctx.arc(centerX, centerY, r, 0, Math.PI * 2);
            ctx.stroke();
        }

        // Crosshairs
        ctx.beginPath();
        ctx.moveTo(centerX - radius, centerY);
        ctx.lineTo(centerX + radius, centerY);
        ctx.moveTo(centerX, centerY - radius);
        ctx.lineTo(centerX, centerY + radius);
        ctx.stroke();

        // Compass Indicators (N, E, S, W)
        ctx.fillStyle = 'rgba(16, 185, 129, 0.6)';
        ctx.font = '10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('N', centerX, centerY - radius + 10);
        ctx.fillText('S', centerX, centerY + radius - 3);
        ctx.fillText('E', centerX + radius - 8, centerY + 3);
        ctx.fillText('W', centerX - radius + 8, centerY + 3);

        // Sweeping Radar Line
        angle += 0.02;
        const sweepX = centerX + Math.cos(angle) * radius;
        const sweepY = centerY + Math.sin(angle) * radius;

        const gradient = ctx.createRadialGradient(centerX, centerY, 5, centerX, centerY, radius);
        gradient.addColorStop(0, 'rgba(16, 185, 129, 0.4)');
        gradient.addColorStop(1, 'rgba(16, 185, 129, 0.0)');

        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.arc(centerX, centerY, radius, angle - 0.3, angle);
        ctx.closePath();
        ctx.fillStyle = gradient;
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.lineTo(sweepX, sweepY);
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.8)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Target Pin Point (Simulated Field Target relative to Lat/Lon offset)
        const targetX = centerX + (Math.sin(appState.currentLon * 0.5) * (radius * 0.45));
        const targetY = centerY - (Math.cos(appState.currentLat * 0.5) * (radius * 0.45));

        // Pulsing Target Circle
        const pulse = (Math.sin(Date.now() / 200) + 1) * 3 + 4;
        ctx.beginPath();
        ctx.arc(targetX, targetY, pulse, 0, Math.PI * 2);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(targetX, targetY, 3, 0, Math.PI * 2);
        ctx.fillStyle = '#10b981';
        ctx.fill();

        appState.radarAnimationId = requestAnimationFrame(draw);
    }

    draw();
}
