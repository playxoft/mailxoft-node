import type { HttpClient } from "../http.js";
import type { Page } from "../types.js";
/** `?limit=&cursor=` of every list. Lists are newest first. */
export type ListParams = {
    /** 1 to 100. Default 50. */
    limit?: number;
    /** `next_cursor` of the previous page. */
    cursor?: string;
};
/** The answer of every delete. */
export type Deleted = {
    id: string;
    deleted: true;
};
/** Every item of a list, fetching pages as you go, starting at `params.cursor`. */
export declare function paginate<T, P extends ListParams>(params: P, list: (params: P) => Promise<Page<T>>): AsyncGenerator<T, void, undefined>;
/** `/<resource>/<id>`, with the ID URL encoded. */
export declare function itemPath(resource: string, id: string, action?: string): string;
/**
 * A DELETE. When an earlier try got no answer it may have deleted the item already,
 * so `not_found` then counts as done.
 */
export declare function remove(http: HttpClient, path: string, id: string): Promise<Deleted>;
/** Query values as the API takes them: booleans as "true" or "false". */
export declare function toQuery(params: Record<string, string | number | boolean | undefined>): Record<string, string | number | undefined>;
