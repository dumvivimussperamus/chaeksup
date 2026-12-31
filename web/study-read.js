// 웹앱 전용: 아이용/부모용 모드, 독서 탭(읽은 책 전체·한글·영어)과 읽은 책 기록.
// 안드로이드 앱과 파일 모드(시험)는 예전 책숲 화면을 그대로 쓴다.
const webMode = !native,
  PARENT_KEY = "gongbusup-parent",
  // 아이 화면: 오늘·독서·계획표·달력·기록(대여·반납은 부모만). 계획표 일정은 아이도 번호 없이 고친다.
  KID_PAGES = [20, 25, 22, 23, 24],
  KID_OK = new Set([
    "garden", "plant", "gardenGroup",
    "close", "undo", "pinOk", "unlock", "kidMode",
    // 공개판 메인 화면: 아이 고르기·날짜 넘기기·글자 크기·일정 보기·생활습관 체크
    "famHome", "famKid", "famBlk", "mainShift", "mainToday", "famFont", "habTog",
    // 공부 기록과 타이머
    "rec", "recSave", "dayTog", "rDay", "addPage", "addScore", "logDel", "tm", "tstop", "segs",
    // 자유 활동, 할 일
    "actNew", "actSave", "todoAdd", "todoTog", "todoDel",
    // 독서 탭: 기록 고치기·지우기, 책 붙여넣기 등록, 표지
    "readNew", "readPick", "readSave", "rWay", "rLevel", "rStar", "rLang", "readEdit", "delRead",
    "text", "preview", "again", "saveDraft", "coverDrop", "coverCopy", "coverPaste", "coverApply",
    // 계획표·달력 보기(주간·하루 전환, 주 넘기기, 달력 보기 방식·달 넘기기·날짜·과목 거르기)
    "pmode", "pweek", "pday", "cmode", "cmove", "cday", "cfilt",
    // 계획표 일정 추가·고치기·지우기·옮기기(아이와 함께 짠다)
    "blkNew", "blkEdit", "blkSave", "blkDel", "bkind", "bday", "bcolor", "bVac", "mvOnce", "mvAll",
    // 기록(책탑) 보기
    "tyear", "tkind", "tcol", "tper", "tview", "dayShift", "dayToday",
  ]);
titles[25] = "독서";
// 공개판: 이 기기를 '아이용'으로 바꾸면 PARENT_KEY에 "kid"를 남긴다. 부모 번호를 정하기 전에는 아이용이 없다.
let parentOn = localStorage.getItem(PARENT_KEY) !== "kid",
  readLang = 0,
  readEditing = -1,
  rStars = 0,
  rLevel = -1,
  rWay = -1;
const isKid = () => webMode && !parentOn && !!FAM.pinH,
  kidBlocked = (a, i) => isKid() && !KID_OK.has(a) && !(a === "go" && KID_PAGES.includes(i));

async function pinHash(v) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("gongbusup:" + v));
  return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
// 공개판: 부모 번호는 가족 설정(FAM.pinH) 하나. 정하기 전에는 누구나 부모로 쓴다.
async function checkPin(v) {
  return !!FAM.pinH && (await pinHash(v)) === FAM.pinH;
}
function setParent(on, keep = false) {
  parentOn = on;
  if (!on) localStorage.setItem(PARENT_KEY, "kid");
  else if (keep) localStorage.removeItem(PARENT_KEY);
  if (!on && page !== 30 && !KID_PAGES.includes(page)) page = 30;
  sideMenu();
  render(true);
}
// 부모만 할 수 있는 일 앞에서 접근 번호를 묻는다. 웹앱에서는 맞으면 부모용으로 바뀐다.
function gate(fn) {
  if (parentOn || !FAM.pinH) return fn();
  gateFn = fn;
  sheet(
    "부모용으로 열기",
    (webMode ? info("부모님만 할 수 있는 일이에요. 부모 접근 번호를 넣어 주세요.") : "") +
      inp("pinIn", "부모 접근 번호", "", "password", 'inputmode="numeric" autocomplete="off"') +
      (webMode ? ck("pinKeep", "이 기기는 부모용으로 기억하기 (부모 휴대폰)") : "") +
      primary("pinOk", "확인"),
  );
  setTimeout(() => $("#pinIn")?.focus(), 50);
}
function sideMenu() {
  const el = document.querySelector("#pages");
  if (!el) return;
  el.innerHTML = webMode
    ? grid([30, ...kidTabs(), ...(isKid() ? [] : [6, 26])], (i) => bt(i === 30 ? "famHome" : "go:" + i, (i === 30 ? "가족 홈" : titles[i]) + IC("ChevronRight", 17))) +
      (!FAM.pinH ? "" : isKid() ? bt("unlock", "부모용으로 열기" + IC("Lock", 17)) : bt("kidMode", "아이용으로 바꾸기" + IC("LockOpen", 17)))
    : grid([20, 21, 22, 23, 24, 0, 1, 3, 4, 5, 6, 7], (i) => bt("go:" + i, titles[i] + IC("ChevronRight", 17))) +
      bt("pairMenu", "휴대폰 연결", "tiny") +
      bt("settings", "설정과 백업" + IC("Settings2", 17));
}
const modeButtons = () =>
  isKid()
    ? bt("unlock", IC("Lock", 15) + "부모", "chip")
    : `${pair ? bt("pairMenu", IC("RefreshCw", 14), "iconbtn", 'aria-label="동기화"') : ""}${webMode && FAM.pinH ? bt("kidMode", IC("LockOpen", 15) + "아이용", "chip") : ""}${ib("sSettings", "Settings2", kidName() + " 설정")}`;

