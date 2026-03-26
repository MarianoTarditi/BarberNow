import { expect, test } from "@playwright/test";

test("admin can create, reschedule, cancel and block agenda ranges", async ({ page }) => {
  await page.goto("/admin");

  await page.getByLabel("Fecha").fill("2026-03-28");
  await page.getByLabel("Servicio").selectOption("svc-corte-clasico");
  await page.getByLabel("Cliente").fill("Cliente Admin");
  await page.getByLabel("Contacto").fill("admin@mail.com");
  await page.getByLabel("Hora").fill("10:00");
  await page.getByRole("button", { name: /Crear turno/i }).click();

  await expect(page.getByText(/Turno creado/i)).toBeVisible();

  const rowTimeInput = page.locator('.appointment input[type="time"]').first();
  await rowTimeInput.fill("10:15");
  await rowTimeInput.blur();

  await expect(page.getByText(/Turno reprogramado/i)).toBeVisible();

  await page.getByRole("button", { name: /Cancelar/i }).first().click();

  await expect(page.getByText(/Turno cancelado/i)).toBeVisible();

  await page.getByLabel("Desde").fill("13:00");
  await page.getByLabel("Hasta").fill("14:00");
  await page.getByRole("button", { name: /Crear bloqueo/i }).click();

  await expect(page.getByText(/Bloqueo creado/i)).toBeVisible();
});
