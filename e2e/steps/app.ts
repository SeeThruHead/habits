import { expect } from "@playwright/test"
import type { Page } from "@playwright/test"
import { createBdd } from "playwright-bdd"
import { test } from "../support/fixtures.ts"
import type { User } from "../support/fixtures.ts"

const { Given, When, Then } = createBdd(test)

const go = async (page: Page, destination: string) => {
  await page.getByRole("button", { name: destination, exact: true }).first().click()
}

const signUp = async (page: Page, user: User) => {
  await page.goto("/")
  await page.getByRole("button", { name: "Sign up", exact: true }).click()
  await page.getByLabel("Your name").fill("Shane")
  await page.getByLabel("Username").fill(user.username)
  await page.getByLabel("Password").fill(user.password)
  await page.getByRole("button", { name: "Continue" }).click()
}

const addCategory = async (page: Page, name: string) => {
  await go(page, "Habits")
  await page.getByRole("button", { name: "New category" }).first().click()
  await page.getByLabel("Category name").fill(name)
  await page.getByRole("button", { name: "Add category" }).click()
}

const addHabit = async (page: Page, name: string, category: string, kind: "Build" | "Avoid") => {
  await go(page, "Habits")
  await page.getByRole("button", { name: "New habit" }).click()
  await page.getByLabel("Name", { exact: true }).fill(name)
  await page.getByRole("group", { name: "Type" }).getByRole("button", { name: kind }).click()
  await page.getByRole("group", { name: "Category" }).getByRole("button", { name: category }).click()
  await page.getByRole("button", { name: "Add habit" }).click()
  await expect(page.getByText(name, { exact: true }).first()).toBeVisible()
}

const row = (page: Page, habit: string) => page.getByRole("button", { name: new RegExp(`^${habit}(,|$)`) })

Given("I sign up", async ({ page, user }) => {
  await signUp(page, user)
  await expect(page.getByRole("button", { name: "Today", exact: true }).first()).toBeVisible()
})

Given("I have the habit {string} in {string}", async ({ page, user }, habit: string, category: string) => {
  await signUp(page, user)
  await addCategory(page, category)
  await addHabit(page, habit, category, "Build")
  await go(page, "Today")
})

Given("I avoid {string} in {string}", async ({ page }, habit: string, category: string) => {
  await go(page, "Habits")
  await addHabit(page, habit, category, "Avoid")
  await go(page, "Today")
})

When("I add the category {string}", async ({ page }, category: string) => {
  await addCategory(page, category)
})

When("I add the habit {string} in {string}", async ({ page }, habit: string, category: string) => {
  await addHabit(page, habit, category, "Build")
})

When("I go to {string}", async ({ page }, destination: string) => {
  await go(page, destination)
})

When("I tap {string}", async ({ page }, habit: string) => {
  await row(page, habit).click()
})

When("I hold {string}", async ({ page }, habit: string) => {
  const box = await row(page, habit).boundingBox()
  if (box === null) throw new Error(`${habit} is not on screen`)
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.waitForTimeout(700)
  await page.mouse.up()
})

When("I reload Today", async ({ page }) => {
  await page.reload()
  await go(page, "Today")
})

Then("{string} is done", async ({ page }, habit: string) => {
  await expect(row(page, habit)).toHaveAttribute("aria-pressed", "true")
})

Then("{string} is not done", async ({ page }, habit: string) => {
  await expect(row(page, habit)).toHaveAttribute("aria-pressed", "false")
})

Then("{string} shows {string}", async ({ page }, habit: string, text: string) => {
  await expect(row(page, habit)).toContainText(text)
})

Then("I see {string}", async ({ page }, text: string) => {
  await expect(page.getByText(text).first()).toBeVisible()
})

Then("the {string} trace reaches the database through {string}", async ({ traces }, root: string, action: string) => {
  const trace = await traces.expectTrace(root, [action, "sql.transaction", "sqlite"])
  const span = trace.spans.find((candidate) => candidate.attributes["action"] === action)
  expect(span?.attributes["outcome"]).toBe("ok")
  expect(trace.spans.map((candidate) => candidate.service)).toContain("habits-web")
})
