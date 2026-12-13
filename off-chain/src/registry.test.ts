import { serializeData } from "@meshsdk/core";
import { describe, expect, it } from "vitest";

import { datumToData, decodeDatum, nodeTokenName, type RegistryNode, registryPredecessor } from "./data.js";
import { chunks, planMetadata, profileMetadata } from "./nft.js";

const A = "ad".repeat(28);
const B = "b0".repeat(28);
const C = "c0".repeat(28);
const at = (node: RegistryNode) => ({ node });

describe("profile registry", () => {
  it("round-trips a node through Plutus data", () => {
    for (const node of [
      { key: "", next: null },
      { key: A, next: C },
    ]) {
      expect(decodeDatum(serializeData(datumToData({ kind: "node", node })), 0)).toEqual({ kind: "node", node });
    }
  });

  it("names nodes R ++ key, and the head R alone", () => {
    expect(nodeTokenName("")).toBe("52");
    expect(nodeTokenName(B)).toBe("52" + B);
  });

  it("inserts after the head into an empty registry", () => {
    const head = at({ key: "", next: null });
    expect(registryPredecessor([head], B)).toBe(head);
  });

  it("inserts between the two owners that surround the key", () => {
    const nodes = [at({ key: "", next: A }), at({ key: A, next: C }), at({ key: C, next: null })];
    expect(registryPredecessor(nodes, B)?.node.key).toBe(A);
    expect(registryPredecessor(nodes, "d0".repeat(28))?.node.key).toBe(C);
    expect(registryPredecessor(nodes, "01".repeat(28))?.node.key).toBe("");
  });

  it("refuses an owner already registered: one wallet, one profile", () => {
    const nodes = [at({ key: "", next: B }), at({ key: B, next: null })];
    expect(registryPredecessor(nodes, B)).toBeNull();
    expect(registryPredecessor(nodes, B.toUpperCase())).toBeNull();
  });
});

describe("CIP-25 metadata", () => {
  const strings = (v: unknown): string[] =>
    typeof v === "string"
      ? [v]
      : Array.isArray(v)
        ? v.flatMap(strings)
        : v instanceof Map
          ? [...v.entries()].flatMap(([k, x]) => [...strings(k), ...strings(x)])
          : v && typeof v === "object" && !(v instanceof Uint8Array)
            ? Object.values(v).flatMap(strings)
            : [];

  it("keeps every string within 64 bytes", () => {
    const plan = planMetadata("aa".repeat(28), "4c" + "ab".repeat(31), {
      price: 799_000_000n,
      principal: 399_500_000n,
      installmentsTotal: 3,
      merchantName: "TechStore Caracas",
    });
    const profile = profileMetadata("aa".repeat(28), "50" + B, B);
    for (const s of [...strings(plan), ...strings(profile)]) {
      expect(new TextEncoder().encode(s).length).toBeLessThanOrEqual(64);
    }
  });

  it("cuts long text into 64-byte pieces that join back", () => {
    const text = "x".repeat(150);
    expect(chunks(text).map((c) => c.length)).toEqual([64, 64, 22]);
    expect(chunks(text).join("")).toBe(text);
  });
});