// ---------- 독서 ----------
const readsOf = (d) => D.reads.map((r, x) => ({ r, x, b: book(r.id) })).filter((o) => o.b && (!d || o.r.date === d)),
  loanBooks = () =>
    active()
      .map((l) => book(l.id))
      .filter(Boolean),
  readText = (r) =>
    [r.date ? short(r.date) : "날짜 미상", ways[r.way], levels[r.level], r.stars ? "★".repeat(r.stars) : ""].filter(Boolean).join(" · ");
function loanCard() {
  const g = dueGroups();
  if (!g.length) return "";
  const n = active().length,
    [d] = g[0],
    body = `${IC("CalendarClock", 20)}<div class="grow"><strong>빌린 책 ${n}권</strong><span class="meta">${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일 반납 · ${dLabel(d)}</span></div>`;
  return isKid() ? "" : bt("go:6", body + IC("ChevronRight", 17), "loanbar");
}
function readItem(o) {
  const body = cv(o.b) + `<div class="grow"><span class="bookTitle">${E(o.b.title)}</span><span class="meta">${E(readText(o.r))}</span>${o.r.memo ? `<span class="meta">“${E(o.r.memo)}”</span>` : ""}</div>`;
  return `<div class="listitem">${bt("readEdit:" + o.x, body, "itemBody")}</div>`;
}
// 표지가 없는 책: 읽은 책, 집에 있는 책, 빌린 책
const homeBooks = () => D.books.filter((b) => b.own && !b.removed),
  noCover = () =>
    [...new Set([...D.reads.map((r) => r.id), ...homeBooks().map((b) => b.id), ...active().map((l) => l.id)])]
      .map((i) => book(i))
      .filter((b) => b && !b.removed && !coverUrl(b.cover) && !b.img);
