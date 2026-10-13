import React from 'react';
import { BrainCircuit, Gauge, Timer } from 'lucide-react';
import { formatSeconds, driverLabel, driverTeamColor, formatDelta } from '@/lib/f1utils';

function Metric({ label, a, b, unit = '' }) {
  return (
    <div className="flex items-center justify-between border-b border-border/50 py-1.5 text-[11px]">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-mono">
        <span className="mr-3" style={{ color: 'hsl(var(--chart-1))' }}>{a != null ? `${a.toFixed(1)}${unit}` : '—'}</span>
        <span style={{ color: 'hsl(var(--chart-2))' }}>{b != null ? `${b.toFixed(1)}${unit}` : '—'}</span>
      </span>
    </div>
  );
}

export default function RaceEngineerPanel({ analysis, driverA, driverB }) {
  const nameA = driverLabel(driverA) || 'Driver A';
  const nameB = driverLabel(driverB) || 'Driver B';
  const colorA = driverTeamColor(driverA, 'hsl(var(--chart-1))');
  const colorB = driverTeamColor(driverB, 'hsl(var(--chart-2))');

  return (
    <aside className="rounded-lg border border-border bg-card p-4 xl:sticky xl:top-4" aria-label="AI Race Engineer analysis">
      <div className="mb-4 flex items-start justify-between gap-3 border-b border-border/70 pb-3">
        <div>
          <div className="flex items-center gap-2 text-[10px] font-bold tracking-[0.16em] text-primary"><BrainCircuit className="h-3.5 w-3.5" />AI RACE ENGINEER</div>
          <p className="mt-1 text-[11px] text-muted-foreground">Deterministic telemetry readout</p>
        </div>
        {analysis?.selected && <span className="rounded border border-primary/30 px-1.5 py-0.5 text-[10px] text-primary">{analysis.label}</span>}
      </div>

      {!analysis?.selected ? (
        <div className="py-8 text-center text-xs text-muted-foreground">Select a track section or sector to inspect the driver delta.</div>
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-2">
            <div className="rounded-md border border-border/70 bg-background/50 p-2">
              <div className="mb-1 text-[10px] text-muted-foreground" style={{ color: colorA }}>{nameA}</div>
              <div className="font-mono text-sm">{analysis.timeA != null ? formatSeconds(analysis.timeA) : '—'}</div>
            </div>
            <div className="rounded-md border border-border/70 bg-background/50 p-2">
              <div className="mb-1 text-[10px] text-muted-foreground" style={{ color: colorB }}>{nameB}</div>
              <div className="font-mono text-sm">{analysis.timeB != null ? formatSeconds(analysis.timeB) : '—'}</div>
            </div>
          </div>
          <div className="mb-4 rounded-md border border-primary/20 bg-primary/[0.06] p-3">
            <div className="mb-1 flex items-center gap-2 text-[10px] uppercase tracking-wider text-primary"><Timer className="h-3 w-3" />Sector result</div>
            <div className="text-xs font-medium">{analysis.sectorWinner ? `${analysis.sectorWinner} · ${formatDelta(analysis.delta)} (A−B)` : 'Insufficient data for a reliable comparison'}</div>
            {analysis.evidence.map((finding) => <p key={finding} className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{finding}</p>)}
          </div>
          <div className="mb-3 flex items-center gap-2 text-[10px] uppercase tracking-wider text-muted-foreground"><Gauge className="h-3 w-3" />Measured telemetry</div>
          <Metric label="Average speed" a={analysis.metricsA?.averageSpeed} b={analysis.metricsB?.averageSpeed} unit=" km/h" />
          <Metric label="Minimum speed" a={analysis.metricsA?.minimumSpeed} b={analysis.metricsB?.minimumSpeed} unit=" km/h" />
          <Metric label="Exit speed" a={analysis.metricsA?.exitSpeed} b={analysis.metricsB?.exitSpeed} unit=" km/h" />
          <Metric label="Avg throttle" a={analysis.metricsA?.averageThrottle} b={analysis.metricsB?.averageThrottle} unit="%" />
          <Metric label="Max brake" a={analysis.metricsA?.maximumBrake} b={analysis.metricsB?.maximumBrake} unit="%" />
          <div className="flex justify-between border-b border-border/50 py-1.5 text-[11px]"><span className="text-muted-foreground">DRS active</span><span className="font-mono"><span className="mr-3" style={{ color: colorA }}>{analysis.metricsA?.drsActive == null ? '—' : analysis.metricsA.drsActive ? 'YES' : 'NO'}</span><span style={{ color: colorB }}>{analysis.metricsB?.drsActive == null ? '—' : analysis.metricsB.drsActive ? 'YES' : 'NO'}</span></span></div>
          <div className="mt-3 space-y-1 text-[11px] text-muted-foreground">
            <div className="flex justify-between"><span>Confirmed lap winner</span><span className="text-foreground">{analysis.lapWinner || 'Insufficient data'}</span></div>
            <div className="flex justify-between"><span>Current lap leader</span><span className="text-foreground">{analysis.currentLapLeader || 'Not available'}</span></div>
          </div>
        </>
      )}
    </aside>
  );
}
