import { afterEach, describe, expect, it, vi } from "vitest";
import { readEnv, resolveApiKey, resolveBaseUrl } from "../src/config.js";
import { DEFAULT_BASE_URL, Mailxoft } from "../src/index.js";
import { fakeFetch, json } from "./helpers.js";

const LIVE_KEY = "mx_live_0123456789abcdefghijABCDEFGHIJ";
const TEST_KEY = "mx_test_0123456789abcdefghijABCDEFGHIJ";

/** The URL and Authorization header of one send with this client. */
async function firstCall(make: (fetch: ReturnType<typeof fakeFetch>) => Mailxoft) {
  const fetch = fakeFetch(json(200, { id: "em_1", status: "queued" }));
  await make(fetch).emails.send({ from: "hello@example.com", to: "you@example.com", subject: "Hi", text: "Hi" });
  const call = fetch.calls[0]!;
  return { url: call.url, authorization: call.headers.Authorization };
}

/** A clean environment: neither variable set, whatever the shell running the tests has. */
function clearEnv() {
  vi.stubEnv("MAILXOFT_API_KEY", undefined);
  vi.stubEnv("MAILXOFT_API_URL", undefined);
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("new Mailxoft()", () => {
  it("reads the key from MAILXOFT_API_KEY and uses the hosted Mailxoft", async () => {
    clearEnv();
    vi.stubEnv("MAILXOFT_API_KEY", TEST_KEY);
    const call = await firstCall((fetch) => new Mailxoft({ fetch }));
    expect(call).toEqual({ url: `${DEFAULT_BASE_URL}/v1/emails`, authorization: `Bearer ${TEST_KEY}` });
  });

  it("works with no arguments at all", () => {
    clearEnv();
    vi.stubEnv("MAILXOFT_API_KEY", TEST_KEY);
    expect(() => new Mailxoft()).not.toThrow();
  });

  it("reads a self-hosted URL from MAILXOFT_API_URL", async () => {
    clearEnv();
    vi.stubEnv("MAILXOFT_API_KEY", TEST_KEY);
    vi.stubEnv("MAILXOFT_API_URL", "https://mail.example.com/v1/");
    const call = await firstCall((fetch) => new Mailxoft({ fetch }));
    expect(call.url).toBe("https://mail.example.com/v1/emails");
  });

  it("prefers the options over the environment", async () => {
    clearEnv();
    vi.stubEnv("MAILXOFT_API_KEY", TEST_KEY);
    vi.stubEnv("MAILXOFT_API_URL", "https://env.example.com");
    const call = await firstCall((fetch) => new Mailxoft({ apiKey: LIVE_KEY, baseUrl: "https://mail.example.com", fetch }));
    expect(call).toEqual({ url: "https://mail.example.com/v1/emails", authorization: `Bearer ${LIVE_KEY}` });
  });

  it("treats empty options and variables as not set", async () => {
    clearEnv();
    vi.stubEnv("MAILXOFT_API_KEY", `  ${TEST_KEY}\n`);
    vi.stubEnv("MAILXOFT_API_URL", "");
    // `apiKey: process.env.SOMETHING_UNSET` is undefined; an empty .env line is "".
    const call = await firstCall((fetch) => new Mailxoft({ apiKey: "", baseUrl: undefined, fetch }));
    expect(call).toEqual({ url: `${DEFAULT_BASE_URL}/v1/emails`, authorization: `Bearer ${TEST_KEY}` });
  });

  it("does not need `process` (browsers, Workers without nodejs_compat)", async () => {
    vi.stubGlobal("process", undefined);
    // Only Mailxoft code runs while `process` is gone: no await before it is put back.
    const make = () => new Mailxoft({ apiKey: LIVE_KEY, fetch: fakeFetch() });
    const missing = () => new Mailxoft({ fetch: fakeFetch() });
    let made: Mailxoft | undefined;
    let error: unknown;
    try {
      made = make();
      missing();
    } catch (err) {
      error = err;
    } finally {
      vi.unstubAllGlobals();
    }
    expect(made).toBeInstanceOf(Mailxoft);
    expect(String(error)).toMatch(/no API key/);
  });
});

describe("errors", () => {
  it("explain a missing key, with the variable name and the Workers way", () => {
    clearEnv();
    expect(() => new Mailxoft()).toThrow(
      /^Mailxoft: no API key\. Set the MAILXOFT_API_KEY environment variable.*apiKey: env\.MAILXOFT_API_KEY/,
    );
  });

  it("explain a key that does not look like a Mailxoft key", () => {
    const cases: Array<[string, RegExp]> = [
      ["sk_live_123", /Keys start with mx_live_ or mx_test_\.$/],
      [`Bearer ${LIVE_KEY}`, /Leave out "Bearer "/],
      ["whsec_abc123", /webhook signing secret/],
      [`"${LIVE_KEY}"`, /Remove the quotes/],
    ];
    for (const [apiKey, message] of cases) {
      expect(() => new Mailxoft({ apiKey })).toThrow(message);
    }
  });

  it("never put the key in the message", () => {
    const secret = "sk_live_super_secret_value";
    let message = "";
    try {
      new Mailxoft({ apiKey: secret });
    } catch (err) {
      message = String(err);
    }
    expect(message).toMatch(/does not look right/);
    expect(message).not.toContain(secret);
  });

  it("explain a base URL that is not a full URL", () => {
    for (const baseUrl of ["mail.example.com", "ftp://mail.example.com", "not a url"]) {
      expect(() => new Mailxoft({ apiKey: LIVE_KEY, baseUrl })).toThrow(/is not a full URL\. Use one like https:\/\/mail\.example\.com/);
    }
  });

  it("refuse http:// except on this machine", () => {
    for (const baseUrl of ["http://mail.example.com", "http://192.168.1.20:8787", "http://localhost.example.com"]) {
      expect(() => new Mailxoft({ apiKey: LIVE_KEY, baseUrl }), baseUrl).toThrow(/must start with https:\/\//);
    }
    for (const baseUrl of ["http://localhost:8787", "http://127.0.0.1:8787/", "http://[::1]:8787/v1"]) {
      expect(() => new Mailxoft({ apiKey: LIVE_KEY, baseUrl }), baseUrl).not.toThrow();
    }
    expect(resolveBaseUrl("http://[::1]:8787/v1")).toBe("http://[::1]:8787");
  });

  it("never put the base URL in the message, in case it is the API key", () => {
    const messageOf = (run: () => unknown) => {
      try {
        run();
      } catch (err) {
        return String(err);
      }
      return "";
    };
    // Swapped environment variables: the key where the URL should be.
    const runtime = { process: { env: { MAILXOFT_API_KEY: "https://mail.example.com", MAILXOFT_API_URL: LIVE_KEY } } };
    const swapped = messageOf(() => resolveBaseUrl(undefined, runtime));
    expect(swapped).toMatch(/MAILXOFT_API_URL\) is not a full URL/);
    expect(swapped).not.toContain(LIVE_KEY);

    const overHttp = messageOf(() => resolveBaseUrl(`http://${LIVE_KEY}.example.com`));
    expect(overHttp).toMatch(/must start with https:\/\//);
    expect(overHttp).not.toContain(LIVE_KEY);
  });
});

describe("readEnv", () => {
  it("reads Node, Bun and Deno environments, and nothing elsewhere", () => {
    expect(readEnv("X", { process: { env: { X: " value " } } })).toBe("value");
    expect(readEnv("X", { Deno: { env: { get: (name) => (name === "X" ? "deno" : undefined) } } })).toBe("deno");
    expect(readEnv("X", {})).toBeUndefined();
    expect(readEnv("X", { process: {} })).toBeUndefined();
    expect(readEnv("X", { process: { env: { X: "  " } } })).toBeUndefined();
  });

  it("answers undefined when reading the environment is not allowed", () => {
    const denied = {
      get() {
        throw new Error("Requires env access");
      },
    };
    expect(readEnv("X", { Deno: { env: denied } })).toBeUndefined();
  });

  it("feeds resolveApiKey and resolveBaseUrl", () => {
    const runtime = { process: { env: { MAILXOFT_API_KEY: TEST_KEY, MAILXOFT_API_URL: "http://localhost:8787/" } } };
    expect(resolveApiKey(undefined, runtime)).toBe(TEST_KEY);
    expect(resolveBaseUrl(undefined, runtime)).toBe("http://localhost:8787");
    expect(resolveBaseUrl(undefined, {})).toBe(DEFAULT_BASE_URL);
  });
});
