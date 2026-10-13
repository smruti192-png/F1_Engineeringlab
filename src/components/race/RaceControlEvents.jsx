import React, { useMemo } from 'react';
import { driverLabel } from '@/lib/f1utils';

const FLAG_COLORS = {
  RED: 'text-red-400',
  YELLOW: 'text-yellow-400',
  'DOUBLE YELLOW': 'text-yellow-400',
  GREEN: 'text-green-400',
  CHEQUERED: 'text-muted-foreground',
  BLUE: 'text-blue-400',
};

// Flags, penalties and safety-car events from the race-control feed.
export default function RaceControlEvents({ raceControl, driverMap }) {
  const events = useMemo(() => {
    const list = raceControl || [];
    return list.slice().sort((a, b) => new Date(a.date) - new Date(b.date));
  }, [raceControl]);
  if (!events.length) return <div className="text-center text-muted-foreground py-8 text-sm">No race-control events.</div>;
  return (
    <div className="space-y-1 max-h-80 overflow-y-auto pr-1">
      {events.map((e, i) => {
        const color = FLAG_COLORS[e.flag_type] || 'text-muted-foreground';
        const d = e.driver_number != null ? driverMap.get(e.driver_number) : null;
        return (
          <div key={i} className="flex items-start gap-2 text-xs border-b border-border/40 py-1.5">
            <span className={`font-semibold uppercase tracking-wide ${color} w-28 shrink-0`}>{e.flag_type || '—'}</span>
            <span className="text-muted-foreground shrink-0 w-16">{e.lap_number != null ? `Lap ${e.lap_number}` : ''}</span>
            <span className="flex-1">{e.message || ''}{d ? ` · ${driverLabel(d)}` : ''}</span>
          </div>
        );
      })}
    </div>
  );
}
