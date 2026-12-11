import { newIdempotencyKey } from "../http.js";
// A send always carries an idempotency key, so a retry never emails a second code.
// A verify is never retried: a retry could use up a code that already worked.
export class Otp {
    http;
    constructor(http) {
        this.http = http;
    }
    /**
     * `POST /v1/otp/send`: emails a one-time code. With a test key (`mx_test_...`) the
     * answer has `test_code`.
     */
    send(params, options = {}) {
        return this.http.request({
            method: "POST",
            path: "/otp/send",
            body: params,
            idempotencyKey: options.idempotencyKey ?? newIdempotencyKey(),
        });
    }
    /** `POST /v1/otp/verify`. A code works once; `reason` says why one did not. */
    verify(params) {
        return this.http.request({ method: "POST", path: "/otp/verify", body: params });
    }
    /** Shortcut for `(await otp.verify(params)).valid`. */
    async isValid(params) {
        return (await this.verify(params)).valid;
    }
}
