export interface ResetEmail {
  subject: string;
  text: string;
  html: string;
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

export function resetEmail(link: string): ResetEmail {
  const safe = escapeHtml(link);
  return {
    subject: "Reset your BackStack password",
    text: [
      "Someone asked to reset the password for your BackStack account.",
      "",
      `Choose a new password here: ${link}`,
      "",
      "This link expires in 30 minutes.",
      "If you didn't ask for this, ignore this email; your password stays the same.",
    ].join("\n"),
    html: [
      "<p>Someone asked to reset the password for your BackStack account.</p>",
      `<p><a href="${safe}">Choose a new password</a></p>`,
      `<p>Or paste this link into your browser: ${safe}</p>`,
      "<p>This link expires in 30 minutes.</p>",
      "<p>If you didn't ask for this, ignore this email; your password stays the same.</p>",
    ].join("\n"),
  };
}

/** Sends account emails. Implementations build the message with resetEmail. */
export interface Mailer {
  sendPasswordReset(to: string, link: string): Promise<void>;
}

/** Development only: prints the reset link instead of sending an email. */
export class ConsoleMailer implements Mailer {
  async sendPasswordReset(to: string, link: string) {
    console.log(`[mail] password reset for ${to}: ${link}`);
  }
}

/**
 * The mailer for this environment, or null when password reset email is unavailable.
 * Production has no provider yet (EMAIL_API_KEY + EMAIL_FROM are reserved for it),
 * so it returns null there rather than print reset links to the logs.
 * Fails safe: the console mailer is used only for NODE_ENV "development" or "test", or when
 * NODE_ENV is unset on a local run. Anything on Render (RENDER is set) or any other NODE_ENV gets null.
 */
export function pickMailer(env: {
  NODE_ENV?: string;
  RENDER?: string;
  EMAIL_API_KEY?: string;
  EMAIL_FROM?: string;
}): Mailer | null {
  if (env.RENDER) return null;
  const local = env.NODE_ENV === undefined || env.NODE_ENV === "development" || env.NODE_ENV === "test";
  return local ? new ConsoleMailer() : null;
}
