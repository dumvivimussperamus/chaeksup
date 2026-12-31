// 책숲 공개판 빌드: web/*.js를 한 파일(index.html)로 묶는다.
// 결과: dist/index.html (그냥 열어도 되는 파일) · cloud/hosting/ (Firebase Hosting 배포용, 서비스 워커 포함)
// 동기화 서버(Firestore)는 cloud/config.json의 firebaseProject로 정한다. 비워 두면 기기 하나에서만 쓴다.
const fs = require("fs"),
  path = require("path"),
  read = (f) => fs.readFileSync(path.join("assets", f), "utf8"),
  bin = (f) => fs.readFileSync(path.join("assets", f)).toString("base64");
const lucide = require("lucide"),
  icons = {};
for (const n of "BookOpen Sprout House BookMarked LibraryBig ChartNoAxesColumn ScanLine ScanBarcode BookOpenCheck Search BookSearch BookOpenText ScanText Check CalendarClock ChevronDown ListFilter SlidersHorizontal ShoppingBag Library SquarePen Clock3 ArrowDownUp Star Leaf MapPin Bell Bookmark X Trees CheckCheck Settings2 Plus ListChecks Camera FileText CalendarDays NotebookPen Smile ChevronRight Pencil RotateCcw Wifi BatteryFull Signal History ArrowRight Heart Ellipsis Minus Trash2 ArrowLeft ArrowUp ArrowDown BookHeart BellRing Sun Sparkles Layers ChevronLeft Coffee BookCopy Truck TimerReset Lock LockOpen BookPlus CircleCheck BookDashed RefreshCw ChevronsUpDown ListRestart ListOrdered CircleHelp Grid2X2 SquareCheck AlarmClock GripVertical FolderUp Timer Play Square Pause BookCheck Paperclip ExternalLink Phone MessageSquare Users UserPlus Cake StickyNote Eye EyeOff Type Share2 Link Smartphone Circle".split(
  " ",
)) {
  const item = lucide[n] || lucide.Search;
  icons[n] = (typeof item[0] === "string" ? item[2] : item)
    .map(
      ([tag, a]) =>
        "<" +
        tag +
        " " +
        Object.entries(a)
          .map(([k, v]) => k + '="' + v + '"')
          .join(" ") +
        "/>",
    )
    .join("");
}
const images = {};
// 모으기 테마(물고기·공룡 …): 이름·크기 목록만 넣고, 그림 파일은 themes/ 폴더로 옆에 둔다.
const themes = fs.existsSync("assets/themes/themes.json") ? fs.readFileSync("assets/themes/themes.json", "utf8") : '{"cell":128,"cols":10,"themes":[]}';
const copyThemes = (to) => {
  for (const t of JSON.parse(themes).themes) {
    fs.mkdirSync(to + "themes/" + t.id, { recursive: true });
    for (const f of ["bg.webp", "items.webp"]) fs.copyFileSync(`assets/themes/${t.id}/${f}`, `${to}themes/${t.id}/${f}`);
  }
};
const config = fs.existsSync("cloud/config.json") ? JSON.parse(fs.readFileSync("cloud/config.json", "utf8")) : {};
// 시험용: FOREST_TEST_PROJECT로 서버 이름을, FOREST_OUT으로 결과 파일 하나만 따로 만든다.
const project = String(process.env.FOREST_TEST_PROJECT ?? config.firebaseProject ?? "").trim();
if (project && !/^[a-z0-9-]{4,40}$/.test(project)) throw new Error("cloud/config.json의 firebaseProject 값을 확인하세요.");
const css =
  read("design.css").replace("FONTDATA", bin("PretendardVariable.woff2")) +
  fs.readFileSync("web/style.css", "utf8") +
  fs.readFileSync("web/study.css", "utf8") +
  fs.readFileSync("web/family.css", "utf8");
// 새 아이는 빈 상태로 시작한다(문제집·학원은 각 가정이 직접 넣는다).
const studySeed = {
  child: "",
  periods: [],
  studying: [],
  finished: [],
  academies: [],
  activities: ["태블릿(게임 등)", "TV", "놀이", "운동", "독서"],
};
const js = [
  "model",
  "views",
  "forms",
  "library",
  "io",
  "referrals",
  "covers",
  "photo",
  "vault",
  "pair",
  "study-model",
  "study-views",
  "study-plan",
  "study-forms",
  "study-read",
  "study-refs",
  "garden",
  "family",
  "events",
]
  .map((name) => fs.readFileSync("web/" + name + ".js", "utf8"))
  .join("\n;\n");
new Function(js);
const BUILD = require("node:crypto").createHash("sha1").update(css + js + project).digest("hex").slice(0, 10);
const notice = [
  read("Pretendard-LICENSE.txt"),
  ...["lucide/LICENSE", "exceljs/LICENSE"].map((n) => fs.readFileSync("node_modules/" + n, "utf8")),
].join("\n");
const firestore = project ? " https://firestore.googleapis.com" : "";
const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline' data:; connect-src 'self'${firestore}; img-src 'self' data: https: file:; font-src data:; worker-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'"><meta name="theme-color" content="#155b43"><meta name="build" content="${BUILD}"><title>책숲</title><style>${css}</style></head><body><div id="demo"><aside><header></header><h1>책숲</h1><p>아이 공부 · 일정 · 독서 기록</p><div id="pages"></div><footer id="status"></footer></aside><div class="phone" id="phone"></div></div><input id="file" type="file" accept=".xlsx,.txt,.json,.tsv,.csv" hidden><script src="data:text/javascript;base64,${fs.readFileSync("node_modules/exceljs/dist/exceljs.min.js").toString("base64")}"></script><script>(()=>{'use strict';const BUILD="${BUILD}",FIREBASE_PROJECT=${JSON.stringify(project)},studySeed=${JSON.stringify(studySeed)},icons=${JSON.stringify(icons)},images=${JSON.stringify(images)},forest=${JSON.stringify(read("forest.svg"))},THEMES=${themes};\n${js}\n})();</script><!--${notice.replaceAll("--", "—")}--></body></html>`;
if (process.env.FOREST_OUT) {
  fs.writeFileSync(process.env.FOREST_OUT, html);
  return;
}
fs.mkdirSync("dist", { recursive: true });
fs.writeFileSync("dist/index.html", html);
copyThemes("dist/");
const host = "cloud/hosting/";
fs.mkdirSync(host, { recursive: true });
fs.writeFileSync(
  host + "index.html",
  html
    .replace("<title>", '<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-192.png"><title>')
    .replace("</body>", `<script>if(location.protocol==="https:"&&"serviceWorker"in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{})</script></body>`),
);
for (const f of ["sw.js", "manifest.webmanifest", "icon-192.png", "icon-512.png"]) fs.copyFileSync("web/pwa/" + f, host + f);
copyThemes(host);
console.log(`빌드 완료 · ${BUILD} · 동기화 서버 ${project || "없음(기기 하나)"}`);
