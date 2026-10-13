import React, { useMemo } from 'react';
import {
  Select, SelectTrigger, SelectValue, SelectContent, SelectItem,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import SearchableSelect from '@/components/SearchableSelect';
import CircuitMap from '@/components/race/CircuitMap';
import CountryFlag from '@/components/CountryFlag';
import { useSelection } from '@/context/SelectionContext';
import { useSessions, useLaps, useDrivers } from '@/hooks/useOpenF1';
import { driverLabel, driverTeamColor, lapSignificance } from '@/lib/f1utils';
import { cn } from '@/lib/utils';
import Definition from '@/components/Definition';

const YEARS = [2026, 2025, 2024, 2023];

function Field({ label, children, width }) {
  return (
    <div className="flex flex-col gap-1 min-w-0" style={{ width }}>
      <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">{label}</span>
      {children}
    </div>
  );
}

function ModeToggle({ mode, setMode }) {
  const options = [{ v: 'race', label: 'Full Race' }, { v: 'lap', label: 'Individual Lap' }];
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">Mode</span>
      <div className="flex rounded-md border border-border overflow-hidden h-9">
        {options.map((o) => (
          <button
            key={o.v}
            type="button"
            onClick={() => setMode(o.v)}
            className={cn(
              'px-3 text-xs font-medium transition-colors',
              mode === o.v ? 'bg-primary text-primary-foreground' : 'bg-transparent text-muted-foreground hover:bg-accent hover:text-accent-foreground'
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function SelectionHeader() {
  const {
    year, setYear, meetingKey, setMeetingKey, sessionKey, setSessionKey,
    driverNumber, setDriverNumber, lapNumber, setLapNumber,
    resetComparison,
    mode, setMode,
  } = useSelection();
  const sessions = useSessions(year);
  const laps = useLaps(sessionKey);
  const drivers = useDrivers(sessionKey, meetingKey);

  // Group sessions into Grand Prix (meetings), capturing searchable fields.
  const meetings = useMemo(() => {
    const list = sessions.data || [];
    const map = new Map();
    for (const s of list) {
      if (!map.has(s.meeting_key)) {
        map.set(s.meeting_key, {
          meeting_key: s.meeting_key,
          country: s.country_name || '',
          circuit: s.circuit_short_name || '',
          location: s.location || '',
          gpName: s.meeting_official_name || s.meeting_name || `${s.country_name || ''} Grand Prix`,
          label: `${s.country_name || 'Unknown'} — ${s.circuit_short_name || ''}`.trim(),
          sessions: [],
        });
      }
      map.get(s.meeting_key).sessions.push(s);
    }
    const arr = [...map.values()];
    arr.forEach((m) => m.sessions.sort((a, b) => new Date(a.date_start) - new Date(b.date_start)));
    arr.sort((a, b) => new Date(b.sessions[0].date_start) - new Date(a.sessions[0].date_start));
    return arr;
  }, [sessions.data]);

  const selectedMeeting = meetings.find((m) => Number(m.meeting_key) === Number(meetingKey));
  const resolvedSession = selectedMeeting?.sessions.find((s) => Number(s.session_key) === Number(sessionKey));
  const resolvedMeetingKey = resolvedSession?.meeting_key ?? meetingKey;
  const meetingSessions = selectedMeeting?.sessions || [];
  const selectedCircuitKey = selectedMeeting?.sessions[0]?.circuit_key;

  const driverList = useMemo(() => {
    const list = (drivers.data || []).slice().sort((a, b) => driverLabel(a).localeCompare(driverLabel(b)));
    return list;
  }, [drivers.data]);

  const driverLaps = useMemo(() => {
    const list = (laps.data || []).filter((l) => l.driver_number === driverNumber);
    return list.sort((a, b) => a.lap_number - b.lap_number);
  }, [laps.data, driverNumber]);

  const onYear = (v) => { setYear(Number(v)); setMeetingKey(null); setSessionKey(null); setDriverNumber(null); setLapNumber(null); resetComparison(); };
  const onMeeting = (v) => { setMeetingKey(Number(v)); setSessionKey(null); setDriverNumber(null); setLapNumber(null); resetComparison(); };
  const onSession = (v) => { setSessionKey(Number(v)); setDriverNumber(null); setLapNumber(null); resetComparison(); };
  const onDriver = (v) => { setDriverNumber(Number(v)); setLapNumber(null); };
  const onLap = (v) => setLapNumber(Number(v));

  const loading = sessions.isLoading;

  const gpItems = meetings.map((m) => {
    const race = m.sessions.find((s) => s.session_name === 'Race' || s.session_type === 'Race');
    const completed = race?.date_end ? new Date(race.date_end).getTime() <= Date.now() : false;
    const countryName = race?.country_name || m.sessions[0]?.country_name;
    const countryCode = race?.country_code || m.sessions[0]?.country_code;
    return {
      value: m.meeting_key,
      label: m.gpName,
      leading: <CountryFlag countryName={countryName} countryCode={countryCode} />,
      sublabel: `${m.circuit}${m.location ? ` · ${m.location}` : ''} · ${completed ? 'Completed' : 'Upcoming'}`,
      keywords: `${m.country} ${m.circuit} ${m.location} ${m.gpName}`,
    };
  });

  const driverItems = driverList.map((d) => ({
    value: d.driver_number,
    label: `${driverLabel(d)} · ${d.full_name || `#${d.driver_number}`}`,
    sublabel: d.team_name || '',
    keywords: `${d.full_name || ''} ${d.name_acronym || ''} ${d.driver_number} ${d.team_name || ''}`,
    leading: <span className="h-5 w-1 shrink-0 rounded-full" style={{ backgroundColor: driverTeamColor(d) }} aria-hidden="true" />,
  }));

  return (
    <div className="border-b border-white/[0.08] bg-card/80 shadow-lg shadow-black/10 backdrop-blur">
      <div className="max-w-[1400px] mx-auto px-4 py-4">
         <div className="flex flex-wrap items-end gap-3">
          <Field label="Season" width="110px">
            <Select value={String(year)} onValueChange={onYear}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {YEARS.map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>

          <Field label="Grand Prix" width="280px">
            {loading ? <Skeleton className="h-9 w-full" /> : (
              <div className="flex gap-2 items-end">
                <div className="flex-1 min-w-0">
                  <SearchableSelect
                     value={resolvedMeetingKey}
                    onValueChange={onMeeting}
                    placeholder="Search Grand Prix or circuit..."
                    items={gpItems}
                    emptyText="No Grand Prix found."
                  />
                </div>
                 {selectedCircuitKey != null && (
                   <CircuitMap circuitKey={selectedCircuitKey} width={120} className="w-10 h-9 shrink-0 rounded-lg border border-primary/30 bg-primary/5" imgClassName="w-full h-full" />
                )}
              </div>
            )}
          </Field>

          <Field label="Session" width="170px">
             <Select value={sessionKey ? String(sessionKey) : undefined} onValueChange={onSession} disabled={!resolvedMeetingKey}>
              <SelectTrigger><SelectValue placeholder="Select session" /></SelectTrigger>
              <SelectContent>
                {meetingSessions.map((s) => (
                  <SelectItem key={s.session_key} value={String(s.session_key)}>{s.session_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field label="Driver" width="220px">
            <SearchableSelect
              value={driverNumber}
              onValueChange={onDriver}
              placeholder="Search driver..."
              items={driverItems}
              disabled={!sessionKey}
              emptyText="No driver found."
            />
          </Field>

           <Field label={<><span>Lap</span><Definition term="Lap Significance" /></>} width="120px">
            <Select value={lapNumber != null ? String(lapNumber) : undefined} onValueChange={onLap} disabled={mode === 'race' || driverNumber == null}>
              <SelectTrigger><SelectValue placeholder="Lap" /></SelectTrigger>
              <SelectContent>
                {driverLaps.map((l) => (
                    <SelectItem key={l.lap_number} value={String(l.lap_number)}>
                     {(() => { const significance = lapSignificance(l, driverLaps); return `${significance.marker} Lap ${l.lap_number}${l.is_pit_out_lap ? ' (out)' : ''}`; })()}
                   </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <ModeToggle mode={mode} setMode={setMode} />

          {sessions.isError && (
            <span className="text-xs text-destructive ml-2">
              {sessions.error && 'code' in sessions.error && sessions.error.code === 'live_session_restricted'
                ? 'OpenF1 has temporarily restricted unauthenticated access while a live session is active.'
                : 'Failed to load sessions.'}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
