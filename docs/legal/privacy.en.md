# Privacy Policy

_Last updated: December 11, 2026 · Version 0.1 (testnet prototype)_

Fundora is built so that the least possible personal data exists, and so that **no personal data is ever written to the blockchain**. This policy explains what the app handles today, on the test network, and how personal data will be handled at launch. It follows the principles of the EU GDPR and Brazil's LGPD (data minimisation, purpose limitation, transparency and user rights), and it will be adapted to the law of each country where Fundora operates.

## 1. Summary

| Data | Where it lives | Who can see it |
|---|---|---|
| Wallet address, level, points and credit lines | Cardano blockchain (profile NFT) | Anyone: blockchains are public |
| Your agreements and payments | Cardano blockchain (plan NFTs, transactions) | Anyone, linked to your address, never to your name |
| Language, demo data, cashback ledger, verification status | Your browser (local storage) | Only you, on that device |
| Identity documents, selfie, phone and email (at launch) | The licensed KYC provider | The provider and, when the law requires it, the authorities |

The prototype has **no cookies, no analytics, no advertising trackers and no Fundora server** that stores user data.

## 2. On-chain data

Your profile NFT stores your level, points and credit lines, and each purchase creates a public agreement linked to your wallet address. This data is public and cannot be deleted, which is why Fundora never puts names, document numbers, emails or phone numbers on-chain. At launch, the only identity-related value on-chain will be an **anonymous attestation**: a hash that proves "this address passed verification at tier N until date D", without revealing who you are.

## 3. Data in your browser

The app stores, on your device only: your language, the demo-mode state, your cashback history and your verification status (tier and attestation, never the documents). You can delete it at any time by clearing the site data in your browser or with *Reset demo*.

## 4. Identity verification (KYC)

At launch, identity verification will be performed by a **licensed KYC provider** acting as an independent controller or as our processor under a data processing agreement. The provider collects your document, a liveness selfie and your contact details, checks them against sanctions and politically exposed person (PEP) lists, and sends Fundora only the result: tier, date, expiry and the attestation. Fundora does not store copies of your documents.

The provider keeps verification records for the period that anti-money-laundering law requires (typically 5 years after the relationship ends) and deletes them afterwards.

**Provider: zkPassport.** By default you verify with the zkPassport app (zkpassport.id). Your phone reads your document's chip and creates the proofs itself; your name, document number, date of birth, nationality and photo never leave your phone, and neither Fundora nor zkPassport receives them. Fundora receives only the proofs and the results they show (of age, not on a sanctions list, face matches, made for your wallet), and keeps a keyed hash of an identifier that is unique to your document on this site, so that one document can verify only one wallet. That hash cannot be turned back into your document's details.

**Provider: Didit.** When the app is configured with Didit (didit.me), the document photos, the video selfie and the sanctions screening are captured and processed by Didit, in its own verification page embedded in the app or opened on your phone. The Fundora server only asks Didit for the decision, checks that it belongs to your wallet and passes on the tier, the dates, the attestation and a pass or fail per check: no name, document number, date of birth or image reaches the app or your browser storage. Didit's own privacy policy applies to the data it processes.

**The simulated verification**, available on testnet, processes the images you choose only in your browser's memory to show a preview; they are never uploaded and are discarded when you leave the screen.

## 5. Third-party services the app calls

Your browser connects directly to these services, which see your IP address under their own privacy policies:

- **Chain providers** (Koios, Blockfrost or Demeter) to read the blockchain and submit transactions you sign.
- **ve.dolarapi.com** for the official BCV exchange rate and **CoinGecko** for the ADA price, used only to quote payment methods.
- **Your wallet extension** (Lace, Eternl…), which you installed and which has its own policy.
- **zkPassport's bridge** (bridge.zkpassport.id), only while you verify with zkPassport: it relays the end-to-end encrypted messages between this page and the zkPassport app on your phone.

## 6. Purposes and legal bases

- To provide the service you request (contract): purchases, installments, rewards.
- To comply with the law (legal obligation): identity verification, sanctions screening, record keeping and reporting suspicious operations to the competent financial intelligence unit.
- To prevent fraud and protect the pool (legitimate interest): detecting duplicate identities and abuse of referrals.

Fundora does not sell personal data and does not use it for advertising.

## 7. Your rights

You can ask to access, correct or delete your personal data, to object to or restrict its processing, and to receive it in a portable format. Requests about KYC data are handled with the provider. Data on the blockchain cannot be deleted, but it does not identify you without the off-chain records, which can be. You can also complain to your country's data protection authority.

## 8. Security

Data is encrypted in transit (HTTPS). KYC providers must hold recognised security certifications and encrypt data at rest. Access to off-chain records is limited to the staff who need it and is logged. See the [Security](security.en.md) page.

## 9. Minors

Fundora is for adults. We do not knowingly process data of people under 18.

## 10. Changes and contact

We will announce material changes in the app before they apply. Questions about privacy: open an issue in the public repository or write to support from the app.
