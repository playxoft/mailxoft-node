import type { HttpClient } from "../http.js";
import type { Page } from "../types.js";
import { type Deleted, type ListParams } from "./common.js";
export type BroadcastStatus = "draft" | "scheduled" | "sending" | "paused" | "sent" | "canceled" | "failed";
export type BroadcastStats = {
    recipients: number;
    pending: number;
    sent: number;
    delivered: number;
    bounced: number;
    complained: number;
    opened: number;
    clicked: number;
    unsubscribed: number;
    failed: number;
};
export type BroadcastSummary = {
    id: string;
    name: string;
    status: BroadcastStatus;
    audience_id: string | null;
    template_id: string | null;
    /** Empty until set. */
    from: string;
    reply_to: string[];
    subject: string;
    tracking: {
        opens: boolean;
        clicks: boolean;
    };
    /** Contacts it goes to: an estimate until sending starts. */
    recipients: number;
    scheduled_at: string | null;
    started_at: string | null;
    completed_at: string | null;
    error: string | null;
    created_at: string;
    updated_at: string;
};
export type Broadcast = BroadcastSummary & {
    html: string | null;
    text: string | null;
    stats: BroadcastStats;
};
type BroadcastTracking = {
    opens?: boolean;
    clicks?: boolean;
};
export type CreateBroadcastParams = {
    name: string;
    /** On a verified domain, e.g. `Acme <news@news.example.com>`. */
    from?: string;
    reply_to?: string[];
    subject?: string;
    audience_id?: string;
    /** A saved template to send instead of `html` and `text`. */
    template_id?: string;
    html?: string;
    text?: string;
    /** Both on unless turned off. */
    tracking?: BroadcastTracking;
};
/** Null clears a field. */
export type UpdateBroadcastParams = {
    name?: string;
    from?: string | null;
    reply_to?: string[] | null;
    subject?: string;
    audience_id?: string | null;
    template_id?: string | null;
    html?: string | null;
    text?: string | null;
    tracking?: BroadcastTracking;
};
export type SendBroadcastParams = {
    /** A future time (at most 30 days ahead) schedules it. */
    scheduled_at?: string;
};
export type SendBroadcastResponse = {
    id: string;
    status: "sending" | "scheduled";
    scheduled_at: string | null;
    recipients: number;
};
export type CancelBroadcastResponse = {
    id: string;
    status: "canceled";
    canceled_emails: number;
};
/** `/v1/broadcasts`. Needs a full access key. */
export declare class Broadcasts {
    private readonly http;
    constructor(http: HttpClient);
    list(params?: ListParams): Promise<Page<BroadcastSummary>>;
    listAll(params?: ListParams): AsyncGenerator<BroadcastSummary, void, undefined>;
    /** Saves a draft. Only the name is needed. */
    create(params: CreateBroadcastParams): Promise<Broadcast>;
    /** With its content and stats. */
    get(id: string): Promise<Broadcast>;
    /** Drafts, scheduled and paused broadcasts only. */
    update(id: string, params: UpdateBroadcastParams): Promise<Broadcast>;
    /** Drafts only. */
    delete(id: string): Promise<Deleted>;
    /**
     * Sends now, or schedules with `scheduled_at`; resumes a paused broadcast. Not retried:
     * a send whose answer was lost may have started. Check with `get` before sending again.
     */
    send(id: string, params?: SendBroadcastParams): Promise<SendBroadcastResponse>;
    /** Same as `send(id, { scheduled_at })`, and takes a `Date` too. */
    schedule(id: string, scheduledAt: string | Date): Promise<SendBroadcastResponse>;
    /** Stops a scheduled, sending or paused broadcast. */
    cancel(id: string): Promise<CancelBroadcastResponse>;
}
export {};
