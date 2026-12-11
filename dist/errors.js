/** Thrown for every failed API call, after retries. */
export class MailxoftError extends Error {
    /** HTTP status, or 0 when no answer arrived (network error or timeout). */
    status;
    code;
    /** Link to the docs for this code. Empty for SDK-side errors. */
    docs;
    /** Extra information, e.g. each validation problem. */
    details;
    /** The `x-request-id` (or Cloudflare `cf-ray`) header, handy for support. */
    requestId;
    /** Seconds to wait before trying again, from the `Retry-After` header. */
    retryAfter;
    constructor(init) {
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
/** Thrown by `webhooks.verify` when a request did not come from Mailxoft (or is too old). */
export class MailxoftWebhookError extends Error {
    code;
    constructor(code, message) {
        super(message);
        this.name = "MailxoftWebhookError";
        this.code = code;
    }
}
