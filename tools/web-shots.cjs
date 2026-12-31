// 설명서용 공개 안내 페이지 화면(로그인 없이, 새 브라우저로). 사용: node tools/web-shots.cjs
const path = require("path"), fs = require("fs"), { chromium } = require("playwright");
const OUT = path.join(__dirname, "..", "docs", "img", "web");
fs.mkdirSync(OUT, { recursive: true });
const pages = [
  ["fb-home", "https://firebase.google.com/?hl=ko"],
  ["fb-pricing", "https://firebase.google.com/pricing?hl=ko"],
  ["fb-websetup", "https://firebase.google.com/docs/web/setup?hl=ko"],
  ["fb-firestore", "https://firebase.google.com/docs/firestore/quickstart?hl=ko"],
  ["fb-hosting", "https://firebase.google.com/docs/hosting/quickstart?hl=ko"],
  ["fb-cli", "https://firebase.google.com/docs/cli?hl=ko"],
  ["node", "https://nodejs.org/ko/download"],
  ["aladin", "https://blog.aladin.co.kr/openapi"],
  ["nl-seoji", "https://www.nl.go.kr/seoji/"],
  ["nl-openapi", "https://www.nl.go.kr/NL/contents/N31101030700.do"],
  ["data4library", "https://www.data4library.kr/apiUtilization"],
  ["kakao-book", "https://developers.kakao.com/docs/latest/ko/daum-search/dev-guide"],
];
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || process.env.ProgramFiles + "/Google/Chrome/Application/chrome.exe" });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, locale: "ko-KR" });
  for (const [n, u] of pages) {
    const p = await ctx.newPage();
    try {
      await p.goto(u, { waitUntil: "domcontentloaded", timeout: 30000 });
      await p.waitForTimeout(3500);
      // 쿠키 안내는 '필수만'·닫기 쪽으로
      for (const t of ["나중에", "필수 쿠키만", "거부", "Reject", "닫기"]) {
        const x = p.getByRole("button", { name: t }).first();
        if (await x.isVisible().catch(() => false)) { await x.click().catch(() => {}); break; }
      }
      // 쿠키 동의 띠는 누르지 않고 가리기만 한다(동의하지 않음)
      await p.addStyleTag({ content: "devsite-snackbar,.devsite-snackbar,devsite-notification{display:none!important}" }).catch(() => {});
      await p.waitForTimeout(800);
      await p.screenshot({ path: path.join(OUT, n + ".png") });
      console.log("찍음", n, p.url());
    } catch (e) {
      console.log("실패", n, e.message.split("\n")[0]);
    }
    await p.close();
  }
  await b.close();
})();
