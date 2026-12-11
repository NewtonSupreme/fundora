import { useCallback, useEffect, useState } from "react";

import { attest, type KycRecord, type KycTier, loadKyc, saveKyc, tierOf } from "./kyc";
import { useFundora } from "./store";

const listeners = new Set<() => void>();

/** The connected wallet's (or the demo's) verification status. */
export function useKyc() {
  const { keyHash } = useFundora();
  const [record, setRecord] = useState<KycRecord | null>(() => loadKyc(keyHash));

  useEffect(() => {
    const sync = () => setRecord(loadKyc(keyHash));
    sync();
    listeners.add(sync);
    return () => void listeners.delete(sync);
  }, [keyHash]);

  const complete = useCallback(
    async (tier: KycTier) => {
      if (!keyHash) return null;
      const r = await attest(keyHash, tier);
      saveKyc(keyHash, r);
      listeners.forEach((l) => l());
      return r;
    },
    [keyHash],
  );

  /** Keeps a record the verification server returned (Didit). */
  const adopt = useCallback(
    (r: KycRecord) => {
      if (!keyHash) return;
      saveKyc(keyHash, r);
      listeners.forEach((l) => l());
    },
    [keyHash],
  );

  const reset = useCallback(() => {
    if (!keyHash) return;
    saveKyc(keyHash, null);
    listeners.forEach((l) => l());
  }, [keyHash]);

  return { record, tier: tierOf(record), owner: keyHash, complete, adopt, reset };
}
