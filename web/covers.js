// Only display trusted thumbnails. A document never contains a source photo.
const imageRoot =
  "https://image-library.busan.go.kr/klascover/resources/images/";
const thumbOK = (s) =>
  typeof s === "string" &&
  s.length <= 3400 &&
  /^data:image\/(?:jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(s);
function isbn13(value) {
  const s = String(value || "").replace(/[^\d]/g, "");
  return /^97[89]\d{10}$/.test(s) &&
    [...s].reduce((n, c, i) => n + Number(c) * (i % 2 ? 3 : 1), 0) % 10 === 0
    ? s
    : "";
}
function catalogCovers(html) {
  const map = new Map();
  const re =
    /goDetail\('(\w+)',[^>]{1,210}>\s*<img\b[^>]*?\bsrc=["']https:\/\/image-library\.busan\.go\.kr\/klascover\/resources\/images\/(\d{4}-\d\d-\d\d\/(\d{10,13}))["']/gi;
  for (const m of html.matchAll(re))
    map.set(m[1], { cover: "busan:" + m[2], isbn: isbn13(m[3]) });
  return map;
}
function coverUrl(c) {
  if (!c || typeof c !== "string") return "";
  if (thumbOK(c)) return c;
  if (/^busan:\d{4}-\d\d-\d\d\/\d{10,13}$/.test(c))
    return imageRoot + c.slice(6);
  if (/^ol:97[89]\d{10}$/.test(c))
    return (
      "https://covers.openlibrary.org/b/isbn/" +
      c.slice(3) +
      "-M.jpg?default=false"
    );
  if (typeof coverUrlOK === "function" && coverUrlOK(c)) return c;
  if (/^starter:\w+$/.test(c) && Object.hasOwn(images, c.slice(8)))
    return images[c.slice(8)];
  return "";
}
function placeholder(b) {
  return `<span class="cover plain">${IC("BookOpen", 21)}<small>${E(b.topic || langs[b.en] || "표지 없음")}</small></span>`;
}
function drawBookCover(b) {
  const fallback = Object.hasOwn(images, b.img) ? images[b.img] : "";
  const url = coverUrl(b.cover) || fallback;
  if (!url && !/^device:[a-f0-9]{32}$/.test(b.cover)) return placeholder(b);
  if (!url)
    return `<span data-device="${b.cover}" class="cover plain">${IC("BookOpen", 21)}<small>기기 표지</small></span>`;
  return `<img class="cover" loading="lazy" referrerpolicy="no-referrer" alt="${E(b.title || "도서")} 표지" src="${url}">`;
}
function autoCatalog(b, h) {
  if (h.cover && !b.cover && !b.img && coverUrl(h.cover)) b.cover = h.cover;
  if (!b.isbn && isbn13(h.isbn)) b.isbn = h.isbn;
}
function storeImage(id, data) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("forest-thumbnails", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("covers");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result,
        tx = db.transaction("covers", data ? "readwrite" : "readonly"),
        store = tx.objectStore("covers");
      const op = data ? store.put(data, id) : store.get(id);
      tx.oncomplete = () => {
        db.close();
        resolve(op.result);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}
function initImages() {
  root.addEventListener(
    "error",
    (e) => {
      if (e.target.matches?.("img.cover"))
        e.target.outerHTML = placeholder({ topic: "표지 없음" });
    },
    true,
  );
  new MutationObserver(() => {
    for (let el of root.querySelectorAll("[data-device]")) {
      const token = el.dataset.device;
      el.removeAttribute("data-device");
      storeImage(token)
        .then((data) => {
          if (el.isConnected && thumbOK(data))
            el.outerHTML = drawBookCover({ cover: data });
        })
        .catch(() => {});
    }
    if (!$("#photoFlow") && !$("#photoCrop") && photoSession)
      photoSession = null;
  }).observe(root, { childList: true, subtree: true });
}
async function shortCover(canvas) {
  const out = document.createElement("canvas");
  const ratio = Math.min(1, 126 / canvas.width, 180 / canvas.height);
  out.width = Math.max(1, Math.round(canvas.width * ratio));
  out.height = Math.max(1, Math.round(canvas.height * ratio));
  let ctx = out.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(canvas, 0, 0, out.width, out.height);
  let small = "";
  for (let q of [0.76, 0.57, 0.39, 0.24]) {
    small = out.toDataURL("image/webp", q);
    if (thumbOK(small)) break;
  }
  if (!thumbOK(small)) {
    out.width = Math.max(1, Math.floor(out.width * 0.6));
    out.height = Math.max(1, Math.floor(out.height * 0.6));
    out.getContext("2d").drawImage(canvas, 0, 0, out.width, out.height);
    small = out.toDataURL("image/jpeg", 0.43);
  }
  // Avoid exhausting the existing encrypted sync document with photographs.
  const limit =
    D.books.reduce((n, b) => n + (thumbOK(b.cover) ? b.cover.length : 0), 0) +
    (photoSession?.items || []).reduce(
      (n, r) => n + (thumbOK(r.cover) ? r.cover.length : 0),
      0,
    );
  if (thumbOK(small) && limit + small.length < 300000) return small;
  if (!thumbOK(small)) throw Error("cover-size");
  if (
    !confirm(
      "동기화할 표지 용량이 가득 찼어요. 이번 표지는 이 기기에만 보관할까요?",
    )
  )
    return "";
  let key =
    "device:" +
    Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
      n.toString(16).padStart(2, "0"),
    ).join("");
  await storeImage(key, small);
  return key;
}
function makeCoverDraft(row, i, mode) {
  const known = D.books.find(
    (b) =>
      b.en === (row.en ?? language(row.title)) &&
      norm(b.title) === norm(row.title),
  );
  const sample = row.cover ? row : known || row;
  return `<div class="cover-tools" data-kind="${mode}" id="ct${i}"><div class="thumb-line"><div id="ctImg${i}">${cv(sample)}</div><div class="grow">${chip("coverFind:" + i, IC("Search", 16) + "표지 찾기")}${row.cover ? chip("coverDrop:" + i, "선택 해제") : ""}</div></div><div id="ctResult${i}"></div></div>`;
}
function draftInfo(i) {
  const mode = $("#ct" + i).dataset.kind,
    ref = mode === "ref",
    single = mode === "single";
  const row = single ? book(i) : ref ? refDrafts[i] : drafts[i];
  const get = (k) =>
    single
      ? row[k]
      : val(
          {
            title: ref ? "rb" : "t",
            author: ref ? "ra" : "u",
            isbn: ref ? "ri" : "i",
            publisher: ref ? "rp" : "p",
          }[k] + i,
        );
  return {
    mode,
    row,
    single,
    ref,
    title: get("title"),
    isbn: get("isbn"),
    author: get("author"),
    node: $("#ctResult" + i),
  };
}
function titleParts(t) {
  return t
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((s) => s.length > 1)
    .sort((a, b) => b.length - a.length);
}
function titleDistance(a, b) {
  if (
    !a ||
    !b ||
    Math.abs(a.length - b.length) > 2 ||
    Math.max(a.length, b.length) > 80
  )
    return 100;
  let d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let n = [i];
    for (let j = 1; j <= b.length; j++)
      n[j] = Math.min(
        d[j] + 1,
        n[j - 1] + 1,
        d[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    d = n;
  }
  return d[b.length];
}
function localMatches(q) {
  let k = norm(q);
  if (!k) return [];
  return D.books
    .filter(
      (b) =>
        !b.removed &&
        (b.img || b.cover) &&
        (isbn13(q)
          ? b.isbn === isbn13(q)
          : norm(b.title).includes(k) ||
            k.includes(norm(b.title)) ||
            (k.length > 2 &&
              titleDistance(k, norm(b.title)) <=
                Math.min(2, Math.ceil(k.length / 6)))),
    )
    .sort((a, b) => Number(norm(b.title) === k) - Number(norm(a.title) === k))
    .slice(0, 7)
    .map((b) => ({
      title: b.title,
      author: b.author,
      isbn: b.isbn,
      publisher: b.publisher,
      cover: b.cover || "starter:" + b.img,
      en: b.en,
    }));
}
function displayChoices(i, list) {
  const { node } = draftInfo(i);
  node.matchesList = list;
  const results = $("#coverChoices" + i);
  results.innerHTML =
    grid(list, (r, n) =>
      bt(
        "coverUse:" + i,
        cv(r) +
          `<span class="grow"><b>${E(r.title)}</b><span class="meta">${E([r.author, r.publisher, r.isbn].filter(Boolean).join(" · "))}</span></span>`,
        "panelrow",
        `data-option="${n}"`,
      ),
    ) ||
    '<p class="meta">일치하는 표지가 없어요. 제목 일부만 입력해 보세요.</p>';
}
function openCoverSearch(i) {
  const { title, isbn, node } = draftInfo(i),
    q = isbn13(isbn) || title || "";
  const words = titleParts(title || "").slice(0, 4);
  node.innerHTML =
    inp("coverQuery" + i, "제목 일부 또는 ISBN", q) +
    `<div class="filters">${grid(words, (w, n) => bt("word:" + i, E(w), "chip"))}</div>` +
    `<p class="meta">검색어만 도서관에 보냅니다. 같은 판본의 표지를 선택하세요.</p>` +
    `<div id="coverChoices${i}"></div>`;
  displayChoices(i, localMatches(q));
  node.scrollIntoView({ block: "nearest" });
}
function uniqueChoices(q, results, includeMissing = false) {
  const out = localMatches(q);
  let keys = new Set(out.map((b) => b.isbn || b.cover));
  for (let b of results) {
    const id = b.isbn || b.cover || b.title + "-" + b.publisher;
    if ((!b.cover && !includeMissing) || keys.has(id)) continue;
    keys.add(id);
    out.push(b);
  }
  return out;
}
async function searchCover(i) {
  const input = $("#coverQuery" + i),
    q = input.value.trim();
  if (!q) return toast("제목 일부나 ISBN을 입력하세요.");
  const el = $("#coverChoices" + i);
  el.innerHTML = info("도서관에서 찾는 중…");
  let list = uniqueChoices(q, await gs(q, 0));
  if (!input.isConnected || input.value.trim() !== q) return;
  if (!list.length && !isbn13(q)) {
    const word = titleParts(q).find((w) => w !== q);
    if (word) list = uniqueChoices(word, await gs(word, 0));
  }
  if (!input.isConnected || input.value.trim() !== q) return;
  displayChoices(i, list);
  if (isbn13(q))
    el.insertAdjacentHTML(
      "beforeend",
      chip("olCover:" + i, "Open Library에서 ISBN 표지 확인"),
    );
}
function chooseCover(i, h) {
  const { row, ref, single, node } = draftInfo(i);
  if (!h?.cover) return;
  if (single) {
    row.cover = h.cover;
    if (
      h.loc &&
      norm(row.title) === norm(h.title) &&
      (!row.isbn || row.isbn === h.isbn)
    ) {
      autoCatalog(row, h);
      attach(row, h.loc);
    }
    commit("표지를 저장했어요.", true);
    detail(i);
    return;
  }
  row.cover = h.cover;
  row.selection = h;
  if (h.title) {
    for (const [k, id] of Object.entries({
      title: ref ? "rb" : "t",
      author: ref ? "ra" : "u",
      publisher: ref ? "rp" : "p",
      isbn: ref ? "ri" : "i",
    })) {
      if (h[k]) $("#" + id + i).value = h[k];
    }
    $("#" + (ref ? "re" : "l") + i).value = h.en ?? language(h.title);
    if (ref) {
      const topic = referralTopic(h.title);
      if (topic && !val("rg" + i)) $("#rg" + i).value = topic;
    }
  }
  $("#ctImg" + i).innerHTML = cv(row);
  node.innerHTML = chip("coverDrop:" + i, "표지 선택 해제");
}
function assignCover(b, r) {
  if (!r?.cover && !r?.selection) return;
  if (r.selection?.title && norm(r.selection.title) !== norm(b.title)) return;
  if (r.cover) b.cover = r.cover;
  if (
    r.selection?.loc &&
    (!b.isbn || !r.selection.isbn || r.selection.isbn === b.isbn)
  )
    attach(b, r.selection.loc);
}
async function batchCover() {
  const entries = [...root.querySelectorAll(".cover-tools")]
    .map((el) => Number(el.id.slice(2)))
    .filter((i) => {
      const { ref, row, title } = draftInfo(i);
      return yes((ref ? "rt" : "take") + i) && !row.cover && title;
    })
    .slice(0, 10);
  if (!entries.length) return toast("표지가 없는 책을 선택하세요.");
  const el = $("#batchState");
  let matched = 0;
  for (const i of entries) {
    if (!el?.isConnected) return;
    const { title, isbn, author } = draftInfo(i),
      q = isbn13(isbn) || title;
    el.textContent = `${entries.indexOf(i) + 1} / ${entries.length}권 확인 중`;
    const exact = (r) =>
      isbn13(isbn)
        ? r.isbn === isbn13(isbn)
        : norm(r.title) === norm(title) &&
          (!author || norm(r.author).includes(norm(author)));
    let found = localMatches(q).filter(exact);
    if (found.length !== 1)
      found = uniqueChoices(q, await gs(q, 0)).filter(exact);
    if (!el.isConnected) return;
    const current = draftInfo(i);
    if (
      found.length === 1 &&
      current.title === title &&
      current.isbn === isbn &&
      !current.row.cover
    ) {
      chooseCover(i, found[0]);
      matched++;
    }
  }
  el.textContent = `${matched}권 연결 · 판본이 맞는지 확인하세요.`;
}
function batchButton() {
  return (
    chip("coverBatch", IC("Search", 16) + "선택한 책 표지 찾기 · 최대 10권") +
    `<p class="meta" id="batchState">책숲에 이미 있는 표지 중 제목이 일치하는 표지를 찾습니다.</p>`
  );
}
Object.assign(A, {
  coverFind: openCoverSearch,
  coverSearch: searchCover,
  coverBatch: batchCover,
  coverDrop: (i) => {
    const { row, node, single } = draftInfo(i);
    delete row.cover;
    delete row.selection;
    if (single) {
      commit("선택한 표지를 해제했어요.", true);
      detail(i);
      return;
    }
    $("#ctImg" + i).innerHTML = cv(row);
    node.innerHTML = "";
  },
  coverUse: (i, el) =>
    chooseCover(i, draftInfo(i).node.matchesList[Number(el.dataset.option)]),
  word: (i, el) => {
    $("#coverQuery" + i).value = el.textContent;
    return searchCover(i);
  },
  olCover: (i) => {
    const isbn = isbn13(val("coverQuery" + i));
    if (!isbn) return;
    const el = $("#coverChoices" + i),
      img = new Image();
    img.referrerPolicy = "no-referrer";
    img.onload = () => {
      if (el.isConnected && img.naturalWidth > 10)
        displayChoices(i, [
          { cover: "ol:" + isbn, isbn, title: draftInfo(i).title },
        ]);
      else toast("표지를 찾지 못했어요.");
    };
    img.onerror = () => toast("영문 표지 정보가 없거나 연결할 수 없어요.");
    img.src = coverUrl("ol:" + isbn);
  },
});
