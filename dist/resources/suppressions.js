import { itemPath, paginate, remove } from "./common.js";
/** `/v1/suppressions`: addresses the workspace never sends to. Needs a full access key. */
export class Suppressions {
    http;
    constructor(http) {
        this.http = http;
    }
    list(params = {}) {
        return this.http.request({ method: "GET", path: "/suppressions", query: { ...params } });
    }
    listAll(params = {}) {
        return paginate(params, (p) => this.list(p));
    }
    /** Up to 500 addresses, reason `manual`. Adding one twice changes nothing, so it is safe to retry. */
    add(params) {
        return this.http.request({ method: "POST", path: "/suppressions", body: params, safeToRetry: true });
    }
    /** By ID or email. `not_found` means the address is not suppressed. */
    get(idOrEmail) {
        return this.http.request({ method: "GET", path: itemPath("suppressions", idOrEmail) });
    }
    /** By ID or email: emails can go to it again. */
    remove(idOrEmail) {
        return remove(this.http, itemPath("suppressions", idOrEmail), idOrEmail);
    }
}
