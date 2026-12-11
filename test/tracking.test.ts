import { describe, expect, it } from "vitest";
import { client, fakeFetch, json } from "./helpers.js";

const totals = { enabled: true, count: 2, machine_count: 1, first_at: "2026-12-08T10:00:00.000Z", last_at: "2026-12-08T11:00:00.000Z" };

describe("opens, clicks and analytics", () => {
  it("lists an email's opens and clicks with paging", async () => {
    const open = { id: "evt_2", at: "2026-12-08T11:00:00.000Z", user_agent: "Mozilla/5.0", machine: true };
    const click = { id: "evt_3", at: "2026-12-08T11:05:00.000Z", user_agent: null, machine: false, url: "https://example.com/a" };
    const fetch = fakeFetch(json(200, { data: [open], next_cursor: "evt_2" }), json(200, { data: [click], next_cursor: null }));
    const mail = client(fetch);

    const opens = await mail.emails.opens("em_1", { limit: 1 });
    expect(opens).toEqual({ data: [open], next_cursor: "evt_2" });
    const clicks = await mail.emails.clicks("em_1", { cursor: "evt_9" });
    expect(clicks.data[0]?.url).toBe("https://example.com/a");

    expect(fetch.calls.map((call) => [call.method, call.url])).toEqual([
      ["GET", "https://mail.example.com/v1/emails/em_1/opens?limit=1"],
      ["GET", "https://mail.example.com/v1/emails/em_1/clicks?cursor=evt_9"],
    ]);
  });

  it("sends the opened and clicked list filters as true or false", async () => {
    const fetch = fakeFetch(json(200, { data: [], next_cursor: null }), json(200, { data: [], next_cursor: null }));
    const mail = client(fetch);
    await mail.emails.list({ opened: true, clicked: false });
    await mail.emails.list({ status: "delivered" });
    expect(fetch.calls.map((call) => call.url)).toEqual([
      "https://mail.example.com/v1/emails?opened=true&clicked=false",
      "https://mail.example.com/v1/emails?status=delivered",
    ]);
  });

  it("gets analytics with group_by", async () => {
    const numbers = {
      sent: 10,
      delivered: 8,
      bounced: 1,
      complained: 0,
      opened: { unique: 4, total: 6, machine: 2, unique_human: 3 },
      clicked: { unique: 1, total: 1, machine: 0, unique_human: 1 },
      rates: { delivery: 0.8, bounce: 0.1, complaint: 0, open: 0.5, click: 0.125, open_human: 0.375, click_human: 0.125 },
    };
    const body = { from: "2026-12-01", to: "2026-12-07", tag: "type:news", totals: numbers, days: [] };
    const fetch = fakeFetch(json(200, body));
    const result = await client(fetch).analytics.get({ from: "2026-12-01", to: "2026-12-07", tag: "type:news", groupBy: "day" });
    expect(result.totals.opened.unique).toBe(4);
    expect(fetch.calls[0]?.url).toBe(
      "https://mail.example.com/v1/analytics?from=2026-12-01&to=2026-12-07&tag=type%3Anews&group_by=day",
    );
  });

  it("reads the tracking totals of an email", async () => {
    const fetch = fakeFetch(json(200, { id: "em_1", tracking: { opens: totals, clicks: { ...totals, count: 0 } } }));
    const email = await client(fetch).emails.get("em_1");
    expect(email.tracking.opens.count - email.tracking.opens.machine_count).toBe(1);
  });
});