function coverCard(list = noCover(), what = "책", mode = "") {
  const n = list.length;
  return n
    ? `<div class="covercard">${IC("Sparkles", 18)}<div class="grow"><strong>표지 없는 ${what} ${n}권</strong><span class="meta">제목을 복사해 AI 도우미에게 표지 주소를 물어보고, 받은 줄을 붙여넣어요.</span></div><div class="row">${chip("coverCopy" + mode, "제목 복사")}${chip("coverPaste", "표지 붙여넣기")}</div></div>`
    : "";
}
function readPage() {
  const all = readsOf(),
    ko = all.filter((o) => !o.b.en),
    en = all.filter((o) => o.b.en),
    list = [all, ko, en][readLang]
      .slice()
      .sort((a, b) => (b.r.date || "").localeCompare(a.r.date || "") || b.x - a.x),
    // 오늘 읽은 책은 맨 위 칸에 따로, 나머지는 달별로(최근 날짜가 위).
    d = today(),
    todays = list.filter((o) => o.r.date === d),
    past = list.filter((o) => o.r.date !== d),
    months = [...new Set(past.map((o) => (o.r.date || "").slice(0, 7)))];
  return (
    studyBar("독서", isKid() ? "" : ib("sSettings", "Settings2", "설정")) +
    `<div class="pad">${loanCard()}` +
    `<div class="row wrap readtools">${chip("text", IC("FileText", 15) + "책 붙여넣기 등록 (빌린 책·집에 있는 책)")}${isKid() ? "" : chip("go:6", IC("CalendarClock", 15) + "대여·반납") + chip("go:26", IC("Sparkles", 15) + "추천도서")}</div>` +
    coverCard() +
    switcher([`전체 ${all.length}`, `한글 ${ko.length}`, `영어 ${en.length}`], readLang, "rLang", "tabs stabs") +
    section(
      heading(`오늘 읽은 책 ${todays.length}권`, bt("readNew", IC("Plus", 15) + "읽은 책", "tiny tint")) +
        (todays.length ? grid(todays, readItem) : `<p class="muted">오늘 읽은 책이 아직 없어요.</p>`),
    ) +
    (list.length
      ? grid(
          months,
          (m) =>
            heading(m ? `${m.slice(0, 4)}년 ${Number(m.slice(5))}월` : "날짜 미상", `<small class="meta">${past.filter((o) => (o.r.date || "").slice(0, 7) === m).length}권</small>`) +
            grid(past.filter((o) => (o.r.date || "").slice(0, 7) === m), readItem),
        )
      : empty(["아직 읽은 책 기록이 없어요.", "한글 책 기록이 없어요.", "영어 책 기록이 없어요."][readLang], "readNew", "읽은 책 기록")) +
    `</div>`
  );
}
// 오늘 탭의 독서 칸: 오늘 읽은 책과 빌린 책 표지
// 오늘 탭의 표지 줄: 누르면 그 책으로 '읽은 책 기록' 창이 열린다.
const todayRail = (t, arr, done) =>
  arr.length
    ? `<p class="field railhead">${t} <small class="meta">${arr.length}권</small></p><div class="rail brail">${grid(arr, (b) => bt("readNew:" + b.id, `<span class="cwrap ${wasRead(b) ? "donebk" : ""}">${cv(b)}${done.has(b.id) ? `<em class="okmark">${IC("Check", 15)}</em>` : ""}${wasRead(b) ? treeStamp() : ""}</span><strong>${E(b.title)}</strong>${arTag(b)}`, wasRead(b) ? "bcard isdone" : "bcard"))}</div>`
    : "";
function todayReading(d) {
  const today_ = readsOf(d),
    need = quotaFor(d).find(([s]) => s === "독서")?.[1],
    done = new Set(today_.map((o) => o.r.id)),
    loans = unreadFirst(loanBooks());
  return section(
    heading(
      `<span class="row">${subjDot("독서")}독서</span>`,
      (need ? `<span class="tag ${studiedOn(d, "독서") >= need ? "" : "apricot"}">${Math.min(studiedOn(d, "독서"), need)}/${need}</span> ` : "") +
        bt("readNew", IC("Plus", 15) + "읽은 책", "tiny tint"),
    ) +
      (today_.length ? grid(today_, readItem) : `<p class="muted">오늘 읽은 책을 기록해요. 아래 빌린 책·집에 있는 책을 누르거나 '읽은 책'을 눌러 제목을 써요.</p>`) +
      todayRail("빌린 책", loans, done) +
      todayRail("집에 있는 한글책", homeSorted(false), done) +
      todayRail("집에 있는 영어책 · AR 쉬운 순", homeSorted(true), done),
  );
}
function readSheet(id = -1, x = -1) {
  const r = D.reads[x],
    b = r ? book(r.id) : id >= 0 ? book(id) : null,
    cands = [...new Map([...loanBooks(), ...D.books.filter((k) => !k.removed && (k.own || k.registered))].map((k) => [k.title, k])).values()];
  readEditing = r ? x : -1;
  rStars = r?.stars || 0;
  rLevel = r?.level ?? -1;
  rWay = r?.way ?? -1;
  const pick = (key, arr, n) => `<div class="row wrap pickrow">${grid(arr, (t, i) => chip(key + ":" + i, t, i === n))}</div>`;
  sheet(
    r ? "읽은 책 고치기" : "읽은 책 기록",
    (b ? `<div class="row detail">${cv(b)}<div class="grow"><h3>${E(b.title)}</h3><p class="meta">${E(b.author || "")}</p></div></div>` : "") +
      inp("rdTitle", "책 제목", b?.title || "", "text", 'list="rdList" autocomplete="off" placeholder="제목을 쓰거나 목록에서 골라요"') +
      `<datalist id="rdList">${grid(cands, (k) => `<option value="${E(k.title)}">`)}</datalist>` +
      (!b ? pickRail("빌린 책에서 고르기 (안 읽은 책 먼저)", unreadFirst(loanBooks())) + pickRail("집에 있는 한글책 (안 읽은 책 먼저)", homeSorted(false)) + pickRail("집에 있는 영어책 (안 읽은 책 먼저 · AR 쉬운 순)", homeSorted(true)) : "") +
      `<div class="two"><div>${inp("rdDate", "읽은 날", r ? r.date : page === 20 ? viewDay() : today(), "date", `max="${today()}"`)}</div><div>${sel("rdLang", "언어", langs, b ? b.en || 0 : 0)}</div></div>` +
      `<p class="field">어떻게 읽었나요?</p>` + pick("rWay", ways, rWay) +
      `<p class="field">어땠나요?</p>` + pick("rLevel", levels, rLevel) +
      `<p class="field">별점</p>` + pick("rStar", ["★", "★★", "★★★", "★★★★", "★★★★★"], rStars - 1) +
      inp("rdMemo", "한 줄 느낌 (안 써도 돼요)", r?.memo || "", "text") +
      primary("readSave", "저장") +
      (r ? chip("delRead:" + x, "이 기록 지우기") : ""),
  );
}
const wasRead = (b) => D.reads.some((r) => r.id === b.id),
  unreadFirst = (arr) => [...arr].sort((a, b) => wasRead(a) - wasRead(b)),
  homeSorted = (en) =>
    homeBooks()
      .filter((b) => !!b.en === en)
      .sort((a, b) => wasRead(a) - wasRead(b) || (en ? (a.ar ?? 99) - (b.ar ?? 99) : 0)),
  arTag = (k) => (k.ar != null ? `<b class="ar">AR ${k.arEst ? "~" : ""}${Number(k.ar).toFixed(1)}</b>` : "");
