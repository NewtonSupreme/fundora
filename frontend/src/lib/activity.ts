// A local log of what this browser did, for "Actividad reciente". The chain
// is the source of truth; this only remembers labels and transaction ids.

export type ActivityKind = "purchase" | "payment" | "profile" | "deposit" | "withdraw" | "faucet";

export type Activity = {
  kind: ActivityKind;
  title: string;
  detail?: string;
  amount?: string;
  txHash: string;
  at: number;
};

const KEY = "fundora.activity";

export function loadActivity(owner: string | null): Activity[] {
  if (!owner) return [];
  try {
    return JSON.parse(localStorage.getItem(`${KEY}.${owner}`) ?? "[]") as Activity[];
  } catch {
    return [];
  }
}

export function pushActivity(owner: string, entry: Activity): Activity[] {
  const next = [entry, ...loadActivity(owner)].slice(0, 100);
  localStorage.setItem(`${KEY}.${owner}`, JSON.stringify(next));
  return next;
}

/** The product a plan was opened for, remembered per plan id. */
export function rememberPlanProduct(planId: string, productId: string) {
  localStorage.setItem(`fundora.plan.${planId}`, productId);
}
export const planProduct = (planId: string) => localStorage.getItem(`fundora.plan.${planId}`);
