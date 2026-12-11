import type { HttpClient } from "../http.js";
import type { Page } from "../types.js";
import { itemPath, paginate, remove, type Deleted, type ListParams } from "./common.js";

export type Audience = {
  id: string;
  name: string;
  description: string | null;
  contact_count: number;
  /** Subscribed to the audience and to the workspace. */
  subscribed_count: number;
  created_at: string;
  updated_at: string;
};

export type CreateAudienceParams = { name: string; description?: string | null };
export type UpdateAudienceParams = { name?: string; description?: string | null };

/** Up to 500 in all. Emails that are not contacts yet become contacts. */
export type AddAudienceContactsParams = { contact_ids?: string[]; emails?: string[] };
export type AddAudienceContactsResponse = { added: number; created: number };
export type RemoveAudienceContactResponse = { audience_id: string; contact_id: string; removed: boolean };

/** `/v1/audiences`. List an audience's contacts with `contacts.list({ audience_id })`. Needs a full access key. */
export class Audiences {
  constructor(private readonly http: HttpClient) {}

  list(params: ListParams = {}): Promise<Page<Audience>> {
    return this.http.request({ method: "GET", path: "/audiences", query: { ...params } });
  }

  listAll(params: ListParams = {}): AsyncGenerator<Audience, void, undefined> {
    return paginate(params, (p) => this.list(p));
  }

  create(params: CreateAudienceParams): Promise<Audience> {
    return this.http.request({ method: "POST", path: "/audiences", body: params });
  }

  get(id: string): Promise<Audience> {
    return this.http.request({ method: "GET", path: itemPath("audiences", id) });
  }

  update(id: string, params: UpdateAudienceParams): Promise<Audience> {
    return this.http.request({ method: "PATCH", path: itemPath("audiences", id), body: params });
  }

  /** The contacts stay. */
  delete(id: string): Promise<Deleted> {
    return remove(this.http, itemPath("audiences", id), id);
  }

  /** Adding a contact twice changes nothing, so this is safe to retry. */
  addContacts(id: string, params: AddAudienceContactsParams): Promise<AddAudienceContactsResponse> {
    return this.http.request({
      method: "POST",
      path: itemPath("audiences", id, "/contacts"),
      body: params,
      safeToRetry: true,
    });
  }

  /** By contact ID or email. The contact itself stays. */
  removeContact(id: string, contactIdOrEmail: string): Promise<RemoveAudienceContactResponse> {
    return this.http.request({
      method: "DELETE",
      path: itemPath("audiences", id, `/contacts/${encodeURIComponent(contactIdOrEmail)}`),
    });
  }
}
