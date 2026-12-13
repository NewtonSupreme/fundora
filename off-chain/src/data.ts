import {
  type Data,
  deserializeAddress,
  deserializeDatum,
  mConStr,
  mConStr0,
  mConStr1,
  serializeAddressObj,
  stringToHex,
} from "@meshsdk/core";

import type { Line } from "./levels.js";

// Plutus data for Fundora's datums and redeemers, mirroring
// on-chain/lib/fundora/types.ak constructor by constructor. Encoding uses
// Mesh `Data` (byte strings as hex); decoding reads the JSON that
// `deserializeDatum` returns. No Node-only dependencies.

// ------------------------------------------------------------ token names

export const POOL_TOKEN = stringToHex("POOL");
export const LP_TOKEN = stringToHex("fLP");
export const FUSD_TOKEN = stringToHex("fUSD");
const PROFILE_PREFIX = stringToHex("P");
const PLAN_PREFIX = stringToHex("L");
const MERCHANT_PREFIX = stringToHex("M");
/** Registry nodes: "R" ++ owner key hash; the head is "R" alone. */
export const NODE_PREFIX = stringToHex("R");

export const profileTokenName = (ownerKeyHash: string) => PROFILE_PREFIX + ownerKeyHash;
export const merchantTokenName = (merchantIdHex: string) => MERCHANT_PREFIX + merchantIdHex;
export const nodeTokenName = (keyHex: string) => NODE_PREFIX + keyHex;

/**
 * The plan NFT a purchase mints, named after the profile UTxO it consumes:
 * "L" ++ first 29 bytes of the tx id ++ output index on 2 bytes (big-endian).
 */
export function planTokenName(seed: { txHash: string; outputIndex: number }): string {
  return PLAN_PREFIX + seed.txHash.slice(0, 58) + seed.outputIndex.toString(16).padStart(4, "0");
}

export const isPlanTokenName = (hex: string) => hex.startsWith(PLAN_PREFIX) && hex.length === 64;

// ------------------------------------------------------------------ types

export type PoolState = { totalShares: bigint; outstanding: bigint };

export type Merchant = {
  /** Merchant id, hex (at most 28 bytes). */
  merchantId: string;
  /** Display name, UTF-8. */
  name: string;
  line: Line;
  feeBps: bigint;
  /** Payout address, bech32. */
  payout: string;
};

export type Profile = {
  owner: string;
  level: number;
  points: bigint;
  usedMain: bigint;
  usedDaily: bigint;
  activePlans: bigint;
  latePayments: bigint;
  frozen: boolean;
};

export type Plan = {
  planId: string;
  buyer: string;
  merchantId: string;
  line: Line;
  price: bigint;
  downPayment: bigint;
  principal: bigint;
  remaining: bigint;
  installment: bigint;
  installmentsTotal: number;
  installmentsPaid: number;
  intervalMs: bigint;
  nextDue: bigint;
  graceMs: bigint;
  lateFeeBps: bigint;
};

/** A node of the profile registry: owners sorted by key hash ("" is the head). */
export type RegistryNode = { key: string; next: string | null };

export type FundoraDatum =
  | { kind: "pool"; pool: PoolState }
  | { kind: "merchant"; merchant: Merchant }
  | { kind: "profile"; profile: Profile }
  | { kind: "plan"; plan: Plan }
  | { kind: "node"; node: RegistryNode };

// --------------------------------------------------------------- encoding

const bool = (b: boolean): Data => (b ? mConStr1([]) : mConStr0([]));
const line = (l: Line): Data => (l === "daily" ? mConStr0([]) : mConStr1([]));

/** A bech32 address as an Aiken `Address` (payment + optional inline stake). */
export function addressToData(bech32: string): Data {
  const a = deserializeAddress(bech32);
  const payment = a.pubKeyHash ? mConStr0([a.pubKeyHash]) : mConStr1([a.scriptHash]);
  let stake: Data = mConStr1([]);
  if (a.stakeCredentialHash) stake = mConStr0([mConStr0([mConStr0([a.stakeCredentialHash])])]);
  else if (a.stakeScriptCredentialHash)
    stake = mConStr0([mConStr0([mConStr1([a.stakeScriptCredentialHash])])]);
  return mConStr0([payment, stake]);
}

export const poolData = (p: PoolState): Data =>
  mConStr0([mConStr0([p.totalShares, p.outstanding])]);

export const merchantData = (m: Merchant): Data =>
  mConStr1([
    mConStr0([m.merchantId, stringToHex(m.name), line(m.line), m.feeBps, addressToData(m.payout)]),
  ]);

export const profileData = (p: Profile): Data =>
  mConStr(2, [
    mConStr0([
      p.owner,
      BigInt(p.level),
      p.points,
      p.usedMain,
      p.usedDaily,
      p.activePlans,
      p.latePayments,
      bool(p.frozen),
    ]),
  ]);

export const planData = (p: Plan): Data =>
  mConStr(3, [
    mConStr0([
      p.planId,
      p.buyer,
      p.merchantId,
      line(p.line),
      p.price,
      p.downPayment,
      p.principal,
      p.remaining,
      p.installment,
      BigInt(p.installmentsTotal),
      BigInt(p.installmentsPaid),
      p.intervalMs,
      p.nextDue,
      p.graceMs,
      p.lateFeeBps,
    ]),
  ]);

