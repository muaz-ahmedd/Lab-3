// ========== WEATHER CODE LOOKUP TABLE (Task 2) ==========
const weatherCodeMap = {
    0: { desc: "Clear sky", icon: "☀️" },
    1: { desc: "Mainly clear", icon: "🌤️" },
    2: { desc: "Partly cloudy", icon: "⛅" },
    3: { desc: "Overcast", icon: "☁️" },
    45: { desc: "Fog", icon: "🌫️" },
    48: { desc: "Depositing rime fog", icon: "🌫️" },
    51: { desc: "Light drizzle", icon: "🌦️" },
    53: { desc: "Moderate drizzle", icon: "🌧️" },
    55: { desc: "Dense drizzle", icon: "🌧️" },
    61: { desc: "Light rain", icon: "🌦️" },
    63: { desc: "Moderate rain", icon: "🌧️" },
    65: { desc: "Heavy rain", icon: "🌧️💧" },
    71: { desc: "Light snow", icon: "🌨️" },
    73: { desc: "Moderate snow", icon: "❄️" },
    75: { desc: "Heavy snow", icon: "❄️❄️" },
    80: { desc: "Light showers", icon: "☔" },
    81: { desc: "Moderate showers", icon: "☔☔" },
    82: { desc: "Violent showers", icon: "⛈️" },
    95: { desc: "Thunderstorm", icon: "⛈️" },
    96: { desc: "Thunderstorm with hail", icon: "🌩️❄️" },
    99: { desc: "Severe thunderstorm", icon: "🌩️💥" }
};

function getWeatherInfo(code) {
    return weatherCodeMap[code] || { desc: "Unknown", icon: "❓" };
}

// ========== GLOBAL VARIABLES ==========
let currentWeatherData = null;
let currentUnit = "celsius";
let currentTimezone = null;
let abortController = null;
let searchDebounceTimer = null;
let isSearching = false;

// ========== RECENT SEARCHES (localStorage Bonus) ==========
let recentSearches = [];

function loadRecentSearches() {
    const stored = localStorage.getItem("weatherNow_recent");
    if (stored) {
        recentSearches = JSON.parse(stored);
        renderRecentChips();
    }
}

function saveRecentSearch(cityName) {
    recentSearches = recentSearches.filter(c => c.toLowerCase() !== cityName.toLowerCase());
    recentSearches.unshift(cityName);
    if (recentSearches.length > 5) recentSearches.pop();
    localStorage.setItem("weatherNow_recent", JSON.stringify(recentSearches));
    renderRecentChips();
}

function renderRecentChips() {
    const chipsContainer = document.getElementById("recent-chips");
    const recentSection = document.getElementById("recent-section");
    
    if (recentSearches.length === 0) {
        recentSection.classList.add("is-hidden");
        return;
    }
    
    recentSection.classList.remove("is-hidden");
    chipsContainer.innerHTML = recentSearches.map(city => 
        `<span class="chip" data-city="${city}">🏠 ${city}</span>`
    ).join("");
    
    document.querySelectorAll(".chip").forEach(chip => {
        chip.addEventListener("click", () => {
            document.getElementById("city-input").value = chip.dataset.city;
            performSearch();
        });
    });
}

// ========== TEMPERATURE CONVERSION (Bonus) ==========
function celsiusToFahrenheit(celsius) {
    return (celsius * 9/5) + 32;
}

function formatTemperature(celsius, unit) {
    if (unit === "fahrenheit") {
        return `${Math.round(celsiusToFahrenheit(celsius))}°F`;
    }
    return `${Math.round(celsius)}°C`;
}

function updateAllTemperatures() {
    if (!currentWeatherData) return;
    
    const currentCelsius = currentWeatherData.current_weather.temperature;
    document.getElementById("current-temp").textContent = formatTemperature(currentCelsius, currentUnit);
    
    if (currentWeatherData.daily) {
        const forecastCards = document.querySelectorAll(".forecast-card");
        for (let i = 0; i < currentWeatherData.daily.time.length && i < forecastCards.length; i++) {
            const highC = currentWeatherData.daily.temperature_2m_max[i];
            const lowC = currentWeatherData.daily.temperature_2m_min[i];
            const tempSpan = forecastCards[i].querySelector(".forecast-temp");
            if (tempSpan) {
                tempSpan.innerHTML = `${formatTemperature(highC, currentUnit)} / ${formatTemperature(lowC, currentUnit)}`;
            }
        }
    }
}

