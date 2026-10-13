import { useQuery } from '@tanstack/react-query';
import { openf1 } from '@/lib/openf1';
import { driverResultStatus, raceRound } from '@/lib/f1utils';

// Historical F1 data never changes once a session is over, so avoid refetching
// it during a browsing session while still allowing unused cache entries to be
// collected.
const STALE = Infinity;
const GC_TIME = 30 * 60 * 1000;

// Prevent React Query from repeatedly retrying requests that
// have already been rate-limited by OpenF1.
const NO_RETRY = false;

function normalizeSessionRows(data, sessionKey) {
  if (!Array.isArray(data)) return [];
  return data
    .filter((row) => row && Number(row.session_key) === Number(sessionKey))
    .map((row) => ({ ...row, session_key: Number(row.session_key) }));
}

export const useSessions = (year) =>
  useQuery({
    queryKey: ['sessions', year],
    queryFn: async ({ signal }) => {
      const data = await openf1.getSessions(year, { signal });
      return Array.isArray(data)
        ? data.map((session) => ({
        ...session,
        year: Number(session.year),
        meeting_key: Number(session.meeting_key),
        session_key: Number(session.session_key),
      }))
        : [];
    },
    enabled: !!year,
    staleTime: STALE,
    gcTime: GC_TIME,
    retry: NO_RETRY,
  });

export const useDrivers = (sessionKey, meetingKey) =>
  useQuery({
    queryKey: ['drivers', sessionKey, meetingKey ?? null],
    queryFn: async ({ signal }) => {
      const data = await openf1.getDrivers(sessionKey, { signal });
      return normalizeSessionRows(data, sessionKey)
        .filter((driver) => meetingKey == null || Number(driver.meeting_key) === Number(meetingKey))
        .map((driver) => ({ ...driver, driver_number: Number(driver.driver_number), meeting_key: Number(driver.meeting_key) }));
    },
    enabled: !!sessionKey,
    staleTime: STALE,
    gcTime: GC_TIME,
    retry: NO_RETRY,
  });

export const useLaps = (sessionKey) =>
  useQuery({
    queryKey: ['laps', sessionKey],
    queryFn: ({ signal }) => openf1.getLaps(sessionKey, undefined, { signal }).then((data) => normalizeSessionRows(data, sessionKey)),
    enabled: !!sessionKey,
    staleTime: STALE,
    gcTime: GC_TIME,
    retry: NO_RETRY,
  });

export const useStints = (sessionKey, enabled = true) =>
  useQuery({
    queryKey: ['stints', sessionKey],
    queryFn: ({ signal }) => openf1.getStints(sessionKey, { signal }).then((data) => normalizeSessionRows(data, sessionKey)),
    enabled: !!sessionKey && enabled,
    staleTime: STALE,
    gcTime: GC_TIME,
    retry: NO_RETRY,
  });

export const usePit = (sessionKey, enabled = true) =>
  useQuery({
    queryKey: ['pit', sessionKey],
    queryFn: ({ signal }) => openf1.getPit(sessionKey, { signal }).then((data) => normalizeSessionRows(data, sessionKey)),
    enabled: !!sessionKey && enabled,
    staleTime: STALE,
    gcTime: GC_TIME,
    retry: NO_RETRY,
  });

export const useWeather = (sessionKey, enabled = true) =>
  useQuery({
    queryKey: ['weather', sessionKey],
    queryFn: ({ signal }) => openf1.getWeather(sessionKey, { signal }).then((data) => normalizeSessionRows(data, sessionKey)),
    enabled: !!sessionKey && enabled,
    staleTime: STALE,
    gcTime: GC_TIME,
    retry: NO_RETRY,
  });

// Per-driver position changes over the session.
// Used for position progression in Full Race mode.
export const usePosition = (sessionKey, enabled = true) =>
  useQuery({
    queryKey: ['position', sessionKey],
    queryFn: async ({ signal }) => {
      const data = await openf1.getPosition(sessionKey, { signal });
      return normalizeSessionRows(data, sessionKey);
    },
    enabled: !!sessionKey && enabled,
    staleTime: STALE,
    gcTime: GC_TIME,
    retry: NO_RETRY,
  });

// Race-control events such as flags, penalties and safety-car events.
export const useRaceControl = (sessionKey, enabled = true) =>
  useQuery({
    queryKey: ['race_control', sessionKey],
    queryFn: ({ signal }) => openf1.getRaceControl(sessionKey, { signal }).then((data) => normalizeSessionRows(data, sessionKey)),
    enabled: !!sessionKey && enabled,
    staleTime: STALE,
    gcTime: GC_TIME,
    retry: NO_RETRY,
  });

