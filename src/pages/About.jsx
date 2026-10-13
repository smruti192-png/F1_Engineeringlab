import React from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, ArrowRight } from 'lucide-react';

export default function About() {
  return (
    <div className="dark bg-background text-foreground max-w-[800px] mx-auto px-4 py-12">
      <h1 className="text-3xl font-bold mb-2">About & Data Source</h1>
      <p className="text-muted-foreground mb-8">
        F1 Engineering Lab is an independent, educational telemetry analysis tool.
      </p>

      <div className="space-y-6 text-sm leading-relaxed">
        <section>
          <h2 className="text-lg font-semibold mb-2">Data source</h2>
          <p className="text-muted-foreground">
            All data is retrieved live from the <a href="https://openf1.org" target="_blank" rel="noopener noreferrer" className="text-primary inline-flex items-center gap-1 hover:underline">OpenF1 API <ExternalLink className="w-3 h-3" /></a>, an open-source project providing historical and real-time Formula 1 data. This app uses only free, historical sessions from the 2023 season onward — no authentication or paid subscription is required.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold mb-2">What you can explore</h2>
          <ul className="list-disc list-inside text-muted-foreground space-y-1">
            <li>Sessions, laps, sector times and speed traps</li>
            <li>Car telemetry: speed, throttle, brake, RPM, gear and DRS</li>
            <li>Tyre compounds and stint strategy</li>
            <li>Pit-stop timing and weather conditions</li>
            <li>Side-by-side driver and lap comparison with time-delta analysis</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold mb-2">How it works</h2>
          <p className="text-muted-foreground">
            The app queries OpenF1 directly from your browser and caches each response in memory, so a given lap's telemetry is only ever fetched once per session. There is no database and no server-side storage — it is a purely client-side, read-only analytics surface.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold mb-2">Disclaimer</h2>
          <p className="text-muted-foreground">
            F1 Engineering Lab is not affiliated with, endorsed by, or connected to Formula One, its teams, the FIA, or any official rights holder. "Formula 1" and related marks are trademarks of their respective owners. This project is for educational and non-commercial use.
          </p>
        </section>
      </div>

      <div className="mt-10">
          <Link to="/dashboard" className="inline-flex items-center gap-2 bg-primary hover:bg-[hsl(var(--primary-hover))] text-primary-foreground font-semibold px-5 py-2.5 rounded-lg transition-colors text-sm">
          Open Dashboard <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
