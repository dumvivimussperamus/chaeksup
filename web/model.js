const root = document.querySelector("#phone"),
  $ = (s) => root.querySelector(s),
  IC = (n, z = 21) =>
    `<svg width="${z}" height="${z}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[n]}</svg>`;
const logo = `<svg width="33" height="32" viewBox="0 0 36 36"><path d="M17 17Q3 17 4 5Q17 4 17 17" fill="#8aad51"/><path d="M18 16Q17 2 32 2Q32 15 18 16" fill="#317755"/><path d="M2 15q10 0 15 6v12Q12 28 2 28zM34 15q-10 0-15 6v12q5-5 15-5z" fill="#18533f"/><path d="M5 20l8 3m18-3-8 3" stroke="#ffffe9" stroke-width="1.4" stroke-linecap="round"/></svg>`;
const titles = [
    "홈",
    "맞춤 추천",
    "책 상세",
    "서가에서 찾기",
    "책 등록",
    "내 책장",
    "대여·반납",
    "독서 기록",
    "완독 평가",
  ],
  libs = ["도서관 1", "도서관 2"],
  levels = ["쉬움", "적당함", "도전"],
  langs = ["한국어", "영어"];
const grid = (a, fn) => a.map(fn).join(""),
  bt = (act, body, c = "", att = "") =>
    `<button type="button" data-a="${act}" class="${c}" ${att}>${body}</button>`,
  ib = (act, name, label) =>
    bt(act, IC(name), "iconbtn", `aria-label="${label}"`),
  esc = (x) =>
    String(x)
      .replaceAll("&", "&amp;")
      .replaceAll('"', "&quot;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;"),
  check = (x) =>
    `<span class="check ${x ? "yes" : ""}">${x ? IC("Check", 17) : ""}</span>`,
  cv = (b) => drawBookCover(b),
  link = (act, str) => bt(act, str + IC("ChevronRight", 15), "tiny"),
  bar = (t, r = "", back = "") =>
    `<div class="bar"><div class="row">${back ? ib(back, "ArrowLeft", "뒤로") : ""}<h2>${t}</h2></div><div class="row">${r}</div></div>`,
  switcher = (a, n, key, cl = "tabs") =>
    `<div class="${cl}">${grid(a, (v, i) => bt(key + ":" + i, v, i === n ? "chosen" : ""))}</div>`;
const empty = (msg, act = "go:1", txt = "책 찾아보기") =>
  `<div class="empty">${IC("Trees", 39)}${msg}${bt(act, txt, "chip sel")}</div>`;
const foot = (label, act, n = 1, cl = "") =>
    `<div class="foot ${cl}">${bt(act, label, "primary full", n ? "" : "disabled")}</div>`,
  pills = (n) => `<span class="pillNum">${n}</span>`,
  pad = (x) => `<div class="pad">${x}</div>`;
const navigation = () =>
  page === 30 ? "" : webMode ? famNav() : page >= 20 ? studyNav() : `<nav class="nav">${grid(
    [
      ["House", "홈", 0],
      ["BookMarked", "내 책장", 5],
      ["Library", "도서관", 1],
      ["CalendarClock", "대여·반납", 6],
      ["ChartNoAxesColumn", "기록", 7],
    ],
    ([ic, t, n]) => bt("go:" + n, IC(ic, 22) + t, n === page ? "on" : ""),
  )}</nav>`;
