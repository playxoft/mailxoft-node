# Mailxoft Node.js SDK

[![Test](https://github.com/playxoft/mailxoft-node/actions/workflows/test.yml/badge.svg)](https://github.com/playxoft/mailxoft-node/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

The TypeScript and JavaScript SDK for the [Mailxoft](https://mail.playxoft.com) email API. Zero dependencies: it only needs `fetch`, so it runs in Node 18+, Bun, Deno, Cloudflare Workers and Next.js (Node and Edge runtimes).

## Install

Install from GitHub:

```bash
npm install github:playxoft/mailxoft-node
```

The package is called `mailxoft`, so you import from `"mailxoft"`. A package on npm is coming soon.

## Quickstart

Create an API key in the Mailxoft dashboard (**API keys**) and put it in your environment as `MAILXOFT_API_KEY`, then:

```ts
import { Mailxoft } from "mailxoft";

const mail = new Mailxoft();
await mail.emails.send({ from: "hello@example.com", to: "you@example.com", subject: "Hello", text: "It works." });
```

`new Mailxoft()` reads the key from `MAILXOFT_API_KEY` and sends through the hosted Mailxoft at `https://mail.playxoft.com`.

## Test keys

A test key (`mx_test_...`) runs every check and logs the email in your dashboard, but never sends it. It also accepts a `from` address on a domain you have not verified yet, so you can build and test before your DNS is done. The answer then has a warning:

```json
{
  "id": "em_01m9ah...",
  "status": "sent",
  "warnings": ["The domain example.com is not verified. A live key would refuse this email."]
}
```

A live key (`mx_live_...`) refuses that email with `domain_not_verified`.

## Options

Everything is optional. Pass what the environment does not have.

```ts
const mail = new Mailxoft({
  apiKey: env.MAILXOFT_API_KEY, // Default: the MAILXOFT_API_KEY environment variable
  baseUrl: "https://mail.example.com", // Default: MAILXOFT_API_URL, else https://mail.playxoft.com
  timeoutMs: 30_000, // Per attempt
  maxRetries: 2, // Extra tries after a 429, a 5xx, a network error or a timeout
});
```

- **Self-hosting Mailxoft?** Pass your instance as `baseUrl`, or set `MAILXOFT_API_URL`. It must use `https://` (`http://` only works for localhost, 127.0.0.1 and [::1]), since the API refuses keys over plain http.
- **Cloudflare Workers:** Workers have no `process.env` unless you turn on `nodejs_compat`, so pass the key from `env`: `new Mailxoft({ apiKey: env.MAILXOFT_API_KEY })`.
- **Keep the key on the server.** Any key you ship to a browser can be read and used to send email as you.

The SDK throws a clear error when the key is missing or does not look like a Mailxoft key (they start with `mx_live_` or `mx_test_`).

## What else it does

- `mail.emails`: send, batch (up to 100), schedule, list, get, reschedule and cancel emails, with opens and clicks.
- `mail.otp` and `mail.magicLinks`: one-time codes and sign-in links, sent and checked for you.
- `mail.validate(email)`: syntax, MX records, disposable and role addresses, and your suppression list.
- `verifyWebhook(body, headers, secret)`: check that a webhook really came from Mailxoft.
- Domains, templates, audiences, contacts, broadcasts, webhook endpoints, suppressions and inbound email, with a full access key.

Every call is typed, sends get an idempotency key so retries never send twice, and failed calls throw a `MailxoftError` with a stable `code`.

Full docs: [mail.playxoft.com/docs/sdk](https://mail.playxoft.com/docs/sdk).

## Other languages

Mailxoft also has SDKs for [Python](https://github.com/playxoft/mailxoft-python), [Ruby](https://github.com/playxoft/mailxoft-ruby), [Go](https://github.com/playxoft/mailxoft-go) and [Java](https://github.com/playxoft/mailxoft-java). PHP, .NET and Rust are coming.

## Development

```bash
npm install
npm test
npm run compile   # writes dist/
```

`dist/` is committed, so `npm install github:playxoft/mailxoft-node` works without a build step. Commit it with every change to `src/` (CI checks that it is up to date). The script is called `compile`, not `build`: with a `build` script, npm would install the dev dependencies on every install from GitHub.

Once the repo has an `NPM_TOKEN` secret, pushing a tag like `v0.1.0` publishes the package to npm.

## License

MIT, see [LICENSE](LICENSE). Only the SDKs are open source: the Mailxoft monorepo this SDK comes from, with the API and the dashboard, stays proprietary.
