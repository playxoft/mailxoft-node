import type { HttpClient } from "../http.js";
import type { Page } from "../types.js";
import { itemPath, paginate, remove, type Deleted, type ListParams } from "./common.js";

export type TemplateVariable = { name: string; sample?: string };

export type TemplateSummary = {
  id: string;
  name: string;
  /** Send with `template: "<slug>"` on `emails.send`. */
  slug: string;
  description: string | null;
  subject: string;
  /** The current version. Every content change adds one. */
  version: number;
  created_at: string;
  updated_at: string;
};

export type Template = TemplateSummary & {
  html: string;
  /** Null when the plain text is made from the HTML at send time. */
  text: string | null;
  use_layout: boolean;
  variables: TemplateVariable[];
};

export type CreateTemplateParams = {
  name: string;
  /** Made from the name when left out. */
  slug?: string;
  description?: string | null;
  subject: string;
  html: string;
  text?: string;
  /** Default true: wrap the HTML in the workspace layout. */
  use_layout?: boolean;
  /** Sample values for previews, by variable name. */
  samples?: Record<string, string>;
};

export type UpdateTemplateParams = {
  name?: string;
  slug?: string;
  description?: string | null;
  subject?: string;
  html?: string;
  text?: string | null;
  use_layout?: boolean;
  samples?: Record<string, string>;
  /** The version your change is based on: a newer one answers `conflict`. */
  base_version?: number;
};

export type RenderTemplateParams = {
  variables?: Record<string, unknown>;
  /** Replaces the template's subject, as on `emails.send`. */
  subject?: string;
};

export type RenderedTemplate = { subject: string; html: string; text: string; version: number };

/** `/v1/templates`. Templates can be found by ID or slug. Needs a full access key. */
export class Templates {
  constructor(private readonly http: HttpClient) {}

  list(params: ListParams = {}): Promise<Page<TemplateSummary>> {
    return this.http.request({ method: "GET", path: "/templates", query: { ...params } });
  }

  listAll(params: ListParams = {}): AsyncGenerator<TemplateSummary, void, undefined> {
    return paginate(params, (p) => this.list(p));
  }

  create(params: CreateTemplateParams): Promise<Template> {
    return this.http.request({ method: "POST", path: "/templates", body: params });
  }

  /** By ID (`tpl_...`) or slug. */
  get(idOrSlug: string): Promise<Template> {
    return this.http.request({ method: "GET", path: itemPath("templates", idOrSlug) });
  }

  /** A change to the subject, HTML, text or samples saves a new version. */
  update(idOrSlug: string, params: UpdateTemplateParams): Promise<Template> {
    return this.http.request({ method: "PATCH", path: itemPath("templates", idOrSlug), body: params });
  }

  delete(idOrSlug: string): Promise<Deleted> {
    return remove(this.http, itemPath("templates", idOrSlug), idOrSlug);
  }

  /** Renders the current version like a send would, without sending. Safe to retry. */
  render(idOrSlug: string, params: RenderTemplateParams = {}): Promise<RenderedTemplate> {
    return this.http.request({
      method: "POST",
      path: itemPath("templates", idOrSlug, "/render"),
      body: params,
      safeToRetry: true,
    });
  }
}
