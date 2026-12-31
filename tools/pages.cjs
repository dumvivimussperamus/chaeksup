// GitHub Pages용 앱 만들기: 동기화 서버 없이(기기 하나) 빌드한 웹앱을 docs/app/ 에 복사한다.
// 결과 주소: https://<계정>.github.io/<저장소>/app/  · 기록은 각 기기 브라우저에만 저장된다.
// 쓰는 법: npm run pages  → docs/app 이 바뀌면 커밋하고 올리기
const fs = require("fs"),
  path = require("path"),
  { spawnSync } = require("child_process");
process.chdir(path.join(__dirname, ".."));
const cfg = JSON.parse(fs.readFileSync("cloud/config.json", "utf8"));
if (cfg.firebaseProject) {
  console.error(`cloud/config.json 에 Firebase 프로젝트(${cfg.firebaseProject})가 적혀 있어요.\n공개 Pages 앱은 서버 없는 판으로 만들어요. 프로젝트 칸을 비우고 다시 실행하거나, 자기 Firebase 주소(npm run deploy)를 쓰세요.`);
  process.exit(1);
}
const r = spawnSync(process.execPath, ["build.cjs"], { stdio: "inherit" });
if (r.status) process.exit(r.status);
fs.rmSync("docs/app", { recursive: true, force: true });
// fs.cpSync 는 윈도우의 한글 경로에서 멈출 때가 있어 하나씩 복사한다.
(function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name),
      b = path.join(to, e.name);
    e.isDirectory() ? copyDir(a, b) : fs.copyFileSync(a, b);
  }
})("cloud/hosting", "docs/app");
const n = fs.readdirSync("docs/app", { recursive: true }).filter((f) => fs.statSync(path.join("docs/app", f)).isFile()).length;
console.log(`docs/app 에 ${n}개 파일을 복사했어요.`);
