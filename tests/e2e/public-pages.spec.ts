import { expect, test } from "@playwright/test";

test("landing page explains grounded document answers", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Ask your documents. Verify every answer." })).toBeVisible();
  await expect(page.getByRole("link", { name: "Start with your PDFs" })).toHaveAttribute("href", "/dashboard");
  await page.getByRole("link", { name: "See how RAG works" }).click();
  await expect(page.getByRole("heading", { name: "Your files become evidence, not a guessing game." })).toBeVisible();
});

test("login exposes accessible email and password controls", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await expect(page.getByLabel("Email")).toHaveAttribute("type", "email");
  await expect(page.getByLabel("Password")).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "New here? Create an account" }).click();
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
});
