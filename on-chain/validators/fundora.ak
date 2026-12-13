use cardano/address.{Script}
use cardano/assets.{AssetName, PolicyId}
use cardano/transaction.{OutputReference, Transaction, find_input}
use fundora/logic.{Params}
use fundora/types.{
  AdminBurn, AdminUpdate, BurnPlan, Deposit, FundoraDatum, InitPool, Link,
  MerchantDatum, MintAction, MintShares, NodeDatum, OpenPlan, OpenProfile, Pay,
  PlanDatum, PoolDatum, ProfileDatum, RegisterMerchant, SpendAction, ViaPlan,
  ViaPurchase, Withdraw, WriteOff,
}

// Fundora: buy now, pay later on Cardano.
//
// One script, two purposes sharing one hash: its minting policy issues the
// protocol NFTs (pool, merchants, profiles, plans, registry nodes) and the fLP liquidity
// share; its spending validator guards the UTxOs those NFTs authenticate.
// The rules live in lib/fundora/logic.ak; this file only dispatches.
//
// Parameters:
//   settings_policy / settings_token_name — the contracts-library Settings
//     instance holding the governed configuration (lib/protocol_settings.ak).
//   stable_policy / stable_name — the stablecoin credit is denominated in
//     (fUSD on preprod; a production stablecoin on mainnet).
//   pool_seed — the UTxO whose spending mints the one and only pool NFT.

validator fundora(
  settings_policy: PolicyId,
  settings_token_name: AssetName,
  stable_policy: PolicyId,
  stable_name: AssetName,
  pool_seed: OutputReference,
) {
  mint(redeemer: MintAction, policy_id: PolicyId, tx: Transaction) {
    let params = Params {
      settings_policy,
      settings_token_name,
      stable_policy,
      stable_name,
    }
    when redeemer is {
      InitPool -> logic.init_pool(pool_seed, policy_id, tx)
      RegisterMerchant { merchant_id } ->
        logic.register_merchant(params, policy_id, merchant_id, tx)
      OpenProfile { owner } -> logic.open_profile(params, policy_id, owner, tx)
      OpenPlan -> logic.open_plan(params, policy_id, tx)
      BurnPlan -> logic.burn_plan(tx, policy_id)
      MintShares -> logic.mint_shares(tx, policy_id)
      AdminBurn -> logic.admin_burn(params, policy_id, tx)
    }
  }

  spend(
    datum: Option<FundoraDatum>,
    redeemer: SpendAction,
    own_ref: OutputReference,
    tx: Transaction,
  ) {
    expect Some(datum) = datum
    expect Some(own) = find_input(tx.inputs, own_ref)
    expect Script(policy) = own.output.address.payment_credential
    let params = Params {
      settings_policy,
      settings_token_name,
      stable_policy,
      stable_name,
    }
    when datum is {
      PoolDatum(pool) ->
        when redeemer is {
          Deposit -> logic.deposit(params, policy, own_ref, pool, tx)
          Withdraw -> logic.withdraw(params, policy, own_ref, pool, tx)
          ViaPurchase -> logic.plan_minted(tx, policy)
          ViaPlan -> logic.plan_spent(tx, policy)
          _ -> False
        }
      ProfileDatum(_) ->
        when redeemer is {
          ViaPurchase -> logic.plan_minted(tx, policy)
          ViaPlan -> logic.plan_spent(tx, policy)
          _ -> False
        }
      PlanDatum(plan) ->
        when redeemer is {
          Pay -> logic.pay(params, policy, own_ref, plan, tx)
          WriteOff -> logic.write_off(policy, own_ref, plan, tx)
          _ -> False
        }
      MerchantDatum(merchant) ->
        when redeemer is {
          AdminUpdate -> logic.admin_update(params, policy, merchant, tx)
          _ -> False
        }
      NodeDatum(_) ->
        when redeemer is {
          Link -> logic.profile_opened(tx, policy)
          _ -> False
        }
    }
  }

  else(_) {
    fail
  }
}
