const hero = () =>
  `<div class="hero">${forestScene(forestTally().trees).replace("<svg ", "<svg width=\"100%\" height=\"100%\" ")}<div class="heroText"><strong>${Number(today().slice(5, 7))}월에 읽은 책</strong><div class="total">${recent().length}<small>권</small></div><div class="count"><i></i><span>한국어 ${recent().filter((r) => !book(r.id).en).length}</span><i></i><span>영어 ${recent().filter((r) => book(r.id).en).length}</span></div></div></div>`;
const homeBlock = (n) =>
  n === 0
    ? section(
        heading("반납 예정", link("go:6", "전체 보기")) +
          loanSeedCard() +
          (active().length
            ? `<div class="dueWrap">${grid(dueGroups(), ([d, l, a]) => bt("go:6", `<b class="${days(d) <= 3 ? "near" : ""}">${dLabel(d)}</b>${libs[l]}<small>${short(d)}</small><em>${a.length}권</em>${IC("ChevronRight", 16)}`, "due"))}</div>`
            : `<p class="muted">반납할 책이 없어요.</p>`),
      )
    : n === 1
      ? section(
          heading(
            bt("moreHome", "맞춤 추천" + IC("ChevronRight", 17)),
            switcher(langs, lang, "hen", "langswitch"),
          ) + rail(recommend()),
        )
      : n === 3
        ? section(
            heading("읽는 중", link("go:5", "책장 보기")) +
              rail(D.books.filter((b) => b.progress === 1)),
          )
        : n === 4
          ? section(
              heading("독서 통계", link("go:7", "기록 보기")) +
                summary(D.reads),
            )
          : section(
              heading("최근 읽은 책", link("go:7", "기록 보기")) +
                rail(orderedReads().map((r) => book(r.id))),
            );
function home() {
  return `<div class="bar"><div class="mark">${logo}책숲</div><div class="row">${bt("go:20", IC("Sprout", 18) + "공부숲", "chip sel")}${bt("alerts", IC("Bell", 22), `iconbtn ${active().some((l) => days(l.due) <= 3) ? "notify" : ""}`, 'aria-label="알림"')}${ib("settings", "Settings2", "설정과 백업")}</div></div>${hero()}${gardenEntry()}${pair ? bt("pairMenu", IC("RefreshCw", 14) + `<span id="homeSync">${E(pairLabel())}</span>`, "tiny sync-info") : ""}<div class="quick">${bt("moreHome", IC("Search") + "도서관 책 찾기", "primary")}${bt("go:4", IC("ScanLine") + "책 등록", "secondary")}</div><div class="ref-shortcut">${bt("referrals", IC("BookHeart", 18) + "추천받은 책 <b>" + D.books.filter((b) => b.referral && !b.removed).length + "</b>" + IC("ChevronRight", 15), "ref-open")}${bt("refNew", IC(native ? "Camera" : "Plus", 17) + "추천받은 책 등록", "ref-add")}</div>${grid(
    D.order.filter((i) => !D.hidden.includes(i)),
    homeBlock,
  )}${bt("layout", IC("Settings2", 17) + "홈 화면 편집", "full edit")}`;
}

const orderedReads = () =>
    D.reads
      .slice()
      .reverse()
      .sort((x, y) => y.date.localeCompare(x.date)),
  recent = (m = today().slice(0, 7)) =>
    orderedReads().filter((r) => r.date && r.date.startsWith(m)),
  summary = (a) =>
    `<p class="meta">서로 다른 책 ${new Set(a.map((r) => r.id)).size}권 · 재독 포함 ${a.length}회</p><div class="count"><i></i>한국어 ${a.filter((r) => !book(r.id).en).length}회<i></i>영어 ${a.filter((r) => book(r.id).en).length}회</div>`,
  progress = (b) =>
    ["읽기 전", "읽는 중", "중단", "완독", "독서 여부 미확인"][
      b.progress ?? (last(b.id) ? 3 : known(b) ? 3 : 0)
    ];
