use anchor_lang::prelude::*;

pub const GUARD_SEED: &[u8] = b"guard";
pub const MEMBER_SEED: &[u8] = b"member";
pub const INTENT_SEED: &[u8] = b"intent";
pub const DAILY_SEED: &[u8] = b"daily";

/// How long a paid call's receipt must stay before the server may close it
/// and take its rent back. The database keeps the call record after that.
#[cfg(not(feature = "short-retention"))]
pub const RETENTION_SECS: i64 = 30 * 86_400;
#[cfg(feature = "short-retention")]
pub const RETENTION_SECS: i64 = 5;

/// One per smart account. Seeds: ["guard", multisig].
#[account]
#[derive(InitSpace)]
pub struct Guard {
    /// Mum's Squads smart account.
    pub multisig: Pubkey,
    /// The son: a voting member of the smart account who created this guard.
    pub owner: Pubkey,
    /// The only key allowed to call `pay`.
    pub server: Pubkey,
    /// Largest single payment, in token base units.
    pub max_per_call: u64,
    pub paused: bool,
    /// Number of payments made through this guard.
    pub payouts: u64,
    pub bump: u8,
    pub member_bump: u8,
}

/// One per phone call. Seeds: ["intent", multisig, call_id]. Its existence is
/// the proof that this call already paid.
#[account]
#[derive(InitSpace)]
pub struct Intent {
    pub guard: Pubkey,
    pub call_id: [u8; 16],
    pub destination: Pubkey,
    pub mint: Pubkey,
    /// Token base units sent (USDC has 6 decimals).
    pub amount: u64,
    /// Cash mum asked for, in naira.
    pub naira_cash: u64,
    /// Agent fee read out to mum, in naira.
    pub naira_fee: u64,
    pub slot: u64,
    pub unix_time: i64,
    pub bump: u8,
}

/// One per smart account. Seeds: ["daily", multisig]. Sayso's own count of
/// today's spend (UTC day). It is checked against the cap in the son's Squads
/// spending limit, so replacing that limit to approve an agent does not
/// restart the day's total.
#[account]
#[derive(InitSpace)]
pub struct Daily {
    pub guard: Pubkey,
    /// Unix day number (unix_time / 86400).
    pub day: i64,
    /// Token base units paid so far that day.
    pub spent: u64,
    pub bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub struct PayArgs {
    pub call_id: [u8; 16],
    pub amount: u64,
    pub decimals: u8,
    pub naira_cash: u64,
    pub naira_fee: u64,
}

#[event]
pub struct Paid {
    pub multisig: Pubkey,
    pub intent: Pubkey,
    pub call_id: [u8; 16],
    pub destination: Pubkey,
    pub amount: u64,
    pub naira_cash: u64,
    pub naira_fee: u64,
}
