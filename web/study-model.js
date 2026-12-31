// 공부숲: 방학 공부 기록, 계획표, 타이머. 데이터는 D.study에 두어 책숲과 함께 동기화한다.
const SUBJ = ["독서", "국어", "영어", "수학", "사회", "과학", "한문"],
  SUBJ_COLOR = {
    독서: "#7b5ea7",
    국어: "#d2603c",
    영어: "#2f78b0",
    수학: "#22865a",
    사회: "#c08a12",
    과학: "#16929a",
    한문: "#8c5a3c",
    활동: "#b0558a",
  },
  UNITS = ["페이지", "일차", "점수"],
  UNIT_KEY = ["page", "day", "score"],
  KINDS = ["학원", "학교", "공부", "자유 활동", "생활", "특별 일정"],
  KIND_COLOR = ["#f6d6c4", "#d7e0ef", "#dcebd9", "#eadcf3", "#eceee4", "#f7c6d9"],
  WEEK = ["일", "월", "화", "수", "목", "금", "토"],
  WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
titles[20] = "오늘";
titles[21] = "공부";
titles[22] = "계획표";
titles[23] = "달력";
titles[24] = "기록";

// 같은 시드로 만든 기기들이 동일한 데이터를 갖도록 시각·난수를 쓰지 않는다.
function studyInitial() {
  let id = 0;
  const book = (b, done) => ({
    id: ++id,
    subject: b.subject,
    title: b.title,
    unit: b.unit || "page",
    start: 1,
    total: b.total ?? null,
    daily: b.daily ?? null,
    cover: b.cover || "",
    done: done ? "-" : "",
    doneYear: done ? b.year : null,
    doneMonth: done ? b.month : null,
  });
  const books = [
    ...studySeed.studying.map((b) => book(b, false)),
    ...studySeed.finished.map((b) => book(b, true)),
  ];
  return {
    v: 1,
    child: studySeed.child,
    books,
    logs: [],
    segs: [],
    run: null,
    acts: studySeed.activities.map((name, i) => ({ id: i + 1, name })),
    academies: studySeed.academies.map((name, i) => ({ id: i + 1, name })),
    blocks: [],
    todos: [],
    periods: studySeed.periods.map((p) => ({
      name: p.name,
      start: p.start,
      end: p.end,
    })),
    quota: {
      vac: {},
      sem: {},
    },
    parent: {},
    pin: "",
    seq: 1000,
  };
}
let seedCoversFilled = false,
  pasteJunkCleaned = false;
function ensureStudy() {
  if (!D.study || D.study.v !== 1) D.study = studyInitial();
  if (!seedCoversFilled) {
    // 표지가 추가되기 전에 열었던 기기도 같은 초기 책(같은 번호·같은 제목)에는 표지를 채운다.
    seedCoversFilled = true;
    const seedBooks = [...studySeed.studying, ...studySeed.finished];
    for (const b of D.study.books) {
      const s = seedBooks[b.id - 1];
      if (s && s.cover && !b.cover && b.title === s.title) b.cover = s.cover;
    }
  }
  if (!pasteJunkCleaned && Array.isArray(D.books)) {
    // 예전 화면에서 붙여넣어 '#집에 있는 책…' 머리줄이 책으로, 'AR 2.3'이 출판사 칸으로 들어간 것을 정리한다.
    pasteJunkCleaned = true;
    for (const b of D.books) {
      if (!b.removed && /^\s*#/.test(b.title || "")) {
        b.removed = true;
        if (Array.isArray(D.reads)) D.reads = D.reads.filter((r) => r.id !== b.id);
      }
      if (/^AR\s*(~|약)?\s*\d/i.test(b.publisher || "")) b.publisher = "";
    }
  }
  return D.study;
}
const S = () => ensureStudy(),
  // 두 기기가 동시에 만들어도 겹치지 않도록 시각 + 난수로 만든다(안전한 정수 범위).
  nid = () =>
    (S().seq = Math.max(
      S().seq + 1,
      Date.now() * 1000 + Math.floor(Math.random() * 1000),
    )),
  sBook = (id) => S().books.find((b) => b.id === id),
  sAct = (id) => S().acts.find((a) => a.id === id),
  // 공부 순서(rank)는 부모가 공부 탭에서 ↑↓로 바꾼다. 아직 안 정한 책은 뒤로.
  rankOf = (b) => (b.rank == null ? Number.MAX_SAFE_INTEGER : b.rank),
  studying = (subj) =>
    S()
      .books.filter((b) => !b.done && (!subj || b.subject === subj))
      .sort((a, b) => rankOf(a) - rankOf(b) || a.id - b.id),
  finished = () => S().books.filter((b) => b.done),
  dow = (d) => new Date(d + "T12:00:00").getDay(),
  addDays = (d, n) => after(n, d),
  mondayOf = (d) => addDays(d, -((dow(d) + 6) % 7)),
  hm = (m) =>
    String(Math.floor(m / 60) % 24).padStart(2, "0") +
    ":" +
    String(m % 60).padStart(2, "0"),
  mins = (t) => {
    const [h, m] = String(t || "0:0").split(":");
    return Number(h) * 60 + Number(m);
  },
  dur = (m) =>
    m >= 60 ? Math.floor(m / 60) + "시간" + (m % 60 ? " " + (m % 60) + "분" : "") : m + "분",
  dateLabel = (d) =>
    `${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일 (${WEEK[dow(d)]})`,
  inPeriod = (d) => S().periods.find((p) => p.start <= d && d <= p.end);

