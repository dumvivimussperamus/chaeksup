let drafts = [],
  restoreData,
  rawText = "";
const dateOK = (v) =>
  typeof v === "string" &&
  /^\d{4}-\d\d-\d\d$/.test(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().slice(0, 10) === v;
const dateList = (t) =>
  [
    ...t.matchAll(
      /\b(20\d\d|19\d\d)[./년 -]+\s*(\d{1,2})[./월 -]+\s*(\d{1,2})/g,
    ),
  ]
    .map((m) => [m[1], m[2].padStart(2, "0"), m[3].padStart(2, "0")].join("-"))
    .filter(dateOK);
function paste(s = "") {
  rawText = s;
  let isbn = s.replace(/[- ]/g, "").match(/97[89]\d{10}/)?.[0];
  sheet(
    "등록할 내용 확인",
    info(
      "한 줄에 한 권씩 남겨 주세요. 제목 | 저자 | 출판사 | ISBN 순서로 붙여넣을 수 있어요. 회원번호 등 불필요한 내용은 지워 주세요.",
    ) +
      `<textarea id="raw" placeholder="긴긴밤 | 루리&#10;Frog and Toad Are Friends">${E(s)}</textarea>` +
      (isbn ? primary("byISBN", "ISBN " + isbn + " 소장 조회") : "") +
      primary("preview", "책과 날짜 확인") +
      chip("aiParse", "AI로 항목 나누기"),
  );
}
function parseLines(s) {
  let noUrl = s.replace(/https:\/\/\S+/g, ""),
    lines = s.split(/\r?\n/),
    dates = dateList(noUrl),
    isbn = noUrl.replace(/[- ]/g, "").match(/97[89]\d{10}/)?.[0];
  return lines
    .map((l) => {
      // 줄 안의 표지 이미지 주소(알라딘 등)는 따로 떼어 표지로 쓴다.
      const url = l.match(/https:\/\/[^\s|]+/)?.[0] || "",
        cover = typeof coverUrlOK === "function" && coverUrlOK(url) ? url : "";
      if (url) l = l.replace(url, "");
      // 'AR 2.3'(확인값)·'AR ~2.3'(어림값) 같은 AR 지수는 따로 떼어 둔다(영어책 쉬운 순 정렬용).
      const arm = l.match(/\bAR\s*(~|약)?\s*([0-9]{1,2}(?:\.[0-9])?)\b/i);
      if (arm) l = l.replace(arm[0], "");
      let ds = dateList(l),
        [title, author, publisher, no] = l
          .replace(
            /(?:19|20)\d\d[./년 -]+\s*\d{1,2}[./월 -]+\s*\d{1,2}일?/g,
            "",
          )
          .split(/[|\t]/)
          .map((x) => x.trim());
      title = title
        .replace(/^(?:\d+[.)]\s*|(?:제목|서명|도서명)\s*[:：]\s*)/, "")
        .trim();
      if (
        !title ||
        /^(#|대출일|대여일|반납|이용자|회원|ISBN|도서명$|서명$|저자\s*[:：]|전화|발행처)|^[\s\d.:-]+$/i.test(
          title,
        )
      )
        return null;
      return {
        title,
        author,
        publisher,
        isbn: no || l.replace(/[- ]/g, "").match(/97[89]\d{10}/)?.[0] || "",
        start: ds[0] || dates[0] || "",
        end: ds[1] || dates[1] || "",
        ...(cover ? { cover } : {}),
        ...(arm ? { ar: Number(arm[2]), ...(arm[1] ? { arEst: true } : {}) } : {}),
      };
    })
    .filter(Boolean)
    .map((r, i) => ({ ...r, isbn: r.isbn || (!i && isbn) || "" }));
}
function preview(a, type = 0) {
  if (!a.length) return toast("제목을 한 줄 이상 남겨 주세요.");
  drafts = a.slice(0, 500);
  sheet(
    "등록할 책 " + drafts.length + "권",
    sel(
      "mode",
      "등록 구분",
      ["보유", "현재 대여", "과거 대출 · 독서 미확인", "읽을 후보", "집에 있는 책 · 읽음 (대출일 칸 = 읽은 날)", "빌려 읽은 책 · 읽음 (대출일 칸 = 읽은 날)"],
      type,
    ) +
      sel("lib", "대출 도서관", libs, D.branch) +
      info(
        "제목과 날짜를 확인하세요. 같은 책은 기존 자료에 연결하고, 같은 날짜의 대출은 한 번만 기록해요." +
          (a.length > 500 ? " 첫 500건만 표시합니다." : ""),
      ) +
      batchButton() +
      grid(drafts, (r, i) => {
        let same = D.books.find((b) => norm(b.title) === norm(r.title));
        return `<div class="draft">${ck("take" + i, i + 1 + "번째 책" + (same ? " · 기존 제목과 일치" : ""), true)}${inp("t" + i, "제목", r.title)}${makeCoverDraft(r, i, "regular")}<div class="forms"><div>${inp("u" + i, "저자", r.author)}</div><div>${sel("l" + i, "언어", langs, r.en ?? language(r.title))}</div><div>${inp("s" + i, "대출일", r.start || "", "date")}</div><div>${inp("e" + i, "반납일 · 예정일", r.end || "", "date")}</div></div><details><summary>출판사 · ISBN · 분류</summary>${inp("p" + i, "출판사", r.publisher)}${inp("i" + i, "ISBN", r.isbn)}${inp("g" + i, "분야", r.field)}${inp("z" + i, "시리즈", r.series)}</details></div>`;
      }) +
      `<div class="sticky">${primary("saveDraft", "선택한 책 등록")}</div>` +
      (drafts.some((r) => r.cover) ? "" : chip("again", "원문 수정")),
  );
}
function saveDraft() {
  let type = num("mode"),
    branch = num("lib"),
    n = 0,
    skip = 0,
    ids = [];
  for (let i = 0; i < drafts.length; i++)
    if (yes("take" + i)) {
      let start = val("s" + i),
        end = val("e" + i);
      if (
        !val("t" + i) ||
        (type === 1 && (!start || !end)) ||
        (type >= 4 && start > today()) ||
        ([1, 2].includes(type) &&
          (start > today() ||
            (end && start > end) ||
            (type === 2 && end > today())))
      )
        return toast(i + 1 + "번째 책의 제목과 날짜를 확인해 주세요.");
      ids.push(i);
    }
  if (!ids.length) return toast("등록할 책을 선택해 주세요.");
  for (let i of ids) {
    let b = add({
        title: val("t" + i),
        en: num("l" + i),
        author: val("u" + i),
        publisher: val("p" + i),
        isbn: val("i" + i),
        field: val("g" + i) || guessField(val("t" + i)),
        series: val("z" + i),
      }),
      id = b.id,
      start = val("s" + i),
      end = val("e" + i);
    assignCover(b, drafts[i]);
    if (drafts[i].ar != null) {
      b.ar = drafts[i].ar;
      if (drafts[i].arEst) b.arEst = true;
      else delete b.arEst;
    }
    b.registered = true;
    if (type === 0 || type === 4) b.own = true;
    if (type === 5) b.own = false;
    // 집에 있는 책을 이미 읽었으면 읽은 날짜로 독서 기록을 남긴다(같은 날 같은 책은 한 번만).
    if (type >= 4) {
      const date = start || today();
      if (!D.reads.some((r) => r.id === id && r.date === date))
        D.reads.push({ id, date, stars: 0, level: -1, way: -1, memo: "" });
      b.progress = 3;
    }
    if (type === 3) b.saved = true;
    if (type === 1 || type === 2) {
      if (
        (type === 1 && loan(id)) ||
        D.loans.some(
          (l) => l.id === id && l.start === start && l.branch === branch,
        )
      ) {
        skip++;
        continue;
      }
      if (type === 2 && !last(id) && !known(b) && !b.progress) b.progress = 4;
      D.loans.push(
        type === 2
          ? { id, branch, start, due: "", returned: end, history: true }
          : { id, branch, start, due: end },
      );
      if (type === 1) unpick(id);
    }
    n++;
  }
  shelf = 0;
  searchShelf = "";
  marked = [];
  tabLoan = 0;
  page = type === 1 ? 6 : webMode ? 25 : 5;
  rawText = "";
  drafts = [];
  commit(`${n}건 등록` + (skip ? ` · 중복 대출 ${skip}건 제외` : ""), true);
}
function b64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 16384)
    s += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return btoa(s);
}
async function backup(x, snapshot = D, label = "") {
  let json = JSON.stringify(snapshot),
    data = new TextEncoder().encode(json),
    name =
      "forest-" +
      (label ? label + "-" : "") +
      today() +
      (x ? ".xlsx" : ".json");
  if (x) {
    let w = new ExcelJS.Workbook();
    function table(title, headers, rows) {
      let s = w.addWorksheet(title, {
        views: [{ state: "frozen", ySplit: 1 }],
      });
      s.addRow(headers);
      s.addRows(rows);
      s.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
      s.getRow(1).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF175B43" },
      };
      s.columns.forEach((c, i) => (c.width = i ? 19 : 41));
    }
    table(
      "내 책장",
      [
        "제목",
        "저자",
        "언어",
        "분야",
        "ISBN",
        "보유",
        "상태",
        "시리즈",
        "흥미",
        "추천받은 날",
        "추천 출처",
        "맞춤 추천 상태",
      ],
      D.books
        .filter(
          (b) => !b.removed && (b.registered || b.own || b.saved || last(b.id)),
        )
        .map((b) => [
          b.title,
          b.author,
          langs[b.en],
          b.field,
          b.isbn,
          b.own ? "보유" : "",
          progress(b),
          b.series,
          b.topic,
          b.referral?.date,
          b.referral?.sources.join(", "),
          b.referral ? referralMatch(b) : "",
        ]),
    );
    table(
      "대출",
      ["제목", "도서관", "대출일", "반납 예정일", "실제 반납일"],
      D.loans.map((l) => [
        book(l.id).title,
        libs[l.branch],
        l.start,
        l.due,
        l.returned,
      ]),
    );
    table(
      "독서",
      ["제목", "언어", "완독일", "재미", "난이도", "읽기 방식", "메모"],
      D.reads.map((r) => [
        book(r.id).title,
        langs[book(r.id).en],
        r.date,
        r.stars,
        ["쉬움", "적당함", "어려움"][r.level],
        ways[r.way],
        r.memo,
      ]),
    );
    table(
      "소장처",
      ["제목", "소장관", "자료실", "청구기호", "상태", "확인 시각"],
      D.books.flatMap((b) =>
        b.loc.map((l) => [
          b.title,
          branches[l.branch],
          l.room,
          l.code,
          statuses[l.status],
          l.stamp,
        ]),
      ),
    );
    let raw = w.addWorksheet("_forest_v1");
    raw.state = "veryHidden";
    for (let chunk of b64(data).match(/.{1,24000}/g)) raw.addRow([chunk]);
    data = new Uint8Array(await w.xlsx.writeBuffer());
  }
  if (native) return native.save(b64(data), name);
  let a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data]));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
