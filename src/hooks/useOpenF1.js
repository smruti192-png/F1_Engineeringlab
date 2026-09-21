import { useQuery } from '@tanstack/react-query';
import { openf1 } from '@/lib/openf1';

// Historical F1 data never changes once a session is over, so avoid refetching
// it during a browsing session while still allowing unused cache entries to be
// collected.
const STALE = Infinity;
const GC_TIME = 30 * 60 * 1000;

// Prevent React Query from repeatedly retrying requests that
// have already been rate-limited by OpenF1.
const NO_RETRY = false;

export const useSessions = (year) =>
  useQuery({
    queryKey: ['sessions', year],
    queryFn: ({ signal }) => openf1.getSessions(year, { signal }),
    enabled: !!year,
    staleTime: STALE,
    gcTime: GC_TIME,
    retry: NO_RETRY,
  });

export const useDrivers = (sessionKey) =>
  useQuery({
    queryKey: ['drivers', sessionKey],
    queryFn: ({ signal }) => openf1.getDrivers(sessionKey, { signal }),
    enabled: !!sessionKey,
    staleTime: STALE,
    gcTime: GC_TIME,
    retry: NO_RETRY,
  });

export const useLaps = (sessionKey) =>
  useQuery({
    queryKey: ['laps', sessionKey],
    queryFn: ({ signal }) => openf1.getLaps(sessionKey, undefined, { signal }),
    enabled: !!sessionKey,
    staleTime: STALE,
    gcTime: GC_TIME,
    retry: NO_RETRY,
  });

export const useStints = (sessionKey, enabled = true) =>
  useQuery({
    queryKey: ['stints', sessionKey],
    queryFn: ({ signal }) => openf1.getStints(sessionKey, { signal }),
    enabled: !!sessionKey && enabled,
    staleTime: STALE,
    gcTime: GC_TIME,
    retry: NO_RETRY,
  });

export const usePit = (sessionKey, enabled = true) =>
  useQuery({
    queryKey: ['pit', sessionKey],
    queryFn: ({ signal }) => openf1.getPit(sessionKey, { signal }),
    enabled: !!sessionKey && enabled,
    staleTime: STALE,
    gcTime: GC_TIME,
    retry: NO_RETRY,
  });

export const useWeather = (sessionKey, enabled = true) =>
  useQuery({
    queryKey: ['weather', sessionKey],
    queryFn: ({ signal }) => openf1.getWeather(sessionKey, { signal }),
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
    queryFn: ({ signal }) => openf1.getPosition(sessionKey, { signal }),
    enabled: !!sessionKey && enabled,
    staleTime: STALE,
    gcTime: GC_TIME,
    retry: NO_RETRY,
  });

// Race-control events such as flags, penalties and safety-car events.
export const useRaceControl = (sessionKey, enabled = true) =>
  useQuery({
    queryKey: ['race_control', sessionKey],
    queryFn: ({ signal }) => openf1.getRaceControl(sessionKey, { signal }),
    enabled: !!sessionKey && enabled,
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

      const end = new Date(
        Date.parse(start) +
        (lap.lap_duration + 1.5) * 1000
      ).toISOString();

      const data = await openf1.getCarData(
        sessionKey,
        driverNumber,
        start,
        end,
        { signal }
      );

      const t0 = Date.parse(start);

      return data
        .map((d) => ({
          ...d,
          t: (Date.parse(d.date) - t0) / 1000
        }))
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
