import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FetchLike } from "../src/index.js";
import { apiError, client, email, fakeFetch, json, networkError } from "./helpers.js";

const sent = { id: "em_1", status: "queued" };

beforeEach(() => {
  // Only timers and the clock: Response bodies need the real setImmediate.
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  // No jitter, so the waits are exact.
  vi.spyOn(Math, "random").mockReturnValue(0);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("retries", () => {
  it("waits for Retry-After on 429, then retries with the same idempotency key", async () => {
    const fetch = fakeFetch(apiError(429, "rate_limited", { "Retry-After": "2" }), json(200, sent));
    const promise = client(fetch).emails.send(email);

    await vi.advanceTimersByTimeAsync(1999);
    expect(fetch.calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    await expect(promise).resolves.toEqual(sent);

    expect(fetch.calls).toHaveLength(2);
    const [first, second] = fetch.calls;
    expect(first?.headers["Idempotency-Key"]).toBeDefined();
    expect(second?.headers["Idempotency-Key"]).toBe(first?.headers["Idempotency-Key"]);
  });

  it("retries 5xx with exponential backoff", async () => {
    const fetch = fakeFetch(apiError(500, "internal_error"), apiError(502, "ses_error"), json(200, { id: "em_1" }));
    const promise = client(fetch).emails.get("em_1");

    // Waits are half the backoff with random() = 0: 250 ms, then 500 ms.
    await vi.advanceTimersByTimeAsync(250);
    expect(fetch.calls).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(499);
    expect(fetch.calls).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1);
    await expect(promise).resolves.toEqual({ id: "em_1" });
    expect(fetch.calls).toHaveLength(3);
  });

  it("gives up after maxRetries and throws the last error", async () => {
    const fetch = fakeFetch(apiError(503, "internal_error"), apiError(503, "internal_error"));
    const promise = client(fetch, { maxRetries: 1 }).emails.get("em_1");
    const assertion = expect(promise).rejects.toMatchObject({ status: 503, code: "internal_error" });

    await vi.advanceTimersByTimeAsync(10_000);
    await assertion;
    expect(fetch.calls).toHaveLength(2);
  });

  it("does not retry 4xx errors", async () => {
    const fetch = fakeFetch(apiError(422, "validation_error"));
    await expect(client(fetch).emails.send(email)).rejects.toMatchObject({ code: "validation_error" });
    expect(fetch.calls).toHaveLength(1);
  });

  it("does not retry a POST without an idempotency key", async () => {
    const fetch = fakeFetch(apiError(500, "internal_error"));
    const verify = client(fetch).otp.verify({ email: "you@example.com", purpose: "login", code: "123456" });
    await expect(verify).rejects.toMatchObject({ status: 500 });
    expect(fetch.calls).toHaveLength(1);
  });

  it("retries an OTP send with the same idempotency key", async () => {
    const otp = { id: "otp_1", expires_at: "2026-12-08T10:10:00.000Z" };
    const fetch = fakeFetch(apiError(500, "internal_error"), json(200, otp));
    const from = "Acme <no-reply@example.com>";
    const promise = client(fetch).otp.send({ email: "you@example.com", purpose: "login", from });
    await vi.advanceTimersByTimeAsync(250);
    await expect(promise).resolves.toEqual(otp);
    const [first, second] = fetch.calls;
    expect(first?.headers["Idempotency-Key"]).toEqual(expect.any(String));
    expect(second?.headers["Idempotency-Key"]).toBe(first?.headers["Idempotency-Key"]);
  });

  it("retries validate, which changes nothing on the server", async () => {
    const fetch = fakeFetch(apiError(500, "internal_error"), json(200, { email: "you@example.com", valid: true }));
    const promise = client(fetch).validate("you@example.com");
    await vi.advanceTimersByTimeAsync(250);
    await expect(promise).resolves.toMatchObject({ valid: true });
    expect(fetch.calls).toHaveLength(2);
  });

  it("retries network errors", async () => {
    const fetch = fakeFetch(networkError(), json(200, sent));
    const promise = client(fetch).emails.send(email);
    await vi.advanceTimersByTimeAsync(250);
    await expect(promise).resolves.toEqual(sent);
    expect(fetch.calls).toHaveLength(2);
  });

  it("throws network_error with status 0 when retries run out", async () => {
    const fetch = fakeFetch(networkError());
    const err = await client(fetch, { maxRetries: 0 }).emails.get("em_1").catch((e: unknown) => e);
    expect(err).toMatchObject({ status: 0, code: "network_error" });
  });
});

describe("a keyed request whose answer was lost", () => {
  const stillRunning = json(409, {
    error: { code: "idempotency_conflict", message: "Still running.", details: { reason: "in_progress" } },
  });

  it("waits while the server says the first try is still running, then gets its stored answer", async () => {
    const fetch = fakeFetch(networkError(), stillRunning, stillRunning, json(200, sent));
    const promise = client(fetch, { maxRetries: 1 }).emails.send(email);

    // 250 ms after the network error, then the still-running backoff: 250 ms, then 500 ms.
    await vi.advanceTimersByTimeAsync(250 + 250 + 500);
    await expect(promise).resolves.toEqual(sent);
    expect(fetch.calls).toHaveLength(4);
    const keys = new Set(fetch.calls.map((call) => call.headers["Idempotency-Key"]));
    expect(keys.size).toBe(1);
  });

  it("stops waiting after a bounded number of tries and throws the 409", async () => {
    const fetch = fakeFetch(networkError(), ...Array.from({ length: 11 }, () => stillRunning));
    const promise = client(fetch, { maxRetries: 1 }).emails.send(email);
    const assertion = expect(promise).rejects.toMatchObject({ status: 409, code: "idempotency_conflict" });

    await vi.advanceTimersByTimeAsync(120_000);
    await assertion;
    // The first try, one normal retry, then 10 more while it was still running.
    expect(fetch.calls).toHaveLength(12);
  });

  it("does not wait on a still-running 409 when no answer was lost", async () => {
    const fetch = fakeFetch(stillRunning);
    await expect(client(fetch).emails.send(email, { idempotencyKey: "order-1" })).rejects.toMatchObject({
      code: "idempotency_conflict",
    });
    expect(fetch.calls).toHaveLength(1);
  });

  it("does not retry other idempotency conflicts", async () => {
    const fetch = fakeFetch(networkError(), apiError(409, "idempotency_conflict"));
    const promise = client(fetch).emails.send(email);
    const assertion = expect(promise).rejects.toMatchObject({ code: "idempotency_conflict" });
    await vi.advanceTimersByTimeAsync(250);
    await assertion;
    expect(fetch.calls).toHaveLength(2);
  });
});

describe("cancel after a lost answer", () => {
  const notCancelable = apiError(409, "email_not_cancelable");

  it("succeeds when the email turns out to be canceled already", async () => {
    const fetch = fakeFetch(networkError(), notCancelable, json(200, { id: "em_1", status: "canceled" }));
    const promise = client(fetch).emails.cancel("em_1");
    await vi.advanceTimersByTimeAsync(250);
    await expect(promise).resolves.toEqual({ id: "em_1", status: "canceled" });
    expect(fetch.calls.map((call) => call.method)).toEqual(["DELETE", "DELETE", "GET"]);
  });

  it("throws email_not_cancelable when the email was not canceled", async () => {
    const fetch = fakeFetch(networkError(), notCancelable, json(200, { id: "em_1", status: "sent" }));
    const promise = client(fetch).emails.cancel("em_1");
    const assertion = expect(promise).rejects.toMatchObject({ code: "email_not_cancelable" });
    await vi.advanceTimersByTimeAsync(250);
    await assertion;
    expect(fetch.calls).toHaveLength(3);
  });

  it("does not look up the email when no answer was lost", async () => {
    const fetch = fakeFetch(notCancelable);
    await expect(client(fetch).emails.cancel("em_1")).rejects.toMatchObject({ code: "email_not_cancelable" });
    expect(fetch.calls).toHaveLength(1);
  });
});

describe("timeout", () => {
  /** A fetch that never answers, but stops when its signal aborts (like the real one). */
  const hangingFetch = (): FetchLike & { calls: number } => {
    const fetch = (_url: string, init: RequestInit) => {
      fetch.calls++;
      return new Promise<Response>((_resolve, reject) => {
        init.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      });
    };
    fetch.calls = 0;
    return fetch;
  };

  it("aborts after timeoutMs and throws timeout", async () => {
    const fetch = hangingFetch();
    const promise = client(fetch, { timeoutMs: 1000, maxRetries: 0 }).emails.get("em_1");
    const assertion = expect(promise).rejects.toMatchObject({ status: 0, code: "timeout" });

    await vi.advanceTimersByTimeAsync(1000);
    await assertion;
    expect(fetch.calls).toBe(1);
  });

  it("retries a timed out GET", async () => {
    const fetch = hangingFetch();
    const promise = client(fetch, { timeoutMs: 1000, maxRetries: 1 }).emails.get("em_1");
    const assertion = expect(promise).rejects.toMatchObject({ code: "timeout" });

    // First try times out at 1000 ms, waits 250 ms, second try times out 1000 ms later.
    await vi.advanceTimersByTimeAsync(2250);
    await assertion;
    expect(fetch.calls).toBe(2);
  });
});
