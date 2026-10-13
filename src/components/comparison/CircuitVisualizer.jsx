import React, { useEffect, useMemo, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { formatDelta, formatElapsed, formatSeconds, driverLabel, driverTeamColor } from '@/lib/f1utils';

const VIEWBOX = { width: 1200, height: 620 };
const SECTOR_COLORS = ['#00e5ff', '#ffe600', '#ff2bd6'];

function pathFor(points) {
  return (points || []).map((point, index) => `${index ? 'L' : 'M'}${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(' ');
}

function nearest(series, time) {
  if (!series?.length) return null;
  return series.reduce((best, item) => Math.abs(item.t - time) < Math.abs(best.t - time) ? item : best, series[0]);
}

function pointsInSector(points, sector) {
  return points.filter((point) => point.t >= sector.start && point.t <= sector.end);
}

function averageSpeed(telemetry, start, end) {
  const speeds = (telemetry || [])
    .filter((point) => point.t >= start && point.t <= end && Number.isFinite(Number(point.speed)))
    .map((point) => Number(point.speed));
  return speeds.length ? speeds.reduce((sum, speed) => sum + speed, 0) / speeds.length : null;
}

function sectorEnd(lap, index, fallback) {
  const values = [lap?.duration_sector_1, lap?.duration_sector_2, lap?.duration_sector_3];
  const end = values.slice(0, index + 1).reduce((sum, value) => sum + (Number(value) || 0), 0);
  return end || fallback;
}

function ComparisonCard({ comparison, driverA, driverB, active }) {
  if (!comparison) {
    return (
      <div className="absolute left-2 top-2 z-10 max-w-[calc(100%-1rem)] rounded-md border border-border bg-card/95 p-2.5 text-xs shadow-lg backdrop-blur sm:left-3 sm:top-3">
        <div className="font-semibold">Driver A vs Driver B</div>
        <div className="mt-1 text-[11px] text-muted-foreground">Hover or tap a sector for the comparison.</div>
      </div>
    );
  }
  const faster = comparison.delta == null ? '—' : comparison.delta < 0 ? driverLabel(driverA) : comparison.delta > 0 ? driverLabel(driverB) : 'Equal';
  return (
    <div className="absolute left-2 top-2 z-10 w-[min(270px,calc(100%-1rem))] rounded-md border border-border bg-card/95 p-2.5 text-xs shadow-lg backdrop-blur sm:left-3 sm:top-3">
      <div className="mb-2 flex items-center justify-between gap-2 border-b border-border/70 pb-1.5">
        <span className="font-semibold uppercase tracking-wider">Sector {comparison.index + 1}</span>
        {active ? <span className="text-[10px] text-primary">FOCUSED</span> : null}
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 font-mono text-[11px]">
        <span style={{ color: driverTeamColor(driverA, 'hsl(var(--chart-1))') }}>{driverLabel(driverA)} · {driverA?.team_name || '—'}</span><span>{comparison.timeA == null ? '—' : formatSeconds(comparison.timeA)}</span>
        <span style={{ color: driverTeamColor(driverB, 'hsl(var(--chart-2))') }}>{driverLabel(driverB)} · {driverB?.team_name || '—'}</span><span>{comparison.timeB == null ? '—' : formatSeconds(comparison.timeB)}</span>
        <span className="mt-1 border-t border-border/50 pt-1 text-muted-foreground">Delta (A−B)</span><span className="mt-1 border-t border-border/50 pt-1">{formatDelta(comparison.delta)}</span>
        <span className="text-muted-foreground">Faster</span><span>{faster}</span>
        <span className="mt-1 border-t border-border/50 pt-1 text-muted-foreground">Avg speed</span><span className="mt-1 border-t border-border/50 pt-1"> </span>
        <span style={{ color: driverTeamColor(driverA, 'hsl(var(--chart-1))') }}>{driverLabel(driverA)}</span><span>{comparison.speedA == null ? '—' : `${comparison.speedA.toFixed(0)} km/h`}</span>
        <span style={{ color: driverTeamColor(driverB, 'hsl(var(--chart-2))') }}>{driverLabel(driverB)}</span><span>{comparison.speedB == null ? '—' : `${comparison.speedB.toFixed(0)} km/h`}</span>
      </div>
    </div>
  );
}

function TrackLine({ points = [], color, opacity = 0.85 }) {
  if (points.length < 2) return null;
  return <path d={pathFor(points)} fill="none" stroke={color} strokeWidth="2.5" strokeOpacity={opacity} strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" />;
}

export default function CircuitVisualizer({ lapA, lapB, driverA, driverB, locationA, locationB, locationLoading, locationError, locationBLoading, locationBError, telemetryA, telemetryB, onSectorChange }) {
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [activeSector, setActiveSector] = useState(null);
  const [hoveredSector, setHoveredSector] = useState(null);
  const [visible, setVisible] = useState({ A: true, B: true });

  const model = useMemo(() => {
    const clean = (points) => (Array.isArray(points) ? points : []).filter((point) => point && Number.isFinite(point.x) && Number.isFinite(point.y) && Number.isFinite(point.t));
    const a = clean(locationA);
    const b = clean(locationB);
    const raw = [...a, ...b];
    if (!raw.length) return null;
    const minX = Math.min(...raw.map((point) => point.x));
    const maxX = Math.max(...raw.map((point) => point.x));
    const minY = Math.min(...raw.map((point) => point.y));
    const maxY = Math.max(...raw.map((point) => point.y));
    const trackWidth = Math.max(maxX - minX, 1);
    const trackHeight = Math.max(maxY - minY, 1);
    const scale = Math.min((VIEWBOX.width - 120) / trackWidth, (VIEWBOX.height - 100) / trackHeight);
    const offsetX = (VIEWBOX.width - trackWidth * scale) / 2;
    const offsetY = (VIEWBOX.height - trackHeight * scale) / 2;
    const map = (point) => ({ ...point, x: offsetX + (point.x - minX) * scale, y: offsetY + (maxY - point.y) * scale });
    const duration = Math.max(Number(lapA?.lap_duration) || 0, Number(lapB?.lap_duration) || 0, raw[raw.length - 1].t);
    return { a: a.map(map), b: b.map(map), duration };
  }, [locationA, locationB, lapA, lapB]);

  const sectors = useMemo(() => {
    const s1 = Number(lapA?.duration_sector_1) || Number(lapB?.duration_sector_1) || 0;
    const s2 = Number(lapA?.duration_sector_2) || Number(lapB?.duration_sector_2) || 0;
    return [{ label: 'Sector 1', start: 0, end: s1 }, { label: 'Sector 2', start: s1, end: s1 + s2 }, { label: 'Sector 3', start: s1 + s2, end: model?.duration || 0 }];
  }, [lapA, lapB, model?.duration]);

  const comparisons = useMemo(() => sectors.map((sector, index) => {
    const aStart = index ? sectorEnd(lapA, index - 1, sector.start) : 0;
    const bStart = index ? sectorEnd(lapB, index - 1, sector.start) : 0;
    const timeA = Number(lapA?.[`duration_sector_${index + 1}`]);
    const timeB = Number(lapB?.[`duration_sector_${index + 1}`]);
    return {
      index,
      timeA: Number.isFinite(timeA) && timeA > 0 ? timeA : null,
      timeB: Number.isFinite(timeB) && timeB > 0 ? timeB : null,
      delta: Number.isFinite(timeA) && Number.isFinite(timeB) ? timeA - timeB : null,
      speedA: averageSpeed(telemetryA, aStart, sectorEnd(lapA, index, sector.end)),
      speedB: averageSpeed(telemetryB, bStart, sectorEnd(lapB, index, sector.end)),
    };
  }), [sectors, lapA, lapB, telemetryA, telemetryB]);

  useEffect(() => {
    setPlaying(false);
    setCurrentTime(0);
    setActiveSector(null);
    setHoveredSector(null);
    setVisible({ A: true, B: true });
    onSectorChange?.(null);
  }, [locationA, locationB, lapA, lapB, onSectorChange]);

  useEffect(() => {
    if (!playing || !model) return undefined;
    const startedAt = performance.now() - currentTime * 1000;
    let frame;
    const tick = (now) => {
      const next = (now - startedAt) / 1000;
      if (next >= model.duration) {
        setCurrentTime(model.duration);
        setPlaying(false);
        return;
      }
      setCurrentTime(next);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, model, currentTime]);

  if (locationLoading) return <div className="rounded-lg border border-border bg-card p-8 text-center text-sm text-muted-foreground">Loading recorded track coordinates...</div>;
  if (locationError || !model || !model.a.length) return <div className="rounded-lg border border-border bg-card p-8 text-center text-sm text-muted-foreground">Recorded track coordinates for Driver A are unavailable for this lap.</div>;

  const selectedSector = hoveredSector ?? activeSector;
  const comparison = selectedSector == null ? null : comparisons[selectedSector];
  const currentA = nearest(model.a, currentTime);
  const currentB = nearest(model.b, currentTime);
  const selectSector = (index) => {
    const next = activeSector === index ? null : index;
    setActiveSector(next);
    onSectorChange?.(next);
  };
  const reset = () => { setPlaying(false); setCurrentTime(0); setActiveSector(null); setHoveredSector(null); setVisible({ A: true, B: true }); onSectorChange?.(null); };

  return (
    <section className="rounded-lg border border-border bg-card p-3 sm:p-4" aria-label="Interactive driver comparison circuit map">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div><h3 className="text-sm font-semibold">Driver A vs Driver B · Circuit Trace</h3><p className="text-[11px] text-muted-foreground">Hover or tap a sector to compare time and average speed</p></div>
      </div>
      {locationBLoading ? <div className="mb-2 text-xs text-muted-foreground">Loading Driver B track coordinates...</div> : null}
      {!locationBLoading && (locationBError || !model.b.length) ? <div className="mb-2 text-xs text-muted-foreground">Driver B has no recorded track coordinates for this lap.</div> : null}
      <div className="relative overflow-hidden rounded-md border border-border/70 bg-neutral-950">
        <ComparisonCard comparison={comparison} driverA={driverA} driverB={driverB} active={activeSector != null && activeSector === selectedSector} />
        <svg viewBox={`0 0 ${VIEWBOX.width} ${VIEWBOX.height}`} className="block h-auto min-h-[260px] w-full" onClick={() => { setActiveSector(null); onSectorChange?.(null); }} role="img" aria-label="Sector-colored circuit with driver comparison traces">
          {sectors.map((sector, index) => {
            const sectorPoints = pointsInSector(model.a, sector);
            if (sectorPoints.length < 2) return null;
            const highlighted = selectedSector === index;
            const comparisonItem = comparisons[index];
            const gainColor = comparisonItem?.delta < 0 ? driverTeamColor(driverA, 'hsl(var(--chart-1))') : comparisonItem?.delta > 0 ? driverTeamColor(driverB, 'hsl(var(--chart-2))') : null;
            return <g key={sector.label} onMouseEnter={() => setHoveredSector(index)} onMouseLeave={() => setHoveredSector(null)} onClick={(event) => { event.stopPropagation(); selectSector(index); }}>
              <path d={pathFor(sectorPoints)} fill="none" stroke={SECTOR_COLORS[index]} strokeWidth={highlighted ? 16 : 14} strokeOpacity={selectedSector == null || highlighted ? 0.96 : 0.4} strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" />
              {gainColor ? <path d={pathFor(sectorPoints)} fill="none" stroke={gainColor} strokeWidth="3" strokeOpacity={highlighted ? 0.9 : 0.58} strokeDasharray="2 7" strokeLinecap="round" pointerEvents="none" /> : null}
              <path d={pathFor(sectorPoints)} fill="none" stroke="transparent" strokeWidth="30" strokeLinecap="round" strokeLinejoin="round" />
            </g>;
          })}
          <TrackLine points={visible.A ? model.a : []} color={driverTeamColor(driverA, 'hsl(var(--chart-1))')} opacity={0.9} />
          <TrackLine points={visible.B ? model.b : []} color={driverTeamColor(driverB, 'hsl(var(--chart-2))')} opacity={0.9} />
          {visible.A && currentA ? <circle cx={currentA.x} cy={currentA.y} r="7" fill={driverTeamColor(driverA, 'hsl(var(--chart-1))')} pointerEvents="none" /> : null}
          {visible.B && currentB ? <polygon points={`${currentB.x},${currentB.y - 10} ${currentB.x + 10},${currentB.y} ${currentB.x},${currentB.y + 10} ${currentB.x - 10},${currentB.y}`} fill={driverTeamColor(driverB, 'hsl(var(--chart-2))')} stroke="white" strokeWidth="2" strokeLinejoin="round" pointerEvents="none" /> : null}
          {sectors.map((sector, index) => { const point = nearest(model.a, (sector.start + sector.end) / 2); return point ? <text key={sector.label} x={point.x} y={point.y - 16} textAnchor="middle" fill={SECTOR_COLORS[index]} opacity={selectedSector == null || selectedSector === index ? 1 : 0.45} className="pointer-events-none text-[16px]">S{index + 1}</text> : null; })}
        </svg>
      </div>
      <div className="mt-3 rounded-md border border-border/70 bg-neutral-950/60 p-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {[['A', driverA, driverTeamColor(driverA, 'hsl(var(--chart-1))')], ['B', driverB, driverTeamColor(driverB, 'hsl(var(--chart-2))')]].map(([key, driver, color]) => <button type="button" key={key} onClick={() => setVisible((state) => ({ ...state, [key]: !state[key] }))} className={`inline-flex items-center gap-1.5 ${visible[key] ? '' : 'opacity-40'}`}><span className={`h-2.5 w-2.5 ${key === 'B' ? 'rotate-45 border border-white' : 'rounded-full'}`} style={{ backgroundColor: color }} />{key}: {driverLabel(driver)}</button>)}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] font-mono text-muted-foreground">
          <div className="flex shrink-0 items-center gap-1.5">
            <button type="button" onClick={() => setPlaying((value) => !value)} className="inline-flex h-8 items-center gap-1.5 rounded border border-border px-2.5 text-xs text-foreground hover:bg-accent" disabled={!model.duration}>{playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}{playing ? 'Pause' : 'Play'}</button>
            <button type="button" onClick={reset} className="inline-flex h-8 items-center gap-1.5 rounded border border-border px-2.5 text-xs text-foreground hover:bg-accent"><RotateCcw className="h-3.5 w-3.5" />Reset</button>
          </div>
          <span>0:00.000</span>
          <input aria-label="Lap timeline" type="range" min="0" max={model.duration || 1} step="0.01" value={Math.min(currentTime, model.duration)} onChange={(event) => { setPlaying(false); setCurrentTime(Number(event.target.value)); }} className="order-3 h-1.5 min-w-[160px] flex-1 accent-primary sm:order-none" />
          <span>{formatElapsed(model.duration)}</span>
          <span className="w-16 text-right text-foreground">{formatElapsed(currentTime)}</span>
          <div className="ml-auto flex items-center gap-1">{sectors.map((sector, index) => <button type="button" key={sector.label} onMouseEnter={() => setHoveredSector(index)} onMouseLeave={() => setHoveredSector(null)} onClick={() => selectSector(index)} className="rounded px-1.5 py-1 text-foreground hover:bg-accent" style={{ color: SECTOR_COLORS[index], opacity: selectedSector == null || selectedSector === index ? 1 : 0.5 }}>S{index + 1}</button>)}</div>
        </div>
      </div>
    </section>
  );
}
