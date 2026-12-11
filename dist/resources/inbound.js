import { itemPath, paginate, remove, toQuery } from "./common.js";
/** `/v1/inbound/addresses` */
export class InboundAddresses {
    http;
    constructor(http) {
        this.http = http;
    }
    list(params = {}) {
        return this.http.request({ method: "GET", path: "/inbound/addresses", query: { ...params } });
    }
    listAll(params = {}) {
        return paginate(params, (p) => this.list(p));
    }
    create(params) {
        return this.http.request({ method: "POST", path: "/inbound/addresses", body: params });
    }
    get(id) {
        return this.http.request({ method: "GET", path: itemPath("inbound/addresses", id) });
    }
    update(id, params) {
        return this.http.request({ method: "PATCH", path: itemPath("inbound/addresses", id), body: params });
    }
    delete(id) {
        return remove(this.http, itemPath("inbound/addresses", id), id);
    }
}
/** `/v1/inbound/emails` */
export class InboundEmails {
    http;
    constructor(http) {
        this.http = http;
    }
    list(params = {}) {
        return this.http.request({ method: "GET", path: "/inbound/emails", query: toQuery(params) });
    }
    listAll(params = {}) {
        return paginate(params, (p) => this.list(p));
    }
    /** With signed download links (valid for one hour). Does not mark it read. */
    get(id) {
        return this.http.request({ method: "GET", path: itemPath("inbound/emails", id) });
    }
    markRead(id) {
        return this.http.request({ method: "POST", path: itemPath("inbound/emails", id, "/read"), safeToRetry: true });
    }
}
/** Receiving email. Needs a full access key. */
export class Inbound {
    addresses;
    emails;
    constructor(http) {
        this.addresses = new InboundAddresses(http);
        this.emails = new InboundEmails(http);
    }
}
