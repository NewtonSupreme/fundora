import { describe, expect, it } from "vitest";

import { PRODUCTS } from "./catalog";
import { courierOf, DEPART, etaText, packageFor, progressOf, roadOf, type Shipment, stageOf, VEHICLES } from "./delivery";

const product = (id: string) => PRODUCTS.find((p) => p.id === id)!;
const shipment = (over: Partial<Shipment> = {}): Shipment => ({
  id: "FD-TEST-0001",
  planId: "p",
  productId: "iphone-15-pro",
  name: "iPhone",
  image: "x",
  merchantId: "techstore",
  vehicle: "moto",
  weightKg: 0.4,
  createdAt: 0,
  durationMs: VEHICLES.moto.durationMs,
  pin: "1234",
  ...over,
});

describe("delivery", () => {
  it("picks the vehicle from the size of the package", () => {
    expect(packageFor(product("iphone-15-pro"))?.vehicle).toBe("moto");
    expect(packageFor(product("tv"))?.vehicle).toBe("carro");
    expect(packageFor(product("sofa"))?.vehicle).toBe("camion");
  });

  it("ships nothing for services, policies and in-store sales", () => {
    expect(packageFor(product("course"))).toBeNull();
    expect(packageFor({ ...product("iphone-15-pro"), policy: {} as never })).toBeNull();
    expect(packageFor({ id: "custom-techstore-100" })).toBeNull();
  });

  it("moves through the stages and only drives after pickup", () => {
    const s = shipment();
    expect(stageOf(progressOf(s, 0))).toBe(0);
    expect(roadOf(progressOf(s, s.durationMs * (DEPART - 0.05)))).toBe(0);
    expect(roadOf(progressOf(s, s.durationMs * 0.65))).toBeCloseTo(0.5, 5);
    expect(stageOf(progressOf(s, s.durationMs))).toBe(4);
  });

  it("shows the simulated time left", () => {
    expect(etaText(shipment(), 0)).toBe("35 min");
    const truck = shipment({ vehicle: "camion", durationMs: VEHICLES.camion.durationMs });
    expect(etaText(truck, 0)).toBe("26 h");
  });

  it("derives a complete courier and plate from any tracking code", () => {
    for (const id of ["FD-AAAA-AAAA", "FD-ZZZZ-9999", "FD-M6SH-QRRA", "FD-KVDT-SZNA"]) {
      const c = courierOf(shipment({ id }));
      expect(c.plate).toMatch(/^[A-Z]{2}\d{2}[A-Z]\d[A-Z]$/);
      expect(c.name).toBeTruthy();
    }
  });
});
