import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceArea,
} from 'recharts';
import { Gauge, Zap, Footprints, RotateCw, Cog, Radio } from 'lucide-react';
import { formatElapsed } from '@/lib/f1utils';

function formatMetricValue(value, metric) {
  if (value == null) return '—';
  if (metric === 'speed') return Number(value).toFixed(2);
  if (metric === 'throttle' || metric === 'brake') return Math.round(Number(value)).toString();
  if (metric === 'n_gear') return Math.round(Number(value)).toString();
  return value;
}

function TelemetryTooltip({ active = false, payload = [], label = null, unit, metric, tooltipName }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-popover border border-border rounded px-2 py-1 text-xs shadow-lg">
      <div className="text-muted-foreground mb-0.5">{label != null ? formatElapsed(label) : ''}</div>
      <div className="font-medium mb-0.5">{tooltipName}</div>
      {payload.map((p) => (
        <div key={p.dataKey} style={{ color: p.color || p.stroke }}>
          {p.name}: {formatMetricValue(p.value, metric)}{unit}
        </div>
      ))}
    </div>
  );
}

// One synchronized telemetry metric chart. `data` is an array of points with a `t`
// field (seconds) plus the metric field. Pass the same syncId to link charts.
export default function MetricChart({
  data, dataKey, color, name, unit = '', domain, height = 170, syncId,
  step = false, secondKey = null, secondColor = null, secondName = null, firstName = null, metric = null, highlightRange = null,
}) {
  const metricKey = metric || dataKey.replace(/A$|B$/, '');
  const Icon = { speed: Gauge, throttle: Zap, brake: Footprints, rpm: RotateCw, n_gear: Cog, drs: Radio }[metricKey] || Gauge;
  return (
    <div className="bg-card/90 border border-white/[0.08] rounded-xl p-3 shadow-lg shadow-black/10">
      <div className="flex items-center justify-between mb-1">
        <span className="flex items-center gap-2 text-xs font-semibold tracking-wide text-foreground uppercase"><span className="rounded-md bg-primary/10 p-1 text-primary"><Icon className="h-3.5 w-3.5" /></span>{name}</span>
        <span className="text-[10px] font-mono text-muted-foreground">{unit}</span>
      </div>
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={data} syncId={syncId} margin={{ top: 5, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
          <XAxis
            dataKey="t"
            type="number"
            domain={[0, 'dataMax']}
            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }}
             tickFormatter={(v) => formatElapsed(v)}
            stroke="hsl(var(--border))"
          />
          <YAxis
            domain={domain}
            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }}
            width={44}
            stroke="hsl(var(--border))"
          />
          {highlightRange?.x2 > highlightRange?.x1 ? <ReferenceArea x1={highlightRange.x1} x2={highlightRange.x2} fill="hsl(var(--primary))" fillOpacity={0.08} strokeOpacity={0} /> : null}
          <Tooltip content={<TelemetryTooltip unit={unit} metric={metricKey} tooltipName={name.split(' — ')[0]} />} />
          <Line
            type={step ? 'stepAfter' : 'monotone'}
            dataKey={dataKey}
            name={firstName || name}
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
