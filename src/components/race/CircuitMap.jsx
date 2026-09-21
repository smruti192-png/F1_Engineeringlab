import React, { useState } from 'react';
import { getCircuitMapUrl } from '@/lib/circuitImages';
import { cn } from '@/lib/utils';

// Renders a per-circuit track map from Wikimedia Commons on a light "schematic"
// panel, so the white-background diagrams read consistently on the dark theme.
// Lazy-loaded; falls back silently if the file is unavailable.
export default function CircuitMap({ circuitKey, width = 700, className, imgClassName }) {
  const url = getCircuitMapUrl(circuitKey, width);
  const [err, setErr] = useState(false);
  return (
    <div className={cn('bg-neutral-100 rounded-md flex items-center justify-center overflow-hidden', className)}>
      {url && !err ? (
        <img
          src={url}
          alt="Circuit map"
          loading="lazy"
          onError={() => setErr(true)}
          className={cn('object-contain', imgClassName)}
        />
      ) : (
        <span className="text-[9px] text-neutral-500 uppercase tracking-wider px-1 text-center leading-tight">Circuit</span>
      )}
    </div>
  );
}