import { describe, expect, it } from "vitest";
import { MailxoftWebhookError, verifyWebhook, type WebhookEvent } from "../src/index.js";
import { client, fakeFetch } from "./helpers.js";

const secret = "whsec_test_secret";
const event = {
  id: "evt_01",
  type: "email.delivered",
  created_at: "2026-12-08T10:15:30.000Z",
  data: { email_id: "em_01", from: "Acme <no-reply@example.com>", to: ["you@example.com"], subject: "Hi", tags: {} },
};
const body = JSON.stringify(event);
const now = () => Math.floor(Date.now() / 1000);

/** Builds a `Mailxoft-Signature` header the way the server does. */
async function sign(payload: string, timestamp = now(), key = secret): Promise<string> {
  const encoder = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(`${timestamp}.${payload}`));
  const hex = Array.from(new Uint8Array(mac), (b) => b.toString(16).padStart(2, "0")).join("");
  return `t=${timestamp},v1=${hex}`;
}

async function failure(promise: Promise<unknown>): Promise<MailxoftWebhookError> {
  const err = await promise.catch((e: unknown) => e);
  expect(err).toBeInstanceOf(MailxoftWebhookError);
  return err as MailxoftWebhookError;
}

describe("webhooks.verify", () => {
  it("returns the parsed event for a valid signature", async () => {
    const mail = client(fakeFetch());
    const headers = new Headers({ "Mailxoft-Signature": await sign(body) });
    const verified: WebhookEvent = await mail.webhooks.verify(body, headers, secret);
    expect(verified).toEqual(event);
    if (verified.type === "email.delivered") expect(verified.data.email_id).toBe("em_01");
  });

  it("types the open details and running totals of email.opened", async () => {
    const opened = {
      ...event,
      type: "email.opened",
      data: {
        ...event.data,
        open: { at: "2026-12-08T10:20:00.000Z", user_agent: "Mozilla/5.0", machine: true },
        tracking: {
          opens: { enabled: true, count: 3, machine_count: 1, first_at: "2026-12-08T10:16:00.000Z", last_at: "2026-12-08T10:20:00.000Z" },
          clicks: { enabled: true, count: 0, machine_count: 0, first_at: null, last_at: null },
        },
      },
    };
    const payload = JSON.stringify(opened);
    const verified = await verifyWebhook(payload, { "mailxoft-signature": await sign(payload) }, secret);
    expect(verified.type).toBe("email.opened");
    if (verified.type === "email.opened") {
      expect(verified.data.open?.machine).toBe(true);
      expect(verified.data.tracking?.opens.count).toBe(3);
    }
  });

  it("reads the header in any case from a plain object", async () => {
    const signature = await sign(body);
    for (const name of ["mailxoft-signature", "MAILXOFT-SIGNATURE", "Mailxoft-Signature"]) {
      await expect(verifyWebhook(body, { [name]: signature }, secret)).resolves.toEqual(event);
    }
    // Node style: a header given as a list.
    await expect(verifyWebhook(body, { "mailxoft-signature": [signature] }, secret)).resolves.toEqual(event);
  });

  it("accepts the body as bytes", async () => {
    const headers = { "mailxoft-signature": await sign(body) };
    const bytes = new TextEncoder().encode(body);
    await expect(verifyWebhook(bytes, headers, secret)).resolves.toEqual(event);
    await expect(verifyWebhook(bytes.buffer, headers, secret)).resolves.toEqual(event);
  });

  it("accepts any matching v1 value", async () => {
    const good = await sign(body);
    const other = await sign(body, now(), "whsec_old_secret");
    const header = `${other},v1=${good.split("v1=")[1]}`;
    await expect(verifyWebhook(body, { "mailxoft-signature": header }, secret)).resolves.toEqual(event);
  });

  it("refuses a bad signature", async () => {
    const headers = { "mailxoft-signature": await sign(body, now(), "whsec_wrong") };
    expect((await failure(verifyWebhook(body, headers, secret))).code).toBe("invalid_signature");
  });

  it("refuses a changed body", async () => {
    const headers = { "mailxoft-signature": await sign(body) };
    const changed = body.replace("em_01", "em_02");
    expect((await failure(verifyWebhook(changed, headers, secret))).code).toBe("invalid_signature");
  });

  it("refuses an old timestamp, even with a valid signature", async () => {
    const headers = { "mailxoft-signature": await sign(body, now() - 301) };
    expect((await failure(verifyWebhook(body, headers, secret))).code).toBe("timestamp_out_of_range");
    // A wider tolerance lets it through.
    await expect(verifyWebhook(body, headers, secret, { toleranceSeconds: 600 })).resolves.toEqual(event);
  });

  it("refuses a missing header", async () => {
    expect((await failure(verifyWebhook(body, new Headers(), secret))).code).toBe("missing_signature");
    expect((await failure(verifyWebhook(body, { "content-type": "application/json" }, secret))).code).toBe(
      "missing_signature",
    );
  });

  it("refuses a malformed header", async () => {
    for (const header of ["garbage", `t=${now()}`, "v1=abc", `t=${now()},v1=not-hex`]) {
      const err = await failure(verifyWebhook(body, { "mailxoft-signature": header }, secret));
      expect(err.code).toBe("invalid_signature");
    }
  });

  it("refuses a signed body that is not an event", async () => {
    const notJson = "hello";
    const notEvent = JSON.stringify({ hello: "world" });
    for (const payload of [notJson, notEvent]) {
      const headers = { "mailxoft-signature": await sign(payload) };
      expect((await failure(verifyWebhook(payload, headers, secret))).code).toBe("invalid_payload");
    }
  });

  it("throws a plain error when the secret is missing", async () => {
    await expect(verifyWebhook(body, {}, "")).rejects.toThrow(/secret is required/);
  });
});
