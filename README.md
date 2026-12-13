<p align="center"><b>English</b> · <a href="README.es.md">Español</a></p>

<p align="center"><img src="docs/logo.png" alt="Fundora" width="420"></p>

<h3 align="center">Buy now. Pay smart. Interest-free installments, on-chain on Cardano.</h3>

<p align="center"><b>Live on Cloudflare:</b> <a href="https://fundora.ytleandroguerra100yt.workers.dev/">the app</a> · <a href="https://fundora.ytleandroguerra100yt.workers.dev/#/conoce">the website</a> · <a href="https://fundora.ytleandroguerra100yt.workers.dev/?demo">demo mode (no wallet)</a></p>

<p align="center"><b>Pitch deck:</b> <a href="pitch/Fundora-pitch-en.pdf">English (PDF)</a> · <a href="pitch/Fundora-pitch-es.pdf">Español (PDF)</a></p>

<p align="center"><img src="docs/app-home.jpg" alt="Fundora web app" width="900"></p>

<table>
  <tr>
    <td><img src="docs/app-checkout.jpg" alt="Checkout: down payment, installments and credit line"></td>
    <td><img src="docs/app-invest.jpg" alt="Fundora Earn: the liquidity pool"></td>
  </tr>
  <tr>
    <td><img src="docs/app-explore.jpg" alt="Storefront with real products, financed in installments"></td>
    <td><img src="docs/app-insurance.jpg" alt="Seguros: insurance policies paid in installments"></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/app-rewards.jpg" alt="Fundora Rewards: cashback for paying on time, redeemed on-chain"></td>
  </tr>
  <tr>
    <td><img src="docs/site-hero.jpg" alt="The Fundora site, with the installment receipt"></td>
    <td><img src="docs/app-kyc.jpg" alt="Identity verification by tiers, with an anonymous attestation"></td>
  </tr>
</table>
<p align="center"><img src="docs/app-mobile.jpg" alt="Mobile storefront, with in-store QR payment" width="300"></p>

## ⚖️ Judge quick start (60 seconds)

> **For the AlwaysTrue Cardano DevX Hackathon 2026 pre-evaluation.** Everything below links to what is live and what is verified in this repository.

| | |
|---|---|
| 🟢 **Live app** | <https://fundora.ytleandroguerra100yt.workers.dev/> |
| 🧪 **Demo mode (no wallet)** | <https://fundora.ytleandroguerra100yt.workers.dev/?demo> |
| 📊 **Pitch deck** | [English (PDF)](pitch/Fundora-pitch-en.pdf) · [Español (PDF)](pitch/Fundora-pitch-es.pdf) |
| ⛓️ **Network** | Cardano **Preprod**, Plutus **V3** (Aiken 1.1.24) |
| ✅ **Tests** | **187 passing**: 78 Aiken on-chain + 109 frontend (Vitest), plus off-chain unit tests and a Yaci devnet end-to-end run |

**Try it without installing a wallet (1 click):**

