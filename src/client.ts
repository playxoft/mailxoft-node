import { resolveApiKey, resolveBaseUrl } from "./config.js";
import { HttpClient, type FetchLike } from "./http.js";
import { Analytics } from "./resources/analytics.js";
import { Audiences } from "./resources/audiences.js";
import { Broadcasts } from "./resources/broadcasts.js";
import { Contacts } from "./resources/contacts.js";
import { Domains } from "./resources/domains.js";
import { Emails } from "./resources/emails.js";
import { Inbound } from "./resources/inbound.js";
import { MagicLinks } from "./resources/magic-links.js";
import { Otp } from "./resources/otp.js";
import { Suppressions } from "./resources/suppressions.js";
import { Templates } from "./resources/templates.js";
import { Webhooks } from "./resources/webhooks.js";
import type { ValidateEmailResponse } from "./types.js";

export type MailxoftOptions = {
  /**
   * A workspace API key, `mx_live_...` or `mx_test_...`. Keep it on the server.
   * Default: the `MAILXOFT_API_KEY` environment variable.
   */
  apiKey?: string;
  /**
   * The Mailxoft host, e.g. `https://mail.example.com` for a self-hosted instance.
   * Default: the `MAILXOFT_API_URL` environment variable, else the hosted Mailxoft
   * (`https://mail.playxoft.com`).
   */
  baseUrl?: string;
  /** A custom fetch. Defaults to the global `fetch`. */
  fetch?: FetchLike;
  /** Per attempt. Default 30000 (30 seconds). */
  timeoutMs?: number;
  /**
   * Extra tries after a 429 (for example over the workspace's send requests per
   * second), a 5xx, a network error or a timeout. Default 2.
   */
  maxRetries?: number;
};

export class Mailxoft {
  readonly emails: Emails;
  readonly analytics: Analytics;
  readonly otp: Otp;
  readonly magicLinks: MagicLinks;
  /** Webhook endpoints, and `verify` for the events they get. */
  readonly webhooks: Webhooks;
  // Managing the workspace. These need a full access key; a test key can only read.
  readonly domains: Domains;
  readonly templates: Templates;
  readonly audiences: Audiences;
  readonly contacts: Contacts;
  readonly broadcasts: Broadcasts;
  readonly suppressions: Suppressions;
  readonly inbound: Inbound;
  private readonly http: HttpClient;

  /**
   * `new Mailxoft()` reads the key from MAILXOFT_API_KEY (and a self-hosted URL from
   * MAILXOFT_API_URL) where the runtime has environment variables (Node, Bun, Deno).
   * Elsewhere, such as Cloudflare Workers, pass `apiKey`.
   */
  constructor(options: MailxoftOptions = {}) {
    this.http = new HttpClient({
      ...options,
      apiKey: resolveApiKey(options.apiKey),
      baseUrl: resolveBaseUrl(options.baseUrl),
    });
    this.emails = new Emails(this.http);
    this.analytics = new Analytics(this.http);
    this.otp = new Otp(this.http);
    this.magicLinks = new MagicLinks(this.http);
    this.webhooks = new Webhooks(this.http);
    this.domains = new Domains(this.http);
    this.templates = new Templates(this.http);
    this.audiences = new Audiences(this.http);
    this.contacts = new Contacts(this.http);
    this.broadcasts = new Broadcasts(this.http);
    this.suppressions = new Suppressions(this.http);
    this.inbound = new Inbound(this.http);
  }

  /** `POST /v1/validate`: syntax, MX records, disposable and role addresses, suppression list. */
  validate(email: string): Promise<ValidateEmailResponse> {
    // Validation changes nothing on the server, so it is safe to retry.
    return this.http.request({ method: "POST", path: "/validate", body: { email }, safeToRetry: true });
  }
}
