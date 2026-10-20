import { expect } from "@playwright/test"
import type { Page } from "@playwright/test"
import { DateTime } from "effect"
import { createBdd } from "playwright-bdd"
import { DayCutoffHour, addDays, dayOf } from "../../src/kernel/Day.ts"
import { test } from "../support/fixtures.ts"
import type { User } from "../support/fixtures.ts"
import type { Trace } from "../support/traces.ts"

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

When("I start a scroll on {string} and keep my finger down", async ({ page }, habit: string) => {
  const box = await row(page, habit).boundingBox()
  if (box === null) throw new Error(`${habit} is not on screen`)
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await [1, 2, 3, 4].reduce(
    (previous, step) =>
      previous.then(async () => {
        await page.waitForTimeout(30)
        await page.mouse.move(x, y - (box.height / 12) * step)
      }),
    Promise.resolve()
  )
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

When("I lose my connection", async ({ context }) => {
  await context.setOffline(true)
})

When("my connection comes back", async ({ context }) => {
  await context.setOffline(false)
})

Given("the app is ready to work offline", async ({ page }) => {
  await page.waitForFunction(async () => (await navigator.serviceWorker.ready).active !== null)
  await page.reload()
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
})

Then("I no longer see {string}", async ({ page }, text: string) => {
  await expect(page.getByText(text)).toHaveCount(0)
})

Then("the {string} trace reaches the database through {string}", async ({ traces }, root: string, action: string) => {
  const trace = await traces.expectTrace(root, [action, "sql.transaction", "sqlite"])
  const span = trace.spans.find((candidate) => candidate.attributes["action"] === action)
  expect(span?.attributes["outcome"]).toBe("ok")
  expect(trace.spans.map((candidate) => candidate.service)).toContain("habits-web")
})

Then("the {string} trace commits on the phone through {string}", async ({ traces }, root: string, step: string) => {
  const trace = await traces.expectTrace(root, [step, "LiveStore.commit"])
  expect(trace.spans.map((candidate) => candidate.service)).toContain("habits-web")
})

const pushed = (trace: Trace, event: string): boolean =>
  trace.spans.some((span) => span.name === "Sync.Push" && String(span.attributes["events"]).includes(event))

const stored = (trace: Trace): boolean =>
  ["EventLog.append", "EventLogRepo.append", "sqlite"].every((name) => trace.spans.some((span) => span.name === name))

Then("the server stores the phone's {string}", async ({ traces }, event: string) => {
  const found = async () => (await traces.all()).some((trace) => pushed(trace, event) && stored(trace))
  await expect.poll(found, { message: `a sync push of ${event} stored in the database`, timeout: 15_000 }).toBe(true)
})

const openHabit = async (page: Page, habit: string) => {
  await go(page, "Habits")
  await page.getByText(habit, { exact: true }).first().click()
  await expect(page.getByRole("button", { name: "Save" })).toBeVisible()
}

When("I open {string}", async ({ page }, habit: string) => {
  await openHabit(page, habit)
})

When("I reload and open {string}", async ({ page }, habit: string) => {
  await page.reload()
  await openHabit(page, habit)
})

When("I raise its weight", async ({ page }) => {
  await page.getByRole("button", { name: "More weight" }).click()
})

When("I turn on its streak", async ({ page }) => {
  await page.getByRole("switch", { name: "Keep a streak" }).click()
})

When("I save the habit", async ({ page }) => {
  await page.getByRole("button", { name: "Save" }).click()
  await expect(page.getByRole("button", { name: "Save" })).toBeHidden()
})

When("meanwhile another device raises the weight of {string}", async ({ context }, habit: string) => {
  const other = await context.newPage()
  await other.goto("/")
  await openHabit(other, habit)
  await other.getByRole("button", { name: "More weight" }).click()
  await other.getByRole("button", { name: "Save" }).click()
  await expect(other.getByRole("button", { name: "Save" })).toBeHidden()
  await other.close()
})

Then("its weight reads {string}", async ({ page }, text: string) => {
  await expect(page.getByText(text, { exact: true })).toBeVisible()
})

When("I open my progress", async ({ page }) => {
  const phone = page.getByRole("button", { name: "Progress", exact: true })
  await ((await phone.count()) > 0 ? phone.click() : go(page, "Overview"))
})

Then("my score is {string}", async ({ page }, score: string) => {
  await expect(page.getByText(score, { exact: true }).first()).toBeVisible()
})

const todayInToronto = () =>
  dayOf(DateTime.nowUnsafe(), {
    timeZone: DateTime.zoneMakeNamedUnsafe("America/Toronto"),
    cutoffHour: DayCutoffHour.make(2)
  })

When("I say {string} has been tracked since {int} days ago", async ({ page }, habit: string, days: number) => {
  await openHabit(page, habit)
  await page.getByLabel("Tracked since").fill(addDays(todayInToronto(), -days))
  await page.getByRole("button", { name: "Save" }).click()
  await expect(page.getByRole("button", { name: "Save" })).toBeHidden()
  await go(page, "Today")
})

Then("{string} does not show {string}", async ({ page }, habit: string, text: string) => {
  await expect(row(page, habit)).not.toContainText(text)
})

When("I do {string} {int} time(s) a week", async ({ page }, habit: string, times: number) => {
  await openHabit(page, habit)
  const fewer = page.getByRole("button", { name: "Less times a week" })
  await Array.from({ length: 7 - times }).reduce<Promise<void>>(async (before) => {
    await before
    await fewer.click()
  }, Promise.resolve())
  await page.getByRole("button", { name: "Save" }).click()
  await expect(page.getByRole("button", { name: "Save" })).toBeHidden()
  await go(page, "Today")
})

When("I log it today", async ({ page }) => {
  await page.getByRole("button", { name: "Log it today" }).click()
  await expect(page.getByRole("button", { name: "Save" })).toBeHidden()
})

When("I turn off its make-ups", async ({ page }) => {
  await page.getByRole("switch", { name: "Allow make-ups" }).click()
})

Then("its make-ups are off", async ({ page }) => {
  await expect(page.getByRole("switch", { name: "Allow make-ups" })).toHaveAttribute("aria-checked", "false")
})
