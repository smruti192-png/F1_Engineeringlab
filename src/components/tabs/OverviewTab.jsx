import React, { useEffect, useMemo } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceDot } from 'recharts';
import { useSelection } from '@/context/SelectionContext';
import { useLaps, useDrivers, useStints, usePit, useWeather, useSessionResults } from '@/hooks/useOpenF1';
import { useSessions } from '@/hooks/useOpenF1';
import { formatLapTime, formatSeconds, driverLabel, driverTeamColor, compoundColor, mean, qualifyingFlyingLaps } from '@/lib/f1utils';
import { useIntervals, usePosition, useRaceControl } from '@/hooks/useOpenF1';
import RaceSummaryStats from '@/components/race/RaceSummaryStats';
import PositionProgression from '@/components/race/PositionProgression';
import SpeedTrapRanking from '@/components/race/SpeedTrapRanking';
import RaceControlEvents from '@/components/race/RaceControlEvents';
import CircuitHero from '@/components/race/CircuitHero';
import FinalResults from '@/components/race/FinalResults';
import Definition from '@/components/Definition';

function Card({ title, children, className = '' }) {
  return (
    <div className={`bg-card/90 border border-white/[0.08] rounded-xl p-4 shadow-lg shadow-black/10 ${className}`}>
      {title && <h3 className="text-sm font-semibold mb-4 text-foreground tracking-tight">{title}</h3>}
      {children}
    </div>
  );
}

function EmptyState({ msg }) {
  return <div className="text-center text-muted-foreground py-16 text-sm">{msg}</div>;
}

function QueryState({ query, emptyMessage = 'No data available.' }) {
  if (query.isLoading) return <div className="text-center text-muted-foreground py-8 text-sm">Loading...</div>;
  if (query.isError) {
    const restricted = query.error?.code === 'live_session_restricted';
    return <div className="text-center text-muted-foreground py-8 text-sm">{restricted ? 'OpenF1 has temporarily restricted unauthenticated access while a live session is active.' : 'Data is temporarily unavailable.'}</div>;
  }
  if (!query.data?.length) return <EmptyState msg={emptyMessage} />;
  return null;
}