function item(b, p = "") {
  let flag = p === "pick",
    active = (flag ? selected() : marked).includes(b.id);
  // 다 읽은 책은 연하게, 표지에 나무 도장
  const fin = progress(b) === "완독";
  return `<div class="listitem ${fin ? "isdone" : ""}">${p ? bt(p + ":" + b.id, check(active), "checkbtn", `aria-label="${E(b.title)} 선택" aria-pressed="${active}"`) : ""}${bt("detail:" + b.id, (fin ? `<span class="cwrap donebk">${cv(b)}${treeStamp()}</span>` : cv(b)) + `<div class="grow"><span class="bookTitle">${E(b.title)}</span><span class="meta">${flag ? `${statuses[status(b)]} · ${visibleLevel(b)}${b.loc.length ? " · " + E(place(b).room || "") : ""}` : E([b.author, langs[b.en], b.own ? "보유" : "", loan(b.id) ? "대여 중" : ""].filter(Boolean).join(" · "))}</span><span class="code">${flag ? code(b) + (D.loans.some((l) => l.id === b.id) ? " · 이전 대여" : "") + (ft === 1 ? " · " + (last(b.id)?.level === 2 ? "다시 도전" : last(b.id)?.way > 0 ? "혼자 읽기" : "다시 읽기") : "") : progress(b)}</span>${flag && b.referral ? refTag(b) : ""}</div>`, "itemBody")}${flag ? bt("save:" + b.id, IC("Bookmark", 20), "iconbtn " + (b.saved ? "saved" : ""), 'aria-label="찜"') : p === "mark" ? "" : chip("rate:" + b.id, last(b.id) ? "재독" : "완독", true)}</div>`;
}
const listModes = [
  "새 책",
  "재독",
  "찜",
  "보유",
  "상호대차",
  "대출 중",
  "구매 후보",
  "관심 없음",
  "추천받은 책",
];
function candidates() {
  let a =
    !ft && !query
      ? recommend()
      : D.books.filter(
          (b) =>
            !b.removed &&
            b.en === lang &&
            [
              true,
              read(b),
              b.saved,
              b.own && !read(b),
              [5, 6].includes(status(b)),
              status(b) === 2,
              b.buy,
              b.skip,
              b.referral,
            ][ft],
        );
  if (ft === 8)
    a.sort(
      (x, y) => y.referral.date.localeCompare(x.referral.date) || y.id - x.id,
    );
  let q = norm(query);
  return a.filter(
    (b) =>
      (!q ||
        norm(
          [
            b.title,
            b.author,
            b.isbn,
            b.topic,
            b.series,
            b.field,
            b.format,
            ...(ft === 8 ? b.referral.sources : []),
          ].join(" "),
        ).includes(q)) &&
      (!only || status(b) === 1) &&
      (filters.level == null || filters.level === b.level) &&
      (!filters.field || b.field === filters.field) &&
      (!filters.comic || b.format !== "만화") &&
      (!filters.own || !b.own) &&
      (!filters.read || !read(b)) &&
      (!filters.series || norm(b.series).includes(norm(filters.series))) &&
      (!filters.max || (b.pages && Number(b.pages) <= filters.max)),
  );
}
function library() {
  let results = candidates(),
    filterLvl = filters.level ?? -1;
  return (
    bar(
      bt("branches", libs[D.branch] + IC("ChevronDown", 20)),
      ib("go:3", "ListChecks", "선택한 책"),
    ) +
    pad(`<form class="search" id="find">${IC("Search", 19)}<input aria-label="검색" placeholder="제목, ISBN, 관심사로 책 찾기" value="${E(query)}">${query ? ib("clear", "X", "검색 지우기") : ""}<button type="submit" class="tiny">검색</button></form>
${switcher(ft === 8 ? langs.map((l, j) => l + " " + D.books.filter((b) => b.referral && !b.removed && b.en === j).length + "권") : langs, lang, "lang")}
<div class="filters">${chip("list:8", "추천받은 책", ft === 8)}${chip("filters", IC("SlidersHorizontal", 16) + "필터" + (filterLvl >= 0 ? " · " + levels[filterLvl] : "") + (filters.field ? " · " + E(filters.field) : ""), !!Object.keys(filters).length)}${chip("avail", "대출 가능", only)}${grid([2, 1, 3, 4, 5, 6, 7], (i) => chip("list:" + i, listModes[i], ft === i))}</div>
${ft === 8 ? `<div class="ref-bar">${link("moreHome", "맞춤 추천 보기")}${chip("refNew", IC("Plus", 16) + "추천받은 책 등록", true)}</div>` : ""}
<div class="between headnote"><strong>${query ? "검색 결과" : ft ? listModes[ft] : "맞춤 추천"} ${Math.min(limit, results.length)}권</strong>${link("lookup", query ? "도서관 검색" : "소장 조회")}</div>
${query ? `<div class="between">${chip("addquery", "직접 등록")}${chip("clear", IC("RotateCcw", 16) + "검색 초기화")}</div>` : ""}
${grid(results.slice(0, limit), (b) => item(b, "pick")) || (ft === 8 ? empty("조건에 맞는 추천 도서가 없어요.", "refNew", "추천받은 책 등록") : empty("맞는 책이 아직 없어요.", "lookup", "도서관에서 찾기"))}${results.length > limit ? primary("more", "10권 더 보기") : ""}
${row("suggest", "다른 책 추천받기", "이 책들 외에 새로운 후보를 찾아요", "Sparkles")}${row("clear", "검색·필터 초기화", "", "RotateCcw")}`)
  );
}
const coll = new Intl.Collator("ko", { numeric: true, sensitivity: "base" });
function compare(a, b) {
  if (!a || !b) return (a ? 0 : 1) - (b ? 0 : 1);
  let x = a.match(/\d+(?:\.\d+)?/),
    y = b.match(/\d+(?:\.\d+)?/);
  return (
    (x && y ? Number(x[0]) - Number(y[0]) : 0) ||
    coll.compare(a.slice(x?.index || 0), b.slice(y?.index || 0)) ||
    coll.compare(a, b)
  );
}
function visit() {
  let d = selected()
      .map(book)
      .filter((b) => !special(b))
      .sort(
        (x, y) =>
          coll.compare(room(x), room(y)) ||
          compare(place(x).code, place(y).code),
      ),
    k = d.filter((b) => found().includes(b.id)).length;
  return (
    bar("서가에서 찾기", ib("go:1", "Plus", "책 더 고르기"), "go:1") +
    pad(`<div class="summary"><div class="between"><strong>${libs[D.branch]}</strong><span class="tint">${k} / ${d.length}권 찾음</span></div><div class="progress"><div style="width:${d.length ? (100 * k) / d.length : 0}%"></div></div></div>
<div class="between"><span class="row muted">${IC("ArrowDownUp", 15)} 청구기호순</span>${bt("hidefound", check(manual) + "찾은 책 숨기기", "tiny row")}</div>
${found().length ? chip("clearFound", "찾은 책 목록에서 빼기") : ""}${!selected().length ? empty("찾을 책을 먼저 골라 주세요.") : link("refresh", "선택한 책 소장 조회")}
${grid([...new Set(d.map(room))], (r) => {
  let x = d.filter(
    (b) => room(b) === r && (!manual || !found().includes(b.id)),
  );
  return !x.length
    ? ""
    : `<div class="room">${IC("MapPin", 17)} ${E(r)} <span class="muted">${x.length}권</span></div>` +
        grid(
          x,
          (b) =>
            `<div class="row">${bt("found:" + b.id, check(found().includes(b.id)) + `<div class="grow"><b>${code(b)}</b><span class="meta">${E(b.title)}<br>${E(place(b).stamp || "조회 전")}</span></div>` + cv(b), "shelf " + (found().includes(b.id) ? "found" : ""))}${ib("detail:" + b.id, "Ellipsis", "상세 및 청구기호")}</div>`,
        );
})}
${selected().map(book).some(special) ? heading("상호대차 · 별도 확인") + grid(selected().map(book).filter(special), (b) => item(b, "pick")) : ""}`)
  );
}
function shelfPage() {
  let arr = D.books
    .filter(
      (b) =>
        !b.removed &&
        norm(b.title + b.author + (b.isbn || "")).includes(norm(searchShelf)) &&
        [
          b.registered ||
            b.saved ||
            b.own ||
            last(b.id) ||
            D.loans.some((l) => l.id === b.id),
          b.own,
          loan(b.id),
          b.saved,
          b.progress === 1,
          (read(b) && b.registered) || last(b.id),
          b.registered && !read(b),
          b.progress === 4,
          b.buy,
        ][shelf],
    )
    .reverse();
  return (
    bar("내 책장", ib("go:4", "Plus", "책 등록")) +
    pad(
      `<form class="search" id="sfind">${IC("Search")}<input placeholder="제목, 저자, ISBN" value="${E(searchShelf)}"><button type="submit" class="tiny">검색</button>${ib("sreset", "X", "지우기")}</form><div class="filters">${grid(["전체", "보유", "대여", "찜", "읽는 중", "완독", "미완독", "미확인", "구매"], (t, i) => chip("shelf:" + i, t, shelf === i))}</div>${heading(arr.length + "권", link("batch", "여러 권 완독"))}${grid(arr, (b) => item(b, "select")) || empty("책을 한 권 등록해 볼까요?", "go:4", "책 등록")}`,
    )
  );
}
function lending() {
  return (
    bar("대여·반납", ib("alerts", "Bell", "반납 알림")) +
    pad(
      loanSeedCard() +
      switcher(["대여 중", "지난 대여"], tabLoan, "loanTab") +
        (tabLoan
          ? grid(
              D.loans
                .slice()
                .reverse()
                .filter((l) => l.returned || l.history),
              (l) =>
                row(
                  "detail:" + l.id,
                  E(book(l.id).title),
                  `${libs[l.branch]} · ${E(l.start || "미상")} ~ ${E(l.returned || "미상")}`,
                ),
            ) || empty("지난 대여 기록이 없어요.")
          : active().length
            ? link("all", "전체 선택·해제") +
              grid(
                dueGroups(),
                ([d, l, ls], idx) =>
                  `<div class="between space"><div><h3>${libs[l]} · ${ls.length}권</h3><span class="meta">${d} 반납 예정 · ${dLabel(d)}</span></div>${chip("group:" + idx, "묶음 선택")}</div>` +
                  // 묶음 안에서는 아직 안 읽은 책이 위, 완독한 책이 아래(같은 상태끼리는 원래 순서).
                  grid(
                    ls.slice().sort((a, b) => (progress(book(a.id)) === "완독") - (progress(book(b.id)) === "완독")),
                    (r) => item(book(r.id), "mark"),
                  ),
              )
            : empty("반납할 책이 없어요.")),
    )
  );
}
function journal() {
  let data = month ? recent(month) : orderedReads(),
    m = month.length === 7 ? month : today().slice(0, 7),
    months = Array.from({ length: 6 }, (_, i) =>
      iso(new Date(+m.slice(0, 4), +m.slice(5) + i - 6, 1)).slice(0, 7),
    );
  return (
    bar("독서 기록", ib("settings", "Settings2", "설정")) +
    pad(
      `<div class="summary"><div class="between"><h3>${month || "전체 기록"}</h3>${IC("Sprout", 26)}</div>${summary(data)}<div class="graph">${grid(
        months,
        (x) => {
          let a = recent(x),
            n = a.length;
          return `<div>${n}<div class="col" style="height:${Math.min(n * 4, 78)}px"><i style="height:${n ? (100 * a.filter((r) => book(r.id).en).length) / n : 0}%"></i></div>${+x.slice(5)}월</div>`;
        },
      )}</div></div>` +
        inp("month", "조회 월", m, "month") +
        `<div class="filters">${chip("byMonth", "월별")}${chip("byYear", "연간")}${chip("byAll", "전체 · 날짜 미상 포함")}</div>` +
        stats(data) +
        heading("완독 기록", link("go:5", "책장 보기")) +
        grid(data, (r) =>
          row(
            "editRead:" + D.reads.indexOf(r),
            E(book(r.id).title),
            E(
              [
                r.date || "날짜 미상",
                r.stars ? "★ " + r.stars : "",
                ["쉬움", "적당함", "어려움"][r.level],
                ways[r.way],
                r.memo,
              ]
                .filter(Boolean)
                .join(" · "),
            ),
            "NotebookPen",
          ),
        ),
    )
  );
}
function register() {
  return (
    bar("책 등록", "", "go:0") +
    pad(
      `<div class="summary scan">${IC("ScanBarcode", 54)}<h3>${native ? "사진에서 책을 등록해요" : "책을 한 번에 등록해요"}</h3><span class="muted">${native ? "표지, 바코드, 제목 목록, 영수증을 찍어 보세요." : "사진에서 표지를 선택하거나 제목을 입력하세요."}</span>${primary(native ? "scan" : "text", IC(native ? "Camera" : "FileText") + (native ? "사진 찍기" : "텍스트로 등록"))}</div>` +
        row(
          "refNew",
          "추천받은 책 등록",
          native
            ? "표지 사진 · 추천 목록 캡처 · 텍스트"
            : "추천 도서 목록 붙여넣기",
          "BookHeart",
        ) +
        (!native
          ? row(
              "desktopPhoto",
              "사진에서 표지 선택",
              "한 권 또는 여러 권씩 선택",
              "ScanLine",
            )
          : "") +
        heading("다른 방법으로 등록") +
        (native
          ? row(
              "receipt",
              "사진첩에서 선택",
              "책 표지, 대출 내역 캡처, 영수증",
              "ScanText",
            ) + row("text", "텍스트로 등록", "여러 줄 붙여넣기", "FileText")
          : "") +
        row("manual", "직접 등록", "제목, 언어, 분야 입력", "SquarePen") +
        row(
          "import",
          "대출 이력 가져오기",
          "엑셀 · 텍스트 · 백업 파일",
          "History",
        ) +
        row("moreHome", "제목으로 검색", "도서관에서 책 찾기", "Search"),
    )
  );
}
function render(keep = false) {
  if (typeof applyKidColors === "function") applyKidColors();
  let pos = keep ? $(".main")?.scrollTop || 0 : 0;
  let action =
    page === 1
      ? foot(
          `선택한 책 찾기 ${pills(selected().length)}`,
          "go:3",
          selected().length,
        )
      : page === 3
        ? foot(
            "찾은 책 대출 기록 " +
              pills(found().filter((i) => !special(book(i))).length),
            "borrow",
            found().length,
            "end",
          )
        : page === 6 && marked.length
          ? `<div class="foot row">${chip("renew", "연장")}${bt("return", "반납 " + marked.length + "권", "primary grow")}</div>`
          : page === 5 && marked.length
            ? foot("선택한 책 완독 " + pills(marked.length), "batch")
            : page === 25
              ? foot(IC("BookHeart", 20) + "읽은 책 기록하기", "readNew", 1, "readfoot")
              : page === 26 && marked.length
                ? foot("체크한 책 빌렸어요 " + pills(marked.length), "refBorrow")
                : "";
  root.innerHTML =
    `<main class="main">${{ 0: home, 1: library, 3: visit, 4: register, 5: shelfPage, 6: lending, 7: journal, ...studyPages }[page]()}</main>` +
    action +
    (page === 3 ? "" : navigation());
  $(".main").scrollTop = pos;
  document
    .querySelectorAll("#pages button")
    .forEach((b) => b.classList.toggle("active", b.dataset.a === "go:" + page));
  native?.wake(page === 3);
}
function go(n) {
  manual = false;
  marked = [];
  if (n === 20) todayShown = ""; // '오늘' 탭을 누르면 오늘로
  page = n;
  render();
}
window.backApp = () => {
  if ($(".layer")) close();
  else if (webMode && page !== 30) go(page === 6 || page === 26 ? 25 : page === firstTab() ? 30 : firstTab());
  else if (!webMode && page !== 20) go(page === 3 ? 1 : page === 0 || page > 20 ? 20 : 0);
  else return false;
  return true;
};

