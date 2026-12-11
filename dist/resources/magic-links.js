import { newIdempotencyKey } from "../http.js";
// A send always carries an idempotency key, so a retry never emails a second link.
// A verify is never retried: a retry could use up a link that already worked.
export class MagicLinks {
    http;
    constructor(http) {
        this.http = http;
    }
    /**
     * `POST /v1/magic-links/send`: emails a link to `redirect_url?token=<token>`. With a
     * test key (`mx_test_...`) the answer has `test_token`.
     */
    send(params, options = {}) {
        return this.http.request({
            method: "POST",
            path: "/magic-links/send",
            body: params,
            idempotencyKey: options.idempotencyKey ?? newIdempotencyKey(),
        });
    }
    /** `POST /v1/magic-links/verify`. A token works once; on success the answer has the `email`. */
    verify(params) {
        return this.http.request({ method: "POST", path: "/magic-links/verify", body: params });
    }
}
