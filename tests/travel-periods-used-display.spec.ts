import { test, expect } from "@playwright/test"

/**
 * Date-only ISO strings (YYYY-MM-DD) parse as UTC midnight. Formatting with
 * toLocaleDateString() alone shifts the calendar day backward west of UTC. The
 * results "Travel Periods Used" table must use the same noon-UTC logic as the
 * input table.
 */
test.describe("Travel Periods Used display (timezone)", () => {
  test.use({ timezoneId: "America/Los_Angeles" })

  test.beforeEach(async ({ page }) => {
    await page.goto("/")
    await page.waitForLoadState("networkidle")
    const dateRangeTab = page.getByRole("tab", { name: "Date Ranges" })
    await dateRangeTab.waitFor({ state: "visible" })
    await dateRangeTab.click()
  })

  test("Travel Periods Used dates must match the input table dates, not shift by one day", async ({ page }) => {
    const importButton = page.getByRole("button", { name: "Import from I-94" })
    await importButton.waitFor({ state: "visible" })
    await importButton.click()

    const i94Data = `1\t2024-12-31\tArrival\tTST
2\t2024-12-31\tDeparture\tTST`

    const textarea = page.getByRole("textbox")
    await textarea.waitFor({ state: "visible" })
    await textarea.fill(i94Data)

    await page.getByRole("button", { name: "Import" }).click()

    // Wait for data to appear in the input table (left side).
    // formatDate() uses noon-UTC so it shows the correct calendar day.
    const inputTable = page.locator("table").first()
    await expect(inputTable.locator("tbody tr")).toHaveCount(1, { timeout: 10000 })

    // Capture the dates shown in the input table (which uses formatDate, known-correct)
    const inputArrival = await inputTable.locator("tbody tr td").nth(0).textContent()
    const inputDeparture = await inputTable.locator("tbody tr td").nth(1).textContent()

    // Click Calculate to produce the results with "Travel Periods Used"
    const calculateButton = page.getByRole("button", { name: "Calculate" })
    await calculateButton.waitFor({ state: "visible" })
    await calculateButton.click()

    // Wait for the results section to render
    await page.getByText("Travel Periods Used:").waitFor({ state: "visible" })

    // Find the Travel Periods Used table in the results
    const resultsSection = page.getByText("Travel Periods Used:").locator("..")
    const resultsTable = resultsSection.locator("table")
    const resultsFirstRow = resultsTable.locator("tbody tr").first()

    const resultsArrival = await resultsFirstRow.locator("td").nth(0).textContent()
    const resultsDeparture = await resultsFirstRow.locator("td").nth(1).textContent()
    const resultsDays = await resultsFirstRow.locator("td").nth(2).textContent()

    // The dates in "Travel Periods Used" must match the input table dates exactly.
    // The bug: using new Date("2024-12-31") (UTC midnight) + toLocaleDateString()
    // in America/Los_Angeles shows "12/30/2024" instead of "12/31/2024".
    expect(resultsArrival).toBe(inputArrival)
    expect(resultsDeparture).toBe(inputDeparture)
    expect(resultsDays?.trim()).toBe("1")
  })
})
