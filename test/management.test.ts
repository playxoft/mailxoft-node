import { describe, expect, it } from "vitest";
import type { Mailxoft } from "../src/index.js";
import { apiError, client, fakeFetch, json, networkError } from "./helpers.js";

type Call = { method: string; url: string; body?: unknown };

/** Runs `run` against a fetch that answers `{}` and returns the one request it made. */
async function requestOf(run: (mail: Mailxoft) => Promise<unknown>): Promise<Call> {
  const fetch = fakeFetch(json(200, {}));
  await run(client(fetch));
  const [call] = fetch.calls;
  return { method: call!.method, url: call!.url.replace("https://mail.example.com/v1", ""), body: call!.body };
}

const page = (data: unknown[], next_cursor: string | null) => json(200, { data, next_cursor });

describe("management resources", () => {
  it("call the domain routes", async () => {
    expect(await requestOf((m) => m.domains.list({ limit: 10 }))).toEqual({ method: "GET", url: "/domains?limit=10", body: undefined });
    expect(await requestOf((m) => m.domains.create({ name: "mail.example.com" }))).toEqual({
      method: "POST",
      url: "/domains",
      body: { name: "mail.example.com" },
    });
    expect(await requestOf((m) => m.domains.get("dom_1"))).toMatchObject({ method: "GET", url: "/domains/dom_1" });
    expect(await requestOf((m) => m.domains.verify("dom_1"))).toMatchObject({ method: "POST", url: "/domains/dom_1/verify" });
    expect(await requestOf((m) => m.domains.autoDns("dom_1"))).toMatchObject({ method: "POST", url: "/domains/dom_1/auto-dns" });
    expect(await requestOf((m) => m.domains.delete("dom_1"))).toMatchObject({ method: "DELETE", url: "/domains/dom_1" });
  });

  it("call the template routes, by ID or slug", async () => {
    expect(await requestOf((m) => m.templates.get("password-reset"))).toMatchObject({ url: "/templates/password-reset" });
    expect(await requestOf((m) => m.templates.update("welcome", { html: "<p>Hi</p>", base_version: 2 }))).toEqual({
      method: "PATCH",
      url: "/templates/welcome",
      body: { html: "<p>Hi</p>", base_version: 2 },
    });
    expect(await requestOf((m) => m.templates.render("welcome", { variables: { name: "Ada" } }))).toEqual({
      method: "POST",
      url: "/templates/welcome/render",
      body: { variables: { name: "Ada" } },
    });
    expect(await requestOf((m) => m.templates.create({ name: "Welcome", subject: "Hi", html: "<p>Hi</p>" }))).toMatchObject({
      method: "POST",
      url: "/templates",
    });
    expect(await requestOf((m) => m.templates.delete("tpl_1"))).toMatchObject({ method: "DELETE", url: "/templates/tpl_1" });
  });

  it("call the audience and contact routes, encoding emails in paths", async () => {
    expect(await requestOf((m) => m.audiences.addContacts("aud_1", { emails: ["ada@example.com"] }))).toEqual({
      method: "POST",
      url: "/audiences/aud_1/contacts",
      body: { emails: ["ada@example.com"] },
    });
    expect(await requestOf((m) => m.audiences.removeContact("aud_1", "ada+news@example.com"))).toMatchObject({
      method: "DELETE",
      url: "/audiences/aud_1/contacts/ada%2Bnews%40example.com",
    });
    expect(await requestOf((m) => m.contacts.list({ audience_id: "aud_1", status: "subscribed", q: "ada" }))).toMatchObject({
      url: "/contacts?audience_id=aud_1&status=subscribed&q=ada",
    });
    expect(await requestOf((m) => m.contacts.get("ada@example.com"))).toMatchObject({ url: "/contacts/ada%40example.com" });
    expect(await requestOf((m) => m.contacts.unsubscribe("con_1"))).toEqual({ method: "POST", url: "/contacts/con_1/unsubscribe", body: {} });
    expect(await requestOf((m) => m.contacts.resubscribe("con_1", { audience_id: "aud_1" }))).toEqual({
      method: "POST",
      url: "/contacts/con_1/resubscribe",
      body: { audience_id: "aud_1" },
    });
    expect(
      await requestOf((m) => m.contacts.bulk({ contacts: [{ email: "ada@example.com" }], on_duplicate: "skip" })),
    ).toMatchObject({ method: "POST", url: "/contacts/bulk" });
  });

  it("call the broadcast routes; schedule takes a Date", async () => {
    expect(await requestOf((m) => m.broadcasts.create({ name: "News" }))).toEqual({ method: "POST", url: "/broadcasts", body: { name: "News" } });
    expect(await requestOf((m) => m.broadcasts.send("bc_1"))).toEqual({ method: "POST", url: "/broadcasts/bc_1/send", body: {} });
    const at = new Date("2026-12-24T09:00:00Z");
    expect(await requestOf((m) => m.broadcasts.schedule("bc_1", at))).toEqual({
      method: "POST",
      url: "/broadcasts/bc_1/send",
      body: { scheduled_at: "2026-12-24T09:00:00.000Z" },
    });
    expect(await requestOf((m) => m.broadcasts.cancel("bc_1"))).toMatchObject({ method: "POST", url: "/broadcasts/bc_1/cancel" });
    expect(await requestOf((m) => m.broadcasts.update("bc_1", { template_id: null }))).toEqual({
      method: "PATCH",
      url: "/broadcasts/bc_1",
      body: { template_id: null },
    });
  });

  it("call the webhook endpoint routes next to verify", async () => {
    expect(await requestOf((m) => m.webhooks.create({ url: "https://example.com/hooks", events: ["email.delivered"] }))).toMatchObject({
      method: "POST",
      url: "/webhooks",
    });
    expect(await requestOf((m) => m.webhooks.rotateSecret("whe_1"))).toMatchObject({ method: "POST", url: "/webhooks/whe_1/rotate-secret" });
    expect(await requestOf((m) => m.webhooks.test("whe_1"))).toMatchObject({ method: "POST", url: "/webhooks/whe_1/test" });
    expect(await requestOf((m) => m.webhooks.deliveries("whe_1", { status: "failed" }))).toMatchObject({
      method: "GET",
      url: "/webhooks/whe_1/deliveries?status=failed",
    });
    expect(await requestOf((m) => m.webhooks.delivery("whe_1", "whd_1"))).toMatchObject({ url: "/webhooks/whe_1/deliveries/whd_1" });
    expect(await requestOf((m) => m.webhooks.retryDelivery("whe_1", "whd_1"))).toMatchObject({
      method: "POST",
      url: "/webhooks/whe_1/deliveries/whd_1/retry",
    });
    expect(typeof client(fakeFetch()).webhooks.verify).toBe("function");
  });

  it("call the suppression and inbound routes", async () => {
    expect(await requestOf((m) => m.suppressions.add({ emails: ["ada@example.com"], note: "Asked" }))).toMatchObject({
      method: "POST",
      url: "/suppressions",
    });
    expect(await requestOf((m) => m.suppressions.remove("ada@example.com"))).toMatchObject({
      method: "DELETE",
      url: "/suppressions/ada%40example.com",
    });
    expect(await requestOf((m) => m.inbound.addresses.update("ina_1", { forward_to: null }))).toEqual({
      method: "PATCH",
      url: "/inbound/addresses/ina_1",
      body: { forward_to: null },
    });
    expect(await requestOf((m) => m.inbound.emails.list({ unread: true, limit: 5 }))).toMatchObject({
      url: "/inbound/emails?unread=true&limit=5",
    });
    expect(await requestOf((m) => m.inbound.emails.markRead("inm_1"))).toMatchObject({ method: "POST", url: "/inbound/emails/inm_1/read" });
  });

  it("walk every page with listAll", async () => {
    const fetch = fakeFetch(page([{ id: "con_2" }, { id: "con_1" }], "con_1"), page([{ id: "con_0" }], null));
    const ids: string[] = [];
    for await (const contact of client(fetch).contacts.listAll({ audience_id: "aud_1", limit: 2 })) ids.push(contact.id);
    expect(ids).toEqual(["con_2", "con_1", "con_0"]);
    expect(fetch.calls[1]?.url).toBe("https://mail.example.com/v1/contacts?audience_id=aud_1&limit=2&cursor=con_1");
  });

  it("treat not_found after a lost answer as a finished delete", async () => {
    const fetch = fakeFetch(networkError(), apiError(404, "not_found"));
    const result = await client(fetch, { maxRetries: 1 }).contacts.delete("con_1");
    expect(result).toEqual({ id: "con_1", deleted: true });

    const plain = fakeFetch(apiError(404, "not_found"));
    await expect(client(plain).contacts.delete("con_1")).rejects.toMatchObject({ code: "not_found" });
  });

  it("do not retry a broadcast send, but retry safe calls", async () => {
    const send = fakeFetch(apiError(503, "internal_error"));
    await expect(client(send, { maxRetries: 2 }).broadcasts.send("bc_1")).rejects.toMatchObject({ status: 503 });
    expect(send.calls).toHaveLength(1);

    const render = fakeFetch(apiError(503, "internal_error"), json(200, { subject: "Hi", html: "", text: "", version: 1 }));
    await client(render, { maxRetries: 1 }).templates.render("welcome");
    expect(render.calls).toHaveLength(2);
  });
});
