import React, { useMemo } from 'react';
import { useSelection } from '@/context/SelectionContext';
import { useLaps, useDrivers, useLapTelemetry } from '@/hooks/useOpenF1';
import { formatLapTime, formatSeconds, driverLabel, mean, maxVal } from '@/lib/f1utils';
import MetricChart from '@/components/charts/MetricChart';
import { Skeleton } from '@/components/ui/skeleton';
import { Gauge, Timer, Flag, Zap, Radio } from 'lucide-react';

function Stat({ label, value, accent, icon: Icon = Gauge }) {
  return (
    <div className="bg-card/90 border border-white/[0.08] rounded-xl p-3 shadow-lg shadow-black/10">
      <div className="mb-2 flex items-center gap-2 text-[10px] uppercase tracking-wider text-muted-foreground"><Icon className="h-3.5 w-3.5 text-primary" />{label}</div>
      <div className={`text-lg font-semibold font-mono ${accent || ''}`}>{value}</div>
    </div>
  );
}

export default function TelemetryTab() {
  const { meetingKey, sessionKey, driverNumber, lapNumber } = useSelection();
  const laps = useLaps(sessionKey);
  const drivers = useDrivers(sessionKey, meetingKey);

  const lap = useMemo(
    () => (laps.data || []).find((l) => l.driver_number === driverNumber && l.lap_number === lapNumber),
    [laps.data, driverNumber, lapNumber]
  );

  const driver = useMemo(
    () => (drivers.data || []).find((d) => d.driver_number === driverNumber),
    [drivers.data, driverNumber]
  );

  const telemetry = useLapTelemetry(sessionKey, driverNumber, lap);

  if (!sessionKey || driverNumber == null || lapNumber == null) {
    return <div className="text-center text-muted-foreground py-16 text-sm">Select a driver and a lap to view telemetry channels.</div>;
  }

  if (telemetry.isLoading) {
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3"><Skeleton className="h-16" /><Skeleton className="h-16" /><Skeleton className="h-16" /><Skeleton className="h-16" /><Skeleton className="h-16" /></div>
        <Skeleton className="h-40 w-full" /><Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (telemetry.isError) {
    const restricted = telemetry.error && 'code' in telemetry.error && telemetry.error.code === 'live_session_restricted';
    return <div className="text-center text-muted-foreground py-16 text-sm">
      {restricted
        ? 'OpenF1 has temporarily restricted unauthenticated telemetry while a live session is active.'
        : 'Telemetry is unavailable for this lap.'}
    </div>;
  }

  const data = telemetry.data || [];
  if (!data.length) {
    return <div className="text-center text-muted-foreground py-16 text-sm">No telemetry samples available for this lap.</div>;
  }

  const speeds = data.map((d) => d.speed);
  const topSpeed = maxVal(speeds);
  const avgSpeed = mean(speeds);

  return (
    <div className="space-y-4">
      {/* Lap header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h2 className="text-base font-semibold">
            {driver ? driverLabel(driver) : `#${driverNumber}`} · Lap {lapNumber}
            <span className="text-muted-foreground font-normal ml-2">{driver?.team_name}</span>
          </h2>
        </div>
        <div className="text-sm text-muted-foreground">
          {lap?.is_pit_out_lap ? 'Pit out lap · ' : ''}{data.length} samples
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Stat label="Lap Time" value={formatLapTime(lap?.lap_duration)} accent="text-primary" icon={Timer} />
        <Stat label="Sector 1" value={formatSeconds(lap?.duration_sector_1)} icon={Flag} />
        <Stat label="Sector 2" value={formatSeconds(lap?.duration_sector_2)} icon={Flag} />
        <Stat label="Sector 3" value={formatSeconds(lap?.duration_sector_3)} icon={Flag} />
        <Stat label="Top Speed" value={topSpeed != null ? `${topSpeed} km/h` : '—'} icon={Gauge} />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <Stat label="Avg Speed" value={avgSpeed != null ? `${avgSpeed.toFixed(1)} km/h` : '—'} icon={Gauge} />
        <Stat label="Speed Trap" value={lap?.st_speed != null ? `${lap.st_speed} km/h` : '—'} icon={Zap} />
        <Stat label="Gear Changes" value={String(data.filter((d, i) => i > 0 && d.n_gear !== data[i - 1].n_gear && d.n_gear !== 0).length)} icon={Radio} />
      </div>

      {/* Synchronized telemetry charts */}
      <div className="space-y-3">
        <MetricChart syncId="tele" data={data} dataKey="speed" name="Speed" unit="km/h" color="hsl(var(--chart-1))" domain={[0, 'dataMax + 10']} />
        <MetricChart syncId="tele" data={data} dataKey="throttle" name="Throttle" unit="%" color="hsl(var(--chart-2))" domain={[0, 100]} />
        <MetricChart syncId="tele" data={data} dataKey="brake" name="Brake" unit="%" color="hsl(var(--chart-4))" domain={[0, 100]} step />
        <MetricChart syncId="tele" data={data} dataKey="rpm" name="RPM" unit="" color="hsl(var(--chart-5))" domain={[0, 'dataMax + 500']} />
        <MetricChart syncId="tele" data={data} dataKey="n_gear" name="Gear" unit="" color="hsl(var(--chart-3))" domain={[0, 8]} step />
        <MetricChart syncId="tele" data={data} dataKey="drs" name="DRS" unit="" color="hsl(var(--chart-4))" domain={[0, 14]} step />
      </div>
    </div>
  );
}