function validate(o) {
  const ix = (i, n) => Number.isInteger(i) && i >= 0 && i < n,
    arr = Array.isArray;
  if (
    !o ||
    o.version !== 1 ||
    ![
      "books",
      "loans",
      "reads",
      "past",
      "pick",
      "found",
      "hidden",
      "order",
      "alerts",
    ].every((k) => arr(o[k])) ||
    !ix(o.branch, 2) ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(o.time)
  )
    throw Error();
  // 난이도 미확인 표시가 빠진 추천(12/27 앱에서 직접 추가한 책)이 동기화를 막지 않도록 '미확인'으로 채운다.
  for (const b of o.books) if (b?.referral && typeof b.referral === "object" && typeof b.referral.unknown !== "boolean") b.referral.unknown = true;
  const ids = (a) => arr(a) && a.every((i) => ix(i, o.books.length));
  if (
    !o.books.every(
      (b, i) =>
        b.id === i &&
        typeof b.title === "string" &&
        ix(b.en, 2) &&
        ix(b.level, 3) &&
        (!b.referral ||
          (Array.isArray(b.referral.sources) &&
            b.referral.sources.every((v) => typeof v === "string") &&
            dateOK(b.referral.date) &&
            typeof b.referral.unknown === "boolean")) &&
        arr(b.loc) &&
        b.loc.every((l) => ix(l.branch, 6) && ix(l.status, 8)),
    ) ||
    ![o.pick, o.found].every((a) => a.length === 2 && a.every(ids)) ||
    !o.order.every((i) => ix(i, 5)) ||
    !o.alerts.every((i) => Number.isInteger(i) && i >= -1 && i <= 7) ||
    !o.reads.every(
      (r) =>
        ix(r.id, o.books.length) &&
        (dateOK(r.date) || r.date === "") &&
        ix(r.stars, 6) &&
        Number.isInteger(r.way) &&
        Number.isInteger(r.level),
    ) ||
    !o.loans.every(
      (l) =>
        ix(l.id, o.books.length) &&
        ix(l.branch, 2) &&
        (dateOK(l.due) || l.history === true) &&
        (!l.start || dateOK(l.start)) &&
        (!l.returned || dateOK(l.returned)),
    )
  )
    throw Error();
  return o;
}
function restore(o) {
  restoreData = validate(o);
  sheet(
    "백업 복원",
    info(
      `완독 ${o.reads.length}회 · 대출 내역 ${o.loans.length}건<br>현재 기기의 기록과 설정 전체가 백업 시점으로 바뀝니다. 엑셀의 표시용 표를 수정해도 복원본은 바뀌지 않아요.`,
    ) +
      chip("json", "기존 기록 먼저 백업") +
      primary("restore", "이 백업으로 교체"),
  );
}
const bytesOf = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)),
  decode = (b) => new TextDecoder().decode(b);
