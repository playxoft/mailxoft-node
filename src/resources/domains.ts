import type { HttpClient } from "../http.js";
import type { Page } from "../types.js";
import { itemPath, paginate, type Deleted, type ListParams } from "./common.js";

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
  dmarc: { found: boolean; record: string | null; parent: string | null };
  ses: { identity_status: string | null; dkim_status: string | null; mail_from_status: string | null };
  records: DomainRecord[];
};

export type CreateDomainParams = { name: string; purpose?: DomainPurpose };

type AutoDnsRecord = { type: "CNAME" | "MX" | "TXT"; name: string };

export type AutoDnsResult = {
  created: AutoDnsRecord[];
  skipped: Array<AutoDnsRecord & { reason: "exists" | "conflict" | "covered" }>;
  domain: Domain;
};

/** `note` is set when the Amazon SES identity could not be removed. */
export type DeleteDomainResponse = Deleted & { note?: string };

/** `/v1/domains`. Needs a full access key. */
export class Domains {
  constructor(private readonly http: HttpClient) {}

  /** One page, newest first. */
  list(params: ListParams = {}): Promise<Page<DomainSummary>> {
    return this.http.request({ method: "GET", path: "/domains", query: { ...params } });
  }

  /** Every domain, fetching pages as you go. */
  listAll(params: ListParams = {}): AsyncGenerator<DomainSummary, void, undefined> {
    return paginate(params, (p) => this.list(p));
  }

  /** Adds a domain and answers with the DNS records to add. */
  create(params: CreateDomainParams): Promise<Domain> {
    return this.http.request({ method: "POST", path: "/domains", body: params });
  }

  get(id: string): Promise<Domain> {
    return this.http.request({ method: "GET", path: itemPath("domains", id) });
  }

  /** Checks the domain now (Amazon SES and DNS). Safe to retry. */
  verify(id: string): Promise<Domain> {
    return this.http.request({ method: "POST", path: itemPath("domains", id, "/verify"), safeToRetry: true });
  }

  /** Adds the DNS records to the domain's Cloudflare zone, when the instance manages it. */
  autoDns(id: string): Promise<AutoDnsResult> {
    return this.http.request({ method: "POST", path: itemPath("domains", id, "/auto-dns") });
  }

  delete(id: string): Promise<DeleteDomainResponse> {
    return this.http.request<DeleteDomainResponse>({
      method: "DELETE",
      path: itemPath("domains", id),
      afterLostAnswer: async (err) => (err.code === "not_found" ? { id, deleted: true } : undefined),
    });
  }
}
