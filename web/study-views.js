// 공부숲 화면: 오늘, 공부, 기록(책탑)
let sTab = 2,
  towerYear = Number(today().slice(0, 4)),
  towerKind = 0,
  // 책탑 보기: towerMonth 0 = 연간, 1~12 = 그 달. towerView 0 = 책탑, 1 = 책장.
  towerMonth = 0,
  towerMonthLast = 0,
  towerView = 0;
const studyNav = () => {
  const items = !webMode
      ? [["Sun", "오늘", 20], ["BookOpen", "공부", 21], ["CalendarClock", "계획표", 22], ["CalendarDays", "달력", 23], ["Layers", "기록", 24], ["Trees", "책숲", 0]]
      : isKid()
        ? [["Sun", "오늘", 20], ["BookHeart", "독서", 25], ["CalendarClock", "계획표", 22], ["CalendarDays", "달력", 23], ["Layers", "기록", 24]]
        : [["Sun", "오늘", 20], ["BookOpen", "공부", 21], ["BookHeart", "독서", 25], ["CalendarClock", "계획표", 22], ["CalendarDays", "달력", 23], ["Layers", "기록", 24]],
    on = webMode && page < 20 ? 25 : page;
  return `<nav class="nav ${items.length > 5 ? "six" : items.length > 3 ? "five" : "three"}">${grid(items, ([ic, t, n]) => bt("go:" + n, IC(ic, 22) + t, n === on ? "on" : ""))}</nav>`;
};
const subjDot = (s) =>
    `<i class="sdot" style="background:${SUBJ_COLOR[s] || "#888"}"></i>`,
  bar2 = (pct) =>
    `<div class="progress sbar"><div style="width:${pct || 0}%"></div></div>`,
  studyBar = (t, right = "") =>
    `<div class="bar"><div class="mark">${typeof famBack === "function" ? famBack() : logo}${t}</div><div class="row">${right}</div></div>`;
