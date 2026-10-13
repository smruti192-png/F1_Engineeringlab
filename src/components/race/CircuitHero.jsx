import React from 'react';
import CircuitMap from './CircuitMap';

// Hero banner for the race overview: event title + session/date on the left,
// the selected circuit's track map on the right. Imagery is secondary to data
// (compact, no full-bleed background) and changes per Grand Prix.
export default function CircuitHero({ session }) {
  const season = session?.date_start ? new Date(session.date_start).getFullYear() : '—';

  return (
    <div className="relative min-h-[250px] overflow-hidden rounded-xl border border-white/10 bg-[#11151b] shadow-2xl shadow-black/20">
      <div className="absolute inset-0" aria-hidden="true">
        <svg viewBox="0 0 1200 420" preserveAspectRatio="xMidYMid slice" className="h-full w-full opacity-80">
          <defs>
            <linearGradient id="heroTrack" x1="0" x2="1">
              <stop offset="0" stopColor="#ef233c" />
              <stop offset="0.55" stopColor="#ffb703" />
              <stop offset="1" stopColor="#ef233c" />
            </linearGradient>
            <linearGradient id="heroSky" y1="0" y2="1">
              <stop stopColor="#202b3a" />
              <stop offset="1" stopColor="#090b10" />
            </linearGradient>
            <filter id="heroGlow"><feGaussianBlur stdDeviation="7" /></filter>
          </defs>
          <rect width="1200" height="420" fill="url(#heroSky)" />
          <path d="M0 332 C180 278 255 354 410 295 S680 215 785 290 S1010 355 1200 265 L1200 420 L0 420Z" fill="#0b0e13" />
          <path d="M-60 342 C155 229 260 392 427 291 S681 180 800 280 S1040 350 1260 230" fill="none" stroke="#e7edf5" strokeOpacity=".1" strokeWidth="54" />
          <path d="M-60 342 C155 229 260 392 427 291 S681 180 800 280 S1040 350 1260 230" fill="none" stroke="url(#heroTrack)" strokeWidth="3" filter="url(#heroGlow)" />
          <path d="M-60 342 C155 229 260 392 427 291 S681 180 800 280 S1040 350 1260 230" fill="none" stroke="url(#heroTrack)" strokeWidth="2" strokeDasharray="2 12" />
          <g fill="#f7f8fa" opacity=".55"><circle cx="160" cy="107" r="2" /><circle cx="390" cy="72" r="1.5" /><circle cx="730" cy="98" r="2" /><circle cx="1015" cy="68" r="1.5" /></g>
          <path d="M0 370h1200" stroke="#fff" strokeOpacity=".06" strokeWidth="1" strokeDasharray="8 12" />
        </svg>
      </div>
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(8,10,14,.96)_0%,rgba(8,10,14,.72)_48%,rgba(8,10,14,.3)_100%)]" />
      <div className="relative flex min-h-[250px] flex-col justify-between gap-8 p-6 md:p-8">
        <div className="max-w-2xl">
          <div className="mb-3 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.24em] text-red-400">
            <span className="h-1.5 w-1.5 rounded-full bg-red-500 shadow-[0_0_12px_#ef233c]" /> Race Engineering / {season}
          </div>
          <h2 className="text-3xl font-heading font-bold tracking-tight text-white md:text-5xl">
            {session ? `${session.country_name} Grand Prix` : 'Race Overview'}
          </h2>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-300">
            <span>{session?.circuit_short_name || 'Select a Grand Prix'}</span>
            {session?.location && <><span className="text-red-400">/</span><span>{session.location}</span></>}
          </div>
        </div>
        <div className="flex items-end justify-between gap-4">
          <div className="text-xs uppercase tracking-wider text-slate-400">
            <span className="text-slate-200">{session?.session_name || 'Session pending'}</span>
            {session && <span> · {new Date(session.date_start).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</span>}
          </div>
          <div className="hidden w-48 rounded-lg border border-white/10 bg-black/20 p-2 backdrop-blur-sm sm:block md:w-64">
            <CircuitMap circuitKey={session?.circuit_key} width={700} className="h-20 w-full" imgClassName="h-full w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}
