// 공개판 핵심: 여러 아이 저장, 요일별 시간·하루 종일 일정, 생활습관, 가족 묶음 동기화 합치기, 메인 화면.
const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path");
const FILES = ["model", "views", "forms", "library", "io", "covers", "pair", "study-model", "study-views", "study-plan", "study-read", "study-refs", "garden", "family"];
function app() {
  const store = new Map(),
    localStorage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    };
  // 화면 없이 돌리기 위한 아주 작은 가짜 DOM
  const el = () => ({
    style: { setProperty() {}, removeProperty() {} },
    classList: { toggle() {}, add() {}, remove() {} },
    innerHTML: "",
    scrollTop: 0,
    querySelector: () => null,
    querySelectorAll: () => [],
    insertAdjacentHTML() {},
    addEventListener() {},
    remove() {},
  });
  const phone = el();
  phone.querySelector = (s) => (s === ".main" ? el() : null);
  const document = { querySelector: (s) => (s === "#phone" ? phone : null), querySelectorAll: () => [], getElementById: () => el(), addEventListener() {}, createElement: el, activeElement: null, hidden: false };
  const src = FILES.map((n) => fs.readFileSync(path.join(__dirname, "../web", n + ".js"), "utf8")).join("\n;\n");
  const studySeed = { child: "", periods: [], studying: [], finished: [], academies: [], activities: ["놀이"] };
  const api = new Function(
    "document",
    "localStorage",
    "window",
    "location",
    "studySeed",
    "FIREBASE_PROJECT",
    "navigator",
    `const images={},icons=new Proxy({}, {get:()=>""}),forest='<svg viewBox="0 0 400 177"><path filter="url(#grain)"/></svg>',THEMES=${fs.readFileSync(path.join(__dirname, "../assets/themes/themes.json"), "utf8")};${src};
     const toastLog=[]; toast=(m)=>toastLog.push(m); var dirty=()=>{};
     return {A, store:localStorage, get D(){return D}, get FAM(){return FAM}, get curKid(){return curKid}, S, addKid, useKid, withKid, blocksOn, famBundle, famLoad, validateDoc, mergeDoc, blankDoc, mainPage, habitsOn, kidColors, forestScene, themeSlots, themeById, openGarden, famSave: A.famSave, habitDone, initFamily, isKid, tabOrder, homeKids, get DEV(){return DEV}, get page(){return page}, kidKey, commit, nid, toastLog};`,
  )(document, localStorage, { Forest: undefined }, { origin: "https://example.test", protocol: "https:", pathname: "/" }, studySeed, "test-project", { onLine: true });
  return api;
}
// 2026-12-28은 월요일
const MON = "2026-12-28",
  TUE = "2026-12-29",
  WED = "2026-12-30";
function twoKids() {
  const a = app();
  a.initFamily();
  const k1 = a.addKid("첫째"),
    k2 = a.addKid("둘째");
  a.useKid(k1);
  return { a, k1, k2 };
}
const block = (x) => ({ kind: 0, title: "영어 학원", start: "15:00", end: "16:00", days: [], from: "", to: "", date: "", skip: [], ...x });

test("아이마다 기록을 따로 저장하고 바꿔 끼운다", () => {
  const { a, k1, k2 } = twoKids();
  a.S().blocks.push({ id: a.nid(), ...block({ days: [1] }) });
  a.commit();
  a.useKid(k2);
  assert.equal(a.S().blocks.length, 0);
  assert.equal(a.S().child, "둘째");
  a.useKid(k1);
  assert.equal(a.S().blocks.length, 1);
  assert.ok(a.store.getItem(a.kidKey(k1)).includes("영어 학원"));
  assert.ok(!a.store.getItem(a.kidKey(k2)).includes("영어 학원"));
});

test("같은 학원도 요일마다 시간이 다르고, 하루만 쉬기·하루 종일 일정", () => {
  const { a } = twoKids();
  const id = a.nid();
  a.S().blocks.push({ id, ...block({ days: [1, 2], times: { 1: { start: "15:00", end: "16:30" }, 2: { start: "16:00", end: "17:30" } }, skip: [WED] }) });
  a.S().blocks.push({ id: a.nid(), ...block({ kind: 5, title: "할아버지 생신", date: MON, allDay: true, start: "00:00", end: "24:00" }) });
  a.S().blocks.push({ id: a.nid(), ...block({ kind: 5, title: "도서관 수업", date: MON, start: "15:30", end: "16:30" }) });
  assert.deepEqual(a.blocksOn(MON).map((b) => [b.title, b.start, b.end]), [["영어 학원", "15:00", "16:30"], ["도서관 수업", "15:30", "16:30"]]);
  assert.equal(a.blocksOn(MON, true)[0].title, "할아버지 생신");
  assert.deepEqual(a.blocksOn(TUE).map((b) => b.start), ["16:00"]);
  // 수요일은 반복 요일이 아니고(skip도 있음) 일정이 없다
  assert.equal(a.blocksOn(WED).length, 0);
  // 원래 블록은 바뀌지 않는다(요일 시간은 보기용 사본)
  assert.equal(a.S().blocks.find((b) => b.id === id).start, "15:00");
});

