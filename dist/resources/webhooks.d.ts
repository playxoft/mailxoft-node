import type { WebhookEvent } from "../types.js";
import { WebhookEndpoints } from "./webhook-endpoints.js";
export declare const WEBHOOK_SIGNATURE_HEADER = "Mailxoft-Signature";
/** A `Headers` object or a plain object such as Node's `req.headers`. Names are matched in any case. */
export type WebhookHeaders = Headers | Record<string, string | string[] | null | undefined>;
export type VerifyWebhookOptions = {
    /** Refuse signatures older (or newer) than this many seconds. Default 300. */
    toleranceSeconds?: number;
};
/**
 * Checks the `Mailxoft-Signature` header against the raw body and returns the
 * parsed event. Throws `MailxoftWebhookError` when the request is not from
 * Mailxoft or is too old. Pass the body exactly as received, before any JSON parsing.
 */
export declare function verifyWebhook(rawBody: string | ArrayBuffer | Uint8Array, headers: WebhookHeaders, secret: string, options?: VerifyWebhookOptions): Promise<WebhookEvent>;
/** Webhook endpoints (see WebhookEndpoints), and checking the events they get. */
export declare class Webhooks extends WebhookEndpoints {
    /** Same as the standalone `verifyWebhook`. */
    verify(rawBody: string | ArrayBuffer | Uint8Array, headers: WebhookHeaders, secret: string, options?: VerifyWebhookOptions): Promise<WebhookEvent>;
}
