import { expect, test } from "@playwright/test";

test("admin can create, reschedule, cancel and block agenda ranges", async ({ page }) => {
  await page.goto("/admin/login");
  await page.getByLabel("Email (admin)").fill("zurdotarditi@gmail.com");
  await page.getByLabel(/Contrase/i).fill("BarberNow123!");
  await Promise.all([
    page.waitForURL(/\/admin$/, { timeout: 15_000 }),
    page.getByRole("button", { name: /Iniciar sesi.n/i }).click(),
  ]);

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

  await page.getByRole("button", { name: /Cerrar sesi.n/i }).click();
  await expect(page).toHaveURL(/\/admin\/login$/);
});

test("admin can edit and delete services from dashboard", async ({ page }) => {
  await page.goto("/admin/login");
  await page.getByLabel("Email (admin)").fill("zurdotarditi@gmail.com");
  await page.getByLabel(/Contrase/i).fill("BarberNow123!");
  await Promise.all([
    page.waitForURL(/\/admin$/, { timeout: 15_000 }),
    page.getByRole("button", { name: /Iniciar sesi.n/i }).click(),
  ]);

  const servicesCard = page.locator("h3", { hasText: "Servicios" }).locator("..").locator("..");

  await servicesCard.getByLabel("Nombre").fill("Servicio temporal");
  await servicesCard.getByLabel("Descripción").fill("Servicio para prueba de edición y borrado.");
  await servicesCard.getByLabel("Duración (min)").fill("30");
  await servicesCard.getByLabel("Precio referencial").fill("15000");
  await servicesCard.getByRole("button", { name: /Guardar servicio/i }).click();

  await expect(page.getByText(/Servicio guardado/i)).toBeVisible();

  const serviceCard = servicesCard.locator(".appointment", { hasText: "Servicio temporal" });
  await serviceCard.getByRole("button", { name: /Editar/i }).click();
  await servicesCard.getByLabel("Nombre").fill("Servicio temporal editado");
  await servicesCard.getByRole("button", { name: /Actualizar servicio/i }).click();

  await expect(page.getByText(/Servicio actualizado/i)).toBeVisible();
  await expect(servicesCard.getByText(/Servicio temporal editado/i)).toBeVisible();

  const updatedServiceCard = servicesCard.locator(".appointment", { hasText: "Servicio temporal editado" });
  await updatedServiceCard.getByRole("button", { name: /Borrar/i }).click();

  await expect(page.getByText(/Servicio eliminado/i)).toBeVisible();
  await expect(servicesCard.getByText(/Servicio temporal editado/i)).toHaveCount(0);
});
