import { newIdempotencyKey, type HttpClient } from "../http.js";
import type { OtpSendParams, OtpSendResponse, OtpVerifyParams, OtpVerifyResponse, SendOptions } from "../types.js";

// A send always carries an idempotency key, so a retry never emails a second code.
// A verify is never retried: a retry could use up a code that already worked.
export class Otp {
  constructor(private readonly http: HttpClient) {}

  /**
   * `POST /v1/otp/send`: emails a one-time code. With a test key (`mx_test_...`) the
   * answer has `test_code`.
   */
  send(params: OtpSendParams, options: SendOptions = {}): Promise<OtpSendResponse> {
    return this.http.request({
      method: "POST",
      path: "/otp/send",
      body: params,
      idempotencyKey: options.idempotencyKey ?? newIdempotencyKey(),
    });
  }

  /** `POST /v1/otp/verify`. A code works once; `reason` says why one did not. */
  verify(params: OtpVerifyParams): Promise<OtpVerifyResponse> {
    return this.http.request({ method: "POST", path: "/otp/verify", body: params });
  }

  /** Shortcut for `(await otp.verify(params)).valid`. */
  async isValid(params: OtpVerifyParams): Promise<boolean> {
    return (await this.verify(params)).valid;
  }
}
