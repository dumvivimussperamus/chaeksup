// 공부숲 입력 화면과 동작
let areaBook = null;
let recId = 0,
  recDate = today(),
  coverDraft = null,
  gateFn = null,
  parentDate = today();
const keyFrom = (n) => (n > 0 ? "b" + n : "a" + -n),
  unitWord = (b) => ["쪽", "일차", "점"][UNIT_KEY.indexOf(b.unit)],
  logText = (l) =>
    l.day ? `${l.day}일차` : l.score ? `${l.score}점` : `${l.from}~${l.to}쪽`;

// ---------- 공부 기록 ----------
function rec(id, date) {
  const b = sBook(id);
  if (!b) return;
  recId = id;
  recDate = date || recDate || today();
  const p = progressOf(b),
    t = minutesOn(today(), "b" + id),
    on = S().run?.key === "b" + id,
    recent = S()
      .logs.filter((l) => l.book === id)
      .sort((x, y) => y.date.localeCompare(x.date) || y.id - x.id)
      .slice(0, 8);
  let body = "";
  if (b.unit === "day") {
    const doneSet = doneDays(b),
      total = b.total || Math.max(10, ...doneSet) + 5;
    body =
      `<p class="field">눌러서 한 일차 표시 (다시 누르면 취소)</p><div class="days">${grid(
        [...Array(total)].map((_, i) => i + 1),
        (n) => bt("dayTog:" + n, n, doneSet.has(n) ? "on" : ""),
      )}</div>` + (b.total ? "" : info("책 정보에서 총 일차를 넣으면 완료율이 나와요."));
  } else if (b.unit === "score") {
    body =
      inp("rScore", "오늘 점수 (소수점 가능)", "", "number", `inputmode="decimal" step="0.1" min="0" placeholder="${b.daily || 15}"`) +
      `<div class="row wrap">${grid([5, 10, 15], (n) => chip("addScore:" + n, "+" + n))}</div>` +
      primary("recSave", "저장");
  } else {
    const from = nextPage(b);
    body =
      `<div class="two"><div>${inp("rFrom", "시작 쪽", from, "number", 'inputmode="numeric" min="0"')}</div><div>${inp("rTo", "끝 쪽 (여기까지 했어요)", "", "number", `inputmode="numeric" min="0" placeholder="${from + (b.daily || 2) - 1}"`)}</div></div>` +
      `<div class="row wrap">${grid([1, 2, 4, 6], (n) => chip("addPage:" + n, "+" + n + "쪽"))}</div>` +
      primary("recSave", "저장");
  }
  sheet(
    "공부 기록",
    `<div class="detail">${sCover(b)}<div class="grow"><span class="tag" style="background:${SUBJ_COLOR[b.subject]}22;color:${SUBJ_COLOR[b.subject]}">${b.subject}</span><h2>${E(b.title)}</h2><p class="meta">${p.pct == null ? "" : p.pct + "% · "}${E(p.label)}</p>${p.pct == null ? "" : bar2(p.pct)}</div></div>` +
      linkButtons(b) +
      `<div class="row datechoose"><input id="rDate" type="date" value="${recDate}" max="${today()}" aria-label="날짜">${chip("rDay:-1", "어제", recDate === addDays(today(), -1))}${chip("rDay:0", "오늘", recDate === today())}</div>` +
      body +
      `<div class="timerrow">${bt("tm:" + id, IC(on ? "Square" : "Timer", 18) + (on ? "시간 기록 멈춤" : "시간 기록 시작"), on ? "primary grow" : "secondary grow")}${t ? bt("segs:" + id, "오늘 " + dur(t), "chip") : ""}</div>` +
      (recent.length
        ? heading("최근 기록") +
          grid(recent, (l) => `<div class="between seg"><span>${short(l.date)}</span><span class="grow">${logText(l)}</span>${ib("logDel:" + l.id, "Trash2", "기록 지우기")}</div>`)
        : "") +
      (isKid() ? "" : `<div class="actions">${bt("bookEdit:" + id, IC("Pencil", 16) + "책 정보", "soft")}${bt("bookDone:" + id, IC("BookCheck", 16) + "다 했어요", "soft")}</div>`),
  );
}
function afterLog(b) {
  const p = progressOf(b);
  close();
  commit("기록했어요.", true);
  if (p.pct === 100 && !b.done)
    sheet(
      "다 했어요!",
      `<p>${E(b.title)}을(를) 끝까지 했어요. 책탑에 쌓을까요?</p><div class="actions">${bt("close", "아직", "secondary")}${bt("bookDone:" + b.id, "책탑에 쌓기", "primary")}</div>`,
    );
  else rec(b.id, recDate);
}
function recSave() {
  const b = sBook(recId),
    d = val("rDate") || today();
  if (!b) return;
  if (d > today()) return toast("미래 날짜에는 기록할 수 없어요.");
  recDate = d;
  if (b.unit === "score") {
    const n = num("rScore");
    if (!(n > 0)) return toast("점수를 넣어 주세요.");
    S().logs.push({ id: nid(), book: b.id, date: d, score: round1(n) });
  } else {
    const from = num("rFrom"),
      to = num("rTo");
    if (!(to >= 1)) return toast("끝 쪽 번호를 넣어 주세요.");
    if (from > to) return toast("시작 쪽이 끝 쪽보다 클 수 없어요.");
    if (b.total && to > b.total) return toast(`이 책은 ${b.total}쪽까지예요.`);
    S().logs.push({ id: nid(), book: b.id, date: d, from: from || to, to });
  }
  afterLog(b);
}
function dayTog(n) {
  const b = sBook(recId),
    d = val("rDate") || today();
  if (!b) return;
  recDate = d;
  const had = S().logs.filter((l) => l.book === b.id && l.day === n);
  if (had.length) {
    S().logs = S().logs.filter((l) => !had.includes(l));
    close();
    commit(n + "일차를 취소했어요.", true);
    return rec(b.id, d);
  }
  S().logs.push({ id: nid(), book: b.id, date: d, day: n });
  afterLog(b);
}