// ---------- 진행률 ----------
function coveredPages(b) {
  const seen = new Set();
  const lo = b.start || 1,
    hi = b.total || Infinity;
  for (const l of S().logs)
    if (l.book === b.id && l.to)
      for (let p = Math.max(lo, l.from || l.to); p <= Math.min(hi, l.to); p++)
        seen.add(p);
  return seen;
}
function doneDays(b) {
  const s = new Set();
  for (const l of S().logs) if (l.book === b.id && l.day) s.add(l.day);
  return s;
}
// 표지로 쓸 수 있는 이미지 주소(CSP img-src와 같은 곳)
const coverUrlOK = (u) =>
  /^https:\/\/(image\.aladin\.co\.kr|image\.yes24\.com|contents\.kyobobook\.co\.kr|shopping-phinf\.pstatic\.net)\/[^\s"'<>]{1,400}$/.test(u);
const round1 = (n) => Math.round(n * 10) / 10,
  scoreSum = (b) => round1(S().logs.reduce((n, l) => n + (l.book === b.id ? l.score || 0 : 0), 0));
// 오늘 요약에 쓰는 짧은 이름: 책 정보에서 정한 이름, 없으면 제목에서 만든다.
const SHORT_RULES = [
  [/뿌리깊은.*한자/, "한자"],
  [/뿌리깊은.*한국사/, "뿌리 한국사"],
  [/뿌리깊은.*어휘/, "뿌리 어휘"],
  [/뿌리깊은/, "뿌리"],
  [/한 문장 정리/, "한 문장"],
  [/긴 글 읽기/, "긴 글"],
  [/디딤돌/, "디딤돌"],
  [/나눗셈/, "나눗셈"],
  [/분수/, "분수"],
  [/소수 개념/, "소수"],
  [/각과 다각형/, "각과 다각형"],
  [/한끝/, "한끝"],
  [/하이탑|HIGH TOP/i, "하이탑"],
];
function autoShort(t) {
  for (const [re, s] of SHORT_RULES) if (re.test(t)) return s;
  const s = String(t || "")
    .replace(/\s*\(.*?\)\s*/g, " ")
    .replace(/\s+(L|Level|Lv\.?|Starter|stage)?\s*\d+(권|단계|-\d)?$/i, "")
    .trim();
  return s.length > 14 ? s.slice(0, 13) + "…" : s;
}
const shortName = (b) => (b.short || "").trim() || autoShort(b.title);
// 하루에 한 공부를 과목별로 모은다: [[과목, ["뿌리 1일", "분수 3쪽", …]], …]
function daySummary(d) {
  const out = [],
    nRead = new Set((D.reads || []).filter((r) => r.date === d).map((r) => r.id)).size;
  if (nRead) out.push(["독서", [nRead + "권"]]);
  for (const s of SUBJ) {
    const items = [];
    for (const b of S().books.filter((b) => b.subject === s)) {
      const ls = logsOn(d).filter((l) => l.book === b.id);
      if (!ls.length) continue;
      const amt =
        b.unit === "score"
          ? round1(ls.reduce((n, l) => n + (l.score || 0), 0)) + "점"
          : b.unit === "day"
            ? ls.filter((l) => l.day).length + "일"
            : ls.reduce((n, l) => n + Math.max(0, (l.to || 0) - (l.from || 0) + 1), 0) + "쪽";
      items.push(shortName(b) + " " + amt);
    }
    const nEn = s === "영어" ? enReadsOn(d) : 0;
    if (nEn >= EN_PER_ROUND) items.push(`영어책 ${nEn}권(${Math.floor(nEn / EN_PER_ROUND)}회)`);
    if (items.length) {
      const prev = out.find(([x]) => x === s);
      if (prev) prev[1].push(...items);
      else out.push([s, items]);
    }
  }
  return out;
}
function progressOf(b) {
  if (b.done) return { pct: 100, label: "다 했어요" };
  if (b.unit === "day") {
    const n = doneDays(b).size;
    return b.total
      ? {
          pct: Math.min(100, Math.round((100 * n) / b.total)),
          label: `${n}/${b.total}일`,
        }
      : { pct: null, label: `${n}일 했어요 · 총 일차 입력 필요` };
  }
  if (b.unit === "score") {
    const n = scoreSum(b);
    return b.total
      ? {
          pct: Math.min(100, Math.round((100 * n) / b.total)),
          label: `${n}/${b.total}점`,
        }
      : { pct: null, label: `누적 ${n}점` };
  }
  const pages = coveredPages(b),
    last = Math.max(0, ...pages);
  if (!b.total)
    return {
      pct: null,
      label: last ? `${last}쪽까지 · 총 쪽수 입력 필요` : "총 쪽수 입력 필요",
    };
  const span = b.total - (b.start || 1) + 1;
  return {
    pct: Math.min(100, Math.round((100 * pages.size) / span)),
    label: `${pages.size}/${span}쪽` + (last ? ` · ${last}쪽까지` : ""),
  };
}
function nextPage(b) {
  const pages = coveredPages(b);
  let p = b.start || 1;
  while (pages.has(p)) p++;
  return p;
}
// 문제집 부록·학습 자료 링크: http(s) 주소만 받는다. 이름이 없으면 사이트 이름을 쓴다.
const linkHref = (u) => {
    try {
      const x = new URL(String(u || "").trim());
      return /^https?:$/.test(x.protocol) ? x.href : "";
    } catch {
      return "";
    }
  },
  linkName = (l) => {
    if (l.name) return l.name;
    try {
      const h = new URL(l.url).hostname.replace(/^www\./, "");
      return /notion\./.test(h) ? "노션 학습 자료" : /youtu/.test(h) ? "유튜브 영상" : h;
    } catch {
      return "학습 자료";
    }
  },
  bookLinks = (b) => (b.links || []).filter((l) => linkHref(l.url));
// 영어: 그날 읽은 영어책(서로 다른 책) 5권마다 영어 1회로 친다. 영어책은 독서 칸에도 그대로 들어간다.
const EN_PER_ROUND = 5,
  enReadsOn = (d) =>
    new Set((D.reads || []).filter((r) => r.date === d && (D.books || []).find((b) => b.id === r.id)?.en).map((r) => r.id)).size,
  logsOn = (d) => S().logs.filter((l) => l.date === d),
  studiedOn = (d, subj) =>
    new Set([
      ...logsOn(d)
        .map((l) => sBook(l.book))
        .filter((b) => b && b.subject === subj)
        .map((b) => b.id),
      ...(subj === "독서" ? (D.reads || []).filter((r) => r.date === d).map((r) => "r" + r.id) : []),
    ]).size + (subj === "영어" ? Math.floor(enReadsOn(d) / EN_PER_ROUND) : 0);

// ---------- 공휴일 ----------
// 법정 공휴일(대체공휴일 포함). 부모가 달력에서 날짜마다 공휴일로 지정(1)하거나 해제(0)할 수 있다: S().holidays.
const HOLIDAYS_KR = new Set([
  "2026-12-25",
  "2027-01-01", "2027-02-06", "2027-02-07", "2027-02-08", "2027-02-09", "2027-03-01", "2027-05-05", "2027-05-13",
  "2027-06-06", "2027-08-15", "2027-08-16", "2027-09-14", "2027-09-15", "2027-09-16", "2027-10-03", "2027-10-04",
  "2027-10-09", "2027-10-11", "2027-12-25", "2027-12-27",
]);
function isHoliday(d) {
  const h = S().holidays?.[d];
  return h === 1 ? true : h === 0 ? false : HOLIDAYS_KR.has(d);
}
// ---------- 하루 할당량 ----------
// 요일별(0=일 … 6=토)과 공휴일("h") 할당량을 방학(vac)·평소(sem) 따로 둔다: S().quotaW.
// 아직 요일별로 정하지 않았으면 예전 방학·평소 한 줄(S().quota)을 모든 요일에 쓴다.
const quotaRow = (d) => (isHoliday(d) ? "h" : String(dow(d)));
function quotaTable(per) {
  const w = S().quotaW?.[per],
    old = S().quota?.[per] || {};
  return Object.fromEntries([...WEEK_ORDER.map(String), "h"].map((r) => [r, w ? w[r] || {} : old]));
}
function quotaFor(d) {
  const q = quotaTable(inPeriod(d) ? "vac" : "sem")[quotaRow(d)];
  return SUBJ.filter((s) => q[s] > 0).map((s) => [s, q[s]]);
}
// 결과: null(할당량 없음) 또는 {ok, parts:[[과목, 한 수, 목표]], parent}
function dayStatus(d, only) {
  const parts = quotaFor(d)
    .filter(([s]) => !only || only.includes(s))
    .map(([s, n]) => [s, Math.min(n, studiedOn(d, s)), n]);
  const parent = S().parent[d];
  if (!parts.length) return parent ? { ok: true, parts, parent } : null;
  return {
    ok: !!parent || parts.every(([, a, n]) => a >= n),
    parts,
    parent,
  };
}

// ---------- 타이머 ----------
const keyOf = (k) =>
    k[0] === "b"
      ? sBook(Number(k.slice(1)))
      : sAct(Number(k.slice(1))),
  keyName = (k) => {
    const x = keyOf(k);
    return x ? (k[0] === "b" ? x.title : x.name) : "삭제된 항목";
  },
  keySubject = (k) => (k[0] === "b" ? keyOf(k)?.subject || "기타" : "활동"),
  segMin = (s) => Math.max(0, mins(s.end) - mins(s.start)),
  segsOn = (d, k) =>
    S().segs.filter((s) => s.date === d && (!k || s.key === k)),
  runMin = () =>
    S().run ? Math.floor((Date.now() - S().run.at) / 60000) : 0,
  minutesOn = (d, k, only) =>
    segsOn(d, k)
      .filter((s) => !only || only.includes(keySubject(s.key)))
      .reduce((n, s) => n + segMin(s), 0) +
    (S().run &&
    (!k || S().run.key === k) &&
    today() === d &&
    (!only || only.includes(keySubject(S().run.key)))
      ? runMin()
      : 0);
function clockOf(ms) {
  const d = new Date(ms);
  return [iso(d), d.getHours() * 60 + d.getMinutes()];
}
// 자정을 넘긴 구간은 날짜별로 나눈다.
function pushSegment(key, fromMs, toMs) {
  let [d1, m1] = clockOf(fromMs);
  const [d2, m2] = clockOf(toMs);
  while (d1 < d2) {
    if (1440 - m1 >= 1)
      S().segs.push({ id: nid(), key, date: d1, start: hm(m1), end: "24:00" });
    d1 = addDays(d1, 1);
    m1 = 0;
  }
  if (m2 - m1 >= 1)
    S().segs.push({ id: nid(), key, date: d1, start: hm(m1), end: hm(m2) });
}
function stopTimer() {
  const r = S().run;
  if (!r) return 0;
  const m = Math.floor((Date.now() - r.at) / 60000);
  pushSegment(r.key, r.at, Date.now());
  S().run = null;
  return m;
}

// ---------- 계획표 ----------
// 그날의 일정. 반복 일정은 요일마다 시간이 다를 수 있다(b.times[요일] = {start, end}).
// '하루 종일'(특별 일정, 생신 등)은 시간표 칸에는 안 넣고, all이 참일 때(메인 화면·하루 목록)만 맨 앞에 둔다.
function blocksOn(d, all = false) {
  const w = dow(d);
  return S()
    .blocks.filter((b) =>
      b.date
        ? b.date === d
        : b.days.includes(w) &&
          (!b.from || d >= b.from) &&
          (!b.to || d <= b.to) &&
          !(b.skip || []).includes(d),
    )
    .filter((b) => all || !b.allDay)
    .map((b) => {
      const t = !b.date && b.times?.[w];
      return t && t.start && t.end ? { ...b, start: t.start, end: t.end } : b;
    })
    .sort((a, b) => (b.allDay ? 1 : 0) - (a.allDay ? 1 : 0) || mins(a.start) - mins(b.start));
}
// 계획표 블록 색: 고르지 않으면(color 없음) 종류·과목에 따른 기본색.
const BLOCK_COLORS = [
    ["복숭아", "#f8cdb8"],
    ["살구", "#fbdca1"],
    ["레몬", "#f6ec9c"],
    ["연두", "#d6ebae"],
    ["초록", "#b5dbb9"],
    ["민트", "#b9e6dc"],
    ["하늘", "#bfe0f5"],
    ["파랑", "#b9caf0"],
    ["라벤더", "#d5cdf3"],
    ["보라", "#e3c6ee"],
    ["분홍", "#f7c6d9"],
    ["빨강", "#f2b1ad"],
    ["모래", "#e6dac4"],
    ["회색", "#dcddd6"],
  ],
  blockColor = (b) =>
  BLOCK_COLORS[b.color] ? BLOCK_COLORS[b.color][1] : b.kind === 2 && SUBJ_COLOR[b.title] ? SUBJ_COLOR[b.title] + "33" : KIND_COLOR[b.kind];
function nowNext(d = today()) {
  const t = new Date().getHours() * 60 + new Date().getMinutes(),
    list = blocksOn(d);
  return [
    list.find((b) => mins(b.start) <= t && t < mins(b.end)),
    list.find((b) => mins(b.start) > t),
  ];
}

// ---------- 두 기기 병합 ----------
// id가 있는 목록은 항목 단위로 합친다. 같은 항목을 양쪽에서 다르게 바꾸면 이 기기 쪽을 따른다.
function mergeById(b = [], l = [], r = []) {
  const ix = (a) => new Map(a.map((x) => [x.id, x])),
    B = ix(b),
    L = ix(l),
    R = ix(r),
    out = [];
  for (const id of new Set([...L.keys(), ...R.keys()])) {
    const x = L.get(id),
      y = R.get(id),
      o = B.get(id);
    if (x && y) out.push(same(o, x) ? y : x);
    else if (x) {
      if (!o || !same(o, x)) out.push(x);
    } else if (!o || !same(o, y)) out.push(y);
  }
  return out;
}
function studyMerge(base, left, right) {
  if (!left) return right;
  if (!right) return left;
  base = base || {};
  const out = {};
  for (const k of new Set([...Object.keys(left), ...Object.keys(right)])) {
    const o = base[k],
      x = k in left ? left[k] : o,
      y = k in right ? right[k] : o;
    if (k === "seq") out[k] = Math.max(x || 0, y || 0);
    else if (
      Array.isArray(x) &&
      Array.isArray(y) &&
      [...x, ...y].every((v) => v && typeof v === "object" && "id" in v)
    )
      out[k] = mergeById(o, x, y);
    else {
      try {
        out[k] = combine(o, x, y);
      } catch {
        out[k] = x;
      }
    }
  }
  return out;
}

// 12월 23일에 빌린 책을 대여 목록에 한 번에 넣는다.
// 두 기기가 따로 자동으로 넣으면 책 번호가 엇갈릴 수 있어, 한 기기에서 한 번 눌러 넣고 동기화로 퍼지게 한다.
const seedLoanBranch = () => Math.max(0, libs.indexOf(studySeed.loans?.library));
function loanSeedLeft() {
  const L = studySeed.loans;
  if (!L || today() > L.due) return [];
  const br = seedLoanBranch();
  return L.books.filter(
    (x) =>
      !D.loans.some(
        (l) =>
          l.branch === br &&
          l.start === L.start &&
          norm(book(l.id)?.title) === norm(x.title),
      ),
  );
}
function importSeedLoans() {
  const L = studySeed.loans,
    br = seedLoanBranch(),
    left = loanSeedLeft();
  for (const x of left) {
    const b = add({
      title: x.title,
      en: language(x.title),
      author: x.author || "",
      publisher: x.publisher || "",
      isbn: "",
      field: x.field || (/^아동 8(13|08)/.test(x.call || "") ? "문학" : "기타"),
      series: x.series || "",
    });
    b.registered = true;
    if (x.call && !b.loc.some((l) => l.branch === br && l.code === x.call))
      b.loc.push({ branch: br, status: 2, room: L.room, code: x.call, stamp: now(), source: "대출 기록" });
    if (!loan(b.id)) D.loans.push({ id: b.id, branch: br, start: L.start, due: L.due });
    if (typeof unpick === "function") unpick(b.id);
  }
  return left.length;
}
const loanSeedCard = () => {
  const n = loanSeedLeft().length,
    L = studySeed.loans;
  return n
    ? `<div class="scard">${info(`${Number(L.start.slice(5, 7))}월 ${Number(L.start.slice(8))}일 ${E(L.library)}에서 빌린 책 ${n}권이 아직 대여 목록에 없어요. 반납일은 ${Number(L.due.slice(5, 7))}월 ${Number(L.due.slice(8))}일이에요.`)}${primary("seedLoans", "대여 목록에 " + n + "권 넣기")}</div>`
    : "";
};
