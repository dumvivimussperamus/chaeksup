// 공개판: 여러 아이를 한 앱에서. 아이마다 기록(D)을 따로 저장하고, 들어간 아이의 기록만 D로 바꿔 끼운다.
// 가족 설정(아이 목록·탭 순서·글자 크기·도서관 이름·부모 번호)은 따로 저장한다.
// 메인 화면(page 30)은 날짜별로 아이마다 일정(계획표 블록)·생활습관을 보여 주고, 누르면 그 아이 화면으로 들어간다.
const FAM_KEY = "forest-family-v1",
  CUR_KEY = "forest-cur-kid",
  kidKey = (id) => "forest-v1:k" + id,
  // 아이 화면 탭: [아이콘, 이름, 페이지]. 순서·보이기는 가족 설정에서 바꾼다.
  TAB_DEFS = [
    ["Sun", "오늘", 20],
    ["BookOpen", "공부", 21],
    ["BookHeart", "독서", 25],
    ["CalendarClock", "일정", 22],
    ["CalendarDays", "달력", 23],
    ["Layers", "기록", 24],
  ],
  KID_COLORS = ["#2f7d5b", "#c2412d", "#3a6fb0", "#b07a1e", "#8a4fb0", "#2b8a8a", "#b0446f", "#5b6b2f"],
  FONT_STEPS = [0.9, 1, 1.15, 1.3, 1.5],
  FONT_NAMES = ["작게", "보통", "크게", "더 크게", "아주 크게"],
  HAB_SUGGEST = ["양치하기", "신발 정리하기", "가방 챙기기", "책상 정리", "일찍 자기", "손 씻기"];
titles[30] = "홈";
titles[22] = "일정";
let FAM = loadFamily(),
  curKid = 0,
  mainDate = "";

