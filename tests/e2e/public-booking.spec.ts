import { expect, test } from "@playwright/test";

test("customer can reserve a public booking", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });

  await expect(page.getByRole("button", { name: /Corte cl.sico/i })).toBeVisible();
  await page.getByRole("button", { name: /Corte cl.sico/i }).click();
  await page.getByLabel("Fecha").fill("2026-03-27");
  await expect(page.locator(".slot-button").first()).toBeVisible();
  await page.locator(".slot-button").first().click();
  await page.getByLabel("Nombre y apellido").fill("Juan Pérez");
  await page.getByLabel("Teléfono").fill("+54 11 1234-5678");
  await page.getByLabel("Email").fill("juan@mail.com");
  await page.getByRole("button", { name: /Confirmar turno/i }).click();

  await expect(page.getByText("Turno confirmado", { exact: true })).toBeVisible();
  await expect(page.getByText(/mail enviado|pendiente de envío/i)).toBeVisible();
});
