import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Select, SelectTrigger, SelectValue, SelectContent, SelectItem,
} from '@/components/ui/select';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, ReferenceArea,
} from 'recharts';
import { useSelection } from '@/context/SelectionContext';
import { useLaps, useDrivers, useLapTelemetry, useLapLocation } from '@/hooks/useOpenF1';
import { formatElapsed, formatSeconds, formatDelta, driverLabel, driverTeamColor, lapSignificance, mergeSeries, mean } from '@/lib/f1utils';
import MetricChart from '@/components/charts/MetricChart';
import SearchableSelect from '@/components/SearchableSelect';
import { Skeleton } from '@/components/ui/skeleton';
import CircuitVisualizer from '@/components/comparison/CircuitVisualizer';
import RaceEngineerPanel from '@/components/comparison/RaceEngineerPanel';
import { analyzeRaceEngineer } from '@/components/comparison/raceEngineer';

const COLOR_A = 'hsl(var(--chart-1))';
const COLOR_B = 'hsl(var(--chart-2))';

function DeltaRow({ label, a, b }) {
  const delta = a != null && b != null ? a - b : null;
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-border/50 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <div className="flex items-center gap-4 font-mono">
        <span style={{ color: COLOR_A }}>{a != null ? formatSeconds(a) : '—'}</span>
        <span style={{ color: COLOR_B }}>{b != null ? formatSeconds(b) : '—'}</span>
        <span className={`w-20 text-right ${delta == null ? 'text-muted-foreground' : delta < 0 ? 'text-green-400' : 'text-red-400'}`}>
          {formatDelta(delta)}
        </span>
      </div>
    </div>
  );
}