function stats(a) {
  if (!a.length) return info("이 기간에 기록한 완독이 없어요.");
  let counts = (values) =>
    Object.entries(
      values.filter(Boolean).reduce((o, x) => {
        o[x] = (o[x] || 0) + 1;
        return o;
      }, Object.create(null)),
    ).sort((x, y) => y[1] - x[1]);
  let en = a.filter((r) => book(r.id).en),
    mode = en.filter((r) => r.way >= 0),
    difficulty = en.filter((r) => r.level >= 0);
  return `<details class="space"><summary>분야별 독서와 영어 읽기 변화</summary>${grid(
    langs,
    (lang, j) => {
      let books = a.map((r) => book(r.id)).filter((b) => b.en === j);
      if (!books.length) return "";
      return (
        heading(lang + " · " + books.length + "회") +
        grid(
          counts(books.map((b) => b.field || "기타")),
          ([field, n]) =>
            `<div class="between">${E(field)}<span>${n}회</span></div><div class="progress"><div style="width:${(n * 100) / books.length}%"></div></div>`,
        ) +
        grid(
          counts([...new Set(books)].map((b) => b.series)),
          ([s, n]) => `<p class="meta">${E(s)} · ${n}권</p>`,
        )
      );
    },
  )}${
    en.length
      ? info(
          `혼자 읽은 비율 ${mode.length ? Math.round((100 * mode.filter((r) => !r.way).length) / mode.length) + "% (" + mode.length + "회 기준)" : "평가 전"}<br>최근 영어책 난이도 · ${
            difficulty
              .slice(0, 5)
              .reverse()
              .map((r) => ["쉬움", "적당함", "어려움"][r.level])
              .join(" → ") || "평가 전"
          }`,
        )
      : ""
  }</details>`;
}