async function importFile(bytes) {
  try {
    if (bytes.length > 8000000) throw Error();
    if (bytes[0] === 80 && bytes[1] === 75) {
      let w = new ExcelJS.Workbook();
      await w.xlsx.load(bytes);
      let raw = w.getWorksheet("_forest_v1");
      if (raw)
        return restore(
          JSON.parse(
            decode(bytesOf(raw.getColumn(1).values.slice(1).join(""))),
          ),
        );
      let rows = w.worksheets[0].getSheetValues().filter(Boolean),
        hi = rows.findIndex((a) =>
          a.some((x) =>
            /^(도서명|제목|서명|자료명|책제목|자료제목)$/.test(norm(x)),
          ),
        );
      if (hi < 0) return toast("첫 시트에 제목 또는 서명 열이 필요해요.");
      let hdr = rows[hi],
        cell = (r, re) => {
          let v = r[hdr.findIndex((x) => re.test(norm(x)))];
          return v instanceof Date
            ? v.toISOString().slice(0, 10)
            : String(v?.text ?? v ?? "").trim();
        };
      let items = rows
        .slice(hi + 1)
        .map((r) => ({
          title: cell(r, /^(도서명|제목|서명|자료명|책제목|자료제목)$/),
          author: cell(r, /저자|지은이/),
          publisher: cell(r, /출판사|발행처/),
          isbn: cell(r, /isbn/),
          start: dateList(cell(r, /대출일|대여일/))[0],
          end: dateList(cell(r, /실제반납일|^반납일/))[0],
        }))
        .filter((r) => r.title);
      return preview(items, 2);
    }
    let s = decode(bytes).trim();
    if (s.startsWith("{")) return restore(JSON.parse(s));
    paste(s);
  } catch {
    toast("읽을 수 없는 파일입니다. 책숲 백업 또는 엑셀 형식을 확인해 주세요.");
  }
}
window.nativeResult = (tag, v) => {
  if (pending.has(tag)) {
    pending.get(tag)(v);
    pending.delete(tag);
    return;
  }
  if (tag === "photo") return photoEntry(JSON.parse(v));
  if (tag === "referral") return scanRef(v);
  if (tag === "pair") return joinPair(v).catch(failed);
  if (tag === "file") return importFile(bytesOf(v));
  if (tag === "scan") {
    if ($("#holdings")) {
      $("#holdings").value = v;
      A.extractLoc();
      return;
    }
    if (!v.trim()) return toast("글자가 선명하게 나오도록 다시 찍어 주세요.");
    paste(v);
  }
  if (tag === "error") toast(E(v));
};
document.getElementById("file").onchange = async (e) => {
  let f = e.target.files[0];
  if (f) await importFile(new Uint8Array(await f.arrayBuffer()));
  e.target.value = "";
};
Object.assign(A, {
  scan: () => native.pick(1),
  receipt: () => native.pick(2),
  text: () => paste(),
  again: () => paste(rawText),
  preview: () => {
    rawText = val("raw");
    const rows = parseLines(rawText);
    // 모든 줄에 대출일과 아직 지나지 않은 반납일이 있으면 '현재 대여'로 고른다.
    // 모든 줄에 날짜가 하나씩만 있으면 '집에 있는 책 · 읽음'(그 날짜에 읽음)으로 고른다.
    // 맨 위에 '#빌려 읽은 책', '#집에 있는 책 읽음', '#집에 있는 책' 같은 머리줄이 있으면 그대로 따른다.
    const head = (rawText.match(/^\s*#\s*(.+)$/m)?.[1] || "").replace(/[\s·]/g, "");
    preview(
      rows,
      /빌려읽은|빌린책읽음/.test(head)
        ? 5
        : /집에있는책읽음|읽은책/.test(head)
          ? 4
          : /집에있는책|보유/.test(head)
            ? 0
            : rows.length && rows.every((r) => r.start && r.end && r.start <= today() && r.end >= today())
        ? 1
        : rows.length && rows.every((r) => r.start && !r.end && r.start <= today())
          ? 4
          : 0,
    );
  },
  saveDraft,
  byISBN: () => {
    let isbn = val("raw")
      .replace(/[- ]/g, "")
      .match(/97[89]\d{10}/)?.[0];
    if (isbn) lookup(isbn, -1, 0);
  },
  import: () =>
    native ? native.pick(3) : document.getElementById("file").click(),
  json: () => backup(false),
  xlsx: () => backup(true),
  restore: () => {
    D = restoreData;
    marked = [];
    page = 0;
    commit("복원했어요.", true);
  },
});