export const useIntervals = (sessionKey, enabled = true) =>
  useQuery({
    queryKey: ['intervals', sessionKey],
    queryFn: ({ signal }) => openf1.getIntervals(sessionKey, { signal }).then((data) => normalizeSessionRows(data, sessionKey)),
    enabled: !!sessionKey && enabled,
    staleTime: STALE,
    gcTime: GC_TIME,
    retry: NO_RETRY,
  });

function normalizeOpenF1Results(records) {
  if (!Array.isArray(records)) return [];
  const isTrue = (value) => value === true || value === 1 || value === '1' || value === 'true';
  const normalized = records.filter((row) => row?.driver_number != null).map((row) => ({
    session_key: row.session_key == null ? null : Number(row.session_key),
    meeting_key: row.meeting_key == null ? null : Number(row.meeting_key),
    position: row.position == null ? null : Number(row.position),
    driver_number: Number(row.driver_number),
    duration: Number.isFinite(Number(row.duration)) ? Number(row.duration) : row.duration,
    gap_to_leader: row.gap_to_leader,
    interval: row.interval,
    number_of_laps: row.number_of_laps,
    dnf: isTrue(row.dnf),
    dns: isTrue(row.dns),
    dsq: isTrue(row.dsq),
    status: driverResultStatus(row),
  }));
  return normalized;
}

function normalizeJolpicaResults(payload) {
  const results = payload?.MRData?.RaceTable?.Races?.[0]?.Results;
  if (!Array.isArray(results)) return [];
  return results.filter((row) => row?.number != null).map((row) => ({
    position: Number(row.position),
    driver_number: Number(row.number),
    duration: row.Time?.millis != null ? Number(row.Time.millis) / 1000 : null,
    gap_to_leader: row.Time?.time || null,
    interval: null,
    number_of_laps: Number(row.laps),
    dnf: /did not finish|retired|accident|failure/i.test(row.status || ''),
    dns: /did not start/i.test(row.status || ''),
    dsq: /disqual/i.test(row.status || ''),
    status: row.status || '',
    driver: {
      driver_number: Number(row.number),
      full_name: [row.Driver?.givenName, row.Driver?.familyName].filter(Boolean).join(' ') || null,
      name_acronym: row.Driver?.code || null,
      team_name: row.Constructor?.name || null,
    },
  }));
}

function validateJolpicaRace(payload, year, round, session) {
  const race = payload?.MRData?.RaceTable?.Races?.[0];
  const selectedDate = new Date(session?.date_start).toISOString().slice(0, 10);
  if (
    !race
    || String(payload?.MRData?.RaceTable?.season) !== String(year)
    || Number(race.round) !== Number(round)
    || race.date !== selectedDate
  ) {
    const error = new Error(`Fallback results do not match selected event ${year}/${round}/${selectedDate}.`);
    error.code = 'data_integrity';
    throw error;
  }
}

function validateSessionResultRows(records, sessionKey, meetingKey) {
  const expectedSessionKey = Number(sessionKey);
  const expectedMeetingKey = Number(meetingKey);
  for (const row of records) {
    if (row.session_key !== expectedSessionKey || (meetingKey != null && row.meeting_key !== expectedMeetingKey)) {
      const error = new Error(`OpenF1 returned a result for session ${row.session_key} / meeting ${row.meeting_key}, expected ${expectedSessionKey} / ${expectedMeetingKey}.`);
      error.code = 'data_integrity';
      throw error;
    }
  }
}

