export { Mailxoft, type MailxoftOptions } from "./client.js";
export { DEFAULT_BASE_URL } from "./config.js";
export type { FetchLike } from "./http.js";
export {
  MailxoftError,
  MailxoftWebhookError,
  type ApiErrorCode,
  type ClientErrorCode,
  type MailxoftErrorCode,
  type MailxoftWebhookErrorCode,
} from "./errors.js";
export {
  verifyWebhook,
  WEBHOOK_SIGNATURE_HEADER,
  type VerifyWebhookOptions,
  type WebhookHeaders,
} from "./resources/webhooks.js";
export type * from "./types.js";
export type { Deleted, ListParams } from "./resources/common.js";
export type * from "./resources/domains.js";
export type * from "./resources/templates.js";
export type * from "./resources/audiences.js";
export type * from "./resources/contacts.js";
export type * from "./resources/broadcasts.js";
export type * from "./resources/webhook-endpoints.js";
export type * from "./resources/suppressions.js";
export type * from "./resources/inbound.js";
export { VERSION } from "./version.js";
