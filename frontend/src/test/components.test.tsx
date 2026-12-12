import { render, screen } from "@testing-library/react";
import { ConfusionMatrix } from "@/components/charts/Charts";
import { ProbabilityBars } from "@/components/Readout";
import { prediction } from "./fixtures";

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
