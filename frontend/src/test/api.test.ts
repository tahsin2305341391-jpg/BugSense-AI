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
