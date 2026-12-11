import type { HttpClient } from "../http.js";
import type { AnalyticsParams, AnalyticsResponse } from "../types.js";
export declare class Analytics {
    private readonly http;
    constructor(http: HttpClient);
    /**
     * `GET /v1/analytics`: sent, delivered, bounced and complained recipients, and opens
     * and clicks (unique and total) with rates, for a range of UTC days (at most 90).
     */
    get(params?: AnalyticsParams): Promise<AnalyticsResponse>;
}
