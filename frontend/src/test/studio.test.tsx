import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { TooltipProvider } from "@/components/ui/tooltip";
import Studio, { reportMarkdown, validate } from "@/pages/Studio";
import { mockFetch, prediction } from "./fixtures";

const models = { selected_model: "ann", config: null, models: [
  { name: "ann", display_name: "ANN", loaded: true, selected: true, test_metrics: { mean_macro_f1: 0.3643 } },
  { name: "textcnn", display_name: "TextCNN", loaded: true, selected: false, test_metrics: { mean_macro_f1: 0.3101 } },
] };

const renderStudio = () => render(<MemoryRouter><TooltipProvider><Studio /></TooltipProvider></MemoryRouter>);
afterEach(() => vi.unstubAllGlobals());

describe("validation", () => {
  it("requires a meaningful title and limits lengths", () => {
    expect(validate("  ", "").title).toMatch(/at least 3/);
    expect(validate("x".repeat(301), "").title).toMatch(/under 300/);
    expect(validate("Valid", "y".repeat(20001)).body).toMatch(/20,000/);
    expect(validate("Valid title", "")).toEqual({});
  });
});

describe("report", () => {
  it("includes every class probability and labels the team as rule-based", () => {
    const md = reportMarkdown(prediction);
    expect(md).toContain("| Priority | Low | 68.14% |");
    expect(md).toContain("- Documentation: 0.40%");
    expect(md).toContain("Recommended team (rule-based)");
    expect(md).toMatch(/not guarantees of correctness/);
  });
});

describe("Prediction Studio", () => {
  it("blocks submission with an empty title", async () => {
    const f = mockFetch({ "GET /api/models": () => ({ body: models }) });
    renderStudio();
    await userEvent.click(screen.getByRole("button", { name: /classify issue/i }));
    expect(await screen.findByText(/at least 3 characters/)).toBeInTheDocument();
    expect(f.mock.calls.some(([u]) => String(u).includes("/api/predict"))).toBe(false);
  });

  it("sends the issue to the API and renders the model output", async () => {
    let sent: Record<string, unknown> = {};
    mockFetch({
      "GET /api/models": () => ({ body: models }),
      "POST /api/predict": (init) => { sent = JSON.parse(String(init?.body)); return { status: 201, body: prediction }; },
    });
    renderStudio();
    await userEvent.click(screen.getByRole("button", { name: "Login crash" }));
    await userEvent.click(screen.getByRole("radio", { name: /TextCNN/ }));
    await userEvent.click(screen.getByRole("button", { name: /classify issue/i }));
    expect(await screen.findByText("Frontend Engineering + QA")).toBeInTheDocument();
    expect(sent).toEqual({ title: prediction.title, body: prediction.body, model: "textcnn" });
    expect(screen.getByText("Rule-based")).toBeInTheDocument();
    expect(screen.getAllByText("68.1%").length).toBeGreaterThan(0);
    const tokens = screen.getByLabelText("Tokens sent to the model");
    expect(within(tokens).getByText("zzqx")).toHaveAttribute("title", expect.stringMatching(/UNK/));
  });

  it("explains when the model is unavailable instead of showing a result", async () => {
    mockFetch({
      "GET /api/models": () => ({ body: models }),
      "POST /api/predict": () => ({ status: 503, body: { error: { code: "model_unavailable", message: "Model 'ann' is unavailable: Checkpoint not found" } } }),
    });
    renderStudio();
    await userEvent.type(screen.getByLabelText("Issue title"), "Something broke");
    await userEvent.click(screen.getByRole("button", { name: /classify issue/i }));
    expect(await screen.findByText(/isn't loaded on the server/)).toBeInTheDocument();
    expect(screen.queryByText("Rule-based")).not.toBeInTheDocument();
  });
});