const pickRail = (t, arr) =>
  arr.length
    ? `<p class="field">${t}</p><div class="rail pickrail">${grid(arr, (k) => bt("readPick:" + k.id, `<span class="cwrap ${wasRead(k) ? "donebk" : ""}">${cv(k)}${wasRead(k) ? treeStamp() : ""}</span><small>${E(k.title)}</small>${arTag(k)}`, "pickcard"))}</div>`
    : "";
const choose = (el) => el?.parentNode.querySelectorAll("button").forEach((k) => k.classList.toggle("sel", k === el));
function readSave() {
  const title = val("rdTitle").trim(),
    date = val("rdDate");
  if (!title) return toast("책 제목을 써 주세요.");
  if (date && date > today()) return toast("오늘까지의 날짜를 넣어 주세요.");
  const en = num("rdLang"),
    b =
      D.books.find((k) => !k.removed && norm(k.title) === norm(title)) ||
      add({ title, en, author: "", publisher: "", isbn: "", field: "기타", series: "" });
  b.removed = false;
  b.registered = true;
  if (b.en !== en && !D.reads.some((r) => r.id === b.id)) b.en = en;
  const r = { id: b.id, date, stars: rStars, level: rLevel, way: rWay, memo: val("rdMemo") };
  if (readEditing >= 0 && D.reads[readEditing]) D.reads[readEditing] = r;
  else D.reads.push(r);
  b.progress = 3;
  close();
  commit(readEditing >= 0 ? "기록을 고쳤어요." : "읽은 책을 기록했어요.", true);
}
Object.assign(A, {
  unlock: () => gate(() => toast("부모용으로 열었어요.")),
  kidMode: () => {
    if (!FAM.pinH) return toast("가족 설정에서 부모 번호를 먼저 정해 주세요.");
    setParent(false);
    toast("아이용으로 바꿨어요.");
  },
  pinOk: async () => {
    if (!(await checkPin(val("pinIn")))) return toast("번호가 달라요.");
    const f = gateFn,
      keep = !!$("#pinKeep")?.checked;
    gateFn = null;
    close();
    if (webMode) setParent(true, keep);
    f?.();
  },
  readNew: (i) => readSheet(Number.isInteger(i) ? i : -1),
  readEdit: (x) => readSheet(-1, x),
  readPick: (id, el) => {
    $("#rdTitle").value = book(id).title;
    $("#rdLang").value = book(id).en || 0;
    document.querySelectorAll(".pickcard").forEach((k) => k.classList.toggle("sel", k === el));
  },
  // i === 1: 추천도서 화면의 '표지 없는 추천도서'
  coverCopy: async (i) => {
    const text =
      "아래 책들의 알라딘 표지 이미지 주소를 찾아서 '제목 | 표지 주소' 형식으로 한 줄에 한 권씩 알려 줘.\n\n" +
      (i === 1 ? refNoCover() : noCover())
        .map((b) => [b.title, b.author, b.publisher].filter(Boolean).join(" | "))
        .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      toast("제목을 복사했어요. AI 도우미 대화창에 붙여넣어 보내세요.");
    } catch {
      sheet("제목 복사", info("아래 글을 길게 눌러 모두 선택해 복사하세요.") + `<textarea id="cpText" readonly>${E(text)}</textarea>`);
      $("#cpText")?.select();
    }
  },
  coverPaste: () =>
    sheet(
      "표지 붙여넣기",
      info("AI 도우미가 알려 준 줄을 그대로 붙여넣어요. 한 줄에 '제목 | https://image.aladin.co.kr/…' 형식이에요.") +
        `<textarea id="cvText" placeholder="책 제목 | https://image.aladin.co.kr/product/…"></textarea>` +
        primary("coverApply", "표지 넣기"),
    ),
  coverApply: () => {
    let n = 0,
      miss = 0;
    for (const line of val("cvText").split(/\r?\n/)) {
      const url = line.match(/https:\/\/[^\s|]+/)?.[0];
      if (!url) continue;
      const t = line.replace(url, "").split("|")[0].trim();
      if (!coverUrlOK(url)) {
        miss++;
        continue;
      }
      const hits = [...D.books.filter((b) => !b.removed && norm(b.title) === norm(t)), ...S().books.filter((b) => norm(b.title) === norm(t))];
      hits.forEach((b) => (b.cover = url));
      if (hits.length) n++;
      else miss++;
    }
    if (!n) return toast(miss ? "맞는 책을 찾지 못했어요. 제목이 같은지 확인해 주세요." : "표지 주소가 없어요.");
    close();
    commit(`표지 ${n}권을 넣었어요.` + (miss ? ` (못 넣은 줄 ${miss}개)` : ""), true);
  },
  readSave,
  rWay: (i, el) => {
    rWay = rWay === i ? -1 : i;
    choose(rWay < 0 ? null : el);
    if (rWay < 0) el.classList.remove("sel");
  },
  rLevel: (i, el) => {
    rLevel = rLevel === i ? -1 : i;
    choose(rLevel < 0 ? null : el);
    if (rLevel < 0) el.classList.remove("sel");
  },
  rStar: (i, el) => {
    rStars = i + 1;
    choose(el);
  },
  rLang: (i) => {
    readLang = i;
    render();
  },
});
// 제목을 쓰면 언어를 알아서 고른다(이미 있는 책이면 그 책의 언어).
document.addEventListener("input", (e) => {
  if (e.target.id !== "rdTitle" || !$("#rdLang")) return;
  const t = e.target.value,
    k = D.books.find((b) => !b.removed && norm(b.title) === norm(t));
  $("#rdLang").value = k ? k.en || 0 : language(t);
});

