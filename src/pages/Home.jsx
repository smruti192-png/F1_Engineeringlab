import React from 'react';
import { Link } from 'react-router-dom';
import { Activity, Gauge, GitCompareArrows, CircuitBoard, Database, ArrowRight } from 'lucide-react';

const features = [
  { icon: Gauge, title: 'Telemetry Channels', desc: 'Speed, throttle, brake, RPM, gear and DRS plotted as synchronized time-series for any lap.' },
  { icon: GitCompareArrows, title: 'Driver & Lap Comparison', desc: 'Overlay two drivers or two laps and see exactly where time is gained or lost around the lap.' },
  { icon: CircuitBoard, title: 'Session Analysis', desc: 'Fastest-lap leaderboard, sector times, speed traps, tyre strategy and pit-stop breakdown.' },
  { icon: Database, title: 'Real OpenF1 Data', desc: 'Every figure comes from the live OpenF1 API — historical sessions from 2023 onward. No mock data.' },
];

export default function Home() {
  return (
    <div className="dark bg-background text-foreground">
      <section className="relative overflow-hidden border-b border-border">
        <div className="absolute inset-0 opacity-20 pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle at 20% 20%, hsl(var(--primary) / 0.25), transparent 40%), radial-gradient(circle at 80% 60%, hsl(var(--chart-2) / 0.2), transparent 40%)' }} />
        <div className="relative max-w-[1100px] mx-auto px-4 py-24 text-center">
          <div className="inline-flex items-center gap-2 text-xs font-medium tracking-wider uppercase text-primary border border-primary/30 rounded-full px-3 py-1 mb-6">
            <Activity className="w-3.5 h-3.5" /> Telemetry & Race Engineering
          </div>
          <h1 className="text-4xl md:text-6xl font-bold tracking-tight font-heading mb-5">
            Understand <span className="text-primary">why</span> a driver is fast.
          </h1>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto mb-8">
            F1 Engineering Lab is an interactive telemetry analysis platform built on real historical
            Formula 1 data. Explore speed, throttle, braking and strategy — not just the result.
          </p>
          <Link to="/dashboard" className="inline-flex items-center gap-2 bg-primary hover:bg-[hsl(var(--primary-hover))] text-primary-foreground font-semibold px-6 py-3 rounded-lg transition-colors">
            Open Dashboard <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      <section className="max-w-[1100px] mx-auto px-4 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {features.map((f) => (
            <div key={f.title} className="bg-card border border-border rounded-xl p-6">
              <f.icon className="w-7 h-7 text-primary mb-3" />
              <h3 className="font-semibold mb-1.5">{f.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t border-border">
        <div className="max-w-[1100px] mx-auto px-4 py-12 text-center">
          <p className="text-xs text-muted-foreground max-w-2xl mx-auto">
            Data provided by the open-source OpenF1 API. F1 Engineering Lab is an independent,
            educational project and is not affiliated with, endorsed by, or connected to Formula One,
            its teams, or the FIA.
          </p>
        </div>
      </section>
    </div>
  );
}
