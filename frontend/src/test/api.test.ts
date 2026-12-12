import { api, ApiError } from "@/lib/api";
import { mockFetch } from "./fixtures";

afterEach(() => vi.unstubAllGlobals());

describe("api client", () => {
  it("surfaces structured backend errors", async () => {
    mockFetch({ "POST /api/predict": () => ({ status: 503, body: { error: { code: "model_unavailable", message: "Checkpoint not found: models/best_ann.pt" } } }) });
    await expect(api.predict({ title: "Crash", body: "", model: "ann" })).rejects.toMatchObject({
      status: 503, code: "model_unavailable", message: "Checkpoint not found: models/best_ann.pt",
    });
  });
  it("reports network failures clearly", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Failed to fetch"); }));
    const err = await api.health().catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.code).toBe("network_error");
  });
  it("passes filters to the history endpoint", async () => {
    const f = mockFetch({ "GET /api/predictions": () => ({ body: { items: [], total: 0, page: 1, page_size: 10, pages: 1 } }) });
    await api.predictions({ q: "login", model: "ann", page: 1 });
    expect(f.mock.calls[0][0]).toBe("/api/predictions?q=login&model=ann&page=1");
  });
});

describe("anonymous client id", () => {
  it("sends a stable X-Client-Id header on every request", async () => {
    const f = mockFetch({ "GET /api/analytics": () => ({ body: {} }) });
    await api.analytics();
    await api.analytics();
    const h1 = (f.mock.calls[0][1] as RequestInit).headers as Record<string, string>;
    const h2 = (f.mock.calls[1][1] as RequestInit).headers as Record<string, string>;
    expect(h1["X-Client-Id"]).toMatch(/^[0-9a-f]{32}$/);
    expect(h2["X-Client-Id"]).toBe(h1["X-Client-Id"]);
  });
  it("exports CSV with the client header and server filename", async () => {
    const fn = vi.fn(async () => new Response("id,title\n1,x\n", { status: 200, headers: { "Content-Disposition": 'attachment; filename="bugsense-predictions-1.csv"' } }));
    vi.stubGlobal("fetch", fn);
    const out = await api.exportCsv({ model: "ann" });
    expect(out).toEqual({ text: "id,title\n1,x\n", filename: "bugsense-predictions-1.csv" });
    expect((fn.mock.calls[0] as unknown[])[0]).toBe("/api/export/csv?model=ann");
  });
});
