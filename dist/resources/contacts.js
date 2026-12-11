import { itemPath, paginate, remove } from "./common.js";
/** `/v1/contacts`. Contacts can be found by ID or email. Needs a full access key. */
export class Contacts {
    http;
    constructor(http) {
        this.http = http;
    }
    list(params = {}) {
        return this.http.request({ method: "GET", path: "/contacts", query: { ...params } });
    }
    listAll(params = {}) {
        return paginate(params, (p) => this.list(p));
    }
    /**
     * Creates the contact, or updates the one with the same email (names sent are filled
     * in, fields are merged). The same call twice gives the same contact, so it is safe to retry.
     */
    create(params) {
        return this.http.request({ method: "POST", path: "/contacts", body: params, safeToRetry: true });
    }
    /** Like `create` for up to 500 contacts. */
    bulk(params) {
        return this.http.request({ method: "POST", path: "/contacts/bulk", body: params });
    }
    /** By ID (`con_...`) or email. */
    get(idOrEmail) {
        return this.http.request({ method: "GET", path: itemPath("contacts", idOrEmail) });
    }
    update(idOrEmail, params) {
        return this.http.request({ method: "PATCH", path: itemPath("contacts", idOrEmail), body: params });
    }
    delete(idOrEmail) {
        return remove(this.http, itemPath("contacts", idOrEmail), idOrEmail);
    }
    /** From the workspace, or one audience. Safe to retry. */
    unsubscribe(idOrEmail, params = {}) {
        return this.http.request({
            method: "POST",
            path: itemPath("contacts", idOrEmail, "/unsubscribe"),
            body: params,
            safeToRetry: true,
        });
    }
    /** Undoes an unsubscribe. Only when the person asked for it. Safe to retry. */
    resubscribe(idOrEmail, params = {}) {
        return this.http.request({
            method: "POST",
            path: itemPath("contacts", idOrEmail, "/resubscribe"),
            body: params,
            safeToRetry: true,
        });
    }
}
