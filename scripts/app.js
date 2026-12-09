const weather = document.createElement('main');
weather.className = 'weather';

const heading = document.createElement('h1');
heading.textContent = 'Прогноз погоды';

const locationInput = document.createElement('input');
locationInput.id = 'location';
locationInput.name = 'location';
locationInput.type = 'text';
locationInput.placeholder = 'Например, Санкт-Петербург';

const locationLabel = document.createElement('label');
locationLabel.htmlFor = locationInput.id;
locationLabel.textContent = 'Указать локацию';

weather.append(heading, locationLabel, locationInput);
document.body.append(weather);
