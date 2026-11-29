use anchor_lang::prelude::*;

#[error_code]
pub enum SaysoError {
    #[msg("Account is not a Squads v4 smart account")]
    NotSquadsMultisig,
    #[msg("Signer is not a voting member of this smart account")]
    NotSmartAccountOwner,
    #[msg("Only the guard owner can change the guard")]
    NotGuardOwner,
    #[msg("Only the server key named in the guard can pay")]
    NotGuardServer,
    #[msg("Payments are paused by the owner")]
    Paused,
    #[msg("Amount must be above zero")]
    ZeroAmount,
    #[msg("Amount is above the per call maximum")]
    AboveMaxPerCall,
    #[msg("Wrong Squads program")]
    WrongSquadsProgram,
    #[msg("Account is not this smart account's Squads spending limit")]
    NotSpendingLimit,
    #[msg("Today's total would go above the son's daily cap")]
    AboveDailyTotal,
    #[msg("This receipt belongs to another guard")]
    WrongGuard,
    #[msg("This receipt is still inside its retention period")]
    TooEarlyToClose,
}
