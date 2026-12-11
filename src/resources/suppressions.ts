import type { HttpClient } from "../http.js";
import type { Page } from "../types.js";
import { itemPath, paginate, remove, type Deleted, type ListParams } from "./common.js";

export type SuppressionReason = "hard_bounce" | "complaint" | "unsubscribe" | "manual";

export type Suppression = {
  id: string;
  email: string;
  reason: SuppressionReason;
  /** The email that bounced or got the complaint, when known. */
  email_id: string | null;
  note: string | null;
  created_at: string;
};

export type ListSuppressionsParams = ListParams & {
  reason?: SuppressionReason;
  /** Only addresses that contain this text. */
  q?: string;
};

export type AddSuppressionsParams = { emails: string[]; note?: string };
export type AddSuppressionsResponse = { added: number; skipped: number };

/** `/v1/suppressions`: addresses the workspace never sends to. Needs a full access key. */
export class Suppressions {
  constructor(private readonly http: HttpClient) {}

  list(params: ListSuppressionsParams = {}): Promise<Page<Suppression>> {
    return this.http.request({ method: "GET", path: "/suppressions", query: { ...params } });
  }

  listAll(params: ListSuppressionsParams = {}): AsyncGenerator<Suppression, void, undefined> {
    return paginate(params, (p) => this.list(p));
  }

  /** Up to 500 addresses, reason `manual`. Adding one twice changes nothing, so it is safe to retry. */
  add(params: AddSuppressionsParams): Promise<AddSuppressionsResponse> {
    return this.http.request({ method: "POST", path: "/suppressions", body: params, safeToRetry: true });
  }

  /** By ID or email. `not_found` means the address is not suppressed. */
  get(idOrEmail: string): Promise<Suppression> {
    return this.http.request({ method: "GET", path: itemPath("suppressions", idOrEmail) });
  }

  /** By ID or email: emails can go to it again. */
  remove(idOrEmail: string): Promise<Deleted> {
    return remove(this.http, itemPath("suppressions", idOrEmail), idOrEmail);
  }
}