function sCover(b, cls = "") {
  if (b.cover)
    return `<img class="cover ${cls}" alt="${E(b.title)} 표지" src="${E(b.cover)}" loading="lazy" referrerpolicy="no-referrer">`;
  return `<span class="cover scover ${cls}" style="--c:${SUBJ_COLOR[b.subject] || "#777"}"><b>${E(b.subject)}</b><small>${E(b.title)}</small></span>`;
}
// 부록·학습 자료 링크 단추: 새 창으로 연다(아이도 번호 없이 연다).
function linkButtons(b) {
  const ls = bookLinks(b);
  return ls.length
    ? `<div class="lklist">${grid(ls, (l) => `<a class="lkbtn" href="${E(linkHref(l.url))}" target="_blank" rel="noopener noreferrer">${IC("Paperclip", 16)}<span>${E(linkName(l))}</span>${IC("ExternalLink", 14)}</a>`)}</div>`
    : "";
}
const loggedToday = (b, d = today()) => S().logs.some((l) => l.book === b.id && l.date === d);
function bookCard(b, d = today()) {
  const p = progressOf(b),
    t = minutesOn(d, "b" + b.id);
  return bt(
    "rec:" + b.id,
    `<span class="cwrap">${sCover(b)}${loggedToday(b, d) ? `<em class="okmark">${IC("Check", 15)}</em>` : ""}</span><strong>${E(b.title)}</strong>${p.pct == null ? "" : bar2(p.pct)}<small>${p.pct == null ? "" : p.pct + "% · "}${E(p.label)}${t ? " · " + dur(t) : ""}</small>`,
    "bcard",
  );
}
function runBanner() {
  const r = S().run;
  if (!r) return "";
  return `<div class="runbar" style="--c:${SUBJ_COLOR[keySubject(r.key)] || "#555"}">${IC("Timer", 20)}<div class="grow"><b>${E(keyName(r.key))}</b><small>${hm(clockOf(r.at)[1])}부터 공부 중</small></div><span class="runClock" data-since="${r.at}">${Math.floor((Date.now() - r.at) / 60000)}:${String(Math.floor((Date.now() - r.at) / 1000) % 60).padStart(2, "0")}</span>${bt("tstop", IC("Square", 16) + "멈춤", "chip sel")}</div>`;
}
function statusCard(d) {
  const st = dayStatus(d),
    p = inPeriod(d),
    nth = p ? days(d) - days(p.start) + 1 : 0,
    left = p ? days(p.end) - days(d) : 0;
  const parts = st
    ? `<div class="parts">${grid(
        st.parts,
        ([s, a, n]) =>
          `<span class="${a >= n ? "full" : ""}">${subjDot(s)}${s} ${a}/${n}</span>`,
      )}</div>`
    : "";
  const dw = d === today() ? "오늘" : "이날";
  const head = st
    ? st.ok
      ? st.parent
        ? `${dw}은 부모님이 완료로 정했어요`
        : `${dw} 할당량을 다 했어요!`
      : `${dw} 할당량 ${st.parts.reduce((n, x) => n + x[1], 0)}/${st.parts.reduce((n, x) => n + x[2], 0)}`
    : d === today() ? "오늘 공부한 것을 기록해요" : "이날 한 공부";
  return `<section class="scard forestcard ${st?.ok ? "green" : ""}">${forestHead(p ? `${E(p.name)} ${nth}일째 · ${left}일 남음` : "", head)}${st?.parent ? `<p class="meta">${E(st.parent)}</p>` : ""}${parts}${summaryHtml(d)}<p class="meta">${d === today() ? "오늘" : "이날"} 공부 시간 ${dur(minutesOn(d))}</p></section>`;
}
function summaryHtml(d) {
  const dw = d === today() ? "오늘" : "이날";
  const rows = daySummary(d);
  return rows.length
    ? `<div class="daysum"><p class="field">${dw} 한 공부</p>${grid(rows, ([s, items]) => `<div class="sumrow">${subjDot(s)}<b>${s}</b><span>${E(items.join(", "))}</span></div>`)}</div>`
    : "";
}
function nowCard() {
  const [n, x] = nowNext();
  if (!n && !x) return "";
  const one = (b, lab) =>
    b
      ? `<div><small>${lab}</small><b>${E(b.title)}</b><span>${b.start}–${b.end}</span></div>`
      : "";
  return `<div class="nownext">${one(n, "지금")}${one(x, "다음")}${bt("go:22", IC("ChevronRight", 18), "iconbtn", 'aria-label="계획표 보기"')}</div>`;
}
function subjectsShown() {
  const q = quotaFor(today()).map(([s]) => s);
  return [
    ...q,
    ...SUBJ.filter((s) => !q.includes(s) && studying(s).length),
  ];
}
function actChips() {
  return `<div class="acts">${grid(S().acts, (a) => {
    const k = "a" + a.id,
      on = S().run?.key === k,
      t = minutesOn(today(), k);
    return `<div class="act ${on ? "on" : ""}">${bt("tm:-" + a.id, IC(on ? "Square" : "Play", 15) + `<b>${E(a.name)}</b>`, "grow")}${t ? bt("segs:-" + a.id, dur(t), "tiny") : ""}</div>`;
  })}${bt("actNew", IC("Plus", 16) + "칸 추가", "act add")}</div>`;
}
function todoList(d) {
  const list = S().todos.filter((t) => t.date === d);
  return `${grid(list, (t) => `<div class="todo ${t.done ? "done" : ""}">${bt("todoTog:" + t.id, check(t.done), "checkbtn", `aria-label="${E(t.text)} 완료"`)}<span class="grow">${E(t.text)}</span>${ib("todoDel:" + t.id, "X", "지우기")}</div>`)}<form class="todoAdd" id="todoForm" data-date="${d}"><input id="todoText" placeholder="할 일 추가 (예: 줄넘기 100번)" autocomplete="off">${bt("todoAdd", IC("Plus", 18), "iconbtn", 'aria-label="추가"')}</form>`;
}
// 오늘 화면의 날짜: 비어 있으면 오늘. ‹ › 와 날짜 고르기로 지난 날을 본다(미래는 안 감).
let todayShown = "";
const viewDay = () => (todayShown && todayShown < today() ? todayShown : today());
function dayNav(d) {
  const now = d === today();
  return `<div class="daynav">${ib("dayShift:-1", "ChevronLeft", "전날")}<label class="daypick"><b>${dateLabel(d)}</b>${now ? `<span class="tag">오늘</span>` : ""}${IC("CalendarDays", 17)}<input id="dayPick" type="date" value="${d}" max="${today()}" aria-label="날짜 고르기"></label>${now ? `<span class="iconbtn ghost"></span>` : ib("dayShift:1", "ChevronRight", "다음 날")}</div>${now ? "" : `<div class="pastbar">${IC("History", 16)}<span class="grow">지난 날을 보고 있어요. 여기서 기록하면 이 날짜로 들어가요.</span>${bt("dayToday", "오늘로", "chip sel")}</div>`}`;
}
function todayPage() {
  const d = viewDay(),
    now = d === today();
  return (
    studyBar(
      "",
      modeButtons(),
    ) +
    dayNav(d) +
    statusCard(d) +
    (now ? runBanner() + nowCard() : "") +
    (typeof habitCard === "function" ? habitCard(d) : "") +
    // 공부 중인 책이 하나도 없으면(어린아이) 과목 칸을 접는다.
    grid(studying().length ? subjectsShown().filter((s) => !webMode || s !== "독서") : [], (s) => {
      const st = dayStatus(d, [s]),
        books = studying(s);
      return section(
        heading(
          `<span class="row">${subjDot(s)}${s}</span>`,
          st?.parts.length
            ? `<span class="tag ${st.ok ? "" : "apricot"}">${st.parts[0][1]}/${st.parts[0][2]}</span>`
            : "",
        ) +
          (s === "영어" ? enRoundLine(d) : "") +
          (books.length
            ? `<div class="rail brail">${grid(books, (b) => bookCard(b, d))}</div>`
            : `<p class="muted">공부 중인 책이 없어요. ${bt("bookNew:" + SUBJ.indexOf(s), "책 추가", "tiny tint")}</p>`),
      );
    }) +
    (webMode ? todayReading(d) : "") +
    (now ? section(heading("자유 활동", `<small class="meta">눌러서 시간 재기</small>`) + actChips()) : "") +
    section(heading(now ? "오늘 할 일" : "이날 할 일") + todoList(d)) +
    (isKid() ? "" : section(
      `<div class="actions">${bt("parentDone", IC("CheckCheck", 18) + (S().parent[d] ? "부모 완료 취소" : "부모 완료 처리"), "soft")}${bt("go:21", IC("Plus", 18) + "책 추가·관리", "soft")}</div>`,
    ))
  );
}
// 영어 칸: 영어책 5권마다 1회. 다음 1회까지 몇 권 남았는지 점으로 보여 준다.
function enRoundLine(d) {
  const n = enReadsOn(d),
    r = Math.floor(n / EN_PER_ROUND),
    left = n % EN_PER_ROUND;
  return `<p class="meta enround">${IC("BookOpen", 15)}<span class="grow">영어책 ${EN_PER_ROUND}권 읽으면 1회${r ? ` · 오늘 ${n}권 → <b>${r}회</b>` : ""}</span><span class="endots" aria-label="다음 1회까지 ${EN_PER_ROUND - left}권">${grid([...Array(EN_PER_ROUND)], (_, i) => `<i class="${i < left ? "on" : ""}"></i>`)}</span></p>`;
}
function studyPage() {
  const s = SUBJ[sTab],
    list = studying(s),
    done = finished().filter((b) => b.subject === s),
    // 독서 칸: 독서 탭에서 기록한 오늘 읽은 책을 맨 위에 보여 준다.
    reads = s === "독서" ? readsOf(today()) : null;
  return (
    studyBar("공부", bt("bookNew:" + sTab, IC("Plus", 17) + "책 추가", "chip sel")) +
    `<div class="pad">${typeof habitManage === "function" ? habitManage() : ""}<div class="tabs stabs">${grid(SUBJ, (x, i) => bt("sTab:" + i, x, i === sTab ? "chosen" : ""))}</div>` +
    (reads
      ? section(
          heading(`오늘 읽은 책 ${reads.length}권`, bt("readNew", IC("Plus", 15) + "읽은 책", "tiny tint")) +
            (reads.length ? grid(reads, readItem) : `<p class="muted">오늘 읽은 책이 아직 없어요. '읽은 책'을 눌러 기록해요.</p>`),
        )
      : "") +
    (list.length
      ? grid(list, (b) => {
          const p = progressOf(b),
            t = minutesOn(today(), "b" + b.id);
          return `<div class="listitem">${bt("rec:" + b.id, sCover(b) + `<div class="grow"><span class="bookTitle">${E(b.title)}</span><span class="meta">${UNITS[UNIT_KEY.indexOf(b.unit)]}${b.daily ? " · 하루 " + b.daily + ["쪽", "일차", "점"][UNIT_KEY.indexOf(b.unit)] : ""}${t ? " · 오늘 " + dur(t) : ""}${bookLinks(b).length ? " · 부록 " + bookLinks(b).length : ""}</span>${p.pct == null ? "" : bar2(p.pct)}<span class="code">${p.pct == null ? "" : p.pct + "% · "}${E(p.label)}</span></div>`, "itemBody")}${list.length > 1 ? `<span class="order">${ib("bkUp:" + b.id, "ArrowUp", "위로")}${ib("bkDown:" + b.id, "ArrowDown", "아래로")}</span>` : ""}${ib("bookEdit:" + b.id, "Pencil", "책 정보 수정")}</div>`;
        })
      : reads
        ? ""
        : empty(`${s} 과목에서 공부 중인 책이 없어요.`, "bookNew:" + sTab, "책 추가")) +
    (done.length
      ? `<details class="space"><summary>다 한 책 ${done.length}권</summary>${grid(done, (b) => `<div class="listitem isdone"><span class="cwrap donebk">${sCover(b)}${treeStamp()}</span><div class="grow"><span class="bookTitle">${E(b.title)}</span><span class="meta">${b.doneYear || ""}년 ${b.doneMonth ? b.doneMonth + "월" : "· 달 미상"}</span></div>${ib("bookEdit:" + b.id, "Pencil", "수정")}</div>`)}</details>`
      : "") +
    `</div>`
  );
}
// 읽은 책 영역: 책 정보의 '분야'(문학·인문·사회·과학·수학·역사·예술·체육·기타)를 7개로 묶어 보여 준다.
const AREAS = [
    ["문학", "#d9774a", ["문학"]],
    ["역사", "#9a6a42", ["역사"]],
    ["과학·자연", "#3f8f5a", ["과학", "수학"]],
    ["사회·경제", "#3f78b5", ["사회"]],
    ["예술·운동", "#c9577f", ["예술", "체육"]],
    ["인문·생각", "#8a6bb8", ["인문"]],
    ["기타", "#a9a797", ["기타"]],
  ],
  areaOf = (b) => {
    const i = AREAS.findIndex(([, , f]) => f.includes(b?.field));
    return i < 0 ? 6 : i;
  },
  areaDot = (i) => `<i class="adot" style="background:${AREAS[i][1]}"></i>`,
  // 영어책은 영역 색 위에 흰 줄무늬
  areaPaint = (i, en) => (en ? `repeating-linear-gradient(135deg,${AREAS[i][1]} 0 5px,#ffffffa6 5px 7px)` : AREAS[i][1]);
