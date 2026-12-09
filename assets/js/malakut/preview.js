import { calculateContext, civilDateInTimeZone, cssRGB, formatTime, sampleSky } from './solar-20260830.js';

// The preview always uses public city coordinates. A matching IANA zone is a suggestion.
const cities = [
  ['Melbourne', 'Australia/Melbourne', -37.814, 144.963, 19],
  ['Sydney', 'Australia/Sydney', -33.869, 151.209],
  ['Perth', 'Australia/Perth', -31.952, 115.861],
  ['Auckland', 'Pacific/Auckland', -36.849, 174.763],
  ['Tokyo', 'Asia/Tokyo', 35.676, 139.650],
  ['Seoul', 'Asia/Seoul', 37.566, 126.978],
  ['Beijing', 'Asia/Shanghai', 39.904, 116.407],
  ['Taipei', 'Asia/Taipei', 25.034, 121.565],
  ['Singapore', 'Asia/Singapore', 1.352, 103.820],
  ['Kuala Lumpur', 'Asia/Kuala_Lumpur', 3.139, 101.687],
  ['Jakarta', 'Asia/Jakarta', -6.175, 106.827],
  ['Dhaka', 'Asia/Dhaka', 23.810, 90.413],
  ['Delhi', 'Asia/Kolkata', 28.614, 77.209],
  ['Lahore', 'Asia/Karachi', 31.520, 74.359],
  ['Dubai', 'Asia/Dubai', 25.205, 55.271],
  ['Mecca', 'Asia/Riyadh', 21.389, 39.857],
  ['Istanbul', 'Europe/Istanbul', 41.008, 28.978],
  ['Cairo', 'Africa/Cairo', 30.044, 31.236],
  ['Cape Town', 'Africa/Johannesburg', -33.925, 18.424],
  ['Paris', 'Europe/Paris', 48.857, 2.352],
  ['Madrid', 'Europe/Madrid', 40.417, -3.704],
  ['Lisbon', 'Europe/Lisbon', 38.722, -9.139],
  ['London', 'Europe/London', 51.507, -0.128],
  ['New York', 'America/New_York', 40.713, -74.006],
  ['Toronto', 'America/Toronto', 43.653, -79.383],
  ['Los Angeles', 'America/Los_Angeles', 34.052, -118.244],
  ['Mexico City', 'America/Mexico_City', 19.433, -99.133],
  ['São Paulo', 'America/Sao_Paulo', -23.550, -46.633]
];

const stage = document.querySelector('[data-malakut-sky]');
const select = stage.querySelector('select');
const phase = stage.querySelector('[data-phase]');
const clock = stage.querySelector('[data-city-time]');
const localZone = new Intl.DateTimeFormat().resolvedOptions().timeZone;

for (const [name, zone] of cities) select.add(new Option(name, zone));
if (cities.some(([, zone]) => zone === localZone)) select.value = localZone;

/** Render the same three sky samples as the solar reference for the chosen city. */
function renderSky() {
  const [, timeZone, latitude, longitude, altitudeMetres] = cities[select.selectedIndex];
  const now = new Date();
  try {
    const { current, next } = calculateContext({
      dateISO: civilDateInTimeZone(now, timeZone), latitude, longitude, altitudeMetres, timeZone
    }, now);
    const progress = Math.min(1, Math.max(0, (now - current.date) / (next.date - current.date)));
    const imminent = Math.min(1, Math.max(0, 1 - (next.date - now) / 600_000));
    stage.style.setProperty('--sky-past', cssRGB(sampleSky(current.id, progress - .4)));
    stage.style.setProperty('--sky-now', cssRGB(sampleSky(current.id, progress)));
    stage.style.setProperty('--sky-next', cssRGB(sampleSky(current.id, progress + .12 + .28 * imminent)));
    stage.style.setProperty('--phase-progress', `${100 * progress}%`);
    if (phase.textContent !== current.phaseName) phase.textContent = current.phaseName;
    clock.textContent = formatTime(now, timeZone);
    clock.dateTime = now.toISOString();
  } catch {
    for (const property of ['--sky-past', '--sky-now', '--sky-next', '--phase-progress']) stage.style.removeProperty(property);
    phase.textContent = 'Solar preview unavailable';
    clock.textContent = '';
    clock.removeAttribute('datetime');
  }
}

select.addEventListener('change', renderSky);
renderSky();
stage.querySelector('.malakut-readout').hidden = false;
setInterval(() => { if (!document.hidden) renderSky(); }, 30_000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) renderSky(); });
