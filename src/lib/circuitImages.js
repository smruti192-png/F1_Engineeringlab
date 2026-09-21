// Per-circuit track-layout imagery from Wikimedia Commons (public-domain /
// freely licensed diagrams — not copyrighted F1 photography). Keyed by OpenF1's
// stable `circuit_key`. Images are loaded as plain <img> from Commons'
// Special:FilePath redirect, which returns an optimized, width-capped PNG
// thumbnail — no runtime API/service, no database, and lazy-loadable.

const CIRCUIT_MAPS = {
  63: 'Bahrain_International_Circuit--Grand_Prix_Layout.svg',
  149: 'Jeddah_Street_Circuit_2021.svg',
  10: 'Albert_Park_Circuit_2021.svg',
  46: 'Suzuka_circuit_map--2005.svg',
  49: 'Shanghai_International_Racing_Circuit_track_map.svg',
  151: 'Hard_Rock_Stadium_Circuit_2022.svg',
  6: 'Imola_2009.svg',
  22: 'Monte_Carlo_Formula_1_track_map.svg',
  23: 'Circuit_Gilles_Villeneuve.svg',
  15: 'Circuit_de_Catalunya_moto_2021.svg',
  19: 'Spielberg_bare_map_numbers_contextless_2021_corner_names.svg',
  2: 'Silverstone_Circuit_vector_map.png',
  4: 'Hungaroring.svg',
  7: 'Spa-Francorchamps_of_Belgium.svg',
  55: 'Zandvoort_Circuit.png',
  39: 'Monza_track_map.svg',
  144: 'Baku_Formula_One_circuit_map.svg',
  61: 'Marina_Bay_circuit_2023.svg',
  9: 'Austin_circuit.svg',
  65: 'Autódromo_Hermanos_Rodríguez_2015.svg',
  14: 'Autódromo_José_Carlos_Pace_(AKA_Interlagos)_track_map.svg',
  152: 'Las_Vegas_Strip_Circuit_2023.png',
  150: 'Lusail_International_Circuit_2023.svg',
  70: 'Yas_Marina_Circuit.png',
  153: 'Madring_(2026).svg',
  12: 'Sepang.svg',
};

// Returns a Commons thumbnail URL for the given circuit, or null if unknown.
export function getCircuitMapUrl(circuitKey, width = 700) {
  const file = CIRCUIT_MAPS[circuitKey];
  if (!file) return null;
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=${width}`;
}

export const hasCircuitMap = (circuitKey) => Object.prototype.hasOwnProperty.call(CIRCUIT_MAPS, circuitKey);