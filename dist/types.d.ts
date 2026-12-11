export type EmailStatus = "queued" | "scheduled" | "sending" | "sent" | "delivered" | "bounced" | "complained" | "rejected" | "failed" | "canceled" | "delivery_delayed" | "suppressed";
export type EmailEventType = "queued" | "scheduled" | "canceled" | "sent" | "delivered" | "delivery_delayed" | "bounced" | "complained" | "rejected" | "opened" | "clicked" | "rendering_failed" | "failed" | "suppressed"
/** The recipient used the unsubscribe link or button of a broadcast email. */
 | "unsubscribed";
export type Attachment = {
    filename: string;
    /** The file, base64 encoded. */
    content: string;
    content_type?: string;
};
/**
 * Body of `POST /v1/emails`. Send `html` and/or `text`, or a `template` with
 * `variables`. Addresses are `you@example.com` or `Name <you@example.com>`.
 */
export type SendEmailParams = {
    from: string;
    to: string | string[];
    cc?: string | string[];
    bcc?: string | string[];
    reply_to?: string | string[];
    /** Required unless you send a template. With a template, it replaces the template's subject. */
    subject?: string;
    html?: string;
    text?: string;
    /** Slug of a saved template, e.g. `password-reset`. Send it instead of `html` and `text`. */
    template?: string;
    /** Values for the template, e.g. `{ first_name: "Alex" }`. Missing ones render as empty text. */
    variables?: Record<string, unknown>;
    /** Up to 20 files, at most 25 MB in total. A larger email fails with `payload_too_large`. */
    attachments?: Attachment[];
    headers?: Record<string, string>;
    tags?: Record<string, string>;
    /**
     * ISO 8601 with an offset, e.g. `2026-12-10T09:00:00+05:30`. A future time (at most
     * 30 days ahead) saves the email as `scheduled`; a past time sends it now.
     */
    scheduled_at?: string;
    /**
     * Open and click tracking for this email. A flag left out uses the workspace setting.
     * Sign-in and secret emails (e.g. a `type: "auth"` tag) are never tracked.
     */
    tracking?: {
        opens?: boolean;
        clicks?: boolean;
    };
};
export type SendEmailResponse = {
    id: string;
    status: EmailStatus;
    /** Addresses dropped because they are on the workspace suppression list. */
    suppressed?: string[];
    /**
     * Only with a test key (`mx_test_...`): what a live key would refuse the email for,
     * e.g. a `from` domain that is not verified yet. A test key sends nothing either way.
     */
    warnings?: string[];
};
/** Answers are in the same order as the emails in the request. */
export type BatchSendResponse = {
    data: SendEmailResponse[];
};
/** Opens or clicks of one email. `count` includes the `machine_count` that look automatic. */
export type EngagementTotals = {
    /** Whether tracking was on for the email. */
    enabled: boolean;
    count: number;
    /** Opens or clicks that look automatic (Apple Mail Privacy Protection, image proxies, link scanners). */
    machine_count: number;
    first_at: string | null;
    last_at: string | null;
};
export type EmailTracking = {
    opens: EngagementTotals;
    clicks: EngagementTotals;
};
export type EmailSummary = {
    id: string;
    from: string;
    to: string[];
    cc: string[];
    bcc: string[];
    reply_to: string[];
    subject: string;
    status: EmailStatus;
    tags: Record<string, string>;
    is_test: boolean;
    scheduled_at: string | null;
    sent_at: string | null;
    last_event_at: string | null;
    created_at: string;
    error: {
        code: string | null;
        message: string | null;
    } | null;
    tracking: EmailTracking;
};
export type EmailRecipient = {
    email: string;
    type: "to" | "cc" | "bcc";
    status: string;
};
export type EmailEvent = {
    id: string;
    type: EmailEventType;
    recipient: string | null;
    data: Record<string, unknown> | null;
    occurred_at: string;
};
export type EmailDetail = EmailSummary & {
    html: string | null;
    text: string | null;
    headers: Record<string, string>;
    attachments: {
        filename: string;
        content_type: string;
        size: number;
    }[];
    recipients: EmailRecipient[];
    /** Oldest first. */
    events: EmailEvent[];
};
/** Query of `GET /v1/emails`. Newest emails come first. */
export type ListEmailsParams = {
    /** 1 to 100, default 50. */
    limit?: number;
    /** The `next_cursor` of the previous page. */
    cursor?: string;
    status?: EmailStatus;
    /** `name:value`, e.g. `type:auth`. */
    tag?: string;
    /** Only emails created at or after this date or time, e.g. `2026-12-01`. */
    from_date?: string;
    /** `true`: opened at least once. `false`: sent with open tracking and never opened. */
    opened?: boolean;
    /** `true`: at least one link click. `false`: sent with click tracking and no click. */
    clicked?: boolean;
};
/** One open of an email (`emails.opens`). IP addresses are never stored. */
export type EmailOpen = {
    /** The event ID, also the webhook event ID. */
    id: string;
    at: string;
    user_agent: string | null;
    /** True when it looks automatic (Apple Mail Privacy Protection, an image proxy). */
    machine: boolean;
};
/** One link click of an email (`emails.clicks`). */
export type EmailClick = EmailOpen & {
    /** The link that was clicked. */
    url: string;
};
/** Query of `GET /v1/emails/:id/opens` and `/clicks`. Newest first. */
export type ListEngagementParams = {
    /** 1 to 100, default 50. */
    limit?: number;
    /** The `next_cursor` of the previous page. */
    cursor?: string;
};
/** One page of a list. `next_cursor` is null on the last page. */
export type Page<T> = {
    data: T[];
    next_cursor: string | null;
};
export type CancelEmailResponse = {
    id: string;
    status: "canceled";
};
/** Body of `PATCH /v1/emails/:id`. */
export type UpdateEmailParams = {
    /** New send time, ISO 8601 with an offset. In the future and at most 30 days ahead. */
    scheduled_at: string;
};
export type UpdateEmailResponse = {
    id: string;
    status: "scheduled";
    scheduled_at: string;
};
/** Extra options for `emails.send`, `emails.batch`, `otp.send` and `magicLinks.send`. */
export type SendOptions = {
    /**
     * Sent as the `Idempotency-Key` header (1 to 256 characters). The same key within
     * 24 hours returns the first answer and never sends twice. When left out, the SDK
     * makes one per call so its own retries are safe.
     */
    idempotencyKey?: string;
};
/** Query of `GET /v1/analytics`. Days are UTC, both ends included, at most 90 days. */
export type AnalyticsParams = {
    /** First day, e.g. `2026-12-01`. Defaults to 30 days before `to`. */
    from?: string;
    /** Last day. Defaults to today (UTC). */
    to?: string;
    /** `name:value`: only emails with this tag. */
    tag?: string;
    /** `"day"` adds `days`, the numbers of every day in the range. */
    groupBy?: "day";
};
/** Opens or clicks in a range. */
export type EngagementCounts = {
    /** Emails opened (or clicked) for the first time in the range. */
    unique: number;
    /** Every open (or click), repeats included. */
    total: number;
    /** The part of `total` that looks automatic. */
    machine: number;
    /** Emails with their first open (or click) that does not look automatic in the range. */
    unique_human: number;
};
export type AnalyticsNumbers = {
    /** Recipients Amazon SES accepted. */
    sent: number;
    delivered: number;
    /** Hard bounces. */
    bounced: number;
    complained: number;
    opened: EngagementCounts;
    clicked: EngagementCounts;
    /** 0 to 1, or null when there is nothing to divide by. `open` and `click` are unique per delivered recipient. */
    rates: {
        delivery: number | null;
        bounce: number | null;
        complaint: number | null;
        open: number | null;
        click: number | null;
        open_human: number | null;
        click_human: number | null;
    };
};
export type AnalyticsResponse = {
    from: string;
    to: string;
    tag: string | null;
    totals: AnalyticsNumbers;
    /** Only with `groupBy: "day"`: every day of the range, oldest first. */
    days?: (AnalyticsNumbers & {
        day: string;
    })[];
};
export type OtpSendParams = {
    /** A bare address, e.g. `you@example.com`. */
    email: string;
    /** What the code is for, e.g. `login`. Lowercase letters, numbers, - and _. */
    purpose: string;
    /** Digits in the code, 4 to 10. Default 6. */
    length?: number;
    /** Seconds the code stays valid, 60 to 3600. Default 600. */
    expires_in?: number;
    from: string;
    /**
     * Slug of a workspace template to send instead of the built-in email. It gets the
     * variables `code`, `app_name` and `expires_in_minutes`. Keep `{{code}}` out of its
     * subject: it shows in inbox lists and notifications.
     */
    template?: string;
    /** Shown in the email, 1 to 100 characters. Defaults to the display name of `from`, then the workspace name. */
    app_name?: string;
};
export type OtpSendResponse = {
    id: string;
    expires_at: string;
    /**
     * Only with a test key (`mx_test_...`), never with a live key: the code, so tests can
     * verify it. It only verifies with a test key.
     */
    test_code?: string;
    /** Only with a test key: what a live key would refuse the email for (see SendEmailResponse). */
    warnings?: string[];
};
export type OtpVerifyParams = {
    email: string;
    purpose: string;
    code: string;
};
export type OtpFailureReason = "expired" | "invalid" | "too_many_attempts" | "not_found";
export type OtpVerifyResponse = {
    valid: boolean;
    reason?: OtpFailureReason;
};
export type MagicLinkSendParams = {
    email: string;
    purpose: string;
    /** The link in the email is this URL with `token=<token>` added to its query. */
    redirect_url: string;
    /** Seconds the link stays valid, 60 to 86400. Default 900. */
    expires_in?: number;
    from: string;
    /** Shown in the email, 1 to 100 characters. Defaults to the display name of `from`, then the workspace name. */
    app_name?: string;
};
export type MagicLinkSendResponse = {
    id: string;
    expires_at: string;
    /**
     * Only with a test key (`mx_test_...`), never with a live key: the token, so tests can
     * verify it. It only verifies with a test key.
     */
    test_token?: string;
    /** Only with a test key: what a live key would refuse the email for (see SendEmailResponse). */
    warnings?: string[];
};
export type MagicLinkVerifyParams = {
    token: string;
    /** When given, a link sent for another purpose is invalid. */
    purpose?: string;
};
export type MagicLinkFailureReason = "expired" | "invalid" | "already_used" | "not_found";
export type MagicLinkVerifyResponse = {
    valid: boolean;
    email?: string;
    purpose?: string;
    reason?: MagicLinkFailureReason;
};
export type ValidationReason = "invalid_syntax" | "no_mx" | "null_mx" | "disposable" | "role" | "suppressed";
export type ValidateEmailResponse = {
    /** The bare, lowercased address when it could be read, else the input. */
    email: string;
    valid: boolean;
    reasons: ValidationReason[];
    checks: {
        syntax: boolean;
        /** Null when DNS could not be checked. */
        mx: boolean | null;
        disposable: boolean;
        role: boolean;
        suppressed: boolean;
    };
    /** A likely fix for a typo, e.g. `ada@gmail.com` for `ada@gmial.com`. */
    suggestion?: string;
};
export type WebhookEventType = "email.sent" | "email.delivered" | "email.bounced" | "email.complained" | "email.opened" | "email.clicked" | "email.received" | "contact.unsubscribed";
/** `data` of the `email.*` events about sent emails. */
export type EmailWebhookData = {
    email_id: string;
    from: string;
    to: string[];
    subject: string;
    tags: Record<string, string>;
    /** Addresses the event is about, when SES says which. */
    recipients?: string[];
    /** `email.bounced`: "hard" bounces put the address on the suppression list. */
    bounce?: {
        type: "hard" | "soft";
        sub_type: string | null;
        message: string | null;
    };
    /** `email.complained` */
    complaint?: {
        feedback_type: string | null;
    };
    /** `email.delivered` */
    smtp_response?: string | null;
    /** `email.opened`: when it happened, the app, and whether it looks automatic. */
    open?: {
        at: string;
        user_agent: string | null;
        machine: boolean;
    };
    /** `email.clicked` */
    click?: {
        at: string;
        link: string;
        user_agent: string | null;
        machine: boolean;
    };
    /** `email.opened` and `email.clicked`: the email's running totals, this event included. */
    tracking?: EmailTracking;
    /** True for events sent with the dashboard's "Send test" button. */
    test?: boolean;
};
/** `data` of `email.received` (inbound email). Links are valid for 7 days. */
export type EmailReceivedWebhookData = {
    /** The inbound email ID (`inm_...`). */
    id: string;
    /** The From header, else the envelope sender. */
    from: string;
    /** The address this copy was delivered to first, then the other To recipients. */
    to: string[];
    cc: string[];
    subject: string | null;
    text: string | null;
    /** Null when the HTML was over 50 KB: download it from `html_url` instead. */
    html: string | null;
    html_url: string | null;
    attachments: {
        filename: string;
        content_type: string;
        size: number;
        url: string;
    }[];
    /**
     * Amazon SES spam and virus scan results. Null for mail received through
     * Cloudflare Email Routing.
     */
    spam_verdict: InboundVerdict | null;
    virus_verdict: InboundVerdict | null;
    received_at: string;
};
/** Amazon SES spam and virus scan results of an inbound email. */
export type InboundVerdict = "pass" | "fail" | "gray" | "processing_failed";
/** `data` of `contact.unsubscribed`. */
export type ContactUnsubscribedWebhookData = {
    contact_id: string;
    email: string;
    /** The audience the contact left, or null when they left every email of the workspace. */
    audience_id: string | null;
    /** The broadcast whose unsubscribe link or button was used, if any. */
    broadcast_id: string | null;
    /** That broadcast's email to the contact, if it is still in the logs. */
    email_id: string | null;
    /** `page` (the hosted unsubscribe page) or `one_click` (the mail app's button). */
    source: "page" | "one_click";
    /** True for events sent with the dashboard's "Send test" button (they carry no other fields). */
    test?: boolean;
};
type WebhookEnvelope<Type extends WebhookEventType, Data> = {
    /** The event ID. It stays the same on retries and replays: use it to drop duplicates. */
    id: string;
    type: Type;
    /** When the event happened. */
    created_at: string;
    data: Data;
};
/** A verified webhook payload. Switch on `type` to narrow `data`. */
export type WebhookEvent = WebhookEnvelope<"email.sent" | "email.delivered" | "email.bounced" | "email.complained" | "email.opened" | "email.clicked", EmailWebhookData> | WebhookEnvelope<"email.received", EmailReceivedWebhookData> | WebhookEnvelope<"contact.unsubscribed", ContactUnsubscribedWebhookData>;
export {};
