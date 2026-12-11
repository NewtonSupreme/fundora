# Terms of Use

_Last updated: December 11, 2026 · Version 0.1 (testnet prototype)_

Fundora is a hackathon prototype running on the Cardano **preprod test network**. Nothing in it has real monetary value, and these terms describe how the service is designed to work at launch. They are a working draft, not legal advice, and will be reviewed by counsel in each country before Fundora handles real money.

## 1. What Fundora is

Fundora lets you buy from registered merchants and pay in installments with **0% interest**. You pay a down payment today and the rest every 14 days. The merchant is paid the full price minus its fee in the same transaction, from a liquidity pool funded by people who deposit stablecoins.

Fundora is **non-custodial**. Your funds stay in your own Cardano wallet until you sign a transaction. The rules of every agreement are enforced by public smart contracts; nobody, including Fundora, can change an agreement after you sign it.

## 2. Who can use it

- You must be at least **18 years old** and legally able to enter into contracts in your country.
- To open a Fundora profile you must complete **identity verification** at the level required for the credit you use (see the [KYC and AML policy](kyc.en.md)).
- One person, one profile. Opening several profiles, or using someone else's identity, is not allowed and leads to closure.
- Fundora is not available where it would be against the law, or to people on sanctions lists.

## 3. Installments, levels and late payments

- **Price.** You pay exactly the price of the product. Fundora never charges interest. Fundora earns a fee that the merchant pays, as with a card.
- **Schedule.** Installments are due every 14 days from the purchase. Each due date has **3 days of grace**.
- **Late payment.** After the grace period, the installment carries a **5% late fee**, your level goes down by one, and your points go back to the minimum of that level.
- **Default.** After **28 days** overdue, the agreement is written off: the pool absorbs what was not paid and your profile is frozen until you settle the debt with support.
- **Early payment.** You can pay any installment early, at no cost. It counts as on time and frees your credit line.
- **Levels.** Paying on time earns points (1 per dollar of down payment, 2 per dollar of installment) that raise your level: a lower down payment, more installments and a larger line.

## 4. Rewards (cashback)

- Cashback is a benefit funded from merchant fees. It has no cash value until it is redeemed, and it is not a deposit, an investment or a right to a fixed return.
- Rates, bonuses, boosted merchants and referral amounts can change. A change never reduces cashback already earned.
- Cashback earned by fraud, by referral abuse (for example self-referrals or fake accounts) or on payments that are later reversed can be cancelled.
- In this prototype, the cashback ledger lives in your browser and is redeemed as test fUSD.

## 5. Liquidity providers

Depositing in the pool means funding other people's purchases. **It is not a bank deposit and it is not insured.** The value of fLP shares grows with merchant fees and late fees, and falls if buyers default. Returns shown in the app are estimates, not promises. You can withdraw at any time, subject to the pool's available liquidity.

## 6. Insurance

Insurance policies are issued by the insurer, which is responsible for coverage and claims. Fundora only finances the premium in installments. If an installment is more than 3 days late, the policy is suspended until you pay. The insurers in the demo are fictional.

## 7. Merchants

Merchants are approved after a business verification (KYB) and registered on-chain with their fee and payout address. They must sell real goods and services at their usual price, deliver what they sell and handle returns under consumer protection law. A merchant who inflates prices for Fundora buyers, sells prohibited goods or colludes to defraud the pool is removed.

## 8. What you must not do

- Use Fundora to launder money, finance terrorism, evade sanctions or buy illegal goods.
- Attack, overload or exploit the smart contracts or the app. Report vulnerabilities instead (see [Security](security.en.md)).
- Impersonate Fundora, a merchant or another person.

## 9. Risks you accept

Blockchains and smart contracts carry risks: bugs, network congestion, wallet loss, stablecoin price deviations and changes in regulation. **Fundora never asks for your recovery phrase.** Keep it offline. The contracts in this prototype have not been audited.

## 10. Open source and liability

The Fundora software is open source under the Apache-2.0 licence and is provided "as is". To the extent allowed by law, Fundora is not liable for indirect losses, or for losses caused by your wallet, a third-party service or a network failure. Nothing in these terms limits rights that consumer protection law gives you.

## 11. Changes and contact

We will announce changes to these terms in the app at least 15 days before they apply. Agreements you already signed keep the rules they were signed with. Questions: open an issue in the public repository or write to support from the app.
