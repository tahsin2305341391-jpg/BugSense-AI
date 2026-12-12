import { cap, num, pct } from "@/lib/utils";
import { qs } from "@/lib/api";

describe("formatting helpers", () => {
  it("formats percentages and handles missing values", () => {
    expect(pct(0.6049704553354188)).toBe("60.5%");
    expect(pct(0.36429873379761535, 2)).toBe("36.43%");
    expect(pct(null)).toBe("—");
  });
  it("formats integers with separators", () => {
    expect(num(114073)).toBe("114,073");
    expect(num(undefined)).toBe("—");
  });
  it("capitalises class names", () => expect(cap("documentation")).toBe("Documentation"));
  it("builds query strings without empty params", () => {
    expect(qs({ q: "crash", page: 2, model: undefined, category: "" })).toBe("?q=crash&page=2");
    expect(qs({})).toBe("");
  });
});
