import { Mailxoft, type FetchLike, type MailxoftOptions } from "../src/index.js";

export type RecordedCall = {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: unknown;
};

/** One fake answer. A function so each call gets a fresh Response (a body can only be read once). */
export type Responder = (init: RequestInit) => Response | Promise<Response>;

/** A fetch that records every call and answers with the given responders, in order. */
export function fakeFetch(...responders: Responder[]): FetchLike & { calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetch = async (url: string, init: RequestInit): Promise<Response> => {
    calls.push({
      url,
      method: init.method ?? "GET",
      headers: { ...(init.headers as Record<string, string>) },
      body: typeof init.body === "string" ? JSON.parse(init.body) : undefined,
    });
    const responder = responders[calls.length - 1];
    if (!responder) throw new Error(`Unexpected fetch call #${calls.length} to ${url}`);
    return responder(init);
  };
  return Object.assign(fetch, { calls });
}

export function json(status: number, body: unknown, headers: Record<string, string> = {}): Responder {
  return () =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json", ...headers },
    });
}

export function apiError(status: number, code: string, headers: Record<string, string> = {}): Responder {
  return json(status, { error: { code, message: `Error ${code}`, docs: `https://mail.example.com/docs/errors#${code}` } }, headers);
}

export function networkError(): Responder {
  return () => {
    throw new TypeError("fetch failed");
  };
}

export function client(fetch: FetchLike, options: Partial<MailxoftOptions> = {}): Mailxoft {
  return new Mailxoft({ apiKey: "mx_test_abc123", baseUrl: "https://mail.example.com", fetch, ...options });
}

export const email = {
  from: "Acme <no-reply@example.com>",
  to: "you@example.com",
  subject: "Hello",
  text: "Hi there",
};
