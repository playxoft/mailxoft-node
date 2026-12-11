import { MailxoftError, type ApiErrorCode } from "./errors.js";
import { VERSION } from "./version.js";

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

const DEFAULT_TIMEOUT_MS = 30_000;
const DEFAULT_MAX_RETRIES = 2;
/** A `Retry-After` longer than this (e.g. a daily quota) is not waited for. */
const MAX_RETRY_AFTER_SECONDS = 60;
const BASE_DELAY_MS = 500;
const MAX_DELAY_MS = 8_000;
/**
 * How many times a keyed request is tried again while the server says the same key is
 * "still running" (about a minute of waiting in all). See `request`.
 */
const MAX_STILL_RUNNING_RETRIES = 10;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** A random key, so the SDK's own retries of a send never send twice. */
export function newIdempotencyKey(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") return globalThis.crypto.randomUUID();
  // Uniqueness is all a key needs, so Math.random is enough where Web Crypto is missing.
  return `sdk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
}

export class HttpClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly fetch: FetchLike;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;

  constructor(options: HttpClientOptions) {
    if (!options.fetch && typeof globalThis.fetch !== "function") {
      throw new Error("Mailxoft: no global fetch found. Pass `fetch` in the options.");
    }
    this.apiKey = options.apiKey;
    this.baseUrl = options.baseUrl;
    // Called as a plain function: some runtimes refuse `fetch` called as a method of another object.
    this.fetch = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
  }

  /**
   * Sends one API call and retries it when that is safe (see `retryDelay`).
   *
   * A keyed request whose answer was lost (timeout or network error) may still be running
   * on the server, which then answers a retry with `409 idempotency_conflict` ("still
   * running"). That retry is tried again with backoff, up to MAX_STILL_RUNNING_RETRIES
   * times on top of `maxRetries`, until the server returns the stored answer of the
   * first try. Then it throws that 409.
   */
  async request<T>(req: HttpRequest<T>): Promise<T> {
    const url = this.url(req.path, req.query);
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.apiKey}`,
      Accept: "application/json",
      "User-Agent": `mailxoft-node/${VERSION}`,
    };
    if (req.body !== undefined) headers["Content-Type"] = "application/json";
    if (req.idempotencyKey !== undefined) headers["Idempotency-Key"] = req.idempotencyKey;
    const init: RequestInit = {
      method: req.method,
      headers,
      body: req.body === undefined ? undefined : JSON.stringify(req.body),
    };

    // A POST without an idempotency key might run twice, so it is only sent once.
    const retriesAllowed = req.method !== "POST" || req.idempotencyKey !== undefined || req.safeToRetry === true;
    let retries = 0;
    let stillRunningRetries = 0;
    // True once a try got no answer: the server may have done the work anyway.
    let lostAnswer = false;

    for (;;) {
      try {
        return (await this.attempt(url, init)) as T;
      } catch (err) {
        if (!(err instanceof MailxoftError)) throw err;
        if (err.status === 0) lostAnswer = true;

        let delay: number | null = null;
        if (lostAnswer && req.idempotencyKey !== undefined && isStillRunning(err)) {
          if (stillRunningRetries < MAX_STILL_RUNNING_RETRIES) delay = backoffDelay(stillRunningRetries++);
        } else if (retriesAllowed && retries < this.maxRetries) {
          delay = retryDelay(err, retries++);
        }
        if (delay !== null) {
          await sleep(delay);
          continue;
        }

        if (lostAnswer && req.afterLostAnswer) {
          const recovered = await req.afterLostAnswer(err);
          if (recovered !== undefined) return recovered;
        }
        throw err;
      }
    }
  }

  private url(path: string, query: HttpRequest["query"]): string {
    const params = new URLSearchParams();
    for (const [name, value] of Object.entries(query ?? {})) {
      if (value !== undefined) params.set(name, String(value));
    }
    const search = params.toString();
    return `${this.baseUrl}/v1${path}${search ? `?${search}` : ""}`;
  }

  /** One HTTP call. Resolves with the parsed JSON or throws a MailxoftError. */
  private async attempt(url: string, init: RequestInit): Promise<unknown> {
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, this.timeoutMs);

    let response: Response;
    let text: string;
    try {
      response = await this.fetch(url, { ...init, signal: controller.signal });
      text = await response.text();
    } catch (err) {
      if (timedOut) {
        throw new MailxoftError({
          status: 0,
          code: "timeout",
          message: `No answer from Mailxoft within ${this.timeoutMs} ms.`,
          cause: err,
        });
      }
      throw new MailxoftError({
        status: 0,
        code: "network_error",
        message: `Could not reach Mailxoft: ${err instanceof Error ? err.message : String(err)}`,
        cause: err,
      });
    } finally {
      clearTimeout(timer);
    }

    const json = parseJson(text);
    if (response.ok) {
      if (text !== "" && json === undefined) throw unexpected(response);
      return json;
    }
    throw errorFromResponse(response, json);
  }
}

