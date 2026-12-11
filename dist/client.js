import { resolveApiKey, resolveBaseUrl } from "./config.js";
import { HttpClient } from "./http.js";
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
export class Mailxoft {
    emails;
    analytics;
    otp;
    magicLinks;
    /** Webhook endpoints, and `verify` for the events they get. */
    webhooks;
    // Managing the workspace. These need a full access key; a test key can only read.
    domains;
    templates;
    audiences;
    contacts;
    broadcasts;
    suppressions;
    inbound;
    http;
    /**
     * `new Mailxoft()` reads the key from MAILXOFT_API_KEY (and a self-hosted URL from
     * MAILXOFT_API_URL) where the runtime has environment variables (Node, Bun, Deno).
     * Elsewhere, such as Cloudflare Workers, pass `apiKey`.
     */
    constructor(options = {}) {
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
    validate(email) {
        // Validation changes nothing on the server, so it is safe to retry.
        return this.http.request({ method: "POST", path: "/validate", body: { email }, safeToRetry: true });
    }
}