function famBlank() {
  return {
    v: 1,
    kids: [],
    tabs: TAB_DEFS.map(([, , p]) => ({ p, on: 1 })),
    font: 1,
    libs: ["도서관 1", "도서관 2"],
    libUrl: "",
    pinH: "",
    seq: 0,
  };
}
function famFix(f) {
  const b = famBlank();
  f = f && typeof f === "object" ? f : b;
  for (const k of Object.keys(b)) if (!(k in f)) f[k] = b[k];
  if (!Array.isArray(f.kids)) f.kids = [];
  f.kids = f.kids.filter((k) => k && Number.isSafeInteger(k.id) && k.id > 0).map((k) => ({
    id: k.id,
    name: String(k.name || "아이"),
    ...(themeById(k.theme) ? { theme: k.theme } : {}),
    ...(/^#[0-9a-f]{6}$/i.test(k.accent) ? { accent: k.accent } : {}),
    ...(/^#[0-9a-f]{6}$/i.test(k.bg) ? { bg: k.bg } : {}),
  }));
  // 새로 생긴 탭은 뒤에 붙이고, 없어진 탭은 뺀다.
  const known = TAB_DEFS.map((t) => t[2]);
  f.tabs = (Array.isArray(f.tabs) ? f.tabs : []).filter((t) => t && known.includes(t.p));
  for (const p of known) if (!f.tabs.some((t) => t.p === p)) f.tabs.push({ p, on: 1 });
  if (!FONT_STEPS.includes(f.font)) f.font = 1;
  if (!Array.isArray(f.libs) || f.libs.length !== 2) f.libs = b.libs;
  return f;
}
function loadFamily() {
  let f = null;
  try {
    f = JSON.parse(localStorage.getItem(FAM_KEY) || "null");
  } catch {}
  return famFix(f);
}
function saveFamily(msg = "") {
  localStorage.setItem(FAM_KEY, JSON.stringify(FAM));
  applyFamily();
  if (typeof sideMenu === "function") sideMenu();
  if (typeof dirty === "function") dirty();
  render(true);
  if (msg) toast(msg);
}
const famKid = (id = curKid) => FAM.kids.find((k) => k.id === id),
  kidName = (id = curKid) => famKid(id)?.name || "아이",
  famId = () => (FAM.seq = Math.max((FAM.seq || 0) + 1, Date.now())),
  readKid = (id) => {
    try {
      return JSON.parse(localStorage.getItem(kidKey(id)) || "null");
    } catch {
      return null;
    }
  };
// 가족 설정을 화면에 반영: 글자 크기, 도서관 이름.
// 이 기기만 쓰는 화면 설정(동기화하지 않는다): 탭 순서, 처음 화면, 가족 홈 카드 모양, 가족 홈에 보일 아이.
// 정하지 않은 항목은 가족 공통 설정을 따른다. 예) 부모 폰은 공부 탭이 먼저, 할아버지 폰은 일정 중심 카드.
const DEV_KEY = "forest-device-v1";
let DEV = {};
function loadDev() {
  let d = {};
  try {
    d = JSON.parse(localStorage.getItem(DEV_KEY)) || {};
  } catch {}
  const out = {};
  if (Array.isArray(d.tabs)) {
    const known = TAB_DEFS.map((t) => t[2]),
      tabs = d.tabs.filter((t) => known.includes(t?.p)).map((t) => ({ p: t.p, on: t.on ? 1 : 0 }));
    for (const p of known) if (!tabs.some((t) => t.p === p)) tabs.push({ p, on: 0 });
    if (tabs.some((t) => t.on)) out.tabs = tabs;
  }
  if (Number.isInteger(d.start) && d.start > 0) out.start = d.start;
  if (["plan", "study"].includes(d.card)) out.card = d.card;
  if (Array.isArray(d.hide)) out.hide = d.hide.filter(Number.isInteger);
  DEV = out;
}
const saveDev = () => localStorage.setItem(DEV_KEY, JSON.stringify(DEV)),
  homeKids = () => {
    const shown = FAM.kids.filter((k) => !(DEV.hide || []).includes(k.id));
    return shown.length ? shown : FAM.kids;
  };
// 글자 크기는 기기마다 따로(할머니 휴대폰만 크게). 예전에 가족 설정에 저장한 값은 처음 한 번 그대로 쓴다.
const FONT_KEY = "forest-font-v1",
  devFont = () => {
    const f = Number(localStorage.getItem(FONT_KEY));
    return FONT_STEPS.includes(f) ? f : FONT_STEPS.includes(FAM.font) ? FAM.font : 1;
  },
  setFont = (f) => localStorage.setItem(FONT_KEY, String(f));
function applyFamily() {
  // 글자 크기: 화면 틀(.phone)은 그대로 두고, 안의 내용(.main·창·아래 탭)만 키운다.
  root.style.setProperty("--fz", String(devFont()));
  root.classList.toggle("fz", devFont() !== 1);
  libs.splice(0, 2, ...FAM.libs);
  branches.splice(0, branches.length, ...libs);
}
// 들어간 아이의 기록을 D로 바꿔 끼운다(저장은 각 아이 칸에).
function useKid(id) {
  if (!famKid(id)) return;
  if (id !== curKid) {
    curKid = id;
    key = kidKey(id);
    D = readKid(id) || initial();
    localStorage.setItem(CUR_KEY, String(id));
    marked = [];
    undo = "";
    todayShown = "";
    if (typeof planWeek !== "undefined") {
      planWeek = mondayOf(today());
      planDay = today();
      calDate = today();
    }
  }
  if (S().child !== kidName(id)) S().child = kidName(id);
}
// 잠깐 다른 아이의 기록으로 계산만 하고 돌아온다(저장하지 않음).
function withKid(id, fn) {
  const save = { curKid, key, D };
  curKid = id;
  key = kidKey(id);
  D = readKid(id) || initial();
  try {
    return fn();
  } finally {
    ({ curKid, key, D } = save);
  }
}
function addKid(name) {
  const id = famId();
  FAM.kids.push({ id, name: name || "아이 " + (FAM.kids.length + 1) });
  const d = initial();
  localStorage.setItem(kidKey(id), JSON.stringify(d));
  return id;
}
// 처음 열 때: 예전(아이 하나) 기록이 있으면 첫 아이로 옮긴다. 아이가 없으면 메인에서 추가하게 한다.
function initFamily() {
  if (!FAM.kids.length) {
    const old = localStorage.getItem("forest-v1");
    if (old) {
      let name = "아이 1";
      try {
        name = JSON.parse(old)?.study?.child || name;
      } catch {}
      const id = famId();
      FAM.kids.push({ id, name });
      localStorage.setItem(kidKey(id), old);
      localStorage.setItem(FAM_KEY, JSON.stringify(FAM));
    }
  }
  const saved = Number(localStorage.getItem(CUR_KEY));
  const first = famKid(saved) ? saved : FAM.kids[0]?.id;
  if (first) {
    curKid = 0;
    useKid(first);
  } else {
    key = "forest-v1:none";
    D = initial();
  }
  applyFamily();
  loadDev();
  page = 30;
  if (DEV.start && famKid(DEV.start)) {
    useKid(DEV.start);
    page = firstTab();
  }
}

// ---------- 탭 ----------
const tabList = () => DEV.tabs || FAM.tabs,
  tabOrder = () => tabList().filter((t) => t.on).map((t) => t.p),
  kidTabs = () => tabOrder().filter((p) => !isKid() || KID_PAGES.includes(p)),
  firstTab = () => kidTabs()[0] || 20;
function famNav() {
  const items = kidTabs().map((p) => TAB_DEFS.find((t) => t[2] === p)),
    on = page < 20 ? 25 : page;
  return `<nav class="nav ${items.length > 5 ? "six" : items.length > 3 ? "five" : "three"}">${grid(items, ([ic, t, n]) => bt("go:" + n, IC(ic, 22) + t, n === on ? "on" : ""))}</nav>`;
}
// 아이 화면 위쪽 왼편: 홈으로 돌아가는 단추 + 아이 이름.
const famBack = () => `${bt("famHome", IC("ChevronLeft", 18) + IC("House", 17), "iconbtn famhome", 'aria-label="가족 홈으로"')}<i class="kiddot" style="background:${kidColors(famKid()).accent}"></i><span class="kidname">${E(kidName())}</span>`;

// ---------- 일정 보기(메인 화면과 일정 상세가 함께 쓴다) ----------
const telHref = (t) => String(t || "").replace(/[^\d+]/g, ""),
  contactLinks = (b) =>
    grid(b.contacts || [], (c) => {
      const n = telHref(c.tel);
      return n
        ? `<span class="contact"><b>${E(c.name || "연락처")}</b><a class="cbtn" href="tel:${n}" aria-label="${E(c.name || "")} 전화">${IC("Phone", 15)}전화</a><a class="cbtn" href="sms:${n}" aria-label="${E(c.name || "")} 문자">${IC("MessageSquare", 15)}문자</a></span>`
        : "";
    }),
  timeText = (b) => (b.allDay ? "하루 종일" : `${b.start}–${b.end}`),
  nowMin = () => new Date().getHours() * 60 + new Date().getMinutes();
function schedItem(b, d, kidId, state) {
  return `<div class="sched ${state}" style="--bc:${blockColor(b)}">${bt(`famBlk:${kidId}:${b.id}:${d.replaceAll("-", "")}`, `<span class="stime">${b.allDay ? IC("Cake", 16) : ""}${timeText(b)}</span><span class="grow"><b>${E(b.title)}</b>${state === "now" ? `<span class="tag">지금</span>` : state === "next" ? `<span class="tag apricot">다음</span>` : ""}<small class="meta">${KINDS[b.kind] || ""}${b.date ? " · 이날만" : ""}</small></span>`, "sbody")}${b.memo ? `<p class="smemo">${IC("StickyNote", 14)}${E(b.memo)}</p>` : ""}${(b.contacts || []).length ? `<div class="contacts">${contactLinks(b)}</div>` : ""}</div>`;
}
function kidCard(k, d) {
  return withKid(k.id, () => {
    const list = blocksOn(d, true),
      isToday = d === today(),
      t = nowMin();
    let next = -1;
    if (isToday) next = list.findIndex((b) => !b.allDay && mins(b.start) > t);
    const hab = habitsOn(d),
      done = hab.filter((h) => habitDone(d, h.id)).length,
      mode = DEV.card || "",
      st = mode === "study" ? dayStatus(d) : null;
    // 공부 중심: 할당량과 생활습관을 먼저, 일정은 다음 것 한 줄만.
    const study =
      mode === "study"
        ? `${st?.parts.length ? `<div class="parts">${grid(st.parts, ([s, a, n]) => `<span class="${a >= n ? "full" : ""}">${subjDot(s)}${s} ${a}/${n}</span>`)}</div>` : ""}${hab.length ? `<div class="habline">${grid(hab, (h) => `<span class="${habitDone(d, h.id) ? "done" : ""}">${IC(habitDone(d, h.id) ? "CircleCheck" : "Circle", 15)}${E(h.name)}</span>`)}</div>` : ""}${
            st || hab.length ? "" : `<p class="muted">${isToday ? "오늘" : "이 날"} 할당량이 없어요.</p>`
          }`
        : "";
    const shortList = mode === "study" ? (isToday ? list.filter((b) => b.allDay || mins(b.end) > t) : list).slice(0, 1) : list;
    return `<section class="kidcard ${mode}" style="--kc:${kidColors(k).accent};--kb:${kidColors(k).bg}">${bt("famKid:" + k.id, `<i class="kiddot"></i><b class="grow">${E(k.name)}</b>${hab.length && !mode ? `<span class="tag ${done === hab.length ? "" : "apricot"}">생활습관 ${done}/${hab.length}</span>` : ""}${IC("ChevronRight", 18)}`, "kidhead")}${study}${
      mode === "study"
        ? shortList.length
          ? `<p class="meta nextline">${IC("Clock3", 14)}${list.length > 1 ? `일정 ${list.length}개 · ` : ""}${shortList.map((b) => `${timeText(b)} ${E(b.title)}`).join("")}</p>`
          : ""
        : list.length
        ? grid(list, (b, i) => schedItem(b, d, k.id, isToday && !b.allDay ? (mins(b.start) <= t && t < mins(b.end) ? "now" : i === next ? "next" : mins(b.end) <= t ? "past" : "") : ""))
        : `<p class="muted">${isToday ? "오늘" : "이 날"} 일정이 없어요.</p>`
    }${isKid() ? "" : `<div class="row kidacts">${bt("famAdd:" + k.id, IC("Plus", 15) + "일정", "chip")}${bt("famSpecial:" + k.id, IC("Cake", 15) + "특별 일정", "chip")}</div>`}</section>`;
  });
}
function mainNav(d) {
  const now = d === today(),
    rel = { [-1]: "어제", 0: "오늘", 1: "내일" }[days(d)];
  return `<div class="daynav">${ib("mainShift:-1", "ChevronLeft", "전날")}<label class="daypick"><b>${dateLabel(d)}</b>${rel ? `<span class="tag">${rel}</span>` : ""}${IC("CalendarDays", 17)}<input id="mainPick" type="date" value="${d}" aria-label="날짜 고르기"></label>${ib("mainShift:1", "ChevronRight", "다음 날")}</div>${now ? "" : `<div class="pastbar">${IC("History", 16)}<span class="grow">${d < today() ? "지난 날" : "앞으로의 날"} 일정을 보고 있어요.</span>${bt("mainToday", "오늘로", "chip sel")}</div>`}`;
}
function mainPage() {
  const d = mainDate || today();
  return (
    `<div class="bar"><div class="mark">${logo}책숲</div><div class="row">${bt("famFont", IC("Type", 16) + FONT_NAMES[FONT_STEPS.indexOf(devFont())], "chip", 'aria-label="글자 크기"')}${isKid() ? bt("unlock", IC("Lock", 15) + "부모", "chip") : `${pair ? bt("pairMenu", IC("RefreshCw", 14), "iconbtn", 'aria-label="동기화"') : ""}${webMode && FAM.pinH ? bt("kidMode", IC("LockOpen", 15) + "아이용", "chip") : ""}${ib("famSettings", "Settings2", "가족 설정")}`}</div></div>` +
    `<div class="pad famhome">` +
    (FAM.kids.length
      ? mainNav(d) + grid(homeKids(), (k) => kidCard(k, d))
      : `<div class="empty">${IC("Users", 39)}아이를 먼저 추가해 주세요.<br>아이마다 공부·일정·독서 기록을 따로 관리해요.${bt("famSettings", "아이 추가하기", "chip sel")}</div>`) +
    `</div>`
  );
}
studyPages[30] = mainPage;
// 메인 화면의 일정을 누르면: 부모는 그 아이의 일정 고치기, 아이·잠긴 계획표는 내용 보기.
function famBlk(kidId, id, ymd) {
  const d = String(ymd).replace(/^(\d{4})(\d\d)(\d\d)$/, "$1-$2-$3");
  useKid(kidId);
  const b = blocksOn(d, true).find((x) => x.id === id);
  if (!b) return render(true);
  if (isKid() || planLocked()) return blkView(b, d);
  blkEdit(id, d);
}

// ---------- 생활습관 ----------
// S().habits: [{id, name}], S().habitLog: {날짜: {습관 id: 1}} (객체라 두 기기 체크가 합쳐진다)
const habitsOn = () => S().habits || [],
  habitDone = (d, id) => !!S().habitLog?.[d]?.[id];
function habitCard(d) {
  const list = habitsOn();
  if (!list.length) return isKid() ? "" : section(heading("생활습관") + `<p class="muted">양치하기, 신발 정리하기처럼 매일 할 습관을 정해 보세요. ${bt("go:21", "습관 정하기", "tiny tint")}</p>`);
  const done = list.filter((h) => habitDone(d, h.id)).length;
  return section(
    heading("생활습관", `<span class="tag ${done === list.length ? "" : "apricot"}">${done}/${list.length}</span>`) +
      `<div class="habits">${grid(list, (h) => bt(`habTog:${h.id}:${d.replaceAll("-", "")}`, check(habitDone(d, h.id)) + `<span>${E(h.name)}</span>`, "habit" + (habitDone(d, h.id) ? " done" : "")))}</div>`,
  );
}
function habitManage() {
  const list = habitsOn();
  return section(
    heading("생활습관", `<small class="meta">오늘 화면에 체크 칸으로 나와요</small>`) +
      grid(list, (h, i) => `<div class="row habrow"><input id="hab${h.id}" value="${E(h.name)}" aria-label="습관 이름"><span class="order">${ib("habUp:" + h.id, "ArrowUp", "위로")}${ib("habDown:" + h.id, "ArrowDown", "아래로")}</span>${ib("habDel:" + h.id, "Trash2", "지우기")}</div>`) +
      `<form class="todoAdd" id="habForm"><input id="habNew" placeholder="새 습관 (예: 양치하기, 신발 정리하기)" autocomplete="off">${bt("habAdd", IC("Plus", 18), "iconbtn", 'aria-label="추가"')}</form>` +
      (list.length ? bt("habSave", "이름 고친 것 저장", "tiny tint") : "") +
      `<p class="meta">${grid(HAB_SUGGEST, (x, i) => (list.some((h) => h.name === x) ? "" : chip("habQuick:" + i, "+ " + x)))}</p>`,
  );
}
function habitAdd(name) {
  name = String(name || "").trim();
  if (!name) return toast("습관 이름을 적어 주세요.");
  S().habits = [...habitsOn(), { id: nid(), name }];
  commit(`'${name}' 습관을 추가했어요.`, true);
}
function habitMove(id, dir) {
  const a = habitsOn().slice(),
    i = a.findIndex((h) => h.id === id),
    j = i + dir;
  if (i < 0 || j < 0 || j >= a.length) return;
  [a[i], a[j]] = [a[j], a[i]];
  S().habits = a;
  commit("", true);
}

// ---------- 가족 설정 ----------
function famSettings() {
  const tabs = tabList();
  sheet(
    "가족 설정",
    `<p class="field">아이</p>` +
      grid(FAM.kids, (k, i) => `<div class="row kidrow"><i class="kiddot" style="background:${kidColors(k).accent}"></i><input id="kn${k.id}" value="${E(k.name)}" aria-label="아이 별명"><span class="order">${ib("kidUp:" + k.id, "ArrowUp", "위로")}${ib("kidDown:" + k.id, "ArrowDown", "아래로")}</span>${ib("kidDel:" + k.id, "Trash2", "아이 지우기")}</div><label class="row kidtheme"><span>모으기</span><select id="kt${k.id}" aria-label="${E(k.name)}가 모을 것">${[["", "책숲 · 나무와 꽃"], ...THEME_LIST.map((t) => [t.id, `${t.title} · ${t.noun}`])].map(([v, l]) => `<option value="${v}" ${(k.theme || "") === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>${kidSwatches(k)}`) +
      inp("kidNew", "새 아이 별명", "", "text", 'placeholder="예: 첫째, 둘째, 도토리"') + chip("kidAdd", IC("UserPlus", 15) + "아이 추가") +
      `<p class="field">아이 화면 탭 순서 ${DEV.tabs ? `<span class="tag apricot">이 기기만</span>` : `<span class="tag">가족 공통</span>`}</p>` +
      grid(tabs, (t, i) => {
        const def = TAB_DEFS.find((x) => x[2] === t.p);
        return `<div class="row tabrow ${t.on ? "" : "off"}">${IC(def[0], 18)}<span class="grow">${def[1]}</span><span class="order">${ib("tabUp:" + i, "ArrowUp", "앞으로")}${ib("tabDown:" + i, "ArrowDown", "뒤로")}</span>${bt("tabOn:" + i, IC(t.on ? "Eye" : "EyeOff", 16) + (t.on ? "보임" : "숨김"), "chip")}</div>`;
      }) +
      `<p class="meta">맨 앞 탭이 아이 이름을 눌렀을 때 처음 열리는 화면이에요.</p>` +
      chip("devTabs", DEV.tabs ? IC("Users", 15) + "가족 공통 순서로 돌아가기" : IC("Smartphone", 15) + "이 기기만 따로 정하기") +
      `<p class="field">이 기기에서 처음 열 화면</p><div class="choicegroup">${bt("devStart:0", "가족 홈", DEV.start ? "" : "chosen")}${grid(FAM.kids, (k) => bt("devStart:" + k.id, E(k.name), DEV.start === k.id ? "chosen" : ""))}</div>` +
      `<p class="field">이 기기의 가족 홈 카드</p><div class="choicegroup">${grid(
        [["", "일정 + 습관"], ["plan", "일정 중심"], ["study", "공부 중심"]],
        ([v, l], i) => bt("devCard:" + i, l, (DEV.card || "") === v ? "chosen" : ""),
      )}</div>` +
      `<p class="meta">일정 중심은 시간 · 메모 · 연락처를 크게(픽업용), 공부 중심은 할당량과 생활습관을 먼저 보여 줘요.</p>` +
      (FAM.kids.length > 1
        ? `<p class="field">이 기기의 가족 홈에 보일 아이</p><div class="choicegroup">${grid(FAM.kids, (k) => bt("devHide:" + k.id, IC((DEV.hide || []).includes(k.id) ? "EyeOff" : "Eye", 15) + E(k.name), (DEV.hide || []).includes(k.id) ? "" : "chosen"))}</div>`
        : "") +
      `<p class="field">글자 크기 (이 기기만)</p><div class="choicegroup">${grid(FONT_STEPS, (f, i) => bt("fontSet:" + i, FONT_NAMES[i], f === devFont() ? "chosen" : ""))}</div>` +
      `<p class="field">도서관</p><div class="two"><div>${inp("lib0", "도서관 1", FAM.libs[0])}</div><div>${inp("lib1", "도서관 2", FAM.libs[1])}</div></div>` +
      inp("libUrl", "도서관 검색 주소 · 선택 (검색어 자리에 {q})", FAM.libUrl, "url", 'placeholder="https://도서관주소/search?q={q}"') +
      inp("famPin", FAM.pinH ? "부모 접근 번호 바꾸기 (비워 두면 그대로)" : "부모 접근 번호 정하기 (숫자 4~8자리)", "", "password", 'inputmode="numeric" autocomplete="new-password"') +
      `<p class="meta">부모 번호를 정하면 '아이용'으로 바꿀 수 있어요. 아이용에서는 기록만 하고 설정·지우기는 번호를 물어요.</p>` +
      primary("famSave", "저장") +
      `<p class="field">데이터</p>` +
      row("famBackup", "가족 전체 백업 파일 저장", "모든 아이의 공부·일정·독서 기록과 가족 설정 (JSON)", "FolderUp") +
      row("famRestore", "백업 파일로 복원", "복원 전에 지금 기록을 먼저 백업하세요", "RotateCcw") +
      row("pairMenu", "기기 연결 · 동기화", typeof FIREBASE_PROJECT === "string" && !FIREBASE_PROJECT ? "동기화 서버가 설정되지 않았어요" : pair ? pairLabel() : "연결 안 됨", "RefreshCw"),
  );
}
// 아이별 색 고르기: '테마 기본' 또는 정해진 색 중 하나(할머니 할아버지도 누르기 쉽게 큰 동그라미).
function kidSwatches(k) {
  const d = THEME_COLORS[k.theme || ""] || THEME_COLORS[""],
    row = (label, act, list, cur, def) =>
      `<div class="kidcolors"><span>${label}</span><div class="swatches">${bt(`${act}:${k.id}:-1`, "기본", "swatch auto" + (cur ? "" : " chosen"), `style="background:${def}" aria-label="${label} 테마 기본" title="테마 기본"`)}${grid(list, ([n, c], i) => bt(`${act}:${k.id}:${i}`, "", "swatch" + (cur === c ? " chosen" : ""), `style="background:${c}" aria-label="${label} ${n}" title="${n}"`))}</div></div>`;
  return row("중심색", "kidAcc", ACCENTS, k.accent, d[0]) + row("배경", "kidBg", BGS, k.bg, d[1]);
}
function readFamForm() {
  for (const k of FAM.kids) {
    k.name = val("kn" + k.id) || k.name;
    const el = document.getElementById("kt" + k.id);
    if (el) el.value && themeById(el.value) ? (k.theme = el.value) : delete k.theme;
  }
  FAM.libs = [val("lib0") || "도서관 1", val("lib1") || "도서관 2"];
  const u = val("libUrl");
  FAM.libUrl = /^https:\/\/\S+$/.test(u) ? u : "";
}
async function famSave() {
  const pin = val("famPin");
  if (pin && !/^\d{4,8}$/.test(pin)) return toast("부모 번호는 숫자 4~8자리로 해 주세요.");
  readFamForm();
  if (pin) FAM.pinH = await pinHash(pin);
  close();
  // 이름은 각 아이 기록(S().child)에도 맞춘다.
  if (curKid) useKid(curKid);
  saveFamily("가족 설정을 저장했어요.");
}
// 이 기기 설정만 바꾼다(가족 묶음 · 동기화에는 들어가지 않는다).
function devChange(fn, msg = "") {
  readFamForm();
  fn();
  saveDev();
  render(true);
  famSettings();
  if (msg) toast(msg);
}
const tabEdit = (fn) => (DEV.tabs ? devChange(() => fn(DEV.tabs)) : famChange(() => fn(FAM.tabs)));
function famChange(fn, msg = "") {
  readFamForm();
  fn();
  localStorage.setItem(FAM_KEY, JSON.stringify(FAM));
  applyFamily();
  sideMenu();
  if (typeof dirty === "function") dirty();
  render(true);
  famSettings();
  if (msg) toast(msg);
}

// ---------- 가족 전체 백업·복원 ----------
function famBundle() {
  const kids = {};
  for (const k of FAM.kids) kids[k.id] = k.id === curKid ? D : readKid(k.id) || initial();
  return { app: "책숲", v: 1, family: FAM, kids };
}
function famLoad(b) {
  if (!b || b.app !== "책숲" || !b.family || !b.kids) throw Error("invalid-data");
  const f = famFix(JSON.parse(JSON.stringify(b.family)));
  const kids = {};
  for (const k of f.kids) kids[k.id] = validate(JSON.parse(JSON.stringify(b.kids[k.id] || initial())));
  FAM = f;
  localStorage.setItem(FAM_KEY, JSON.stringify(FAM));
  for (const k of f.kids) localStorage.setItem(kidKey(k.id), JSON.stringify(kids[k.id]));
  const keep = famKid(curKid) ? curKid : f.kids[0]?.id || 0;
  curKid = 0;
  if (keep) useKid(keep);
  else D = initial();
  applyFamily();
}
function famBackup() {
  const name = `책숲 백업 ${today()}.json`,
    a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(famBundle())], { type: "application/json" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  toast("백업 파일을 저장했어요.");
}
function famRestore() {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".json,application/json";
  input.onchange = async () => {
    try {
      const b = JSON.parse(await input.files[0].text());
      if (!confirm("지금 기기의 모든 아이 기록을 이 백업 파일 내용으로 바꿀까요? 되돌릴 수 없으니 먼저 지금 기록을 백업하세요.")) return;
      famLoad(b);
      close();
      page = 30;
      if (typeof dirty === "function") dirty();
      render();
      toast("백업 파일로 복원했어요.");
    } catch {
      toast("책숲 가족 백업 파일이 아니에요.");
    }
  };
  input.click();
}

Object.assign(A, {
  famHome: () => {
    page = 30;
    marked = [];
    render();
  },
  famKid: (id) => {
    useKid(id);
    page = firstTab();
    todayShown = mainDate && mainDate < today() ? mainDate : "";
    if (page === 22 || page === 23) {
      planDay = calDate = mainDate || today();
      planWeek = mondayOf(planDay);
    }
    render();
  },
  famBlk: (kid, id, ymd) => famBlk(kid, id, ymd),
  famAdd: (kid) =>
    gate(() => {
      useKid(kid);
      if (planLocked()) return toast(`${kidName()}의 일정이 잠겨 있어요. 일정 탭에서 잠금을 풀어 주세요.`);
      blkEdit(0, mainDate || today());
    }),
  famSpecial: (kid) =>
    gate(() => {
      useKid(kid);
      blkEdit(0, mainDate || today(), 5);
    }),
  mainShift: (n) => {
    mainDate = addDays(mainDate || today(), n);
    if (mainDate === today()) mainDate = "";
    render(true);
  },
  mainToday: () => {
    mainDate = "";
    render(true);
  },
  famFont: () => {
    setFont(FONT_STEPS[(FONT_STEPS.indexOf(devFont()) + 1) % FONT_STEPS.length]);
    applyFamily();
    render(true);
    toast(`이 기기 글자 크기: ${FONT_NAMES[FONT_STEPS.indexOf(devFont())]}`);
  },
  fontSet: (i) => famChange(() => setFont(FONT_STEPS[i])),
  famSettings: () => gate(famSettings),
  famSave,
  kidAdd: () =>
    famChange(() => {
      const id = addKid(val("kidNew"));
      if (!curKid) useKid(id);
    }, "아이를 추가했어요."),
  kidAcc: (id, i) => famChange(() => {
    const k = famKid(id);
    if (k) ACCENTS[i] ? (k.accent = ACCENTS[i][1]) : delete k.accent;
  }),
  kidBg: (id, i) => famChange(() => {
    const k = famKid(id);
    if (k) BGS[i] ? (k.bg = BGS[i][1]) : delete k.bg;
  }),
  kidUp: (id) => famChange(() => moveIn(FAM.kids, FAM.kids.findIndex((k) => k.id === id), -1)),
  kidDown: (id) => famChange(() => moveIn(FAM.kids, FAM.kids.findIndex((k) => k.id === id), 1)),
  kidDel: (id) => {
    const k = famKid(id);
    if (!k) return;
    if (!confirm(`'${k.name}'의 모든 기록(공부·일정·독서)을 이 기기에서 지울까요? 되돌릴 수 없어요. 먼저 가족 전체 백업을 권해요.`)) return;
    famChange(() => {
      FAM.kids = FAM.kids.filter((x) => x.id !== id);
      localStorage.removeItem(kidKey(id));
      if (curKid === id) {
        curKid = 0;
        if (FAM.kids[0]) useKid(FAM.kids[0].id);
        else D = initial();
      }
    }, `'${k.name}'을(를) 지웠어요.`);
  },
  tabUp: (i) => tabEdit((t) => moveIn(t, i, -1)),
  tabDown: (i) => tabEdit((t) => moveIn(t, i, 1)),
  tabOn: (i) =>
    tabEdit((t) => {
      if (t[i].on && t.filter((x) => x.on).length < 2) return toast("탭을 하나는 남겨 두세요.");
      t[i].on = t[i].on ? 0 : 1;
    }),
  devTabs: () =>
    devChange(() => {
      if (DEV.tabs) delete DEV.tabs;
      else DEV.tabs = FAM.tabs.map((t) => ({ ...t }));
    }, DEV.tabs ? "가족 공통 탭 순서를 써요." : "이제 이 기기만 탭 순서를 따로 정해요."),
  devStart: (id) => devChange(() => (id && famKid(id) ? (DEV.start = id) : delete DEV.start)),
  devCard: (i) => devChange(() => (i === 1 ? (DEV.card = "plan") : i === 2 ? (DEV.card = "study") : delete DEV.card)),
  devHide: (id) =>
    devChange(() => {
      const h = new Set(DEV.hide || []);
      if (h.has(id)) h.delete(id);
      else if (FAM.kids.filter((k) => !h.has(k.id)).length > 1) h.add(id);
      else return toast("아이를 한 명은 남겨 두세요.");
      DEV.hide = [...h];
      if (!DEV.hide.length) delete DEV.hide;
    }),
  famBackup,
  famRestore: () => gate(famRestore),
  habTog: (id, ymd) => {
    const d = String(ymd).replace(/^(\d{4})(\d\d)(\d\d)$/, "$1-$2-$3"),
      s = S();
    s.habitLog = s.habitLog || {};
    const day = (s.habitLog[d] = { ...(s.habitLog[d] || {}) });
    if (day[id]) delete day[id];
    else day[id] = 1;
    if (!Object.keys(day).length) delete s.habitLog[d];
    commit("", true);
  },
  habAdd: () => habitAdd(val("habNew")),
  habQuick: (i) => habitAdd(HAB_SUGGEST[i]),
  habDel: (id) => {
    const h = habitsOn().find((x) => x.id === id);
    if (!h) return;
    S().habits = habitsOn().filter((x) => x.id !== id);
    commit(`'${h.name}' 습관을 지웠어요.`, true);
  },
  habUp: (id) => habitMove(id, -1),
  habDown: (id) => habitMove(id, 1),
  habSave: () => {
    for (const h of habitsOn()) h.name = val("hab" + h.id) || h.name;
    commit("습관 이름을 저장했어요.", true);
  },
});
function moveIn(a, i, dir) {
  const j = i + dir;
  if (i < 0 || j < 0 || j >= a.length) return;
  [a[i], a[j]] = [a[j], a[i]];
}
