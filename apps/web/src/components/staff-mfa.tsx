"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type State =
  | { kind: "loading" }
  | { kind: "enroll"; factorId: string; qrCode: string; secret: string }
  | { kind: "verify"; factorId: string }
  | { kind: "error"; message: string };

/**
 * Sets up (first time) or checks (every sign-in) an authenticator-app code
 * for staff. Passing it upgrades the session to aal2, which the server
 * requires for every staff page and action.
 */
export function StaffMfa() {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    // React may run this effect twice (Strict Mode in development, or a quick
    // remount). Only the latest run may update the screen.
    let cancelled = false;
    const show = (next: State) => {
      if (!cancelled) setState(next);
    };
    (async () => {
      const { data, error } = await supabase.auth.mfa.listFactors();
      if (error) return show({ kind: "error", message: error.message });

      const verified = data.totp.find((f) => f.status === "verified");
      if (verified) return show({ kind: "verify", factorId: verified.id });

      // Clear half-finished setups (e.g. the page was closed before a code
      // was entered) so enrolment can start fresh.
      for (const f of data.all) {
        if (f.factor_type === "totp" && f.status !== "verified") {
          await supabase.auth.mfa.unenroll({ factorId: f.id });
        }
      }
      if (cancelled) return;
      // Friendly names must be unique per user; a unique one means an
      // overlapping run (or a leftover setup) can never block enrolment.
      const enrolled = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: `eTAhelp staff ${new Date().toISOString()} ${Math.random().toString(36).slice(2, 8)}`,
      });
      if (enrolled.error) {
        return show({ kind: "error", message: enrolled.error.message });
      }
      show({
        kind: "enroll",
        factorId: enrolled.data.id,
        qrCode: enrolled.data.totp.qr_code,
        secret: enrolled.data.totp.secret,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (state.kind !== "enroll" && state.kind !== "verify") return;
    setBusy(true);
    setError("");
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase.auth.mfa.challengeAndVerify({
      factorId: state.factorId,
      code: code.trim(),
    });
    setBusy(false);
    if (error) {
      setError("That code didn't work. Check your app and try again.");
      setCode("");
      return;
    }
    router.replace("/admin");
    router.refresh();
  }

  if (state.kind === "loading") return <p className="mt-6 text-sm">Loading…</p>;
  if (state.kind === "error") {
    return (
      <p role="alert" className="mt-6 text-sm text-red-700">
        Couldn&apos;t start verification: {state.message}
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      {state.kind === "enroll" && (
        <div className="space-y-3 text-sm">
          <p>Scan this QR code with your authenticator app:</p>
          {/* Supabase returns the QR code as an SVG data URL. */}
          <img src={state.qrCode} alt="QR code for your authenticator app" className="h-48 w-48 bg-white" />
          <p>
            Or enter this key manually:{" "}
            <code data-testid="totp-secret" className="break-all font-mono">
              {state.secret}
            </code>
          </p>
        </div>
      )}
      <label className="block">
        <span className="text-sm font-medium">6-digit code</span>
        <input
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          required
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "mfa-error" : undefined}
          className="mt-1 w-full px-3 py-2 rounded-md border border-[var(--color-muted)] bg-white tracking-widest"
        />
      </label>
      {error && (
        <p id="mfa-error" role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy || code.length !== 6}
        className="w-full px-4 py-2 rounded-md bg-[var(--color-primary)] text-[var(--color-primary-fg)] font-medium disabled:opacity-60"
      >
        {state.kind === "enroll" ? "Turn on and continue" : "Verify"}
      </button>
    </form>
  );
}
