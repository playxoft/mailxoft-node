import { itemPath, paginate, remove } from "./common.js";
/** `/v1/audiences`. List an audience's contacts with `contacts.list({ audience_id })`. Needs a full access key. */
export class Audiences {
    http;
    constructor(http) {
        this.http = http;
    }
    list(params = {}) {
        return this.http.request({ method: "GET", path: "/audiences", query: { ...params } });
    }
    listAll(params = {}) {
        return paginate(params, (p) => this.list(p));
    }
    create(params) {
        return this.http.request({ method: "POST", path: "/audiences", body: params });
    }
    get(id) {
        return this.http.request({ method: "GET", path: itemPath("audiences", id) });
    }
    update(id, params) {
        return this.http.request({ method: "PATCH", path: itemPath("audiences", id), body: params });
    }
    /** The contacts stay. */
    delete(id) {
        return remove(this.http, itemPath("audiences", id), id);
    }
    /** Adding a contact twice changes nothing, so this is safe to retry. */
    addContacts(id, params) {
        return this.http.request({
            method: "POST",
            path: itemPath("audiences", id, "/contacts"),
            body: params,
            safeToRetry: true,
        });
    }
    /** By contact ID or email. The contact itself stays. */
    removeContact(id, contactIdOrEmail) {
        return this.http.request({
            method: "DELETE",
            path: itemPath("audiences", id, `/contacts/${encodeURIComponent(contactIdOrEmail)}`),
        });
    }
}
