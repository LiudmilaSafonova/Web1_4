const weatherConditions = [
    { codes: [0], description: 'Ясно', icon: '☀️' },
    { codes: [1], description: 'Преимущественно ясно', icon: '🌤️' },
    { codes: [2], description: 'Переменная облачность', icon: '⛅' },
    { codes: [3], description: 'Облачно', icon: '☁️' },
    { codes: [45, 48], description: 'Туман', icon: '🌫️' },
    { codes: [51, 53, 55], description: 'Морось', icon: '🌦️' },
    { codes: [56, 57], description: 'Ледяная морось', icon: '🌧️' },
    { codes: [61, 63, 65], description: 'Дождь', icon: '🌧️' },
    { codes: [66, 67], description: 'Ледяной дождь', icon: '🌧️' },
    { codes: [71, 73, 75, 77], description: 'Снег', icon: '❄️' },
    { codes: [80, 81, 82], description: 'Ливень', icon: '🌧️' },
    { codes: [85, 86], description: 'Снегопад', icon: '🌨️' },
    { codes: [95, 97], description: 'Гроза', icon: '⛈️' },
    { codes: [96, 99], description: 'Гроза с градом', icon: '⛈️' }
];

const unknownWeatherCondition = { description: 'Погодные условия неизвестны', icon: '—' };

function getWeatherCondition(code) {
    return weatherConditions.find(({ codes }) => codes.includes(code)) ?? unknownWeatherCondition;
}

const locationStorageKey = 'web1_4.location';
const favoritesStorageKey = 'web1_4.favoriteCities';

function readStorage(key) {
    try {
        return JSON.parse(localStorage.getItem(key));
    } catch {
        return null;
    }
}

function writeStorage(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // Прогноз можно загрузить и при недоступном хранилище.
    }
}

function isValidLocation(location) {
    return typeof location?.name === 'string' && location.name.trim() !== '' &&
        (location.label === undefined || typeof location.label === 'string') &&
        Number.isFinite(location.latitude) && Math.abs(location.latitude) <= 90 &&
        Number.isFinite(location.longitude) && Math.abs(location.longitude) <= 180;
}

function loadSavedLocation() {
    const location = readStorage(locationStorageKey);
    if (!isValidLocation(location)) {
        return null;
    }
    if (location.name !== 'Текущее местоположение') {
        return location;
    }

    const { locality, latitude, longitude } = location;
    const name = typeof locality === 'string' ? locality.trim() : '';
    if (!name) {
        return null;
    }

    const updatedLocation = { name, latitude, longitude };
    saveLocation(updatedLocation);
    return updatedLocation;
}

function saveLocation(location) {
    writeStorage(locationStorageKey, location);
}

function loadFavoriteCities() {
    const cities = readStorage(favoritesStorageKey);
    if (!Array.isArray(cities)) {
        return [];
    }
    return cities.filter((city) => isValidLocation(city) && typeof city.label === 'string' && city.label.trim() !== '');
}

function saveFavoriteCities(cities) {
    writeStorage(favoritesStorageKey, cities);
}

function getCurrentLocation() {
    return new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 10000 });
    });
}

async function findLocality({ latitude, longitude }) {
    const url = new URL('https://api.bigdatacloud.net/data/reverse-geocode-client');
    url.search = new URLSearchParams({ latitude, longitude, localityLanguage: 'ru' });

    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) {
        throw new Error(`BigDataCloud HTTP ${response.status}`);
    }

    const { city, locality } = await response.json();
    const names = [city, locality].map((name) => typeof name === 'string' ? name.trim() : '');
    return names.find(Boolean) ?? null;
}

async function searchCities(name, signal) {
    const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
    url.search = new URLSearchParams({ name, language: 'ru', count: 8 });

    const response = await fetch(url, { signal });
    if (!response.ok) {
        throw new Error(`Open-Meteo HTTP ${response.status}`);
    }

    const data = await response.json();
    return (data.results ?? [])
        .filter((city) => city.feature_code?.startsWith('P'))
        .map((city) => {
            const region = city.admin1 === city.name ? '' : city.admin1;
            const label = [city.name, region, city.country].filter(Boolean).join(', ');
            return { id: city.id, name: city.name, latitude: city.latitude, longitude: city.longitude, label };
        });
}

async function fetchForecast({ latitude, longitude }, signal) {
    const forecastDays = 16;
    const url = new URL('https://api.open-meteo.com/v1/forecast');
    url.search = new URLSearchParams({
        latitude,
        longitude,
        current: 'temperature_2m,weather_code',
        hourly: 'temperature_2m,is_day',
        daily: 'weather_code',
        forecast_days: forecastDays,
        timezone: 'auto'
    });

    const response = await fetch(url, { signal, cache: 'no-store' });
    if (!response.ok) {
        throw new Error(`Open-Meteo HTTP ${response.status}`);
    }

    const { current, hourly, daily } = await response.json();
    const dailyWeatherCodes = new Map(
        (daily?.time ?? []).map((date, index) => [date, daily.weather_code?.[index]])
    );
    const days = new Map();

    for (const [index, time] of hourly.time.entries()) {
        const date = time.slice(0, 10);
        if (!days.has(date)) {
            const condition = getWeatherCondition(dailyWeatherCodes.get(date));
            days.set(date, { date, daytime: null, nighttime: null, condition });
        }

        const temperature = hourly.temperature_2m[index];
        if (!Number.isFinite(temperature)) {
            continue;
        }

        const day = days.get(date);
        if (hourly.is_day[index] === 1) {
            day.daytime = Math.max(day.daytime ?? temperature, temperature);
        } else if (hourly.is_day[index] === 0) {
            day.nighttime = Math.min(day.nighttime ?? temperature, temperature);
        }
    }

    const currentTemperature = current?.temperature_2m;
    const dailyForecast = Array.from(days.values());
    const lastAvailableDay = dailyForecast.findLastIndex(({ daytime, nighttime }) =>
        daytime !== null || nighttime !== null
    );
    if (!Number.isFinite(currentTemperature) || lastAvailableDay === -1) {
        throw new Error('Open-Meteo не вернул данные прогноза.');
    }

    const currentCondition = getWeatherCondition(current.weather_code).description;
    return { currentTemperature, currentCondition, days: dailyForecast.slice(0, lastAvailableDay + 1) };
}
