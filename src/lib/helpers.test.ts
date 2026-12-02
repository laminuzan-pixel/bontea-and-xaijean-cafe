import { describe, expect, it } from "vitest";
import { formatPeso, parsePeso } from "./money";
import { clock12, manilaClock, manilaDate } from "./time";

describe("formatPeso", () => {
  it("formats integer centavos as pesos", () => {
    expect(formatPeso(14500)).toBe("₱145");
    expect(formatPeso(128400)).toBe("₱1,284");
    expect(formatPeso(3429)).toBe("₱34.29");
    expect(formatPeso(5)).toBe("₱0.05");
  });
});

describe("parsePeso", () => {
  it("turns a typed peso amount into centavos, and blank into null", () => {
    expect(parsePeso("145")).toBe(14500);
    expect(parsePeso(" 19.99 ")).toBe(1999);
    expect(parsePeso("")).toBeNull();
    expect(parsePeso("abc")).toBeNaN();
  });
});

describe("manilaClock", () => {
  it("is the Manila weekday (0 = Sunday) and HH:MM", () => {
    // Saturday 2026-11-14 23:59 Manila is 15:59 UTC; a minute later it's Sunday 00:00.
    expect(manilaClock(new Date("2026-11-14T15:59:00Z"))).toEqual({ weekday: 6, time: "23:59" });
    expect(manilaClock(new Date("2026-11-14T16:00:00Z"))).toEqual({ weekday: 0, time: "00:00" });
  });
});

describe("manilaDate", () => {
  it("is the Asia/Manila calendar date, which rolls over at 16:00 UTC", () => {
    expect(manilaDate(new Date("2026-11-14T15:59:59Z"))).toBe("2026-11-14");
    expect(manilaDate(new Date("2026-11-14T16:00:00Z"))).toBe("2026-11-15");
  });
});

describe("clock12", () => {
  it("turns HH:MM into 12-hour time", () => {
    expect(["00:00", "09:30", "12:00", "13:05", "23:59"].map(clock12)).toEqual(["12:00 AM", "9:30 AM", "12:00 PM", "1:05 PM", "11:59 PM"]);
  });
});
