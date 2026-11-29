//! The two pieces of Squads v4 this program touches: reading a smart account's
//! member list, and building a `spending_limit_use` instruction for CPI.
//! Layouts checked against the live devnet program (see docs/spikes).

use anchor_lang::prelude::*;
use anchor_lang::solana_program::instruction::{AccountMeta, Instruction};

use crate::error::SaysoError;

pub const SQUADS_PROGRAM_ID: Pubkey = pubkey!("SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf");
const PERMISSION_VOTE: u8 = 1 << 1;
/// sha256("account:Multisig")[..8]
const MULTISIG_DISC: [u8; 8] = [224, 116, 121, 186, 68, 161, 79, 236];
/// sha256("account:SpendingLimit")[..8]
const SPENDING_LIMIT_DISC: [u8; 8] = [10, 201, 27, 160, 218, 195, 222, 152];
const SPENDING_LIMIT_USE_DISC: [u8; 8] = [16, 57, 130, 127, 193, 20, 155, 134];

/// Returns true when `who` is a member of the Squads multisig with Vote rights.
/// Layout: disc(8) create_key(32) config_authority(32) threshold(u16)
/// time_lock(u32) transaction_index(u64) stale_transaction_index(u64)
/// rent_collector(Option<Pubkey>) bump(u8) members(Vec<{key, mask u8}>).
pub fn is_voting_member(multisig: &AccountInfo, who: &Pubkey) -> Result<bool> {
    require_keys_eq!(*multisig.owner, SQUADS_PROGRAM_ID, SaysoError::NotSquadsMultisig);
    let data = multisig.try_borrow_data()?;
    require!(data.len() >= 8 && data[..8] == MULTISIG_DISC, SaysoError::NotSquadsMultisig);

    let mut i = 8 + 32 + 32 + 2 + 4 + 8 + 8;
    let tag = *data.get(i).ok_or(SaysoError::NotSquadsMultisig)?;
    i += 1 + if tag == 1 { 32 } else { 0 };
    i += 1; // bump
    let len_bytes: [u8; 4] = data
        .get(i..i + 4)
        .ok_or(SaysoError::NotSquadsMultisig)?
        .try_into()
        .unwrap();
    let n = u32::from_le_bytes(len_bytes) as usize;
    i += 4;
    for k in 0..n {
        let at = i + k * 33;
        let rec = data.get(at..at + 33).ok_or(SaysoError::NotSquadsMultisig)?;
        if &rec[..32] == who.as_ref() {
            return Ok(rec[32] & PERMISSION_VOTE != 0);
        }
    }
    Ok(false)
}

pub struct SpendingLimitUseAccounts {
    pub multisig: Pubkey,
    pub member: Pubkey,
    pub spending_limit: Pubkey,
    pub vault: Pubkey,
    pub destination: Pubkey,
    pub system_program: Pubkey,
    pub mint: Pubkey,
    pub vault_token_account: Pubkey,
    pub destination_token_account: Pubkey,
    pub token_program: Pubkey,
}

pub fn spending_limit_use_ix(a: &SpendingLimitUseAccounts, amount: u64, decimals: u8, memo: &str) -> Instruction {
    let mut data = Vec::with_capacity(8 + 8 + 1 + 1 + 4 + memo.len());
    data.extend_from_slice(&SPENDING_LIMIT_USE_DISC);
    data.extend_from_slice(&amount.to_le_bytes());
    data.push(decimals);
    data.push(1); // Some(memo)
    data.extend_from_slice(&(memo.len() as u32).to_le_bytes());
    data.extend_from_slice(memo.as_bytes());
    Instruction {
        program_id: SQUADS_PROGRAM_ID,
        accounts: vec![
            AccountMeta::new_readonly(a.multisig, false),
            AccountMeta::new_readonly(a.member, true),
            AccountMeta::new(a.spending_limit, false),
            AccountMeta::new(a.vault, false),
            AccountMeta::new(a.destination, false),
            AccountMeta::new_readonly(a.system_program, false),
            AccountMeta::new_readonly(a.mint, false),
            AccountMeta::new(a.vault_token_account, false),
            AccountMeta::new(a.destination_token_account, false),
            AccountMeta::new_readonly(a.token_program, false),
        ],
        data,
    }
}

/// The daily cap (token base units) of a Squads spending limit that belongs to
/// `multisig`. Layout: disc(8) multisig(32) create_key(32) vault_index(u8)
/// mint(32) amount(u64) ...
pub fn spending_limit_cap(limit: &AccountInfo, multisig: &Pubkey) -> Result<u64> {
    require_keys_eq!(*limit.owner, SQUADS_PROGRAM_ID, SaysoError::NotSpendingLimit);
    let data = limit.try_borrow_data()?;
    require!(data.len() >= 113 && data[..8] == SPENDING_LIMIT_DISC, SaysoError::NotSpendingLimit);
    require!(&data[8..40] == multisig.as_ref(), SaysoError::NotSpendingLimit);
    Ok(u64::from_le_bytes(data[105..113].try_into().unwrap()))
}
