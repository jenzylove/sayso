use anchor_lang::prelude::*;

use crate::{error::SaysoError, squads, state::*};

#[derive(Accounts)]
pub struct InitGuard<'info> {
    /// The son. Must be a voting member of the smart account, so nobody can
    /// attach their own server key to someone else's account first.
    #[account(mut)]
    pub owner: Signer<'info>,
    /// CHECK: owner and layout checked in `squads::is_voting_member`.
    pub multisig: UncheckedAccount<'info>,
    #[account(
        init,
        payer = owner,
        space = 8 + Guard::INIT_SPACE,
        seeds = [GUARD_SEED, multisig.key().as_ref()],
        bump
    )]
    pub guard: Account<'info, Guard>,
    pub system_program: Program<'info, System>,
}

pub fn handle(ctx: Context<InitGuard>, server: Pubkey, max_per_call: u64) -> Result<()> {
    require!(
        squads::is_voting_member(&ctx.accounts.multisig.to_account_info(), &ctx.accounts.owner.key())?,
        SaysoError::NotSmartAccountOwner
    );
    require!(max_per_call > 0, SaysoError::ZeroAmount);
    let multisig = ctx.accounts.multisig.key();
    let (_, member_bump) =
        Pubkey::find_program_address(&[MEMBER_SEED, multisig.as_ref()], ctx.program_id);
    let g = &mut ctx.accounts.guard;
    g.multisig = multisig;
    g.owner = ctx.accounts.owner.key();
    g.server = server;
    g.max_per_call = max_per_call;
    g.paused = false;
    g.payouts = 0;
    g.bump = ctx.bumps.guard;
    g.member_bump = member_bump;
    Ok(())
}
