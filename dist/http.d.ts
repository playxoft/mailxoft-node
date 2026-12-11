import { MailxoftError } from "./errors.js";
export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;
/** `apiKey` and `baseUrl` are already checked and normalized (see config.ts). */
export type HttpClientOptions = {
    apiKey: string;
    baseUrl: string;
    fetch?: FetchLike;
    timeoutMs?: number;
    maxRetries?: number;
};
export type HttpRequest<T = unknown> = {
    method: "GET" | "POST" | "PATCH" | "DELETE";
    path: string;
    query?: Record<string, string | number | undefined>;
    body?: unknown;
    idempotencyKey?: string;
    /** A POST that changes nothing on the server, so it is safe to retry without a key. */
    safeToRetry?: boolean;
    /**
     * Called when the call is about to fail after an earlier try got no answer (timeout or
     * network error), so that try may have done the work. Return the result to use instead
     * of the error, or undefined to throw it.
     */
    afterLostAnswer?: (err: MailxoftError) => Promise<T | undefined>;
};
/** A random key, so the SDK's own retries of a send never send twice. */
export declare function newIdempotencyKey(): string;
export declare class HttpClient {
    private readonly apiKey;
    private readonly baseUrl;
    private readonly fetch;
    private readonly timeoutMs;
    private readonly maxRetries;
    constructor(options: HttpClientOptions);
    /**
     * Sends one API call and retries it when that is safe (see `retryDelay`).
     *
     * A keyed request whose answer was lost (timeout or network error) may still be running
     * on the server, which then answers a retry with `409 idempotency_conflict` ("still
     * running"). That retry is tried again with backoff, up to MAX_STILL_RUNNING_RETRIES
     * times on top of `maxRetries`, until the server returns the stored answer of the
     * first try. Then it throws that 409.
     */
    request<T>(req: HttpRequest<T>): Promise<T>;
    private url;
    /** One HTTP call. Resolves with the parsed JSON or throws a MailxoftError. */
    private attempt;
}
