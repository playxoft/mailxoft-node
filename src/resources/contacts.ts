import type { HttpClient } from "../http.js";
import type { Page } from "../types.js";
import { itemPath, paginate, remove, type Deleted, type ListParams } from "./common.js";

export type Contact = {
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  /** Custom fields, usable as {{variables}} in broadcasts. */
  fields: Record<string, string>;
  /** False after an unsubscribe from every email of the workspace. */
  subscribed: boolean;
  unsubscribed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ContactDetail = Contact & {
  /** The audiences the contact is in. `subscribed` is false after leaving one. */
  audiences: Array<{ id: string; name: string; subscribed: boolean }>;
};

export type ListContactsParams = ListParams & {
  audience_id?: string;
  /** `subscribed`: would get a broadcast (to the audience, when `audience_id` is given). */
  status?: "all" | "subscribed" | "unsubscribed";
  /** Search the email, first name and last name. */
  q?: string;
};

export type ContactParams = {
  email: string;
  first_name?: string | null;
  last_name?: string | null;
  /** Up to 50. Keys use letters, numbers and underscores. */
  fields?: Record<string, string>;
};

export type CreateContactParams = ContactParams & { audience_ids?: string[] };

export type UpdateContactParams = {
  first_name?: string | null;
  last_name?: string | null;
  /** Replaces all custom fields. Null removes them. */
  fields?: Record<string, string> | null;
};

export type BulkContactsParams = {
  /** Up to 500 (and 1 MB) per call. */
  contacts: ContactParams[];
  audience_id?: string;
  /** Default `update`: fill in names and merge fields. `skip` leaves existing contacts alone. */
  on_duplicate?: "update" | "skip";
};

export type BulkContactsResponse = { created: number; updated: number; skipped: number };

/** Only this audience; leave it out for every email of the workspace. */
export type ContactSubscriptionParams = { audience_id?: string };

/** `/v1/contacts`. Contacts can be found by ID or email. Needs a full access key. */
export class Contacts {
  constructor(private readonly http: HttpClient) {}

  list(params: ListContactsParams = {}): Promise<Page<Contact>> {
    return this.http.request({ method: "GET", path: "/contacts", query: { ...params } });
  }

  listAll(params: ListContactsParams = {}): AsyncGenerator<Contact, void, undefined> {
    return paginate(params, (p) => this.list(p));
  }

  /**
   * Creates the contact, or updates the one with the same email (names sent are filled
   * in, fields are merged). The same call twice gives the same contact, so it is safe to retry.
   */
  create(params: CreateContactParams): Promise<ContactDetail> {
    return this.http.request({ method: "POST", path: "/contacts", body: params, safeToRetry: true });
  }

  /** Like `create` for up to 500 contacts. */
  bulk(params: BulkContactsParams): Promise<BulkContactsResponse> {
    return this.http.request({ method: "POST", path: "/contacts/bulk", body: params });
  }

  /** By ID (`con_...`) or email. */
  get(idOrEmail: string): Promise<ContactDetail> {
    return this.http.request({ method: "GET", path: itemPath("contacts", idOrEmail) });
  }

  update(idOrEmail: string, params: UpdateContactParams): Promise<ContactDetail> {
    return this.http.request({ method: "PATCH", path: itemPath("contacts", idOrEmail), body: params });
  }

  delete(idOrEmail: string): Promise<Deleted> {
    return remove(this.http, itemPath("contacts", idOrEmail), idOrEmail);
  }

  /** From the workspace, or one audience. Safe to retry. */
  unsubscribe(idOrEmail: string, params: ContactSubscriptionParams = {}): Promise<ContactDetail> {
    return this.http.request({
      method: "POST",
      path: itemPath("contacts", idOrEmail, "/unsubscribe"),
      body: params,
      safeToRetry: true,
    });
  }

  /** Undoes an unsubscribe. Only when the person asked for it. Safe to retry. */
  resubscribe(idOrEmail: string, params: ContactSubscriptionParams = {}): Promise<ContactDetail> {
    return this.http.request({
      method: "POST",
      path: itemPath("contacts", idOrEmail, "/resubscribe"),
      body: params,
      safeToRetry: true,
    });
  }
}