// ========== SKELETON LOADING CONTROLS ==========
function showSkeleton() {
    document.querySelectorAll(".skeleton").forEach(el => {
        el.classList.add("skeleton");
    });
}

function hideSkeleton() {
    document.querySelectorAll(".skeleton").forEach(el => {
        el.classList.remove("skeleton");
    });
}

function generateSkeletonForecast() {
    const container = document.getElementById("forecast-container");
    container.innerHTML = "";
    for (let i = 0; i < 7; i++) {
        container.innerHTML += `
            <div class="forecast-card">
                <div class="forecast-day skeleton skeleton-text">Monday</div>
                <div class="forecast-icon skeleton skeleton-text">☀️</div>
                <div class="forecast-temp skeleton skeleton-text">--° / --°</div>
            </div>
        `;
    }
}

// ========== ERROR HANDLING ==========
function showError(message) {
    const errorBanner = document.getElementById("error-banner");
    const errorMsg = document.getElementById("error-msg");
    errorMsg.textContent = `⚠️ ${message}`;
    errorBanner.classList.remove("is-hidden");
    document.getElementById("weather-display").classList.add("is-hidden");
}

function hideError() {
    document.getElementById("error-banner").classList.add("is-hidden");
}

// ========== DISPLAY WEATHER DATA ==========
function displayWeatherData(weatherData, cityName, lat, lon) {
    currentWeatherData = weatherData;
    
    document.getElementById("city-name").textContent = cityName;
    const currentTempC = weatherData.current_weather.temperature;
    document.getElementById("current-temp").textContent = formatTemperature(currentTempC, currentUnit);
    
    const weatherCode = weatherData.current_weather.weathercode;
    const weatherInfo = getWeatherInfo(weatherCode);
    document.getElementById("weather-icon").textContent = weatherInfo.icon;
    document.getElementById("weather-desc").textContent = weatherInfo.desc;
    document.getElementById("humidity").textContent = weatherData.hourly?.relativehumidity_2m?.[0] || "--";
    document.getElementById("wind").textContent = weatherData.current_weather.windspeed || "--";
    
    const forecastContainer = document.getElementById("forecast-container");
    forecastContainer.innerHTML = "";
    
    const days = weatherData.daily.time;
    const highs = weatherData.daily.temperature_2m_max;
    const lows = weatherData.daily.temperature_2m_min;
    const codes = weatherData.daily.weathercode;
    
    for (let i = 0; i < Math.min(7, days.length); i++) {
        const date = new Date(days[i]);
        const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
        const weatherInfoDaily = getWeatherInfo(codes[i]);
        const highFormatted = formatTemperature(highs[i], currentUnit);
        const lowFormatted = formatTemperature(lows[i], currentUnit);
        
        forecastContainer.innerHTML += `
            <div class="forecast-card">
                <div class="forecast-day">${dayName}</div>
                <div class="forecast-icon">${weatherInfoDaily.icon}</div>
                <div class="forecast-temp">
                    <span class="high">${highFormatted}</span> / ${lowFormatted}
                </div>
            </div>
        `;
    }
    
    hideSkeleton();
    document.getElementById("weather-display").classList.remove("is-hidden");
    hideError();
    
    fetchLocalTimeWithjQuery(lat, lon);
}

// ========== TASK 3: jQuery AJAX for Local Time ==========
function fetchLocalTimeWithjQuery(lat, lon) {
    const timezoneUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&timezone=auto`;
    
    $.getJSON(timezoneUrl)
        .done((data) => {
            if (data && data.timezone) {
                currentTimezone = data.timezone;
                return $.getJSON(`https://worldtimeapi.org/api/timezone/${encodeURIComponent(data.timezone)}`);
            }
            throw new Error("Timezone not found");
        })
        .done((timeData) => {
            if (timeData && timeData.datetime) {
                const localTime = new Date(timeData.datetime);
                const formattedTime = localTime.toLocaleString('en-US', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                    hour12: true
                });
                document.getElementById("local-time").textContent = `🕐 Local Time: ${formattedTime}`;
            } else {
                throw new Error("No time data");
            }
        })
        .fail((err) => {
            console.warn("WorldTimeAPI failed, using browser local time:", err);
            const fallbackTime = new Date().toLocaleString('en-US', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: true
            });
            document.getElementById("local-time").textContent = `🕐 Local Time (Browser): ${fallbackTime}`;
        })
        .always(() => {
            console.log(`[jQuery AJAX] Time request completed at: ${new Date().toISOString()}`);
        });
}

