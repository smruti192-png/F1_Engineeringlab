// Formatting + small data helpers for F1 telemetry.

export function formatLapTime(seconds) {
  if (seconds == null || isNaN(seconds)) return '—';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

export function formatSeconds(seconds) {
  if (seconds == null || isNaN(seconds)) return '—';
  return `${seconds.toFixed(3)}s`;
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
  if (!positions?.length || !laps?.length) return { data: [], drivers: [] };
  const byDriver = new Map();
  for (const p of positions) {
    if (!byDriver.has(p.driver_number)) byDriver.set(p.driver_number, []);
    byDriver.get(p.driver_number).push(p);
  }
  byDriver.forEach((arr) => arr.sort((a, b) => new Date(a.date) - new Date(b.date)));

  const lapsByNumber = new Map();
  let maxLap = 0;
  for (const l of laps) {
    if (l.lap_number == null) continue;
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