export default function OverviewTab() {
  const { year, meetingKey, sessionKey, driverNumber } = useSelection();
  const sessions = useSessions(year);
  const laps = useLaps(sessionKey);
  const drivers = useDrivers(sessionKey, meetingKey);

  const session = useMemo(
    () => (sessions.data || []).find((s) => (
      Number(s.session_key) === Number(sessionKey)
      && (meetingKey == null || Number(s.meeting_key) === Number(meetingKey))
    )),
    [sessions.data, meetingKey, sessionKey]
  );
  const stints = useStints(sessionKey);
  const pit = usePit(sessionKey);
  const weather = useWeather(sessionKey);
  const positions = usePosition(sessionKey);
  const raceControl = useRaceControl(sessionKey);
  const intervals = useIntervals(sessionKey, session?.session_type === 'Race' || session?.session_name === 'Race' || session?.session_type === 'Sprint' || session?.session_name === 'Sprint');
  const isRaceSession = session?.session_type === 'Race' || session?.session_name === 'Race';
  const isPracticeSession = session?.session_type === 'Practice' || session?.session_name?.startsWith('Practice');
  const isSprintQualifyingSession = session?.session_type === 'Sprint Qualifying' || session?.session_name === 'Sprint Qualifying';
  const isQualifyingSession = session?.session_type === 'Qualifying' || session?.session_name === 'Qualifying' || isSprintQualifyingSession;
  const isSprintSession = session?.session_type === 'Sprint' || session?.session_name === 'Sprint';
  const isRaceFormatSession = isRaceSession || isSprintSession;
  const sessionResults = useSessionResults(sessionKey, meetingKey, session, sessions.data, year, session == null || isRaceFormatSession);

  useEffect(() => {
    if (!import.meta.env.DEV || !sessionKey) return;
    console.info('[F1 Engineering Lab] Selection trace', {
      year,
      GP: session?.meeting_official_name || session?.meeting_name || session?.country_name,
      selectedMeetingKey: meetingKey != null ? Number(meetingKey) : null,
      selectedSessionKey: Number(sessionKey),
      resolvedSession: session ? {
        session_key: Number(session.session_key),
        meeting_key: Number(session.meeting_key),
        session_name: session.session_name,
        session_type: session.session_type,
      } : null,
    });
  }, [meetingKey, session, sessionKey, year]);

  useEffect(() => {
    if (!import.meta.env.DEV || !sessionKey) return;
    const statuses = {
      sessions: sessions.status,
      laps: laps.status,
      drivers: drivers.status,
      sessionResult: sessionResults.status,
    };
    if (Object.values(statuses).some((status) => status === 'error' || status === 'pending')) {
      console.info('[Session]', {
        selected_meeting_key: meetingKey != null ? Number(meetingKey) : null,
        selected_session_key: Number(sessionKey),
        query_status: statuses,
      });
    }
  }, [drivers.status, laps.status, meetingKey, sessionKey, sessionResults.status, sessions.status]);

  const driverMap = useMemo(() => {
    const m = new Map();
    for (const d of drivers.data || []) m.set(d.driver_number, d);
    return m;
  }, [drivers.data]);

  // Fastest lap per driver, sorted.
  const leaderboard = useMemo(() => {
    if (isPracticeSession) {
      const fastestByDriver = new Map();
      for (const lap of laps.data || []) {
        if (lap.lap_duration == null) continue;
        const current = fastestByDriver.get(lap.driver_number);
        if (!current || lap.lap_duration < current.lap_duration) fastestByDriver.set(lap.driver_number, lap);
      }
      return (drivers.data || [])
        .map((driver) => fastestByDriver.get(driver.driver_number) || { driver_number: driver.driver_number })
        .sort((a, b) => {
          if (a.lap_duration == null) return 1;
          if (b.lap_duration == null) return -1;
          return a.lap_duration - b.lap_duration;
        });
    }

    const list = isQualifyingSession ? qualifyingFlyingLaps(laps.data) : (laps.data || []);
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
  }, [drivers.data, isPracticeSession, isQualifyingSession, laps.data]);

  const fastest = leaderboard.find((lap) => lap.lap_duration != null);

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

      <RaceSummaryStats laps={laps.data} isQualifying={isQualifyingSession} />

      {(isRaceSession || isQualifyingSession || isSprintSession) ? (
         <Card><FinalResults session={session} laps={laps.data} drivers={drivers.data} driversQuery={drivers} positions={positions.data} intervals={intervals.data} positionsQuery={positions} intervalsQuery={intervals} sessionResults={sessionResults} /></Card>
      ) : null}

      <>
          {/* Fastest lap leaderboard remains for non-classification sessions. */}
          {!isRaceSession && <Card title="Fastest Lap Leaderboard">
            {isPracticeSession && (drivers.isLoading || laps.isLoading) ? <div className="text-center text-muted-foreground py-8 text-sm">Loading practice data...</div> : null}
            {isPracticeSession && !drivers.isLoading && !laps.isLoading && (drivers.isError || laps.isError) ? <div className="text-center text-muted-foreground py-8 text-sm">Practice data is temporarily unavailable.</div> : null}
            {isPracticeSession && !drivers.isLoading && !laps.isLoading && !drivers.isError && !laps.isError && !drivers.data?.length ? <div className="text-center text-muted-foreground py-8 text-sm">No Practice driver data available.</div> : null}
            {(!isPracticeSession || (!drivers.isLoading && !laps.isLoading && !drivers.isError && !laps.isError && drivers.data?.length > 0)) && <div className="overflow-x-auto">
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
                         <td className="py-2 pr-3 font-medium" style={{ color: d ? driverTeamColor(d) : undefined }}>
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
            </div>}
          </Card>}

          {(isRaceFormatSession || isPracticeSession) && <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Lap time progression for selected driver */}
            {isRaceFormatSession && <Card title={driverNumber != null ? `Lap Time Progression — ${driverLabel(driverMap.get(driverNumber))}` : 'Lap Time Progression'}>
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
            </Card>}

            {/* Tyre strategy */}
             { (isRaceSession || isSprintSession || isPracticeSession) && <Card title={<><span>Tyre Strategy</span><Definition term="Stint" /></>}>
               <QueryState query={stints} emptyMessage="No data available." />
               {!stints.isLoading && !stints.isError && stints.data?.length ? <TyreStrategy stints={stints.data} driverMap={driverMap} /> : null}
             </Card>}
          </div>}

          {/* Pit stops */}
           {(isRaceSession || isSprintSession) && <Card title={<><span>Pit Stops</span><Definition term="Pit Stop" /></>}>
             <QueryState query={pit} emptyMessage="No data available." />
             {!pit.isLoading && !pit.isError && pit.data?.length ? <PitSummary pit={pit.data} driverMap={driverMap} /> : null}
           </Card>}

           {/* Position progression */}
            {isRaceFormatSession && <Card title="Position Progression">
             {positions.isLoading ? <div className="text-center text-muted-foreground py-8 text-sm">Loading position data...</div> : null}
             {positions.isError ? <div className="text-center text-muted-foreground py-8 text-sm">Position progression data is temporarily unavailable.</div> : null}
             {!positions.isLoading && !positions.isError ? <PositionProgression positions={positions.data} laps={laps.data} driverMap={driverMap} /> : null}
            </Card>}

           {isRaceSession && <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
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
             <div className="w-14 text-xs font-medium truncate" style={{ color: d ? driverTeamColor(d) : undefined }}>
              {driverLabel(d) || `#${dn}`}
            </div>
              <div className="flex-1 flex gap-1 h-7 bg-background/80 rounded-md overflow-hidden p-1">
               {ss.map((s) => {
                const w = ((s.lap_end - s.lap_start + 1) / maxLap) * 100;
                return (
                  <div
                    key={s.stint_number}
                    title={`${s.compound} · laps ${s.lap_start}–${s.lap_end}`}
                    style={{ width: `${w}%`, background: compoundColor(s.compound) }}
                    className="h-full min-w-[5px] rounded-sm flex items-center justify-center text-[9px] font-bold text-black/70 shadow-inner"
                  >
                    <span className="sr-only">{s.compound || 'Unknown'} tyre</span>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
      <div className="mt-3 flex flex-wrap gap-3 border-t border-border/60 pt-3 text-[10px] uppercase tracking-wider text-muted-foreground">
        {['Soft', 'Medium', 'Hard'].map((compound) => <span key={compound} className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full border border-black/20" style={{ background: compoundColor(compound) }} />{compound}</span>)}
      </div>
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
                <td className="py-2 pr-4 font-medium" style={{ color: d ? driverTeamColor(d) : undefined }}>{driverLabel(d) || `#${dn}`}</td>
                <td className="py-2 pr-4">{stops.length}</td>
                <td className="py-2 pr-4 font-mono">{formatLapTime(total)}</td>
                <td className="py-2 pr-4 font-mono text-muted-foreground">{stops.map((s) => s.lap_number).join(', ')}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
