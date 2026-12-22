import type { Metadata } from "next";
import { OG_BASE } from "@/lib/site";
import { LegalPage } from "@/components/legal/LegalPage";

export const metadata: Metadata = { title: "Terms of use", description: "The rules for using BackStack.", alternates: { canonical: "/terms" }, openGraph: { ...OG_BASE, title: "Terms of use", description: "The rules for using BackStack.", url: "/terms" } };

// DRAFT for the owner to review before launch. Replace [contact email] with a real address.
export default function TermsPage() {
  return (
    <LegalPage title="Terms of use" updated="22 December 2026">
      <p>
        BackStack is a free site for learning backend development, run by Rafi. By creating an account you agree to these terms.
        Please also read the <a href="/privacy">privacy policy</a>.
      </p>

      <h2>Your account</h2>
      <ul>
        <li>Use your own email address and keep your password to yourself. You are responsible for what is done with your account.</li>
        <li>One person per account. Don&apos;t create accounts automatically or in bulk.</li>
        <li>You can delete your account at any time from your profile.</li>
      </ul>

      <h2>Using the site</h2>
      <ul>
        <li>Don&apos;t try to break, overload or get around the site&apos;s limits, or access other people&apos;s accounts or data.</li>
        <li>
          Only link computers you control to the Lab, and only run the Lab command against servers you are allowed to test. It
          sends requests to a server on your own computer.
        </li>
        <li>We may suspend or delete accounts that break these rules.</li>
      </ul>

      <h2>Lessons and the Lab</h2>
      <ul>
        <li>The lessons and code examples are for learning. You may use the example code in your own projects.</li>
        <li>
          Lab passes are self-reported: the checks run on your own computer, which reports the result. A pass shows what you told
          BackStack, not a certificate.
        </li>
      </ul>

      <h2>No guarantees</h2>
      <p>
        BackStack is provided as it is, free of charge. We try to keep it accurate and running, but we can&apos;t promise it is
        free of mistakes or always available, and we aren&apos;t liable for any loss that comes from using it. Features may change
        or be removed.
      </p>

      <h2>Changes and contact</h2>
      <p>
        If these terms change, the date at the top changes too; continuing to use the site means you accept the new terms.
        Questions: [contact email].
      </p>
    </LegalPage>
  );
}
