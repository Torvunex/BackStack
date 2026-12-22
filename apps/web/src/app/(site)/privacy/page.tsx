import type { Metadata } from "next";
import { OG_BASE } from "@/lib/site";
import { LegalPage } from "@/components/legal/LegalPage";

export const metadata: Metadata = { title: "Privacy policy", description: "What BackStack stores about you, why, and how to delete it.", alternates: { canonical: "/privacy" }, openGraph: { ...OG_BASE, title: "Privacy policy", description: "What BackStack stores about you, why, and how to delete it.", url: "/privacy" } };

// DRAFT for the owner to review before launch. Replace [contact email] with a real address.
export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy" updated="22 December 2026">
      <p>
        BackStack is a free site for learning backend development, run by Rafi. This page says what it stores about you, why,
        where, and how to remove it.
      </p>

      <h2>What we store</h2>
      <ul>
        <li>
          <strong>Your account:</strong> email address, display name, time zone, and your theme and language choices. Your
          password is stored only as a one-way hash (Argon2id); nobody can read it back.
        </li>
        <li>
          <strong>Your learning:</strong> which lessons you finished or skipped, the days you studied (for your streak), the track
          you picked, and your answers to the short welcome interview.
        </li>
        <li>
          <strong>The Lab:</strong> the names of computers you link, when each was last used, the challenges you passed, and the
          latest run of each challenge: each check&apos;s name, whether it passed, and a short message (at most 300
          characters) that may quote your server&apos;s reply.
        </li>
        <li>
          <strong>Sign-in records:</strong> a hash of each sign-in token, so you stay signed in, and, if you ask to reset your
          password, a hash of the reset link. Both expire and are deleted.
        </li>
      </ul>
      <p>
        Your IP address is used for a few minutes to stop too many attempts at signing in, signing up or resetting a password.
        BackStack doesn&apos;t store it, but our hosting providers may keep it in their logs for a short time.
      </p>
      <p>We don&apos;t use analytics or advertising, and we don&apos;t sell or share your data with anyone else.</p>

      <h2>Cookies</h2>
      <ul>
        <li>
          <strong>bs_session</strong>: keeps you signed in for up to 30 days. It can&apos;t be read by the page&apos;s scripts.
        </li>
        <li>
          <strong>bs_theme</strong> and <strong>bs_sidebar</strong>: remember your light or dark theme and whether the sidebar
          is open, for up to a year.
        </li>
        <li>
          <strong>bs_code</strong>: remembers whether you read the Node track&apos;s code in TypeScript or JavaScript, for up to
          a year.
        </li>
      </ul>
      <p>All of them are needed for the site to work; none track you on other sites.</p>

      <h2>Where it is kept</h2>
      <ul>
        <li>
          <strong>Vercel</strong> serves the website.
        </li>
        <li>
          <strong>Render</strong> runs the server that handles your account, in Singapore.
        </li>
        <li>
          <strong>Neon</strong> hosts the database, in Singapore.
        </li>
        <li>
          <strong>Brevo</strong> sends password reset emails: it receives your email address and the reset link.
        </li>
      </ul>

      <h2>Your choices</h2>
      <ul>
        <li>
          See and change your details on your <a href="/profile">profile</a>.
        </li>
        <li>Remove a linked computer from the Lab page at any time; it stops working at once.</li>
        <li>
          <strong>Delete account</strong> on your profile removes your account and everything above for good. It can&apos;t be
          undone.
        </li>
      </ul>

      <h2>Contact</h2>
      <p>Questions about your data: [contact email].</p>
      <p>If this policy changes, the date at the top changes too.</p>
    </LegalPage>
  );
}