// 새로 붙여넣은 책의 분야를 제목으로 짐작한다(모르면 기타, 부모가 기록 탭에서 고친다).
function guessField(t = "") {
  const rules = [
    ["역사", /역사|한국사|세계사|박물관|유적|궁$|궁 |왕릉|왕조|위인|문화유산|삼국유사|선사/],
    ["과학", /과학|원소|주기율|우주|행성|공룡|동물|곤충|식물|생물|화산|지진|지구|바다|환경|기후|날씨|실험|인체|몸/],
    ["수학", /수학|도형|분수|곱셈|나눗셈|연산/],
    ["사회", /경제|돈|금융|사회|지도|나라|세계 여행|직업|법|뉴스/],
    ["인문", /철학|인문|생각|마음|감정|맞춤법|속담|어휘|글쓰기|말하기|논어|고전 읽기/],
    ["예술", /미술|음악|그림 그리기|노래|춤|만들기/],
    ["체육", /농구|축구|야구|수영|운동|스포츠|태권도/],
  ];
  return (rules.find(([, re]) => re.test(t)) || ["기타"])[0];
}
// 책탑: 한 해를 달별로 나눠 다 한 책을 과목 색 책등으로 쌓는다.
function towerItems() {
  if (towerKind === 0)
    return finished()
      .filter((b) => b.doneYear === towerYear)
      .map((b) => ({
        m: b.doneMonth || 0,
        title: b.title,
        subject: b.subject,
        id: b.id,
      }));
  return D.reads
    .filter((r) => r.date && Number(r.date.slice(0, 4)) === towerYear)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .map((r) => ({
      m: Number(r.date.slice(5, 7)),
      d: r.date,
      id: r.id,
      title: book(r.id)?.title || "",
      subject: "독서",
      en: book(r.id)?.en,
      area: areaOf(book(r.id)),
    }));
}
// 고를 수 있는 해: 기록이 있는 해와 올해
function towerYears() {
  const ys = new Set([Number(today().slice(0, 4)), towerYear]);
  for (const b of finished()) if (b.doneYear) ys.add(Number(b.doneYear));
  for (const r of D.reads || []) if (r.date) ys.add(Number(r.date.slice(0, 4)));
  return [...ys].filter((y) => y > 1990 && y < 2200).sort((a, b) => b - a);
}
function towerHead() {
  const opt = (v, t, on) => `<option value="${v}" ${on ? "selected" : ""}>${t}</option>`;
  return (
    `<div class="towerhead">${ib("tyear:-1", "ChevronLeft", towerMonth ? "이전 달" : "이전 해")}<div class="tsel">` +
    `<select id="towerYearSel" aria-label="연도 고르기">${grid(towerYears(), (y) => opt(y, y + "년", y === towerYear))}</select>` +
    (towerMonth ? `<select id="towerMonthSel" aria-label="월 고르기">${grid([...Array(12)], (_, i) => opt(i + 1, i + 1 + "월", i + 1 === towerMonth))}</select>` : "") +
    `<b>${towerView ? "책장" : "책탑"}</b></div>${ib("tyear:1", "ChevronRight", towerMonth ? "다음 달" : "다음 해")}</div>` +
    `<div class="tmodes">${switcher(["연간", "월별"], towerMonth ? 1 : 0, "tper", "langswitch tmini")}${switcher([IC("ChartNoAxesColumn", 15) + "책탑", IC("LibraryBig", 15) + "책장"], towerView, "tview", "langswitch tmini")}</div>`
  );
}
const spineColor = (x) => (towerKind ? areaPaint(x.area, x.en) : SUBJ_COLOR[x.subject] || "#999");
// 책등: 영어책은 위쪽에 흰 띠 두 줄(제목 글씨가 잘 보이게 줄무늬 대신)
const spinePaint = (x, flat) => {
  const c = towerKind ? AREAS[x.area][1] : SUBJ_COLOR[x.subject] || "#999",
    band = (y) => `linear-gradient(#ffffffc0,#ffffffc0) ${flat ? `${y}px 0/3px 100%` : `0 ${y}px/100% 3px`} no-repeat`;
  return x.en ? `${band(7)},${band(13)},${c}` : c;
};
// 책장: 문제집은 과목별, 읽은 책은 영역별 칸. 칸 안에서 달 순서로 책등을 나란히 꽂는다.
function shelfView(list) {
  const groups = towerKind
    ? AREAS.map((a, i) => [areaDot(i) + a[0], list.filter((x) => x.area === i)])
    : SUBJ.map((s) => [subjDot(s) + s, list.filter((x) => x.subject === s)]);
  const shown = groups.filter(([, a]) => a.length);
  if (!shown.length) return `<p class="muted center tempty">${towerMonth ? "이 달에" : "이 해에"} 꽂힌 책이 아직 없어요.</p>`;
  const spine = (x) => {
    const t = x.title || "제목 없음",
      h = 84 + ((t.length * 7 + x.id * 3) % 34),
      w = 21 + ((t.length + x.id) % 4) * 3,
      body = `<i style="background:${spinePaint(x)};height:${h}px;width:${w}px"><span>${E(t)}</span></i>`;
    return towerKind && !isKid() && book(x.id)
      ? bt("area:" + x.id, body, "sp", `title="${E(t)}" aria-label="${E(t)} 영역 바꾸기"`)
      : bt("tcol:" + x.m, body, "sp", `title="${E(t)}" aria-label="${E(t)}"`);
  };
  return `<div class="bkshelves">${grid(shown, ([name, arr]) => {
    const months = [...new Set(arr.map((x) => x.m))].sort((a, b) => (a || 13) - (b || 13));
    return `<div class="bkshelf"><p class="bkname">${name} <small class="meta">${arr.length}권</small></p><div class="bkrow">${grid(months, (m) => (towerMonth ? "" : `<span class="bookend">${m ? m + "월" : "미상"}</span>`) + grid(arr.filter((x) => x.m === m), spine))}</div></div>`;
  })}</div>`;
}
// 한 달 책탑: 그 달 책을 아래에서부터 차곡차곡 쌓고 책등에 제목을 쓴다.
function monthStack(list) {
  if (!list.length) return `<p class="muted center tempty">이 달에는 아직 쌓인 책이 없어요.</p>`;
  return `<div class="mstack">${grid(list, (x, i) => bt("tcol:" + x.m, `<span>${E(x.title || "제목 없음")}</span>`, "mbk" + (x.en ? " en" : ""), `style="background:${spinePaint(x, 1)};width:${64 + ((x.title.length * 7 + i * 13) % 30)}%"`))}</div>`;
}
function yearTower(items) {
  const cols = [...Array(12)].map((_, i) => i + 1).concat(items.some((x) => !x.m) ? [0] : []),
    max = Math.max(4, ...cols.map((m) => items.filter((x) => x.m === m).length));
  return `<div class="tower" style="--rows:${max}">${grid(cols, (m) => {
    const list = items.filter((x) => x.m === m);
    return bt(
      "tcol:" + m,
      `<b>${list.length || ""}</b><span class="stack2">${grid(
        list,
        (x, i) => `<i style="background:${spineColor(x)};width:${72 + ((x.title.length * 7 + i * 13) % 26)}%"></i>`,
      )}</span><small>${m ? m + "월" : "미상"}</small>`,
      "tcol",
      `aria-label="${m ? m + "월" : "달 미상"} ${list.length}권"`,
    );
  })}</div>`;
}
function recordPage() {
  const all = towerItems(),
    items = towerMonth ? all.filter((x) => x.m === towerMonth) : all,
    when = towerYear + "년" + (towerMonth ? " " + towerMonth + "월" : ""),
    bySubj = SUBJ.map((s) => [s, items.filter((x) => x.subject === s).length]).filter(([, n]) => n),
    ym = towerMonth ? `${towerYear}-${String(towerMonth).padStart(2, "0")}` : today().slice(0, 7);
  return (
    studyBar("기록", ib("sSettings", "Settings2", "설정")) +
    `<div class="pad">` +
    switcher(["다 한 문제집", "읽은 책"], towerKind, "tkind", "langswitch tk") +
    towerHead() +
    (towerView ? shelfView(items) : towerMonth ? monthStack(items) : yearTower(items)) +
    (towerKind
      ? `<p class="meta center arealegend">${when} ${items.length}권 ${grid(
          AREAS.map((a, i) => [i, items.filter((x) => x.area === i).length]).filter(([, n]) => n),
          ([i, n]) => `<span class="tagline">${areaDot(i)}${AREAS[i][0]} ${n}</span>`,
        )}${items.some((x) => x.en) ? `<span class="tagline"><i class="adot enstripe"></i>영어책 ${items.filter((x) => x.en).length}</span>` : ""}</p>`
      : `<p class="meta center">${when} ${items.length}권 ${grid(bySubj, ([s, n]) => `<span class="tagline">${subjDot(s)}${s} ${n}</span>`)}</p>`) +
    (isKid()
      ? info(
          (towerKind ? "색은 책의 영역이에요. " + (towerView || towerMonth ? "흰 띠 두 줄은" : "줄무늬는") + " 영어책이에요. " : "") +
            (towerView ? "책등을 누르면 그 달에 한 책을 볼 수 있어요." : towerMonth ? "책을 누르면 이 달에 한 책을 볼 수 있어요." : "칸을 누르면 그 달에 한 책을 볼 수 있어요."),
        )
      : towerKind
        ? info("색은 책의 영역이에요(" + (towerView || towerMonth ? "흰 띠 두 줄은" : "줄무늬는") + " 영어책). " + (towerView ? "책등이나 " : "") + "아래 책을 누르면 영역을 바꿀 수 있어요.")
        : all.some((x) => !x.m) && !towerMonth
          ? info("‘미상’ 칸은 끝낸 달을 모르는 책이에요. 칸을 눌러 달을 정하면 그 달로 옮겨져요.")
          : "") +
    (items.length
      ? section(
          heading(`${when} ${towerKind ? "읽은 책" : "다 한 문제집"}`, `<small class="meta">${items.length}권</small>`) +
            `<div class="donegrid">${grid(
              items.slice().sort((a, b) => (b.m || 0) - (a.m || 0) || (b.d || "").localeCompare(a.d || "")),
              (x) => {
                const inner = `${towerKind ? (book(x.id) ? cv(book(x.id)) : "") : sBook(x.id) ? sCover(sBook(x.id)) : ""}<strong>${E(x.title)}</strong><small>${x.m ? x.m + "월" : "달 미상"} · ${towerKind ? areaDot(x.area) + AREAS[x.area][0] + (x.en ? " · 영어" : "") : x.subject}</small>`;
                return towerKind && !isKid() && book(x.id) ? bt("area:" + x.id, inner, "donecard") : `<div class="donecard">${inner}</div>`;
              },
            )}</div>`,
        )
      : "") +
    section(heading(towerMonth ? `${when} 공부` : "이번 달 공부") + monthReport(ym)) +
    `</div>`
  );
}
function monthReport(m) {
  const segs = S().segs.filter((s) => s.date.startsWith(m)),
    logs = S().logs.filter((l) => l.date.startsWith(m));
  const rows = [...SUBJ, "활동"]
    .map((s) => [
      s,
      segs.filter((x) => keySubject(x.key) === s).reduce((n, x) => n + segMin(x), 0),
      new Set(logs.filter((l) => sBook(l.book)?.subject === s).map((l) => l.date)).size,
    ])
    .filter(([, t, n]) => t || n);
  const top = Math.max(1, ...rows.map((r) => r[1]));
  const okDays = [...new Set(S().logs.map((l) => l.date).concat(Object.keys(S().parent)))]
    .filter((d) => d.startsWith(m) && dayStatus(d)?.ok).length;
  if (!rows.length) return `<p class="muted">이 달 공부 기록이 아직 없어요.</p>`;
  return `<p class="meta">할당량을 다 한 날 ${okDays}일</p>${grid(rows, ([s, t, n]) => `<div class="between">${subjDot(s)}<span class="grow">${s}</span><small class="meta">${n}일 · ${dur(t)}</small></div><div class="progress"><div style="width:${(100 * t) / top}%;background:${SUBJ_COLOR[s]}"></div></div>`)}`;
}
const studyPages = {
  20: todayPage,
  21: studyPage,
  22: () => planPage(),
  23: () => calPage(),
  24: recordPage,
  25: () => readPage(),
};
