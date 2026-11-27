use anchor_lang::prelude::*;

use crate::{error::SaysoError, state::*};

#[derive(Accounts)]
pub struct UpdateGuard<'info> {
    pub owner: Signer<'info>,
    #[account(
        mut,
        seeds = [GUARD_SEED, guard.multisig.as_ref()],
        bump = guard.bump,
        has_one = owner @ SaysoError::NotGuardOwner
    )]
    pub guard: Account<'info, Guard>,
}

pub fn handle(
    ctx: Context<UpdateGuard>,
    server: Option<Pubkey>,
    max_per_call: Option<u64>,
    paused: Option<bool>,
) -> Result<()> {
    let g = &mut ctx.accounts.guard;
    if let Some(s) = server {
        g.server = s;
    }
    if let Some(m) = max_per_call {
        require!(m > 0, SaysoError::ZeroAmount);
        g.max_per_call = m;
    }
    if let Some(p) = paused {
        g.paused = p;
    }
    Ok(())
}
