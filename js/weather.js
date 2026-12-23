// js/weather.js

const DEFAULT_PLACE = {
    name: "Port Chester, New York",
    latitude: 41.0018,
    longitude: -73.6657,
    timezone: "America/New_York"
};

function getWeatherLabel(code) {
    const map = {
        0: "Clear Sky",
        1: "Mainly Clear",
        2: "Partly Cloudy",
        3: "Overcast",
        45: "Foggy",
        48: "Icy Fog",
        51: "Light Drizzle",
        53: "Drizzle",
        55: "Heavy Drizzle",
        61: "Light Rain",
        63: "Rain",
        65: "Heavy Rain",
        71: "Light Snow",
        73: "Snow",
        75: "Heavy Snow",
        80: "Rain Showers",
        95: "Thunderstorm"
    };
    return map[code] || "Mixed Conditions";
}

function formatPlaceTitle(place) {
    if (place.admin1 && place.country_code === "US") {
        return `${place.name}, ${place.admin1}`;
    }
    return place.admin1
        ? `${place.name}, ${place.admin1}`
        : `${place.name}, ${place.country}`;
}

function formatPlaceSub(place) {
    const parts = [];
    if (place.admin2) parts.push(place.admin2);
    if (place.country) parts.push(place.country);
    return parts.join(" · ");
}

function getSavedPlace() {
    try {
        const raw = localStorage.getItem("fitcheck_place");
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed.latitude === "number" && typeof parsed.longitude === "number") {
                return {
                    ...DEFAULT_PLACE,
                    ...parsed,
                    timezone: parsed.timezone || DEFAULT_PLACE.timezone
                };
            }
        }
    } catch (err) {
        console.warn("Could not read saved place:", err);
    }
    return DEFAULT_PLACE;
}

function editDistance(a, b) {
    const s1 = a.toLowerCase();
    const s2 = b.toLowerCase();
    const dp = Array.from({ length: s1.length + 1 }, () =>
        new Array(s2.length + 1).fill(0)
    );
    for (let i = 0; i <= s1.length; i++) dp[i][0] = i;
    for (let j = 0; j <= s2.length; j++) dp[0][j] = j;

    for (let i = 1; i <= s1.length; i++) {
        for (let j = 1; j <= s2.length; j++) {
            const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
            dp[i][j] = Math.min(
                dp[i - 1][j] + 1,
                dp[i][j - 1] + 1,
                dp[i - 1][j - 1] + cost
            );
        }
    }
    return dp[s1.length][s2.length];
}