// ========== TASK 2: FETCH API with Geocoding + Weather + Timeout ==========
async function searchCity(city) {
    if (!city || city.trim().length < 2) {
        showError("Please enter at least 2 characters for city name.");
        return false;
    }
    
    if (isSearching) {
        console.log("Search already in progress...");
        return false;
    }
    
    isSearching = true;
    hideError();
    generateSkeletonForecast();
    showSkeleton();
    document.getElementById("weather-display").classList.remove("is-hidden");
    
    if (abortController) {
        abortController.abort();
    }
    
    abortController = new AbortController();
    
    const timeoutId = setTimeout(() => {
        if (abortController) {
            abortController.abort();
            showError("Request timed out after 10 seconds. Please try again.");
            isSearching = false;
        }
    }, 10000);
    
    try {
        const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`;
        const geoResponse = await fetch(geoUrl, { signal: abortController.signal });
        
        if (!geoResponse.ok) {
            throw new Error(`HTTP ${geoResponse.status}: Geocoding API error`);
        }
        
        const geoData = await geoResponse.json();
        
        if (!geoData.results || geoData.results.length === 0) {
            showError(`City "${city}" not found. Please check spelling.`);
            isSearching = false;
            clearTimeout(timeoutId);
            return false;
        }
        
        const location = geoData.results[0];
        const lat = location.latitude;
        const lon = location.longitude;
        const cityName = location.name;
        
        saveRecentSearch(cityName);
        
        const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&hourly=relativehumidity_2m,windspeed_10m&daily=weathercode,temperature_2m_max,temperature_2m_min&timezone=auto`;
        
        const weatherResponse = await fetch(weatherUrl, { signal: abortController.signal });
        
        if (!weatherResponse.ok) {
            throw new Error(`HTTP ${weatherResponse.status}: Weather API error`);
        }
        
        const weatherData = await weatherResponse.json();
        
        clearTimeout(timeoutId);
        displayWeatherData(weatherData, cityName, lat, lon);
        
    } catch (error) {
        clearTimeout(timeoutId);
        if (error.name === 'AbortError') {
            if (!document.getElementById("error-banner").classList.contains("is-hidden")) {
                // Already showing timeout error
            } else {
                showError("Request was cancelled. Please try again.");
            }
        } else {
            console.error("Fetch error:", error);
            showError(`Network error: ${error.message}. Check your connection.`);
        }
        isSearching = false;
        return false;
    }
    
    isSearching = false;
    return true;
}

// ========== TASK 4: DEBOUNCE (500ms) ==========
let debounceTimer;

function performSearch() {
    const cityInput = document.getElementById("city-input");
    const city = cityInput.value.trim();
    
    if (debounceTimer) {
        clearTimeout(debounceTimer);
    }
    
    debounceTimer = setTimeout(() => {
        searchCity(city);
    }, 500);
}

// ========== TEMPERATURE TOGGLE EVENT LISTENERS ==========
function setupTempToggle() {
    const celsiusBtn = document.getElementById("celsius-btn");
    const fahrenheitBtn = document.getElementById("fahrenheit-btn");
    
    celsiusBtn.addEventListener("click", () => {
        if (currentUnit === "celsius") return;
        currentUnit = "celsius";
        celsiusBtn.classList.add("active");
        fahrenheitBtn.classList.remove("active");
        if (currentWeatherData) {
            updateAllTemperatures();
        }
    });
    
    fahrenheitBtn.addEventListener("click", () => {
        if (currentUnit === "fahrenheit") return;
        currentUnit = "fahrenheit";
        fahrenheitBtn.classList.add("active");
        celsiusBtn.classList.remove("active");
        if (currentWeatherData) {
            updateAllTemperatures();
        }
    });
}

// ========== RETRY BUTTON ==========
function setupRetry() {
    document.getElementById("retry-btn").addEventListener("click", () => {
        const city = document.getElementById("city-input").value.trim();
        if (city) {
            searchCity(city);
        }
    });
}

// ========== INITIALIZATION ==========
function init() {
    loadRecentSearches();
    setupTempToggle();
    setupRetry();
    
    const searchBtn = document.getElementById("search-btn");
    const cityInput = document.getElementById("city-input");
    
    searchBtn.addEventListener("click", performSearch);
    cityInput.addEventListener("keypress", (e) => {
        if (e.key === "Enter") {
            performSearch();
        }
    });
    
    setTimeout(() => {
        if (recentSearches.length > 0) {
            document.getElementById("city-input").value = recentSearches[0];
            searchCity(recentSearches[0]);
        } else {
            searchCity("London");
        }
    }, 100);
}

init();