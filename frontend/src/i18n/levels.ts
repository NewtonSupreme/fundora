import { LEVEL_NAMES, LEVELS } from "fundora-off-chain";

import { tt } from ".";

// The club tier names come from the off-chain library (in Spanish, as the
// contract's tests name them). Show them in the visitor's language.
const NAMES: Record<string, string> = {
  Semilla: tt("Semilla"),
  Bronce: tt("Bronce"),
  Plata: tt("Plata"),
  Oro: tt("Oro"),
  Platino: tt("Platino"),
  Diamante: tt("Diamante"),
};

export function translateLevels() {
  LEVEL_NAMES.forEach((n, i) => (LEVEL_NAMES[i] = NAMES[n] ?? n));
  LEVELS.forEach((l) => (l.name = NAMES[l.name] ?? l.name));
}
