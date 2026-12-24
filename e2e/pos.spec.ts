import { expect, test, type Page } from "@playwright/test";

/** Day one through the real screens: Owner adds a Staff member and activates this browser as a Shop device; PIN sign-in. */
async function openTill(page: Page, staffName: string, pin: string) {
  await page.goto("/admin/sign-in");
  await page.getByLabel("Email").fill(process.env.E2E_OWNER_EMAIL!);
  await page.getByLabel("Password", { exact: true }).fill(process.env.E2E_OWNER_PASSWORD!); // not "Show password"
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin$/);

  await page.goto("/admin/staff");
  await page.getByLabel("Name", { exact: true }).fill(staffName);
  await page.getByLabel("PIN", { exact: true }).fill(pin);
  await page.getByRole("button", { name: "Add Staff" }).click();
  await expect(page.getByRole("button", { name: `Deactivate ${staffName}` })).toBeVisible();

  await page.goto("/admin/devices");
  await page.getByLabel("Device name").fill(`${staffName}'s tablet`);
  await page.getByRole("button", { name: "Generate activation code" }).click();
  const code = (await page.locator("output.ad-code-v").textContent())!.trim();

  await page.goto("/staff/activate");
  await page.getByLabel("Activation code").fill(code);
  await page.getByRole("button", { name: "Activate" }).click();
  await page.getByLabel("PIN, 4 digits").fill(pin);
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page).toHaveURL(/\/staff$/);
}

const addDrink = async (page: Page, name: RegExp) => {
  await page.getByRole("button", { name }).click(); // opens with the usual choices picked
  await page.getByRole("dialog").getByRole("button", { name: /^Add to order/ }).click();
};

