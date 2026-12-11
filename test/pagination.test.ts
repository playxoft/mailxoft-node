import { describe, expect, it } from "vitest";
import { client, fakeFetch, json } from "./helpers.js";

describe("emails.listAll", () => {
  it("walks every page, passing next_cursor and the filters", async () => {
    const fetch = fakeFetch(
      json(200, { data: [{ id: "em_3" }, { id: "em_2" }], next_cursor: "em_2" }),
      json(200, { data: [{ id: "em_1" }], next_cursor: null }),
    );
    const ids: string[] = [];
    for await (const email of client(fetch).emails.listAll({ status: "bounced", limit: 2 })) ids.push(email.id);

    expect(ids).toEqual(["em_3", "em_2", "em_1"]);
    expect(fetch.calls.map((call) => call.url)).toEqual([
      "https://mail.example.com/v1/emails?status=bounced&limit=2",
      "https://mail.example.com/v1/emails?status=bounced&limit=2&cursor=em_2",
    ]);
  });

  it("stops fetching when the loop breaks early", async () => {
    const fetch = fakeFetch(json(200, { data: [{ id: "em_3" }, { id: "em_2" }], next_cursor: "em_2" }));
    for await (const email of client(fetch).emails.listAll()) {
      expect(email.id).toBe("em_3");
      break;
    }
    expect(fetch.calls).toHaveLength(1);
  });

  it("handles an empty list", async () => {
    const fetch = fakeFetch(json(200, { data: [], next_cursor: null }));
    const all = [];
    for await (const email of client(fetch).emails.listAll()) all.push(email);
    expect(all).toEqual([]);
  });
});
