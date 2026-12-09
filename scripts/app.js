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

for (const city of cities) {
    const option = document.createElement('option');
    option.value = city.name;
    cityOptions.append(option);
}

const locationError = document.createElement('p');
locationError.id = 'location-error';
locationError.className = 'location-error';
locationError.setAttribute('role', 'status');

locationInput.addEventListener('blur', () => {
    const name = locationInput.value.trim().toLowerCase();
    const invalid = name !== '' && !cities.some((city) => city.name.toLowerCase() === name);

    locationError.textContent = invalid ? 'Этого города нет в списке.' : '';
    locationInput.setAttribute('aria-invalid', String(invalid));
});

locationInput.addEventListener('input', () => {
    locationError.textContent = '';
    locationInput.removeAttribute('aria-invalid');
});

weather.append(heading, locationLabel, locationInput, cityOptions, locationError);
document.body.append(weather);
