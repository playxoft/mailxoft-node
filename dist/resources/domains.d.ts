import type { HttpClient } from "../http.js";
import type { Page } from "../types.js";
import { type Deleted, type ListParams } from "./common.js";
export type DomainPurpose = "sending" | "broadcast";
export type DomainStatus = "pending" | "verified" | "failed" | "temporary_failure";
export type DomainRecord = {
    purpose: "dkim" | "mail_from_mx" | "mail_from_spf" | "dmarc";
    type: "CNAME" | "MX" | "TXT";
    /** Full name, e.g. `abc123._domainkey.example.com`. */
    name: string;
    value: string;
    /** MX only. */
    priority: number | null;
    /** False for DMARC: recommended, not needed to send. */
    required: boolean;
    status: "pending" | "found" | "missing" | "mismatch" | "covered";
    last_checked_at: string | null;
};
export type DomainSummary = {
    id: string;
    name: string;
    purpose: DomainPurpose;
    /** Only `verified` domains can send. */
    status: DomainStatus;
    created_at: string;
    last_checked_at: string | null;
    verified_at: string | null;
};
export type Domain = DomainSummary & {
    mail_from_domain: string;
    dmarc: {
        found: boolean;
        record: string | null;
        parent: string | null;
    };
    ses: {
        identity_status: string | null;
        dkim_status: string | null;
        mail_from_status: string | null;
    };
    records: DomainRecord[];
};
export type CreateDomainParams = {
    name: string;
    purpose?: DomainPurpose;
};
type AutoDnsRecord = {
    type: "CNAME" | "MX" | "TXT";
    name: string;
};
export type AutoDnsResult = {
    created: AutoDnsRecord[];
    skipped: Array<AutoDnsRecord & {
        reason: "exists" | "conflict" | "covered";
    }>;
    domain: Domain;
};
/** `note` is set when the Amazon SES identity could not be removed. */
export type DeleteDomainResponse = Deleted & {
    note?: string;
};
/** `/v1/domains`. Needs a full access key. */
export declare class Domains {
    private readonly http;
    constructor(http: HttpClient);
    /** One page, newest first. */
    list(params?: ListParams): Promise<Page<DomainSummary>>;
    /** Every domain, fetching pages as you go. */
    listAll(params?: ListParams): AsyncGenerator<DomainSummary, void, undefined>;
    /** Adds a domain and answers with the DNS records to add. */
    create(params: CreateDomainParams): Promise<Domain>;
    get(id: string): Promise<Domain>;
    /** Checks the domain now (Amazon SES and DNS). Safe to retry. */
    verify(id: string): Promise<Domain>;
    /** Adds the DNS records to the domain's Cloudflare zone, when the instance manages it. */
    autoDns(id: string): Promise<AutoDnsResult>;
    delete(id: string): Promise<DeleteDomainResponse>;
}
export {};
