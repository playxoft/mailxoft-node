import { MailxoftWebhookError } from "../errors.js";
import type { WebhookEvent } from "../types.js";
import { WebhookEndpoints } from "./webhook-endpoints.js";

// Mailxoft signs every webhook with
//   Mailxoft-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "<t>.<raw body>">
// keyed with the endpoint secret (`whsec_...`) as UTF-8 text. Web Crypto only,
// so this runs in Workers, Node 20+, Deno, Bun and browsers.

export const WEBHOOK_SIGNATURE_HEADER = "Mailxoft-Signature";
const DEFAULT_TOLERANCE_SECONDS = 300;

/** A `Headers` object or a plain object such as Node's `req.headers`. Names are matched in any case. */
export type WebhookHeaders = Headers | Record<string, string | string[] | null | undefined>;

export type VerifyWebhookOptions = {
  /** Refuse signatures older (or newer) than this many seconds. Default 300. */
  toleranceSeconds?: number;
};

const encoder = new TextEncoder();

function isHeaders(headers: WebhookHeaders): headers is Headers {
  return typeof (headers as { get?: unknown }).get === "function";
}

function readHeader(headers: WebhookHeaders, name: string): string | null {
  if (isHeaders(headers)) return headers.get(name);
  const wanted = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() !== wanted || value == null) continue;
    return Array.isArray(value) ? value.join(",") : value;
  }
  return null;
}

function fromHex(hex: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[0-9a-f]{64}$/i.test(hex)) return null;
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

function toBytes(body: string | ArrayBuffer | Uint8Array): Uint8Array {
  if (typeof body === "string") return encoder.encode(body);
  return body instanceof Uint8Array ? body : new Uint8Array(body);
}

/** The bytes of `"<timestamp>.<body>"`, the signed message. */
function signedBytes(timestamp: number, body: Uint8Array): Uint8Array<ArrayBuffer> {
  const prefix = encoder.encode(`${timestamp}.`);
  const out = new Uint8Array(prefix.length + body.length);
  out.set(prefix);
  out.set(body, prefix.length);
  return out;
}

function isWebhookEvent(value: unknown): value is WebhookEvent {
  if (typeof value !== "object" || value === null) return false;
  const event = value as Record<string, unknown>;
  return (
    typeof event.id === "string" &&
    typeof event.type === "string" &&
    typeof event.created_at === "string" &&
    typeof event.data === "object" &&
    event.data !== null
  );
}

/**
 * Checks the `Mailxoft-Signature` header against the raw body and returns the
 * parsed event. Throws `MailxoftWebhookError` when the request is not from
 * Mailxoft or is too old. Pass the body exactly as received, before any JSON parsing.
 */
export async function verifyWebhook(
  rawBody: string | ArrayBuffer | Uint8Array,
  headers: WebhookHeaders,
  secret: string,
  options: VerifyWebhookOptions = {},
): Promise<WebhookEvent> {
  if (!secret) throw new Error("Mailxoft: the webhook signing secret is required.");
  if (!globalThis.crypto?.subtle) throw new Error("Mailxoft: Web Crypto (crypto.subtle) is not available here.");

  const header = readHeader(headers, WEBHOOK_SIGNATURE_HEADER);
  if (!header) {
    throw new MailxoftWebhookError("missing_signature", "The Mailxoft-Signature header is missing.");
  }

  let timestamp: number | null = null;
  const signatures: Uint8Array<ArrayBuffer>[] = [];
  for (const part of header.split(",")) {
    const [name, value = ""] = part.trim().split("=", 2);
    if (name === "t" && /^\d+$/.test(value)) timestamp = Number(value);
    if (name === "v1") {
      const bytes = fromHex(value);
      if (bytes) signatures.push(bytes);
    }
  }
  if (timestamp === null || signatures.length === 0) {
    throw new MailxoftWebhookError("invalid_signature", "The Mailxoft-Signature header is malformed.");
  }

  const tolerance = options.toleranceSeconds ?? DEFAULT_TOLERANCE_SECONDS;
  if (Math.abs(Math.floor(Date.now() / 1000) - timestamp) > tolerance) {
    throw new MailxoftWebhookError(
      "timestamp_out_of_range",
      `The signature timestamp is more than ${tolerance} seconds away from now.`,
    );
  }

  const body = toBytes(rawBody);
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const data = signedBytes(timestamp, body);
  let valid = false;
  // crypto.subtle.verify compares in constant time. Several v1 values are allowed (any match is enough).
  for (const signature of signatures) {
    if (await crypto.subtle.verify("HMAC", key, signature, data)) {
      valid = true;
      break;
    }
  }
  if (!valid) {
    throw new MailxoftWebhookError("invalid_signature", "The signature does not match the body.");
  }

  let event: unknown;
  try {
    event = JSON.parse(new TextDecoder().decode(body));
  } catch {
    throw new MailxoftWebhookError("invalid_payload", "The body is not valid JSON.");
  }
  if (!isWebhookEvent(event)) {
    throw new MailxoftWebhookError("invalid_payload", "The body is not a Mailxoft webhook event.");
  }
  return event;
}

/** Webhook endpoints (see WebhookEndpoints), and checking the events they get. */
export class Webhooks extends WebhookEndpoints {
  /** Same as the standalone `verifyWebhook`. */
  verify(
    rawBody: string | ArrayBuffer | Uint8Array,
    headers: WebhookHeaders,
    secret: string,
    options: VerifyWebhookOptions = {},
  ): Promise<WebhookEvent> {
    return verifyWebhook(rawBody, headers, secret, options);
  }
}