// The step-count promise (spec stories 44, 49): a walk-in Order takes 3 taps — a Drink, Add to order, then the payment.
test("POS: a Drink opens with the usual choices, one tap adds it, one tap pays, and it's Preparing on the Order board", async ({ page }) => {
  await openTill(page, "Ana", "2468");

  await addDrink(page, /^Matcha Latte/); // 1–2. a Drink, usual choices
  await expect(page.getByText("Regular · 50% · Less ice")).toBeVisible();
  await page.getByRole("button", { name: "Cash", exact: true }).click(); // 3. paid
  await expect(page.getByRole("status").filter({ hasText: /Order #\d{3} paid/ })).toBeVisible();

  await page.getByRole("link", { name: "Order board" }).click();
  const brewing = page.getByRole("region", { name: /^Preparing/ });
  await expect(brewing.getByRole("article", { name: /^Order #\d{3}/ }).getByText("Matcha Latte")).toBeVisible();
  await page.waitForTimeout(7_000); // polls with nothing changed keep the board as it was
  await expect(brewing.getByRole("article", { name: /^Order #\d{3}/ }).getByText("Matcha Latte")).toBeVisible();

  await page.getByRole("button", { name: "Pause Kiosk orders" }).click();
  await expect(page.getByRole("button", { name: "Kiosk paused · Resume" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Kiosk paused · Resume" }).click();
  await expect(page.getByRole("button", { name: "Pause Kiosk orders" })).toHaveAttribute("aria-pressed", "false");
});

test("POS: Staff set Size, Sugar level, Ice level and Add-ons before adding a Drink", async ({ page }) => {
  await openTill(page, "Dina", "4826");

  await page.getByRole("button", { name: /^Matcha Latte/ }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("radio", { name: /^Large/ }).click();
  await sheet.getByRole("radio", { name: "100%" }).click();
  await sheet.getByRole("radio", { name: "No ice" }).click();
  await sheet.getByRole("button", { name: /^Pearls/ }).click();
  await sheet.getByRole("button", { name: "Add to order · ₱170" }).click(); // ₱155 Large + ₱15 Pearls
  await expect(page.getByText("Large · 100% · No ice · Pearls")).toBeVisible();
});

test("POS: the current order survives a visit to the Order board, and Switch staff signs out", async ({ page }) => {
  await openTill(page, "Cara", "3690");

  await addDrink(page, /^Matcha Latte/);
  await page.getByRole("link", { name: "Order board" }).click();
  await expect(page).toHaveURL(/\/staff\/board$/);
  await page.getByRole("link", { name: "Take order" }).click();
  await expect(page.getByText("Regular · 50% · Less ice")).toBeVisible();

  await page.getByRole("button", { name: /^Signed in as Cara/ }).click(); // the Staff menu
  await page.getByRole("button", { name: "Switch staff", exact: true }).click();
  await expect(page).toHaveURL(/\/staff\/sign-in$/);
  await page.goto("/staff"); // nobody may act as Cara until a PIN is entered
  await expect(page).toHaveURL(/\/staff\/sign-in$/);
});

test("POS: Senior/PWD discount only on the holder's ticked Drink", async ({ page }) => {
  await openTill(page, "Ben", "1357");

  await addDrink(page, /^Brown Sugar Pearl Milk Tea/); // ₱120, the holder's
  await addDrink(page, /^Wintermelon Milk Tea/); // ₱110, a friend's
  await page.getByRole("button", { name: "Apply Senior/PWD discount" }).click();
  await page.getByLabel("Holder's name").fill("Test Holder");
  await page.getByLabel("Senior/PWD ID number").fill("TEST-001");
  await page.getByRole("dialog").getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.getByRole("button", { name: "Cash", exact: true })).toBeDisabled(); // no Drink ticked yet
  await page.getByLabel("Senior/PWD holder's own Drink").first().check();
  await expect(page.getByText("−₱24")).toBeVisible(); // 20% of ₱120 only (shop is non-VAT)
  await page.getByRole("button", { name: "Cash", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: /Order #\d{3} paid/ })).toBeVisible();
});

type Fakes = { paper: number[]; printerOn: boolean; prints: number; notes: number };

/** A pretend Bluetooth printer: its bytes land in window.paper, and like a real one it refuses a write during another. */
const fakePrinter = () => {
  const w = window as unknown as Fakes;
  Object.assign(w, { paper: [], printerOn: true, prints: 0 });
  let writing = false;
  const writeValueWithResponse = async (chunk: Uint8Array) => {
    if (writing) throw new Error("GATT operation already in progress.");
    writing = true;
    await new Promise((r) => setTimeout(r));
    writing = false;
    w.paper.push(...chunk);
  };
  const server = { getPrimaryServices: async () => [{ getCharacteristics: async () => [{ properties: { write: true }, writeValueWithResponse }] }] };
  const connect = async () => {
    if (!w.printerOn) throw new Error("Bluetooth Device is no longer in range.");
    return server;
  };
  Object.defineProperty(navigator, "bluetooth", { value: { requestDevice: async () => ({ name: "Test printer", gatt: { connect } }) } });
  window.print = () => void w.prints++;
};

test("POS: with auto-print on, each Order's slip prints as it's placed, one at a time", async ({ page }) => {
  await page.addInitScript(fakePrinter);
  await openTill(page, "Gia", "8642");
  const printWith = async (method: string) => {
    await page.getByRole("button", { name: "Printer settings" }).click();
    await page.getByLabel("Print the Order slip when an order is placed").check();
    await page.getByLabel("Print with").selectOption(method);
    if (method === "Bluetooth printer") await page.getByRole("button", { name: "Choose the printer" }).click();
    if (method === "Bluetooth printer") await expect(page.getByRole("button", { name: "Test printer · Change" })).toBeVisible();
    await page.keyboard.press("Escape");
  };
  const placeOrder = async (drink: RegExp) => {
    await addDrink(page, drink);
    await page.getByRole("button", { name: "Cash", exact: true }).click();
    return (await page.getByRole("status").filter({ hasText: /Order #\d{3} paid/ }).textContent())!.match(/#\d{3}/)![0];
  };
  /** Order numbers of the slips on paper, down to their last line. */
  const printed = async () => {
    const text = await page.evaluate(() => (window as unknown as Fakes).paper.map((b) => String.fromCharCode(b)).join(""));
    return [...text.matchAll(/(#\d{3})\n[^#]*not an official receipt/g)].map((m) => m[1]);
  };

  await printWith("Bluetooth printer");
  const first = await placeOrder(/^Matcha Latte/);
  const second = await placeOrder(/^Wintermelon Milk Tea/); // while the first slip still prints
  await expect.poll(printed).toEqual([first, second]);

  await page.evaluate(() => void ((window as unknown as Fakes).printerOn = false));
  const third = await placeOrder(/^Matcha Latte/); // still placed, and Staff learn which slip is missing
  await expect(page.getByText(`Order slip ${third} didn't print.`)).toBeVisible();
  await page.evaluate(() => void ((window as unknown as Fakes).printerOn = true));
  await page.getByRole("button", { name: "Print again" }).click();
  await expect.poll(printed).toEqual([first, second, third]);

  await printWith("Browser print");
  const fourth = await placeOrder(/^Matcha Latte/);
  await expect.poll(() => page.evaluate(() => (window as unknown as Fakes).prints)).toBe(1);
  await page.emulateMedia({ media: "print" }); // on paper: that slip alone
  await expect(page.getByRole("article")).toContainText(fourth);
  await expect(page.getByRole("button")).toHaveCount(0);
});

// Story 56, for every Channel: the bar hears an Order rung up at the counter too.
test("A new Order rings on every Staff tablet, and a toast names it on the others", async ({ page, browser }) => {
  const fakeSound = () => {
    const w = window as unknown as Fakes & { AudioContext: unknown };
    w.notes = 0;
    const param = { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} };
    const node = { frequency: param, gain: param, connect: (to: unknown) => to, start: () => void w.notes++, stop() {} };
    w.AudioContext = class {
      state = "running";
      currentTime = 0;
      resume = async () => {};
      createOscillator = () => node;
      createGain = () => node;
    };
  };
  const counter = page;
  const bar = await (await browser.newContext()).newPage();
  for (const tablet of [counter, bar]) await tablet.addInitScript(fakeSound);
  await openTill(counter, "Hana", "9753");
  await openTill(bar, "Ivy", "7531");
  await bar.getByRole("link", { name: "Order board" }).click(); // any tap turns the sound on

  await addDrink(counter, /^Matcha Latte/);
  await counter.getByRole("button", { name: "Cash", exact: true }).click();
  await expect(bar.getByText(/^New Counter order #\d{3}$/)).toBeVisible();
  for (const tablet of [counter, bar]) await expect.poll(() => tablet.evaluate(() => (window as unknown as Fakes).notes)).toBeGreaterThan(0);
  await expect(counter.getByText(/^New Counter order/)).toHaveCount(0); // it just said "paid"
});

// The Kiosk reads the menu and shop settings from a cache (lib/shop), so each change must expire it at once.
test("Kiosk: an Owner's Sold out and a Staff pause show on the Kiosk at once, and undo the same way", async ({ page, context }) => {
  await openTill(page, "Eli", "5791");
  const kiosk = await context.newPage();
  const wintermelon = (soldOut: boolean) =>
    kiosk.getByRole("button", { name: soldOut ? /^Wintermelon Milk Tea, from .*, Sold out$/ : /^Wintermelon Milk Tea, from ₱\d+$/ }).first();
  const reload = async () => {
    await kiosk.goto("/");
    await kiosk.getByRole("button", { name: "All", exact: true }).click(); // it opens on Bestsellers
  };
  await reload();
  await expect(wintermelon(false)).toBeVisible();

  const onSale = page.getByRole("switch", { name: "Wintermelon Milk Tea on sale" });
  await page.goto("/admin/menu");
  await onSale.click();
  await expect(onSale).toHaveAttribute("aria-checked", "false");
  await reload();
  await expect(wintermelon(true)).toBeVisible();
  await onSale.click();
  await expect(onSale).toHaveAttribute("aria-checked", "true");
  await reload();
  await expect(wintermelon(false)).toBeVisible();

  await page.goto("/staff");
  await page.getByRole("button", { name: "Pause Kiosk orders" }).click();
  await expect(page.getByRole("button", { name: "Kiosk paused · Resume" })).toBeVisible();
  await kiosk.goto("/");
  await expect(kiosk.getByRole("heading", { name: "We're catching up" })).toBeVisible();
  await page.getByRole("button", { name: "Kiosk paused · Resume" }).click();
  await expect(page.getByRole("button", { name: "Pause Kiosk orders" })).toBeVisible();
  await reload();
  await expect(wintermelon(false)).toBeVisible();
});
