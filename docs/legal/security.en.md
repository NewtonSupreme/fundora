# Security

_Last updated: December 11, 2026_

Fundora's security rests on one idea: **the rules live in public smart contracts, and your money stays in your wallet**. This page explains how the protocol and the app protect you, what is still missing before mainnet, and how to report a problem.

## 1. Smart contracts

- **One script, one coordinator per action.** A single Aiken validator is both the minting policy of every protocol NFT and the spending validator of the protocol address. Each action (purchase, installment, deposit, withdrawal) has exactly one coordinator that pins the exact inputs, the exact continuing outputs and everything minted, so two actions cannot be combined in one transaction to steal value.
- **The merchant is paid in the same transaction.** A purchase is valid only if the merchant's registered address receives the price minus its fee; the pool cannot be drained to any other address.
- **Points and levels are computed by the contract.** Nobody can edit them by hand.
- **59 validator tests** each break one rule of a valid transaction (wrong down payment, over-limit, merchant underpaid, inflated points, extra protocol input, ambiguous validity range, early write-off, over-minting shares…) and check that the chain rejects it. An end-to-end run on a local devnet exercises the full life of a plan.
- **Threat model.** Known limits and mitigations (sybil profiles, merchant collusion, admin key, a single pool UTxO) are documented in the protocol specification.

## 2. Limited admin powers

- Protocol parameters are governed through IOG's **contracts-library Settings** with a **public timelock**: any change is visible before it takes effect.
- The administrator can **pause** new purchases, new profiles and deposits in an emergency. A pause **never** blocks installment payments or withdrawals.
- Roadmap: a multisig administrator, then DAO-governed parameters.

## 3. The app

- Fundora never holds your keys. Every transaction is built in your browser and **signed in your own wallet** (CIP-30), where you can review it before signing.
- **Fundora will never ask for your recovery phrase**, by message, by email or in the app. Anyone who does is attempting fraud.
- The app has no backend that stores user data, uses HTTPS only, and shows the transaction hash of every action so you can verify it in a block explorer.
- Check that you are on the official address before connecting your wallet, and keep your wallet extension up to date.

## 4. Before mainnet

The contracts in this prototype are **unaudited hackathon code on a test network**. Before handling real money Fundora will:

1. Commission an independent audit of the validators and publish the report.
2. Run a public bug bounty.
3. Start with conservative credit limits and a capped pool, and raise them gradually.
4. Move the administrator key to a multisig with hardware wallets.

## 5. Report a vulnerability

Please report security problems privately through **GitHub's private vulnerability reporting** in the public repository (Security → Report a vulnerability), not in a public issue. Include the steps to reproduce and the impact. We aim to acknowledge reports within 72 hours. Good-faith research that avoids harming users and gives us reasonable time to fix the problem will not be pursued.
