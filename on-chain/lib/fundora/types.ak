use aiken/crypto.{VerificationKeyHash}
use cardano/address.{Address}

/// The two credit lines of a profile, as in Cashea: everyday purchases
/// (groceries, pharmacies, restaurants) draw on the daily line, worth a third
/// of the main line, which covers everything else (electronics, home,
/// fashion...). A merchant sells on exactly one line.
pub type Line {
  Daily
  Main
}

/// The liquidity pool. Liquidity providers own `total_shares` fLP tokens; the
/// pool's net asset value is its stablecoin balance plus `outstanding`
/// principal still owed by buyers.
pub type PoolState {
  total_shares: Int,
  outstanding: Int,
}

/// An approved merchant (KYB done off-chain by the admin).
pub type Merchant {
  merchant_id: ByteArray,
  name: ByteArray,
  line: Line,
  /// Merchant discount rate charged on each financed sale, in basis points.
  fee_bps: Int,
  /// Where the merchant is paid, pinned in full (payment + stake part).
  payout: Address,
}

/// A buyer's credit profile. Levels 1..6 unlock a lower down payment, more
/// installments and a bigger credit line; they go up with points earned by
/// paying on time and down with late payments.
pub type Profile {
  owner: VerificationKeyHash,
  level: Int,
  points: Int,
  used_main: Int,
  used_daily: Int,
  active_plans: Int,
  late_payments: Int,
  frozen: Bool,
}

/// A buy-now-pay-later agreement: the buyer paid `down_payment` up front and
/// owes `principal` in `installments_total` interest-free installments.
pub type Plan {
  plan_id: ByteArray,
  buyer: VerificationKeyHash,
  merchant_id: ByteArray,
  line: Line,
  price: Int,
  down_payment: Int,
  principal: Int,
  remaining: Int,
  installment: Int,
  installments_total: Int,
  installments_paid: Int,
  interval_ms: Int,
  next_due: Int,
  grace_ms: Int,
  late_fee_bps: Int,
}

/// A node of the profile registry: an on-chain linked list of every profile
/// owner, sorted by key hash. The head (empty key) is created with the pool;
/// opening a profile inserts its owner after the node that precedes it, which
/// proves no profile exists yet for that wallet.
pub type Node {
  key: ByteArray,
  next: Option<ByteArray>,
}

/// Every UTxO at the Fundora script address carries one of these, next to the
/// protocol NFT that authenticates it.
pub type FundoraDatum {
  PoolDatum(PoolState)
  MerchantDatum(Merchant)
  ProfileDatum(Profile)
  PlanDatum(Plan)
  NodeDatum(Node)
}

/// Redeemer of the Fundora minting policy.
pub type MintAction {
  /// Mint the unique pool NFT and the head of the profile registry
  /// (one-shot: spends the `pool_seed` UTxO).
  InitPool
  /// Admin approves a merchant and mints its registry NFT.
  RegisterMerchant { merchant_id: ByteArray }
  /// A buyer opens their credit profile at level 1 and joins the registry.
  OpenProfile { owner: VerificationKeyHash }
  /// A purchase: mint the plan NFT, pay the merchant from the pool.
  OpenPlan
  /// Burn a fully repaid or written-off plan (validated by the plan input).
  BurnPlan
  /// Mint or burn fLP shares (validated by the pool input).
  MintShares
  /// Admin removes merchants from the registry.
  AdminBurn
}

/// Redeemer of the Fundora spending validator.
pub type SpendAction {
  /// Pool: a liquidity provider adds stablecoins and receives fLP.
  Deposit
  /// Pool: a liquidity provider burns fLP and takes their share out.
  Withdraw
  /// Pool or profile: spent by a purchase, validated by the minting policy.
  ViaPurchase
  /// Pool or profile: spent with a plan input, validated by that plan.
  ViaPlan
  /// Plan: pay the next installment.
  Pay
  /// Plan: write off a plan in default.
  WriteOff
  /// Merchant: update or remove, admin only.
  AdminUpdate
  /// Registry node: spent to insert a new owner after it (validated by the
  /// OpenProfile mint).
  Link
}
