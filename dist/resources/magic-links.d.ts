import { type HttpClient } from "../http.js";
import type { MagicLinkSendParams, MagicLinkSendResponse, MagicLinkVerifyParams, MagicLinkVerifyResponse, SendOptions } from "../types.js";
export declare class MagicLinks {
    private readonly http;
    constructor(http: HttpClient);
    /**
     * `POST /v1/magic-links/send`: emails a link to `redirect_url?token=<token>`. With a
     * test key (`mx_test_...`) the answer has `test_token`.
     */
    send(params: MagicLinkSendParams, options?: SendOptions): Promise<MagicLinkSendResponse>;
    /** `POST /v1/magic-links/verify`. A token works once; on success the answer has the `email`. */
    verify(params: MagicLinkVerifyParams): Promise<MagicLinkVerifyResponse>;
}
