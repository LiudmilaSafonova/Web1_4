const weather = document.createElement('main');
weather.className = 'weather';

const heading = document.createElement('h1');
heading.textContent = 'Прогноз погоды';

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

const temperatureOutput = document.createElement('output');

let matchingCities = null;
let searchTimer;
let searchController;
let temperatureController = null;

async function showTemperature(city) {
    if (temperatureController) {
        return;
    }

    temperatureController = new AbortController();
    const signal = temperatureController.signal;
    temperatureOutput.textContent = 'Загружаем температуру…';

    try {
        const temperature = await fetchCurrentTemperature(city, signal);
        if (!signal.aborted) {
            temperatureOutput.textContent = `${city.name}: сейчас ${Math.round(temperature)} °C`;
        }
    } catch {
        if (!signal.aborted) {
            temperatureController = null;
            temperatureOutput.textContent = 'Не удалось загрузить температуру.';
        }
    }
}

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

    if (city) {
        showTemperature(city);
    }
}

locationInput.addEventListener('blur', validateLocation);

locationInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchController?.abort();
    temperatureController?.abort();
    temperatureController = null;

    locationError.textContent = '';
    locationInput.removeAttribute('aria-invalid');
    temperatureOutput.textContent = '';

    const name = locationInput.value.trim();
    const selected = matchingCities?.find((city) => city.label === name);
    if (selected) {
        showTemperature(selected);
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

weather.append(heading, locationLabel, locationInput, cityOptions, locationError, temperatureOutput);
document.body.append(weather);
