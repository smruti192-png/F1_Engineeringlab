// OpenF1 API client — https://openf1.org/docs/
// Historical data (2023+) is free, no auth, supports comparison operators in query params.

const BASE_URL = 'https://api.openf1.org/v1';

async function fetchJSON(path, params = {}) {
  const url = new URL(BASE_URL + path);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, value);
    }
  });
  const res = await fetch(url.toString());
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`OpenF1 API error ${res.status} for ${path}: ${text.slice(0, 200)}`);
  }
  return res.json();
}

export const openf1 = {
  // All sessions for a season. Group by meeting_key to build the GP list.
  getSessions: (year) => fetchJSON('/sessions', { year }),

  // Driver info for a session: driver_number, full_name, name_acronym, team_name, team_colour.
  getDrivers: (sessionKey) => fetchJSON('/drivers', { session_key: sessionKey }),

  // Laps for a session (optionally a single driver). Provides lap times, sectors, speed traps.
  getLaps: (sessionKey, driverNumber) => {
    const params = { session_key: sessionKey };
    if (driverNumber != null) params.driver_number = driverNumber;
    return fetchJSON('/laps', params);
  },

  // Car telemetry. Pass dateStart/dateEnd (ISO strings) to fetch only one lap's worth.
  getCarData: (sessionKey, driverNumber, dateStart, dateEnd) => {
    const params = { session_key: sessionKey, driver_number: driverNumber };
    if (dateStart) params['date>'] = dateStart;
    if (dateEnd) params['date<'] = dateEnd;
    return fetchJSON('/car_data', params);
  },

  // Tyre stints: driver_number, stint_number, lap_start, lap_end, compound, tyre_age_at_start.
  getStints: (sessionKey) => fetchJSON('/stints', { session_key: sessionKey }),

  // Pit stops: driver_number, lap_number, pit_duration, date.
  getPit: (sessionKey) => fetchJSON('/pit', { session_key: sessionKey }),

  // Weather samples: air/track temperature, humidity, pressure, rainfall, wind.
  getWeather: (sessionKey) => fetchJSON('/weather', { session_key: sessionKey }),

  // Position changes: date, driver_number, position. Lightweight — used to build
  // per-lap position progression without fetching high-frequency car telemetry.
  getPosition: (sessionKey) => fetchJSON('/position', { session_key: sessionKey }),

  // Race-control events: flags (red/yellow/green/chequered), penalties, safety car.
  getRaceControl: (sessionKey) => fetchJSON('/race_control', { session_key: sessionKey }),
};