// ---------- 책 정보 ----------
function bookEdit(id, subjIndex = sTab) {
  const b = sBook(id) || {
    id: 0,
    subject: SUBJ[subjIndex] || "국어",
    title: "",
    unit: "page",
    start: 1,
    total: null,
    daily: null,
    cover: "",
    done: "",
  };
  coverDraft = b.cover;
  const u = UNIT_KEY.indexOf(b.unit);
  sheet(
    b.id ? "책 정보" : "책 추가",
    `<div class="coverpick"><span id="coverPrev">${sCover({ ...b, cover: coverDraft })}</span><div class="grow"><label class="secondary filebtn">${IC("Camera", 18)}표지 사진<input id="coverFile" type="file" accept="image/*" hidden></label>${coverDraft ? chip("coverClear", "표지 지우기") : ""}</div></div>` +
      sel("bkSubj", "과목", SUBJ, SUBJ.indexOf(b.subject)) +
      inp("bkTitle", "제목", b.title, "text", 'placeholder="예: 디딤돌 초등수학 기본+응용 3-2"') +
      inp("bkShort", "짧은 이름 (오늘 한 공부에 나와요)", b.short || "", "text", `placeholder="${E(b.title ? autoShort(b.title) : "예: 분수")}"`) +
      sel("bkUnit", "진도 단위", ["페이지 (완료율 %)", "일차 (예: 3/40일)", "점수 (예: 리딩게이트)"], u) +
      `<div class="two"><div class="u0">${inp("bkStart", "시작 쪽", b.start || 1, "number", 'inputmode="numeric" min="0"')}</div><div>${inp("bkTotal", ["끝 쪽", "총 일차", "목표 총점 (선택)"][u], b.total ?? "", "number", 'inputmode="numeric" min="1"')}</div></div>` +
      inp("bkDaily", "하루 권장량 (선택)", b.daily ?? "", "number", 'inputmode="numeric" min="1" placeholder="예: 2"') +
      `<p class="field">${IC("Paperclip", 16)} 부록·학습 자료 링크 (선택)</p><div id="bkLinks" class="lkedit">${grid([...(b.links || []), {}], linkRow)}</div>` +
      `<div class="row wrap">${chip("linkMore", "+ 링크 칸 더")}</div><p class="meta">노션·유튜브·출판사 자료실 주소를 붙여넣어요. 이름을 비우면 ‘노션 학습 자료’처럼 저절로 붙어요. 주소를 지우면 링크도 빠져요.</p>` +
      `<details><summary>표지 이미지 주소로 넣기</summary>${inp("bkUrl", "알라딘·예스24 표지 이미지 주소", /^https:/.test(b.cover) ? b.cover : "", "url", 'placeholder="https://image.aladin.co.kr/…"')}<p class="meta">책 판매 페이지에서 표지를 길게 눌러 ‘이미지 주소 복사’ 후 붙여넣어요.</p></details>` +
      (b.done
        ? `<div class="two"><div>${sel("bkYear", "끝낸 해", [2024, 2025, 2026, 2027, 2028].map(String), [2024, 2025, 2026, 2027, 2028].indexOf(b.doneYear))}</div><div>${sel("bkMonth", "끝낸 달", ["모름", ...[...Array(12)].map((_, i) => i + 1 + "월")], b.doneMonth || 0)}</div></div>`
        : "") +
      `<div class="actions">${b.id ? bt("bookDel:" + b.id, "지우기", "soft") : ""}${b.done ? bt("bookUndone:" + b.id, "다시 공부 중으로", "soft") : ""}${bt("bookSave:" + b.id, "저장", "primary")}</div>`,
    -1,
  );
  unitFields();
}
function linkRow(l = {}) {
  return `<div class="lkrow"><input class="lkName" type="text" value="${E(l.name || "")}" placeholder="이름 (예: 정답·해설)" aria-label="링크 이름"><input class="lkUrl" type="url" inputmode="url" value="${E(l.url || "")}" placeholder="https://…" aria-label="링크 주소"></div>`;
}
function readLinks() {
  const out = [];
  for (const r of root.querySelectorAll("#bkLinks .lkrow")) {
    const raw = r.querySelector(".lkUrl").value.trim(),
      name = r.querySelector(".lkName").value.trim();
    if (!raw) continue;
    const url = linkHref(raw);
    if (!url) return null;
    out.push(name ? { name, url } : { url });
  }
  return out;
}
function unitFields() {
  const u = num("bkUnit");
  const s = $(".u0");
  if (s) s.hidden = u !== 0;
  const lab = $('label[for="bkTotal"]');
  if (lab) lab.textContent = ["끝 쪽", "총 일차", "목표 총점 (선택)"][u];
}
async function shrinkImage(file) {
  const img = await createImageBitmap(file),
    w = 150,
    h = 204,
    c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const r = Math.max(w / img.width, h / img.height),
    sw = w / r,
    sh = h / r;
  c.getContext("2d").drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, w, h);
  return c.toDataURL("image/jpeg", 0.72);
}
function bookSave(id) {
  const title = val("bkTitle");
  if (!title) return toast("제목을 넣어 주세요.");
  const unit = UNIT_KEY[num("bkUnit")],
    total = num("bkTotal") || null,
    start = unit === "page" ? num("bkStart") || 1 : 1,
    url = val("bkUrl");
  if (url && !coverUrlOK(url))
    return toast("알라딘·예스24·교보문고 표지 이미지 주소만 넣을 수 있어요.");
  if (total && unit === "page" && total < start) return toast("끝 쪽이 시작 쪽보다 커야 해요.");
  const links = readLinks();
  if (!links) return toast("링크 주소는 https:// 로 시작하는 인터넷 주소만 넣을 수 있어요.");
  const v = {
    subject: SUBJ[num("bkSubj")],
    title,
    unit,
    start,
    total,
    daily: num("bkDaily") || null,
    cover: url || coverDraft || "",
    short: val("bkShort"),
    links,
  };
  let b = sBook(id);
  if (b) {
    Object.assign(b, v);
    if (b.done && $("#bkYear")) {
      b.doneYear = Number(["2024", "2025", "2026", "2027", "2028"][num("bkYear")]);
      b.doneMonth = num("bkMonth") || null;
    }
  } else {
    b = { id: nid(), ...v, done: "", doneYear: null, doneMonth: null };
    S().books.push(b);
    sTab = SUBJ.indexOf(b.subject);
  }
  close();
  commit("책을 저장했어요.", true);
}
// 같은 과목의 공부 중인 책 안에서 한 칸 올리거나 내린다.
function moveBook(id, dir) {
  const b = sBook(id);
  if (!b) return;
  const list = studying(b.subject),
    i = list.indexOf(b),
    j = i + dir;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  list.forEach((x, k) => (x.rank = k + 1));
  commit("", false);
  render(true);
}
function bookDone(id) {
  const b = sBook(id);
  if (!b) return;
  if (S().run?.key === "b" + id) stopTimer();
  b.done = today();
  b.doneYear = Number(today().slice(0, 4));
  b.doneMonth = Number(today().slice(5, 7));
  close();
  commit(`책탑에 쌓았어요! ${b.doneYear}년 ${b.doneMonth}월`, true);
}

