import { describe, expect, it } from "vitest";
import { fitInside } from "./logo";

describe("fitInside", () => {
  it("shrinks wide and tall images to the box, keeping proportions", () => {
    expect(fitInside(1200, 300, 600, 600)).toEqual({ w: 600, h: 150 });
    expect(fitInside(300, 1200, 134, 50)).toEqual({ w: 12.5, h: 50 });
  });

  it("never enlarges a small image", () => {
    expect(fitInside(40, 20, 600, 600)).toEqual({ w: 40, h: 20 });
  });

  it("returns an empty box for an image without size", () => {
    expect(fitInside(0, 10, 100, 100)).toEqual({ w: 0, h: 0 });
  });
});
