// Browser smoke test (book 4.12). Usage:
//   SMOKE_EMAIL=... SMOKE_PASSWORD=... SMOKE_ALLOWED_ORIGIN=https://<preview> SMOKE_CONFIRM_DEV_DB=1 \
//     node scripts/smoke.mjs https://<preview> [screenshot-dir]
// Signs in as an ADMIN test account on the Neon dev branch (never production, never a real
// person's password), so it can add, edit, delete and reset. It changes the shared dev records and
// ends with "Reset to sample data", which puts the 28 demo days back.
import puppeteer from "puppeteer-core";

const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const shots = process.argv[3];
const email = process.env.SMOKE_EMAIL;
const password = process.env.SMOKE_PASSWORD;
if (!email || !password) {
  console.error("Set SMOKE_EMAIL and SMOKE_PASSWORD (an admin test account on the dev branch).");
  process.exit(2);
}
// Allow-list, not deny-list: the test types an admin password into the page and resets records,
// so it runs only on localhost or on the one address given in SMOKE_ALLOWED_ORIGIN, and only after
// SMOKE_CONFIRM_DEV_DB=1 says that deployment uses the Neon dev branch.
const origin = new URL(base).origin;
const local = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
if (!local && (origin !== process.env.SMOKE_ALLOWED_ORIGIN || !origin.startsWith("https://"))) {
  console.error(`Refusing ${origin}: set SMOKE_ALLOWED_ORIGIN to exactly this https address (a preview on the dev branch, never production).`);
  process.exit(2);
}
if (process.env.SMOKE_CONFIRM_DEV_DB !== "1") {
  console.error("Set SMOKE_CONFIRM_DEV_DB=1 to confirm this deployment uses the Neon dev branch: the test changes and resets records.");
  process.exit(2);
}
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
  // 0. Signed out: pages go to sign-in, the API says 401, and security headers are sent
  const first = await page.goto(base + "/", { waitUntil: "networkidle0" });
  check("Signed out: a staff page goes to sign-in", new URL(page.url()).pathname === "/sign-in", page.url());
  const h = first.headers();
  check("Security headers sent", h["x-frame-options"] === "DENY" && h["x-content-type-options"] === "nosniff", JSON.stringify({ xfo: h["x-frame-options"], xcto: h["x-content-type-options"] }));
  const out = await page.evaluate(async () => (await fetch("/api/insights", { method: "POST", body: "{}" })).status);
  check("Signed out: AI route answers 401", out === 401, String(out));
  const authApi = await page.evaluate(async () => (await fetch("/api/auth/sign-up/email", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })).status);
  check("Sign-up through the app is refused", authApi === 404, String(authApi));

  // Sign in
  await page.type("#email", email);
  await page.type("#password", password);
  await Promise.all([page.waitForNavigation({ waitUntil: "networkidle0" }), page.click('button[type="submit"]')]);
  check("Signs in", new URL(page.url()).pathname === "/", page.url());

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
  await fill("inmates", "4000");
  check("Inmate estimate: 4,000 inmates give 380 kg/day", (await text()).includes("380 kg"));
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

  // Put the shared dev records back: the demo day deleted above returns.
  await page.goto(base + "/data-entry", { waitUntil: "networkidle0" });
  await page.waitForSelector("table");
  await clickText("Reset to sample data");
  await page.waitForSelector('[role="alertdialog"]');
  await clickText("Reset data");
  await page.waitForSelector('[aria-label="Delete record for 28 Nov 2026"]');
  check("Shared demo records restored", true);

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
  // 11. Sign out ends access
  await page.setViewport({ width: 1400, height: 1000 });
  await page.goto(base + "/", { waitUntil: "networkidle0" });
  await clickText("Sign out");
  await page.waitForFunction(() => location.pathname === "/sign-in", { timeout: 15000 });
  const after = await page.evaluate(async () => (await fetch("/api/insights")).status);
  check("Signed out again: AI route answers 401", after === 401, String(after));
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
