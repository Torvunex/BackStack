/** The community invite, or null when unset or not a plain https URL. */
export function parseCommunityUrl(raw: string | undefined): string | null {
  const value = raw?.trim();
  if (!value) return null;
  try {
    return new URL(value).protocol === "https:" ? value : null;
  } catch {
    return null;
  }
}

/** Read on the server and passed down as a prop; components never read env themselves. */
export function communityUrl(): string | null {
  return parseCommunityUrl(process.env.NEXT_PUBLIC_DISCORD_URL);
}
