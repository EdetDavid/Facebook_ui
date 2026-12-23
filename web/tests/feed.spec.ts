import { expect, test } from "@playwright/test";
test("guest post clears search, survives reload and wraps on phones", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.addInitScript(() =>
    localStorage.setItem("flexbook-demo-posts-v1", "[{}]"),
  );
  await page.goto("/");
  await page.getByLabel("Search Flexbook").fill("missing");
  await page.getByRole("button", { name: /What's on your mind/ }).click();
  const long = "x".repeat(250);
  await page.getByLabel("Write a post").fill(long);
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(page.getByText(long)).toBeVisible();
  await page.reload();
  await expect(page.getByText(long)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page
    .locator("article")
    .first()
    .getByRole("button", { name: "Like", exact: true })
    .click();
  await expect(page.getByRole("button", { name: "Liked" })).toBeVisible();
});
test("register, publish, comment, save and log out", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Create an account", { exact: true }).click();
  const uid = "test" + Date.now();
  await page.getByLabel("Display name").fill("Test Member");
  await page.getByLabel("Username").fill(uid);
  await page.getByLabel("Email").fill(uid + "@example.org");
  await page.getByLabel("Password", { exact: true }).fill("Redwood~3937!glass");
  await page.getByRole("button", { name: "Create a Flexbook account" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL("http://localhost:3000/");
  await page.getByRole("button", { name: /What's on your mind/ }).click();
  await page.getByLabel("Write a post").fill(uid);
  await page.getByLabel("Audience").selectOption("private");
  await page.getByRole("button", { name: "Post", exact: true }).click();
  const post = page.locator("article").first();
  await expect(post.getByText(uid)).toBeVisible();
  await post.getByRole("button", { name: "Comment", exact: true }).click();
  await post.getByLabel("Comment", { exact: true }).fill("A reply");
  await post.getByLabel("Send comment").click();
  await expect(post.getByText("A reply")).toBeVisible();
  await post.getByLabel("Post options").click();
  await post.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Post saved")).toBeVisible();
  await page.getByLabel("Account settings").click();
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("Loading feed…")).toHaveCount(0);
  await expect(
    page.getByRole("banner").getByRole("button", { name: "Log in" }),
  ).toBeVisible();
  await expect(page.getByText(uid, { exact: true })).toHaveCount(0);
});