async function searchLocations(query) {
    const cleaned = query.trim();
    if (cleaned.length < 2) return { results: [], isSuggestion: false };

    const res = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cleaned)}&count=10&language=en&format=json`
    );
    const data = await res.json();

    if (data.results && data.results.length > 0) {
        return { results: data.results, isSuggestion: false };
    }

    const cityPart = cleaned.split(",")[0].trim();
    if (cityPart.length >= 3) {
        const prefixes = [cityPart.slice(0, 3), cityPart.slice(0, 2)];
        for (const prefix of prefixes) {
            const fallbackRes = await fetch(
                `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(prefix)}&count=25&language=en&format=json`
            );
            const fallbackData = await fallbackRes.json();
            if (fallbackData.results && fallbackData.results.length > 0) {
                const ranked = fallbackData.results
                    .map((item) => ({
                        ...item,
                        _dist: editDistance(cityPart, item.name)
                    }))
                    .sort((a, b) => a._dist - b._dist || (b.population || 0) - (a.population || 0))
                    .slice(0, 5);
                return { results: ranked, isSuggestion: true };
            }
        }
    }

    return { results: [], isSuggestion: false };
}

function isClockEnabled() {
    const saved = localStorage.getItem("fitcheck_show_clock");
    return saved === null ? true : saved === "true";
}

function updateClock(timeZone = DEFAULT_PLACE.timezone) {
    const clockEl = document.querySelector(".status-time");
    if (!clockEl) return;

    if (!isClockEnabled()) {
        clockEl.style.visibility = "hidden";
        return;
    }

    clockEl.style.visibility = "visible";

    try {
        clockEl.textContent = new Intl.DateTimeFormat("en-US", {
            timeZone,
            hour: "numeric",
            minute: "2-digit",
            hour12: true
        })
            .format(new Date())
            .replace(/\s?(AM|PM)$/i, "");
    } catch {
        const now = new Date();
        let hours = now.getHours();
        const minutes = String(now.getMinutes()).padStart(2, "0");
        hours = hours % 12 || 12;
        clockEl.textContent = `${hours}:${minutes}`;
    }
}

function syncOutfitDefaults() {
    const hatsToggle = document.getElementById("hats-toggle");
    const accToggle = document.getElementById("acc-toggle");

    if (hatsToggle) {
        hatsToggle.checked = localStorage.getItem("fitcheck_hats_default") === "true";
    }
    if (accToggle) {
        accToggle.checked = localStorage.getItem("fitcheck_acc_default") === "true";
    }
}

async function loadWeather() {
    const locationEl = document.querySelector(".location-value");
    const tempEl = document.querySelector(".temp-hero");
    const conditionEl = document.querySelector(".condition-text");
    const rangeEl = document.querySelector(".temp-range");
    const pillsEl = document.querySelector(".weather-pills");

    if (!locationEl || !tempEl) return;

    const place = getSavedPlace();
    const unit = localStorage.getItem("fitcheck_unit") || "F";
    const tempUnitParam = unit === "C" ? "celsius" : "fahrenheit";

    updateClock(place.timezone);
    locationEl.textContent = place.name;
    conditionEl.textContent = "Loading...";

    try {
        const weatherRes = await fetch(
            `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&temperature_unit=${tempUnitParam}&wind_speed_unit=mph&timezone=auto`
        );
        const data = await weatherRes.json();

        if (data.timezone && data.timezone !== place.timezone) {
            const updatedPlace = { ...place, timezone: data.timezone };
            localStorage.setItem("fitcheck_place", JSON.stringify(updatedPlace));
            updateClock(data.timezone);
        }

        const currentTemp = Math.round(data.current.temperature_2m);
        const highTemp = Math.round(data.daily.temperature_2m_max[0]);
        const lowTemp = Math.round(data.daily.temperature_2m_min[0]);
        const wind = Math.round(data.current.wind_speed_10m);
        const humidity = data.current.relative_humidity_2m;
        const rainChance = data.daily.precipitation_probability_max[0];
        const condition = getWeatherLabel(data.current.weather_code);

        locationEl.textContent = place.name;
        tempEl.textContent = `${currentTemp}°${unit}`;
        conditionEl.textContent = condition;
        rangeEl.textContent = `H: ${highTemp}°${unit}  L: ${lowTemp}°${unit}`;

        if (pillsEl) {
            pillsEl.innerHTML = `
        <span class="weather-pill">Wind: ${wind} mph</span>
        <span class="weather-pill">Humidity: ${humidity}%</span>
        <span class="weather-pill">Rain: ${rainChance}%</span>
      `;
        }
    } catch (err) {
        conditionEl.textContent = "Unable to load weather";
        console.error("Weather fetch error:", err);
    }
}

function initSettingsPage() {
    const input = document.getElementById("location-input");
    const dropdown = document.getElementById("location-dropdown");
    const saveBtn = document.querySelector(".settings-actions .primary-btn");
    const unitButtons = document.querySelectorAll(
        '[aria-label="Temperature units"] .seg-btn'
    );

    if (!input || !dropdown || !saveBtn) return;

    let selectedPlace = getSavedPlace();
    input.value = selectedPlace.name;

    const savedUnit = localStorage.getItem("fitcheck_unit") || "F";
    unitButtons.forEach((btn) => {
        btn.classList.toggle("is-active", btn.textContent.includes(savedUnit));
        btn.addEventListener("click", () => {
            unitButtons.forEach((b) => b.classList.remove("is-active"));
            btn.classList.add("is-active");
            const chosenUnit = btn.textContent.includes("C") ? "C" : "F";
            localStorage.setItem("fitcheck_unit", chosenUnit);
        });
    });

    const clockToggle = document.getElementById("status-time-toggle");
    if (clockToggle) {
        clockToggle.checked = isClockEnabled();
        clockToggle.addEventListener("change", () => {
            localStorage.setItem("fitcheck_show_clock", String(clockToggle.checked));
        });
    }

    const hatsDefault = document.getElementById("hats-default");
    if (hatsDefault) {
        hatsDefault.checked = localStorage.getItem("fitcheck_hats_default") === "true";
        hatsDefault.addEventListener("change", () => {
            localStorage.setItem("fitcheck_hats_default", String(hatsDefault.checked));
        });
    }

    const accDefault = document.getElementById("acc-default");
    if (accDefault) {
        accDefault.checked = localStorage.getItem("fitcheck_acc_default") === "true";
        accDefault.addEventListener("change", () => {
            localStorage.setItem("fitcheck_acc_default", String(accDefault.checked));
        });
    }

    function closeDropdown() {
        dropdown.hidden = true;
        dropdown.innerHTML = "";
    }

    function renderDropdown({ results, isSuggestion }) {
        dropdown.innerHTML = "";

        if (!results.length) {
            dropdown.innerHTML = `<li class="location-hint">No matching locations found</li>`;
            dropdown.hidden = false;
            return;
        }

        if (isSuggestion) {
            const hint = document.createElement("li");
            hint.className = "location-hint";
            hint.textContent = "Did you mean?";
            dropdown.appendChild(hint);
        }

        results.forEach((place) => {
            const li = document.createElement("li");
            li.className = "location-option";
            li.setAttribute("role", "option");
            li.tabIndex = 0;

            const title = formatPlaceTitle(place);
            const sub = formatPlaceSub(place);

            li.innerHTML = `
        <span class="location-option-title">${title}</span>
        <span class="location-option-sub">${sub}</span>
      `;

            const choose = () => {
                selectedPlace = {
                    name: title,
                    latitude: place.latitude,
                    longitude: place.longitude,
                    timezone: place.timezone || DEFAULT_PLACE.timezone
                };
                input.value = title;
                localStorage.setItem("fitcheck_place", JSON.stringify(selectedPlace));
                closeDropdown();
            };

            li.addEventListener("click", choose);
            li.addEventListener("keydown", (e) => {
                if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    choose();
                }
            });

            dropdown.appendChild(li);
        });

        dropdown.hidden = false;
    }

    let timer = null;
    input.addEventListener("input", () => {
        clearTimeout(timer);
        const val = input.value.trim();
        if (val.length < 2) {
            closeDropdown();
            return;
        }

        timer = setTimeout(async () => {
            try {
                const data = await searchLocations(val);
                renderDropdown(data);
            } catch (err) {
                console.error("Geocoding search error:", err);
            }
        }, 250);
    });

    document.addEventListener("click", (e) => {
        if (!e.target.closest(".location-picker")) {
            closeDropdown();
        }
    });

    saveBtn.addEventListener("click", async () => {
        const activeUnitBtn = document.querySelector(
            '[aria-label="Temperature units"] .seg-btn.is-active'
        );
        const chosenUnit =
            activeUnitBtn && activeUnitBtn.textContent.includes("C") ? "C" : "F";
        localStorage.setItem("fitcheck_unit", chosenUnit);

        if (clockToggle) {
            localStorage.setItem("fitcheck_show_clock", String(clockToggle.checked));
        }
        if (hatsDefault) {
            localStorage.setItem("fitcheck_hats_default", String(hatsDefault.checked));
        }
        if (accDefault) {
            localStorage.setItem("fitcheck_acc_default", String(accDefault.checked));
        }

        if (input.value.trim() && input.value.trim() !== selectedPlace.name) {
            const data = await searchLocations(input.value.trim());
            if (data.results.length > 0 && !data.isSuggestion) {
                const first = data.results[0];
                selectedPlace = {
                    name: formatPlaceTitle(first),
                    latitude: first.latitude,
                    longitude: first.longitude,
                    timezone: first.timezone || DEFAULT_PLACE.timezone
                };
                input.value = selectedPlace.name;
            } else if (data.isSuggestion) {
                renderDropdown(data);
                return;
            }
        }

        localStorage.setItem("fitcheck_place", JSON.stringify(selectedPlace));
        saveBtn.textContent = "Saved!";
        setTimeout(() => {
            saveBtn.textContent = "Save Changes";
        }, 1500);
    });
}

document.addEventListener("DOMContentLoaded", () => {
    const initialPlace = getSavedPlace();
    updateClock(initialPlace.timezone);
    setInterval(() => updateClock(getSavedPlace().timezone), 30000);
    loadWeather();
    syncOutfitDefaults();
    initSettingsPage();
});

window.addEventListener("pageshow", () => {
    loadWeather();
    syncOutfitDefaults();
});

window.addEventListener("storage", (e) => {
    if (e.key === "fitcheck_unit" || e.key === "fitcheck_place") {
        loadWeather();
    }
    if (e.key === "fitcheck_show_clock") {
        updateClock(getSavedPlace().timezone);
    }
    if (e.key === "fitcheck_hats_default" || e.key === "fitcheck_acc_default") {
        syncOutfitDefaults();
    }
});