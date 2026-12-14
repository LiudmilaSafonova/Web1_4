const weather = document.createElement('main');
weather.className = 'weather';

const heading = document.createElement('h1');
heading.textContent = 'Прогноз погоды';

const favoritesButton = document.createElement('button');
favoritesButton.className = 'favorites-button';
favoritesButton.type = 'button';
favoritesButton.textContent = 'Избранное';
favoritesButton.setAttribute('aria-controls', 'favorites-panel');
favoritesButton.setAttribute('aria-expanded', 'false');

const weatherHeader = document.createElement('header');
weatherHeader.className = 'weather-header';
weatherHeader.append(heading, favoritesButton);

const favoritesPanel = document.createElement('section');
favoritesPanel.id = 'favorites-panel';
favoritesPanel.className = 'favorites-panel';
favoritesPanel.setAttribute('aria-label', 'Избранные города');
favoritesPanel.hidden = true;

const favoritesEmpty = document.createElement('p');
favoritesEmpty.textContent = 'Пока нет избранных городов.';

const favoritesList = document.createElement('ul');
favoritesPanel.append(favoritesEmpty, favoritesList);

const locationInput = document.createElement('input');
locationInput.id = 'location';
locationInput.name = 'location';
locationInput.type = 'text';
locationInput.placeholder = 'Например, Санкт-Петербург';
locationInput.setAttribute('list', 'city-options');
locationInput.setAttribute('aria-describedby', 'location-error');

const locationLabel = document.createElement('label');
locationLabel.htmlFor = locationInput.id;
locationLabel.textContent = 'Указать локацию';

const cityOptions = document.createElement('datalist');
cityOptions.id = 'city-options';

const locationError = document.createElement('p');
locationError.id = 'location-error';
locationError.className = 'location-error';
locationError.setAttribute('role', 'status');

const refreshButton = document.createElement('button');
refreshButton.className = 'refresh-button';
refreshButton.type = 'button';
refreshButton.textContent = '↻';
refreshButton.title = 'Обновить прогноз';
refreshButton.setAttribute('aria-label', 'Обновить прогноз');
refreshButton.disabled = true;

const favoriteButton = document.createElement('button');
favoriteButton.className = 'favorite-button';
favoriteButton.type = 'button';
favoriteButton.setAttribute('aria-label', 'Избранный город');

const locationControls = document.createElement('div');
locationControls.className = 'location-controls';
locationControls.append(refreshButton, locationInput, favoriteButton);

const forecastStatus = document.createElement('output');
forecastStatus.className = 'forecast-status';

const currentWeather = document.createElement('section');
currentWeather.className = 'current-weather';
currentWeather.hidden = true;

const currentHeading = document.createElement('h2');
const currentTemperatureDisplay = document.createElement('strong');
currentTemperatureDisplay.className = 'current-temperature';
const currentTemperatureValue = document.createElement('span');
const currentTemperatureUnit = document.createElement('span');
currentTemperatureUnit.className = 'temperature-unit';
currentTemperatureUnit.textContent = '°C';
currentTemperatureDisplay.append(currentTemperatureValue, currentTemperatureUnit);

const currentConditionText = document.createElement('p');
currentWeather.append(currentHeading, currentTemperatureDisplay, currentConditionText);

const forecastList = document.createElement('ul');
forecastList.className = 'forecast-list';
forecastList.setAttribute('aria-label', 'Прогноз по дням');

const forecastPeriods = [
    { field: 'daytime', label: 'Днём' },
    { field: 'nighttime', label: 'Ночью' }
];
const forecastHeadings = document.createElement('li');
forecastHeadings.className = 'forecast-headings';
forecastHeadings.setAttribute('aria-hidden', 'true');

for (const { label } of forecastPeriods) {
    const columnHeading = document.createElement('span');
    columnHeading.textContent = label;
    forecastHeadings.append(columnHeading);
}

const dateFormat = new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    timeZone: 'UTC'
});
const weekdayFormat = new Intl.DateTimeFormat('ru-RU', { weekday: 'long', timeZone: 'UTC' });

let matchingCities = null;
let searchTimer;
let searchController;
let forecastController = null;
let forecastLocation = loadSavedLocation();
const favoriteCities = new Map(loadFavoriteCities().map((city) => [getCityKey(city), city]));

function getCityKey({ id, latitude, longitude }) {
    return Number.isInteger(id) ? id : `${latitude},${longitude}`;
}

