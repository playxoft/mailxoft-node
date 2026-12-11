import { itemPath, paginate, remove } from "./common.js";
/** `/v1/webhooks`: the endpoints that get events. Needs a full access key. */
export class WebhookEndpoints {
    http;
    constructor(http) {
        this.http = http;
    }
    list(params = {}) {
        return this.http.request({ method: "GET", path: "/webhooks", query: { ...params } });
    }
    listAll(params = {}) {
        return paginate(params, (p) => this.list(p));
    }
    /** Answers with the signing secret, shown only this once. */
    create(params) {
        return this.http.request({ method: "POST", path: "/webhooks", body: params });
    }
    get(id) {
        return this.http.request({ method: "GET", path: itemPath("webhooks", id) });
    }
    update(id, params) {
        return this.http.request({ method: "PATCH", path: itemPath("webhooks", id), body: params });
    }
    delete(id) {
        return remove(this.http, itemPath("webhooks", id), id);
    }
    /** The old secret stops working at once. */
    rotateSecret(id) {
        return this.http.request({ method: "POST", path: itemPath("webhooks", id, "/rotate-secret") });
    }
    /** Sends one test event now and reports how it went. */
    test(id) {
        return this.http.request({ method: "POST", path: itemPath("webhooks", id, "/test") });
    }
    /** One page of the endpoint's deliveries, newest first. */
    deliveries(id, params = {}) {
        return this.http.request({ method: "GET", path: itemPath("webhooks", id, "/deliveries"), query: { ...params } });
    }
    /** With the payload and the start of the endpoint's answer. */
    delivery(id, deliveryId) {
        return this.http.request({ method: "GET", path: itemPath("webhooks", id, `/deliveries/${encodeURIComponent(deliveryId)}`) });
    }
    /** Queues the same payload again (same event ID). */
    retryDelivery(id, deliveryId) {
        return this.http.request({
            method: "POST",
            path: itemPath("webhooks", id, `/deliveries/${encodeURIComponent(deliveryId)}/retry`),
        });
    }
}
