import React, { useMemo } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { buildPositionProgression, driverLabel } from '@/lib/f1utils';

// Per-lap position for every driver, coloured by team. P1 is at the top.
export default function PositionProgression({ positions, laps, driverMap }) {
  const { data, drivers } = useMemo(() => buildPositionProgression(positions, laps), [positions, laps]);
  if (!data.length) return <div className="text-center text-muted-foreground py-8 text-sm">No position data available.</div>;
  const present = data.flatMap((d) => drivers.map((dn) => d[dn]).filter((v) => v != null));
  const maxPos = present.length ? Math.max(...present) : 1;
  return (
    <ResponsiveContainer width="100%" height={320}>
      <LineChart data={data} margin={{ top: 5, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis dataKey="lap" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }} stroke="hsl(var(--border))" label={{ value: 'Lap', position: 'insideBottom', offset: -2, fill: 'hsl(var(--muted-foreground))', fontSize: 10 }} />
        <YAxis reversed domain={[1, maxPos]} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }} width={28} stroke="hsl(var(--border))" allowDecimals={false} />
        <Tooltip
          contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', fontSize: 12 }}
          labelFormatter={(v) => `Lap ${v}`}
          formatter={(v, name) => [v != null ? `P${v}` : '—', driverLabel(driverMap.get(Number(name))) || `#${name}`]}
        />
        {drivers.map((dn) => {
          const d = driverMap.get(dn);
          const color = d?.team_colour ? `#${d.team_colour}` : 'hsl(var(--muted-foreground))';
          return <Line key={dn} type="monotone" dataKey={dn} stroke={color} dot={false} strokeWidth={1.4} isAnimationActive={false} connectNulls />;
        })}
      </LineChart>
    </ResponsiveContainer>
  );
}