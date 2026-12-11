import type { HttpClient } from "../http.js";
import type { Page, WebhookEventType } from "../types.js";
import { itemPath, paginate, remove, type Deleted, type ListParams } from "./common.js";

export type WebhookEndpoint = {
  id: string;
  url: string;
  description: string | null;
  events: WebhookEventType[];
  /** False when turned off, by you or after too many failed deliveries. */
  enabled: boolean;
  consecutive_failures: number;
  last_success_at: string | null;
  last_failure_at: string | null;
  disabled_at: string | null;
  created_at: string;
  updated_at: string;
};

export type CreateWebhookEndpointParams = {
  /** https only. */
  url: string;
  events: WebhookEventType[];
  description?: string | null;
};

/** `secret` (`whsec_...`) is shown only in this answer. */
export type CreatedWebhookEndpoint = WebhookEndpoint & { secret: string };

export type UpdateWebhookEndpointParams = {
  url?: string;
  events?: WebhookEventType[];
  enabled?: boolean;
  description?: string | null;
};

export type RotatedWebhookSecret = { id: string; secret: string };

export type WebhookTestResult = {
  delivery_id: string;
  succeeded: boolean;
  response_status: number | null;
  error: string | null;
  duration_ms: number | null;
};

export type WebhookDeliveryStatus = "pending" | "succeeded" | "failed";

export type WebhookDelivery = {
  id: string;
  endpoint_id: string;
  /** The `id` of the event in the payload. A retry keeps it. */
  event_id: string | null;
  event_type: string;
  status: WebhookDeliveryStatus;
  attempts: number;
  response_status: number | null;
  error: string | null;
  duration_ms: number | null;
  next_attempt_at: string | null;
  last_attempt_at: string | null;
  delivered_at: string | null;
  created_at: string;
};

export type WebhookDeliveryDetail = WebhookDelivery & { payload: unknown; response_body: string | null };

export type ListWebhookDeliveriesParams = ListParams & { status?: WebhookDeliveryStatus };

export type RetriedWebhookDelivery = { delivery_id: string };

/** `/v1/webhooks`: the endpoints that get events. Needs a full access key. */
export class WebhookEndpoints {
  constructor(protected readonly http: HttpClient) {}

  list(params: ListParams = {}): Promise<Page<WebhookEndpoint>> {
    return this.http.request({ method: "GET", path: "/webhooks", query: { ...params } });
  }

  listAll(params: ListParams = {}): AsyncGenerator<WebhookEndpoint, void, undefined> {
    return paginate(params, (p) => this.list(p));
  }

  /** Answers with the signing secret, shown only this once. */
  create(params: CreateWebhookEndpointParams): Promise<CreatedWebhookEndpoint> {
    return this.http.request({ method: "POST", path: "/webhooks", body: params });
  }

  get(id: string): Promise<WebhookEndpoint> {
    return this.http.request({ method: "GET", path: itemPath("webhooks", id) });
  }

  update(id: string, params: UpdateWebhookEndpointParams): Promise<WebhookEndpoint> {
    return this.http.request({ method: "PATCH", path: itemPath("webhooks", id), body: params });
  }

  delete(id: string): Promise<Deleted> {
    return remove(this.http, itemPath("webhooks", id), id);
  }

  /** The old secret stops working at once. */
  rotateSecret(id: string): Promise<RotatedWebhookSecret> {
    return this.http.request({ method: "POST", path: itemPath("webhooks", id, "/rotate-secret") });
  }

  /** Sends one test event now and reports how it went. */
  test(id: string): Promise<WebhookTestResult> {
    return this.http.request({ method: "POST", path: itemPath("webhooks", id, "/test") });
  }

  /** One page of the endpoint's deliveries, newest first. */
  deliveries(id: string, params: ListWebhookDeliveriesParams = {}): Promise<Page<WebhookDelivery>> {
    return this.http.request({ method: "GET", path: itemPath("webhooks", id, "/deliveries"), query: { ...params } });
  }

  /** With the payload and the start of the endpoint's answer. */
  delivery(id: string, deliveryId: string): Promise<WebhookDeliveryDetail> {
    return this.http.request({ method: "GET", path: itemPath("webhooks", id, `/deliveries/${encodeURIComponent(deliveryId)}`) });
  }

  /** Queues the same payload again (same event ID). */
  retryDelivery(id: string, deliveryId: string): Promise<RetriedWebhookDelivery> {
    return this.http.request({
      method: "POST",
      path: itemPath("webhooks", id, `/deliveries/${encodeURIComponent(deliveryId)}/retry`),
    });
  }
}
