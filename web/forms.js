const A = {},
  fields = [
    "문학",
    "인문",
    "사회",
    "과학",
    "수학",
    "역사",
    "예술",
    "체육",
    "기타",
  ],
  parts = ["반납 예정", "맞춤 추천", "최근 읽은 책", "읽는 중", "독서 통계"];
function layout() {
  sheet(
    "홈 화면 편집",
    grid(
      D.order,
      (v, i) =>
        `<div class="row panelrow">${bt("visible:" + v, check(!D.hidden.includes(v)) + parts[v], "grow", 'style="justify-content:flex-start"')}${i ? ib("up:" + i, "ArrowUp", "위로") : ""}${i < 4 ? ib("down:" + i, "ArrowDown", "아래로") : ""}</div>`,
    ) +
      `<div class="actions">${bt("default", "기본 배치", "secondary")}${bt("close", "완료", "primary")}</div>`,
  );
}
function detail(i) {
  let b = book(i),
    r = last(i);
  sheet(
    "책 상세",
    `<div class="row detail">${cv(b)}<div class="grow"><h2>${E(b.title)}</h2><p class="meta">${E([b.author, b.publisher, b.isbn].filter(Boolean).join(" · "))}</p><p class="meta">${E([langs[b.en], b.field, b.topic, b.series, b.format, b.pages ? b.pages + "쪽" : ""].filter(Boolean).join(" · "))}</p><p class="code">${progress(b)} · ${b.own ? "보유" : loan(i) ? "대여 중" : "미보유"}</p></div></div>
${info(`<strong>${IC("Sprout", 18)}${b.en ? "영어" : "한국어"} · ${visibleLevel(b)}${b.referral?.unknown ? "" : b.custom ? " (직접 설정)" : " (추정)"}</strong>${E(b.why || `${b.topic} 분야와 최근 읽은 책의 평가를 기준으로 추천 순서를 정해요.`)}${r ? "<br>최근 완독 " + E(r.date || "날짜 미상") : ""}`)}
<details id="singleCover" data-id="${i}"><summary>표지 찾기 · 사진으로 변경</summary>${makeCoverDraft(b, i, "single")}${native ? chip("coverCam", IC("Camera", 16) + "촬영") : ""}${chip("coverGallery", native ? "사진첩에서 선택" : "사진 파일 선택")}</details>
${b.referral ? refTag(b) : ""}${row("refManage:" + i, b.referral ? "추천 정보 수정" : "추천받은 책에 추가", b.referral ? "출처 · 관심사 · 난이도" : "친구, 학교, 블로그 등", "BookHeart")}
${heading("소장 도서관", link("checkBook:" + i, "다시 조회"))}
${grid(b.loc, (l, x) => `<div class="panelrow"><div class="grow"><b>${branches[l.branch]} · ${statuses[l.status]}</b><span class="code">${E([l.room, l.code].filter(Boolean).join(" · "))}</span><p class="meta">${E([l.source, l.stamp].filter(Boolean).join(" · "))}</p>${l.path ? link("original:" + x, "원문") : ""}</div>${ib("location:" + x, "Pencil", "소장 정보 수정")}</div>`)}
${!b.loc.length ? '<p class="muted">아직 확인한 소장 정보가 없어요.</p>' : ""}
<div class="space">${chip("location:-1", "소장 정보 추가")}</div>
${primary("pickDetail:" + i, selected().includes(i) ? "찾을 목록에서 빼기" : libs[D.branch] + "에서 찾기")}
<div class="actions">${bt("rate:" + i, r ? "재독 기록" : "완독 기록", "secondary")}${bt("single:" + i, loan(i) ? "반납 기록" : "대출 기록", "primary")}</div>
<div class="space">${grid(["찜", "보유", "구매 후보", "관심 없음", "이미 읽음"], (v, j) => chip("flag:" + j, v, b[["saved", "own", "buy", "skip", "seen"][j]] || (j === 4 && read(b))))}</div>
${heading("독서 상태")}${grid(["읽기 전", "읽는 중", "중단"], (t, j) => chip("progress:" + j, t, b.progress === j))}
${row("edit:" + i, "책 정보 수정", "제목, 분야, 시리즈, 난이도 등", "Pencil")}${row("similar:" + i, "비슷한 책 찾기", E(b.topic) + " · " + levels[b.level], "Sparkles")}${grid(D.reads.map((r, x) => (r.id === i ? row("editRead:" + x, E(r.date || "날짜 미상") + " 완독", E(r.memo || ""), "History") : "")).reverse(), (x) => x)}
${b.registered && !loan(i) && !r && !D.loans.some((l) => l.id === i) ? chip("remove:" + i, "책장에서 삭제") : ""}`,
  );
  cur = i;
}
let editing = -1;
function rate(i, x = -1) {
  let b = book(i),
    r = D.reads[x];
  editing = x;
  cur = i;
  stars = r?.stars || 0;
  level = r?.level ?? -1;
  way = r?.way ?? -1;
  sheet(
    x < 0 ? "완독 기록" : "완독 기록 수정",
    `<div class="row detail">${cv(b)}<div class="grow"><h3>${E(b.title)}</h3><p class="meta">${E(b.author)}</p></div></div>` +
      inp("date", "완독일", r?.date ?? today(), "date", `max="${today()}"`) +
      ck("unknown", "날짜 미상", r?.date === "") +
      `<div class="field">얼마나 재미있었나요?</div><div class="row stars"></div><div class="field">읽기에 어땠나요?</div><div id="lv"></div>${b.en ? '<div class="field">읽기 방식</div><div id="way"></div>' : ""}<label for="memo">메모 · 선택</label><textarea id="memo" rows="5" placeholder="기억에 남는 장면이나 아이의 반응을 적어 보세요.">${E(r?.memo ?? "")}</textarea><div class="actions">${x < 0 ? bt("record:0", "평가 생략", "secondary") : bt("delRead:" + x, "기록 삭제", "secondary")}${bt("record:1", "저장하기", "primary")}</div>${x >= 0 ? row("detail:" + i, "책 상세 보기") : ""}`,
  );
  ratings();
  queueMemoLayout();
}
function loanForm(ids, type = 0, start = today(), due = "") {
  batch = ids.filter((i) => (type ? loan(i) : !loan(i)));
  if (!batch.length)
    return toast(
      type
        ? "대여 중인 책을 골라 주세요."
        : "이미 대여 중이거나 선택한 책이 없어요.",
    );
  sheet(
    ["대출 기록", "반납 기록", "반납일 연장", "여러 권 완독"][type],
    (type === 0
      ? sel("which", "도서관", libs, D.branch) +
        inp("start", "대출일", start, "date", `max="${today()}"`)
      : "") +
      inp(
        "when",
        ["반납 예정일", "실제 반납일", "새 반납 예정일"][type],
        type === 1 ? today() : due || after(14, start),
        "date",
      ) +
      info(
        type === 0
          ? "실제로 빌린 책만 체크하세요. 반납일은 영수증에서 확인해 주세요."
          : "선택한 책의 기록을 변경합니다.",
      ) +
      grid(batch, (i) => ck("c" + i, E(book(i).title), true)) +
      primary("confirmLoan:" + type, "확인하고 저장"),
  );
}
function editor(b) {
  editing = b.id ?? -1;
  sheet(
    editing < 0 ? "직접 등록" : "책 정보 수정",
    inp("title", "책 제목", b.title) +
      inp("author", "저자", b.author) +
      `<div class="forms"><div>${sel("en", "언어", langs, b.en ?? lang)}</div><div>${sel("field", "분야", fields, Math.max(0, fields.indexOf(b.field)))}</div><div>${inp("topic", "관심사", b.topic)}</div><div>${sel("lvl", "예상 난이도", levels, b.level ?? 1)}</div><div>${inp("publisher", "출판사", b.publisher)}</div><div>${inp("isbn", "ISBN", b.isbn)}</div><div>${inp("series", "시리즈 · 권차", b.series)}</div><div>${inp("pages", "쪽수", b.pages, "number")}</div></div>` +
      ck("comic", "만화", b.format === "만화") +
      ck("own", "보유 도서", b.own) +
      primary("saveBook", "저장하기"),
  );
}
function alerts() {
  sheet(
    "반납 알림",
    grid(dueGroups(), ([d, j, ls]) =>
      row(
        "go:6",
        libs[j] + " · " + dLabel(d),
        `${d}까지 ${ls.length}권 · 미완독 ${ls.filter((l) => !last(l.id)).length}권`,
        "Bell",
      ),
    ) +
      info(
        native
          ? native.allowed()
            ? "휴대폰 알림이 켜져 있어요. 절전 설정에 따라 늦어질 수 있어요."
            : "휴대폰 알림 권한을 허용해 주세요."
          : "휴대폰 시스템 알림은 안드로이드 앱에서 설정하세요.",
      ) +
      (native ? chip("permit", "알림 권한 확인") : "") +
      inp("time", "알림 시각", D.time, "time") +
      grid([7, 5, 3, 2, 1, 0, -1], (i) =>
        ck(
          "a" + i,
          i === -1 ? "연체 다음 날" : i ? i + "일 전" : "당일",
          D.alerts.includes(i),
        ),
      ) +
      primary("saveAlert", "저장"),
  );
}
Object.assign(A, {
  detail,
  layout,
  alerts,
  rate: (i) => rate(i),
  editRead: (x) => rate(D.reads[x].id, x),
  star: (i) => {
    stars = i;
    ratings();
  },
  level: (i) => {
    level = i;
    ratings();
  },
  way: (i) => {
    way = i;
    ratings();
  },
  record: (withScore) => {
    let date = yes("unknown") ? "" : val("date");
    if (!yes("unknown") && (!date || date > today()))
      return toast("오늘까지의 완독일을 입력해 주세요.");
    let r = {
      id: cur,
      date,
      stars: withScore ? stars : 0,
      level: withScore ? level : -1,
      way: withScore ? way : -1,
      memo: val("memo"),
    };
    if (editing < 0) D.reads.push(r);
    else D.reads[editing] = r;
    book(cur).progress = 3;
    month = date ? date.slice(0, 7) : "";
    commit("완독을 기록했어요.", true);
  },
  delRead: (x) => {
    if (confirm("이 회차의 기록을 삭제할까요?")) {
      let [r] = D.reads.splice(x, 1);
      if (!last(r.id)) book(r.id).progress = 0;
      commit("기록을 삭제했어요.", true);
    }
  },
  visible: (i) => {
    toggle(D.hidden, i);
    commit();
    layout();
  },
  up: (i) => {
    [D.order[i - 1], D.order[i]] = [D.order[i], D.order[i - 1]];
    commit();
    layout();
  },
  down: (i) => A.up(i + 1),
  default: () => {
    D.order = initial().order;
    D.hidden = [];
    commit();
    layout();
  },
  flag: (j) => {
    let b = book(cur),
      k = ["saved", "own", "buy", "skip", "seen"][j];
    if (j === 4 && last(cur)) return toast("완독 기록이 있는 책이에요.");
    if (j === 4 && known(b)) {
      D.past = D.past.filter((t) => norm(t) !== norm(b.title));
      b.seen = false;
    } else b[k] = !b[k];
    b.registered = true;
    commit();
    detail(cur);
  },
  progress: (i) => {
    Object.assign(book(cur), { progress: i, registered: true });
    commit();
    detail(cur);
  },
  manual: () => editor({}),
  addquery: () => editor({ title: query }),
  edit: (i) => editor(book(i)),
  saveBook: () => {
    if (!val("title")) return toast("제목을 입력해 주세요.");
    let fieldsObj = {
      title: val("title"),
      author: val("author"),
      en: num("en"),
      field: fields[num("field")],
      level: num("lvl"),
      custom: true,
      own: yes("own"),
      registered: true,
      topic: val("topic") || fields[num("field")],
      series: val("series"),
      isbn: val("isbn").replace(/[- ]/g, ""),
      publisher: val("publisher"),
      pages: val("pages"),
      format: yes("comic") ? "만화" : "",
    };
    let b = editing < 0 ? add(fieldsObj) : book(editing);
    if (editing >= 0) {
      if (norm(fieldsObj.title) !== norm(b.title)) {
        delete b.img;
        delete b.cover;
        delete b.why;
      }
      Object.assign(b, fieldsObj);
      if (b.referral) b.referral.unknown = false;
    } else {
      b.registered = true;
      if (fieldsObj.own) b.own = true;
    }
    commit();
    detail(b.id);
  },
  remove: (i) => {
    let b = book(i);
    b.removed = true;
    b.saved = b.registered = b.own = false;
    unpick(i);
    commit("책장에서 삭제했어요.", true);
  },
  single: (i) => loanForm([i], loan(i) ? 1 : 0),
  borrow: () => loanForm(found().filter((i) => !special(book(i)))),
  renew: () => loanForm(marked, 2),
  return: () => loanForm(marked, 1),
  confirmLoan: (t) => {
    let when = val("when"),
      start = val("start"),
      branch = num("which"),
      ids = batch.filter((i) => yes("c" + i));
    if (!ids.length) return toast("책을 선택해 주세요.");
    if (
      !when ||
      (t === 0 && (!start || start > today() || when < start)) ||
      (t === 1 && when > today()) ||
      (t === 2 && when < today()) ||
      (t && ids.some((i) => when < loan(i).start))
    )
      return toast("날짜를 다시 확인해 주세요.");
    for (let id of ids) {
      if (t === 0) {
        D.loans.push({ id, branch, start, due: when });
        book(id).registered = true;
        unpick(id);
      }
      if (t === 1) loan(id).returned = when;
      if (t === 2) loan(id).due = when;
    }
    marked = [];
    if (!t) {
      page = 6;
      tabLoan = 0;
    }
    commit(
      ids.length + "권 " + ["대출", "반납", "연장"][t] + "을 기록했어요.",
      true,
    );
    if (t === 0 && native && !native.allowed() && D.alerts.length) alerts();
  },
  batch: () => {
    if (!marked.length) return toast("책 앞의 체크박스를 선택해 주세요.");
    sheet(
      "여러 권 완독",
      inp("date", "완독일", today(), "date") +
        ck("unknown", "날짜 미상") +
        grid(marked, (i) => ck("c" + i, E(book(i).title), true)) +
        primary("batchSave", "완독 기록"),
    );
  },
  batchSave: () => {
    let date = yes("unknown") ? "" : val("date");
    if (!yes("unknown") && (!date || date > today()))
      return toast("날짜를 확인해 주세요.");
    let ids = marked.filter((i) => yes("c" + i));
    if (!ids.length) return toast("책을 골라 주세요.");
    for (let id of ids) {
      D.reads.push({ id, date, stars: 0, level: -1, way: -1, memo: "" });
      book(id).progress = 3;
    }
    marked = [];
    commit(ids.length + "권 완독을 기록했어요.", true);
  },
  permit: () => {
    close();
    native?.permit();
  },
  saveAlert: () => {
    if (!val("time")) return toast("시각을 입력해 주세요.");
    D.time = val("time");
    D.alerts = [7, 5, 3, 2, 1, 0, -1].filter((i) => yes("a" + i));
    commit("알림을 설정했어요.");
  },
});
function unpick(i) {
  for (let a of [...D.pick, ...D.found]) if (a.includes(i)) toggle(a, i);
}
