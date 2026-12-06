import { expect, test, type Page } from "@playwright/test";

/** Day one through the real screens: Owner adds a Staff member and activates this browser as a Shop device; PIN sign-in. */
async function openTill(page: Page, staffName: string, pin: string) {
  await page.goto("/admin/sign-in");
  await page.getByLabel("Email").fill(process.env.E2E_OWNER_EMAIL!);
  await page.getByLabel("Password").fill(process.env.E2E_OWNER_PASSWORD!);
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
