import React, { useMemo } from 'react';
import { speedTrapRanking, driverLabel, driverTeamColor } from '@/lib/f1utils';

// Top speed-trap readings across the session, from lightweight lap data.
export default function SpeedTrapRanking({ laps, driverMap }) {
  const ranking = useMemo(() => speedTrapRanking(laps).slice(0, 10), [laps]);
  if (!ranking.length) return <div className="text-center text-muted-foreground py-8 text-sm">No speed-trap data available.</div>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-muted-foreground border-b border-border">
            <th className="py-2 pr-3 font-medium">#</th>
            <th className="py-2 pr-3 font-medium">Driver</th>
            <th className="py-2 pr-3 font-medium">Team</th>
            <th className="py-2 pr-3 font-medium text-right">Speed Trap</th>
            <th className="py-2 pr-3 font-medium text-right">Lap</th>
          </tr>
        </thead>
        <tbody>
          {ranking.map((l, i) => {
            const d = driverMap.get(l.driver_number);
            return (
              <tr key={`${l.driver_number}-${l.lap_number}`} className="border-b border-border/50">
                <td className="py-2 pr-3 text-muted-foreground">{i + 1}</td>
                <td className="py-2 pr-3 font-medium" style={{ color: d ? driverTeamColor(d) : undefined }}>{driverLabel(d) || `#${l.driver_number}`}</td>
                <td className="py-2 pr-3 text-muted-foreground">{d?.team_name || '—'}</td>
                <td className="py-2 pr-3 text-right font-mono text-primary">{l.st_speed} km/h</td>
                <td className="py-2 pr-3 text-right font-mono text-muted-foreground">{l.lap_number}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