function close() {
  $(".layer")?.remove();
  overlay = -1;
  menu(page);
}
function sheet(t, x, n = -1) {
  close();
  overlay = n;
  root.insertAdjacentHTML(
    "beforeend",
    `<div class="layer"><div class="sheet" role="dialog" aria-modal="true" aria-label="${t}"><div class="grip"></div>${heading(t, ib("close", "X", "닫기"))}${x}</div></div>`,
  );
  menu(n < 0 ? page : n);
}
function toast(msg, act = "") {
  clearTimeout(clock);
  $(".toast")?.remove();
  root.insertAdjacentHTML(
    "beforeend",
    `<div role="status" class="toast">${msg}${act ? bt(act, "실행 취소") : ""}</div>`,
  );
  clock = setTimeout(() => $(".toast")?.remove(), 3200);
}
function ratings() {
  $(".stars").innerHTML = grid([1, 2, 3, 4, 5], (i) =>
    bt(
      "star:" + i,
      IC("Star", 31),
      i <= stars ? "gold" : "",
      `aria-label="재미 ${i}점"`,
    ),
  );
  $("#lv").innerHTML = switcher(
    ["쉬움", "적당함", "어려움"],
    level,
    "level",
    "choicegroup",
  );
  if ($("#way"))
    $("#way").innerHTML = switcher(
      ["혼자", "함께", "읽어줌", "음원"],
      way,
      "way",
      "choicegroup",
    );
}
const starter = [];
// 공개판: 저장 칸(key)은 들어간 아이마다 바뀐다(family.js의 useKid).
let key = "forest-v1";
const native = window.Forest,
  E = esc,
  norm = (v) =>
    String(v || "")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]/gu, ""),
  iso = (d = new Date()) =>
    new Date(d.getTime() - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10),
  today = () => iso(),
  after = (i, d = today()) =>
    iso(new Date(+new Date(d + "T12:00:00") + 86400000 * i)),
  days = (d) => Math.round((Date.parse(d) - Date.parse(today())) / 86400000),
  dLabel = (d) =>
    days(d) < 0 ? `연체 ${-days(d)}일` : days(d) ? `D-${days(d)}` : "오늘",
  short = (d) => d?.slice(5).replace("-", ".") || "미상",
  now = () => today() + " " + new Date().toTimeString().slice(0, 5);
const statuses = [
    "확인 필요",
    "대출 가능",
    "대출 중",
    "관내 열람",
    "서고 신청",
    "상호대차 확인 필요",
    "상호대차",
    "미소장",
  ],
  branches = [...libs],
  codes = ["BQ", "", "AR", "CB", "KH", "KJ"],
  ways = ["혼자", "함께", "읽어줌", "음원"],
  menu = () => {},
  toggle = (a, x) => (a.includes(x) ? a.splice(a.indexOf(x), 1) : a.push(x));
const initial = () => ({
  version: 1,
  books: [],
  loans: [],
  reads: [],
  study: typeof studyInitial === "function" ? studyInitial() : undefined,
  pick: [[], []],
  found: [[], []],
  branch: 0,
  focus: "",
  order: [0, 1, 2, 3, 4],
  hidden: [],
  alerts: [3, 1, 0, -1],
  time: "09:00",
  past: [],
});
let D = JSON.parse(localStorage.getItem(key) || "null") || initial(),
  // 웹·PC는 공부숲에서, 안드로이드 앱과 파일 모드는 기존처럼 책숲 홈에서 시작한다.
  page = native || location.protocol === "file:" ? 0 : 20,
  lang = 0,
  ft = 0,
  query = "",
  shelf = 0,
  marked = [],
  manual = false,
  clock,
  overlay,
  stars,
  level,
  way,
  cur,
  limit = 10,
  filters = {},
  only = false,
  month = today().slice(0, 7),
  searchShelf = "",
  undo = "",
  busy = false,
  tabLoan = 0,
  extra = [],
  batch = [],
  aiList = [];
const book = (i) => D.books[i],
  selected = () => D.pick[D.branch],
  found = () => D.found[D.branch],
  active = () => D.loans.filter((l) => !l.returned && !l.history),
  loan = (i) => active().find((l) => l.id === i),
  last = (i) =>
    D.reads
      .slice()
      .reverse()
      .find((r) => r.id === i),
  known = (b) =>
    b.seen ||
    D.past.some(
      (t) =>
        norm(t) === norm(b.title) &&
        +(/[a-z]/i.test(t) && !/[가-힣]/.test(t)) === b.en,
    ),
  read = (b) => last(b.id) || known(b),
  locs = (b, j = D.branch) => b.loc.filter((l) => l.branch === j),
  place = (b, j = D.branch) =>
    locs(b, j).sort((x, y) => priority(x) - priority(y))[0] || {},
  priority = (l) => [1, 6, 5, 4, 0, 2, 3, 7].indexOf(l.status),
  status = (b) => place(b).status || 0,
  code = (b) => E(place(b).code || "청구기호 확인"),
  room = (b) => place(b).room || "자료실 확인",
  special = (b) => [2, 3, 4, 5, 6, 7].includes(status(b));
