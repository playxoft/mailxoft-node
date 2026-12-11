import { itemPath, paginate, remove } from "./common.js";
/** `/v1/broadcasts`. Needs a full access key. */
export class Broadcasts {
    http;
    constructor(http) {
        this.http = http;
    }
    list(params = {}) {
        return this.http.request({ method: "GET", path: "/broadcasts", query: { ...params } });
    }
    listAll(params = {}) {
        return paginate(params, (p) => this.list(p));
    }
    /** Saves a draft. Only the name is needed. */
    create(params) {
        return this.http.request({ method: "POST", path: "/broadcasts", body: params });
    }
    /** With its content and stats. */
    get(id) {
        return this.http.request({ method: "GET", path: itemPath("broadcasts", id) });
    }
    /** Drafts, scheduled and paused broadcasts only. */
    update(id, params) {
        return this.http.request({ method: "PATCH", path: itemPath("broadcasts", id), body: params });
    }
    /** Drafts only. */
    delete(id) {
        return remove(this.http, itemPath("broadcasts", id), id);
    }
    /**
     * Sends now, or schedules with `scheduled_at`; resumes a paused broadcast. Not retried:
     * a send whose answer was lost may have started. Check with `get` before sending again.
     */
    send(id, params = {}) {
        return this.http.request({ method: "POST", path: itemPath("broadcasts", id, "/send"), body: params });
    }
    /** Same as `send(id, { scheduled_at })`, and takes a `Date` too. */
    schedule(id, scheduledAt) {
        const scheduled_at = scheduledAt instanceof Date ? scheduledAt.toISOString() : scheduledAt;
        return this.send(id, { scheduled_at });
    }
    /** Stops a scheduled, sending or paused broadcast. */
    cancel(id) {
        return this.http.request({ method: "POST", path: itemPath("broadcasts", id, "/cancel") });
    }
}
