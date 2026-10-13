import React, { useEffect, useMemo } from 'react';
import { driverLabel, driverTeamColor, formatLapTime, formatRaceGap } from '@/lib/f1utils';

function latestByDriver(records, dateKey) {
  const latest = new Map();
  for (const record of Array.isArray(records) ? records : []) {
    if (!record || record.driver_number == null || !record[dateKey]) continue;
    const driverNumber = Number(record.driver_number);
    const recordTime = new Date(record[dateKey]).getTime();
    if (!Number.isFinite(driverNumber) || !Number.isFinite(recordTime)) continue;
    const current = latest.get(driverNumber);
    if (!current || recordTime >= new Date(current[dateKey]).getTime()) {
      latest.set(driverNumber, record);
    }
  }
  return latest;
}

function DriverCell({ driver }) {
  return (
    <span className="inline-flex items-center gap-2 font-medium">
      <span className="h-5 w-1 shrink-0 rounded-full" style={{ backgroundColor: driverTeamColor(driver) }} aria-hidden="true" />
      {driverLabel(driver)}
    </span>
  );
}

function Table({ children }) {
  return <div className="overflow-x-auto"><table className="w-full text-sm">{children}</table></div>;
}

export default function FinalResults({ session, laps, drivers, driversQuery, positions, intervals, positionsQuery, intervalsQuery, sessionResults }) {
  const driverMap = useMemo(() => new Map(
    (Array.isArray(drivers) ? drivers : [])
      .filter((driver) => (
        Number(driver.session_key) === Number(session?.session_key)
        && Number(driver.meeting_key) === Number(session?.meeting_key)
      ))
      .map((driver) => [Number(driver.driver_number), driver])
  ), [drivers, session?.meeting_key, session?.session_key]);

  const raceRows = useMemo(() => {
    const resultRows = sessionResults?.data?.rows || [];
    return resultRows
      .filter((record) => Number(record.session_key) === Number(session?.session_key) && Number(record.meeting_key) === Number(session?.meeting_key))
      .slice()
      .map((record, index) => ({ record, index }))
      .sort((a, b) => {
        const aPosition = a.record.position;
        const bPosition = b.record.position;
        const aClassified = aPosition != null && Number.isFinite(Number(aPosition));
        const bClassified = bPosition != null && Number.isFinite(Number(bPosition));
        if (aClassified && bClassified) return Number(aPosition) - Number(bPosition);
        if (aClassified) return -1;
        if (bClassified) return 1;
        return a.index - b.index;
      })
      .map(({ record }) => record)
      .map((record) => {
        return {
          position: record.position,
          driver: sessionResults?.data?.source === 'OpenF1'
            ? driverMap.get(Number(record.driver_number))
            : record.driver,
          gap: record.gap_to_leader,
          interval: record.interval,
          status: record.status,
        };
      });
  }, [sessionResults?.data?.rows, driverMap, session?.session_key, session?.meeting_key]);

  useEffect(() => {
    if (!import.meta.env.DEV || !sessionResults?.data || !raceRows.length) return;
    if (sessionResults.data.source === 'OpenF1' && (driversQuery?.isLoading || driversQuery?.isError)) return;
    const topThree = raceRows.slice(0, 3).map((row) => `${row.position}: ${driverLabel(row.driver)}`).join(' | ');
    console.info('Final Race Results:', {
      year: session?.year,
      GP: session?.meeting_official_name || session?.meeting_name || session?.country_name,
      selectedMeetingKey: session?.meeting_key,
      circuit: session?.circuit_short_name,
      Session: session?.session_name,
      session_key: session?.session_key,
      meeting_key: session?.meeting_key,
      session_type: session?.session_type,
      Source: sessionResults.data.source,
      resultSessionKey: sessionResults.data.rows?.[0]?.session_key,
      resultMeetingKey: sessionResults.data.rows?.[0]?.meeting_key,
      driverMetadataSessionKeys: [...new Set((drivers || []).map((driver) => driver.session_key))],
      driverMetadataMeetingKeys: [...new Set((drivers || []).map((driver) => driver.meeting_key))],
      P1DriverNumber: raceRows[0]?.driver?.driver_number,
      P2DriverNumber: raceRows[1]?.driver?.driver_number,
      P3DriverNumber: raceRows[2]?.driver?.driver_number,
      P1: topThree.split(' | ')[0] || null,
      P2: topThree.split(' | ')[1] || null,
      P3: topThree.split(' | ')[2] || null,
    });
  }, [raceRows, session, sessionResults?.data]);

  const qualifyingRows = useMemo(() => {
    const start = Date.parse(session?.date_start);
    const finalPositions = latestByDriver(positions, 'date');
    const best = new Map();
    for (const lap of laps || []) {
      const elapsed = (Date.parse(lap.date_start) - start) / 1000;
      if (!Number.isFinite(elapsed) || lap.lap_duration == null) continue;
      const phase = elapsed < 18 * 60 ? 'q1' : elapsed < 33 * 60 ? 'q2' : 'q3';
      const current = best.get(lap.driver_number) || {};
      if (current[phase] == null || lap.lap_duration < current[phase].lap_duration) {
        current[phase] = lap;
      }
      best.set(lap.driver_number, current);
    }
    return [...best.entries()]
      .map(([driverNumber, times]) => ({
        driver: driverMap.get(driverNumber),
        times,
        final: times.q3 || times.q2 || times.q1,
        position: finalPositions.get(driverNumber)?.position,
      }))
      .filter((row) => row.final)
      .sort((a, b) => (a.position ?? Number.MAX_SAFE_INTEGER) - (b.position ?? Number.MAX_SAFE_INTEGER) || a.final.lap_duration - b.final.lap_duration);
  }, [session?.date_start, laps, positions, driverMap]);

  const isRaceClassification = session?.session_type === 'Race' || session?.session_name === 'Race';
  const isSprintClassification = session?.session_type === 'Sprint' || session?.session_name === 'Sprint';

  if (isRaceClassification || isSprintClassification) {
    return (
      <div>
        <h3 className="text-sm font-semibold mb-3">{isSprintClassification ? 'Sprint Classification' : 'Final Race Classification'}</h3>
        {sessionResults?.isLoading || (sessionResults?.data?.source === 'OpenF1' && driversQuery?.isLoading) ? <div className="text-center text-muted-foreground py-8 text-sm">Loading final classification...</div> : null}
        {sessionResults?.isError ? <div className="text-center text-muted-foreground py-8 text-sm">{sessionResults.error?.code === 'live_session_restricted' ? 'OpenF1 has temporarily restricted unauthenticated access while a live session is active.' : 'Final classification data is temporarily unavailable.'}</div> : null}
        {sessionResults?.data?.source === 'OpenF1' && driversQuery?.isError ? <div className="text-center text-muted-foreground py-8 text-sm">Driver metadata for this session is temporarily unavailable.</div> : null}
        {!sessionResults?.isLoading && !sessionResults?.isError && !(sessionResults?.data?.source === 'OpenF1' && (driversQuery?.isLoading || driversQuery?.isError)) ? <>
        <Table>
          <thead><tr className="text-left text-muted-foreground border-b border-border">
            <th className="py-2 pr-3 font-medium">Pos</th><th className="py-2 pr-3 font-medium">Driver</th><th className="py-2 pr-3 font-medium">Team</th><th className="py-2 pr-3 font-medium">Status</th><th className="py-2 pr-3 font-medium text-right">Gap</th><th className="py-2 pr-3 font-medium text-right">Interval</th>
          </tr></thead>
          <tbody>{raceRows.map((row) => <tr key={row.position} className="border-b border-border/50">
            <td className="py-2 pr-3">{row.position != null ? `P${row.position}` : '—'}</td><td className="py-2 pr-3"><DriverCell driver={row.driver} /></td><td className="py-2 pr-3 text-muted-foreground">{row.driver?.team_name || '—'}</td><td className="py-2 pr-3 text-muted-foreground">{row.status || '—'}</td><td className="py-2 pr-3 text-right font-mono">{formatRaceGap(row.gap, row.position)}</td><td className="py-2 pr-3 text-right font-mono">{formatRaceGap(row.interval, row.position)}</td>
          </tr>)}</tbody>
        </Table>
        {!raceRows.length && <div className="text-center text-muted-foreground py-8 text-sm">No final classification data available.</div>}
        </> : null}
      </div>
    );
  }

  return (
    <div>
      <h3 className="text-sm font-semibold mb-3">Final Qualifying Classification</h3>
      <Table>
        <thead><tr className="text-left text-muted-foreground border-b border-border">
          <th className="py-2 pr-3 font-medium">Pos</th><th className="py-2 pr-3 font-medium">Driver</th><th className="py-2 pr-3 font-medium">Team</th><th className="py-2 pr-3 font-medium text-right">Q1</th><th className="py-2 pr-3 font-medium text-right">Q2</th><th className="py-2 pr-3 font-medium text-right">Q3</th><th className="py-2 pr-3 font-medium text-right">Final Qualifying Time</th>
        </tr></thead>
        <tbody>{qualifyingRows.map((row, index) => <tr key={row.driver?.driver_number || index} className="border-b border-border/50">
          <td className="py-2 pr-3">P{row.position ?? index + 1}</td><td className="py-2 pr-3"><DriverCell driver={row.driver} /></td><td className="py-2 pr-3 text-muted-foreground">{row.driver?.team_name || '—'}</td><td className="py-2 pr-3 text-right font-mono">{formatLapTime(row.times.q1?.lap_duration)}</td><td className="py-2 pr-3 text-right font-mono">{formatLapTime(row.times.q2?.lap_duration)}</td><td className="py-2 pr-3 text-right font-mono">{formatLapTime(row.times.q3?.lap_duration)}</td><td className="py-2 pr-3 text-right font-mono">{formatLapTime(row.final.lap_duration)}</td>
        </tr>)}</tbody>
      </Table>
      {!qualifyingRows.length && <div className="text-center text-muted-foreground py-8 text-sm">No final qualifying data available.</div>}
    </div>
  );
}
