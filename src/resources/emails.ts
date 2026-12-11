import { newIdempotencyKey, type HttpClient } from "../http.js";
import type {
  BatchSendResponse,
  CancelEmailResponse,
  EmailClick,
  EmailDetail,
  EmailOpen,
  EmailSummary,
  ListEmailsParams,
  ListEngagementParams,
  Page,
  SendEmailParams,
  SendEmailResponse,
  SendOptions,
  UpdateEmailParams,
  UpdateEmailResponse,
} from "../types.js";

export class Emails {
  constructor(private readonly http: HttpClient) {}

  /** `POST /v1/emails`. Answers right away with status `queued` (or `scheduled`). */
  send(email: SendEmailParams, options: SendOptions = {}): Promise<SendEmailResponse> {
    return this.http.request({
      method: "POST",
      path: "/emails",
      body: email,
      idempotencyKey: options.idempotencyKey ?? newIdempotencyKey(),
    });
  }

  /**
   * `POST /v1/emails/batch`. Up to 100 emails; if one is refused, none are sent.
   * The batch counts as one request toward the workspace's requests per second limit.
   */
  batch(emails: SendEmailParams[], options: SendOptions = {}): Promise<BatchSendResponse> {
    return this.http.request({
      method: "POST",
      path: "/emails/batch",
      body: emails,
      idempotencyKey: options.idempotencyKey ?? newIdempotencyKey(),
    });
  }

  /** `GET /v1/emails/:id`, with body, recipients and event timeline. */
  get(id: string): Promise<EmailDetail> {
    return this.http.request({ method: "GET", path: `/emails/${encodeURIComponent(id)}` });
  }

  /** `GET /v1/emails`: one page, newest first. Use `listAll` to walk every page. */
  list(params: ListEmailsParams = {}): Promise<Page<EmailSummary>> {
    const { opened, clicked, ...rest } = params;
    // The API takes the engagement filters as "true" or "false".
    const query = { ...rest, opened: yesNo(opened), clicked: yesNo(clicked) };
    return this.http.request({ method: "GET", path: "/emails", query });
  }

  /** `GET /v1/emails/:id/opens`: one page of the email's opens, newest first. */
  opens(id: string, params: ListEngagementParams = {}): Promise<Page<EmailOpen>> {
    return this.http.request({ method: "GET", path: `/emails/${encodeURIComponent(id)}/opens`, query: { ...params } });
  }

  /** `GET /v1/emails/:id/clicks`: one page of the email's link clicks, newest first. */
  clicks(id: string, params: ListEngagementParams = {}): Promise<Page<EmailClick>> {
    return this.http.request({ method: "GET", path: `/emails/${encodeURIComponent(id)}/clicks`, query: { ...params } });
  }

  /**
   * Every email that matches the filters, newest first, fetching pages as you go.
   * `limit` sets the page size.
   *
   *   for await (const email of mail.emails.listAll({ status: "bounced" })) { ... }
   */
  async *listAll(params: ListEmailsParams = {}): AsyncGenerator<EmailSummary, void, undefined> {
    let cursor = params.cursor;
    do {
      const page = await this.list({ ...params, cursor });
      yield* page.data;
      cursor = page.next_cursor ?? undefined;
    } while (cursor !== undefined);
  }

  /**
   * `PATCH /v1/emails/:id`: moves an email that is still `scheduled` to a new send time
   * (in the future, at most 30 days ahead). Other statuses fail with `email_not_reschedulable`.
   */
  update(id: string, params: UpdateEmailParams): Promise<UpdateEmailResponse> {
    return this.http.request({ method: "PATCH", path: `/emails/${encodeURIComponent(id)}`, body: params });
  }

  /** Same as `update(id, { scheduled_at })`, and takes a `Date` too. */
  reschedule(id: string, scheduledAt: string | Date): Promise<UpdateEmailResponse> {
    const scheduled_at = scheduledAt instanceof Date ? scheduledAt.toISOString() : scheduledAt;
    return this.update(id, { scheduled_at });
  }

  /**
   * `DELETE /v1/emails/:id`: cancels an email that is still `scheduled`.
   *
   * If a try got no answer, it may have canceled the email anyway, and the retry then
   * fails with `email_not_cancelable`. In that case the email is fetched, and the call
   * succeeds when it is `canceled`.
   */
  cancel(id: string): Promise<CancelEmailResponse> {
    return this.http.request<CancelEmailResponse>({
      method: "DELETE",
      path: `/emails/${encodeURIComponent(id)}`,
      afterLostAnswer: async (err) => {
        if (err.code !== "email_not_cancelable") return undefined;
        // If this check fails too, the original error is the clearer one to throw.
        const email = await this.get(id).catch(() => null);
        return email?.status === "canceled" ? { id: email.id, status: "canceled" } : undefined;
      },
    });
  }
}

function yesNo(value: boolean | undefined): string | undefined {
  return value === undefined ? undefined : String(value);
}