export const useSessionResults = (sessionKey, meetingKey, session, sessions, season, enabled = true) => useQuery({
  queryKey: ['sessionResult', sessionKey, meetingKey ?? null],
  enabled: !!sessionKey && enabled,
  queryFn: async ({ signal }) => {
    let openF1Error = null;
    try {
      const rawResults = await openf1.getSessionResult(sessionKey, { signal });
      if (!Array.isArray(rawResults)) {
        const error = new Error('OpenF1 returned a malformed session_result payload.');
        error.code = 'data_integrity';
        throw error;
      }
      validateSessionResultRows(rawResults, sessionKey, meetingKey ?? session?.meeting_key);
      const openF1Results = normalizeOpenF1Results(rawResults);
      if (import.meta.env.DEV) console.info('[F1 Engineering Lab] Final results source: OpenF1', sessionKey);
      return { source: 'OpenF1', rows: openF1Results };
    } catch (error) {
      if (error.code === 'aborted') throw error;
      if (error.code === 'data_integrity') throw error;
      openF1Error = error;
    }

    if (!session) {
      const error = new Error('Cannot use fallback results until the selected session metadata is resolved.');
      error.code = 'data_integrity';
      throw error;
    }
    const round = raceRound(session, sessions);
    if (round == null) throw new Error('Unable to determine the selected race round for fallback results.');
    let jolpicaResults;
    try {
      const fallbackPayload = await openf1.getJolpicaResults(season || session.year, round, { signal });
      validateJolpicaRace(fallbackPayload, season || session.year, round, session);
      jolpicaResults = normalizeJolpicaResults(fallbackPayload);
    } catch (error) {
      if (openF1Error?.code === 'live_session_restricted') error.code = openF1Error.code;
      throw error;
    }
    if (!jolpicaResults.length) {
      if (import.meta.env.DEV) console.info('[F1 Engineering Lab] Final results source: none', season || session.year, round);
      return { source: null, rows: [] };
    }
    if (import.meta.env.DEV) console.info('[F1 Engineering Lab] Final results source: Jolpica', season || session.year, round);
    return { source: 'Jolpica', rows: jolpicaResults.map((row) => ({ ...row, session_key: Number(sessionKey), meeting_key: Number(meetingKey ?? session.meeting_key) })) };
  },
  staleTime: STALE,
  gcTime: GC_TIME,
  retry: NO_RETRY,
});

// Fetch telemetry for a single lap.
// The request is filtered server-side using the lap's time window.
export const useLapTelemetry = (sessionKey, driverNumber, lap, enabled = true) =>
  useQuery({
    queryKey: [
      'car_data',
      sessionKey,
      driverNumber,
      lap?.lap_number
    ],

    queryFn: async ({ signal }) => {
      const start = lap.date_start;
      const startTime = Date.parse(start);
      const duration = Number(lap.lap_duration);
      const explicitEndTime = Date.parse(lap.date_end);
      const endTime = Number.isFinite(explicitEndTime)
        ? explicitEndTime
        : startTime + (duration + 1.5) * 1000;
      if (!Number.isFinite(startTime) || !Number.isFinite(endTime) || endTime <= startTime) {
        return [];
      }

      const end = new Date(endTime).toISOString();

      const data = await openf1.getCarData(
        sessionKey,
        driverNumber,
        start,
        end,
        { signal }
      );

      const t0 = startTime;

      return normalizeSessionRows(data, sessionKey)
        .filter((d) => d && d.date)
        .map((d) => ({
          ...d,
          t: (Date.parse(d.date) - t0) / 1000
        }))
        .filter((d) => Number.isFinite(d.t) && d.t >= 0)
        .sort((a, b) => a.t - b.t);
    },

    enabled:
      !!sessionKey &&
      driverNumber != null &&
      !!lap &&
      enabled,

    staleTime: STALE,
    gcTime: GC_TIME,
    retry: NO_RETRY,
  });

// Recorded x/y samples for a single lap. Unlike race position data, these
// coordinates describe the car's path around the circuit.
export const useLapLocation = (sessionKey, driverNumber, lap, enabled = true) =>
  useQuery({
    queryKey: ['location', sessionKey, driverNumber, lap?.lap_number],
    queryFn: async ({ signal }) => {
      const start = lap.date_start;
      const startTime = Date.parse(start);
      const explicitEndTime = Date.parse(lap.date_end);
      const duration = Number(lap.lap_duration);
      const endTime = Number.isFinite(explicitEndTime)
        ? explicitEndTime
        : startTime + (duration + 1.5) * 1000;
      if (!Number.isFinite(startTime) || !Number.isFinite(endTime) || endTime <= startTime) return [];

      const data = await openf1.getLocation(
        sessionKey,
        driverNumber,
        start,
        new Date(endTime).toISOString(),
        { signal }
      );

      return normalizeSessionRows(data, sessionKey)
        .filter((point) => point && point.date)
        .map((point) => ({
          ...point,
          x: Number(point.x),
          y: Number(point.y),
          t: (Date.parse(point.date) - startTime) / 1000,
        }))
        .filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y) && Number.isFinite(point.t) && point.t >= 0)
        .sort((a, b) => a.t - b.t);
    },
    enabled: !!sessionKey && driverNumber != null && !!lap && enabled,
    staleTime: STALE,
    gcTime: GC_TIME,
    retry: NO_RETRY,
  });
