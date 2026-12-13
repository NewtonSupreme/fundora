// A local log of what this browser did, for "Actividad reciente". The chain
// is the source of truth; this only remembers labels and transaction ids.

export type ActivityKind = "purchase" | "payment" | "profile" | "deposit" | "withdraw" | "faucet";

export type PlanSnapshot = {
  planId: string;
  productId?: string;
  title: string;
  merchantId: string;
  price: string;
  downPayment: string;
  principal: string;
  installment: string;
  installmentsTotal: number;
  intervalMs: string;
  firstDue: number;
  graceMs: string;
  lateFeeBps: string;
};

export type Activity = {
  kind: ActivityKind;
  title: string;
  detail?: string;
  amount?: string;
  /** How it was paid, e.g. "Pago móvil · Bs 107,554.20". */
  method?: string;
  planId?: string;
  installmentNumber?: number;
  installmentsTotal?: number;
  lateFee?: string;
  onTime?: boolean;
  planSnapshot?: PlanSnapshot;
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

/** Name and picture of a one-off purchase (a policy, an in-store sale), per plan id. */
export function rememberPlanLabel(planId: string, label: { name: string; image: string }) {
  localStorage.setItem(`fundora.planlabel.${planId}`, JSON.stringify(label));
}
export function planLabelFor(planId: string): { name: string; image: string } | null {
  try {
    return JSON.parse(localStorage.getItem(`fundora.planlabel.${planId}`) ?? "null") as { name: string; image: string } | null;
  } catch {
    return null;
  }
}
