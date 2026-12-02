import { describe, expect, it } from "vitest";
import { backdropFor, categoryIcon } from "./menuArt";

describe("menu art", () => {
  it("picks a Drink's backdrop from its name, first match wins", () => {
    expect(backdropFor("Matcha Latte")).toBe("matcha");
    expect(backdropFor("Ube Cheesecake")).toBe("taro");
    expect(backdropFor("Strawberry Cheesecake")).toBe("berry");
    expect(backdropFor("Dark Mocha Latte")).toBe("cocoa");
    expect(backdropFor("Iced Spanish Latte")).toBe("coffee");
    expect(backdropFor("Mango")).toBe("fruit");
    expect(backdropFor("Brown Sugar Pearl Milk Tea")).toBe("milktea");
  });

  it("picks a Category's icon from its name, with a cup for anything else", () => {
    expect(categoryIcon("Premium Milk Tea")).not.toBe(categoryIcon("Milk tea"));
    expect(categoryIcon("Hot Coffee")).toBe(categoryIcon("Hot Blends"));
    expect(categoryIcon("Snacks")).toMatch(/^M6 8h12/);
  });
});
