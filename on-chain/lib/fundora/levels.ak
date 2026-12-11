use fundora/types.{Daily, Line, Main}

// The Fundora Club: six credit levels, modelled on Cashea's. All amounts are
// in stablecoin base units (6 decimals).

/// One whole stablecoin (e.g. 1 fUSD) in base units.
pub const unit = 1_000_000

/// Basis-point denominator.
pub const bps = 10_000

pub const max_level = 6

/// A plan more than 28 days past its due date can be written off.
pub const default_after_ms = 2_419_200_000

/// Minimum share of the price paid up front, in basis points.
pub fn down_payment_bps(level: Int) -> Int {
  if level <= 1 {
    6000
  } else if level <= 3 {
    5000
  } else if level == 4 {
    4000
  } else if level == 5 {
    2500
  } else {
    2000
  }
}

/// Number of installments the rest of the price is split into.
pub fn installments(level: Int) -> Int {
  if level <= 3 {
    3
  } else if level == 4 {
    4
  } else {
    6
  }
}

/// Main credit line, in base units.
pub fn main_limit(level: Int) -> Int {
  if level <= 1 {
    100 * unit
  } else if level == 2 {
    250 * unit
  } else if level == 3 {
    500 * unit
  } else if level == 4 {
    1_000 * unit
  } else if level == 5 {
    2_500 * unit
  } else {
    5_000 * unit
  }
}

/// Daily (everyday purchases) line: a third of the main line.
pub fn daily_limit(level: Int) -> Int {
  main_limit(level) / 3
}

pub fn line_limit(line: Line, level: Int) -> Int {
  when line is {
    Daily -> daily_limit(level)
    Main -> main_limit(level)
  }
}

/// Points needed to reach a level.
pub fn points_threshold(level: Int) -> Int {
  if level <= 1 {
    0
  } else if level == 2 {
    100
  } else if level == 3 {
    300
  } else if level == 4 {
    700
  } else if level == 5 {
    1_500
  } else {
    3_000
  }
}

/// The level a points balance reaches.
pub fn level_for_points(points: Int) -> Int {
  if points >= 3_000 {
    6
  } else if points >= 1_500 {
    5
  } else if points >= 700 {
    4
  } else if points >= 300 {
    3
  } else if points >= 100 {
    2
  } else {
    1
  }
}

/// Points for an amount: one per whole stablecoin.
pub fn to_points(amount: Int) -> Int {
  amount / unit
}

/// One level down after a late payment, never below level 1.
pub fn demote(level: Int) -> Int {
  if level <= 1 {
    1
  } else {
    level - 1
  }
}

// ---------------------------------------------------------------- tests

test level_table_is_monotonic() {
  and {
    down_payment_bps(1) > down_payment_bps(4),
    down_payment_bps(4) > down_payment_bps(6),
    installments(1) <= installments(6),
    main_limit(1) < main_limit(6),
    daily_limit(3) * 3 <= main_limit(3),
  }
}

test points_map_to_levels() {
  and {
    level_for_points(0) == 1,
    level_for_points(99) == 1,
    level_for_points(100) == 2,
    level_for_points(700) == 4,
    level_for_points(2_999) == 5,
    level_for_points(1_000_000) == 6,
  }
}

test thresholds_round_trip() {
  and {
    level_for_points(points_threshold(1)) == 1,
    level_for_points(points_threshold(2)) == 2,
    level_for_points(points_threshold(3)) == 3,
    level_for_points(points_threshold(4)) == 4,
    level_for_points(points_threshold(5)) == 5,
    level_for_points(points_threshold(6)) == 6,
  }
}

test demotion_floors_at_one() {
  demote(1) == 1 && demote(4) == 3
}

test lines_pick_their_limit() {
  line_limit(Main, 2) == 250 * unit && line_limit(Daily, 2) == 250 * unit / 3
}
