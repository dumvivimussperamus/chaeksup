// 추천도서: 부모가 검색창에서 직접 넣는 읽을 책 목록. 체크해서 '빌렸어요'를 누르면 대여·반납으로 간다.
// 책 상세에서 소장 정보(도서관·청구기호)를 적어 두면 도서관별 칸으로 나뉜다.
// 체크해서 '빌렸어요'를 누르면 대여·반납 목록(D.loans)으로 들어간다.
titles[26] = "추천도서";
let refSrc = 0,
  refQ = "", // 검색어(제목·작가·시리즈·출판사)
  refField = 0; // 분야 필터(REF_FIELDS 번호)
// 분야: 영어책은 따로, 나머지는 청구기호 분류번호(KDC)로 나눈다. 청구기호가 없는 책은 책 정보의 분야로.
const REF_FIELDS = ["전체", "문학", "과학", "수학", "사회", "역사", "예술·기술", "만화", "영어책", "기타"];
function refFieldOf(b) {
  if (b.en) return "영어책";
  const code = (b.loc || []).map((l) => l.code || "").find(Boolean) || "";
  if (/^\s*만화/.test(code)) return "만화";
  const n = Number(code.match(/(\d{3})(?:\.|-|\s|$)/)?.[1] ?? NaN);
  if (n >= 800 && n < 900) return "문학";
  if (n >= 410 && n < 420) return "수학";
  if (n >= 400 && n < 500) return "과학";
  if (n >= 300 && n < 400) return "사회";
  if (n >= 900) return "역사";
  if (n >= 500 && n < 700) return "예술·기술";
  if (Number.isNaN(n)) {
    const f = [b.field, b.topic].join(" ");
    for (const [k, re] of [["수학", /수학/], ["과학", /과학/], ["역사", /역사|한국사/], ["사회", /사회|경제|지리|정치/], ["문학", /동화|소설|문학|그림책/], ["만화", /만화/]]) if (re.test(f)) return k;
  }
  return "기타";
}
const refHit = (b, q) => !q || norm([b.title, b.author, b.series, b.publisher].join(" ")).includes(norm(q));
const REF_OTHER = [], // 공개판: 상호대차 도서관 없음
  refRoom = (b, j) => place(b, j).room || "자료실 확인",
  refOK = (l) => [1, 2, 3, 4].includes(l.status),
  refBooks = () => D.books.filter((b) => b.referral && !b.removed),
  refNoCover = () => refBooks().filter((b) => !coverUrl(b.cover) && !b.img),
  refSources = () => [...new Set(refBooks().flatMap((b) => b.referral.sources || []))];
// 한 권이 어느 칸에 들어가는지. 두 도서관 칸은 둘 다 해당하면 두 칸에 모두 보인다.
function refGroups(list = refBooks()) {
  const g = { avail: [], out: [], ill: [], nanet: [], none: [], todo: [], loaned: [] };
  for (const b of list) {
    if (D.loans.some((l) => l.id === b.id && !l.returned && !l.history)) {
      g.loaned.push(b);
      continue;
    }
    const loc = b.loc || [],
      home = loc.filter((l) => l.branch === 0 && refOK(l)).sort((x, y) => priority(x) - priority(y))[0],
      ill = loc.filter((l) => REF_OTHER.includes(l.branch) && refOK(l)),
      nanet = loc.filter((l) => l.branch === 1 && refOK(l));
    if (home) (home.status === 1 ? g.avail : g.out).push(b);
    if (!home && ill.length) g.ill.push(b);
    if (!home && nanet.length) g.nanet.push(b);
    if (!home && !ill.length && !nanet.length) (loc.some((l) => l.stamp) ? g.none : g.todo).push(b);
  }
  const byShelf = (j) => (x, y) => coll.compare(refRoom(x, j), refRoom(y, j)) || compare(place(x, j).code, place(y, j).code) || coll.compare(x.title, y.title);
  g.avail.sort(byShelf(0));
  g.out.sort(byShelf(0));
  g.nanet.sort(byShelf(1));
  for (const k of ["ill", "todo", "loaned"]) g[k].sort((x, y) => coll.compare(x.title, y.title));
  g.none.sort((x, y) => coll.compare(x.title, y.title) || coll.compare(x.author || "", y.author || "") || coll.compare(x.publisher || "", y.publisher || ""));
  return g;
}
const refStamp = (list) =>
  list.flatMap((b) => (b.loc || []).map((l) => l.stamp || "")).sort().pop() || "";
