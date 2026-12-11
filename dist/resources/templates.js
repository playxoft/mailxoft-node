import { itemPath, paginate, remove } from "./common.js";
/** `/v1/templates`. Templates can be found by ID or slug. Needs a full access key. */
export class Templates {
    http;
    constructor(http) {
        this.http = http;
    }
    list(params = {}) {
        return this.http.request({ method: "GET", path: "/templates", query: { ...params } });
    }
    listAll(params = {}) {
        return paginate(params, (p) => this.list(p));
    }
    create(params) {
        return this.http.request({ method: "POST", path: "/templates", body: params });
    }
    /** By ID (`tpl_...`) or slug. */
    get(idOrSlug) {
        return this.http.request({ method: "GET", path: itemPath("templates", idOrSlug) });
    }
    /** A change to the subject, HTML, text or samples saves a new version. */
    update(idOrSlug, params) {
        return this.http.request({ method: "PATCH", path: itemPath("templates", idOrSlug), body: params });
    }
    delete(idOrSlug) {
        return remove(this.http, itemPath("templates", idOrSlug), idOrSlug);
    }
    /** Renders the current version like a send would, without sending. Safe to retry. */
    render(idOrSlug, params = {}) {
        return this.http.request({
            method: "POST",
            path: itemPath("templates", idOrSlug, "/render"),
            body: params,
            safeToRetry: true,
        });
    }
}