test("생활습관 체크는 날짜별 객체에 남는다", async () => {
  const { a } = twoKids();
  a.A.habQuick(0);
  a.A.habQuick(1);
  const [h1, h2] = a.habitsOn();
  assert.deepEqual([h1.name, h2.name], ["양치하기", "신발 정리하기"]);
  a.A.habTog(h1.id, MON.replaceAll("-", ""));
  assert.ok(a.habitDone(MON, h1.id));
  assert.ok(!a.habitDone(MON, h2.id));
  a.A.habTog(h1.id, MON.replaceAll("-", ""));
  assert.ok(!a.habitDone(MON, h1.id));
  assert.equal(a.S().habitLog[MON], undefined);
});

test("메인 화면: 아이마다 그날 일정, 메모, 전화·문자 링크, 날짜 넘기기", () => {
  const { a } = twoKids();
  a.S().blocks.push({ id: a.nid(), ...block({ days: [1], memo: "학교 앞 13:40 픽업", contacts: [{ name: "차량 기사님", tel: "010-1234-5678" }] }) });
  a.commit();
  assert.match(a.mainPage(), /첫째[\s\S]*둘째/);
  // 다음 월요일이 나올 때까지 하루씩 넘긴다(최대 7일)
  let n = 0;
  while (!/15:00–16:00/.test(a.mainPage()) && n++ < 7) a.A.mainShift(1);
  const p = a.mainPage();
  assert.match(p, /\(월\)/);
  assert.match(p, /15:00–16:00/);
  assert.match(p, /학교 앞 13:40 픽업/);
  assert.match(p, /href="tel:01012345678"/);
  assert.match(p, /href="sms:01012345678"/);
  a.A.mainToday();
  assert.match(a.mainPage(), /오늘/);
});

test("가족 묶음: 백업 복원 왕복, 잘못된 파일 거절", () => {
  const { a, k1 } = twoKids();
  a.S().blocks.push({ id: a.nid(), ...block({ days: [3] }) });
  a.commit();
  const b = JSON.parse(JSON.stringify(a.famBundle()));
  const c = app();
  c.initFamily();
  assert.ok(c.blankDoc(c.famBundle()));
  c.famLoad(b);
  assert.deepEqual(c.FAM.kids.map((k) => k.name), ["첫째", "둘째"]);
  c.useKid(k1);
  assert.equal(c.S().blocks[0].title, "영어 학원");
  assert.throws(() => c.validateDoc({ version: 1, books: [] }), /invalid-data/);
});

test("동기화 합치기: 두 기기가 다른 아이·다른 항목을 바꾸면 둘 다 남는다", () => {
  const { a, k1, k2 } = twoKids();
  a.commit();
  const base = a.validateDoc(JSON.parse(JSON.stringify(a.famBundle())));
  const left = JSON.parse(JSON.stringify(base)),
    right = JSON.parse(JSON.stringify(base));
  left.kids[k1].study.blocks.push({ id: 11, ...block({ days: [1] }) });
  right.kids[k2].study.habits = [{ id: 21, name: "양치하기" }];
  right.kids[k2].study.habitLog = { [MON]: { 21: 1 } };
  right.family.font = 1.3;
  // 왼쪽 기기에서 셋째를 새로 만들었다
  const k3 = 99;
  left.family.kids.push({ id: k3, name: "셋째", color: "#2f7d5b" });
  left.kids[k3] = JSON.parse(JSON.stringify(base.kids[k1]));
  const m = a.mergeDoc(base, left, right);
  assert.ok(m, "합쳐져야 한다");
  assert.equal(m.kids[k1].study.blocks.length, 1);
  assert.deepEqual(m.kids[k2].study.habitLog, { [MON]: { 21: 1 } });
  assert.equal(m.family.font, 1.3);
  assert.deepEqual(m.family.kids.map((k) => k.name), ["첫째", "둘째", "셋째"]);
  // 두 기기가 같은 아이의 습관 체크를 따로 해도 합쳐진다(객체라서)
  const l2 = JSON.parse(JSON.stringify(m)),
    r2 = JSON.parse(JSON.stringify(m));
  l2.kids[k2].study.habits.push({ id: 22, name: "신발 정리" });
  l2.kids[k2].study.habitLog[TUE] = { 21: 1 };
  r2.kids[k2].study.habitLog[MON] = { 21: 1, 22: 1 };
  const m2 = a.mergeDoc(m, l2, r2);
  assert.ok(m2);
  assert.deepEqual(m2.kids[k2].study.habitLog, { [MON]: { 21: 1, 22: 1 }, [TUE]: { 21: 1 } });
});

test("부모 번호를 정하기 전에는 아이용이 없다", () => {
  const { a } = twoKids();
  assert.equal(a.isKid(), false);
  a.store.setItem("gongbusup-parent", "kid");
  assert.equal(a.isKid(), false);
});

