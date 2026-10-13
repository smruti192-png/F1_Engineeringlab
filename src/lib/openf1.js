// OpenF1 API client — https://openf1.org/docs/
// Historical data (2023+) is free, no auth, supports comparison operators in query params.

import { CancelledError } from '@tanstack/react-query';

const BASE_URL = 'https://api.openf1.org/v1';
const REQUEST_TIMEOUT_MS = 15000;
const MAX_TRANSIENT_ATTEMPTS = 3;
const REQUEST_SPACING_MS = 250;
const JOLPICA_BASE_URL = 'https://api.jolpi.ca/ergast/f1';

let nextRequestAt = 0;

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

function cancelledError(path) {
  const error = new CancelledError({ revert: true, silent: true });
  error.code = 'aborted';
  error.path = path;
  return error;
}

function wait(ms, signal, path) {
  if (signal?.aborted) return Promise.reject(cancelledError(path));
  return new Promise((resolve, reject) => {
    let timeoutId;
    const onAbort = () => {
      clearTimeout(timeoutId);
      signal?.removeEventListener('abort', onAbort);
      reject(cancelledError(path));
    };
    timeoutId = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

async function acquireRequestSlot(signal, path) {
  const now = Date.now();
  const waitFor = Math.max(0, nextRequestAt - now);
  nextRequestAt = Math.max(now, nextRequestAt) + REQUEST_SPACING_MS;
  await wait(waitFor, signal, path);
}

function retryAfterMs(retryAfter, attempt) {
  if (retryAfter != null && retryAfter !== '') {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
    const timestamp = Date.parse(retryAfter);
    if (Number.isFinite(timestamp)) return Math.max(0, timestamp - Date.now());
  }
  return 250 * (2 ** attempt);
}

function isTransient(error) {
  return error?.code === 'rate_limited'
    || error?.code === 'network_error'
    || error?.code === 'timeout'
    || (error?.status != null && error.status >= 500);
}

function logFailure(path, params, error, attempt, retryAfter) {
  if (!import.meta.env.DEV) return;
  console.warn('[OpenF1]', {
    endpoint: path,
    session_key: params.session_key ?? null,
    status: error?.status ?? null,
    error_type: error?.code || error?.name || 'unknown',
    query_key: `${path}?${new URLSearchParams(params).toString()}`,
    attempt,
    retry_after: retryAfter ?? error?.retryAfter ?? null,
  });
}

async function fetchJSON(path, params = {}, { signal } = {}) {
  const url = new URL(BASE_URL + path);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, value);
    }
  });
  for (let attempt = 0; attempt < MAX_TRANSIENT_ATTEMPTS; attempt += 1) {
    await acquireRequestSlot(signal, path);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    const onAbort = () => controller.abort();
    signal?.addEventListener('abort', onAbort, { once: true });

    try {
      const res = await fetch(url.toString(), { signal: controller.signal });
      const text = res.ok ? '' : await res.text().catch(() => '');
      if (!res.ok) {
        const retryAfter = res.headers.get('retry-after');
        const code = res.status === 401
          ? 'live_session_restricted'
          : res.status === 429
            ? 'rate_limited'
            : 'api_error';
        throw new OpenF1Error(
          `OpenF1 API error ${res.status} for ${path}: ${text.slice(0, 200)}`,
          { code, status: res.status, path, retryAfter }
        );
      }
      return await res.json();
    } catch (error) {
      if (signal?.aborted) throw cancelledError(path);
      let normalized = error;
      if (!(error instanceof OpenF1Error)) {
        normalized = controller.signal.aborted
          ? new OpenF1Error(`OpenF1 request timed out after ${REQUEST_TIMEOUT_MS}ms.`, { code: 'timeout', path, cause: error })
          : new OpenF1Error(`OpenF1 request failed for ${path}.`, { code: 'network_error', path, cause: error });
      }
      if (!isTransient(normalized) || attempt === MAX_TRANSIENT_ATTEMPTS - 1) {
        logFailure(path, params, normalized, attempt + 1, normalized.retryAfter);
        throw normalized;
      }
      const delay = retryAfterMs(normalized.retryAfter, attempt);
      logFailure(path, params, normalized, attempt + 1, delay);
      await wait(delay, signal, path);
    } finally {
      clearTimeout(timeoutId);
      signal?.removeEventListener('abort', onAbort);
    }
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

  // Recorded car coordinates for a session. The lap window keeps this query
  // small enough for the interactive circuit view.
  getLocation: (sessionKey, driverNumber, dateStart, dateEnd, options) => {
    const params = { session_key: sessionKey, driver_number: driverNumber };
    if (dateStart) params['date>'] = dateStart;
    if (dateEnd) params['date<'] = dateEnd;
    return fetchJSON('/location', params, options);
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

  // Final interval to leader and preceding car, recorded throughout the session.
  getIntervals: (sessionKey, options) => fetchJSON('/intervals', { session_key: sessionKey }, options),

  getSessionResult: (sessionKey, options) => fetchJSON('/session_result', { session_key: sessionKey }, options),

  getJolpicaResults: async (year, round, { signal } = {}) => {
    const path = '/results';
    const params = { year, round };
    for (let attempt = 0; attempt < MAX_TRANSIENT_ATTEMPTS; attempt += 1) {
      await acquireRequestSlot(signal, path);
      const controller = new AbortController();
      const onAbort = () => controller.abort();
      signal?.addEventListener('abort', onAbort, { once: true });
      try {
        const response = await fetch(`${JOLPICA_BASE_URL}/${encodeURIComponent(year)}/${encodeURIComponent(round)}/results/`, { signal: controller.signal });
        if (!response.ok) {
          const retryAfter = response.headers.get('retry-after');
          const code = response.status === 429 ? 'rate_limited' : 'jolpica_error';
          throw new OpenF1Error(`Jolpica API error ${response.status}.`, { code, status: response.status, path, retryAfter });
        }
        return await response.json();
      } catch (error) {
        if (signal?.aborted) throw cancelledError(path);
        const normalized = error instanceof OpenF1Error
          ? error
          : new OpenF1Error('Jolpica request failed.', { code: 'network_error', path, cause: error });
        if (!isTransient(normalized) || attempt === MAX_TRANSIENT_ATTEMPTS - 1) {
          logFailure(path, params, normalized, attempt + 1, normalized.retryAfter);
          throw normalized;
        }
        const delay = retryAfterMs(normalized.retryAfter, attempt);
        logFailure(path, params, normalized, attempt + 1, delay);
        await wait(delay, signal, path);
      } finally {
        signal?.removeEventListener('abort', onAbort);
      }
    }
  },
};
