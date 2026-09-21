// OpenF1 API client — https://openf1.org/docs/
// Historical data (2023+) is free, no auth, supports comparison operators in query params.

const BASE_URL = 'https://api.openf1.org/v1';
const REQUEST_TIMEOUT_MS = 15000;

export class OpenF1Error extends Error {
  constructor(message, { code = 'api_error', status = null, path, retryAfter = null, cause } = {}) {
    super(message, { cause });
    this.name = 'OpenF1Error';
    this.code = code;
    this.status = status;
    this.path = path;
    this.retryAfter = retryAfter;
  }
}

async function fetchJSON(path, params = {}, { signal } = {}) {
  const url = new URL(BASE_URL + path);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, value);
    }
  });
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    const res = await fetch(url.toString(), { signal: controller.signal });
    const text = res.ok ? '' : await res.text().catch(() => '');
    if (!res.ok) {
      const retryAfter = res.headers.get('retry-after');
      const code = res.status === 429 ? 'rate_limited' : 'api_error';
      throw new OpenF1Error(
        `OpenF1 API error ${res.status} for ${path}: ${text.slice(0, 200)}`,
        { code, status: res.status, path, retryAfter }
      );
    }
    return res.json();
  } catch (error) {
    if (error instanceof OpenF1Error) throw error;
    if (signal?.aborted) {
      throw new OpenF1Error('OpenF1 request was cancelled.', { code: 'aborted', path, cause: error });
    }
    if (controller.signal.aborted) {
      throw new OpenF1Error(`OpenF1 request timed out after ${REQUEST_TIMEOUT_MS}ms.`, { code: 'timeout', path, cause: error });
    }
    throw new OpenF1Error(`OpenF1 request failed for ${path}.`, { code: 'network_error', path, cause: error });
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onAbort);
  }
}

export const openf1 = {
  // All sessions for a season. Group by meeting_key to build the GP list.
  getSessions: (year, options) => fetchJSON('/sessions', { year }, options),

  // Driver info for a session: driver_number, full_name, name_acronym, team_name, team_colour.
  getDrivers: (sessionKey, options) => fetchJSON('/drivers', { session_key: sessionKey }, options),

  // Laps for a session (optionally a single driver). Provides lap times, sectors, speed traps.
  getLaps: (sessionKey, driverNumber, options) => {
    const params = { session_key: sessionKey };
    if (driverNumber != null) params.driver_number = driverNumber;
    return fetchJSON('/laps', params, options);
  },

  // Car telemetry. Pass dateStart/dateEnd (ISO strings) to fetch only one lap's worth.
  getCarData: (sessionKey, driverNumber, dateStart, dateEnd, options) => {
    const params = { session_key: sessionKey, driver_number: driverNumber };
    if (dateStart) params['date>'] = dateStart;
    if (dateEnd) params['date<'] = dateEnd;
    return fetchJSON('/car_data', params, options);
  },

  // Tyre stints: driver_number, stint_number, lap_start, lap_end, compound, tyre_age_at_start.
  getStints: (sessionKey, options) => fetchJSON('/stints', { session_key: sessionKey }, options),

  // Pit stops: driver_number, lap_number, pit_duration, date.
  getPit: (sessionKey, options) => fetchJSON('/pit', { session_key: sessionKey }, options),

  // Weather samples: air/track temperature, humidity, pressure, rainfall, wind.
  getWeather: (sessionKey, options) => fetchJSON('/weather', { session_key: sessionKey }, options),

  // Position changes: date, driver_number, position. Lightweight — used to build
  // per-lap position progression without fetching high-frequency car telemetry.
  getPosition: (sessionKey, options) => fetchJSON('/position', { session_key: sessionKey }, options),

  // Race-control events: flags (red/yellow/green/chequered), penalties, safety car.
  getRaceControl: (sessionKey, options) => fetchJSON('/race_control', { session_key: sessionKey }, options),
};