function commit(msg = "", rev = false) {
  try {
    const old = localStorage.getItem(key);
    localStorage.setItem(key, JSON.stringify(D));
    undo = rev ? old : "";
  } catch {
    D = JSON.parse(localStorage.getItem(key) || "null") || initial();
    render();
    toast("저장 공간이 부족해 변경을 취소했어요. 백업해 주세요.");
    return;
  }
  schedule();
  dirty();
  render(true);
  if (msg) toast(msg, undo ? "undo" : "");
}
const dueGroups = () => {
  let map = new Map();
  for (let l of active().sort((a, b) => a.due.localeCompare(b.due))) {
    let k = l.due + ":" + l.branch;
    if (!map.has(k)) map.set(k, [l.due, l.branch, []]);
    map.get(k)[2].push(l);
  }
  return [...map.values()];
};
function schedule() {
  if (!native) return;
  let alarms = [];
  for (let [due, j, ls] of dueGroups())
    for (let offset of D.alerts) {
      let at = after(-offset, due) + "T" + D.time;
      if (Date.parse(at) > Date.now() - 20 * 3600000)
        alarms.push({
          at,
          key: [j, due, offset].join("|"),
          title:
            libs[j] +
            " · 반납 " +
            (offset < 0
              ? "기한 지남"
              : offset === 0
                ? "오늘"
                : offset + "일 전"),
          body: `${short(due)}까지 ${ls.length}권 · 미완독 ${ls.filter((l) => !last(l.id)).length}권`,
        });
    }
  native.alarms(JSON.stringify(alarms));
}
function fit(b) {
  let rs = D.reads
    .filter((r) => book(r.id).en === b.en && r.level >= 0)
    .slice(-12);
  let changes = rs.reduce(
    (s, r) =>
      s +
      (book(r.id).level + (1 - r.level) * 0.85 - (r.way > 0 ? 0.25 : 0) - 1) *
        (r.stars >= 4 ? 1.25 : 1),
    0,
  );
  return Math.max(0, Math.min(2, 1 + changes / (2 + rs.length)));
}

function referralTopic(title) {
  const hints = [
    ["농구", /농구|basketball|hoops|slam dunk/i],
    ["운동", /운동|스포츠|축구|야구|soccer|sports?/i],
    [
      "과학",
      /과학|화학|실험|우주|기계|로봇|행성|발명|science|planet|robot|space/i,
    ],
    [
      "동물",
      /동물|공룡|고양이|개구리|늑대|토끼|펭귄|강아지|상어|여우|동물원|\b(cats?|dogs?|dinosaurs?|frog|animals?|lions?|sharks?|piggie|elephant|bears?)\b/i,
    ],
    ["역사", /역사|한국사|세계사|삼국|history|ancient/i],
    ["인문", /인문|정의란|공정|철학|철학자|humanities/i],
    ["수학", /수학|math/i],
    ["모험", /모험|탐험|여행|adventure|journey/i],
    ["판타지", /마법|판타지|드래곤|dragon|magic|wizard/i],
    ["유머", /유머|웃긴|코믹|funny|jokes/i],
    ["사회", /사회|경제|민주주의|정치/],
  ];
  return hints.find(([, test]) => test.test(title))?.[0] || "";
}
function referralMatch(b) {
  if (read(b)) return "이미 읽음";
  if (b.own) return "보유 중";
  if (loan(b.id)) return "대여 중";
  if (b.skip) return "관심 없음";
  if (special(b)) return statuses[status(b)];
  const txt = [b.title, b.topic, b.field, b.series].join(" ");
  if (/음악|미술|미스터리|공포|\b(music|art|mystery|horror)\b/i.test(txt))
    return "선호도 낮음";
  const focus = norm(D.focus) && norm(txt).includes(norm(D.focus));
  const past = D.reads
    .filter(
      (r) =>
        r.stars &&
        ((book(r.id).topic === b.topic && b.topic !== "기타") ||
          (b.author && book(r.id).author === b.author)),
    )
    .slice(-8);
  const affinity = past.reduce((s, r) => s + r.stars - 3, 0);
  if (!focus && affinity <= -2) return "선호도 낮음";
  if (
    !focus &&
    affinity <= 0 &&
    !referralTopic(txt) &&
    ![
      "문학",
      "동물",
      "수학",
      "운동",
      "유머",
      "판타지",
      "과학",
      "모험",
      "인문",
      "사회",
      "역사",
    ].includes(b.topic)
  )
    return "관심사 확인";
  if (b.referral?.unknown && b.en) return "난이도 확인";
  if (!b.referral?.unknown && b.level > fit(b) + (b.en ? 0.65 : 1))
    return "나중에 도전";
  return "맞춤 추천";
}
function visibleLevel(b) {
  return b.referral?.unknown ? "난이도 미확인" : levels[b.level];
}

