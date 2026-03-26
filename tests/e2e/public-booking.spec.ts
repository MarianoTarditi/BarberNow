import { expect, test } from "@playwright/test";

test("customer can reserve a public booking", async ({ page }) => {
  await page.goto("/book");

  await page.getByRole("button", { name: /Corte clásico/i }).click();
  await page.getByLabel("Fecha").fill("2026-03-27");
  await page.getByRole("button", { name: /09:00/i }).click();
  await page.getByLabel("Nombre y apellido").fill("Juan Pérez");
  await page.getByLabel("Contacto").fill("juan@mail.com");
  await page.getByRole("button", { name: /Confirmar turno/i }).click();

  await expect(page.getByText(/Turno confirmado/i)).toBeVisible();
});
