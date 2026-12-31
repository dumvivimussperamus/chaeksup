// 실제 브라우저 두 개(부모 휴대폰·할머니 휴대폰)로 가족 동기화: 새 연결 만들기 → 초대 링크로 열기 →
// 아이·일정이 넘어가고, 다른 기기의 생활습관 체크가 돌아온다. 서버(Firestore)는 메모리로 흉내 낸다.
const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  { execFileSync } = require("node:child_process"),
  { chromium } = require("playwright"),
  { pathToFileURL } = require("node:url");
test("가족 동기화: 초대 링크로 연결하고 양쪽 기록이 오간다", async (t) => {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "forest-")), "index.html");
  execFileSync(process.execPath, ["build.cjs"], { cwd: path.join(__dirname, ".."), env: { ...process.env, FOREST_TEST_PROJECT: "test-project", FOREST_OUT: out } });
  const browser = await chromium.launch({ executablePath: process.env.CHROME || process.env.ProgramFiles + "/Google/Chrome/Application/chrome.exe" });
  t.after(() => browser.close());
  let doc = null,
    rev = 0;
  const errors = [];
  const open = async () => {
    const ctx = await browser.newContext({ viewport: { width: 380, height: 800 } }),
      p = await ctx.newPage();
    p.setDefaultTimeout(9000);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("dialog", (d) => d.accept());
    await p.route("https://firestore.googleapis.com/**", async (route) => {
      const req = route.request(),
        url = new URL(req.url());
      assert.ok(url.pathname.includes("/projects/test-project/"));
      if (req.method() === "GET") return route.fulfill({ status: doc ? 200 : 404, json: doc || {} });
      const { fields } = req.postDataJSON();
      // 서버에는 암호문만 간다(아이 이름이 보이면 안 된다)
      assert.ok(!req.postData().includes("첫째"));
      if (doc && url.searchParams.get("currentDocument.updateTime") !== doc.updateTime) return route.fulfill({ status: 409, json: {} });
      assert.equal(Number(fields.rev.integerValue), ++rev);
      doc = { fields, updateTime: "time-" + rev };
      await route.fulfill({ json: doc });
    });
    await p.goto(pathToFileURL(out).href);
    return p;
  };
  const tap = (p, a) => p.locator(`#phone [data-a="${a}"]`).first().click();
  const famOf = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("forest-family-v1")));
  const revOf = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("forest-paired-v1"))?.rev || 0);
  const waitRev = (p, n) => p.waitForFunction((n) => (JSON.parse(localStorage.getItem("forest-paired-v1"))?.rev || 0) >= n, n);

  // 부모 휴대폰: 아이 둘, 첫째 일정 하나
  const mom = await open();
  await tap(mom, "famSettings");
  await mom.fill("#kidNew", "첫째");
  await tap(mom, "kidAdd");
  await mom.fill("#kidNew", "둘째");
  await tap(mom, "kidAdd");
  await tap(mom, "famSave");
  const [k1, k2] = (await famOf(mom)).kids.map((k) => k.id);
  await tap(mom, `famAdd:${k1}`);
  await mom.fill("#bAcad", "영어 학원");
  await mom.fill("#bMemo", "학교 앞 13:40 픽업");
  await mom.locator("#bContacts .ctel").first().fill("010-1234-5678");
  await tap(mom, "blkSave:2");
  // 새 연결 만들기
  await tap(mom, "famSettings");
  await tap(mom, "pairMenu");
  await tap(mom, "pairCreate");
  await waitRev(mom, 1);
  const code = await mom.evaluate(() => JSON.parse(localStorage.getItem("forest-paired-v1")).code);
  assert.match(code, /^[A-Za-z0-9_-]{43}$/);
  // 창이 열려 있으면 새 기록을 바로 덮지 않으므로 닫는다
  await tap(mom, "close");

  // 할머니 휴대폰: 초대 링크로 연다
  const grandma = await open();
  await grandma.evaluate((c) => (location.hash = "#join=" + c), code);
  await grandma.waitForFunction(() => JSON.parse(localStorage.getItem("forest-family-v1") || "{}").kids?.length === 2);
  await tap(grandma, "close");
  const home = await grandma.locator("#phone .famhome").innerText();
  assert.match(home, /첫째/);
  assert.match(home, /둘째/);

  // 할머니 기기에서 둘째에게 습관을 만들고 체크 → 부모 기기로
  await tap(grandma, `famKid:${k2}`);
  await tap(grandma, "go:21");
  await tap(grandma, "habQuick:0");
  await tap(grandma, "go:20");
  await grandma.locator('#phone [data-a^="habTog:"]').first().click();
  const before = await revOf(grandma);
  await waitRev(grandma, before + 1);
  await mom.evaluate(() => window.dispatchEvent(new Event("online")));
  await mom.waitForFunction((k) => (JSON.parse(localStorage.getItem("forest-v1:k" + k) || "{}").study?.habits || []).length === 1, k2);
  assert.match(await mom.locator("#phone .famhome").innerText(), /생활습관 1\/1/);
  assert.deepEqual(errors, []);
});
