import { type HttpClient } from "../http.js";
import type { BatchSendResponse, CancelEmailResponse, EmailClick, EmailDetail, EmailOpen, EmailSummary, ListEmailsParams, ListEngagementParams, Page, SendEmailParams, SendEmailResponse, SendOptions, UpdateEmailParams, UpdateEmailResponse } from "../types.js";
export declare class Emails {
    private readonly http;
    constructor(http: HttpClient);
    /** `POST /v1/emails`. Answers right away with status `queued` (or `scheduled`). */
    send(email: SendEmailParams, options?: SendOptions): Promise<SendEmailResponse>;
    /**
     * `POST /v1/emails/batch`. Up to 100 emails; if one is refused, none are sent.
     * The batch counts as one request toward the workspace's requests per second limit.
     */
    batch(emails: SendEmailParams[], options?: SendOptions): Promise<BatchSendResponse>;
    /** `GET /v1/emails/:id`, with body, recipients and event timeline. */
    get(id: string): Promise<EmailDetail>;
    /** `GET /v1/emails`: one page, newest first. Use `listAll` to walk every page. */
    list(params?: ListEmailsParams): Promise<Page<EmailSummary>>;
    /** `GET /v1/emails/:id/opens`: one page of the email's opens, newest first. */
    opens(id: string, params?: ListEngagementParams): Promise<Page<EmailOpen>>;
    /** `GET /v1/emails/:id/clicks`: one page of the email's link clicks, newest first. */
    clicks(id: string, params?: ListEngagementParams): Promise<Page<EmailClick>>;
    /**
     * Every email that matches the filters, newest first, fetching pages as you go.
     * `limit` sets the page size.
     *
     *   for await (const email of mail.emails.listAll({ status: "bounced" })) { ... }
     */
    listAll(params?: ListEmailsParams): AsyncGenerator<EmailSummary, void, undefined>;
    /**
     * `PATCH /v1/emails/:id`: moves an email that is still `scheduled` to a new send time
     * (in the future, at most 30 days ahead). Other statuses fail with `email_not_reschedulable`.
     */
    update(id: string, params: UpdateEmailParams): Promise<UpdateEmailResponse>;
    /** Same as `update(id, { scheduled_at })`, and takes a `Date` too. */
    reschedule(id: string, scheduledAt: string | Date): Promise<UpdateEmailResponse>;
    /**
     * `DELETE /v1/emails/:id`: cancels an email that is still `scheduled`.
     *
     * If a try got no answer, it may have canceled the email anyway, and the retry then
     * fails with `email_not_cancelable`. In that case the email is fetched, and the call
     * succeeds when it is `canceled`.
     */
    cancel(id: string): Promise<CancelEmailResponse>;
}
