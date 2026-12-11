export class Analytics {
    http;
    constructor(http) {
        this.http = http;
    }
    /**
     * `GET /v1/analytics`: sent, delivered, bounced and complained recipients, and opens
     * and clicks (unique and total) with rates, for a range of UTC days (at most 90).
     */
    get(params = {}) {
        const { groupBy, ...rest } = params;
        return this.http.request({ method: "GET", path: "/analytics", query: { ...rest, group_by: groupBy } });
    }
}