// ---------- 타이머 ----------
function toggleTimer(n) {
  const k = keyFrom(n),
    r = S().run;
  let msg = "";
  if (r && r.key === k) {
    const m = stopTimer();
    msg = `${keyName(k)} ${m < 1 ? "1분이 안 돼 기록하지 않았어요" : dur(m) + " 기록했어요"}.`;
  } else {
    if (r) msg = `${keyName(r.key)} 시간을 멈추고 `;
    if (r) stopTimer();
    S().run = { key: k, at: Date.now() };
    msg += `${keyName(k)} 시간을 재기 시작해요.`;
  }
  const reopen = $(".layer") && n > 0 && recId === n;
  close();
  commit(msg);
  if (reopen) rec(n, recDate);
}
function segSheet(n) {
  const k = keyFrom(n),
    d = page === 23 && calMode === 2 ? calDate : today(),
    list = segsOn(d, k);
  sheet(
    `${E(keyName(k))} · 시간`,
    `<p class="meta">${dateLabel(d)} · 모두 ${dur(minutesOn(d, k))}</p>` +
      grid(list, (g) => `<div class="between seg"><span class="grow">${g.start} – ${g.end}</span><small class="meta">${dur(segMin(g))}</small>${ib("segDel:" + g.id, "X", "지우기")}</div>`) +
      `<details${list.length ? "" : " open"}><summary>깜빡한 시간 직접 넣기</summary><div class="two"><div>${inp("sgS", "시작", "", "time", 'step="300"')}</div><div>${inp("sgE", "끝", "", "time", 'step="300"')}</div></div>${primary("segAdd:" + n, "추가")}</details>`,
  );
  segKeyDate = [k, d];
}
let segKeyDate = ["", ""];

