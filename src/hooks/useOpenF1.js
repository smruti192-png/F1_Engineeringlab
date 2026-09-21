import { useQuery } from '@tanstack/react-query';
import { openf1 } from '@/lib/openf1';

// Historical F1 data never changes once a session is over,
// so cache it indefinitely.
const STALE = Infinity;

// Prevent React Query from repeatedly retrying requests that
// have already been rate-limited by OpenF1.
const NO_RETRY = false;

export const useSessions = (year) =>
  useQuery({
    queryKey: ['sessions', year],
    queryFn: () => openf1.getSessions(year),
    enabled: !!year,
    staleTime: STALE,
    retry: NO_RETRY,
  });

export const useDrivers = (sessionKey) =>
  useQuery({
    queryKey: ['drivers', sessionKey],
    queryFn: () => openf1.getDrivers(sessionKey),
    enabled: !!sessionKey,
    staleTime: STALE,
    retry: NO_RETRY,
  });

export const useLaps = (sessionKey) =>
  useQuery({
    queryKey: ['laps', sessionKey],
    queryFn: () => openf1.getLaps(sessionKey),
    enabled: !!sessionKey,
    staleTime: STALE,
    retry: NO_RETRY,
  });

export const useStints = (sessionKey) =>
  useQuery({
    queryKey: ['stints', sessionKey],
    queryFn: () => openf1.getStints(sessionKey),
    enabled: !!sessionKey,
    staleTime: STALE,
    retry: NO_RETRY,
  });

export const usePit = (sessionKey) =>
  useQuery({
    queryKey: ['pit', sessionKey],
    queryFn: () => openf1.getPit(sessionKey),
    enabled: !!sessionKey,
    staleTime: STALE,
    retry: NO_RETRY,
  });

export const useWeather = (sessionKey) =>
  useQuery({
    queryKey: ['weather', sessionKey],
    queryFn: () => openf1.getWeather(sessionKey),
    enabled: !!sessionKey,
    staleTime: STALE,
    retry: NO_RETRY,
  });

// Per-driver position changes over the session.
// Used for position progression in Full Race mode.
export const usePosition = (sessionKey) =>
  useQuery({
    queryKey: ['position', sessionKey],
    queryFn: () => openf1.getPosition(sessionKey),
    enabled: !!sessionKey,
    staleTime: STALE,
    retry: NO_RETRY,
  });

// Race-control events such as flags, penalties and safety-car events.
export const useRaceControl = (sessionKey) =>
  useQuery({
    queryKey: ['race_control', sessionKey],
    queryFn: () => openf1.getRaceControl(sessionKey),
    enabled: !!sessionKey,
    staleTime: STALE,
    retry: NO_RETRY,
  });

// Fetch telemetry for a single lap.
// The request is filtered server-side using the lap's time window.
export const useLapTelemetry = (sessionKey, driverNumber, lap) =>
  useQuery({
    queryKey: [
      'car_data',
      sessionKey,
      driverNumber,
      lap?.lap_number
    ],

    queryFn: async () => {
      const start = lap.date_start;

      const end = new Date(
        Date.parse(start) +
        (lap.lap_duration + 1.5) * 1000
      ).toISOString();

      const data = await openf1.getCarData(
        sessionKey,
        driverNumber,
        start,
        end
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
      !!lap,

    staleTime: STALE,
    retry: NO_RETRY,
  });