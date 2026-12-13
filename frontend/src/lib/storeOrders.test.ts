import jsQR from "jsqr";
import QRCode from "qrcode";
import { afterEach, describe, expect, it, vi } from "vitest";
import { orderLink, orderProduct, readOrderLink, validSaleAmount } from "./storeOrders";

const ORIGIN = "https://fundora.example";
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("store QR orders", () => {
  it("reads a fixed USD amount exactly and rejects invalid, foreign, or inherited merchant inputs", () => {
    expect(validSaleAmount("5,20")).toBe("5.20");
    expect(validSaleAmount("4.99")).toBeNull();
    expect(validSaleAmount("1e3")).toBeNull();
    expect(validSaleAmount("5.001")).toBeNull();
    expect(readOrderLink("https://other.example/#/pagar?m=techstore&a=120", ORIGIN)).toBeNull();
    expect(readOrderLink("#/pagar?m=__proto__&a=120", ORIGIN)).toBeNull();
    expect(readOrderLink("#/pagar?m=techstore&a=120&exp=100", ORIGIN)).toBeNull();
    expect(readOrderLink("#/pagar?m=techstore&a=120&d=TV+%26+audio", ORIGIN)?.note).toBe("TV & audio");
  });

  it("round-trips the generated demo QR and binds the checkout to the original reference and expiry", () => {
    vi.stubGlobal("window", { location: { origin: ORIGIN, pathname: "/" } });
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-13T12:00:00Z"));
    const link = orderLink("techstore", { demo: true, amount: "120.00", note: "Accesorios", dynamic: true });
    const qr = QRCode.create(link, { errorCorrectionLevel: "M" }).modules;
    const scale = 4;
    const width = (qr.size + 8) * scale;
    const raster = new Uint8ClampedArray(width * width * 4).fill(255);
    for (let y = 0; y < qr.size; y += 1) {
      for (let x = 0; x < qr.size; x += 1) {
        if (!qr.get(y, x)) continue;
        for (let row = 0; row < scale; row += 1) {
          for (let col = 0; col < scale; col += 1) {
            const i = (((y + 4) * scale + row) * width + (x + 4) * scale + col) * 4;
            raster.fill(0, i, i + 3);
          }
        }
      }
    }
    const decoded = jsQR(raster, width, width)?.data ?? "";
    expect(decoded).toBe(link);
    const order = readOrderLink(decoded, ORIGIN)!;
    expect(order).toMatchObject({ mode: "demo", merchant: "techstore", amount: "120.00", note: "Accesorios", expiresAt: Date.now() + 20 * 60_000 });
    expect(orderProduct(order)?.storeOrder?.url).toBe(link);
    expect(orderProduct(order, order.expiresAt!)).toBeNull();
    expect(readOrderLink(orderLink("techstore"), ORIGIN)?.amount).toBe("");
  });
});
