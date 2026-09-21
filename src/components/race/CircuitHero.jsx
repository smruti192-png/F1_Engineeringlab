import React from 'react';
import CircuitMap from './CircuitMap';

// Hero banner for the race overview: event title + session/date on the left,
// the selected circuit's track map on the right. Imagery is secondary to data
// (compact, no full-bleed background) and changes per Grand Prix.
export default function CircuitHero({ session }) {
  return (
    <div className="bg-card border border-border rounded-lg overflow-hidden">
      <div className="flex flex-col md:flex-row">
        <div className="flex-1 p-5 flex flex-col justify-center gap-1 min-w-0">
          <div className="text-[10px] uppercase tracking-wider text-primary font-semibold">Grand Prix</div>
          <h2 className="text-2xl font-heading font-bold truncate">
            {session ? `${session.country_name} Grand Prix` : '—'}
          </h2>
          <div className="text-sm text-muted-foreground truncate">
            {session?.circuit_short_name}{session?.location ? ` · ${session.location}` : ''}
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            {session?.session_name}
            {session ? ` · ${new Date(session.date_start).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}` : ''}
          </div>
        </div>
        <div className="md:w-[320px] shrink-0 p-3">
          <CircuitMap circuitKey={session?.circuit_key} width={700} className="w-full h-40 md:h-44" imgClassName="w-full h-full" />
        </div>
      </div>
    </div>
  );
}