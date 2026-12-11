import type { HttpClient } from "../http.js";
import type { Page } from "../types.js";

// Small helpers shared by the management resources.

/** `?limit=&cursor=` of every list. Lists are newest first. */
export type ListParams = {
  /** 1 to 100. Default 50. */
  limit?: number;
  /** `next_cursor` of the previous page. */
  cursor?: string;
};

/** The answer of every delete. */
export type Deleted = { id: string; deleted: true };

/** Every item of a list, fetching pages as you go, starting at `params.cursor`. */
export async function* paginate<T, P extends ListParams>(
  params: P,
  list: (params: P) => Promise<Page<T>>,
): AsyncGenerator<T, void, undefined> {
  let cursor = params.cursor;
  do {
    const page = await list({ ...params, cursor });
    yield* page.data;
    cursor = page.next_cursor ?? undefined;
  } while (cursor !== undefined);
}

/** `/<resource>/<id>`, with the ID URL encoded. */
export function itemPath(resource: string, id: string, action = ""): string {
  return `/${resource}/${encodeURIComponent(id)}${action}`;
}

/**
 * A DELETE. When an earlier try got no answer it may have deleted the item already,
 * so `not_found` then counts as done.
 */
export function remove(http: HttpClient, path: string, id: string): Promise<Deleted> {
  return http.request<Deleted>({
    method: "DELETE",
    path,
    afterLostAnswer: async (err) => (err.code === "not_found" ? { id, deleted: true } : undefined),
  });
}

/** Query values as the API takes them: booleans as "true" or "false". */
export function toQuery(params: Record<string, string | number | boolean | undefined>): Record<string, string | number | undefined> {
  return Object.fromEntries(
    Object.entries(params).map(([key, value]) => [key, typeof value === "boolean" ? String(value) : value]),
  );
}
