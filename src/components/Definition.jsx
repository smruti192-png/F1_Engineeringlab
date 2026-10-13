import React from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { DEFINITIONS } from '@/lib/definitions';

export default function Definition({ term, className = '' }) {
  const definition = DEFINITIONS[term];
  if (!definition) return null;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Define ${term}`}
          className={`ml-1 inline-flex h-4 w-4 items-center justify-center rounded-full text-[11px] font-semibold text-muted-foreground/70 align-text-bottom transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${className}`}
        >
          ⓘ
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3 text-xs leading-relaxed" sideOffset={6}>
        <div className="font-semibold text-foreground mb-1">{term}</div>
        <p className="text-muted-foreground">{definition}</p>
      </PopoverContent>
    </Popover>
  );
}
