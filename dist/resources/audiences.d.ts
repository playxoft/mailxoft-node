import type { HttpClient } from "../http.js";
import type { Page } from "../types.js";
import { type Deleted, type ListParams } from "./common.js";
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
export type CreateAudienceParams = {
    name: string;
    description?: string | null;
};
export type UpdateAudienceParams = {
    name?: string;
    description?: string | null;
};
/** Up to 500 in all. Emails that are not contacts yet become contacts. */
export type AddAudienceContactsParams = {
    contact_ids?: string[];
    emails?: string[];
};
export type AddAudienceContactsResponse = {
    added: number;
    created: number;
};
export type RemoveAudienceContactResponse = {
    audience_id: string;
    contact_id: string;
    removed: boolean;
};
/** `/v1/audiences`. List an audience's contacts with `contacts.list({ audience_id })`. Needs a full access key. */
export declare class Audiences {
    private readonly http;
    constructor(http: HttpClient);
    list(params?: ListParams): Promise<Page<Audience>>;
    listAll(params?: ListParams): AsyncGenerator<Audience, void, undefined>;
    create(params: CreateAudienceParams): Promise<Audience>;
    get(id: string): Promise<Audience>;
    update(id: string, params: UpdateAudienceParams): Promise<Audience>;
    /** The contacts stay. */
    delete(id: string): Promise<Deleted>;
    /** Adding a contact twice changes nothing, so this is safe to retry. */
    addContacts(id: string, params: AddAudienceContactsParams): Promise<AddAudienceContactsResponse>;
    /** By contact ID or email. The contact itself stays. */
    removeContact(id: string, contactIdOrEmail: string): Promise<RemoveAudienceContactResponse>;
}