// 시리즈 전체로 넣은 추천(예: Magic Tree House)은 여러 권의 소장을 한 줄로 보여 준다.
// 시리즈를 권별로 나눈 책은 시리즈 이름을 작게 붙인다(제목에 이미 있으면 생략).
const refTitle = (b) =>
    E(b.title) +
    (b.referral?.whole
      ? " <small class=\"muted\">시리즈</small>"
      : b.series && !norm(b.title).includes(norm(b.series).slice(0, 6))
        ? ` <small class="muted">${E(b.series)}</small>`
        : ""),
  refAR = (b) => (b.en && b.ar ? `AR ${b.arEst ? "~" : ""}${b.ar}${b.arMax && b.arMax !== b.ar ? "–" + b.arMax : ""}` : ""),
  refCount = (b, j) => {
    const at = (b.loc || []).filter((l) => l.branch === j && refOK(l));
    if (at.length < 2) return "";
    const ok = at.filter((l) => l.status === 1).length;
    return b.referral?.whole ? `${ok}권 대출 가능 / ${at.length}권 소장` : `복본 ${at.length}권 중 ${ok}권 대출 가능`;
  };
// 시리즈는 권마다 청구기호 끝만 달라서(원서 747-76-1, -2 …) 공통 앞부분을 보여 준다.
function refCode(b, j) {
  const cs = (b.loc || []).filter((l) => l.branch === j && refOK(l) && l.code).map((l) => l.code);
  if (!b.referral?.whole || cs.length < 2) return place(b, j).code || "";
  let p = cs.reduce((a, c) => {
    let i = 0;
    while (i < a.length && a[i] === c[i]) i++;
    return a.slice(0, i);
  });
  // 숫자 중간에서 잘렸으면(747-76 / 747-77 → "747-7") 그 숫자 조각은 버린다.
  if (/\d$/.test(p) && cs.some((c) => /\d/.test(c[p.length] || ""))) p = p.replace(/\d+$/, "");
  p = p.replace(/[-=.\s]+$/, "");
  return p ? p + " …" : place(b, j).code || "";
}
function refRow(b, j, sub) {
  const on = marked.includes(b.id),
    l = { code: refCode(b, j) },
    meta = [j === null ? "" : refTitle(b), [refAR(b), sub, j === null ? "" : refCount(b, j)].filter(Boolean).join(" · ")].filter(Boolean).join("<br>");
  return `<div class="row">${bt(
    "refMark:" + b.id,
    check(on) + `<div class="grow"><b>${j === null ? refTitle(b) : E(l.code || "청구기호 확인")}</b><span class="meta">${meta}</span></div>` + cv(b),
    "shelf " + (on ? "found" : ""),
  )}${FAM.libUrl ? ib("refLib:" + b.id, "Search", "도서관 검색") : ""}${ib("refDrop:" + b.id, "Trash2", "목록에서 빼기")}</div>`;
}
// 도서관 어디에도 없는 책: 제목 / 작가 / 출판사, 그리고 구매(살 책 표시)·보유(집에 있는 책으로)·제거.
function refNoneRow(b) {
  const buy = !!b.referral?.buy,
    who = [b.author, b.publisher].filter(Boolean).map(E).join(" · ") || "작가·출판사 미상";
  return `<div class="row refnone ${buy ? "buy" : ""}">${cv(b)}<div class="grow"><b>${refTitle(b)}</b><span class="meta">${who}${refAR(b) ? " · " + refAR(b) : ""}${buy ? ' · <b class="good">살 책</b>' : ""}</span></div><span class="refacts">${bt("refBuy:" + b.id, IC("ShoppingBag", 15) + (buy ? "구매 취소" : "구매"), "chip" + (buy ? " on" : ""))}${bt("refOwn:" + b.id, IC("House", 15) + "보유", "chip")}${bt("refYes:" + b.id, IC("ExternalLink", 15) + "YES24", "chip")}${bt("refDrop:" + b.id, IC("Trash2", 15) + "제거", "chip")}</span></div>`;
}
// 한글책은 자료실별로 묶어 청구기호순(서가를 걸으며 찾기 좋게), 영어책은 따로 AR 쉬운 순.
function refList(list, j, sub) {
  const ko = list.filter((b) => !b.en),
    en = list.filter((b) => b.en).sort((x, y) => (x.ar ?? 99) - (y.ar ?? 99) || (x.arMax ?? 99) - (y.arMax ?? 99) || coll.compare(x.title, y.title)),
    rooms =
      j === null
        ? grid(ko, (b) => refRow(b, j, sub(b)))
        : grid([...new Set(ko.map((b) => refRoom(b, j)))], (r) => {
            const x = ko.filter((b) => refRoom(b, j) === r);
            return `<div class="room">${IC("MapPin", 17)} ${E(r)} <span class="muted">${x.length}권</span></div>` + grid(x, (b) => refRow(b, j, sub(b)));
          });
  return rooms + (en.length ? `<div class="room">${IC("BookOpen", 17)} 영어책 · AR 쉬운 순 <span class="muted">${en.length}</span></div>` + grid(en, (b) => refRow(b, j, sub(b))) : "");
}
function refPage() {
  const srcs = refSources(),
    src = srcs[refSrc - 1],
    all = refBooks(),
    bySrc = src ? all.filter((b) => (b.referral.sources || []).includes(src)) : all,
    byQ = bySrc.filter((b) => refHit(b, refQ)),
    counts = REF_FIELDS.map((f, i) => (i ? byQ.filter((b) => refFieldOf(b) === f).length : byQ.length)),
    field = REF_FIELDS[refField] && counts[refField] ? refField : 0,
    list = field ? byQ.filter((b) => refFieldOf(b) === REF_FIELDS[field]) : byQ,
    g = refGroups(list),
    st = refStamp(list),
    otherLibs = (b) =>
      (b.loc || [])
        .filter((l) => REF_OTHER.includes(l.branch) && refOK(l))
        .map((l) => branches[l.branch] + " " + statuses[l.status])
        .join(" · "),
    findBox = `<form class="search" id="refFind">${IC("Search")}<input placeholder="제목, 작가, 시리즈" value="${E(refQ)}" enterkeyhint="search"><button type="submit" class="tiny">검색</button>${refQ ? ib("refFindX", "X", "검색 지우기") : ""}</form>`,
    addBtn = refQ && !all.some((b) => norm(b.title) === norm(refQ)) ? bt("refAdd", IC("Plus", 16) + `‘${E(refQ)}’ 추천도서로 추가`, "secondary full refadd") : "",
    block = (title, n, body, note = "") =>
      n ? section(heading(`${title} <small class="meta">${n}권</small>`) + (note ? `<p class="meta">${note}</p>` : "") + body) : "";
  return (
    studyBar("추천도서", bt("go:6", IC("CalendarClock", 15) + "대여·반납", "chip")) +
    `<div class="pad">` +
    (all.length
      ? (srcs.length > 1 ? switcher(["전체 " + all.length, ...srcs.map((s) => `${s} ${all.filter((b) => (b.referral.sources || []).includes(s)).length}`)], refSrc, "refSrc", "tabs stabs reftabs") : "") +
        findBox +
        `<div class="filters reffields">${grid(REF_FIELDS, (f, i) => (i && !counts[i] ? "" : chip("refField:" + i, `${f} ${counts[i]}`, field === i)))}</div>` +
        (refQ || field ? `<p class="meta">${refQ ? `‘${E(refQ)}’ ` : ""}${field ? REF_FIELDS[field] + " " : ""}${list.length}권</p>` : "") +
        (!list.length ? `<p class="muted">찾는 책이 없어요.</p>` : "") +
        addBtn +
        info(
          `도서관에서 빌린 책은 체크하고 <b>빌렸어요</b>를 눌러 대여·반납에 넣어요.${FAM.libUrl ? " 돋보기를 누르면 도서관 검색이 열려요." : " 가족 설정에 도서관 검색 주소를 넣으면 책마다 검색 단추가 생겨요."}` +
            (st ? `<br>마지막 확인: ${E(short(st.slice(0, 10)))} ${E(st.slice(11, 16))}` : ""),
        ) +
        (typeof coverCard === "function" ? coverCard(refNoCover(), "추천도서", ":1") : "") +
        block("지금 빌릴 수 있어요", g.avail.length, refList(g.avail, 0, (b) => (b.referral?.whole ? refRoom(b, 0) : "대출 가능"))) +
        block(
          `${E(libs[0])} · 대출 중`,
          g.out.length,
          refList(g.out, 0, (b) => statuses[place(b, 0).status] + (otherLibs(b) ? ` · 상호대차: ${E(otherLibs(b))}` : "")),
        ) +
        block(E(libs[1]), g.nanet.length, refList(g.nanet, 1, (b) => statuses[place(b, 1).status]), `${E(libs[0])}에 없고 ${E(libs[1])}에 있는 책이에요.`) +
        block(
          "어디에도 없어요",
          g.none.length,
          grid(g.none, refNoneRow),
          `도서관에 없는 책 · 제목 / 작가 / 출판사 순. <b>구매</b>는 살 책 표시, <b>보유</b>는 집에 있는 책으로 옮기기, <b>YES24</b>는 YES24 검색 열기, <b>제거</b>는 추천에서 빼기예요.` +
            (g.none.some((b) => b.referral.buy) ? ` 살 책 ${g.none.filter((b) => b.referral.buy).length}권.` : ""),
        ) +
        block("읽을 책", g.todo.length, refList(g.todo, null, (b) => [b.author, (b.referral.sources || []).join(", ")].filter(Boolean).map(E).join(" · "))) +
        (g.loaned.length
          ? `<details class="space"><summary>빌린 추천도서 ${g.loaned.length}권</summary>${grid(g.loaned, (b) => `<div class="listitem">${cv(b)}<div class="grow"><span class="bookTitle">${E(b.title)}</span><span class="meta">${E(libs[D.loans.find((l) => l.id === b.id && !l.returned && !l.history).branch] || "")} · 대여 중</span></div></div>`)}</details>`
          : "")
      : findBox + addBtn + empty("아직 추천도서가 없어요.<br>위 검색창에 제목을 쓰면 바로 추가할 수 있어요.", "go:25", "독서로 돌아가기")) +
    `</div>`
  );
}
studyPages[26] = refPage;
// 앱에서 직접 추가: 검색창에 쓴 제목으로 작은 창을 띄운다.
const yes24 = (b) => "https://www.yes24.com/Product/Search?domain=ALL&query=" + encodeURIComponent([b.title, b.author].filter(Boolean).join(" "));
function refAddForm() {
  const srcs = refSources().filter((s) => s !== "직접 추가");
  sheet(
    "추천도서 추가",
    inp("raTitle", "제목", refQ) +
      inp("raAuthor", "작가 · 선택") +
      inp("raPub", "출판사 · 선택") +
      inp("raSrc", "어디서 추천받았나요? · 선택", "", "text", `list="raSrcs" placeholder="예: 학교 추천, 친구 엄마"`) +
      `<datalist id="raSrcs">${grid(srcs, (s) => `<option value="${E(s)}">`)}</datalist>` +
      `<p class="meta">추가하면 ‘읽을 책’에 들어가요.</p>` +
      `<div class="actions">${bt("close", "취소", "secondary")}${bt("refAddSave", "추가하기", "primary")}</div>`,
  );
}
function refAddSave() {
  const title = val("raTitle");
  if (!title) return toast("제목을 적어 주세요.");
  const author = val("raAuthor"),
    src = val("raSrc") || "직접 추가",
    same = D.books.find((x) => !x.removed && norm(x.title) === norm(title) && (!author || !x.author || norm(x.author).includes(norm(author).slice(0, 3))));
  if (same?.referral) return toast(`‘${same.title}’은(는) 이미 추천도서에 있어요.`);
  if (same?.own) return toast(`‘${same.title}’은(는) 집에 있는 책이에요.`);
  const b = add({ title, author, publisher: val("raPub"), isbn: "", en: language(title), field: "", series: "", cover: "" });
  b.referral = { sources: [src], date: today(), unknown: true };
  close();
  refQ = "";
  refField = 0;
  commit(`‘${b.title}’을(를) 추천도서에 넣었어요.`, true);
}
// 체크한 책을 대여 기록으로. 두 번째 도서관 칸에서만 고른 책이면 그 도서관을 미리 고른다.
function refBorrow() {
  const ids = marked.slice();
  if (!ids.length) return toast("빌린 책을 체크해 주세요.");
  const g = refGroups(),
    nanetOnly = ids.every((i) => g.nanet.some((b) => b.id === i) && !g.ill.some((b) => b.id === i));
  loanForm(ids, 0);
  const w = $("#which");
  if (w) w.value = String(nanetOnly ? 1 : 0);
}
Object.assign(A, {
  refMark: (id) => {
    toggle(marked, id);
    render(true);
  },
  refSrc: (i) => {
    refSrc = i;
    marked = [];
    render(true);
  },
  refField: (i) => {
    refField = refField === i ? 0 : i;
    render(true);
  },
  refFindX: () => {
    refQ = "";
    render(true);
  },
  refBorrow,
  refLib: (id) => libSearch(book(id)?.title),
  refAdd: refAddForm,
  refAddSave,
  refYes: (id) => {
    const b = book(id);
    if (b) external(yes24(b));
  },
  refBuy: (id) => {
    const b = book(id);
    if (!b?.referral) return;
    b.referral.buy = !b.referral.buy;
    commit(b.referral.buy ? `'${b.title}'을(를) 살 책으로 표시했어요.` : `'${b.title}' 살 책 표시를 지웠어요.`, true);
  },
  // 이미 집에 있는 책: 보유 도서(집에 있는 책 목록)로 옮기고 추천도서에서는 뺀다.
  refOwn: (id) => {
    const b = book(id);
    if (!b?.referral) return;
    b.own = true;
    delete b.referral;
    marked = marked.filter((i) => i !== id);
    commit(`'${b.title}'을(를) 집에 있는 책으로 옮겼어요.`, true);
  },
  // 빌리지 않고 추천도서 목록에서만 뺀다(책 정보·읽은 기록은 그대로, '되돌리기' 가능).
  refDrop: (id) => {
    const b = book(id);
    if (!b?.referral) return;
    delete b.referral;
    marked = marked.filter((i) => i !== id);
    commit(`'${b.title}'을(를) 추천도서에서 뺐어요.`, true);
  },
});
