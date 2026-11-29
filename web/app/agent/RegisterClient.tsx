"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Keypair } from "@solana/web3.js";
import bs58 from "bs58";
import { QRCodeSVG } from "qrcode.react";
import { getBanks, registerAgent, resolveAccount, verifyAgentBank, type ApiError, type Bank } from "@/lib/api-client";
import { AGENT_CODE_KEY, AGENT_KEY, readLocal, shortAddr, writeLocal } from "@/lib/site";
import { ErrorLine, Spinner } from "@/components/Notice";

function loadOrCreateKey(): Keypair {
  const raw = readLocal(AGENT_KEY);
  if (raw) {
    try {
      return Keypair.fromSecretKey(bs58.decode(raw));
    } catch {}
  }
  const kp = Keypair.generate();
  writeLocal(AGENT_KEY, bs58.encode(kp.secretKey));
  return kp;
}

export function RegisterClient() {
  const [banks, setBanks] = useState<Bank[] | null>(null);
  const [banksError, setBanksError] = useState<ApiError | null>(null);
  const [bankId, setBankId] = useState("");
  const [account, setAccount] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [resolved, setResolved] = useState<string | null>(null);
  const [resolveError, setResolveError] = useState<ApiError | null>(null);
  const [resolveLive, setResolveLive] = useState(true);
  const [checking, setChecking] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [regError, setRegError] = useState<ApiError | null>(null);
  const [done, setDone] = useState<{ code: string; accountName: string; bankCheck?: string } | null>(null);
  const [checked, setChecked] = useState(false);
  const [existing, setExisting] = useState<string | null>(null);
  const [pubkey, setPubkey] = useState<string | null>(null);

  useEffect(() => {
    setExisting(readLocal(AGENT_CODE_KEY));
    const raw = readLocal(AGENT_KEY);
    if (raw) {
      try {
        setPubkey(Keypair.fromSecretKey(bs58.decode(raw)).publicKey.toBase58());
      } catch {}
    }
    getBanks().then((r) => (r.ok ? setBanks(r.data) : setBanksError(r.error)));
  }, []);

  const accountOk = /^\d{10}$/.test(account);
  const bankName = banks?.find((b) => b.id === bankId)?.name;

  async function check() {
    setChecking(true);
    setResolveError(null);
    setResolved(null);
    const r = await resolveAccount(bankId, account);
    setChecking(false);
    if (r.ok) setResolved(r.data.accountName);
    else if (r.error.code === "not_live") setResolveLive(false);
    else setResolveError(r.error);
  }

  async function register() {
    setRegistering(true);
    setRegError(null);
    const kp = loadOrCreateKey();
    setPubkey(kp.publicKey.toBase58());
    const r = await registerAgent({ bankId, accountNumber: account, payoutAddress: kp.publicKey.toBase58(), displayName: displayName.trim() });
    setRegistering(false);
    if (!r.ok) {
      setRegError(r.error);
      return;
    }
    writeLocal(AGENT_CODE_KEY, r.data.code);
    setExisting(r.data.code);
    setDone(r.data);
  }

  if (done && done.bankCheck === "sent" && !checked) return <BankCheck code={done.code} bankName={bankName} onVerified={() => setChecked(true)} />;
  if (done) return <Registered code={done.code} accountName={done.accountName} bankName={bankName} pubkey={pubkey} />;

  return (
    <div className="grid gap-14 md:grid-cols-[1fr_20rem]">
      <form
        className="space-y-8"
        onSubmit={(e) => {
          e.preventDefault();
          if (resolved || !resolveLive) register();
          else check();
        }}
      >
        <label className="block">
          <span className="eyebrow">Your bank</span>
          {banks ? (
            <select className="field mt-1" value={bankId} onChange={(e) => { setBankId(e.target.value); setResolved(null); }} required>
              <option value="">Choose your bank</option>
              {banks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          ) : banksError ? (
            <div className="mt-2">
              <ErrorLine error={banksError} what="The bank list could not load" />
            </div>
          ) : (
            <p className="mt-2 text-ink-soft">
              <Spinner className="mr-2" /> Loading banks
            </p>
          )}
        </label>

        <label className="block">
          <span className="eyebrow">Account number</span>
          <input
            className="field mono-num mt-1 tracking-widest"
            inputMode="numeric"
            autoComplete="off"
            maxLength={10}
            placeholder="10 digits"
            value={account}
            onChange={(e) => {
              setAccount(e.target.value.replace(/\D/g, "").slice(0, 10));
              setResolved(null);
            }}
            required
          />
        </label>

        <label className="block">
          <span className="eyebrow">Name customers know you by</span>
          <input className="field mt-1" placeholder="For example, Musa at Ojota market" maxLength={60} value={displayName} onChange={(e) => setDisplayName(e.target.value)} required />
        </label>

        {resolved && (
          <div className="rise border-l-4 border-leaf pl-4">
            <p className="eyebrow">Your bank has this name on the account</p>
            <p className="mt-1 font-display text-3xl">{resolved}</p>
            <p className="mt-1 text-ink-soft">Sayso reads this name out to mum on every call. If it is not you, stop here.</p>
          </div>
        )}
        {!resolveLive && (
          <p className="border-l-4 border-rule-strong pl-4 text-ink-soft">
            The name check is not live yet. When you register, Sayso asks your bank for the name on the account and shows it to you.
          </p>
        )}
        {resolveError && <ErrorLine error={resolveError} what="We could not check that account" />}
        {regError && <ErrorLine error={regError} what="Registration did not go through" />}

        <div className="flex flex-wrap items-center gap-4">
          {resolved || !resolveLive ? (
            <button type="submit" className="btn btn-palm" disabled={registering || !accountOk || !bankId || !displayName.trim()}>
              {registering ? (
                <>
                  <Spinner /> Registering
                </>
              ) : resolved ? (
                "Yes, that is me. Register"
              ) : (
                "Register"
              )}
            </button>
          ) : (
            <button type="submit" className="btn btn-ink" disabled={checking || !accountOk || !bankId || !displayName.trim()}>
              {checking ? (
                <>
                  <Spinner /> Asking your bank
                </>
              ) : (
                "Check my account name"
              )}
            </button>
          )}
        </div>
      </form>

      <aside className="space-y-6 text-ink-soft">
        <div>
          <p className="eyebrow">Your Sayso wallet</p>
          <p className="mt-2">
            When you register, this phone makes a Solana wallet for you. Mum&apos;s payments land in it, and only this phone holds its key. Sayso never sees it.
          </p>
          {pubkey && <p className="mono-num mt-2 break-all text-sm text-ink">{pubkey}</p>}
        </div>
        {existing && (
          <div className="border-t border-rule pt-5">
            <p className="eyebrow">Already registered on this phone</p>
            <Link href={`/agent/${existing}`} className="mt-2 inline-block font-display text-3xl text-indigo underline decoration-2 underline-offset-4">
              {existing}
            </Link>
          </div>
        )}
      </aside>
    </div>
  );
}

function Registered({ code, accountName, bankName, pubkey }: { code: string; accountName: string; bankName?: string; pubkey: string | null }) {
  return (
    <div className="rise grid items-start gap-12 md:grid-cols-[1fr_auto]">
      <div>
        <p className="eyebrow">Your Sayso code</p>
        <p className="mono-num mt-2 text-6xl font-bold tracking-wider text-palm sm:text-7xl">{code}</p>
        <p className="mt-4 max-w-md text-lg text-ink-soft">
          Customers say this code on their call. Sayso tells them your bank name, <strong className="text-ink">{accountName}</strong>
          {bankName ? <> at {bankName}</> : null}, before they press their PIN.
        </p>
        <p className="mt-4 max-w-md text-ink-soft">
          A son has to approve your code once before his mum can pay you. Until then, her call tells her you are waiting for his yes.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href={`/agent/${code}`} className="btn btn-palm">
            Open my paid screen
          </Link>
          <ExportKey />
        </div>
        {pubkey && <p className="mono-num mt-6 text-sm text-ink-faint">Wallet {shortAddr(pubkey, 6)}</p>}
      </div>
      <figure className="receipt mx-auto w-[15rem] px-5 pt-5 text-center shadow-[var(--shadow)]">
        <p className="font-mono text-[0.65rem] uppercase tracking-[0.2em]">Pay me with Sayso</p>
        <QRCodeSVG value={code} size={176} level="M" bgColor="#fbf7ee" fgColor="#15173a" className="mx-auto mt-3" />
        <p className="mono-num mt-3 text-2xl font-bold tracking-widest">{code}</p>
        <figcaption className="mt-1 text-xs">Print it and stick it on your stand</figcaption>
      </figure>
    </div>
  );
}

export function ExportKey() {
  const [shown, setShown] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  if (shown)
    return (
      <div className="w-full max-w-lg border-l-4 border-palm pl-4">
        <p className="font-semibold">Your wallet key. Anyone who has it can spend your money. Keep it somewhere safe and never send it to anyone.</p>
        <p className="mono-num mt-2 break-all rounded bg-paper-2 p-3 text-xs">{shown}</p>
        <div className="mt-2 flex gap-4 text-sm">
          <button
            type="button"
            className="underline"
            onClick={() => navigator.clipboard?.writeText(shown).then(() => setCopied(true), () => setCopied(false))}
          >
            {copied ? "Copied" : "Copy"}
          </button>
          <button type="button" className="underline" onClick={() => setShown(null)}>
            Hide
          </button>
        </div>
      </div>
    );
  return (
    <button
      type="button"
      className="btn btn-ghost"
      onClick={() => {
        const k = readLocal(AGENT_KEY);
        setShown(k ?? "No wallet key on this phone.");
      }}
    >
      Export my wallet key
    </button>
  );
}

/** Penny check: Sayso sent a small random amount to his account; he types it back to prove the account is his. */
function BankCheck({ code, bankName, onVerified }: { code: string; bankName?: string; onVerified: () => void }) {
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  async function submit() {
    setBusy(true);
    setError(null);
    const r = await verifyAgentBank(code, Number(amount));
    setBusy(false);
    if (r.ok && r.data.verified) onVerified();
    else if (!r.ok) setError(r.error);
  }
  return (
    <div className="max-w-xl">
      <h2 className="font-display text-3xl">One last step: check your bank</h2>
      <p className="mt-3 text-lg text-ink-soft">
        Sayso just sent a small amount, between ₦101 and ₦199, to your {bankName ?? "bank"} account. It usually lands within a few minutes.
        Type the exact amount you received. This proves the account is yours, so nobody can pose as you.
      </p>
      <form className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-end" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <label className="block flex-1">
          <span className="eyebrow">Amount received, in naira</span>
          <input className="field mono-num mt-1" inputMode="numeric" placeholder="For example 147" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, "").slice(0, 3))} />
        </label>
        <button type="submit" className="btn btn-palm" disabled={busy || amount.length < 3}>{busy ? "Checking…" : "Confirm"}</button>
      </form>
      {error && <p className="mt-4 text-palm">{error.message}</p>}
      <p className="mt-6 text-sm text-ink-faint">Your code {code} becomes active as soon as this matches. You have three tries.</p>
    </div>
  );
}
