import { render, screen, fireEvent } from "@testing-library/react";
import { ConfusionMatrix } from "@/components/charts/Charts";
import { ProbabilityBars } from "@/components/Readout";
import { prediction } from "./fixtures";
import { ErrorState } from "@/components/states";

describe("ConfusionMatrix", () => {
  it("renders counts with row shares", () => {
    render(<ConfusionMatrix title="ANN Priority" labels={["low", "medium", "high"]} matrix={[[13239, 3853, 3564], [899, 490, 563], [92, 121, 195]]} />);
    expect(screen.getByRole("table", { name: /ANN Priority confusion matrix/ })).toBeInTheDocument();
    expect(screen.getByText("13,239")).toBeInTheDocument();
    expect(screen.getByTitle("Actual high, predicted high: 195 (47.8% of row)")).toBeInTheDocument();
  });
});

describe("ProbabilityBars", () => {
  it("exposes each class as an accessible meter", () => {
    render(<ProbabilityBars task="issue_category" result={prediction.issue_category} />);
    const meters = screen.getAllByRole("meter");
    expect(meters).toHaveLength(5);
    expect(screen.getByRole("meter", { name: "Bug probability" })).toHaveAttribute("aria-valuenow", "97");
  });
});


describe("ErrorState", () => {
  it("shows an accessible error and supports retry", () => {
    const retry = vi.fn();
    render(<ErrorState error={new Error("Connection failed")} onRetry={retry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Connection failed");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("omits retry when no callback is supplied", () => {
    render(<ErrorState error={new Error("Unavailable")} />);
    expect(screen.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument();
  });
});
