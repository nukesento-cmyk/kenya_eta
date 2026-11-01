import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = {
  title: "Cookie notice",
  description:
    "The cookies eTAhelp uses, why, and how to control them.",
  alternates: { canonical: "/cookies" },
};

// Part of the Privacy Notice (same version number). If you add analytics,
// chat widgets or anything else that stores data in the browser, list it
// here first: it may then need consent before it runs.
export default function CookiesPage() {
  return (
    <LegalPage title="Cookie notice">
      <p>
        Cookies are small files a website stores in your browser. We use only the cookies needed
        to keep you signed in. We don&apos;t use advertising, analytics or tracking cookies, so we
        don&apos;t ask you to accept any.
      </p>

      <h2>Cookies we set</h2>
      <table>
        <thead>
          <tr><th>Name</th><th>What it does</th><th>How long</th></tr>
        </thead>
        <tbody>
          <tr>
            <td><code>sb-…-auth-token</code> (may be split into parts ending .0, .1)</td>
            <td>Keeps you signed in and protects your account. Set only when you sign in.</td>
            <td>Until you sign out, or until your sign-in expires</td>
          </tr>
        </tbody>
      </table>
      <p>
        These are strictly necessary: without them you can&apos;t sign in or use your cases. We
        don&apos;t store anything else in your browser.
      </p>

      <h2>Other websites</h2>
      <p>
        When you pay, you go to Paystack&apos;s secure checkout, which sets its own cookies under
        Paystack&apos;s policy. The official eTA portal and the government sites we link to also
        have their own policies.
      </p>

      <h2>Controlling cookies</h2>
      <p>
        You can delete or block cookies in your browser settings. If you block ours, you won&apos;t
        be able to sign in. Signing out removes them.
      </p>

      <p>
        More about how we handle your data: <a href="/privacy">Privacy Notice</a>.
      </p>
    </LegalPage>
  );
}
