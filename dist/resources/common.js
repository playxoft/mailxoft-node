/** Every item of a list, fetching pages as you go, starting at `params.cursor`. */
export async function* paginate(params, list) {
    let cursor = params.cursor;
    do {
        const page = await list({ ...params, cursor });
        yield* page.data;
        cursor = page.next_cursor ?? undefined;
    } while (cursor !== undefined);
}
/** `/<resource>/<id>`, with the ID URL encoded. */
export function itemPath(resource, id, action = "") {
    return `/${resource}/${encodeURIComponent(id)}${action}`;
}
/**
 * A DELETE. When an earlier try got no answer it may have deleted the item already,
 * so `not_found` then counts as done.
 */
export function remove(http, path, id) {
    return http.request({
        method: "DELETE",
        path,
        afterLostAnswer: async (err) => (err.code === "not_found" ? { id, deleted: true } : undefined),
    });
}
/** Query values as the API takes them: booleans as "true" or "false". */
export function toQuery(params) {
    return Object.fromEntries(Object.entries(params).map(([key, value]) => [key, typeof value === "boolean" ? String(value) : value]));
}