function getLocationInputValue({ label, locality, latitude, longitude }) {
    return label || (typeof locality === 'string' && locality) ||
        `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
}

function updateFavoriteButton() {
    const hasCity = Boolean(forecastLocation?.label);
    const isFavorite = hasCity && favoriteCities.has(getCityKey(forecastLocation));
    favoriteButton.disabled = !hasCity;
    favoriteButton.textContent = isFavorite ? '★' : '☆';
    favoriteButton.title = isFavorite ? 'Убрать из избранного' : 'Добавить в избранное';
    favoriteButton.setAttribute('aria-pressed', String(isFavorite));
}

function setFavoritesOpen(open) {
    favoritesPanel.hidden = !open;
    favoritesButton.setAttribute('aria-expanded', String(open));
}

function renderFavorites() {
    favoritesEmpty.hidden = favoriteCities.size > 0;
    favoritesList.replaceChildren();

    for (const city of favoriteCities.values()) {
        const item = document.createElement('li');
        const cityButton = document.createElement('button');
        cityButton.type = 'button';
        cityButton.textContent = city.label;
        cityButton.addEventListener('click', () => {
            clearLocationResults();
            matchingCities = null;
            cityOptions.replaceChildren();
            locationInput.value = city.label;
            setFavoritesOpen(false);
            favoritesButton.focus();
            showForecast(city);
        });
        item.append(cityButton);
        favoritesList.append(item);
    }
}

favoritesButton.addEventListener('click', () => setFavoritesOpen(favoritesPanel.hidden));

favoriteButton.addEventListener('click', () => {
    if (!forecastLocation?.label) {
        return;
    }

    const key = getCityKey(forecastLocation);
    if (favoriteCities.has(key)) {
        favoriteCities.delete(key);
    } else {
        favoriteCities.set(key, forecastLocation);
    }
    saveFavoriteCities([...favoriteCities.values()]);
    updateFavoriteButton();
    renderFavorites();
});

function formatTemperature(value) {
    return Number.isFinite(value) ? `${Math.round(value)}°` : '—';
}

function createForecastCard(day, index) {
    const card = document.createElement('li');
    card.className = 'forecast-card';

    const date = new Date(day.date);
    const header = document.createElement('div');
    header.className = 'forecast-date';

    const dateLabel = document.createElement('time');
    dateLabel.dateTime = day.date;
    dateLabel.textContent = dateFormat.format(date);

    const title = document.createElement('span');
    title.textContent = ['Сегодня', 'Завтра'][index] ?? weekdayFormat.format(date);
    header.append(dateLabel, title);
    card.append(header);

    for (const { field, label } of forecastPeriods) {
        const period = document.createElement('div');
        period.className = 'forecast-period';
        const periodLabel = document.createElement('span');
        periodLabel.textContent = label;
        const temperature = document.createElement('strong');
        temperature.textContent = formatTemperature(day[field]);
        period.append(periodLabel, temperature);
        card.append(period);
    }

    const weatherIcon = document.createElement('span');
    weatherIcon.className = 'forecast-icon';
    weatherIcon.textContent = day.condition.icon;
    weatherIcon.title = day.condition.description;
    weatherIcon.setAttribute('role', 'img');
    weatherIcon.setAttribute('aria-label', day.condition.description);
    card.append(weatherIcon);

    return card;
}

async function showForecast(location) {
    if (forecastController) {
        return;
    }

    if (forecastLocation !== location) {
        forecastLocation = location;
        saveLocation(location);
        updateFavoriteButton();
    }
    const controller = new AbortController();
    forecastController = controller;
    const { signal } = controller;
    refreshButton.disabled = true;
    forecastStatus.textContent = 'Загружаем прогноз…';

    try {
        const { currentTemperature, currentCondition, days } = await fetchForecast(location, signal);
        if (!signal.aborted) {
            forecastList.replaceChildren(forecastHeadings, ...days.map(createForecastCard));
            currentHeading.textContent = `${location.name} · Сейчас`;
            currentTemperatureValue.textContent = String(Math.round(currentTemperature));
            currentConditionText.textContent = currentCondition;
            currentWeather.hidden = false;
            forecastStatus.textContent = '';
        }
    } catch {
        if (!signal.aborted) {
            forecastStatus.textContent = currentWeather.hidden
                ? 'Не удалось загрузить прогноз.'
                : 'Не удалось обновить прогноз.';
        }
    } finally {
        if (forecastController === controller) {
            forecastController = null;
            refreshButton.disabled = false;
        }
    }
}

refreshButton.addEventListener('click', () => {
    if (forecastLocation) {
        showForecast(forecastLocation);
    }
});

function validateLocation() {
    const name = locationInput.value.trim().toLowerCase();
    if (!name || (name.length >= 2 && matchingCities === null)) {
        return;
    }

    const exactNames = matchingCities?.filter((city) => city.name.toLowerCase() === name);
    const selected = matchingCities?.find((city) => city.label.toLowerCase() === name);
    const city = selected ?? (exactNames?.length === 1 ? exactNames[0] : undefined);

    locationError.textContent = city ? '' : 'Выберите город из списка.';
    locationInput.setAttribute('aria-invalid', String(!city));

    if (city && (city !== forecastLocation || currentWeather.hidden)) {
        showForecast(city);
    }
}

function clearLocationResults() {
    clearTimeout(searchTimer);
    searchController?.abort();
    forecastController?.abort();
    forecastController = null;
    forecastLocation = null;
    refreshButton.disabled = true;
    updateFavoriteButton();

    locationError.textContent = '';
    locationInput.removeAttribute('aria-invalid');
    forecastStatus.textContent = '';
    currentWeather.hidden = true;
    forecastList.replaceChildren();
}

locationInput.addEventListener('blur', validateLocation);

locationInput.addEventListener('input', () => {
    clearLocationResults();

    const name = locationInput.value.trim();
    const selected = matchingCities?.find((city) => city.label === name);
    if (selected) {
        showForecast(selected);
        return;
    }

    matchingCities = null;
    cityOptions.replaceChildren();
    if (name.length < 2) {
        return;
    }

    searchController = new AbortController();
    const signal = searchController.signal;
    searchTimer = setTimeout(async () => {
        try {
            const cities = await searchCities(name, signal);
            if (signal.aborted) {
                return;
            }

            matchingCities = cities;
            const options = cities.map((city) => {
                const option = document.createElement('option');
                option.value = city.label;
                return option;
            });
            cityOptions.replaceChildren(...options);

            if (document.activeElement !== locationInput) {
                validateLocation();
            }
        } catch {
            if (!signal.aborted) {
                locationError.textContent = 'Не удалось загрузить список городов. Попробуйте ещё раз.';
            }
        }
    }, 300);
});

async function showLocationPopup(coords) {
    const location = {
        name: 'Текущее местоположение',
        latitude: coords.latitude,
        longitude: coords.longitude
    };

    const popup = document.createElement('section');
    popup.className = 'location-popup';
    popup.setAttribute('popover', 'auto');
    popup.setAttribute('role', 'dialog');
    popup.setAttribute('aria-labelledby', 'geolocation-heading');
    popup.setAttribute('aria-describedby', 'geolocation-status');

    const title = document.createElement('h2');
    title.id = 'geolocation-heading';
    title.textContent = 'Ваше местоположение';

    const message = document.createElement('p');
    message.id = 'geolocation-status';
    message.setAttribute('role', 'status');
    const latitude = coords.latitude.toFixed(4);
    const longitude = coords.longitude.toFixed(4);
    message.textContent = `Широта ${latitude}°, долгота ${longitude}°.`;

    const confirmButton = document.createElement('button');
    confirmButton.type = 'button';
    confirmButton.textContent = 'Да';
    confirmButton.addEventListener('click', () => {
        popup.remove();
        clearLocationResults();
        matchingCities = null;
        cityOptions.replaceChildren();
        locationInput.value = getLocationInputValue(location);
        showForecast(location);
    });

    const closeButton = document.createElement('button');
    closeButton.type = 'button';
    closeButton.textContent = 'Закрыть';
    closeButton.addEventListener('click', () => popup.remove());

    const actions = document.createElement('div');
    actions.className = 'location-popup-actions';
    actions.append(confirmButton, closeButton);

    popup.append(title, message, actions);
    document.body.append(popup);
    popup.showPopover?.();

    try {
        const locality = await findLocality(coords);
        if (typeof locality === 'string' && locality.trim()) {
            location.locality = locality.trim();
            message.textContent = location.locality;
            if (forecastLocation === location) {
                locationInput.value = getLocationInputValue(location);
                saveLocation(location);
            }
        }
    } catch {
        // Если название недоступно, в окошке остаются координаты.
    }
}

async function showCurrentLocation() {
    if (!window.isSecureContext) {
        locationError.textContent = 'Геолокация доступна через HTTPS или localhost. Можно указать город вручную.';
        return;
    }

    if (!navigator.geolocation) {
        locationError.textContent = 'Геолокация недоступна. Укажите город вручную.';
        return;
    }

    let position;
    try {
        position = await getCurrentLocation();
    } catch (error) {
        if (!locationInput.value.trim()) {
            locationError.textContent = error.code === 1
                ? 'Доступ к геолокации отклонён. Укажите город вручную.'
                : 'Не удалось определить местоположение. Укажите город вручную.';
        }
        return;
    }

    showLocationPopup(position.coords);
}

updateFavoriteButton();
renderFavorites();
weather.append(weatherHeader, favoritesPanel, locationLabel, locationControls, cityOptions, locationError,
    forecastStatus, currentWeather, forecastList);
document.body.append(weather);

if (forecastLocation) {
    locationInput.value = getLocationInputValue(forecastLocation);
    showForecast(forecastLocation);
} else {
    showCurrentLocation();
}