function parseJson(text: string): unknown {
  if (text === "") return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function requestId(response: Response): string | undefined {
  return response.headers.get("x-request-id") ?? response.headers.get("cf-ray") ?? undefined;
}

/** `Retry-After` in seconds: a number of seconds or an HTTP date. */
function parseRetryAfter(value: string | null): number | undefined {
  if (value === null || value.trim() === "") return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds;
  const date = Date.parse(value);
  if (Number.isNaN(date)) return undefined;
  return Math.max(0, Math.ceil((date - Date.now()) / 1000));
}

function unexpected(response: Response): MailxoftError {
  return new MailxoftError({
    status: response.status,
    code: "unexpected_response",
    message: `Unexpected answer from Mailxoft (HTTP ${response.status}).`,
    requestId: requestId(response),
    retryAfter: parseRetryAfter(response.headers.get("retry-after")),
  });
}

type ErrorBody = { error: { code: string; message: string; docs?: string; details?: unknown } };

function isErrorBody(value: unknown): value is ErrorBody {
  if (typeof value !== "object" || value === null || !("error" in value)) return false;
  const error = (value as { error: unknown }).error;
  if (typeof error !== "object" || error === null) return false;
  const { code, message } = error as Record<string, unknown>;
  return typeof code === "string" && typeof message === "string";
}

function errorFromResponse(response: Response, json: unknown): MailxoftError {
  if (!isErrorBody(json)) return unexpected(response);
  return new MailxoftError({
    status: response.status,
    // A newer server may send a code this SDK version does not list yet; it is passed through as is.
    code: json.error.code as ApiErrorCode,
    message: json.error.message,
    docs: json.error.docs,
    details: json.error.details,
    requestId: requestId(response),
    retryAfter: parseRetryAfter(response.headers.get("retry-after")),
  });
}

/** The server's answer to a repeat of a keyed request that has not finished yet. */
function isStillRunning(err: MailxoftError): boolean {
  const { details } = err;
  return (
    err.code === "idempotency_conflict" &&
    typeof details === "object" &&
    details !== null &&
    "reason" in details &&
    details.reason === "in_progress"
  );
}

/**
 * Milliseconds to wait before the next try, or null when the error should not
 * be retried. Retries 429, 5xx, network errors and timeouts.
 */
function retryDelay(err: MailxoftError, attempt: number): number | null {
  const retryable = err.status === 0 || err.status === 429 || err.status >= 500;
  if (!retryable) return null;
  if (err.retryAfter !== undefined) {
    if (err.retryAfter > MAX_RETRY_AFTER_SECONDS) return null;
    // A little jitter so many clients told to wait the same time do not all come back at once.
    return err.retryAfter * 1000 + Math.random() * 250;
  }
  return backoffDelay(attempt);
}

/** Exponential backoff (0.5 s, 1 s, 2 s, ... up to 8 s), with jitter between half and the full wait. */
function backoffDelay(attempt: number): number {
  const backoff = Math.min(MAX_DELAY_MS, BASE_DELAY_MS * 2 ** attempt);
  return backoff / 2 + Math.random() * (backoff / 2);
}
