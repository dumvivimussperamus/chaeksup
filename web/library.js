// 공개판: 도서관 자동 소장 조회는 없다. 가족 설정의 도서관 검색 주소가 있으면 새 창으로 연다.
const base = "",
  nationalURL = "",
  external = (url) =>
    native
      ? native.open(url)
      : window.open(url, "_blank", "noopener,noreferrer"),
  language = (t) => +(!/[가-힣]/.test(t) && /[a-z]/i.test(t)),
  plain = (s) => {
    let el = document.createElement("textarea");
    el.innerHTML = s
      .replace(
        /<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>|<!--[\s\S]*?-->/gi,
        "",
      )
      .replace(/<[^>]*>/g, "");
    return el.value.replace(/\s+/g, " ").trim();
  };
const pending = new Map();
let seq = 0,
  hits = [],
  refBook = -1,
  locationIndex,
  runNo = 0;
function parseGS(html, j) {
  const thumbs = catalogCovers(html);
  return html
    .split(/<h4\s+class=["']title["']\s*>/i)
    .slice(1)
    .map((part) => {
      let title = plain(part.split("</h4>")[0]),
        s = plain(part.slice(0, 4200)),
        m = part.match(/goDetail\('(\w+)',\s*'(\w+)',\s*'(\d+)'/);
      if (!m || m[2] !== codes[j] || !title) return null;
      let author = s.match(/저자\s*:\s*(.*?)\s*발행처/)?.[1] || "",
        publisher = s.match(/발행처\s*:\s*(.*?)\s*소장도서관/)?.[1] || "",
        room = s.match(/자료실\s*:?\s*(.*?)\s*청구기호/)?.[1] || "",
        code = s.match(/청구기호\s*:?\s*(.*?)\s*등록번호/)?.[1] || "";
      let tail = s.split("소장도서관")[1]?.split("자료실")[0] || "",
        status = /대출가능/.test(tail)
          ? 1
          : /대출중|대출 중/.test(tail)
            ? 2
            : /관내/.test(tail)
              ? 3
              : /서고/.test(tail)
                ? 4
                : 0;
      let path =
        "collectionOfMaterialsView?" +
        new URLSearchParams({
          reg_no: m[1],
          manage_code: m[2],
          rec_key: m[3],
          book_type: "BOOK",
        });
      return {
        title,
        author,
        publisher,
        ...thumbs.get(m[1]),
        loc: {
          branch: j,
          status,
          code,
          room,
          path,
          stamp: now(),
          source: "도서관 조회",
        },
      };
    })
    .filter(Boolean);
}
async function gs(q, j) {
  return null;
  q = q.trim();
  let isbn = /^97[89]\d{10}$/.test(q.replace(/[-\s]/g, "")),
    mode = isbn ? "detail" : "normal";
  let path =
    "collectionOfMaterials?" +
    new URLSearchParams({
      searchMode: mode,
      procMode: "search",
      search_type: mode,
      pageno: 1,
      display: 10,
      [isbn ? "search_isbn_issn" : "search_txt"]: isbn
        ? q.replace(/[-\s]/g, "")
        : q,
      manage_code: codes[j],
    });
  let html = "";
  try {
    if (native)
      html = await new Promise((resolve) => {
        let tag = "gs" + ++seq;
        pending.set(tag, resolve);
        setTimeout(() => {
          pending.delete(tag);
          resolve("");
        }, 20500);
        native.search(tag, path);
      });
    else if (location.protocol !== "file:") {
      let r = await fetch("/library?q=" + encodeURIComponent(path), {
        headers: { "X-Forest": "1" },
      });
      if (r.ok) html = await r.text();
    }
  } catch {}
  return parseGS(html, j);
}
function attach(b, l) {
  let n = b.loc.findIndex(
    (x) =>
      (x.path && x.path === l.path) ||
      (x.source === "상호대차 후보" && l.source === x.source),
  );
  if (n >= 0) b.loc[n] = l;
  else b.loc.push(l);
  if (
    l.branch > 1 &&
    l.status === 1 &&
    !b.loc.some((x) => !x.branch && [1, 6].includes(x.status))
  )
    attach(b, {
      branch: 0,
      room: "수령 가능 여부 확인",
      status: 5,
      source: "상호대차 후보",
      stamp: now(),
      code: "",
    });
  if (l.branch === 0 && [1, 6].includes(l.status))
    b.loc = b.loc.filter((x) => x.source !== "상호대차 후보");
}
function lookup(q, i = -1, j = D.branch) {
  return libSearch(q);
  ++runNo;
  hits = [];
  refBook = i;
  sheet(
    "도서관 소장 조회",
    inp("q", "제목 또는 ISBN", q) +
      sel("source", "검색할 도서관", branches, j) +
      primary("runLookup", "소장 자료 검색") +


      chip("resetLookup", IC("RotateCcw", 16) + "검색 초기화") +
      `<div id="hits">${info("도서관별 상위 10건을 가져옵니다. 같은 판본인지 확인하고 저장해 주세요. 결과를 확인한 후 직접 입력하세요.")}</div>`,
  );
}
async function runLookup(all = false) {
  let q = val("q"),
    j = num("source");
  if (!q) return toast("제목이나 ISBN을 입력해 주세요.");
  let token = ++runNo;
  hits = [];
  let el = $("#hits");
  if (j === 1 && !all) {
    el.textContent = "";
    return A.national();
  }
  for (let k of all ? [0, 2, 3, 4, 5] : [j]) {
    if (!el.isConnected || token !== runNo) return;
    el.innerHTML = info(branches[k] + " 조회 중…");
    let records = await gs(q, k);
    if (!el.isConnected || token !== runNo) return;
    hits.push(...records);
  }
  el.innerHTML =
    (hits.length
      ? grid(hits, (h, i) =>
          ck(
            "hit" + i,
            `<span><b>${E(h.title)}</b><br>${E(h.author + " · " + h.publisher)}<br>${branches[h.loc.branch]} · ${statuses[h.loc.status]}<br>${E(h.loc.room + " · " + h.loc.code)}</span>`,
            false,
          ),
        ) +
        primary(
          "addHits",
          refBook < 0
            ? "선택한 책을 찾을 목록에 추가"
            : "선택한 소장 정보를 이 책에 연결",
        )
      : info(
          location.protocol === "file:"
            ? "PC에서 직접 조회하려면 책숲 실행.cmd로 열어 주세요."
            : "결과가 없거나 조회하지 못했어요. 짧은 제목으로 다시 검색하거나 원문을 확인하세요.",
        )) + row("gsWeb", "도서관 공식 검색 열기");
}
async function refresh(ids) {
  return toast("도서관 자동 조회는 지원하지 않아요. 소장 정보는 책 상세에서 직접 적어 주세요.");
  if (D.branch) return lookup(book(ids[0])?.title || "", ids[0] ?? -1);
  let token = ++runNo,
    items = ids.slice(0, 10).map(book);
  if (!items.length || location.protocol === "file:") return lookup(query);
  sheet("소장 조회", '<div id="loading"></div>');
  let el = $("#loading"),
    updates = [];
  for (let b of items) {
    el.innerHTML = info(
      `${updates.length + 1} / ${items.length} · ${E(b.title)}<br>제목이나 ISBN이 일치하는 자료만 확인해요.`,
    );
    let a = await gs(b.isbn || b.title, 0);
    if (!el.isConnected || token !== runNo) return;
    updates.push([
      b,
      a.filter(
        (x) =>
          b.isbn ||
          (norm(x.title) === norm(b.title) &&
            (!b.author || norm(x.author).includes(norm(b.author)))),
      ),
    ]);
  }
  for (let [b, arr] of updates) {
    for (let l of b.loc)
      if (!l.branch && l.path && !arr.some((h) => h.loc.path === l.path)) {
        l.status = 0;
        l.source = "재확인 필요 · 마지막 조회";
      }
    for (let h of arr) {
      attach(b, h.loc);
      autoCatalog(b, h);
    }
  }
  commit(
    "소장 확인 " +
      updates.filter((x) => x[1].length).length +
      "권 · 나머지는 상세에서 확인하세요.",
  );
}
function locationForm(x) {
  locationIndex = x;
  let l = book(cur).loc[x] || {};
  sheet(
    "소장 정보",
    `<details><summary>도서관 화면에서 붙여넣기</summary><textarea id="holdings" placeholder="자료실과 청구기호가 표시된 내용을 붙여넣어 주세요."></textarea>${chip("extractLoc", "정보 채우기")}${native ? chip("scanLoc", "캡처 인식") : ""}</details>` +
      sel("branchLoc", "도서관", branches, l.branch ?? D.branch) +
      inp("room", "자료실", l.room) +
      inp("code", "청구기호 · 원문 그대로", l.code) +
      sel("state", "상태", statuses, l.status || 0) +
      info(
        "소장 도서관과 청구기호를 적어 두면 추천도서에서 도서관별로 나눠 보여 줘요.",
      ) +
      primary("locSave", "저장") +
      (x >= 0 ? chip("locDelete", "소장 정보 삭제") : ""),
  );
}
Object.assign(A, {
  lookup: () => {
    let q = $("#find input")?.value.trim() || query;
    if (!q && !D.branch && candidates().length && location.protocol !== "file:")
      return refresh(
        candidates()
          .slice(0, 10)
          .map((b) => b.id),
      );
    lookup(q);
  },
  refresh: () => refresh(selected()),
  checkBook: (i) => lookup(book(i).isbn || book(i).title, i),
  runLookup: () => runLookup(),
  resetLookup: () => {
    lookup("", refBook, num("source"));
    $("#q").focus();
  },
  allGS: () => runLookup(true),
  addHits: () => {
    let a = hits.filter((h, i) => yes("hit" + i));
    if (!a.length) return toast("소장 자료를 골라 주세요.");
    if (
      refBook >= 0 &&
      !confirm(book(refBook).title + "에 같은 책의 소장 정보만 연결할까요?")
    )
      return;
    for (let h of a) {
      let b =
        refBook >= 0
          ? book(refBook)
          : D.books.find(
              (b) =>
                b.en === language(h.title) &&
                norm(h.title) === norm(b.title) &&
                (!b.author || norm(h.author).includes(norm(b.author))),
            ) ||
            add({
              title: h.title,
              en: language(h.title),
              author: h.author,
              publisher: h.publisher,
            });
      b.registered = true;
      attach(b, h.loc);
      autoCatalog(b, h);
      if (refBook < 0 && !D.pick[0].includes(b.id)) D.pick[0].push(b.id);
    }
    if (refBook < 0) {
      D.branch = 0;
      page = 3;
    }
    commit("소장 정보를 저장했어요.");
    if (refBook >= 0) detail(refBook);
  },
  original: (x) => {
    let p = book(cur).loc[x].path;
    if (/^collectionOfMaterialsView\?[\w=&%+.-]+$/.test(p)) external(base + p);
  },
  gsWeb: () =>
    external(
      base +
        "collectionOfMaterials?" +
        new URLSearchParams({
          searchMode: "normal",
          procMode: "search",
          search_type: "normal",
          search_txt: val("q"),
          manage_code: "BQ",
        }),
    ),
  national: () => {
    let q = $("#q") ? val("q") : book(cur)?.title || query;
    if (q) navigator.clipboard?.writeText(q).catch(() => {});
    external(nationalURL);
  },
  ill: () =>
    external(
      "https://bsgangseo.go.kr/lib/gmlib/index.php?g_page=search&m_page=search10",
    ),

  scanLoc: () => {
    native.pick(2);
  },
  extractLoc: () => {
    let text = val("holdings"),
      code = text.match(
        /청구\s*기호\s*[:：]?\s*([^\r\n]+?)(?=\s*(?:등록번호|자료위치|이용현황|소장처|반납예정일|$))/m,
      )?.[1],
      room = text.match(
        /(?:자료실|소장위치|소장처|소장 장소)\s*[:：]?\s*([^\r\n]+?)(?=\s*(?:청구\s*기호|등록번호|$))/m,
      )?.[1];
    if (code) $("#code").value = code.trim();
    if (room) $("#room").value = room.trim();
    $("#state").value = /대출\s*불가|대출\s*중/.test(text)
      ? /대출\s*중/.test(text)
        ? 2
        : 0
      : /대출\s*가능/.test(text)
        ? 1
        : /관내\s*열람/.test(text)
          ? 3
          : /서고\s*신청/.test(text)
            ? 4
            : 0;
    toast(
      code
        ? "입력된 내용을 확인한 후 저장하세요."
        : "청구기호를 직접 확인해 주세요.",
    );
  },
  location: locationForm,
  locDelete: () => {
    book(cur).loc.splice(locationIndex, 1);
    commit();
    detail(cur);
  },
  locSave: () => {
    let b = book(cur),
      l = {
        branch: num("branchLoc"),
        status: num("state"),
        room: val("room"),
        code: val("code"),
        stamp: now(),
        source: "직접 확인",
      };
    if (locationIndex >= 0) b.loc[locationIndex] = l;
    else attach(b, l);
    commit();
    detail(cur);
  },
});

// 가족 설정의 도서관 검색 주소({q} 자리에 제목)로 새 창을 연다.
function libSearch(q) {
  const u = typeof FAM === "object" ? FAM.libUrl : "";
  if (!u) return toast("가족 설정에서 도서관 검색 주소를 넣으면 여기서 바로 열 수 있어요.");
  external(u.replace("{q}", encodeURIComponent(String(q || "").trim())));
}
Object.assign(A, {
  national: () => toast("도서관 자동 조회는 지원하지 않아요."),
  runLookup: () => toast("도서관 자동 조회는 지원하지 않아요."),
  allGS: () => toast("도서관 자동 조회는 지원하지 않아요."),
});
