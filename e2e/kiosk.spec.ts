import { expect, test } from "@playwright/test";

// Spec story 21: checkout is one guided flow in four steps (Your cart, Pickup or Delivery, Your details, Payment).
// A Customer picks a Drink in its sheet, adds it, opens checkout, walks the four steps and places the order; each step
// is in the URL (?view=checkout&step=N) so the phone's back button goes back one step.
test("Kiosk: pick a Drink → four checkout steps → the order page", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /^Brown Sugar Pearl Milk Tea/ }).first().click();
  await page.getByRole("radio", { name: /^Large/ }).click();
  await page.getByRole("button", { name: /Add to cart · ₱145/ }).click();

  await page.getByRole("link", { name: "View cart" }).click(); // the phone's cart bar (≥768px: "Check out · ₱145")
  await expect(page).toHaveURL(/\?view=checkout&step=1$/);
  const step = (name: string) => expect(page.getByRole("heading", { level: 1, name })).toBeAttached(); // visually hidden on a phone
  const next = page.getByRole("button", { name: "Continue" });

  await step("Your cart"); // 1
  await next.click();
  await step("Pickup or Delivery"); // 2: Pickup is the default
  await expect(page).toHaveURL(/step=2$/);
  await page.goBack(); // the phone's back button goes back one step
  await step("Your cart");
  await next.click();
  await next.click();

  await step("Your details"); // 3
  await expect(next).toBeDisabled(); // says what's missing
  await expect(page.getByText("Add your first name.").filter({ visible: true })).toBeVisible();
  await page.getByLabel("Your first name").fill("Bea");
  await next.click();

  await step("Payment"); // 4: cash at the counter is the default for Pickup
  await page.getByRole("button", { name: "Place order" }).click();

  await expect(page).toHaveURL(/\/order\/[\w-]{20,}$/);
  await expect(page.getByText(/^#\d{3}$/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Pay at the counter" })).toBeVisible();

  // "Your orders" reads the Orders saved on this phone in one go, with their Drinks.
  const no = (await page.getByText(/^#\d{3}$/).textContent())!;
  await page.goto("/orders");
  await expect(page.getByText(no).first()).toBeVisible();
  await expect(page.getByText("Brown Sugar Pearl Milk Tea").first()).toBeVisible();
});
