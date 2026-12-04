// Browser smoke test (book 4.12). Usage: node scripts/smoke.mjs http://localhost:3000 [screenshot-dir]
import puppeteer from "puppeteer-core";

const base = process.argv[2] ?? "http://localhost:3000";
const shots = process.argv[3];
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME ?? "/usr/bin/google-chrome",
  args: ["--no-sandbox"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1400, height: 1000 });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok, detail });
const text = () => page.evaluate(() => document.body.innerText);
const waitText = (s) => page.waitForFunction((x) => document.body.innerText.includes(x), { timeout: 15000 }, s);
const kpi = (title) =>
  page.evaluate(
    (t) => [...document.querySelectorAll("h2")].find((h) => h.textContent === t)?.nextElementSibling?.textContent,
    title,
  );
const fill = async (id, v) => {
  await page.$eval(`#${id}`, (el) => (el.value = ""));
  await page.type(`#${id}`, v);
};
const clickText = async (label) => {
  const [el] = await page.$$(`xpath/.//button[contains(., "${label}")]`);
  await el.click();
};
const shot = async (name, full = true) => shots && page.screenshot({ path: `${shots}/${name}.png`, fullPage: full });

try {
  // 1. Dashboard loads with demo data, 5 KPIs and 2 charts
  await page.goto(base + "/", { waitUntil: "networkidle0" });
  await waitText("Showing ");
  let t = await text();
  check("Dashboard shows demo banner", t.includes("Not actual Kajang Prison results"));
  for (const k of ["Waste diverted", "Resource recovery rate", "Net cost savings", "Est. emissions avoided", "Inmates trained"])
    check(`KPI card: ${k}`, t.includes(k));
  check("Both charts render", (await page.$$(".recharts-surface")).length >= 2);
  await page.select("#range", "all");
  const divertedBefore = await kpi("Waste diverted");
  await shot("1-dashboard");

  // 2. Invalid entries are rejected
  await page.goto(base + "/data-entry", { waitUntil: "networkidle0" });
  await page.waitForSelector("#vegetablePrepKg");
  await page.click("#date");
  await page.type("#date", "11282026");
  await fill("vegetablePrepKg", "-5");
  await fill("fishPrepKg", "200");
  await fill("riceKg", "100");
  await fill("leftoverVegKg", "50");
  await fill("compostedKg", "900");
  await fill("otherFoodRecoveryKg", "0");
  await fill("newlyTrainedInmates", "2.5");
  await page.click('button[type="submit"]');
  await waitText("Nothing was saved");
  t = await text();
  check("Rejects a negative value", t.includes("Enter a number of 0 or more."));
  check("Rejects a duplicate date", t.includes("A record for this date already exists"));
  check("Rejects a decimal training count", t.includes("Enter a whole number of inmates."));
  await shot("2-validation");

  // 3. Add a valid record
  await page.click("#date");
  await page.type("#date", "11292026");
  await fill("vegetablePrepKg", "250");
  await fill("compostedKg", "200");
  await fill("newlyTrainedInmates", "3");
  await page.click('button[type="submit"]');
  await waitText("saved. Dashboard figures are updated.");
  check("Adds a valid record", (await text()).includes("29 Nov 2026"));

  // 4. Persists after refresh, and the dashboard updates
  await page.goto(base + "/", { waitUntil: "networkidle0" });
  await waitText("Showing ");
  await page.select("#range", "all");
  const divertedAfter = await kpi("Waste diverted");
  check("Record persists and KPIs update", divertedBefore !== divertedAfter, `${divertedBefore} -> ${divertedAfter}`);

  // 5. Edit, then delete with confirmation
  await page.goto(base + "/data-entry", { waitUntil: "networkidle0" });
  await page.waitForSelector('[aria-label="Edit record for 29 Nov 2026"]');
  await page.click('[aria-label="Edit record for 29 Nov 2026"]');
  await waitText("Edit record for 29 Nov 2026");
  await fill("riceKg", "120");
  await page.click('button[type="submit"]');
  await page.waitForFunction(() => !document.body.innerText.includes("Edit record for 29 Nov 2026"));
  check("Edits a record", true);
  await page.click('[aria-label="Delete record for 29 Nov 2026"]');
  await page.waitForSelector('[role="alertdialog"]');
  await shot("3-delete-confirm", false);
  await clickText("Delete record");
  // Check the row itself: the edit confirmation above the form also names this date.
  await page.waitForFunction(() => !document.querySelector('[aria-label="Delete record for 29 Nov 2026"]'));
  check("Deletes after confirmation", true);

  // 6. Reset to sample data
  await clickText("Reset to sample data");
  await page.waitForSelector('[role="alertdialog"]');
  await clickText("Reset data");
  await waitText("28 records");
  check("Resets to sample data", true);

  // 7. Simulator acceptance check
  await page.goto(base + "/simulator", { waitUntil: "networkidle0" });
  t = await text();
  check("Simulator: 228 kg/day prevented", t.includes("228 kg"));
  check("Simulator: 532 kg/day remaining", t.includes("532 kg"));
  await fill("avoidableCostPerKgRm", "2");
  check("Simulator updates instantly", (await text()).includes("RM 166,440"));
  await shot("4-simulator");

  // 8. AI Advisor with live AI off
  await page.goto(base + "/ai-advisor", { waitUntil: "networkidle0" });
  await waitText("Show example insights");
  await clickText("Show example insights");
  await waitText("Rule-based example · not AI");
  check("AI off: shows a labelled rule-based example", true);
  await shot("5-advisor");
  const api = await page.evaluate(async () => (await fetch("/api/insights", { method: "POST", body: "{}" })).status);
  check("API returns 503 when live AI is off", api === 503, String(api));

  // 9. Insight goes stale after a data change
  await page.goto(base + "/data-entry", { waitUntil: "networkidle0" });
  await page.waitForSelector('[aria-label="Delete record for 28 Nov 2026"]');
  await page.click('[aria-label="Delete record for 28 Nov 2026"]');
  await page.waitForSelector('[role="alertdialog"]');
  await clickText("Delete record");
  await page.goto(base + "/", { waitUntil: "networkidle0" });
  await waitText("Out of date");
  check("Insight marked stale after a data change", true);

  // 10. Not-found page and phone layout
  await page.goto(base + "/no-such-page", { waitUntil: "networkidle0" });
  check("Friendly 404 page", (await text()).includes("Page not found"));
  await page.setViewport({ width: 375, height: 812 });
  await page.goto(base + "/", { waitUntil: "networkidle0" });
  await waitText("Showing ");
  await shot("6-phone");
  // Every page, at a 375px phone width, must fit without sideways scroll.
  const pageWidth = () => page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  for (const path of ["/", "/data-entry", "/ai-advisor", "/simulator"]) {
    if (path !== "/") await page.goto(base + path, { waitUntil: "networkidle0" });
    await page.waitForSelector(path === "/data-entry" ? "table" : "h1");
    const [sw, cw] = await pageWidth();
    check(`No sideways scroll on a phone: ${path}`, sw <= cw, `scrollWidth ${sw}, clientWidth ${cw}`);
  }
} catch (err) {
  check("Smoke test ran to the end", false, err.message);
} finally {
  await browser.close();
}

const relevant = errors.filter((e) => !/Failed to load resource|status of (404|503)/.test(e));
check("No browser console errors", relevant.length === 0, relevant.join(" | "));
for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}${r.detail ? `  (${r.detail})` : ""}`);
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
