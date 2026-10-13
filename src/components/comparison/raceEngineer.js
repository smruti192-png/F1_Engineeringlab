const SECTOR_COUNT = 3;

function number(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function sectorWindow(lap, sectorIndex, telemetry) {
  const durations = Array.from({ length: SECTOR_COUNT }, (_, index) => number(lap?.[`duration_sector_${index + 1}`]));
  const start = durations.slice(0, sectorIndex).every((value) => value != null)
    ? durations.slice(0, sectorIndex).reduce((sum, value) => sum + value, 0)
    : null;
  const sectorDuration = durations[sectorIndex];
  const fallbackEnd = number(lap?.lap_duration) ?? number(telemetry?.[telemetry.length - 1]?.t);
  const end = sectorDuration != null && start != null ? start + sectorDuration : sectorIndex === 2 ? fallbackEnd : null;
  return start != null && end != null && end > start ? { start, end } : null;
}

function valuesInWindow(telemetry, window, key) {
  if (!window) return [];
  return (telemetry || [])
    .filter((point) => point.t >= window.start && point.t <= window.end)
    .map((point) => number(point[key]))
    .filter((value) => value != null);
}

function average(values) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

function summarizeTelemetry(telemetry, window) {
  if (!window || !telemetry?.length) return null;
  const points = telemetry.filter((point) => point.t >= window.start && point.t <= window.end);
  if (!points.length) return null;
  const speeds = valuesInWindow(telemetry, window, 'speed');
  const throttles = valuesInWindow(telemetry, window, 'throttle');
  const brakes = valuesInWindow(telemetry, window, 'brake');
  const exitPoints = points.filter((point) => point.t >= window.end - ((window.end - window.start) * 0.2));
  const exitSpeeds = exitPoints.map((point) => number(point.speed)).filter((value) => value != null);
  const brakePoint = points.find((point) => {
    const brake = number(point.brake);
    return brake != null && brake > 5;
  });
  return {
    averageSpeed: average(speeds),
    minimumSpeed: speeds.length ? Math.min(...speeds) : null,
    averageThrottle: average(throttles),
    maximumBrake: brakes.length ? Math.max(...brakes) : null,
    brakeOnset: brakePoint ? brakePoint.t - window.start : null,
    exitSpeed: average(exitSpeeds),
    drsActive: points.some((point) => { const drs = number(point.drs); return drs != null && drs >= 10; }),
  };
}

function difference(a, b) {
  return a != null && b != null ? a - b : null;
}

function closeEnough(a, b, threshold) {
  return a != null && b != null && Math.abs(a - b) >= threshold;
}

export function analyzeRaceEngineer({ sectorIndex, lapA, lapB, telemetryA, telemetryB, driverA, driverB }) {
  if (sectorIndex == null) return { selected: false };

  const label = `Sector ${sectorIndex + 1}`;
  const windowA = sectorWindow(lapA, sectorIndex, telemetryA);
  const windowB = sectorWindow(lapB, sectorIndex, telemetryB);
  const timeA = number(lapA?.[`duration_sector_${sectorIndex + 1}`]);
  const timeB = number(lapB?.[`duration_sector_${sectorIndex + 1}`]);
  const delta = timeA != null && timeB != null && timeA > 0 && timeB > 0 ? timeA - timeB : null;
  const metricsA = summarizeTelemetry(telemetryA, windowA);
  const metricsB = summarizeTelemetry(telemetryB, windowB);
  const driverNameA = driverA?.name_acronym || driverA?.full_name || 'Driver A';
  const driverNameB = driverB?.name_acronym || driverB?.full_name || 'Driver B';
  const sectorWinner = delta == null ? null : delta < 0 ? driverNameA : delta > 0 ? driverNameB : 'Equal';
  const lapTimeA = number(lapA?.lap_duration);
  const lapTimeB = number(lapB?.lap_duration);
  const lapWinner = lapTimeA != null && lapTimeB != null && lapTimeA > 0 && lapTimeB > 0
    ? lapTimeA < lapTimeB ? driverNameA : lapTimeB < lapTimeA ? driverNameB : 'Equal'
    : null;
  const evidence = [];

  if (delta != null) {
    evidence.push(delta === 0
      ? `${driverNameA} and ${driverNameB} are tied in ${label}.`
      : `${sectorWinner} was ${Math.abs(delta).toFixed(3)}s faster in ${label}.`);
  }
  if (closeEnough(metricsA?.minimumSpeed, metricsB?.minimumSpeed, 1)) {
    const fasterMinimum = metricsA.minimumSpeed > metricsB.minimumSpeed ? driverNameA : driverNameB;
    evidence.push(`${fasterMinimum} recorded the higher minimum speed (${Math.max(metricsA.minimumSpeed, metricsB.minimumSpeed).toFixed(1)} vs ${Math.min(metricsA.minimumSpeed, metricsB.minimumSpeed).toFixed(1)} km/h).`);
  } else if (closeEnough(metricsA?.exitSpeed, metricsB?.exitSpeed, 1)) {
    const fasterExit = metricsA.exitSpeed > metricsB.exitSpeed ? driverNameA : driverNameB;
    evidence.push(`${fasterExit} had the higher measured exit speed (${Math.max(metricsA.exitSpeed, metricsB.exitSpeed).toFixed(1)} vs ${Math.min(metricsA.exitSpeed, metricsB.exitSpeed).toFixed(1)} km/h).`);
  }
  if (evidence.length < 3 && closeEnough(metricsA?.brakeOnset, metricsB?.brakeOnset, 0.1)) {
    const later = metricsA.brakeOnset > metricsB.brakeOnset ? driverNameA : driverNameB;
    evidence.push(`${later} began braking later after the section entry (${Math.max(metricsA.brakeOnset, metricsB.brakeOnset).toFixed(2)}s vs ${Math.min(metricsA.brakeOnset, metricsB.brakeOnset).toFixed(2)}s).`);
  }
  if (evidence.length < 3 && closeEnough(metricsA?.averageThrottle, metricsB?.averageThrottle, 3)) {
    const higher = metricsA.averageThrottle > metricsB.averageThrottle ? driverNameA : driverNameB;
    evidence.push(`${higher} carried higher average throttle (${Math.max(metricsA.averageThrottle, metricsB.averageThrottle).toFixed(0)}% vs ${Math.min(metricsA.averageThrottle, metricsB.averageThrottle).toFixed(0)}%).`);
  }
  if (evidence.length < 3 && metricsA?.drsActive !== metricsB?.drsActive && metricsA?.drsActive != null && metricsB?.drsActive != null) {
    evidence.push(`${metricsA.drsActive ? driverNameA : driverNameB} recorded DRS active in this section; the other driver did not.`);
  }

  const hasComparableEvidence = delta != null || (metricsA?.averageSpeed != null && metricsB?.averageSpeed != null);
  return {
    selected: true,
    label,
    timeA: timeA != null && timeA > 0 ? timeA : null,
    timeB: timeB != null && timeB > 0 ? timeB : null,
    delta,
    sectorWinner,
    lapWinner,
    currentLapLeader: null,
    metricsA,
    metricsB,
    reliable: hasComparableEvidence,
    evidence: evidence.length ? evidence.slice(0, 3) : ['Insufficient data for a reliable comparison.'],
  };
}
