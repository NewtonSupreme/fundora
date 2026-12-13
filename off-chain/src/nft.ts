// CIP-25 (version 2) token metadata for the NFTs a wallet mints into the
// protocol: the profile and each purchase plan. The picture is an SVG drawn
// here and stored in the transaction itself, so explorers show it without any
// server. Version 2 keys policies and asset names by their raw bytes, which
// the binary profile and plan names need.

import type { MetadataValueInput } from "@meshsdk/core";

const hexToBytes = (hex: string) => Uint8Array.from(hex.match(/../g) ?? [], (b) => parseInt(b, 16));

const utf8 = new TextEncoder();

/** A string cut into pieces of at most 64 bytes (UTF-8), as metadata requires. */
export function chunks(text: string, size = 64): string[] {
  const out: string[] = [];
  let piece = "";
  for (const ch of text) {
    if (utf8.encode(piece + ch).length > size) {
      out.push(piece);
      piece = "";
    }
    piece += ch;
  }
  if (piece || out.length === 0) out.push(piece);
  return out;
}

/** The longest start of `text` that fits in `size` bytes. */
const fit = (text: string, size = 64) => chunks(text, size)[0] ?? "";

const toBase64 = (text: string) =>
  typeof btoa === "function"
    ? btoa(unescape(encodeURIComponent(text)))
    : (globalThis as unknown as { Buffer: { from(s: string): { toString(e: string): string } } }).Buffer.from(text).toString("base64");

const xml = (text: string) =>
  text.replace(/[&<>'"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&apos;", '"': "&quot;" })[c]!);

/** The Fundora card: ink background, the F mark, a title and two lines. */
export function cardSvg(title: string, big: string, small: string): string {
  [title, big, small] = [title, big, small].map(xml) as [string, string, string];
  return (
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 400'>" +
    "<rect width='400' height='400' rx='40' fill='#0e1311'/>" +
    "<g fill='#1ee38a'><rect x='64' y='60' width='64' height='22' rx='3'/><rect x='44' y='86' width='22' height='20' rx='3'/>" +
    "<rect x='70' y='90' width='44' height='16' rx='3'/><rect x='56' y='108' width='20' height='18' rx='3'/><rect x='44' y='128' width='18' height='20' rx='3'/></g>" +
    "<text x='148' y='112' font-family='Arial,Helvetica,sans-serif' font-weight='700' font-size='34' fill='#fff' letter-spacing='2'>FUNDORA</text>" +
    `<text x='44' y='230' font-family='Arial,Helvetica,sans-serif' font-size='22' fill='#9aa6a0' letter-spacing='3'>${title}</text>` +
    `<text x='44' y='290' font-family='Arial,Helvetica,sans-serif' font-weight='700' font-size='54' fill='#1ee38a'>${big}</text>` +
    `<text x='44' y='340' font-family='Arial,Helvetica,sans-serif' font-size='22' fill='#fff'>${small}</text>` +
    "</svg>"
  );
}

const usd = (micro: bigint) => `$${(Number(micro) / 1e6).toFixed(2)}`;

function cip25(policyId: string, assetName: string, fields: Record<string, MetadataValueInput>): MetadataValueInput {
  const asset = new Map<MetadataValueInput, MetadataValueInput>([[hexToBytes(assetName), fields]]);
  return new Map<MetadataValueInput, MetadataValueInput>([
    [hexToBytes(policyId), asset],
    ["version", 2],
  ]);
}

const image = (svg: string) => chunks(`data:image/svg+xml;base64,${toBase64(svg)}`);

/** Metadata for a credit profile NFT. */
export function profileMetadata(policyId: string, assetName: string, owner: string): MetadataValueInput {
  return cip25(policyId, assetName, {
    name: "Fundora profile",
    description: chunks("Buy-now-pay-later credit profile on Cardano: level, points and credit lines in the datum."),
    image: image(cardSvg("CREDIT PROFILE", "Level 1", `${owner.slice(0, 8)}…${owner.slice(-6)}`)),
    mediaType: "image/svg+xml",
    owner,
    website: "https://github.com/NewtonSupreme/fundora",
  });
}

/** Metadata for a purchase plan NFT. */
export function planMetadata(
  policyId: string,
  assetName: string,
  plan: { price: bigint; principal: bigint; installmentsTotal: number; merchantName: string },
): MetadataValueInput {
  return cip25(policyId, assetName, {
    name: `Fundora plan ${assetName.slice(2, 10)}`,
    description: chunks(
      `Interest-free installment plan: ${usd(plan.principal)} owed in ${plan.installmentsTotal} installments. Burned when repaid.`,
    ),
    image: image(cardSvg("INSTALLMENT PLAN", usd(plan.price), `${plan.installmentsTotal} installments · ${plan.merchantName}`.slice(0, 40))),
    mediaType: "image/svg+xml",
    merchant: fit(plan.merchantName),
    price: usd(plan.price),
    installments: plan.installmentsTotal,
    website: "https://github.com/NewtonSupreme/fundora",
  });
}
