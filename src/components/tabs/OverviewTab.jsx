import React, { useEffect, useMemo, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceDot } from 'recharts';
import { useSelection } from '@/context/SelectionContext';
import { useLaps, useDrivers, useStints, usePit, useWeather } from '@/hooks/useOpenF1';
import { useSessions } from '@/hooks/useOpenF1';
import { formatLapTime, formatSeconds, driverLabel, compoundColor, mean } from '@/lib/f1utils';
import { usePosition, useRaceControl } from '@/hooks/useOpenF1';
import RaceSummaryStats from '@/components/race/RaceSummaryStats';
import PositionProgression from '@/components/race/PositionProgression';
import SpeedTrapRanking from '@/components/race/SpeedTrapRanking';
import RaceControlEvents from '@/components/race/RaceControlEvents';
import CircuitHero from '@/components/race/CircuitHero';
import { Skeleton } from '@/components/ui/skeleton';

function Card({ title, children, className = '' }) {
  return (
    <div className={`bg-card border border-border rounded-lg p-4 ${className}`}>
      {title && <h3 className="text-sm font-semibold mb-3 text-foreground">{title}</h3>}
      {children}
    </div>
  );
}

function EmptyState({ msg }) {
  return <div className="text-center text-muted-foreground py-16 text-sm">{msg}</div>;
}

