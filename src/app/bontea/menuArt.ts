// Menu art inferred from names, for the Staff app and the Kiosk: a Drink's backdrop color and a Category's icon.

export type Backdrop = "matcha" | "taro" | "berry" | "cocoa" | "coffee" | "fruit" | "milktea";

// First match wins, so "Dark Mocha Latte" is cocoa, not coffee.
const BACKDROPS: [RegExp, Backdrop][] = [
  [/matcha|green/i, "matcha"],
  [/taro|ube/i, "taro"],
  [/strawberry|red velvet|berry/i, "berry"],
  [/oreo|choco|cookie|mocha/i, "cocoa"],
  [/coffee|latte|macchiato|americano|cappuccino|espresso/i, "coffee"],
  [/mango|passion|lychee|lemon|fruit|citrus/i, "fruit"],
];
export const backdropFor = (drinkName: string): Backdrop => BACKDROPS.find(([re]) => re.test(drinkName))?.[1] ?? "milktea";

// 24px icon paths from the canvas, one per kind of Category.
export const ALL_ICON = "M4 4h6v6H4Z M14 4h6v6h-6Z M4 14h6v6H4Z M14 14h6v6h-6Z";
const CUP = "M6 8h12l-1.4 12.2a1 1 0 0 1-1 .8H8.4a1 1 0 0 1-1-.8Z M5 8h14 M13 8l2-6";
const CATEGORY_ICONS: [RegExp, string][] = [
  [/premium/i, "M5 9h11l-1.3 11.2a1 1 0 0 1-1 .8H7.3a1 1 0 0 1-1-.8Z M4 9h13 M11 9l1.5-6 M20 3v4 M18 5h4"],
  [/combo/i, "M12 3 3 7.5l9 4.5 9-4.5Z M3 12l9 4.5 9-4.5 M3 16.5 12 21l9-4.5"],
  [/cheesecake/i, "M3 20h18v-8L3 16Z M3 16v4 M3 16l18-4 M14.5 7a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0Z"],
  [/oreo/i, "M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0Z M9 9h.01 M15 10h.01 M10 15h.01 M15 15h.01 M12 12h.01"],
  [/yogurt/i, "M5 9h14l-1.7 10.3a2 2 0 0 1-2 1.7H8.7a2 2 0 0 1-2-1.7Z M4 9h16 M8 9a4 4 0 0 1 8 0"],
  [/citrus/i, "M4 13c0-5 4-9 9-9 2 0 3 1 4.5 1.5S20 6 20 8c0 1 1 2 1 3 0 5-4 9-9 9-1.5 0-2.5-1-4-1.5S5 17 5 16c0-1-1-2-1-3Z M9 14c1-2 3-4 6-5"],
  [/fruit/i, "M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0Z M6.5 12a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0 -11 0Z M12 6.5v11 M7.2 9.25l9.6 5.5 M16.8 9.25l-9.6 5.5"],
  [/hot/i, "M4 10h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5Z M16 12h1.5a2.5 2.5 0 0 1 0 5H16 M8 3c-1 1.2 1 2.3 0 3.5 M12 3c-1 1.2 1 2.3 0 3.5"],
  [/coffee/i, "M6 4h12l-1.6 16.2a1 1 0 0 1-1 .8H8.6a1 1 0 0 1-1-.8Z M9 9h3v3H9Z M12.5 12.5h3v3h-3Z"],
  [/milk ?tea/i, `${CUP} M9.5 17h.01 M12 18h.01 M14.5 17h.01`],
  [/pizza/i, "M12 21 3.5 5.5a14 14 0 0 1 17 0Z M4.8 8a11 11 0 0 1 14.4 0 M10 10.5h.01 M14 12h.01 M11.5 15h.01"],
];
export const categoryIcon = (categoryName: string) => CATEGORY_ICONS.find(([re]) => re.test(categoryName))?.[1] ?? CUP;