export const nodeData = (n: RegistryNode): Data =>
  mConStr(4, [mConStr0([n.key, n.next === null ? mConStr1([]) : mConStr0([n.next])])]);

/**
 * Where a new owner goes in the registry: the node whose key sorts below the
 * owner and whose successor (if any) sorts above. Null when the owner is
 * already registered or the registry has no head.
 */
export function registryPredecessor<T extends { node: RegistryNode }>(nodes: T[], owner: string): T | null {
  const key = owner.toLowerCase();
  if (nodes.some((n) => n.node.key === key)) return null;
  return nodes.find((n) => n.node.key < key && (n.node.next === null || key < n.node.next)) ?? null;
}

export function datumToData(d: FundoraDatum): Data {
  switch (d.kind) {
    case "pool":
      return poolData(d.pool);
    case "merchant":
      return merchantData(d.merchant);
    case "profile":
      return profileData(d.profile);
    case "plan":
      return planData(d.plan);
    case "node":
      return nodeData(d.node);
  }
}

export function freshProfile(owner: string): Profile {
  return {
    owner,
    level: 1,
    points: 0n,
    usedMain: 0n,
    usedDaily: 0n,
    activePlans: 0n,
    latePayments: 0n,
    frozen: false,
  };
}

// ------------------------------------------------------------ redeemers

/** Spending-validator redeemers (SpendAction). */
export const SpendRedeemer = {
  Deposit: mConStr(0, []),
  Withdraw: mConStr(1, []),
  ViaPurchase: mConStr(2, []),
  ViaPlan: mConStr(3, []),
  Pay: mConStr(4, []),
  WriteOff: mConStr(5, []),
  AdminUpdate: mConStr(6, []),
  Link: mConStr(7, []),
} as const;

/** Minting-policy redeemers (MintAction). */
export const MintRedeemer = {
  InitPool: mConStr(0, []),
  RegisterMerchant: (merchantIdHex: string) => mConStr(1, [merchantIdHex]),
  OpenProfile: (ownerKeyHash: string) => mConStr(2, [ownerKeyHash]),
  OpenPlan: mConStr(3, []),
  BurnPlan: mConStr(4, []),
  MintShares: mConStr(5, []),
  AdminBurn: mConStr(6, []),
} as const;

// --------------------------------------------------------------- decoding

type PJ = {
  constructor?: number | bigint;
  fields?: PJ[];
  int?: number | bigint;
  bytes?: string;
  list?: PJ[];
};

function constr(v: PJ | undefined): number {
  const c = v?.constructor;
  if (typeof c !== "number" && typeof c !== "bigint") throw new Error("expected a constructor");
  return Number(c);
}
function int(v: PJ | undefined): bigint {
  if (v?.int === undefined) throw new Error("expected an integer");
  return BigInt(v.int);
}
function bytes(v: PJ | undefined): string {
  if (typeof v?.bytes !== "string") throw new Error("expected bytes");
  return v.bytes;
}
const fields = (v: PJ | undefined): PJ[] => v?.fields ?? [];
const decodeLine = (v: PJ | undefined): Line => (constr(v) === 0 ? "daily" : "main");
const decodeBool = (v: PJ | undefined): boolean => constr(v) === 1;

function hexToUtf8(hex: string): string {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return new TextDecoder().decode(out);
}

/** An Aiken `Address` back to bech32. */
export function dataToAddress(v: PJ, networkId: number): string {
  return serializeAddressObj(v as never, networkId);
}

export function decodeDatumJson(json: PJ, networkId: number): FundoraDatum {
  const [record] = fields(json);
  const f = fields(record);
  switch (constr(json)) {
    case 0:
      return { kind: "pool", pool: { totalShares: int(f[0]), outstanding: int(f[1]) } };
    case 1:
      return {
        kind: "merchant",
        merchant: {
          merchantId: bytes(f[0]),
          name: hexToUtf8(bytes(f[1])),
          line: decodeLine(f[2]),
          feeBps: int(f[3]),
          payout: dataToAddress(f[4]!, networkId),
        },
      };
    case 2:
      return {
        kind: "profile",
        profile: {
          owner: bytes(f[0]),
          level: Number(int(f[1])),
          points: int(f[2]),
          usedMain: int(f[3]),
          usedDaily: int(f[4]),
          activePlans: int(f[5]),
          latePayments: int(f[6]),
          frozen: decodeBool(f[7]),
        },
      };
    case 3:
      return {
        kind: "plan",
        plan: {
          planId: bytes(f[0]),
          buyer: bytes(f[1]),
          merchantId: bytes(f[2]),
          line: decodeLine(f[3]),
          price: int(f[4]),
          downPayment: int(f[5]),
          principal: int(f[6]),
          remaining: int(f[7]),
          installment: int(f[8]),
          installmentsTotal: Number(int(f[9])),
          installmentsPaid: Number(int(f[10])),
          intervalMs: int(f[11]),
          nextDue: int(f[12]),
          graceMs: int(f[13]),
          lateFeeBps: int(f[14]),
        },
      };
    case 4: {
      const next = f[1];
      return {
        kind: "node",
        node: { key: bytes(f[0]), next: constr(next) === 0 ? bytes(fields(next)[0]) : null },
      };
    }
    default:
      throw new Error("not a Fundora datum");
  }
}

/** Decode an inline datum (CBOR hex). */
export function decodeDatum(cbor: string, networkId: number): FundoraDatum {
  return decodeDatumJson(deserializeDatum<PJ>(cbor), networkId);
}
