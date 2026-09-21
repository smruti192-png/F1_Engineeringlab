import React, { useMemo } from 'react';
import { formatLapTime, formatSeconds, fastestSectors, summarizeRace } from '@/lib/f1utils';

function Stat({ label, value, accent }) {
  return (
    <div className="bg-card border border-border rounded-lg p-3">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={`text-lg font-semibold font-mono ${accent || ''}`}>{value}</div>
    </div>
  );
}

// Lightweight race summary from lap data only (no car telemetry).
export default function RaceSummaryStats({ laps }) {
  const summary = useMemo(() => summarizeRace(laps), [laps]);
  const sectors = useMemo(() => fastestSectors(laps), [laps]);
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
      <Stat label="Total Laps" value={summary.totalLaps || '—'} />
      <Stat label="Best Lap" value={formatLapTime(summary.bestLap)} accent="text-primary" />
      <Stat label="Avg Lap" value={summary.avgLap != null ? formatLapTime(summary.avgLap) : '—'} />
      <Stat label="Fastest S1" value={formatSeconds(sectors.s1)} />
      <Stat label="Fastest S2" value={formatSeconds(sectors.s2)} />
      <Stat label="Fastest S3" value={formatSeconds(sectors.s3)} />
    </div>
  );
}