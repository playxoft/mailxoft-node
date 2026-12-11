# Changelog

All notable changes to `mailxoft`, the Node.js and TypeScript SDK. The version follows [semantic versioning](https://semver.org).

## 0.1.0 (not published yet)

The first public release.

- MIT licensed. Install it from GitHub, `npm install github:playxoft/mailxoft-node`, until it is on npm. The package name is `mailxoft`.
- `new Mailxoft()` works without arguments: the API key comes from `MAILXOFT_API_KEY` and the base URL from `MAILXOFT_API_URL` when the runtime has environment variables (Node, Bun, Deno). Browsers and Workers without `nodejs_compat` do not crash; they pass `apiKey` instead.
- `baseUrl` defaults to the hosted Mailxoft, `https://mail.playxoft.com`. Self-hosted instances pass their own (or set `MAILXOFT_API_URL`). `DEFAULT_BASE_URL` is exported.
- Clear errors when the API key is missing or does not start with `mx_live_` or `mx_test_`, and when `baseUrl` is not a full URL. The key is never put in an error message.
- `new Mailxoft({ apiKey, baseUrl })` works as before.
- Send answers (`emails.send`, `emails.batch`, `otp.send`, `magicLinks.send`) can have `warnings`: with a test key, what a live key would refuse, for example a `from` domain that is not verified yet.
- Emails: send, batch, schedule, list, get, reschedule and cancel, with opens and clicks. OTP codes, magic links, address validation and analytics.
- Webhooks: `verifyWebhook` and webhook endpoint management.
- Workspace management with a full access key: domains, templates, audiences, contacts, broadcasts, suppressions and inbound email.
- Retries with backoff for 429, 5xx, network errors and timeouts, and an idempotency key on every send so retries never send twice.
- `ApiErrorCode` includes the plan limit codes `plan_limit_reached`, `plan_feature_unavailable` and `storage_limit_reached` (all 403, never retried).
- `baseUrl` (or `MAILXOFT_API_URL`) must start with `https://`, so the API key never travels unencrypted. `http://` only works for `localhost`, `127.0.0.1` and `[::1]`. The error for a bad base URL does not repeat the value, so swapped environment variables cannot put the API key in logs. `ApiErrorCode` includes `https_required` (403), the API's answer to a call over plain http.
