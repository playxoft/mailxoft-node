import { type HttpClient } from "../http.js";
import type { OtpSendParams, OtpSendResponse, OtpVerifyParams, OtpVerifyResponse, SendOptions } from "../types.js";
export declare class Otp {
    private readonly http;
    constructor(http: HttpClient);
    /**
     * `POST /v1/otp/send`: emails a one-time code. With a test key (`mx_test_...`) the
     * answer has `test_code`.
     */
    send(params: OtpSendParams, options?: SendOptions): Promise<OtpSendResponse>;
    /** `POST /v1/otp/verify`. A code works once; `reason` says why one did not. */
    verify(params: OtpVerifyParams): Promise<OtpVerifyResponse>;
    /** Shortcut for `(await otp.verify(params)).valid`. */
    isValid(params: OtpVerifyParams): Promise<boolean>;
}
