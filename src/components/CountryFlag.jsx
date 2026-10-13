import React, { useState } from 'react';
import { Flag as FlagIcon } from 'lucide-react';
import { countryFlagUrl } from '@/lib/f1utils';

export default function CountryFlag({ countryName, countryCode, className = '' }) {
  const [failed, setFailed] = useState(false);
  const url = countryFlagUrl({ countryName, countryCode });
  if (!url || failed) {
    return <FlagIcon className={`h-3.5 w-3.5 shrink-0 text-muted-foreground ${className}`} aria-label="Country flag unavailable" />;
  }
  return (
    <img
      src={url}
      alt=""
      className={`h-3 w-5 shrink-0 rounded-sm object-cover ${className}`}
      onError={() => setFailed(true)}
    />
  );
}