export default function OverviewTab() {
  const { year, sessionKey, driverNumber } = useSelection();
  const [loadSecondary, setLoadSecondary] = useState(false);
  const sessions = useSessions(year);
  const laps = useLaps(sessionKey);
  const drivers = useDrivers(sessionKey);
  const stints = useStints(sessionKey, loadSecondary);
  const pit = usePit(sessionKey, loadSecondary);
  const weather = useWeather(sessionKey, loadSecondary);
  const positions = usePosition(sessionKey, loadSecondary);
  const raceControl = useRaceControl(sessionKey, loadSecondary);

  useEffect(() => setLoadSecondary(false), [sessionKey]);

  const session = useMemo(
    () => (sessions.data || []).find((s) => s.session_key === sessionKey),
    [sessions.data, sessionKey]
  );

  const driverMap = useMemo(() => {
    const m = new Map();
    for (const d of drivers.data || []) m.set(d.driver_number, d);
    return m;
  }, [drivers.data]);

  // Fastest lap per driver, sorted.
  const leaderboard = useMemo(() => {
    const list = laps.data || [];
    const byDriver = new Map();
    for (const l of list) {
      const cur = byDriver.get(l.driver_number);
      if (!cur || (l.lap_duration != null && cur.lap_duration == null) || (l.lap_duration < cur.lap_duration)) {
        byDriver.set(l.driver_number, l);
      }
    }
    const arr = [...byDriver.values()].filter((l) => l.lap_duration != null);
    arr.sort((a, b) => a.lap_duration - b.lap_duration);
    return arr;
  }, [laps.data]);

  const fastest = leaderboard[0];

  const driverLaps = useMemo(() => {
    const list = (laps.data || []).filter((l) => l.driver_number === driverNumber && l.lap_duration != null);
    return list.sort((a, b) => a.lap_number - b.lap_number);
  }, [laps.data, driverNumber]);

  const weatherSummary = useMemo(() => {
    const w = weather.data || [];
    if (!w.length) return null;
    return {
      air: mean(w.map((x) => x.air_temperature)),
      track: mean(w.map((x) => x.track_temperature)),
      humidity: mean(w.map((x) => x.humidity)),
      rain: w.some((x) => x.rainfall > 0),
    };
  }, [weather.data]);

  if (!sessionKey) return <EmptyState msg="Select a season, Grand Prix and session to load the session overview." />;

  const loading = laps.isLoading || drivers.isLoading;

  return (
    <div className="space-y-4">
      <CircuitHero session={session} />

      {/* Session info */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
        <Card><div className="text-[10px] uppercase tracking-wider text-muted-foreground">Event</div><div className="text-sm font-medium">{session ? `${session.country_name}` : '—'}</div><div className="text-xs text-muted-foreground">{session?.circuit_short_name}</div></Card>
        <Card><div className="text-[10px] uppercase tracking-wider text-muted-foreground">Session</div><div className="text-sm font-medium">{session?.session_name || '—'}</div><div className="text-xs text-muted-foreground">{session?.session_type}</div></Card>
        <Card><div className="text-[10px] uppercase tracking-wider text-muted-foreground">Date</div><div className="text-sm font-medium">{session ? new Date(session.date_start).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</div></Card>
        <Card><div className="text-[10px] uppercase tracking-wider text-muted-foreground">Fastest Lap</div><div className="text-sm font-medium text-primary">{fastest ? formatLapTime(fastest.lap_duration) : '—'}</div><div className="text-xs text-muted-foreground">{fastest ? driverLabel(driverMap.get(fastest.driver_number)) : ''}</div></Card>
        {weatherSummary && (
          <>
            <Card><div className="text-[10px] uppercase tracking-wider text-muted-foreground">Track Temp</div><div className="text-sm font-medium">{weatherSummary.track != null ? `${weatherSummary.track.toFixed(1)}°C` : '—'}</div><div className="text-xs text-muted-foreground">Air {weatherSummary.air?.toFixed(1)}°C</div></Card>
            <Card><div className="text-[10px] uppercase tracking-wider text-muted-foreground">Conditions</div><div className="text-sm font-medium">{weatherSummary.rain ? 'Wet' : 'Dry'}</div><div className="text-xs text-muted-foreground">Hum {weatherSummary.humidity?.toFixed(0)}%</div></Card>
          </>
        )}
      </div>

      <RaceSummaryStats laps={laps.data} />

      {!loadSecondary && !loading && (
        <Card>
          <button
            type="button"
            onClick={() => setLoadSecondary(true)}
            className="text-sm text-primary hover:underline"
          >
            Load tyre strategy, pit stops, weather and race events
          </button>
        </Card>
      )}

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Skeleton className="h-64 w-full" /><Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <>
          {/* Fastest lap leaderboard */}
          <Card title="Fastest Lap Leaderboard">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-muted-foreground border-b border-border">
                    <th className="py-2 pr-3 font-medium">#</th>
                    <th className="py-2 pr-3 font-medium">Driver</th>
                    <th className="py-2 pr-3 font-medium">Team</th>
                    <th className="py-2 pr-3 font-medium text-right">Lap Time</th>
                    <th className="py-2 pr-3 font-medium text-right">S1</th>
                    <th className="py-2 pr-3 font-medium text-right">S2</th>
                    <th className="py-2 pr-3 font-medium text-right">S3</th>
                    <th className="py-2 pr-3 font-medium text-right">Speed Trap</th>
                  </tr>
                </thead>
                <tbody>
                  {leaderboard.map((l, i) => {
                    const d = driverMap.get(l.driver_number);
                    return (
                      <tr key={l.driver_number} className="border-b border-border/50 hover:bg-accent/30">
                        <td className="py-2 pr-3 text-muted-foreground">{i + 1}</td>
                        <td className="py-2 pr-3 font-medium" style={{ color: d ? `#${d.team_colour}` : undefined }}>
                          {driverLabel(d) || `#${l.driver_number}`}
                        </td>
                        <td className="py-2 pr-3 text-muted-foreground">{d?.team_name || '—'}</td>
                        <td className="py-2 pr-3 text-right font-mono">{formatLapTime(l.lap_duration)}</td>
                        <td className="py-2 pr-3 text-right font-mono text-muted-foreground">{formatSeconds(l.duration_sector_1)}</td>
                        <td className="py-2 pr-3 text-right font-mono text-muted-foreground">{formatSeconds(l.duration_sector_2)}</td>
                        <td className="py-2 pr-3 text-right font-mono text-muted-foreground">{formatSeconds(l.duration_sector_3)}</td>
                        <td className="py-2 pr-3 text-right font-mono text-muted-foreground">{l.st_speed != null ? `${l.st_speed} km/h` : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Lap time progression for selected driver */}
            <Card title={driverNumber != null ? `Lap Time Progression — ${driverLabel(driverMap.get(driverNumber))}` : 'Lap Time Progression'}>
              {driverLaps.length ? (
                <ResponsiveContainer width="100%" height={240}>
                  <LineChart data={driverLaps} margin={{ top: 5, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="lap_number" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }} stroke="hsl(var(--border))" label={{ value: 'Lap', position: 'insideBottom', offset: -2, fill: 'hsl(var(--muted-foreground))', fontSize: 10 }} />
                    <YAxis domain={['dataMin - 1', 'dataMax + 1']} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }} width={56} stroke="hsl(var(--border))" tickFormatter={(v) => formatLapTime(v)} />
                    <Tooltip
                      contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', fontSize: 12 }}
                      labelFormatter={(v) => `Lap ${v}`}
                      formatter={(v) => formatLapTime(v)}
                    />
                    <Line type="monotone" dataKey="lap_duration" stroke="hsl(var(--chart-1))" dot={false} strokeWidth={1.6} isAnimationActive={false} />
                    {fastest && fastest.driver_number === driverNumber && (
                      <ReferenceDot x={fastest.lap_number} y={fastest.lap_duration} r={4} fill="hsl(var(--chart-2))" stroke="hsl(var(--chart-2))" />
                    )}
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <EmptyState msg={driverNumber == null ? 'Select a driver to view lap progression.' : 'No lap data for this driver.'} />
              )}
            </Card>

            {/* Tyre strategy */}
            {loadSecondary && <Card title="Tyre Strategy">
              <TyreStrategy stints={stints.data} driverMap={driverMap} />
            </Card>}
          </div>

          {/* Pit stops */}
          {loadSecondary && <Card title="Pit Stops">
            <PitSummary pit={pit.data} driverMap={driverMap} />
          </Card>}

          {/* Position progression */}
          {loadSecondary && <Card title="Position Progression">
            <PositionProgression positions={positions.data} laps={laps.data} driverMap={driverMap} />
          </Card>}

          {loadSecondary && <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Speed trap ranking */}
            <Card title="Speed Trap Ranking">
              <SpeedTrapRanking laps={laps.data} driverMap={driverMap} />
            </Card>
            {/* Race control events */}
            <Card title="Race Control Events">
              <RaceControlEvents raceControl={raceControl.data} driverMap={driverMap} />
            </Card>
          </div>}
        </>
      )}
    </div>
  );
}

function TyreStrategy({ stints, driverMap }) {
  const list = stints || [];
  if (!list.length) return <EmptyState msg="No stint data available." />;
  const byDriver = new Map();
  for (const s of list) {
    if (!byDriver.has(s.driver_number)) byDriver.set(s.driver_number, []);
    byDriver.get(s.driver_number).push(s);
  }
  const drivers = [...byDriver.keys()].sort((a, b) => (driverLabel(driverMap.get(a)) || String(a)).localeCompare(driverLabel(driverMap.get(b)) || String(b)));
  const maxLap = Math.max(...list.map((s) => s.lap_end || 0));

  return (
    <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
      {drivers.map((dn) => {
        const d = driverMap.get(dn);
        const ss = byDriver.get(dn).sort((a, b) => a.stint_number - b.stint_number);
        return (
          <div key={dn} className="flex items-center gap-2">
            <div className="w-14 text-xs font-medium truncate" style={{ color: d ? `#${d.team_colour}` : undefined }}>
              {driverLabel(d) || `#${dn}`}
            </div>
            <div className="flex-1 flex gap-px h-5 bg-background rounded overflow-hidden">
              {ss.map((s) => {
                const w = ((s.lap_end - s.lap_start + 1) / maxLap) * 100;
                return (
                  <div
                    key={s.stint_number}
                    title={`${s.compound} · laps ${s.lap_start}–${s.lap_end}`}
                    style={{ width: `${w}%`, background: compoundColor(s.compound) }}
                    className="h-full min-w-[2px] flex items-center justify-center text-[9px] font-bold text-black/60"
                  >
                    {s.compound?.[0] || ''}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function PitSummary({ pit, driverMap }) {
  const list = pit || [];
  if (!list.length) return <EmptyState msg="No pit stop data available." />;
  const byDriver = new Map();
  for (const p of list) {
    if (!byDriver.has(p.driver_number)) byDriver.set(p.driver_number, []);
    byDriver.get(p.driver_number).push(p);
  }
  const drivers = [...byDriver.keys()].sort((a, b) => (driverLabel(driverMap.get(a)) || String(a)).localeCompare(driverLabel(driverMap.get(b)) || String(b)));
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-muted-foreground border-b border-border">
            <th className="py-2 pr-4 font-medium">Driver</th>
            <th className="py-2 pr-4 font-medium">Stops</th>
            <th className="py-2 pr-4 font-medium">Total time lost</th>
            <th className="py-2 pr-4 font-medium">Laps stopped</th>
          </tr>
        </thead>
        <tbody>
          {drivers.map((dn) => {
            const d = driverMap.get(dn);
            const stops = byDriver.get(dn).sort((a, b) => a.lap_number - b.lap_number);
            const total = stops.reduce((a, s) => a + (s.pit_duration || 0), 0);
            return (
              <tr key={dn} className="border-b border-border/50">
                <td className="py-2 pr-4 font-medium" style={{ color: d ? `#${d.team_colour}` : undefined }}>{driverLabel(d) || `#${dn}`}</td>
                <td className="py-2 pr-4">{stops.length}</td>
                <td className="py-2 pr-4 font-mono">{total.toFixed(3)}s</td>
                <td className="py-2 pr-4 font-mono text-muted-foreground">{stops.map((s) => s.lap_number).join(', ')}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
