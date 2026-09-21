import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';

function TelemetryTooltip({ active, payload, label, unit }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-popover border border-border rounded px-2 py-1 text-xs shadow-lg">
      <div className="text-muted-foreground mb-0.5">{label != null ? `${label.toFixed(2)}s` : ''}</div>
      {payload.map((p) => (
        <div key={p.dataKey} style={{ color: p.color || p.stroke }}>
          {p.name}: {p.value != null ? p.value : '—'}{unit}
        </div>
      ))}
    </div>
  );
}

// One synchronized telemetry metric chart. `data` is an array of points with a `t`
// field (seconds) plus the metric field. Pass the same syncId to link charts.
export default function MetricChart({
  data, dataKey, color, name, unit = '', domain, height = 170, syncId,
  step = false, secondKey, secondColor, secondName,
}) {
  return (
    <div className="bg-card border border-border rounded-lg p-3">
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{name}</span>
        <span className="text-xs text-muted-foreground">{unit}</span>
      </div>
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={data} syncId={syncId} margin={{ top: 5, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
          <XAxis
            dataKey="t"
            type="number"
            domain={[0, 'dataMax']}
            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }}
            tickFormatter={(v) => `${v.toFixed(0)}s`}
            stroke="hsl(var(--border))"
          />
          <YAxis
            domain={domain}
            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }}
            width={44}
            stroke="hsl(var(--border))"
          />
          <Tooltip content={<TelemetryTooltip unit={unit} />} />
          <Line
            type={step ? 'stepAfter' : 'monotone'}
            dataKey={dataKey}
            name={name}
            stroke={color}
            dot={false}
            strokeWidth={1.6}
            isAnimationActive={false}
          />
          {secondKey && (
            <Line
              type={step ? 'stepAfter' : 'monotone'}
              dataKey={secondKey}
              name={secondName}
              stroke={secondColor}
              dot={false}
              strokeWidth={1.6}
              isAnimationActive={false}
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}