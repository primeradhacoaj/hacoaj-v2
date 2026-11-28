import { expect, test } from "@playwright/test";

test("sin sesión, el panel técnico lleva al login", async ({ page }) => {
  await page.goto("/panel");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Bienvenido" })).toBeVisible();
});

test("sin sesión, el menú del jugador lleva al login", async ({ page }) => {
  await page.goto("/menu");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Bienvenido" })).toBeVisible();
});

test("el login con los campos vacíos muestra los errores y no avanza", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page.getByText("Ingresá tu usuario")).toBeVisible();
  await expect(page.getByText("Ingresá tu contraseña")).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});
