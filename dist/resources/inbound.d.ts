import type { HttpClient } from "../http.js";
import type { Page } from "../types.js";
import { type Deleted, type ListParams } from "./common.js";
export type InboundAddress = {
    id: string;
    /** e.g. `support@inbound.example.com`, or `*@inbound.example.com`. */
    address: string;
    domain: string;
    description: string | null;
    forward_to: string | null;
    /** True once the owner of `forward_to` confirmed it. Mail received through Amazon SES is only forwarded after that. */
    forward_to_confirmed: boolean;
    enabled: boolean;
    created_at: string;
    updated_at: string;
};
export type CreateInboundAddressParams = {
    address: string;
    description?: string | null;
    forward_to?: string | null;
    enabled?: boolean;
};
export type UpdateInboundAddressParams = {
    description?: string | null;
    /** Null turns forwarding off. */
    forward_to?: string | null;
    enabled?: boolean;
};
export type InboundEmailSummary = {
    id: string;
    address_id: string | null;
    from: string;
    to: string[];
    subject: string | null;
    attachment_count: number;
    size: number;
    read: boolean;
    received_at: string;
};
export type InboundEmail = InboundEmailSummary & {
    cc: string[];
    reply_to: string | null;
    message_id: string | null;
    in_reply_to: string | null;
    text: string | null;
    /** Null when over 50 KB: download it from `html_url`. */
    html: string | null;
    html_url: string | null;
    /** The whole message (.eml). */
    raw_url: string | null;
    attachments: Array<{
        filename: string;
        content_type: string;
        size: number;
        url: string | null;
    }>;
    /** The links work until then (one hour). */
    links_expire_at: string;
    body_deleted: boolean;
    read_at: string | null;
    forwarded_at: string | null;
};
export type ListInboundEmailsParams = ListParams & {
    address_id?: string;
    /** `true`: only unread. `false`: only read. */
    unread?: boolean;
    /** Search the sender and subject. */
    q?: string;
};
export type MarkedInboundEmailRead = {
    id: string;
    read_at: string;
};
/** `/v1/inbound/addresses` */
export declare class InboundAddresses {
    private readonly http;
    constructor(http: HttpClient);
    list(params?: ListParams): Promise<Page<InboundAddress>>;
    listAll(params?: ListParams): AsyncGenerator<InboundAddress, void, undefined>;
    create(params: CreateInboundAddressParams): Promise<InboundAddress>;
    get(id: string): Promise<InboundAddress>;
    update(id: string, params: UpdateInboundAddressParams): Promise<InboundAddress>;
    delete(id: string): Promise<Deleted>;
}
/** `/v1/inbound/emails` */
export declare class InboundEmails {
    private readonly http;
    constructor(http: HttpClient);
    list(params?: ListInboundEmailsParams): Promise<Page<InboundEmailSummary>>;
    listAll(params?: ListInboundEmailsParams): AsyncGenerator<InboundEmailSummary, void, undefined>;
    /** With signed download links (valid for one hour). Does not mark it read. */
    get(id: string): Promise<InboundEmail>;
    markRead(id: string): Promise<MarkedInboundEmailRead>;
}
/** Receiving email. Needs a full access key. */
export declare class Inbound {
    readonly addresses: InboundAddresses;
    readonly emails: InboundEmails;
    constructor(http: HttpClient);
}
