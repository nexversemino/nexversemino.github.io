const names = Object.freeze({
  auto: 'proměnlivé počasí', clear: 'jasno', cloudy: 'zataženo', rain: 'déšť',
  fog: 'mlha', storm: 'bouřka', snow: 'sněžení', unavailable: 'data nedostupná',
});
const numbers = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 1 });
const times = new Intl.DateTimeFormat('cs-CZ', { timeZone: 'Europe/Prague', hour: '2-digit', minute: '2-digit' });

export function weatherName(weather) {
  const valid = value => typeof value === 'string' && Object.hasOwn(names, value);
  const key = [weather?.name, weather?.kind, weather?.mode].find(valid);
  return key ? names[key] : '';
}

export function localWeatherSummary(weather, now = Date.now()) {
  if (!weather || typeof weather !== 'object') return null;
  const station = weather.source === 'ČHMÚ' && weather.station === 'Varnsdorf';
  const observed = ['user_report', 'user_report_and_station'].includes(weather.snow_cover_source);
  if (!station && !observed && weather.name !== 'unavailable') return null;
  const observedMs = typeof weather.observed_at === 'number' ? weather.observed_at * 1000 : 0;
  const recent = station && Number.isFinite(observedMs) && observedMs > 0 && observedMs <= now && now - observedMs <= 10800000;
  if (!recent) {
    return {
      line: observed ? 'Krásná Lípa · sníh podle místního hlášení' : 'Krásná Lípa · čekáme na měření',
      source: false,
      stamp: '',
    };
  }
  const label = weatherName(weather);
  const estimated = weather.phase_estimated === true || ['clear', 'cloudy'].includes(weather.name);
  const temperature = typeof weather.temperature_c === 'number' && Number.isFinite(weather.temperature_c)
    && weather.temperature_c >= -70 && weather.temperature_c <= 60 ? numbers.format(weather.temperature_c) + ' °C' : '';
  return {
    line: ['Krásná Lípa', label ? label + (estimated ? ' (odhad)' : '') : '', temperature].filter(Boolean).join(' · '),
    source: true,
    stamp: 'měření ' + times.format(observedMs),
  };
}