export default function ComparisonTab() {
  const {
    meetingKey, sessionKey, driverNumber, setDriverNumber, lapNumber, setLapNumber,
    driverNumberB, setDriverNumberB, lapNumberB, setLapNumberB,
  } = useSelection();
  const laps = useLaps(sessionKey);
  const drivers = useDrivers(sessionKey, meetingKey);

  const driverList = useMemo(
    () => (drivers.data || []).slice().sort((a, b) => driverLabel(a).localeCompare(driverLabel(b))),
    [drivers.data]
  );

  const lapsB = useMemo(
    () => (laps.data || []).filter((l) => l.driver_number === driverNumberB).sort((a, b) => a.lap_number - b.lap_number),
    [laps.data, driverNumberB]
  );
  const lapsA = useMemo(
    () => (laps.data || []).filter((l) => l.driver_number === driverNumber).sort((a, b) => a.lap_number - b.lap_number),
    [laps.data, driverNumber]
  );

  const driverItems = useMemo(() => driverList.map((d) => ({
    value: d.driver_number,
    label: `${driverLabel(d)} · ${d.full_name || `#${d.driver_number}`}`,
    sublabel: d.team_name || '',
    keywords: `${d.full_name || ''} ${d.name_acronym || ''} ${d.driver_number} ${d.team_name || ''}`,
    leading: <span className="h-5 w-1 shrink-0 rounded-full" style={{ backgroundColor: driverTeamColor(d) }} aria-hidden="true" />,
  })), [driverList]);

  const driverAItems = useMemo(
    () => driverItems.filter((item) => item.value !== driverNumberB),
    [driverItems, driverNumberB]
  );
  const driverBItems = useMemo(
    () => driverItems.filter((item) => item.value !== driverNumber),
    [driverItems, driverNumber]
  );

  const lapA = useMemo(
    () => (laps.data || []).find((l) => l.driver_number === driverNumber && l.lap_number === lapNumber),
    [laps.data, driverNumber, lapNumber]
  );
  const lapB = useMemo(
    () => (laps.data || []).find((l) => l.driver_number === driverNumberB && l.lap_number === lapNumberB),
    [laps.data, driverNumberB, lapNumberB]
  );

  const driverA = (drivers.data || []).find((d) => d.driver_number === driverNumber);
  const driverB = (drivers.data || []).find((d) => d.driver_number === driverNumberB);
  const [selectedSector, setSelectedSector] = useState(null);
  const handleSectorChange = useCallback((index) => setSelectedSector(index), []);

  const sectorRanges = useMemo(() => {
    const s1 = Number(lapA?.duration_sector_1) || 0;
    const s2 = Number(lapA?.duration_sector_2) || 0;
    const s3 = Number(lapA?.duration_sector_3) || 0;
    return [{ x1: 0, x2: s1 }, { x1: s1, x2: s1 + s2 }, { x1: s1 + s2, x2: s1 + s2 + s3 }];
  }, [lapA]);

  useEffect(() => {
    setSelectedSector(null);
  }, [sessionKey, driverNumber, driverNumberB, lapNumber, lapNumberB]);

  const comparisonReady = !!lapA && !!lapB;
  const teleA = useLapTelemetry(sessionKey, driverNumber, lapA);
  const teleB = useLapTelemetry(sessionKey, driverNumberB, lapB);
  const locationA = useLapLocation(sessionKey, driverNumber, lapA);
  const locationB = useLapLocation(sessionKey, driverNumberB, lapB);

  const readyA = !!lapA && !teleA.isLoading && (teleA.data || []).length > 0;
  const readyB = !!lapB && !teleB.isLoading && (teleB.data || []).length > 0;

  // Merged, resampled dataset for overlay + delta.
  const merged = useMemo(() => {
    if (!readyA || !readyB) return [];
    const tMax = Math.min(
      lapA?.lap_duration || 0,
      lapB?.lap_duration || 0
    );
    return mergeSeries(teleA.data || [], teleB.data || [], ['speed', 'throttle', 'brake', 'n_gear'], tMax, 0.25);
  }, [readyA, readyB, teleA.data, teleB.data, lapA, lapB]);

  const speedDelta = useMemo(() => {
    if (!merged.length) return [];
    return merged.map((p) => ({ t: p.t, delta: (p.speedA != null && p.speedB != null) ? p.speedA - p.speedB : null }));
  }, [merged]);

  const engineerAnalysis = useMemo(
    () => analyzeRaceEngineer({ sectorIndex: selectedSector, lapA, lapB, telemetryA: teleA.data, telemetryB: teleB.data, driverA, driverB }),
    [driverA, driverB, lapA, lapB, selectedSector, teleA.data, teleB.data]
  );

  if (!sessionKey) {
    return <div className="text-center text-muted-foreground py-16 text-sm">Select a session to compare laps.</div>;
  }

  const avgDelta = mean(speedDelta.map((p) => p.delta).filter((v) => v != null));

  return (
    <div className="space-y-4">
      {/* B selectors */}
      <div className="bg-card border border-border rounded-lg p-3 flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1 min-w-[220px]">
          <div className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">Driver A</div>
          <SearchableSelect
            value={driverNumber}
            onValueChange={(value) => {
              const nextDriver = Number(value);
              setDriverNumber(nextDriver);
              setLapNumber(null);
              if (nextDriver === driverNumberB) {
                setDriverNumberB(null);
                setLapNumberB(null);
              }
            }}
            placeholder="Search driver..."
            items={driverAItems}
            disabled={!sessionKey}
            emptyText="No driver found."
          />
        </div>
        <div className="flex flex-col gap-1 min-w-[120px]">
          <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">Lap A</span>
          <Select value={lapNumber != null ? String(lapNumber) : undefined} onValueChange={(value) => setLapNumber(Number(value))} disabled={driverNumber == null}>
            <SelectTrigger><SelectValue placeholder="Lap" /></SelectTrigger>
            <SelectContent>
              {lapsA.map((lap) => {
                const significance = lapSignificance(lap, lapsA);
                return <SelectItem key={lap.lap_number} value={String(lap.lap_number)}>{significance.marker} Lap {lap.lap_number}{lap.is_pit_out_lap ? ' (out)' : ''}</SelectItem>;
              })}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1 min-w-[220px]">
          <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">Driver B</span>
          <SearchableSelect
            value={driverNumberB}
            onValueChange={(value) => {
              const nextDriver = Number(value);
              if (nextDriver === driverNumber) return;
              setDriverNumberB(nextDriver);
              setLapNumberB(null);
            }}
            placeholder="Search driver..."
            items={driverBItems}
            disabled={!sessionKey}
            emptyText="No driver found."
          />
        </div>
        <div className="flex flex-col gap-1 min-w-[120px]">
          <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">Lap B</span>
          <Select value={lapNumberB != null ? String(lapNumberB) : undefined} onValueChange={(v) => setLapNumberB(Number(v))} disabled={driverNumberB == null}>
            <SelectTrigger><SelectValue placeholder="Lap" /></SelectTrigger>
            <SelectContent>
              {lapsB.map((l) => (
                <SelectItem key={l.lap_number} value={String(l.lap_number)}>
                  {lapSignificance(l, lapsB).marker} Lap {l.lap_number}{l.is_pit_out_lap ? ' (out)' : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {!readyA ? (
        <div className="text-center text-muted-foreground py-16 text-sm">
          {teleA.isLoading ? <Skeleton className="h-40 w-full max-w-md mx-auto" /> : 'Select Driver A and a lap to compare telemetry.'}
        </div>
      ) : (
        <>
           {/* Sector / lap time deltas */}
           <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_320px] xl:items-start">
             <CircuitVisualizer
               lapA={lapA}
               lapB={lapB}
               driverA={driverA}
               driverB={driverB}
               locationA={locationA.data}
               locationB={locationB.data}
               locationLoading={locationA.isLoading}
               locationError={locationA.isError}
               locationBLoading={locationB.isLoading}
               locationBError={locationB.isError}
               telemetryA={teleA.data}
               telemetryB={teleB.data}
               onSectorChange={handleSectorChange}
             />
             <RaceEngineerPanel analysis={engineerAnalysis} driverA={driverA} driverB={driverB} />
           </div>

           <div className="bg-card border border-border rounded-lg p-4">
            <h3 className="text-sm font-semibold mb-2">Time Delta (A vs B)</h3>
            <div className="flex items-center justify-between py-1.5 border-b border-border text-sm font-medium">
              <span></span>
              <div className="flex items-center gap-4 font-mono text-xs">
                <span style={{ color: COLOR_A }}>{driverLabel(driverA)}</span>
                <span style={{ color: COLOR_B }}>{driverLabel(driverB)}</span>
                <span className="w-20 text-right text-muted-foreground">Δ (A−B)</span>
              </div>
            </div>
            <DeltaRow label="Lap Time" a={lapA?.lap_duration} b={lapB?.lap_duration} />
            <DeltaRow label="Sector 1" a={lapA?.duration_sector_1} b={lapB?.duration_sector_1} />
            <DeltaRow label="Sector 2" a={lapA?.duration_sector_2} b={lapB?.duration_sector_2} />
            <DeltaRow label="Sector 3" a={lapA?.duration_sector_3} b={lapB?.duration_sector_3} />
          </div>

          {/* Speed overlay */}
           <MetricChart syncId="cmp" data={merged} dataKey="speedA" secondKey="speedB" name={`Speed — ${driverLabel(driverA)} vs ${driverLabel(driverB)}`} firstName={driverLabel(driverA)} unit="km/h" color={COLOR_A} secondColor={COLOR_B} secondName={driverLabel(driverB)} metric="speed" domain={[0, 'dataMax + 10']} height={220} highlightRange={selectedSector == null ? null : sectorRanges[selectedSector]} />

          {/* Speed delta */}
          <div className="bg-card border border-border rounded-lg p-3">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Speed Delta (A − B)</span>
              <span className={`text-xs font-mono ${avgDelta == null ? 'text-muted-foreground' : avgDelta >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                avg {avgDelta != null ? `${avgDelta.toFixed(1)} km/h` : '—'}
              </span>
            </div>
            <ResponsiveContainer width="100%" height={160}>
              <LineChart data={speedDelta} syncId="cmp" margin={{ top: 5, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="t" type="number" domain={[0, 'dataMax']} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }} tickFormatter={(v) => formatElapsed(v)} stroke="hsl(var(--border))" />
                <YAxis tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }} width={44} stroke="hsl(var(--border))" />
                {selectedSector != null && sectorRanges[selectedSector]?.x2 > sectorRanges[selectedSector]?.x1 ? <ReferenceArea x1={sectorRanges[selectedSector].x1} x2={sectorRanges[selectedSector].x2} fill="hsl(var(--primary))" fillOpacity={0.08} strokeOpacity={0} /> : null}
                <ReferenceLine y={0} stroke="hsl(var(--muted-foreground))" />
                <Tooltip
                  contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', fontSize: 12 }}
                  labelFormatter={(v) => formatElapsed(v)}
                  formatter={(v) => [v != null ? `${v.toFixed(1)} km/h` : '—', 'Δ']}
                />
                <Line type="monotone" dataKey="delta" stroke="hsl(var(--chart-4))" dot={false} strokeWidth={1.6} isAnimationActive={false} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Other overlays */}
           <MetricChart syncId="cmp" data={merged} dataKey="throttleA" secondKey="throttleB" name="Throttle" firstName={driverLabel(driverA)} unit="%" color={COLOR_A} secondColor={COLOR_B} secondName={driverLabel(driverB)} metric="throttle" domain={[0, 100]} highlightRange={selectedSector == null ? null : sectorRanges[selectedSector]} />
           <MetricChart syncId="cmp" data={merged} dataKey="brakeA" secondKey="brakeB" name="Brake" firstName={driverLabel(driverA)} unit="%" color={COLOR_A} secondColor={COLOR_B} secondName={driverLabel(driverB)} metric="brake" domain={[0, 100]} step highlightRange={selectedSector == null ? null : sectorRanges[selectedSector]} />
           <MetricChart syncId="cmp" data={merged} dataKey="n_gearA" secondKey="n_gearB" name="Gear" firstName={driverLabel(driverA)} unit="" color={COLOR_A} secondColor={COLOR_B} secondName={driverLabel(driverB)} metric="n_gear" domain={[0, 8]} step highlightRange={selectedSector == null ? null : sectorRanges[selectedSector]} />
        </>
      )}
    </div>
  );
}
