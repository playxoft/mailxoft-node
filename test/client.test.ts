import { describe, expect, it, vi } from "vitest";
import packageJson from "../package.json" with { type: "json" };
import { Mailxoft, MailxoftError, VERSION } from "../src/index.js";
import { apiError, client, email, fakeFetch, json } from "./helpers.js";

const sent = { id: "em_1", status: "queued" };

describe("requests", () => {
  it("sends an email with auth, user agent, JSON body and an idempotency key", async () => {
    const fetch = fakeFetch(json(200, sent));
    const result = await client(fetch).emails.send(email);

    expect(result).toEqual(sent);
    const [call] = fetch.calls;
    expect(call?.url).toBe("https://mail.example.com/v1/emails");
    expect(call?.method).toBe("POST");
    expect(call?.body).toEqual(email);
    expect(call?.headers).toMatchObject({
      Authorization: "Bearer mx_test_abc123",
      "Content-Type": "application/json",
      Accept: "application/json",
      "User-Agent": `mailxoft-node/${VERSION}`,
    });
    expect(call?.headers["Idempotency-Key"]).toMatch(/.{16,}/);
  });

  it("sends the package version in the user agent", () => {
    expect(VERSION).toBe(packageJson.version);
  });

  it("uses the given idempotency key, and a new one per call otherwise", async () => {
    const fetch = fakeFetch(json(200, sent), json(200, sent), json(200, sent));
    const mail = client(fetch);
    await mail.emails.send(email, { idempotencyKey: "order-1234" });
    await mail.emails.send(email);
    await mail.emails.send(email);

    const keys = fetch.calls.map((call) => call.headers["Idempotency-Key"]);
    expect(keys[0]).toBe("order-1234");
    expect(keys[1]).not.toBe(keys[2]);
  });

  it("sends a batch as a JSON array", async () => {
    const fetch = fakeFetch(json(200, { data: [sent, { id: "em_2", status: "queued" }] }));
    const result = await client(fetch).emails.batch([email, { ...email, to: "ada@example.com" }], {
      idempotencyKey: "batch-1",
    });

    expect(result.data).toHaveLength(2);
    expect(fetch.calls[0]?.url).toBe("https://mail.example.com/v1/emails/batch");
    expect(fetch.calls[0]?.body).toHaveLength(2);
    expect(fetch.calls[0]?.headers["Idempotency-Key"]).toBe("batch-1");
  });

  it("gets, lists and cancels emails", async () => {
    const fetch = fakeFetch(
      json(200, { id: "em_1" }),
      json(200, { data: [], next_cursor: null }),
      json(200, { id: "em_1", status: "canceled" }),
    );
    const mail = client(fetch);
    await mail.emails.get("em_1");
    await mail.emails.list({ limit: 20, status: "bounced", tag: "type:auth", from_date: "2026-12-01" });
    await mail.emails.cancel("em_1");

    expect(fetch.calls.map((call) => [call.method, call.url])).toEqual([
      ["GET", "https://mail.example.com/v1/emails/em_1"],
      ["GET", "https://mail.example.com/v1/emails?limit=20&status=bounced&tag=type%3Aauth&from_date=2026-12-01"],
      ["DELETE", "https://mail.example.com/v1/emails/em_1"],
    ]);
    // No body, no content type, no idempotency key on reads.
    expect(fetch.calls[0]?.headers["Content-Type"]).toBeUndefined();
    expect(fetch.calls[0]?.headers["Idempotency-Key"]).toBeUndefined();
  });

  it("reschedules an email with PATCH", async () => {
    const rescheduled = { id: "em_1", status: "scheduled", scheduled_at: "2026-12-20T09:00:00.000Z" };
    const fetch = fakeFetch(json(200, rescheduled), json(200, rescheduled));
    const mail = client(fetch);

    expect(await mail.emails.update("em_1", { scheduled_at: "2026-12-20T14:30:00+05:30" })).toEqual(rescheduled);
    await mail.emails.reschedule("em_1", new Date("2026-12-20T09:00:00Z"));

    expect(fetch.calls.map((call) => [call.method, call.url, call.body])).toEqual([
      ["PATCH", "https://mail.example.com/v1/emails/em_1", { scheduled_at: "2026-12-20T14:30:00+05:30" }],
      ["PATCH", "https://mail.example.com/v1/emails/em_1", { scheduled_at: "2026-12-20T09:00:00.000Z" }],
    ]);
    expect(fetch.calls[0]?.headers["Idempotency-Key"]).toBeUndefined();
  });

  it("calls the OTP, magic link and validate routes", async () => {
    const fetch = fakeFetch(
      json(200, { id: "otp_1", expires_at: "2026-12-08T10:10:00.000Z", test_code: "123456" }),
      json(200, { valid: false, reason: "expired" }),
      json(200, { valid: true }),
      json(200, { id: "ml_1", expires_at: "2026-12-08T10:15:00.000Z", test_token: "tok_abc" }),
      json(200, { valid: true, email: "you@example.com", purpose: "login" }),
      json(200, { email: "you@example.com", valid: true, reasons: [], checks: {} }),
    );
    const mail = client(fetch);
    const from = "Acme <no-reply@example.com>";

    const otp = await mail.otp.send({ email: "you@example.com", purpose: "login", from });
    expect(otp.test_code).toBe("123456");
    expect(await mail.otp.verify({ email: "you@example.com", purpose: "login", code: "123456" })).toEqual({
      valid: false,
      reason: "expired",
    });
    expect(await mail.otp.isValid({ email: "you@example.com", purpose: "login", code: "654321" })).toBe(true);
    const sentLink = await mail.magicLinks.send(
      { email: "you@example.com", purpose: "login", redirect_url: "https://example.com/auth/callback", from },
      { idempotencyKey: "login-link-1" },
    );
    expect(sentLink.test_token).toBe("tok_abc");
    const link = await mail.magicLinks.verify({ token: "tok_abc", purpose: "login" });
    expect(link.email).toBe("you@example.com");
    const check = await mail.validate("you@example.com");
    expect(check.valid).toBe(true);

    expect(fetch.calls.map((call) => call.url.replace("https://mail.example.com", ""))).toEqual([
      "/v1/otp/send",
      "/v1/otp/verify",
      "/v1/otp/verify",
      "/v1/magic-links/send",
      "/v1/magic-links/verify",
      "/v1/validate",
    ]);
    expect(fetch.calls.every((call) => call.method === "POST")).toBe(true);
    expect(fetch.calls[0]?.body).toEqual({ email: "you@example.com", purpose: "login", from });
    // Sends carry an idempotency key (made by the SDK unless given); verifies never do.
    expect(fetch.calls[0]?.headers["Idempotency-Key"]).toEqual(expect.any(String));
    expect(fetch.calls[1]?.headers["Idempotency-Key"]).toBeUndefined();
    expect(fetch.calls[3]?.headers["Idempotency-Key"]).toBe("login-link-1");
    expect(fetch.calls[4]?.headers["Idempotency-Key"]).toBeUndefined();
    expect(fetch.calls[5]?.body).toEqual({ email: "you@example.com" });
    expect(fetch.calls[5]?.headers["Idempotency-Key"]).toBeUndefined();
  });

  it("accepts a base URL with a trailing slash or /v1", async () => {
    for (const baseUrl of ["https://mail.example.com/", "https://mail.example.com/v1", "https://mail.example.com/v1/"]) {
      const fetch = fakeFetch(json(200, { id: "em_1" }));
      await client(fetch, { baseUrl }).emails.get("em_1");
      expect(fetch.calls[0]?.url).toBe("https://mail.example.com/v1/emails/em_1");
    }
  });

  it("encodes IDs in the path", async () => {
    const fetch = fakeFetch(json(200, { id: "x" }));
    await client(fetch).emails.get("em_1/../keys");
    expect(fetch.calls[0]?.url).toBe("https://mail.example.com/v1/emails/em_1%2F..%2Fkeys");
  });

  it("refuses to start without an API key (more in config.test.ts)", () => {
    vi.stubEnv("MAILXOFT_API_KEY", undefined);
    try {
      expect(() => new Mailxoft({ apiKey: "", baseUrl: "https://mail.example.com" })).toThrow(/no API key/);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

describe("errors", () => {
  it("maps an API error body to MailxoftError", async () => {
    const fetch = fakeFetch(() =>
      Response.json(
        {
          error: {
            code: "validation_error",
            message: "to: Use you@example.com.",
            docs: "https://mail.example.com/docs/errors#validation_error",
            details: [{ path: "to", message: "Use you@example.com." }],
          },
        },
        { status: 422, headers: { "x-request-id": "req_123" } },
      ),
    );
    const err = await client(fetch).emails.send(email).catch((e: unknown) => e);

    expect(err).toBeInstanceOf(MailxoftError);
    expect(err).toMatchObject({
      name: "MailxoftError",
      status: 422,
      code: "validation_error",
      message: "to: Use you@example.com.",
      docs: "https://mail.example.com/docs/errors#validation_error",
      details: [{ path: "to", message: "Use you@example.com." }],
      requestId: "req_123",
    });
  });

  it("reads Retry-After and falls back to cf-ray for the request ID", async () => {
    const fetch = fakeFetch(apiError(429, "quota_exceeded_daily", { "Retry-After": "3600", "cf-ray": "8f00-AMS" }));
    const err = await client(fetch).emails.send(email).catch((e: unknown) => e);

    expect(err).toMatchObject({ status: 429, code: "quota_exceeded_daily", retryAfter: 3600, requestId: "8f00-AMS" });
    // An hour is too long to wait inside a request, so it was not retried.
    expect(fetch.calls).toHaveLength(1);
  });

  it("does not retry plan and storage limits", async () => {
    const codes = ["plan_feature_unavailable", "plan_limit_reached", "storage_limit_reached"] as const;
    for (const code of codes) {
      const fetch = fakeFetch(apiError(403, code));
      const err = await client(fetch).emails.send(email).catch((e: unknown) => e);

      expect(err).toBeInstanceOf(MailxoftError);
      expect(err).toMatchObject({ status: 403, code, docs: `https://mail.example.com/docs/errors#${code}` });
      // A limit stays until the plan changes or space is freed, so retrying cannot help.
      expect(fetch.calls).toHaveLength(1);
    }
  });

  it("turns a non-JSON answer into unexpected_response", async () => {
    const fetch = fakeFetch(() => new Response("<html>Forbidden</html>", { status: 403 }));
    const err = await client(fetch).emails.get("em_1").catch((e: unknown) => e);
    expect(err).toMatchObject({ status: 403, code: "unexpected_response", docs: "" });
  });

  it("turns a broken success body into unexpected_response", async () => {
    const fetch = fakeFetch(() => new Response("not json", { status: 200 }));
    await expect(client(fetch).emails.get("em_1")).rejects.toMatchObject({ code: "unexpected_response" });
  });
});
