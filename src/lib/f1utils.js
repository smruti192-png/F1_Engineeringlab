// Formatting + small data helpers for F1 telemetry.

export function formatLapTime(seconds) {
  if (seconds == null || isNaN(seconds)) return '—';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

export function formatSeconds(seconds) {
  return formatLapTime(seconds);
}

export function formatElapsed(seconds) {
  return formatLapTime(seconds);
}

export function formatRaceGap(value, position) {
  if (position === 1 || value == null || value === '') return '--';
  if (typeof value === 'number' && Number.isFinite(value)) return `+${value.toFixed(3)}`;
  const text = String(value).trim();
  if (!text) return '--';
  if (/lap/i.test(text)) return text.replace(/^\+?\s*/, '+').replace(/LAPS?/i, 'Lap');
  return text.startsWith('+') ? text : `+${text}`;
}

// OpenF1 supplies mostly alpha-3 values, plus BRN/KSA. Values returned by this
// resolver are always standard ISO 3166-1 alpha-2 codes.
const COUNTRY_TO_ISO_ALPHA2 = Object.freeze({
  AUSTRALIA: 'AU', AUS: 'AU', AU: 'AU',
  BAHRAIN: 'BH', BHR: 'BH', BRN: 'BH', BH: 'BH',
  CHINA: 'CN', CHN: 'CN', CN: 'CN',
  JAPAN: 'JP', JPN: 'JP', JP: 'JP',
  UNITEDSTATES: 'US', USA: 'US', US: 'US',
  CANADA: 'CA', CAN: 'CA', CA: 'CA',
  MONACO: 'MC', MON: 'MC', MCO: 'MC', MC: 'MC',
  SPAIN: 'ES', ESP: 'ES', ES: 'ES',
  AUSTRIA: 'AT', AUT: 'AT', AT: 'AT',
  UNITEDKINGDOM: 'GB', GREATBRITAIN: 'GB', GBR: 'GB', UK: 'GB', GB: 'GB',
  BELGIUM: 'BE', BEL: 'BE', BE: 'BE',
  AZERBAIJAN: 'AZ', AZE: 'AZ', AZ: 'AZ',
  HUNGARY: 'HU', HUN: 'HU', HU: 'HU',
  NETHERLANDS: 'NL', NED: 'NL', NL: 'NL',
  ITALY: 'IT', ITA: 'IT', IT: 'IT',
  SINGAPORE: 'SG', SGP: 'SG', SG: 'SG',
  MEXICO: 'MX', MEX: 'MX', MX: 'MX',
  BRAZIL: 'BR', BRA: 'BR', BR: 'BR',
  QATAR: 'QA', QAT: 'QA', QA: 'QA',
  SAUDIARABIA: 'SA', SAU: 'SA', KSA: 'SA', SA: 'SA',
  UNITEDARABEMIRATES: 'AE', UAE: 'AE', ARE: 'AE', AE: 'AE',
});

function normalizeCountry(value) {
  return String(value || '').trim().toUpperCase().replace(/[^A-Z]/g, '');
}

export function countryFlag(country) {
  const countryName = typeof country === 'object' ? country?.countryName : null;
  const countryCode = typeof country === 'object' ? country?.countryCode : country;
  // Prefer the human-readable country name so bad region codes can never win.
  return COUNTRY_TO_ISO_ALPHA2[normalizeCountry(countryName)]
    || COUNTRY_TO_ISO_ALPHA2[normalizeCountry(countryCode)]
    || '';
}

export function countryFlagUrl(country) {
  const alpha2 = countryFlag(country).toLowerCase();
  return alpha2 ? `https://flagcdn.com/${alpha2}.svg` : '';
}

export function driverResultStatus(result) {
  if (result?.dsq) return 'DSQ';
  if (result?.dns) return 'DNS';
  if (result?.dnf) return 'DNF';
  return '';
}

export function raceRound(selectedSession, allSessions = []) {
  if (selectedSession?.round != null) return Number(selectedSession.round);
  const races = [...new Map((allSessions || [])
    .filter((item) => item.session_name === 'Race' || item.session_type === 'Race')
    .map((item) => [item.meeting_key, item])).values()]
    .sort((a, b) => new Date(a.date_start) - new Date(b.date_start));
  const index = races.findIndex((item) => item.meeting_key === selectedSession?.meeting_key);
  return index >= 0 ? index + 1 : null;
}

export function lapSignificance(lap, allLaps = []) {
  if (!lap) return { marker: '—', label: 'Routine' };
  const timed = allLaps.filter((item) => item.lap_duration != null).map((item) => item.lap_duration);
  const average = mean(timed);
  const unusual = average != null && lap.lap_duration != null && lap.lap_duration > average * 1.08;
  const pit = lap.is_pit_in_lap || lap.is_pit_out_lap;
  if (pit && unusual) return { marker: '•••', label: 'Major' };
  if (pit || unusual) return { marker: '••', label: 'Action' };
  if (lap.duration_sector_1 == null || lap.duration_sector_2 == null || lap.duration_sector_3 == null) {
    return { marker: '•', label: 'Notable' };
  }
  return { marker: '—', label: 'Routine' };
}

export function formatDelta(seconds) {
  if (seconds == null || isNaN(seconds)) return '—';
  const sign = seconds > 0 ? '+' : '';
  return `${sign}${seconds.toFixed(3)}s`;
}

export function driverLabel(driver) {
  if (!driver) return '—';
  return driver.name_acronym || driver.full_name || `#${driver.driver_number}`;
}

export function driverTeamColor(driver, fallback = 'hsl(var(--muted-foreground))') {
  const colour = driver?.team_colour;
  return colour != null && String(colour).trim()
    ? `#${String(colour).replace(/^#/, '')}`
    : fallback;
}

export function driverFullName(driver) {
  if (!driver) return '—';
  return driver.full_name || driver.name_acronym || `#${driver.driver_number}`;
}

// DRS interpretation per OpenF1/FastF1 mapping.
export function drsLabel(v) {
  if (v >= 10) return 'ON';
  if (v === 8) return 'ELIGIBLE';
  return 'OFF';
}

export function compoundColor(compound) {
  switch ((compound || '').toLowerCase()) {
    case 'soft': return '#ef4444';
    case 'medium': return '#facc15';
    case 'hard': return '#e5e7eb';
    case 'intermediate': return '#22c55e';
    case 'wet': return '#3b82f6';
    default: return '#6b7280';
  }
}

// Linear interpolation of a metric at time t on a sorted-by-t series.
function interpolate(series, t, key) {
  if (!series.length) return null;
  if (t <= series[0].t) return series[0][key];
  const last = series[series.length - 1];
  if (t >= last.t) return last[key];
  for (let i = 0; i < series.length - 1; i++) {
    if (series[i].t <= t && series[i + 1].t >= t) {
      const span = series[i + 1].t - series[i].t;
      const frac = span > 0 ? (t - series[i].t) / span : 0;
      const a = series[i][key];
      const b = series[i + 1][key];
      if (a == null || b == null) return a ?? b ?? null;
      return a + (b - a) * frac;
    }
  }
  return null;
}

// Resample two telemetry series onto a common time grid so they can be overlaid.
// Returns array of { t, [key+A], [key+B] } for each metric in `metrics`.
export function mergeSeries(seriesA, seriesB, metrics, tMax, step = 0.25) {
  const out = [];
  for (let t = 0; t <= tMax; t += step) {
    const point = { t: +t.toFixed(3) };
    for (const m of metrics) {
      point[`${m}A`] = interpolate(seriesA, t, m);
      point[`${m}B`] = interpolate(seriesB, t, m);
    }
    out.push(point);
  }
  return out;
}

export function mean(arr) {
  const vals = arr.filter((v) => v != null && !isNaN(v));
  if (!vals.length) return null;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

export function maxVal(arr) {
  const vals = arr.filter((v) => v != null && !isNaN(v));
  if (!vals.length) return null;
  return Math.max(...vals);
}

// Race summary from lightweight lap data (no car telemetry needed).
export function summarizeRace(laps) {
  const list = laps || [];
  const timed = list.filter((l) => l.lap_duration != null);
  const totalLaps = list.length ? Math.max(...list.map((l) => l.lap_number || 0)) : 0;
  if (!timed.length) return { totalLaps, bestLap: null, avgLap: null };
  const bestLap = Math.min(...timed.map((l) => l.lap_duration));
  const avgLap = mean(timed.map((l) => l.lap_duration));
  return { totalLaps, bestLap, avgLap };
}

// Qualifying laps with enough timing data to represent a completed flying lap.
export function qualifyingFlyingLaps(laps) {
  return (laps || []).filter((lap) => (
    Number.isFinite(lap.lap_duration)
    && lap.lap_duration > 0
    && lap.is_pit_out_lap === false
    && [lap.duration_sector_1, lap.duration_sector_2, lap.duration_sector_3].every((duration) => Number.isFinite(duration) && duration > 0)
  ));
}

// Fastest single sector times across the whole session.
export function fastestSectors(laps) {
  const list = laps || [];
  const best = { s1: null, s2: null, s3: null };
  for (const l of list) {
    if (l.duration_sector_1 != null && (best.s1 == null || l.duration_sector_1 < best.s1)) best.s1 = l.duration_sector_1;
    if (l.duration_sector_2 != null && (best.s2 == null || l.duration_sector_2 < best.s2)) best.s2 = l.duration_sector_2;
    if (l.duration_sector_3 != null && (best.s3 == null || l.duration_sector_3 < best.s3)) best.s3 = l.duration_sector_3;
  }
  return best;
}

// Speed-trap readings ranked descending.
export function speedTrapRanking(laps) {
  return (laps || [])
    .filter((l) => l.st_speed != null)
    .sort((a, b) => b.st_speed - a.st_speed);
}

// Build per-lap position for each driver from position records + laps.
// Returns { data: [{ lap, [driverNumber]: position, ... }], drivers: [driverNumber] }.
export function buildPositionProgression(positions, laps) {
  if (!Array.isArray(positions) || !Array.isArray(laps) || !positions.length || !laps.length) return { data: [], drivers: [] };
  const byDriver = new Map();
  for (const p of positions) {
    if (!p || p.driver_number == null || !Number.isFinite(Number(p.position)) || !p.date) continue;
    const driverNumber = Number(p.driver_number);
    if (!byDriver.has(driverNumber)) byDriver.set(driverNumber, []);
    byDriver.get(driverNumber).push({ ...p, driver_number: driverNumber, position: Number(p.position) });
  }
  if (!byDriver.size) return { data: [], drivers: [] };
  byDriver.forEach((arr) => arr.sort((a, b) => new Date(a.date) - new Date(b.date)));

  const lapsByNumber = new Map();
  let maxLap = 0;
  for (const l of laps) {
    if (!l || l.lap_number == null || !l.date_start) continue;
    if (!lapsByNumber.has(l.lap_number)) lapsByNumber.set(l.lap_number, []);
    lapsByNumber.get(l.lap_number).push(l);
    if (l.lap_number > maxLap) maxLap = l.lap_number;
  }

  const data = [];
  for (let n = 1; n <= maxLap; n++) {
    const row = { lap: n };
    for (const l of lapsByNumber.get(n) || []) {
      const lapEnd = new Date(Date.parse(l.date_start) + (l.lap_duration || 0) * 1000);
      const arr = byDriver.get(l.driver_number);
      if (!arr) continue;
      let pos = null;
      for (const p of arr) {
        if (new Date(p.date) <= lapEnd) pos = p.position;
        else break;
      }
      if (pos != null) row[l.driver_number] = pos;
    }
    data.push(row);
  }
  return { data, drivers: [...byDriver.keys()] };
}
