// Where the client gets its API key and base URL: the options, then the environment, then defaults.

/** The hosted Mailxoft. Self-hosters pass `baseUrl` or set MAILXOFT_API_URL. */
export const DEFAULT_BASE_URL = "https://mail.playxoft.com";

export const API_KEY_ENV = "MAILXOFT_API_KEY";
export const API_URL_ENV = "MAILXOFT_API_URL";

const KEY_PREFIXES = ["mx_live_", "mx_test_"];

/** The parts of a runtime's globals that can hold environment variables. */
export type EnvRuntime = {
  process?: { env?: Record<string, string | undefined> };
  Deno?: { env?: { get(name: string): string | undefined } };
};

/**
 * An environment variable, or undefined when it is empty or the runtime has no
 * environment to read (browsers, Workers without `nodejs_compat`).
 */
export function readEnv(name: string, runtime: EnvRuntime = globalThis as EnvRuntime): string | undefined {
  try {
    const value = runtime.process?.env?.[name] ?? runtime.Deno?.env?.get(name);
    return value?.trim() || undefined;
  } catch {
    // Deno without --allow-env throws instead of answering.
    return undefined;
  }
}

/** Why `key` cannot be a Mailxoft API key, or null when it looks fine. */
function keyProblem(key: string): string | null {
  if (KEY_PREFIXES.some((prefix) => key.startsWith(prefix))) return null;
  const hint = /^bearer\s/i.test(key)
    ? ' Leave out "Bearer ": pass only the key.'
    : key.startsWith("whsec_")
      ? " This looks like a webhook signing secret, not an API key."
      : /^["']/.test(key)
        ? " Remove the quotes around it."
        : "";
  return `Mailxoft: the API key does not look right. Keys start with mx_live_ or mx_test_.${hint}`;
}

const MISSING_KEY =
  `Mailxoft: no API key. Set the ${API_KEY_ENV} environment variable, or pass it: ` +
  `new Mailxoft({ apiKey: "mx_live_..." }). On Cloudflare Workers, pass apiKey: env.${API_KEY_ENV}. ` +
  "Create a key in the Mailxoft dashboard, under API keys.";

/** The given key, else MAILXOFT_API_KEY. Throws a clear error when it is missing or looks wrong. */
export function resolveApiKey(given: string | undefined, runtime?: EnvRuntime): string {
  const key = given?.trim() || readEnv(API_KEY_ENV, runtime);
  if (!key) throw new Error(MISSING_KEY);
  const problem = keyProblem(key);
  if (problem) throw new Error(problem);
  return key;
}

/** Hosts that may use http://, for an instance on this machine (`wrangler dev`). */
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

// The messages never repeat the value: with swapped environment variables it could be the API key.
const NOT_A_URL =
  `Mailxoft: the base URL (the baseUrl option or ${API_URL_ENV}) is not a full URL. ` +
  "Use one like https://mail.example.com.";
const NOT_HTTPS =
  `Mailxoft: the base URL (the baseUrl option or ${API_URL_ENV}) must start with https://. ` +
  "Over http:// the API key would travel unencrypted, so the API refuses it. " +
  "Only http://localhost, http://127.0.0.1 and http://[::1] may use http.";

/**
 * The given base URL, else MAILXOFT_API_URL, else the hosted Mailxoft. Accepts
 * "https://host", "https://host/" and "https://host/v1"; returns "https://host".
 * http:// only for localhost, 127.0.0.1 and [::1].
 */
export function resolveBaseUrl(given: string | undefined, runtime?: EnvRuntime): string {
  const value = given?.trim() || readEnv(API_URL_ENV, runtime) || DEFAULT_BASE_URL;
  let url: URL | null = null;
  try {
    url = new URL(value);
  } catch {
    // Handled below.
  }
  if (!url || (url.protocol !== "https:" && url.protocol !== "http:")) throw new Error(NOT_A_URL);
  if (url.protocol === "http:" && !LOCAL_HOSTS.has(url.hostname)) throw new Error(NOT_HTTPS);
  return value.replace(/\/+$/, "").replace(/\/v1$/, "");
}