// ---------- 잠금 ----------
// gate()는 study-read.js에 있다(아이용/부모용 모드).

// ---------- 설정 ----------
function readSettings() {
  if (!$("#qvac1_0")) return;
  const s = S();

  s.periods = s.periods.map((p, i) => ({
    name: val("pn" + i) || p.name,
    start: val("ps" + i) || p.start,
    end: val("pe" + i) || p.end,
  }));
  s.quotaW = { vac: {}, sem: {} };
  for (const per of ["vac", "sem"])
    for (const r of QROWS) {
      const q = {};
      SUBJ.forEach((x, i) => {
        const n = num(`q${per}${r}_${i}`);
        if (n > 0) q[x] = Math.min(9, n);
      });
      s.quotaW[per][r] = q;
    }
  s.academies.forEach((a, i) => (a.name = val("ac" + i) || a.name));
  s.acts.forEach((a, i) => (a.name = val("at" + i) || a.name));
}
// 요일별 할당량 표: 월~일, 공휴일. 방학·평소는 위 버튼으로 바꿔 본다(둘 다 한 번에 저장).
const QROWS = [...WEEK_ORDER.map(String), "h"],
  qRowName = (r) => (r === "h" ? "공휴일" : WEEK[r]);
function quotaTables() {
  return (
    `<div class="choicegroup qtabs">${bt("qTab:0", "방학", "chosen")}${bt("qTab:1", "평소", "")}</div>` +
    grid(["vac", "sem"], (per, k) => {
      const t = quotaTable(per),
        name = ["방학", "평소"][k];
      return `<table class="qt" data-per="${per}"${k ? " hidden" : ""}><tr><th></th>${grid(SUBJ, (x) => `<th>${x}</th>`)}</tr>${grid(
        QROWS,
        (r) =>
          `<tr class="${r === "h" ? "hol" : r === "0" || r === "6" ? "wkend" : ""}"><th>${qRowName(r)}</th>${grid(SUBJ, (x, i) => `<td><input id="q${per}${r}_${i}" type="number" inputmode="numeric" min="0" max="9" value="${t[r][x] || 0}" aria-label="${name} ${qRowName(r)} ${x}"></td>`)}</tr>`,
      )}</table>`;
    })
  );
}
function studySettings() {
  const s = S(),
    rows = (arr, pre, del) =>
      grid(arr, (a, i) => `<div class="row">${`<input id="${pre}${i}" value="${E(a.name)}" aria-label="이름">`}${ib(del + ":" + a.id, "Trash2", "지우기")}</div>`);
  sheet(
    "책숲 설정",
    `<p class="meta">${E(kidName())}의 설정이에요. 아이 별명·탭 순서·글자 크기는 홈의 가족 설정에서 바꿔요.</p>` +
      `<p class="field">방학 기간</p>${grid(s.periods, (p, i) => `<div class="period"><input id="pn${i}" value="${E(p.name)}" aria-label="이름"><div class="two"><input id="ps${i}" type="date" value="${p.start}" aria-label="시작"><input id="pe${i}" type="date" value="${p.end}" aria-label="끝"></div>${chip("perDel:" + i, "지우기")}</div>`)}${chip("perAdd", "+ 기간 추가")}` +
      `<p class="field">하루 할당량 (요일별 · 과목별 기록할 책 수)</p>${quotaTables()}<p class="meta">모든 과목의 할 개수를 채우면 그날이 연한 초록이 돼요. 0은 할당량 없음. 공휴일 줄은 법정 공휴일과 달력에서 '공휴일로 지정'한 날에 써요.</p>` +
      `<p class="field">학원</p>${rows(s.academies, "ac", "acDel")}${chip("acAdd", "+ 학원 추가")}` +
      `<p class="field">자유 활동 칸</p>${rows(s.acts, "at", "atDel")}${chip("atAdd", "+ 칸 추가")}` +
      primary("sSave", "설정 저장") +
      `<p class="field">데이터</p>` +
      row("famBackup", "가족 전체 백업 파일 저장", "모든 아이의 공부·일정·독서 기록 (JSON)", "FolderUp") +
      row("famRestore", "백업 파일로 복원", "복원 전에 지금 기록을 먼저 백업하세요", "RotateCcw") +
      row("xlsx", "엑셀로 내보내기", "독서·대출 기록표", "FileText") +
      row("pairMenu", "기기 연결 · 동기화", pair ? pairLabel() : "연결 안 됨 · 컴퓨터와 휴대폰 기록 맞추기", "RefreshCw") +
      (webMode ? "" : row("settings", "책숲 설정", "도서관 · 알림 · 홈 화면", "Trees")),
  );
}
function settingsChange(fn, msg) {
  readSettings();
  fn(S());
  commit(msg);
  studySettings();
}

