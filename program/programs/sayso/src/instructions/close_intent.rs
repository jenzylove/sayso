use anchor_lang::prelude::*;

use crate::{error::SaysoError, state::*};

/// The server closes an old payment receipt and takes its rent back.
#[derive(Accounts)]
pub struct CloseIntent<'info> {
    /// The guard's server key, which paid the rent.
    #[account(mut)]
    pub server: Signer<'info>,
    #[account(
        seeds = [GUARD_SEED, guard.multisig.as_ref()],
        bump = guard.bump,
        has_one = server @ SaysoError::NotGuardServer
    )]
    pub guard: Account<'info, Guard>,
    #[account(mut, close = server, has_one = guard @ SaysoError::WrongGuard)]
    pub intent: Account<'info, Intent>,
}

pub fn handle(ctx: Context<CloseIntent>) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let until = ctx.accounts.intent.unix_time.saturating_add(RETENTION_SECS);
    require!(now >= until, SaysoError::TooEarlyToClose);
    Ok(())
}
