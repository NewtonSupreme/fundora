import { serializeData } from "@meshsdk/core";
import { settingsDatumToData } from "@contracts-library/meshjs";
import { describe, expect, it } from "vitest";

import {
  decodeSettings,
  defaultConfig,
  type FundoraConfig,
  protocolSettingsData,
  type SettingsDeployment,
  settingsRefFor,
} from "./settings.js";

const DEPLOYMENT: SettingsDeployment = {
  seedUtxo: { txHash: "00".repeat(32), outputIndex: 0 },
  authKeyHash: "ad".repeat(28),
  applyDelay: 0,
};

describe("Fundora settings (contracts-library)", () => {
  it("derives the settings NFT and address from a deployment", () => {
    const ref = settingsRefFor(DEPLOYMENT, 0);
    expect(ref.policyId).toMatch(/^[0-9a-f]{56}$/);
    expect(ref.tokenName).toBe("73657474696e6773"); // "settings"
    expect(ref.address.startsWith("addr_test")).toBe(true);
  });

  it("binds the instance to its seed UTxO", () => {
    const other = { ...DEPLOYMENT, seedUtxo: { ...DEPLOYMENT.seedUtxo, outputIndex: 1 } };
    expect(settingsRefFor(other, 0).policyId).not.toBe(settingsRefFor(DEPLOYMENT, 0).policyId);
  });

  it("defaults to Cashea-like terms", () => {
    const c = defaultConfig("ad".repeat(28));
    expect(c).toMatchObject({ paused: false, intervalMs: 14 * 86_400_000, graceMs: 3 * 86_400_000, lateFeeBps: 500 });
  });

  it.each([false, true])("round-trips the config (paused = %s) and a pending change", (paused) => {
    const current: FundoraConfig = { ...defaultConfig("ad".repeat(28)), paused };
    const next: FundoraConfig = { ...current, paused: !paused, lateFeeBps: 300 };
    const cbor = serializeData(
      settingsDatumToData({
        current: protocolSettingsData(current),
        next: protocolSettingsData(next),
        nextApply: 1_765_000_000_000,
      }),
    );
    const { state } = decodeSettings(cbor);
    expect(state.config).toEqual(current);
    expect(state.pending).toEqual({ config: next, applyAfter: 1_765_000_000_000 });
  });

  it("rejects a datum that is not Fundora's", () => {
    const cbor = serializeData(settingsDatumToData({ current: { alternative: 0, fields: [] } as never, next: null, nextApply: null }));
    expect(() => decodeSettings(cbor)).toThrow();
  });
});
