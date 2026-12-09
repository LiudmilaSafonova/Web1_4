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

async function fetchCurrentTemperature({ latitude, longitude }, signal) {
    const url = new URL('https://api.open-meteo.com/v1/forecast');
    url.search = new URLSearchParams({ latitude, longitude, current: 'temperature_2m' });

    const response = await fetch(url, { signal });
    if (!response.ok) {
        throw new Error(`Open-Meteo HTTP ${response.status}`);
    }

    const data = await response.json();
    const temperature = data.current?.temperature_2m;
    if (!Number.isFinite(temperature)) {
        throw new Error('В ответе Open-Meteo нет температуры.');
    }

    return temperature;
}
