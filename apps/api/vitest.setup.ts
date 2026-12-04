// Tests TRUNCATE tables. Refuse to run against anything but a local database.
const url = process.env.DATABASE_URL;
if (url) {
  const host = new URL(url).hostname;
  if (!["localhost", "127.0.0.1", "::1", "[::1]"].includes(host)) {
    throw new Error(`Refusing to run tests: DATABASE_URL host "${host}" is not local.`);
  }
}