// 표지 줄(.rail)은 손가락으로 밀면 넘어가지만 PC 마우스로는 넘길 방법이 없어서
// 좌우 화살표 버튼과 휠 → 가로 스크롤을 붙인다. 화면이 새로 그려질 때마다 다시 붙인다.
const railState = (w, r) => {
  const max = r.scrollWidth - r.clientWidth;
  w.classList.toggle("canprev", r.scrollLeft > 4);
  w.classList.toggle("cannext", r.scrollLeft < max - 4);
};
function railNav() {
  document.querySelectorAll(".rail").forEach((r) => {
    let w = r.parentNode;
    if (!w.classList.contains("railwrap")) {
      w = document.createElement("div");
      w.className = "railwrap";
      r.before(w);
      w.append(r);
      for (const d of [-1, 1]) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "railbtn " + (d < 0 ? "prev" : "next");
        b.setAttribute("aria-label", d < 0 ? "앞 책 보기" : "뒤 책 더 보기");
        b.textContent = d < 0 ? "‹" : "›";
        b.addEventListener("click", (e) => {
          e.stopPropagation();
          r.scrollBy({ left: d * Math.max(120, r.clientWidth * 0.8), behavior: "smooth" });
        });
        w.append(b);
      }
      r.addEventListener("scroll", () => railState(w, r), { passive: true });
      r.addEventListener(
        "wheel",
        (e) => {
          const max = r.scrollWidth - r.clientWidth;
          if (max <= 0 || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
          if ((e.deltaY > 0 && r.scrollLeft < max - 1) || (e.deltaY < 0 && r.scrollLeft > 0)) {
            e.preventDefault();
            r.scrollLeft += e.deltaY;
          }
        },
        { passive: false },
      );
    }
    railState(w, r);
  });
}
let railFrame = 0;
if (typeof MutationObserver === "function" && document.body)
  new MutationObserver(() => {
    if (!railFrame)
      railFrame = requestAnimationFrame(() => {
        railFrame = 0;
        railNav();
      });
  }).observe(document.body, { childList: true, subtree: true });
