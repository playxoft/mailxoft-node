import { itemPath, paginate } from "./common.js";
/** `/v1/domains`. Needs a full access key. */
export class Domains {
    http;
    constructor(http) {
        this.http = http;
    }
    /** One page, newest first. */
    list(params = {}) {
        return this.http.request({ method: "GET", path: "/domains", query: { ...params } });
    }
    /** Every domain, fetching pages as you go. */
    listAll(params = {}) {
        return paginate(params, (p) => this.list(p));
    }
    /** Adds a domain and answers with the DNS records to add. */
    create(params) {
        return this.http.request({ method: "POST", path: "/domains", body: params });
    }
    get(id) {
        return this.http.request({ method: "GET", path: itemPath("domains", id) });
    }
    /** Checks the domain now (Amazon SES and DNS). Safe to retry. */
    verify(id) {
        return this.http.request({ method: "POST", path: itemPath("domains", id, "/verify"), safeToRetry: true });
    }
    /** Adds the DNS records to the domain's Cloudflare zone, when the instance manages it. */
    autoDns(id) {
        return this.http.request({ method: "POST", path: itemPath("domains", id, "/auto-dns") });
    }
    delete(id) {
        return this.http.request({
            method: "DELETE",
            path: itemPath("domains", id),
            afterLostAnswer: async (err) => (err.code === "not_found" ? { id, deleted: true } : undefined),
        });
    }
}
