"use client";

import * as Sentry from "@sentry/nextjs";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";
import { useBrand } from "./brand-provider";
import { StatusScreen } from "./status-screen";

/**
 * Body of every error.tsx: reports the error, says what happened in plain
 * words, and offers a retry plus a safe place to go.
 */
export function ErrorScreen({
  error,
  reset,
  home = { href: "/", label: "Go to the home page" },
  showBrand = false,
}: {
  error: Error & { digest?: string };
  reset: () => void;
  home?: { href: string; label: string };
  showBrand?: boolean;
}) {
  const router = useRouter();
  const [retrying, startTransition] = useTransition();
  const brand = useBrand();

  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <StatusScreen
      eyebrow="Something went wrong"
      title="This page didn't load"
      brand={showBrand ? { name: brand.displayName, logoUrl: brand.logoUrl } : undefined}
      actions={
        <>
          <button
            type="button"
            className="btn-primary"
            disabled={retrying}
            // Re-fetch the server parts too, not just re-render what we have.
            onClick={() => startTransition(() => { router.refresh(); reset(); })}
          >
            {retrying ? "Trying again…" : "Try again"}
          </button>
          <Link href={home.href} className="btn-secondary">
            {home.label}
          </Link>
        </>
      }
    >
      <p>
        We&apos;ve been told about the problem. Anything you had already saved is safe. Please try again in a moment.
      </p>
      <p>
        If it keeps happening, <Link href="/contact" className="text-[var(--color-primary)] underline">contact us</Link>
        {error.digest ? (
          <>
            {" "}and quote reference <span className="font-mono text-[var(--color-fg)]">{error.digest}</span>.
          </>
        ) : (
          "."
        )}
      </p>
    </StatusScreen>
  );
}