Object.assign(A, {
  seedLoans: () => {
    const n = importSeedLoans();
    tabLoan = 0;
    page = 6;
    commit(n ? `대여 목록에 ${n}권을 넣었어요.` : "이미 모두 들어 있어요.", true);
  },
  rec: (id) => rec(id, page === 20 ? viewDay() : today()),
  dayShift: (n) => {
    const d = addDays(viewDay(), n);
    todayShown = d >= today() ? "" : d;
    render();
  },
  dayToday: () => {
    todayShown = "";
    render();
  },
  recSave,
  dayTog,
  rDay: (n) => {
    const d = addDays(today(), n);
    rec(recId, d);
  },
  addPage: (n) => {
    const f = num("rFrom") || 1;
    $("#rTo").value = f + n - 1;
  },
  addScore: (n) => ($("#rScore").value = round1(num("rScore") + n)),
  bkUp: (id) => moveBook(id, -1),
  bkDown: (id) => moveBook(id, 1),
  logDel: (id) => {
    const l = S().logs.find((x) => x.id === id);
    if (!l) return;
    const reopen = $(".layer") && page !== 23;
    S().logs = S().logs.filter((x) => x !== l);
    close();
    commit("기록을 지웠어요.", true);
    if (reopen) rec(l.book, recDate);
  },
  logAny: () =>
    sheet(
      "어떤 책을 기록할까요?",
      grid(
        SUBJ.filter((s) => studying(s).length),
        (s) => heading(subjDot(s) + s) + grid(studying(s), (b) => row("recOn:" + b.id, E(b.title), progressOf(b).label, "BookOpen")),
      ),
    ),
  recOn: (id) => rec(id, calDate),
  bookNew: (i) => bookEdit(0, i),
  bookEdit: (id) => bookEdit(id),
  bookSave,
  bookDone,
  bookUndone: (id) => {
    const b = sBook(id);
    b.done = "";
    b.doneYear = b.doneMonth = null;
    close();
    commit("공부 중인 책으로 돌렸어요.", true);
  },
  bookDel: (id) => {
    const b = sBook(id);
    if (!b || !confirm(`‘${b.title}’과 이 책의 기록을 모두 지울까요?`)) return;
    S().books = S().books.filter((x) => x !== b);
    S().logs = S().logs.filter((l) => l.book !== id);
    if (S().run?.key === "b" + id) S().run = null;
    close();
    commit("책을 지웠어요.", true);
  },
  linkMore: () => $("#bkLinks").insertAdjacentHTML("beforeend", linkRow()),
  coverClear: () => {
    coverDraft = "";
    $("#coverPrev").innerHTML = sCover({ subject: SUBJ[num("bkSubj")], title: val("bkTitle") });
  },
  tm: toggleTimer,
  tstop: () => {
    const r = S().run;
    if (r) toggleTimer(r.key[0] === "b" ? Number(r.key.slice(1)) : -Number(r.key.slice(1)));
  },
  segs: segSheet,
  segDel: (id) => {
    S().segs = S().segs.filter((g) => g.id !== id);
    const had = $(".layer");
    close();
    commit("시간 기록을 지웠어요.", true);
    if (had && segKeyDate[0] && page !== 23) segSheet(segKeyDate[0][0] === "b" ? Number(segKeyDate[0].slice(1)) : -Number(segKeyDate[0].slice(1)));
  },
  segAdd: (n) => {
    const s = val("sgS"),
      e = val("sgE");
    if (!s || !e || mins(e) <= mins(s)) return toast("끝 시각이 시작보다 늦어야 해요.");
    S().segs.push({ id: nid(), key: keyFrom(n), date: segKeyDate[1], start: s, end: e });
    close();
    commit("시간을 넣었어요.", true);
    segSheet(n);
  },
  actNew: () =>
    sheet("자유 활동 칸 추가", inp("actName", "하고 싶은 활동", "", "text", 'placeholder="예: 레고, 종이접기, 게임, 그림"') + primary("actSave", "추가")),
  actSave: () => {
    const name = val("actName");
    if (!name) return toast("활동 이름을 넣어 주세요.");
    S().acts.push({ id: nid(), name });
    close();
    commit(`‘${name}’ 칸을 만들었어요.`);
  },
  todoAdd: () => {
    const text = val("todoText"),
      d = $("#todoForm")?.dataset.date || today();
    if (!text) return;
    S().todos.push({ id: nid(), date: d, text, done: false });
    commit();
    setTimeout(() => $("#todoText")?.focus(), 0);
  },
  todoTog: (id) => {
    const t = S().todos.find((x) => x.id === id);
    if (t) t.done = !t.done;
    commit(t?.done ? "잘했어요!" : "");
  },
  todoDel: (id) => {
    S().todos = S().todos.filter((x) => x.id !== id);
    commit("할 일을 지웠어요.", true);
  },
  parentDone: () => {
    parentDate = page === 23 && calMode === 2 ? calDate : page === 20 ? viewDay() : today();
    gate(() => {
      if (S().parent[parentDate]) {
        delete S().parent[parentDate];
        close();
        return commit("부모 완료를 취소했어요.", true);
      }
      sheet(
        "부모 완료 처리",
        `<p>${dateLabel(parentDate)}을 완료로 표시해요. 일정이 있거나 다른 활동으로 대신한 날에 써요.</p>` +
          inp("pReason", "사유", "", "text", 'placeholder="예: 가족 여행, 과학관 체험"') +
          `<div class="row wrap">${grid(["가족 일정", "체험 활동", "아파서 쉼", "학원 보강"], (x, i) => chip("pQuick:" + i, x))}</div>` +
          primary("parentSave", "완료로 표시"),
      );
    });
  },
  pQuick: (i) => ($("#pReason").value = ["가족 일정", "체험 활동", "아파서 쉼", "학원 보강"][i]),
  parentSave: () => {
    S().parent[parentDate] = val("pReason") || "부모 확인";
    close();
    commit("완료로 표시했어요.", true);
  },
  sSettings: () => gate(studySettings),
  sSave: async () => {
    readSettings();
    close();
    commit("설정을 저장했어요.");
  },
  perAdd: () =>
    settingsChange((s) => s.periods.push({ name: "새 방학", start: today(), end: addDays(today(), 14) }), ""),
  perDel: (i) => settingsChange((s) => s.periods.splice(i, 1), "기간을 지웠어요."),
  acAdd: () => settingsChange((s) => s.academies.push({ id: nid(), name: "새 학원" }), ""),
  acDel: (id) => settingsChange((s) => (s.academies = s.academies.filter((a) => a.id !== id)), "학원을 지웠어요."),
  atAdd: () => settingsChange((s) => s.acts.push({ id: nid(), name: "새 활동" }), ""),
  atDel: (id) => settingsChange((s) => (s.acts = s.acts.filter((a) => a.id !== id)), "칸을 지웠어요."),
  sTab: (i) => {
    sTab = i;
    render();
  },
  // 연간이면 해를, 월별이면 달을 넘긴다(12월 다음은 다음 해 1월).
  tyear: (n) => {
    if (towerMonth) {
      towerMonth += n;
      if (towerMonth < 1) (towerMonth = 12), towerYear--;
      if (towerMonth > 12) (towerMonth = 1), towerYear++;
      towerMonthLast = towerMonth;
    } else towerYear += n;
    render();
  },
  tper: (i) => {
    const now = Number(today().slice(0, 4)) === towerYear ? Number(today().slice(5, 7)) : 12;
    towerMonth = i ? towerMonthLast || now : 0;
    render();
  },
  tview: (i) => {
    towerView = i;
    render();
  },
  // 읽은 책 영역 고르기(부모)
  area: (id) => {
    const b = book(id);
    if (!b) return;
    areaBook = id;
    sheet(
      "영역 고르기",
      `<p class="bookTitle">${E(b.title)}</p><div class="areapick">${grid(AREAS, ([n], i) => bt("areaSet:" + i, areaDot(i) + n, "chip" + (areaOf(b) === i ? " sel" : "")))}</div>`,
    );
  },
  areaSet: (i) => {
    const b = book(areaBook);
    if (!b || !AREAS[i]) return;
    b.field = AREAS[i][2][0];
    close();
    commit(`‘${b.title}’ 영역: ${AREAS[i][0]}`);
  },
  tkind: (i) => {
    towerKind = i;
    render();
  },
  tcol: (m) => {
    const list = towerItems().filter((x) => x.m === m);
    sheet(
      `${towerYear}년 ${m ? m + "월" : "달 미상"} · ${list.length}권`,
      list.length
        ? grid(list, (x) =>
            towerKind === 0 && isKid()
              ? `<div class="listitem">${sCover(sBook(x.id), "mini")}<div class="grow"><span class="bookTitle">${E(x.title)}</span><span class="meta">${subjDot(x.subject)}${x.subject}</span></div></div>`
              : towerKind === 0
              ? `<div class="listitem">${sCover(sBook(x.id), "mini")}<div class="grow"><span class="bookTitle">${E(x.title)}</span><span class="meta">${subjDot(x.subject)}${x.subject}</span></div><select id="mv${x.id}" aria-label="끝낸 달">${grid(["모름", ...[...Array(12)].map((_, i) => i + 1 + "월")], (t, i) => `<option value="${i}" ${i === m ? "selected" : ""}>${t}</option>`)}</select></div>`
              : `<div class="listitem">${book(x.id) ? cv(book(x.id)) : ""}<div class="grow"><span class="bookTitle">${E(x.title)}</span><span class="meta">${areaDot(x.area)}${AREAS[x.area][0]} · ${x.en ? "영어책" : "한국어책"}</span></div>${!isKid() && book(x.id) ? bt("area:" + x.id, "영역", "chip") : ""}</div>`,
          ) + (towerKind === 0 && !isKid() ? primary("tmove:" + m, "끝낸 달 저장") : "")
        : `<p class="muted">이 달에는 아직 없어요.</p>`,
    );
  },
  tmove: (m) => {
    for (const x of towerItems().filter((x) => x.m === m)) {
      const b = sBook(x.id),
        v = num("mv" + x.id);
      if (b) b.doneMonth = v || null;
    }
    close();
    commit("끝낸 달을 정리했어요.", true);
  },
  pmode: (i) => {
    planMode = i;
    render();
  },
  pweek: (n) => {
    planWeek = n ? addDays(planWeek, 7 * n) : mondayOf(today());
    if (!n) planDay = today();
    else planDay = addDays(planDay, 7 * n);
    render();
  },
  pday: (i) => {
    planDay = weekDates()[i];
    planMode = 1;
    render();
  },
  qTab: (i) => {
    document.querySelectorAll(".qtabs button").forEach((b, k) => b.classList.toggle("chosen", k === i));
    document.querySelectorAll("table.qt").forEach((t, k) => (t.hidden = k !== i));
  },
  // 달력에서 이 날을 공휴일(쉬는 날)로 지정하거나 해제
  holToggle: () => {
    const s = S(),
      d = calDate,
      on = !isHoliday(d);
    s.holidays = s.holidays || {};
    if (on === HOLIDAYS_KR.has(d)) delete s.holidays[d];
    else s.holidays[d] = on ? 1 : 0;
    commit(on ? `${dateLabel(d)}을 공휴일로 지정했어요.` : `${dateLabel(d)} 공휴일을 해제했어요.`, true);
  },
  planLock: () => {
    close();
    S().planLock = !S().planLock;
    commit(S().planLock ? "계획표를 잠갔어요. 이제 보기만 할 수 있어요." : "계획표 잠금을 풀었어요.", true);
  },
  blkNew: () => (planLocked() ? toast("계획표가 잠겨 있어요.") : blkEdit(0, planMode ? planDay : today())),
  blkEdit: (id, el) => blkEdit(id, el?.dataset.date),
  blkSave,
  blkDel,
  bkind: (i, el) => {
    el.parentElement.querySelectorAll("button").forEach((x) => x.classList.toggle("chosen", x === el));
    $("#bform").dataset.kind = i;
  },
  bday: (i, el) => {
    el.classList.toggle("chosen");
    syncOnce();
  },
  bContact: () => $("#bContacts")?.insertAdjacentHTML("beforeend", contactRow({})),
  bcolor: (i, el) => el.parentElement.querySelectorAll(".swatch").forEach((x) => x.classList.toggle("chosen", x === el)),
  bVac: () => {
    const p = S().periods.find((p) => p.end >= today()) || S().periods[0];
    if (!p) return toast("설정에서 방학 기간을 먼저 넣어 주세요.");
    $("#bFrom").value = p.start;
    $("#bTo").value = p.end;
  },
  mvOnce: () => applyMove(false),
  mvAll: () => applyMove(true),
  cmode: (i) => {
    calMode = i;
    render();
  },
  cmove: (n) => {
    calDate =
      calMode === 0
        ? (() => {
            const d = new Date(calDate.slice(0, 7) + "-15T12:00:00");
            d.setMonth(d.getMonth() + n);
            return iso(d).slice(0, 8) + "01";
          })()
        : addDays(calDate, n * (calMode === 1 ? 7 : 1));
    render();
  },
  cday: (n) => {
    const s = String(n);
    calDate = `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
    calMode = 2;
    render();
  },
  cfilt: (i) => {
    const all = [...SUBJ, "활동"];
    if (i < 0) calFilter = [];
    else toggle(calFilter, all[i]);
    render(true);
  },
});

document.addEventListener("change", async (e) => {
  const id = e.target.id;
  if (id === "bOnce" || id === "bAllDay" || id === "bDiff") syncOnce();
  if (id === "bkUnit") unitFields();
  if (id === "rDate" && recId) rec(recId, e.target.value || today());
  if (id === "towerYearSel") {
    towerYear = Number(e.target.value) || towerYear;
    render();
  }
  if (id === "towerMonthSel") {
    towerMonth = towerMonthLast = Number(e.target.value) || towerMonth;
    render();
  }
  if (id === "dayPick") {
    todayShown = e.target.value && e.target.value < today() ? e.target.value : "";
    render();
  }
  if (id === "coverFile" && e.target.files[0]) {
    try {
      coverDraft = await shrinkImage(e.target.files[0]);
      $("#coverPrev").innerHTML = sCover({ cover: coverDraft, title: val("bkTitle") });
    } catch {
      toast("사진을 읽지 못했어요. 다른 사진으로 해 주세요.");
    }
  }
});
// 타이머가 도는 동안 화면의 시계를 1초마다 갱신한다.
setInterval(() => {
  for (const el of root.querySelectorAll(".runClock")) {
    const s = Math.max(0, Math.floor((Date.now() - Number(el.dataset.since)) / 1000));
    el.textContent =
      (s >= 3600 ? Math.floor(s / 3600) + ":" + String(Math.floor(s / 60) % 60).padStart(2, "0") : Math.floor(s / 60)) +
      ":" +
      String(s % 60).padStart(2, "0");
  }
}, 1000);
