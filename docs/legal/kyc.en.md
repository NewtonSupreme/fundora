# Registration, KYC and AML Policy

_Last updated: December 11, 2026 · Version 0.1 (testnet prototype)_

Fundora lends money from a pool funded by other people, so it must know who its customers are, stop criminals from using it, and still protect each person's privacy. This policy describes the registration protocol, the verification tiers and the anti-money-laundering (AML) controls designed for launch, following the risk-based approach of the FATF Recommendations. It will be adapted to the rules of each country's financial regulator and financial intelligence unit before Fundora handles real money.

**Providers: [zkPassport](https://zkpassport.id) and [Didit](https://didit.me).** By default the verification runs with zkPassport: the person's phone reads the NFC chip of their passport or ID card and creates zero-knowledge proofs that the chip was signed by the issuing country, that the holder is 18 or older, that they are not on the US, EU, UK or Swiss sanctions lists and, for tier 2, that their face matches the chip photo. The proofs are bound to the wallet's key hash. Fundora's server (`frontend/server/zkpassport.ts`) rebuilds the request from the tier and the wallet, verifies the proofs and derives the attestation; it receives no name, document number, birth date, nationality or photo. It keeps a keyed hash of the document's unique identifier for this site so that one document can verify only one wallet. Optionally, with the Didit keys configured, tier 2 can also run through Didit: ID document, passive liveness, face match and AML screening, in Didit's verification page embedded in the app (or on the phone through a QR code). A small server (`frontend/server/didit.ts`) holds the API key, creates each session bound to the wallet's key hash, reads Didit's decision, checks that it belongs to that wallet and derives the attestation; signed Didit webhooks are verified (HMAC-SHA256, 5-minute window). On testnet the verification can also be simulated in the browser. In every case the contracts do not check the attestation yet: the design below is how it will work at launch.

## 1. Verification tiers

Verification is proportional to the credit you use: the more credit, the more checks.

| Tier | What we check | What it unlocks |
|---|---|---|
| **0 · Wallet** | Nothing: just a connected wallet | Browse, simulate, demo mode |
| **1 · Basic** | Full name, date of birth (18+), email and phone with a one-time code, sanctions and PEP screening | Fundora profile, levels 1 to 3 (credit line up to $500) |
| **2 · Full** | Tier 1 plus an identity document, a liveness selfie matched to the document, and address | Levels 4 to 6 (up to $5,000), insurance, deposits over $1,000 |
| **Merchant · KYB** | Company registration, tax ID, beneficial owners (with their own tier 2), bank or wallet for payouts, business activity | On-chain merchant registration and sales on credit |

Verification expires after 24 months, or earlier if a document expires, and must then be renewed.

## 2. Registration protocol

1. **Connect a wallet.** The wallet address is the account. No password is stored anywhere.
2. **Contact details.** You enter your name, date of birth, email and phone. The KYC provider sends a one-time code to confirm the phone.
3. **Screening.** The provider checks your name against sanctions lists (UN, OFAC and local lists) and politically exposed person (PEP) lists. A possible match goes to manual review.
4. **Document and selfie (tier 2).** You photograph your identity document and take a liveness selfie. The provider checks that the document is genuine and that the face matches.
5. **Attestation.** The provider signs an attestation: `hash(wallet key hash, tier, expiry, provider nonce)`. Only this hash and its signature reach Fundora. Opening a profile on mainnet will require a valid attestation in the transaction, so the contract itself enforces "verified people only" without ever seeing personal data.
6. **One identity, one profile.** The provider keeps a private identity fingerprint, so a second wallet with the same identity is rejected. This is the main defence against sybil profiles that would try to multiply credit lines.

Roadmap: issue the attestation as a W3C verifiable credential with **Hyperledger Identus** (IOG's decentralised identity stack), so a person verified once can prove it to other Cardano dApps without repeating KYC.

## 3. Ongoing monitoring

- **Rules on-chain:** credit limits by level, a down payment at every purchase, and late fees already limit how much one person can take out of the pool.
- **Off-chain monitoring** of public transactions: unusual velocity (many purchases in minutes), purchases at a merchant linked to the buyer, circular flows between profiles, and repeated defaults across merchants.
- **Merchant review:** refund and default rates per merchant; prices far from the market; sales concentrated in a few buyers.
- Periodic re-screening of all customers against updated sanctions lists.

## 4. When something is wrong

- Suspicious operations are reported to the competent **financial intelligence unit**, as the law requires, without telling the person concerned.
- Fundora can stop new purchases from a profile or remove a merchant from the registry. Payments of existing installments are never blocked.
- Sanctioned persons are refused service.

## 5. Records and privacy

- The KYC provider keeps verification records for the legal period (typically 5 years after the relationship ends), encrypted, with logged access.
- No personal data is written to the blockchain. See the [Privacy Policy](privacy.en.md).
- A compliance officer is responsible for this policy, its annual review and staff training.
