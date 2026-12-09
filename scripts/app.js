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

weather.append(heading, locationLabel, locationInput, cityOptions);
document.body.append(weather);
