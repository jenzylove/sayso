use anchor_lang::prelude::*;
use anchor_lang::solana_program::program::invoke_signed;

use crate::{
    error::SaysoError,
    squads::{self, SpendingLimitUseAccounts, SQUADS_PROGRAM_ID},
    state::*,
};

#[derive(Accounts)]
#[instruction(args: PayArgs)]
pub struct Pay<'info> {
    /// The phone server. Pays fees and rent for the intent.
    #[account(mut)]
    pub server: Signer<'info>,
    #[account(
        mut,
        seeds = [GUARD_SEED, guard.multisig.as_ref()],
        bump = guard.bump,
        has_one = server @ SaysoError::NotGuardServer
    )]
    pub guard: Account<'info, Guard>,
    /// Created here. If this call already paid, it exists and the whole
    /// transaction fails.
    #[account(
        init,
        payer = server,
        space = 8 + Intent::INIT_SPACE,
        seeds = [INTENT_SEED, guard.multisig.as_ref(), args.call_id.as_ref()],
        bump
    )]
    pub intent: Account<'info, Intent>,
    /// CHECK: the program's spending limit member; signs the Squads CPI.
    #[account(seeds = [MEMBER_SEED, guard.multisig.as_ref()], bump = guard.member_bump)]
    pub member: UncheckedAccount<'info>,
    /// CHECK: must equal the guard's smart account; Squads checks the rest.
    #[account(address = guard.multisig)]
    pub multisig: UncheckedAccount<'info>,
    /// CHECK: Squads checks it belongs to the multisig and lists `member`.
    #[account(mut)]
    pub spending_limit: UncheckedAccount<'info>,
    /// CHECK: Squads derives and checks the vault.
    #[account(mut)]
    pub vault: UncheckedAccount<'info>,
    /// CHECK: Squads checks it is in the spending limit's destinations.
    #[account(mut)]
    pub destination: UncheckedAccount<'info>,
    /// CHECK: Squads checks it matches the spending limit mint.
    pub mint: UncheckedAccount<'info>,
    /// CHECK: Squads checks it is the vault's token account.
    #[account(mut)]
    pub vault_token_account: UncheckedAccount<'info>,
    /// CHECK: Squads checks it is the destination's token account.
    #[account(mut)]
    pub destination_token_account: UncheckedAccount<'info>,
    /// CHECK: Squads checks the token program.
    pub token_program: UncheckedAccount<'info>,
    /// CHECK: address pinned.
    #[account(address = SQUADS_PROGRAM_ID @ SaysoError::WrongSquadsProgram)]
    pub squads_program: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
    /// Sayso's own count of today's spend. Created on the first payment.
    #[account(
        init_if_needed,
        payer = server,
        space = 8 + Daily::INIT_SPACE,
        seeds = [DAILY_SEED, guard.multisig.as_ref()],
        bump
    )]
    pub daily: Account<'info, Daily>,
}

pub fn handle(ctx: Context<Pay>, args: PayArgs) -> Result<()> {
    let guard = &ctx.accounts.guard;
    require!(!guard.paused, SaysoError::Paused);
    require!(args.amount > 0, SaysoError::ZeroAmount);
    require!(args.amount <= guard.max_per_call, SaysoError::AboveMaxPerCall);

    let multisig = guard.multisig;
    let member_bump = guard.member_bump;
    let guard_key = guard.key();

    let clock = Clock::get()?;

    let a = &ctx.accounts;
    let memo = format!("sayso:{}:NGN{}+{}", a.intent.key(), args.naira_cash, args.naira_fee);
    let ix = squads::spending_limit_use_ix(
        &SpendingLimitUseAccounts {
            multisig,
            member: a.member.key(),
            spending_limit: a.spending_limit.key(),
            vault: a.vault.key(),
            destination: a.destination.key(),
            system_program: a.system_program.key(),
            mint: a.mint.key(),
            vault_token_account: a.vault_token_account.key(),
            destination_token_account: a.destination_token_account.key(),
            token_program: a.token_program.key(),
        },
        args.amount,
        args.decimals,
        &memo,
    );
    invoke_signed(
        &ix,
        &[
            a.multisig.to_account_info(),
            a.member.to_account_info(),
            a.spending_limit.to_account_info(),
            a.vault.to_account_info(),
            a.destination.to_account_info(),
            a.system_program.to_account_info(),
            a.mint.to_account_info(),
            a.vault_token_account.to_account_info(),
            a.destination_token_account.to_account_info(),
            a.token_program.to_account_info(),
            a.squads_program.to_account_info(),
        ],
        &[&[MEMBER_SEED, multisig.as_ref(), &[member_bump]]],
    )?;

    // Today's total, counted by Sayso against the son's cap. Approving a new
    // agent replaces the Squads limit (and its counter) but not this one.
    // Checked after the Squads call so Squads' own reasons (wrong agent, over
    // its limit) come first; any failure here still undoes the whole payment.
    let cap = squads::spending_limit_cap(&ctx.accounts.spending_limit, &multisig)?;
    let today = clock.unix_timestamp.div_euclid(86_400);
    let daily_bump = ctx.bumps.daily;
    let d = &mut ctx.accounts.daily;
    if d.guard == Pubkey::default() {
        d.guard = guard_key;
        d.bump = daily_bump;
    }
    require_keys_eq!(d.guard, guard_key, SaysoError::WrongGuard);
    if d.day != today {
        d.day = today;
        d.spent = 0;
    }
    let spent = d.spent.checked_add(args.amount).ok_or(SaysoError::AboveDailyTotal)?;
    require!(spent <= cap, SaysoError::AboveDailyTotal);
    d.spent = spent;

    let intent_key = ctx.accounts.intent.key();
    let destination = ctx.accounts.destination.key();
    let mint = ctx.accounts.mint.key();
    let i = &mut ctx.accounts.intent;
    i.guard = guard_key;
    i.call_id = args.call_id;
    i.destination = destination;
    i.mint = mint;
    i.amount = args.amount;
    i.naira_cash = args.naira_cash;
    i.naira_fee = args.naira_fee;
    i.slot = clock.slot;
    i.unix_time = clock.unix_timestamp;
    i.bump = ctx.bumps.intent;
    ctx.accounts.guard.payouts = ctx.accounts.guard.payouts.saturating_add(1);

    emit!(Paid {
        multisig,
        intent: intent_key,
        call_id: args.call_id,
        destination,
        amount: args.amount,
        naira_cash: args.naira_cash,
        naira_fee: args.naira_fee,
    });
    Ok(())
}
