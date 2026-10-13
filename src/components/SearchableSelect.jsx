import React, { useMemo, useState } from 'react';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { Command, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem } from '@/components/ui/command';
import { Button } from '@/components/ui/button';
import { ChevronDown, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

// Deterministic, case-insensitive SUBSTRING matching — no fuzzy similarity.
// A query matches only if it appears (as a substring) in the item's label,
// sublabel or keywords; unrelated entries are never returned.
//
// Ranking (best = lowest): circuit/location (sublabel) matches rank ahead of
// Grand Prix / country (label) matches, so e.g. "spa" → Spa-Francorchamps
// ranks above Spain. Exact > prefix > substring within each field.
function scoreItem(item, q) {
  if (!q) return 0;
  const label = (item.label || '').toLowerCase();
  const sub = (item.sublabel || '').toLowerCase();
  const kw = (item.keywords || '').toLowerCase();
  const inLabel = label.includes(q);
  const inSub = sub.includes(q);
  const inKw = kw.includes(q);
  if (!inLabel && !inSub && !inKw) return -1; // exclude — no substring match
  if (sub === q) return 0;
  if (label === q) return 1;
  if (sub.startsWith(q)) return 2;
  if (label.startsWith(q)) return 3;
  if (inSub) return 4;
  if (inLabel) return 5;
  return 6;
}

export default function SearchableSelect({
  value, onValueChange, placeholder = 'Search...', items = [], disabled, emptyText = 'No results.', className,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const selected = items.find((i) => String(i.value) === String(value)) || null;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const scored = [];
    for (const item of items) {
      const s = scoreItem(item, q);
      if (s >= 0) scored.push({ item, s });
    }
    scored.sort((a, b) => a.s - b.s);
    return scored.map((x) => x.item);
  }, [items, query]);

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) setQuery(''); }}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
           className={cn('w-full justify-between rounded-lg border-white/10 bg-background/70 font-normal shadow-inner transition-colors hover:border-primary/50', !selected && 'text-muted-foreground', className)}
        >
          <span className="flex min-w-0 items-center gap-2 truncate text-left">
            {selected?.leading}
            <span className="truncate">{selected ? selected.label : placeholder}</span>
          </span>
          <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
       <PopoverContent className="p-0 w-[var(--radix-popover-trigger-width)] min-w-[240px] max-w-[420px] overflow-hidden rounded-xl border-white/10 bg-card shadow-2xl" align="start">
        <Command shouldFilter={false}>
          <CommandInput placeholder={placeholder} value={query} onValueChange={setQuery} />
          <CommandList>
            <CommandEmpty>{emptyText}</CommandEmpty>
            <CommandGroup>
              {filtered.map((item) => (
                <CommandItem
                  key={item.value}
                  value={String(item.value)}
                  onSelect={() => { onValueChange(item.value); setOpen(false); setQuery(''); }}
                   className="gap-2 border-l-2 border-transparent py-3 data-[selected=true]:border-primary data-[selected=true]:bg-primary/10"
                >
                  <Check className={cn('h-4 w-4 shrink-0', String(item.value) === String(value) ? 'opacity-100 text-primary' : 'opacity-0')} />
                  {item.leading}
                  <div className="flex flex-col min-w-0 flex-1">
                    <span className="truncate">{item.label}</span>
                    {item.sublabel && <span className="text-xs text-muted-foreground truncate">{item.sublabel}</span>}
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