test("모으기 테마: 아이마다 고르고, 작은 크기로 좌우 섞여 놓이며 방향도 섞인다", () => {
  const { a, k1, k2 } = twoKids();
  a.FAM.kids.find((k) => k.id === k2).theme = "fish";
  a.FAM.kids.find((k) => k.id === k1).theme = "없는테마";
  // 잘못된 테마는 저장할 때 지워진다
  const fixed = a.validateDoc(JSON.parse(JSON.stringify(a.famBundle())));
  assert.equal(fixed.family.kids.find((k) => k.id === k1).theme, undefined);
  assert.equal(fixed.family.kids.find((k) => k.id === k2).theme, "fish");
  // 숲 아이는 지금처럼 숲 그림
  assert.match(a.forestScene(3), /viewBox="0 0 400 177"/);
  a.useKid(k2);
  const html = a.forestScene(12);
  assert.match(html, /themes\/fish\/bg\.webp/);
  assert.equal((html.match(/themes\/fish\/items\.webp/g) || []).length, 12);
  // 크기: 숲의 나무·꽃처럼 뷰박스 400 중 최대 18 안팎
  const sizes = [...html.matchAll(/<svg x="[\d.-]+" y="[\d.-]+" width="([\d.]+)" height="([\d.]+)"/g)].map((m) => Math.max(+m[1], +m[2]));
  assert.equal(sizes.length, 12);
  assert.ok(Math.max(...sizes) <= 18.1 && Math.min(...sizes) >= 7.5, sizes.join(","));
  // 처음 10마리부터 왼쪽·오른쪽에 섞여 있고, 보는 방향도 섞인다
  const slots = a.themeSlots(a.themeById("fish")).slice(0, 10);
  assert.ok(slots.some(([x]) => x < 0.35) && slots.some(([x]) => x > 0.5));
  assert.ok(slots.some((p) => p[2]) && slots.some((p) => !p[2]));
  // 문어(오른쪽 아래)는 가리지 않는다
  assert.ok(a.themeSlots(a.themeById("fish")).every(([x, y]) => !(x > 0.69 && y > 0.33)));
  // 같은 순서면 늘 같은 자리
  assert.equal(a.forestScene(12), html);
});

test("아이별 색: 기본은 테마 색, 따로 고르면 그 색. 글자 크기는 기기마다", () => {
  const { a, k1, k2 } = twoKids();
  const kid = (id) => a.FAM.kids.find((k) => k.id === id);
  kid(k1).theme = "fish";
  kid(k2).theme = "fish";
  assert.deepEqual(a.kidColors(kid(k1)), a.kidColors(kid(k2)));
  a.A.kidAcc(k2, 6);
  a.A.kidBg(k2, 5);
  assert.notDeepEqual(a.kidColors(kid(k1)), a.kidColors(kid(k2)));
  assert.equal(a.kidColors(kid(k2)).accent, "#b0446f");
  // 동기화로 넘어가는 가족 묶음에 색이 남고, 잘못된 색은 버린다
  const doc = JSON.parse(JSON.stringify(a.famBundle()));
  doc.family.kids[0].accent = "red;x";
  const v = a.validateDoc(doc);
  assert.equal(v.family.kids[0].accent, undefined);
  assert.equal(v.family.kids[1].bg, "#fff5f6");
  a.A.kidAcc(k2, -1);
  assert.equal(kid(k2).accent, undefined);
  // 글자 크기는 이 기기 저장소에만
  a.A.fontSet(3);
  assert.equal(a.store.getItem("forest-font-v1"), "1.3");
  assert.equal(JSON.parse(JSON.stringify(a.famBundle())).family.font, 1);
});

test("이 기기만: 탭 순서 · 처음 화면 · 카드 모양 · 보일 아이는 이 기기에만, 동기화 묶음에는 없다", () => {
  const { a, k1, k2 } = twoKids();
  const fam = JSON.stringify(a.famBundle().family);
  // 이 기기만 탭 순서: 일정(22)을 맨 앞으로
  a.A.devTabs();
  const i = a.DEV.tabs.findIndex((t) => t.p === 22);
  for (let n = 0; n < i; n++) a.A.tabUp(i - n);
  assert.equal(a.tabOrder()[0], 22);
  assert.notEqual(a.FAM.tabs.filter((t) => t.on)[0].p, 22);
  a.A.devStart(k2);
  a.A.devCard(1);
  a.A.devHide(k1);
  a.A.devHide(k2); // 마지막 한 명은 숨길 수 없다
  assert.deepEqual(a.homeKids().map((k) => k.id), [k2]);
  assert.match(a.mainPage(), /kidcard plan/);
  assert.equal(JSON.stringify(a.famBundle().family), fam);
  // 다시 열면 처음 화면이 그 아이의 맨 앞 탭
  a.initFamily();
  assert.equal(a.curKid, k2);
  assert.equal(a.page, 22);
  // 공부 중심 카드
  a.A.devCard(2);
  a.A.devHide(k1);
  assert.match(a.mainPage(), /kidcard study/);
  // 가족 공통으로 돌아가기
  a.A.devTabs();
  assert.equal(a.DEV.tabs, undefined);
  a.A.devStart(0);
  a.initFamily();
  assert.equal(a.page, 30);
});
