//! Sayso: mum's phone server may pay a POS agent only through this program.
//!
//! Mum's money sits in a Squads v4 smart account her son owns. The son adds a
//! Squads spending limit whose only member is this program's `member` PDA, with
//! a daily cap and a list of approved agent payout addresses. Squads enforces
//! the cap and the list. This program adds what Squads cannot:
//!   * only the son's chosen server key can ask for a payment,
//!   * every phone call pays at most once (one intent account per call id),
//!   * its own count of today's spend against the son's cap, which survives
//!     the son replacing the Squads limit to approve a new agent,
//!   * every payment has a per call maximum and carries the naira amount,
//!   * the son can pause payments or swap the server key at any time.
//!
//! The server key holds no Squads power at all. If it leaks, the worst case is
//! payments to agents the son approved, inside the cap, each one recorded.

pub mod error;
pub mod instructions;
pub mod squads;
pub mod state;

use anchor_lang::prelude::*;

pub use instructions::*;
pub use state::*;

declare_id!("31xNBgzUhVJJsYCBTER1zXz1QvwKJNqui3PTeCnsSk5a");

#[program]
pub mod sayso {
    use super::*;

    /// The son links mum's smart account to a server key and a per call maximum.
    pub fn init_guard(ctx: Context<InitGuard>, server: Pubkey, max_per_call: u64) -> Result<()> {
        instructions::init_guard::handle(ctx, server, max_per_call)
    }

    /// The son changes the server key, the per call maximum, or pauses payments.
    pub fn update_guard(
        ctx: Context<UpdateGuard>,
        server: Option<Pubkey>,
        max_per_call: Option<u64>,
        paused: Option<bool>,
    ) -> Result<()> {
        instructions::update_guard::handle(ctx, server, max_per_call, paused)
    }

    /// The server pays one POS agent for one phone call.
    pub fn pay(ctx: Context<Pay>, args: PayArgs) -> Result<()> {
        instructions::pay::handle(ctx, args)
    }

    /// The server closes a paid call's receipt after the retention period and
    /// takes its rent back.
    pub fn close_intent(ctx: Context<CloseIntent>) -> Result<()> {
        instructions::close_intent::handle(ctx)
    }
}
