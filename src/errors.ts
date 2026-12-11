/** Error codes the API answers with. Copied from the server's list. */
export type ApiErrorCode =
  | "bad_request"
  | "unauthorized"
  | "invalid_api_key"
  | "api_key_revoked"
  | "forbidden"
  | "https_required"
  | "restricted_api_key"
  | "domain_not_verified"
  | "domain_not_allowed"
  | "workspace_paused"
  | "plan_feature_unavailable"
  | "plan_limit_reached"
  | "storage_limit_reached"
  | "not_found"
  | "template_not_found"
  | "conflict"
  | "idempotency_conflict"
  | "email_not_cancelable"
  | "email_not_reschedulable"
  | "broadcast_not_sendable"
  | "broadcast_not_cancelable"
  | "payload_too_large"
  | "validation_error"
  | "template_render_error"
  | "recipient_suppressed"
  | "rate_limited"
  | "quota_exceeded_daily"
  | "quota_exceeded_monthly"
  | "internal_error"
  | "ses_error"
  | "cloudflare_error";

/**
 * Codes the SDK sets itself when there is no usable API answer:
 * - `network_error`: the request did not reach the API (status 0).
 * - `timeout`: no answer within `timeoutMs` (status 0).
 * - `unexpected_response`: the answer was not the JSON the SDK expected,
 *   for example an HTML error page from a proxy (status is the HTTP status).
 */
export type ClientErrorCode = "network_error" | "timeout" | "unexpected_response";

export type MailxoftErrorCode = ApiErrorCode | ClientErrorCode;

export type MailxoftErrorInit = {
  status: number;
  code: MailxoftErrorCode;
  message: string;
  docs?: string;
  details?: unknown;
  requestId?: string;
  retryAfter?: number;
  cause?: unknown;
};

/** Thrown for every failed API call, after retries. */
export class MailxoftError extends Error {
  /** HTTP status, or 0 when no answer arrived (network error or timeout). */
  readonly status: number;
  readonly code: MailxoftErrorCode;
  /** Link to the docs for this code. Empty for SDK-side errors. */
  readonly docs: string;
  /** Extra information, e.g. each validation problem. */
  readonly details?: unknown;
  /** The `x-request-id` (or Cloudflare `cf-ray`) header, handy for support. */
  readonly requestId?: string;
  /** Seconds to wait before trying again, from the `Retry-After` header. */
  readonly retryAfter?: number;

  constructor(init: MailxoftErrorInit) {
    super(init.message, init.cause === undefined ? undefined : { cause: init.cause });
    this.name = "MailxoftError";
    this.status = init.status;
    this.code = init.code;
    this.docs = init.docs ?? "";
    this.details = init.details;
    this.requestId = init.requestId;
    this.retryAfter = init.retryAfter;
  }
}

export type MailxoftWebhookErrorCode =
  | "missing_signature"
  | "invalid_signature"
  | "timestamp_out_of_range"
  | "invalid_payload";

/** Thrown by `webhooks.verify` when a request did not come from Mailxoft (or is too old). */
export class MailxoftWebhookError extends Error {
  readonly code: MailxoftWebhookErrorCode;

  constructor(code: MailxoftWebhookErrorCode, message: string) {
    super(message);
    this.name = "MailxoftWebhookError";
    this.code = code;
  }
}