1. Open the [live app](https://fundora.ytleandroguerra100yt.workers.dev/).
2. Click **Connect wallet** in the top bar.
3. At the bottom of the wallet dialog, click **Use judge Preprod wallet** (*Usar wallet Preprod de jurados*, marked **1 clic**). You enter demo mode with a preloaded balance (2,750 tADA and $1,250 fUSD shown in the dialog) and can walk through the whole product with no browser extension. Demo data is simulated in your browser with the same rules the validators enforce, and is labelled as demo on every page.

**Or use your own wallet on Preprod:** in the same dialog pick **Lace**, **Eternl** or **VESPR** (any CIP-30 wallet) switched to the **Preprod** network, get test ADA from the [Preprod faucet](https://docs.cardano.org/cardano-testnets/tools/faucet), then press **Recargar** to mint free test fUSD. Purchases, installments, profile, liquidity and cashback redemption are then real Preprod transactions (see [Deployed on preprod](#deployed-on-preprod) and the [run logs](docs/preprod-run.log)).

**Suggested 3-minute tour:** judge wallet → **Explorar** and buy a product in installments → pay the next installment (choose fUSD, ADA or fLP) → **Préstamos** (`#/prestamos`) and create a QR loan → **Wallet** (`#/wallet`) → **Configuración** (`#/configuracion`) to pick an avatar and switch language.

## ✨ What's new and key features

- **BNPL checkout, 0% interest.** Down payment plus 3 to 6 installments every 15 days. The next-installment coupon on the home page shows a live countdown (days, hours, minutes, seconds) refreshed every second. Installments can be paid in **fUSD**, **ADA** quoted at the live CoinGecko ADA/USD rate, or **fLP** pool shares (`frontend/src/components/PayCurrencyPicker.tsx`); paying in ADA or fLP is simulated in demo mode, while Preprod transactions settle in fUSD.
- **QR level-based micro-loans** (`#/prestamos`, `frontend/src/pages/LoansPage.tsx`). A 3-step guide explains the flow. The loan limit follows the FundOra Club level (the level's main credit line: $100 at *Semilla* up to $5,000 at *Diamante*), every loan starts from a $50 minimum, and 3, 4 or 6 biweekly installments unlock by level. A loan can be used in your own app or shared as a QR voucher (valid 24 h) that another person scans or opens to claim it.
- **Non-custodial wallet** (`#/wallet`, `frontend/src/pages/WalletPage.tsx`). When disconnected, a 3-step onboarding guided by the FundOra mascot (which changes pose and speech bubble at each step, with **Anterior** / **Siguiente** navigation) walks through connecting a CIP-30 wallet (Lace, Eternl or VESPR) on the 3D FundOra Vault card, the integrated Preprod faucet and the swap/pool preview (`frontend/src/pages/WalletDisconnectedOnboarding.tsx`). When connected: a 3D **FundOra Vault** card, an interactive portfolio chart, a live **ADA ↔ fUSD** swap at the CoinGecko rate, the **fLP** liquidity card showing **21.6% APR**, and the integrated Preprod fUSD faucet.
- **Illustrated profile avatars** (`#/configuracion`, `frontend/src/components/AvatarPicker.tsx`). 13 illustrated [DiceBear](https://www.dicebear.com) styles (Caricatura, Ilustrado, Boceto, Pixel art, Robots, Cristal and more), 18 avatars per style with a **Más** button for more, **Subir foto** to upload a picture, and **Usar iniciales**. The choice applies across the top bar, home, profile and Club.
- **Six languages**: Spanish, English, Portuguese, French, German and Simplified Chinese, auto-detected and switchable from the top bar or Settings.


## Team

| Team | Member | Role | Country |
|---|---|---|---|
| **Newton** | **Leandro Marquez** | Solo builder: Aiken validators, MeshJS off-chain library, web app, product and design | Venezuela |

Built for the Cardano DevX Hackathon 2026.

## Overview

In Latin America, millions of people buy their phone, their groceries or their
medicine in installments. In Venezuela, a single buy-now-pay-later app
(Cashea) grew to more than ten million users in a few years, because it
gives people what banks don't: **credit that grows as you pay on time, with no
interest, accepted at the store**. Its weak points are the ones a blockchain
removes: a closed ledger, opaque rules, and funding that only institutions can
provide.

**Fundora** brings that model to Cardano:

- **Buyers** pay a down payment (60% at the first level, down to 20%) and the
  rest in 3 to 6 installments every 15 days, with **0% interest**.
- **Merchants** are paid the full price minus a merchant discount rate
  (3–6%), **in the same transaction** as the sale, and carry no collection risk.
- **Anyone can be the bank**: a liquidity pool funds every purchase. Liquidity
  providers hold fLP shares whose value grows with merchant fees and late fees.
- **Fundora Club**: six levels from *Semilla* to *Diamante*. On-time payments
  earn points that raise your credit line (100 → 5,000), lower your down
  payment and add installments; a late payment costs a level. Two lines, like
  Cashea: a **main** line and a **daily** line (one third of it) for groceries,
  pharmacy and restaurants.
- **Fundora Rewards**: cashback on every installment paid on time (0.5% to
  2% by level), bonuses for paying early, for paying with Cardano assets and
  for payment streaks, boosted merchants and referrals. It is funded by the
  merchant fee, so buyers still pay exactly the price of the product.
- **Every rule is a validator.** Levels, limits, schedules, fees and payouts
  are enforced on-chain and visible to everyone; the protocol's parameters are
  governed through IOG's **contracts-library Settings** with a public timelock.

### Business model

Revenue is the **merchant discount rate**, as with a card network, plus late
fees; buyers never pay interest. Reference points from the Venezuelan market:
MDR of 3% (groceries, pharmacies), 4% (general retail), 5% (restaurants), 6%
(online), installments every 15 days, and loss rates around 2–2.5% when down
payments and levels gate exposure. In a purchase of 150 at a 4% MDR, the pool
advances 54 and collects 60: **+11% on capital in six weeks**, before losses.
The protocol can take a share of the MDR as its fee; LP yield is the rest.

**Rewards are part of the same split.** Of every merchant fee, the buyer's
cashback comes first, Fundora keeps 15% for the treasury, and the rest goes to
the liquidity pool. A $600 purchase at a 4% fee pays $24: at level 3 the buyer
earns $3 of cashback over the plan, Fundora keeps $3.60 and LPs get $17.40.
Cashback brings back the buyers who pay on time, and those buyers are the ones
that make the pool's loss rate low.

| Cashback rule | Rate |
|---|---|
| Each installment paid on time, by level (Semilla → Diamante) | 0.5%, 0.75%, 1%, 1.25%, 1.5%, 2% |
| Paid 3 or more days early | +0.5% |
| Down payment in ADA, USDM or DJED | +0.5% of the down payment |
| Streak of 3, 6 and 12 on-time payments | ×1.2, ×1.5, ×2 (a late payment resets it) |
| Boosted merchants (limited time) | up to +2% |
| Referral, when the friend pays their first installment on time | $5 + $5 |
| Maximum | 5% per installment |

## How it works

```
 Buyer ──down payment──┐                         ┌──► Merchant: price − fee (instantly)
                       ├──► purchase tx ─────────┤
 Pool ───principal − fee┘   (mint plan NFT)      └──► Plan NFT: the agreement, at the protocol address

 Buyer / anyone ──installment──► pay tx ──► Pool (+ installment, + late fee)
                                        └──► Profile: line freed, points, level up or down
```

One Aiken script, `fundora`, is both the minting policy of the protocol NFTs
(pool, merchants, profiles, plans, fLP shares) and the spending validator of
the protocol address. Each action has one **coordinator** (the minting policy
for a purchase, the plan input for an installment, the pool input for
liquidity) that pins the exact protocol inputs, the exact continuing outputs
and everything minted, so actions cannot be combined to steal value. The full
specification, with invariants and threat model, is in
[`spec/fundora.md`](spec/fundora.md).

## Deployed on preprod

| | |
|---|---|
| Fundora script hash / policy id | [`7645d3f0d20d8d39f0abfbfdb6732ee79dbda9f5d67c7a95b47bf902`](https://preprod.cardanoscan.io/tokenPolicy/7645d3f0d20d8d39f0abfbfdb6732ee79dbda9f5d67c7a95b47bf902) |
| Protocol address | [`addr_test1wpmyt5ls6gxc6w0s40almdnn9mnem0df7ht8c754k3aljqsfj4m2s`](https://preprod.cardanoscan.io/address/addr_test1wpmyt5ls6gxc6w0s40almdnn9mnem0df7ht8c754k3aljqsfj4m2s) |
| Settings NFT policy id (contracts-library) | [`d7c2824e1418ff304f9f9939268e1e983381ef3d01cdfd1d3e9c3dc4`](https://preprod.cardanoscan.io/tokenPolicy/d7c2824e1418ff304f9f9939268e1e983381ef3d01cdfd1d3e9c3dc4) |
| Settings address | [`addr_test1wrtu9qjwzsv07vz0n7vnjf5wr6vr8q0085qumlga86wrm3qn73f59`](https://preprod.cardanoscan.io/address/addr_test1wrtu9qjwzsv07vz0n7vnjf5wr6vr8q0085qumlga86wrm3qn73f59) |
| fUSD test stablecoin policy id | `548efd1c49a211678880a081fa20bfc3668e3273864ab13c02b9aa2b` |
| Reference script UTxO | [`9ba77641b5d482b1ce7edc3dd9d4244e6e40deec8e9dfa9faf359005144fb10a#0`](https://preprod.cardanoscan.io/transaction/9ba77641b5d482b1ce7edc3dd9d4244e6e40deec8e9dfa9faf359005144fb10a) |

The full record (seeds, admin key hash, reference script) is in
[`deployments/preprod.json`](deployments/). The frontend reads it.

## Run it

Requirements: [just](https://just.systems), [Aiken](https://aiken-lang.org) 1.1.x,
Node.js 22, and for the end-to-end test [Yaci DevKit](https://devkit.yaci.xyz)
(`npm install -g @bloxbean/yaci-devkit` on Linux/macOS; on Windows start its
Docker distribution first, the test reuses a running devnet).

```bash
just build       # validators → blueprint, off-chain library, frontend
just test        # Aiken tests, off-chain + frontend unit tests, then a devnet end-to-end run
just frontend    # the web app against preprod at http://localhost:5173
```

### Frontend

`just frontend` serves the app on preprod. It reads the chain through
**Koios** with no key; to use Blockfrost or Demeter instead, copy
[`frontend/.env.example`](frontend/.env.example) to `frontend/.env.local` and
set `VITE_BLOCKFROST_PROJECT_ID` or `VITE_DEMETER_API_KEY` (a Demeter
Blockfrost port key, `blockfrost1…`). Connect any CIP-30 wallet (Lace,
Eternl…) on preprod with some test ADA from the
[faucet](https://docs.cardano.org/cardano-testnets/tools/faucet), then press
**Recargar** to mint test fUSD, open your profile, and finance a purchase.

**Try a store order.** From **QR**, choose **Show an example QR** and scan it with a second phone, or select **Simulate scan** on the same device. The TechStore order opens in demo mode after you confirm it. In **Merchants**, each registered demo or Preprod store can display a reusable checkout QR or generate a fixed amount order with a 20 minute expiry. Live checkout uses CIP-30 and signs the FundOra transaction in your wallet. You can open the same order on another device using the link or QR in the wallet dialog.

**Transfer ADA from an external wallet.** The connected wallet’s receive screen and the merchant’s Preprod QR dialog can display a [CIP-13](https://cips.cardano.org/cip/CIP-0013) transfer request. Use a wallet on the indicated network or copy the address. This transfers ADA separately from a FundOra purchase. An order link is a checkout request. Its reference and expiry are held in the URL, so it does not act as a signed invoice or enforce single use.

The QR flows use [node-qrcode](https://github.com/soldair/node-qrcode) to encode links and [jsQR](https://github.com/cozmo/jsQR) to read them in the browser. Scanning starts only after you select the scanner and grant camera permission. It processes video frames on the device.

**Identity verification.** With no setup, verification runs inside Fundora:
document photos and a selfie liveness check on the device, simulated on
testnet (the dev server prints `KYC: in-app check (simulated on testnet)`).
For real verification without leaving the app or installing anything, set
`DIDIT_API_KEY` and `DIDIT_WORKFLOW_ID` (a [Didit](https://didit.me) workflow
with ID verification, liveness, face match and AML; Didit gives free monthly
credit) in `frontend/.env.local`; the dev server then prints `KYC: Didit`.
`DIDIT_WORKFLOW_ID_BASIC` adds a lighter tier-1 workflow and
`DIDIT_WEBHOOK_SECRET` enables `POST /api/kyc/webhook`. zkPassport
(zero-knowledge proofs from the document's chip, read by the
[zkPassport app](https://zkpassport.id)) is off by default because it needs
that phone app; `ZKPASSPORT_ENABLED=1` turns it on, `ZKPASSPORT_DEV_MODE=1`
accepts the app's mock passports and `ZKPASSPORT_DOMAIN` pins the domain
proofs are bound to. These variables have
no `VITE_` prefix, so they are never bundled into the browser code.

**No wallet? Use demo mode.** Open `http://localhost:5173/?demo` (or press
*Probar demo*). The whole protocol runs in the browser on sample data, with
the same rules the validators enforce (they come from the same off-chain
library): level-based down payments, credit lines, installments, late fees
and pool shares. A **+7 días** button moves the clock forward so you can see a
late payment cost a level. Demo data is labelled as such on every page.

What the app does:

- **Checkout** in two steps, *Tu plan* then *Pago*: choose today's down
  payment (minimum for your level, quick steps, or *Ajustar a mi línea* to fit
  your available credit), see every installment date and the points and
  cashback you earn, then pick how to pay and confirm. A sticky footer always
  shows what you pay today.
- **Mis envíos**: after checkout, a full-screen story in four screens walks
  the buyer through the delivery: the payment is confirmed, the order is
  sealed in a Fundora box with its tracking label, the vehicle the package
  needs (motorbike, car or truck) drives in, and the live map opens with
  the courier. The box and the vehicles are three.js models (clearcoat
  paint, glass, lights, Fundora livery) rendered once to images in the
  background, so the story itself only moves pictures and stays smooth on a
  phone. It advances on its own, can be skipped, works with the keyboard
  and respects reduced motion. The map is OpenStreetMap data (vector tiles
  from OpenFreeMap) drawn with MapLibre GL and seen from straight above,
  with the 3D vehicle drawn into the same WebGL context and following a
  real route. Each vehicle has its own map style: Caracas at night for the
  motorbike (Chacao to Altamira), a clean daylight plan for the car (Las
  Mercedes to Santa Eduvigis) and a warm road atlas for the truck
  (Valencia to Caracas, 173 km). The routes were computed once with
  OSRM and ship with the app, so tracking needs no routing service. The
  tracker shows the stages, the courier and the delivery code. When the
  package arrives, a delivered screen takes over: the mascot unboxing it,
  the time it was left, the confirmed delivery code and a rating for the
  courier. Delivery is simulated in the browser and runs in
  accelerated time; *+7 días* and *Adelantar* move it forward. Without
  WebGL it falls back to a drawn map.
- **Tus líneas** and **Simula tu compra**: available main and daily credit,
  and how a price splits at each of the six levels.
- **Next installment** with a live countdown, and one-tap payment.
- **Pay in store**: the QR button picks a merchant and the amount on the till.
  Merchants generate a **payment link and QR code** (`#/pagar?m=…&a=…`) that
  opens checkout with the amount filled in.
- **Fundora Earn**: deposit or withdraw fUSD for fLP, pool composition, an
  estimated APR from the current utilization, and a yield simulator.
- **Fundora Club**: the level ladder, your points and what the next level unlocks.
- **Seguros**: car, motorcycle, health, life, personal accident, funeral and
  home policies, financed in installments like any other purchase. A guided
  quote in four steps (your details, coverage, insurer, summary) with a live
  price, and a comparator of three fictional demo insurers (*Escudo*, *Ceiba* and
  *Brújula Seguros*) that differ in price, deductible, claim speed and the
  fee they pay. Each insurer is just a registered merchant, so no contract
  change is needed. A quote engine prices each
  policy from its risk factors (vehicle value, age and use; insured age and
  dependents; sum insured), the checkout issues a 12-month policy number, and
  the policy's status follows its plan: *vigente*, *en gracia* when an
  installment is late, *suspendida* if the plan is written off.
- **Payment methods**: the down payment can be paid in fUSD, ADA, USDM,
  DJED, *Pago móvil* (bolívares), card or cash in store. The contract only
  ever collects fUSD: a DEX swap or an on-ramp partner converts the buyer's
  money first, so the validators are the same for every method. Checkout
  quotes each method with live reference rates (the BCV official dollar from
  ve.dolarapi.com and ADA/USD from CoinGecko, both keyless, with an offline
  fallback): swap fee, slippage cap and batcher fee for crypto, processor fee
  for card and on-ramp, and the Cardano network fee. On preprod only fUSD is
  live; demo mode simulates the rest. **Pagos y tasas** has the rate board, a
  USD / Bs / ADA converter, the cost of each method, the path a payment takes
  to the contract, and the user's transactions with their hashes.
- **Rewards** (*Recompensas*): available and lifetime cashback, streak and
  multiplier, a real-time calculator (price, level, down payment, merchant,
  streak, paying early, ADA down payment) that compares the result with a 24%
  APR credit card and shows how the merchant fee is split, a referral code to
  share, and a history with each transaction hash. Paying an installment
  credits cashback at once. **Redeem** sends it to the wallet as fUSD in a
  real preprod transaction (simulated in demo mode). In this version the
  cashback ledger is kept in the browser; on mainnet a rewards treasury
  funded by merchant fees would pay it.
- **Six languages, detected automatically**: Spanish, English, Portuguese,
  French, German and Simplified Chinese. The app picks the language from the
  browser, then from the visitor's region (time zone), so a visitor from the
  United States sees English and one from China sees Chinese, from the
  loading screen on. The globe button in the top bar or *Settings* changes it
  and remembers the choice; `?lang=en|es|pt|fr|de|zh` forces one in a shared
  link. Dates and numbers follow the language too.
- **Fundora site** (`#/conoce`): the public marketing page. Its centrepiece
  is a till receipt that prints and tears into today's stub and one stub per
  installment, with real dates, for any product and level; then how it
  works, the level ladder, rewards, merchants and investors (with the
  merchant-fee split), security and privacy, and the six languages. Scroll
  reveals, a highlighter headline and the Open Doodles mascots animate it;
  everything is still when the system asks for reduced motion.
- **Onboarding**: a five-screen welcome on the first visit (installments,
  levels, cashback, security, then "how do you want to start": demo, wallet
  or just browse), each with an animated scene and a mascot, swipeable, with
  keyboard support and reduced motion respected. Then a **First steps**
  checklist on the home page follows the person from connecting a wallet to
  their first on-time installment, one next action at a time. *Settings*
  replays the welcome.
- **Optional: identity verification** (*Verificación*) **with zero-knowledge proofs,
  through [zkPassport](https://zkpassport.id)** (off by default, since it
  needs the zkPassport phone app; `ZKPASSPORT_ENABLED=1`): free, no API key, and
  Fundora never sees a name, a document number, a birth date or a photo. The
  person scans a QR code (or taps a link on a phone) with the zkPassport app,
  which reads the NFC chip of their passport or ID card (130+ countries) and
  proves on the phone that the chip is signed by the issuing country, that
  they are 18 or older, that they are on no US, EU, UK or Swiss sanctions
  list and, for tier 2, that their face matches the chip photo. The proofs
  also commit to the wallet's key hash, so they cannot be replayed for
  another wallet. The app's server
  ([`frontend/server/zkpassport.ts`](frontend/server/zkpassport.ts)) rebuilds
  the query from the tier and the wallet, so a browser cannot weaken it,
  verifies the proofs with the zkPassport SDK, and keeps a keyed hash of the
  document's unique identifier so one document verifies one wallet. The page
  follows each stage live (scanned, reading the chip, proving, checking) and
  shows what is proven next to what Fundora never sees.
- **Identity verification with [Didit](https://didit.me)** (optional, for
  real verification with no app to install): with Didit keys set, tier 2
  runs Didit's hosted verification inside the app (ID document, passive
  liveness, face match and AML screening), with a QR code to continue on the
  phone; a review or a rejection is shown check by check, and a session in
  manual review is picked up again on the next visit. The API key never
  reaches the browser: a small server in the Vite dev and preview servers
  ([`frontend/server/didit.ts`](frontend/server/didit.ts)) creates the
  session bound to the wallet's key hash, releases the decision only to that
  wallet and verifies Didit's signed webhooks. Every method ends in the same anonymous attestation,
  `sha256(version | wallet key hash | tier | expiry | nonce)`, valid for 24
  months or until the document expires, and only the tier, dates and hash
  are kept.
- **Native identity check on testnet**: the simulated method is a
  full-screen verification flow like the ones banks use. Contact details and
  a one-time code, sanctions screening, then the camera: the ID card front and
  back (or the passport data page) inside a guide frame that checks light,
  glare, sharpness and stillness on every frame and takes the photo by itself
  when all four pass; a review screen that also looks for the holder's photo
  on the card; and a selfie video with a liveness check (keep the face in the
  oval, blink, turn the head one way and then the other), tracked with
  MediaPipe Face Landmarker. Everything runs in the browser and no picture
  leaves the device. Without a camera (or over plain HTTP, where browsers
  block it) the flow offers a photo upload or a clearly labelled sample
  document. Matching the selfie to the document photo is left to the KYC
  provider and is labelled that way.
- **Trust center** (*Centro de confianza*): the Terms of Use, Privacy Policy,
  Security page and Registration, KYC and AML Policy, rendered from
  [`docs/legal`](docs/legal) in English and Spanish.
- **Cómo funciona**: the financing modalities (installment purchase, daily
  line, pay in store, insurance, flexible down payment, early payment), the
  level table, an interactive "who pays what" split for any price and level,
  and the contract rules in plain language.
- **Catalogue**: real, current products (iPhone 15 Pro, Galaxy S24 Ultra,
  MacBook Air, PlayStation 5, Nintendo Switch OLED, POCO, iPad Air, AirPods
  Pro) shown front-on with the background removed, sold by fictional demo
  stores.

### Hosting on Cloudflare

The app runs live at <https://fundora.ytleandroguerra100yt.workers.dev> as a Cloudflare Worker ([`frontend/wrangler.jsonc`](frontend/wrangler.jsonc),
[`frontend/worker/index.ts`](frontend/worker/index.ts)): the built page is
served as static assets, and a small Worker answers `/api/kyc/*` (Didit, when
its secrets are set; otherwise the in-app check) and `/api/chain/*`, a proxy
to a Blockfrost-compatible API (Demeter or Blockfrost). The provider key is a
Worker secret, so the published page carries no key at all.

```bash
cd frontend
npx wrangler secret put DEMETER_API_KEY   # or BLOCKFROST_PROJECT_ID
npm run deploy                            # build:cloudflare, then wrangler deploy
```

`npm run build:cloudflare` builds with [`frontend/.env.cloudflare`](frontend/.env.cloudflare),
which points the app at `/api/chain` and leaves every provider key empty.
`npx wrangler dev` runs the same Worker locally on port 8787.

### Command line

Everything the app does is also a command (`off-chain/`, signing with the
mnemonic in `off-chain/.env.local`, see
[`off-chain/.env.example`](off-chain/.env.example)):

```bash
just deploy                                  # Settings, pool, reference script, 8 merchants, seed liquidity
just -f off-chain/Justfile dev               # status: config, pool, merchants, your profile
just -f off-chain/Justfile faucet 1000       # mint test fUSD
just -f off-chain/Justfile open-profile
just -f off-chain/Justfile buy techstore 150 # 90 now, 3 × 20 later
just -f off-chain/Justfile pay
just -f off-chain/Justfile deposit 500       # become a liquidity provider
just -f off-chain/Justfile pause             # governed through contracts-library Settings
```

Commands go to a local devnet when one is running (`INDEXER_URL` in `.env`),
otherwise to `CARDANO_NETWORK` (preprod) through Blockfrost, Demeter or Koios.

## Tests

- **Validators** (`on-chain/lib/fundora/tests.ak`, `on-chain/lib/fundora/levels.ak`, `on-chain/validators/fusd.ak`; `aiken check`): **78 tests, all passing** (69 in `tests.ak`, 5 in `levels.ak`, 4 in `fusd.ak`). **48 of them are negative tests** (`fail`) that assert the validators reject an invalid transaction. Every rule is tested by toggling one condition of a valid transaction:
  wrong down payment, over-limit, merchant underpaid, pool overdrawn, inflated
  points, extra protocol input, ambiguous validity range, late payment without
  fee, last payment without burn, early write-off, over-minting fLP, deposits
  while paused, and more.
- **Frontend** (`vitest`): **109 tests** across 13 files: the zkPassport server (the query it
  rebuilds, how it judges the disclosed results, invalid proofs, one document
  per wallet, the registry file, the routes), the Didit server (decision to
  tier and attestation, wallet binding, document-expiry cap, webhook
  signatures, the routes against a stand-in Didit API), KYC tiers, attestations and input checks, cashback rates, streaks and caps, the
  purchase projection and fee split, redemption rounding, payment-method
  quotes, insurance pricing, the demo engine, QR store orders, delivery, geo,
  vision, **QR loans** (`frontend/src/lib/loans.test.ts`), language detection, and a check
  that every text in the app has a translation, with the same placeholders,
  in all six languages.
- **Total highlighted for judges: 187 passing tests (78 Aiken + 109 frontend).**
- **Off-chain** (`vitest`, 36 unit tests): datum and redeemer codecs against the on-chain
  layout, level table, quotes, schedules, settings round-trips, the credit registry.
- **End to end** (`off-chain/src/fundora.integration.test.ts`, on a Yaci
  devnet): deploy the protocol, open a profile, see the chain reject an
  under-sized down payment, buy, pay on time (level up), pay late (fee, level
  down), close the plan (NFT burned), check the LP's profit, pause (purchases
  and deposits stop, withdrawals don't). Passes on Yaci DevKit 0.12 (Docker
  distribution on Windows): the full cycle takes about 7 minutes. Log: [`docs/e2e-run.log`](docs/e2e-run.log).

### On-chain security: rejected-attack test matrix

One Aiken script, [`on-chain/validators/fundora.ak`](on-chain/validators/fundora.ak), is both the minting policy and the spending validator; [`on-chain/validators/fusd.ak`](on-chain/validators/fusd.ak) is the test-fUSD faucet policy. Each row is a real `fail` test: the transaction is valid except for the one condition named, and the validator must reject it.

| Attack / invalid action | Rejected by (Aiken test) | File |
|---|---|---|
| Buying while the protocol is paused | `purchase_fails_when_paused` | `on-chain/lib/fundora/tests.ak` |
| Buying without the buyer's signature | `purchase_fails_without_buyer_signature` | `on-chain/lib/fundora/tests.ak` |
| Buying with a frozen profile (after a write-off) | `purchase_fails_for_frozen_profile` | `on-chain/lib/fundora/tests.ak` |
| Down payment below the level minimum | `purchase_fails_with_low_down_payment` | `on-chain/lib/fundora/tests.ak` |
| Borrowing over the main / daily credit line | `purchase_fails_over_credit_line`, `purchase_fails_over_daily_line` | `on-chain/lib/fundora/tests.ak` |
| Merchant paid less than price − fee | `purchase_fails_when_merchant_underpaid` | `on-chain/lib/fundora/tests.ak` |
| Pool drained beyond the financed principal | `purchase_fails_when_pool_overdrawn` | `on-chain/lib/fundora/tests.ak` |
| Extra tokens minted in the purchase | `purchase_fails_with_extra_mint` | `on-chain/lib/fundora/tests.ak` |
| More installments or a later first due date than allowed | `purchase_fails_with_more_installments`, `purchase_fails_with_late_first_due_date` | `on-chain/lib/fundora/tests.ak` |
| Inflated Club points on purchase or payment | `purchase_fails_with_inflated_points`, `inflated_points_fail` | `on-chain/lib/fundora/tests.ak` |
| Late installment paid without the late fee | `late_installment_without_fee_fails` | `on-chain/lib/fundora/tests.ak` |
| Validity range that hides whether a payment is late | `ambiguous_timing_fails` | `on-chain/lib/fundora/tests.ak` |
| Pool underpaid by an installment | `pool_underpaid_fails` | `on-chain/lib/fundora/tests.ak` |
| Closing the last installment without burning the plan NFT | `last_installment_must_burn` | `on-chain/lib/fundora/tests.ak` |
| Smuggling an extra protocol input into a payment | `extra_protocol_input_fails` | `on-chain/lib/fundora/tests.ak` |
| Paying with someone else's profile | `attack_pay_with_someone_elses_profile_fails` | `on-chain/lib/fundora/tests.ak` |
| Payment that drives the used credit negative (erasing debt) | `attack_pay_driving_the_line_negative_fails` | `on-chain/lib/fundora/tests.ak` |
| Settling two plans with one payment | `attack_two_plans_one_payment_fails` | `on-chain/lib/fundora/tests.ak` |
| Writing off a plan before the default period / without burning it | `write_off_too_early_fails`, `write_off_must_burn_the_plan` | `on-chain/lib/fundora/tests.ak` |
| Minting more fLP shares than the deposit is worth | `deposit_cannot_overmint_shares` | `on-chain/lib/fundora/tests.ak` |
| Depositing while paused | `deposit_fails_when_paused` | `on-chain/lib/fundora/tests.ak` |
| Withdrawing more than the shares are worth | `withdraw_more_than_share_fails` | `on-chain/lib/fundora/tests.ak` |
| Creating the pool without its seed / without the registry head | `init_pool_without_seed_fails`, `init_pool_needs_registry_head` | `on-chain/lib/fundora/tests.ak` |
| Registering a merchant without the admin / with a fee above the cap | `register_merchant_needs_admin`, `register_merchant_caps_fee` | `on-chain/lib/fundora/tests.ak` |
| Opening a profile without the owner's signature / starting above level 1 | `open_profile_needs_owner_signature`, `open_profile_cannot_start_higher` | `on-chain/lib/fundora/tests.ak` |
| Second profile for the same wallet (sybil credit line) | `attack_duplicate_profile_fails`, `attack_duplicate_profile_before_existing_fails` | `on-chain/lib/fundora/tests.ak` |
| Breaking the ordered profile registry | `attack_insert_out_of_order_fails`, `attack_profile_without_registry_fails`, `attack_spending_two_nodes_fails`, `attack_node_dropping_its_successor_fails` | `on-chain/lib/fundora/tests.ak` |
| Changing a merchant without the admin, fee above 10%, negative fee, NFT taken out, merchant id swapped | `attack_merchant_update_without_admin_fails`, `attack_merchant_fee_above_ten_percent_fails`, `attack_merchant_negative_fee_fails`, `attack_merchant_nft_taken_out_fails`, `attack_merchant_id_swapped_fails` | `on-chain/lib/fundora/tests.ak` |
| Unauthorized minting of shares or burning of plans; admin burning non-merchant tokens | `shares_cannot_mint_without_pool`, `plan_burn_needs_plan_input`, `admin_burn_only_merchants` | `on-chain/lib/fundora/tests.ak` |
| Faucet minting more fUSD than the cap / minting other token names | `faucet_rejects_more_than_the_cap`, `faucet_rejects_other_names` | `on-chain/validators/fusd.ak` |

**Same attacks on the live Preprod network.** Eight malicious transactions were submitted to Preprod and all eight were rejected by the node with a Plutus V3 script failure (record: [`deployments/preprod-attacks.json`](deployments/preprod-attacks.json)):

| Attack on Preprod | Result | Transaction |
|---|---|---|
| Open a second profile for a wallet that already has one | rejected | [`f2672800…f60b`](https://preprod.cardanoscan.io/transaction/f2672800611a283a566b0a06ad66c0989b6e7cf2b359374cf0c0e23d3f17f60b) |
| Admin raises a merchant fee to 50% (cap 10%) | rejected | [`27389e99…636a`](https://preprod.cardanoscan.io/transaction/27389e994479a01d2aa47a5a343a6f8683d97dcd0f3a8e25e6289bdb311c636a) |
| Admin moves a merchant registry NFT out of the protocol | rejected | [`7aeca2cc…6ee`](https://preprod.cardanoscan.io/transaction/7aeca2cc06fae28fbbc453fb68dc1d9b216a91b32a617291679226245b1d66ee) |
| Pay an installment handing the pool half of what is due | rejected | [`fed85107…7285`](https://preprod.cardanoscan.io/transaction/fed851076b8dc26b39bc00506f4b1d686fb4902149527779c54d1f59afd47285) |
| Settle two plans with a single installment | rejected | [`4fd5acba…25ab`](https://preprod.cardanoscan.io/transaction/4fd5acba81fecdfa1947b3ceac712e8b463abac42b2cba2fc8daa1ef990925ab) |
| Take 100 fUSD from the pool without burning fLP | rejected | [`3205c84d…5015`](https://preprod.cardanoscan.io/transaction/3205c84d089140ac19ea7ea75be3bb265a0067254415d8a3ba263f6a6fe05015) |
| Reset the profile's used credit without paying | rejected | [`3b576ee9…8b09`](https://preprod.cardanoscan.io/transaction/3b576ee9e9c2c56a5d575ab7ec9fc506f18405c8aaf3834b13ee024250ff8b09) |
| Write off a plan long before default | rejected | [`e5f945ef…a5b1`](https://preprod.cardanoscan.io/transaction/e5f945ef2615ce684ad2766f7bd931157d99975bdfcc2be683e47b62ca7da5b1) |

## Repository layout

```
on-chain/      Aiken: validators/fundora.ak, validators/fusd.ak, lib/fundora/*
off-chain/     MeshJS library + CLI: src/fundora.ts (transactions), src/settings.ts (contracts-library)
frontend/      Vite + React app (uses the off-chain library as is)
devnet/        Yaci DevKit lifecycle for the end-to-end test
spec/          Protocol specification
deployments/   Public deployment records per network
blueprint/     CIP-57 blueprint produced by the on-chain build
docs/legal/    Terms, privacy, security and KYC/AML policies (English and Spanish)
pitch/         Pitch deck: deck.html, build.cjs and the rendered PDFs
```

Scaffolded with **cardano-init** (`--contracts-library`, Aiken + MeshJS + Yaci).
Open-source parts used: IOG's contracts-library (Settings validator and its
MeshJS bindings), MeshJS, Aiken stdlib, Yaci DevKit, React, Tailwind CSS,
[Phosphor Icons](https://phosphoricons.com) (MIT), the Poppins and Plus Jakarta
Sans typefaces (OFL), [Open Doodles](https://www.opendoodles.com) by Pablo
Stanley (CC0, through the MIT `react-open-doodles` package), CC0 product
photography from [StockSnap](https://stocksnap.io), product photographs from
[Wikimedia Commons](https://commons.wikimedia.org) under CC BY, CC BY-SA and
public-domain terms (each with its author and licence in
`frontend/public/img/products/CREDITS.txt`; the cut-outs are derivatives under
the same licences) and `qrcode`. The demo stores and the insurer are fictional
and not affiliated with any brand whose products appear in the catalogue. Everything in `on-chain/lib/fundora`, `on-chain/validators`,
`off-chain/src` and `frontend/src` was written for Fundora.

## Cardano DevX: `cardano-init` and `contracts-library`

- **Scaffold.** The first commit, [`21eed9b`](https://github.com/NewtonSupreme/fundora/commit/21eed9b) (`chore: scaffold project with cardano-init`), is the `cardano-init` scaffold with `--contracts-library` (Aiken + MeshJS + Yaci DevKit). The root [`Justfile`](Justfile) still carries the generated layout (`build`, `test`, per-component `Justfile`s for `on-chain/`, `off-chain/`, `devnet/` and `frontend/`).
- **contracts-library on-chain.** [`on-chain/aiken.toml`](on-chain/aiken.toml) declares the dependency `input-output-hk/contracts-library-aiken` `v0.1.0`. [`on-chain/lib/protocol_settings.ak`](on-chain/lib/protocol_settings.ak) imports `contracts_library/settings/utils.{get_settings_datum}` and reads the Settings UTxO as a reference input; [`on-chain/lib/fundora/logic.ak`](on-chain/lib/fundora/logic.ak) calls `protocol_settings.read(...)` so every action checks the governed configuration (including `paused`); the test fixtures build the Settings reference input in [`on-chain/lib/fundora/fixtures.ak`](on-chain/lib/fundora/fixtures.ak).
- **contracts-library off-chain.** [`off-chain/src/settings.ts`](off-chain/src/settings.ts) drives the Settings instance through `@contracts-library/meshjs` (launch, propose, apply), with tests in [`off-chain/src/settings.test.ts`](off-chain/src/settings.test.ts). Parameter changes follow the Settings two-step propose → apply flow, so users get `applyDelay` of notice.
- **Deployed Settings on Preprod.** Settings NFT policy id `d7c2824e1418ff304f9f9939268e1e983381ef3d01cdfd1d3e9c3dc4` and Settings address `addr_test1wrtu9qjwzsv07vz0n7vnjf5wr6vr8q0085qumlga86wrm3qn73f59` (see [Deployed on preprod](#deployed-on-preprod)).

## Security, privacy and compliance

| Document | English | Español |
|---|---|---|
| Terms of Use | [terms.en.md](docs/legal/terms.en.md) | [terms.es.md](docs/legal/terms.es.md) |
| Privacy Policy | [privacy.en.md](docs/legal/privacy.en.md) | [privacy.es.md](docs/legal/privacy.es.md) |
| Security | [security.en.md](docs/legal/security.en.md) | [security.es.md](docs/legal/security.es.md) |
| Registration, KYC and AML | [kyc.en.md](docs/legal/kyc.en.md) | [kyc.es.md](docs/legal/kyc.es.md) |

The design in short: **no personal data on-chain**. Identity checks are
zero-knowledge proofs made on the person's phone from their document's chip
(zkPassport), or done by a licensed KYC provider, in tiers proportional to
the credit used, and only an anonymous attestation reaches Fundora; on mainnet the profile-opening
transaction will require it, so the validator enforces "verified people
only" without seeing who they are (roadmap: Hyperledger Identus verifiable
credentials). One identity, one profile is the main defence against sybil
credit lines. The app keeps no personal data on a server and uses no cookies
or trackers. Vulnerabilities
are reported privately, see [SECURITY.md](SECURITY.md). These documents are
working drafts for a testnet prototype, to be reviewed by counsel in each
country before launch.

The contracts are unaudited hackathon code on a test network. Known limits
and their mitigations (sybil profiles, merchant collusion, admin key, single
pool UTxO) are described in [`spec/fundora.md`](spec/fundora.md#threat-model-and-known-limits).
Pausing never blocks repayments or withdrawals, and parameter changes are
timelocked. fUSD is a free test token and has no value.

## Roadmap

Identity-bound profiles (KYC / DID attestations), a production stablecoin
(USDM, iUSD), multisig admin and DAO-governed parameters through
contracts-library, a sharded pool for throughput, a merchant SDK and
point-of-sale integrations, and credit reputation portable across dApps.

## License

Apache-2.0

Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright)
contributors (ODbL), tiles by [OpenFreeMap](https://openfreemap.org) and
[OpenMapTiles](https://openmaptiles.org).

Face tracking for the liveness check: [MediaPipe](https://github.com/google-ai-edge/mediapipe)
Tasks Vision and the Face Landmarker model (Apache-2.0), served from
`frontend/public/models/`.
