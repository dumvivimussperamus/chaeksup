// 사용 설명서(docs/사용설명서.html)에 넣을 앱 화면을 예시 자료로 찍는다.
// 사용: node build.cjs && node tools/shots.cjs   → docs/img/*.png
// 예시 아이: 도롱치(공룡 언덕), 동생(산호 바다). 도서관 이름은 ○○도서관으로 가리고, 전화번호는 가짜 번호.
const fs = require("fs"),
  path = require("path"),
  os = require("os"),
  crypto = require("crypto"),
  { execFileSync } = require("child_process"),
  { chromium } = require("playwright");
const ROOT = path.join(__dirname, ".."),
  OUT = path.join(ROOT, "docs", "img"),
  HOST = path.join(ROOT, "cloud", "hosting");
fs.mkdirSync(OUT, { recursive: true });
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`,
  today = new Date(),
  W = today.getDay(),
  T = ymd(today);
const block = (x) => ({ kind: 0, title: "", start: "15:00", end: "16:00", days: [], from: "", to: "", date: "", skip: [], color: null, ...x });
const kids = {
  1: {
    blocks: [
      block({ id: 11, title: "영어 학원", days: [1, 2, W], times: { 1: { start: "15:00", end: "16:30" }, 2: { start: "16:00", end: "17:30" }, [W]: { start: "14:00", end: "15:30" } }, start: "14:00", end: "15:30", memo: "학교 앞 13:40 픽업", contacts: [{ name: "학원 차량 기사님", tel: "010-1234-5678" }, { name: "영어 학원", tel: "02-000-0000" }] }),
      block({ id: 12, kind: 5, title: "도서관 수업", date: T, start: "16:00", end: "17:00", memo: "○○도서관 2층 강의실" }),
      block({ id: 13, title: "수영", days: [W, (W + 2) % 7], start: "18:00", end: "19:00", contacts: [{ name: "수영장", tel: "02-111-1111" }] }),
    ],
    habits: [],
    reads: 250,
  },
  2: {
    blocks: [
      block({ id: 21, kind: 5, title: "할아버지 생신", date: T, allDay: true, start: "00:00", end: "24:00", memo: "저녁 6시 할머니 댁" }),
      block({ id: 22, title: "피아노", days: [W, (W + 1) % 7], start: "13:30", end: "14:20", contacts: [{ name: "피아노 선생님", tel: "010-2222-3333" }] }),
    ],
    habits: [
      { id: 31, name: "양치하기" },
      { id: 32, name: "신발 정리하기" },
      { id: 33, name: "가방 챙기기" },
    ],
    log: { [T]: { 31: 1 } },
    reads: 120,
  },
};
async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || process.env.ProgramFiles + "/Google/Chrome/Application/chrome.exe" });
  const shot = async (p, name, opts = {}) => {
    await p.waitForTimeout(350);
    await p.addStyleTag({ content: ".toast{display:none!important}" });
    await p.screenshot({ path: path.join(OUT, name + ".png"), ...opts });
    console.log("찍음", name);
  };
  const newPage = async (base, serve) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "ko-KR" });
    const p = await ctx.newPage();
    p.on("pageerror", (e) => console.log("화면 오류:", e.message));
    p.on("dialog", (d) => d.accept());
    await p.route(base + "**", (r) => {
      const u = new URL(r.request().url()),
        f = path.join(serve, decodeURIComponent(u.pathname === "/" ? "/index.html" : u.pathname));
      if (!f.startsWith(serve) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: "" });
      r.fulfill({ body: fs.readFileSync(f), contentType: { ".html": "text/html", ".webp": "image/webp", ".png": "image/png", ".js": "text/javascript", ".webmanifest": "application/manifest+json" }[path.extname(f)] || "application/octet-stream" });
    });
    await p.goto(base + "index.html");
    await p.waitForTimeout(500);
    return p;
  };
  const tap = async (p, a) => {
    await p.locator(`#phone [data-a="${a}"]`).first().click();
    await p.waitForTimeout(250);
  };
  const scrollSheet = (p, y) => p.evaluate((y) => document.querySelector(".sheet") && (document.querySelector(".sheet").scrollTop = y), y);

  // ── 서버 없는 판(기기 하나)
  const BASE = "https://chaeksup.test/";
  const p = await newPage(BASE, HOST);
  await shot(p, "01-start");
  await tap(p, "famSettings");
  await p.fill("#kidNew", "도롱치");
  await tap(p, "kidAdd");
  await p.fill("#kidNew", "동생");
  await tap(p, "kidAdd");
  await p.selectOption("#kt1", "dino").catch(() => {});
  // 아이 번호를 확인해 모으기 테마를 고른다
  const ids = await p.evaluate(() => JSON.parse(localStorage.getItem("forest-family-v1")).kids.map((k) => k.id));
  await p.selectOption(`#kt${ids[0]}`, "dino");
  await p.selectOption(`#kt${ids[1]}`, "fish");
  await p.evaluate(() => {
    for (const el of document.querySelectorAll('input[id^="lib"]')) el.value = el.id.endsWith("0") ? "○○도서관" : "△△도서관";
  });
  await tap(p, "famSave");
  // 아이마다 저장 칸을 만든 뒤 예시 기록을 넣는다
  for (const id of ids) {
    await tap(p, "famKid:" + id);
    await tap(p, "go:21");
    await tap(p, "habQuick:0");
    await tap(p, "famHome");
  }
  await p.evaluate(
    ({ ids, kids }) => {
      ids.forEach((id, i) => {
        const k = kids[i + 1],
          key = "forest-v1:k" + id,
          d = JSON.parse(localStorage.getItem(key));
        d.study.blocks = k.blocks;
        d.study.habits = k.habits;
        d.study.habitLog = k.log || {};
        d.books = [...Array(k.reads)].map((_, j) => ({ id: j, title: "예시 책 " + (j + 1), author: "", publisher: "", isbn: "", level: "", tags: [], added: "2026-12-01" }));
        d.reads = d.books.map((b) => ({ id: b.id, date: "2026-12-01", stars: 0, level: -1, way: -1, memo: "" }));
        localStorage.setItem(key, JSON.stringify(d));
      });
    },
    { ids, kids },
  );
  await p.reload();
  await p.waitForTimeout(700);
  await shot(p, "03-home");
  await tap(p, "mainShift:1");
  await shot(p, "04-home-tomorrow");
  await tap(p, "mainToday");
  // 가족 설정
  await tap(p, "famSettings");
  await shot(p, "02-settings-kids");
  await scrollSheet(p, 520);
  await shot(p, "05-settings-tabs");
  // 이 기기만 설정(할아버지 휴대폰 예시: 일정 탭 먼저, 일정 중심 카드)
  await tap(p, "devTabs");
  await p.evaluate(() => document.querySelector('#phone [data-a="devTabs"]').scrollIntoView({ block: "start" }));
  await p.evaluate(() => (document.querySelector(".sheet").scrollTop -= 330));
  await tap(p, "devCard:1");
  await p.evaluate(() => document.querySelector('#phone [data-a="devTabs"]').scrollIntoView({ block: "start" }));
  await p.evaluate(() => (document.querySelector(".sheet").scrollTop -= 330));
  await shot(p, "22-settings-device");
  await tap(p, "close");
  await shot(p, "23-home-plan");
  await tap(p, "famSettings");
  await tap(p, "devCard:2");
  await tap(p, "close");
  await shot(p, "24-home-study");
  await tap(p, "famSettings");
  await tap(p, "devCard:0");
  await tap(p, "devTabs");
  await scrollSheet(p, 99999);
  await shot(p, "06-settings-data");
  await tap(p, "close");
  // 일정 고치기
  await p.locator('#phone [data-a^="famBlk:' + ids[0] + ':11"]').first().click();
  await p.waitForTimeout(300);
  await shot(p, "07-blk-edit");
  await scrollSheet(p, 560);
  await shot(p, "08-blk-days");
  await scrollSheet(p, 99999);
  await shot(p, "09-blk-contacts");
  await tap(p, "close");
  await tap(p, "famSpecial:" + ids[1]);
  await shot(p, "10-special");
  await tap(p, "close");
  // 아이 화면
  await tap(p, "famKid:" + ids[0]);
  await tap(p, "go:20");
  await shot(p, "11-kid-today");
  await tap(p, "go:22");
  await shot(p, "12-kid-plan");
  await p.locator("#phone .forestbadge").first().click().catch(async () => {
    await tap(p, "go:20");
    await p.locator("#phone .forestbadge").first().click();
  });
  await shot(p, "13-collection");
  await scrollSheet(p, 520);
  await shot(p, "14-collection-book");
  await tap(p, "close");
  await tap(p, "famHome");
  await tap(p, "famKid:" + ids[1]);
  await tap(p, "go:20");
  await shot(p, "15-habits-today");
  await tap(p, "go:21");
  await shot(p, "16-habits-manage");
  await tap(p, "famHome");
  // 글자 크기
  await p.evaluate(() => {
    localStorage.setItem("forest-font-v1", "1.3");
  });
  await p.reload();
  await p.waitForTimeout(600);
  await shot(p, "17-font-big");
  // 부모 번호(예시 0000)를 정하고 아이용으로
  await p.evaluate((h) => {
    const f = JSON.parse(localStorage.getItem("forest-family-v1"));
    localStorage.removeItem("forest-font-v1");
    f.pinH = h;
    localStorage.setItem("forest-family-v1", JSON.stringify(f));
    localStorage.setItem("gongbusup-parent", "kid");
  }, crypto.createHash("sha256").update("gongbusup:0000").digest("hex"));
  await p.reload();
  await p.waitForTimeout(600);
  await shot(p, "18-kidmode");
  await p.evaluate(() => localStorage.removeItem("gongbusup-parent"));
  await p.reload();
  await p.waitForTimeout(500);
  await tap(p, "famSettings");
  await scrollSheet(p, 99999);
  await tap(p, "pairMenu");
  await shot(p, "19-pair-noserver");

  // ── 동기화 서버가 있는 판(예시 프로젝트, 서버는 흉내만)
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "shots-"));
  execFileSync(process.execPath, ["build.cjs"], { cwd: ROOT, env: { ...process.env, FOREST_TEST_PROJECT: "our-forest-1234", FOREST_OUT: path.join(tmp, "index.html") } });
  const q = await newPage("https://chaeksup2.test/", tmp);
  let doc = null;
  await q.route("https://firestore.googleapis.com/**", async (r) => {
    if (r.request().method() === "GET") return r.fulfill({ status: doc ? 200 : 404, json: doc || {} });
    doc = { fields: r.request().postDataJSON().fields, updateTime: "t" + Date.now() };
    r.fulfill({ json: doc });
  });
  await tap(q, "famSettings");
  await q.fill("#kidNew", "도롱치");
  await tap(q, "kidAdd");
  await tap(q, "famSave");
  await tap(q, "famSettings");
  await scrollSheet(q, 99999);
  await tap(q, "pairMenu");
  await shot(q, "20-pair-new");
  await tap(q, "pairCreate");
  await q.waitForFunction(() => (JSON.parse(localStorage.getItem("forest-paired-v1") || "{}").rev || 0) >= 1, null, { timeout: 15000 });
  await q.waitForTimeout(800);
  await q.evaluate(() => document.querySelector('#phone [data-a="pairMenu"]')?.click());
  await q.waitForTimeout(400);
  await shot(q, "21-pair-connected");
  await browser.close();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
