import { describe, expect, it } from "vitest";
import {
  CHARS_PER_TYPING_WORD,
  WPM_SMOOTHING,
  calculateCharacterWpm,
  smoothWpm,
} from "./wpm.ts";

describe("calculateCharacterWpm", () => {
  it("uses five correct characters as one typing word", () => {
    expect(calculateCharacterWpm(CHARS_PER_TYPING_WORD, 60000)).toBe(1);
  });

  it("uses elapsed milliseconds instead of whole seconds", () => {
    expect(calculateCharacterWpm(10, 3000)).toBe(40);
  });

  it("returns zero before there is enough input or time", () => {
    expect(calculateCharacterWpm(0, 3000)).toBe(0);
    expect(calculateCharacterWpm(10, 0)).toBe(0);
  });
});

describe("smoothWpm", () => {
  it("seeds the first displayed value from the first raw value", () => {
    expect(smoothWpm(0, 40)).toBe(40);
  });

  it("moves partway toward the next raw value", () => {
    expect(smoothWpm(40, 60)).toBe(
      40 * (1 - WPM_SMOOTHING) + 60 * WPM_SMOOTHING,
    );
  });
});