function score(b) {
  let s =
    (status(b) === 1 ? 100 : 0) +
    (b.saved ? 4 : 0) +
    (b.referral ? 5 : 0) +
    (norm(D.focus) && norm(b.title + b.topic).includes(norm(D.focus)) ? 7 : 0) -
    Math.abs(b.level - fit(b)) * 3;
  for (let r of D.reads.slice(-24)) {
    let x = book(r.id);
    if (x.topic === b.topic || (x.author && x.author === b.author))
      s += (r.stars ? r.stars - 3 : 0) * 0.8;
  }
  return (
    s +
    (b.img ? 0.4 : 0) -
    (/음악|미술|미스터리|공포/.test(b.topic + b.title) ? 20 : 0)
  );
}
function recommend(en = lang) {
  return D.books
    .filter(
      (b) =>
        b.en === en &&
        !b.removed &&
        !b.skip &&
        !read(b) &&
        !loan(b.id) &&
        !b.own &&
        !special(b) &&
        (!b.referral || referralMatch(b) === "맞춤 추천"),
    )
    .sort((a, b) => score(b) - score(a));
}
const add = (b) => {
  let x = D.books.find(
    (x) =>
      x.en === b.en &&
      (x.isbn && b.isbn
        ? x.isbn === b.isbn
        : norm(x.title) === norm(b.title) &&
          (!x.author || !b.author || norm(x.author) === norm(b.author))),
  );
  if (x) {
    for (let k of ["author", "publisher", "isbn", "series", "field"])
      if (!x[k] && b[k]) x[k] = b[k];
  }
  if (!x) {
    x = {
      author: "",
      topic: "기타",
      level: 1,
      ...b,
      id: D.books.length,
      loc: [],
    };
    D.books.push(x);
  }
  x.removed = false;
  return x;
};
const inp = (id, label, v = "", type = "text", attr = "") =>
    `<label for="${id}">${label}</label><input id="${id}" type="${type}" value="${E(v ?? "")}" ${attr}>`,
  sel = (id, t, arr, n) =>
    `<label for="${id}">${t}</label><select id="${id}">${grid(arr, (x, i) => `<option value="${i}" ${i === n ? "selected" : ""}>${E(x)}</option>`)}</select>`,
  ck = (id, t, on = false) =>
    `<label class="tick"><input id="${id}" type="checkbox" ${on ? "checked" : ""}>${t}</label>`,
  val = (i) => $("#" + i)?.value.trim() || "",
  num = (i) => Number(val(i)),
  yes = (i) => !!$("#" + i)?.checked,
  primary = (a, t) => bt(a, t, "primary full space"),
  chip = (a, t, on) => bt(a, t, "chip " + (on ? "sel" : "")),
  info = (t) => `<div class="info">${t}</div>`,
  row = (a, t, m = "", ic = "BookOpen") =>
    bt(
      a,
      IC(ic, 23) +
        `<div class="grow"><strong>${t}</strong><p class="meta">${m}</p></div>` +
        IC("ChevronRight", 17),
      "panelrow",
    );
const heading = (t, r = "") =>
    `<div class="between heading"><h3>${t}</h3>${r}</div>`,
  section = (a) => `<section class="section">${a}</section>`,
  rail = (arr) =>
    arr.length
      ? `<div class="rail">${grid(arr.slice(0, 10), (b) => bt("detail:" + b.id, cv(b) + `<strong>${E(b.title)}</strong><small>${E(b.topic)} · ${visibleLevel(b)}</small>`))}</div>`
      : '<p class="muted">아직 책이 없어요.</p>';
