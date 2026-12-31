let photoSession = null;
function photoEntry(p) {
  if ($("#holdings")) {
    $("#holdings").value = p.text || "";
    A.extractLoc();
    return;
  }
  const target = $("#singleCover") ? Number($("#singleCover").dataset.id) : -1;
  const src = p.jpeg ? "data:image/jpeg;base64," + p.jpeg : p.src;
  const img = new Image();
  img.onload = () => {
    photoSession = {
      target,
      ref: !!p.referral,
      img,
      lines: p.lines || [],
      text: p.text || "",
      isbn:
        isbn13(p.isbn) ||
        isbn13((p.text || "").replace(/[- ]/g, "").match(/97[89]\d{10}/)?.[0]),
      items: [],
      box: [0, 0, 1, 1],
      multi: false,
    };
    target >= 0 ? cropPhoto(false) : photoMenu();
  };
  img.onerror = () =>
    toast("이미지를 열 수 없어요. JPG 또는 PNG로 시도하세요.");
  img.src = src;
}
function pickDesktop(ref) {
  const file = document.createElement("input");
  file.type = "file";
  file.accept = "image/jpeg,image/png,image/webp";
  file.onchange = async () => {
    const f = file.files[0];
    if (!f) return;
    try {
      const raw = await createImageBitmap(f);
      const canvas = resizeArea(raw, [0, 0, 1, 1], 2400);
      raw.close();
      photoEntry({ src: canvas.toDataURL("image/jpeg", 0.9), referral: ref });
    } catch {
      toast("사진을 읽지 못했어요. JPG 또는 PNG를 선택하세요.");
    }
  };
  file.click();
}
function photoMenu() {
  const p = photoSession;
  sheet(
    "사진으로 등록",
    `<div id="photoFlow"><div class="photo-intro"><img alt="선택한 사진"><div><strong>어떤 사진인가요?</strong><p class="meta">${p.isbn ? "ISBN " + E(p.isbn) : p.text ? "사진에서 글자를 찾았어요." : "인식된 글자가 없어도 표지를 저장할 수 있어요."}</p></div></div>` +
      row(
        "cropOne",
        "책 표지 한 권",
        "사진 전체 또는 원하는 부분 저장",
        "BookOpen",
      ) +
      row(
        "cropMany",
        "여러 권 · 블로그 캡처",
        "사진에서 표지를 하나씩 선택",
        "Grid2X2",
      ) +
      (native
        ? row(
            "cropList",
            "제목 목록",
            "글자를 확인하고 표지 일괄 검색",
            "ListChecks",
          ) +
          (!p.ref
            ? row(
                "receiptText",
                "대출 영수증 · 대출 내역",
                "날짜와 제목만 가져오기",
                "FileText",
              )
            : "")
        : "") +
      (p.isbn
        ? row(
            "barcodeOnly",
            "ISBN으로 책 찾기",
            "뒷면 사진은 표지로 저장하지 않아요.",
            "ScanBarcode",
          )
        : "") +
      info(
        "사진 속 선택 영역만 작은 표지로 저장합니다. 원본 사진은 서버로 보내지 않습니다.",
      ) +
      "</div>",
  );
  $("#photoFlow img").src = p.img.src;
}
function resizeArea(img, box, edge, up = false) {
  const [x, y, w, h] = box,
    W = img.naturalWidth || img.width,
    H = img.naturalHeight || img.height;
  const scale = Math.min(up ? 3 : 1, edge / Math.max(1, W * w, H * h));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(W * w * scale));
  c.height = Math.max(1, Math.round(H * h * scale));
  const ctx = c.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, x * W, y * H, w * W, h * H, 0, 0, c.width, c.height);
  return c;
}
const clip = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
function setPhotoRect(box) {
  const p = photoSession;
  p.box = box;
  const [x, y, w, h] = box;
  Object.assign($("#cropBox").style, {
    left: x * 100 + "%",
    top: y * 100 + "%",
    width: w * 100 + "%",
    height: h * 100 + "%",
  });
}
function activateCrop() {
  const p = photoSession,
    stage = $("#cropStage");
  const pt = (e) => {
    let r = stage.getBoundingClientRect();
    return [
      clip((e.clientX - r.left) / r.width, 0, 1),
      clip((e.clientY - r.top) / r.height, 0, 1),
    ];
  };
  let drag;
  stage.onpointerdown = (e) => {
    if (!e.isPrimary || stage.classList.contains("pan")) return;
    e.preventDefault();
    stage.setPointerCapture(e.pointerId);
    const [x, y] = pt(e);
    drag = {
      x,
      y,
      start: p.box,
      type:
        e.target.dataset.corner ||
        (e.target.id === "cropBox" && p.box[2] * p.box[3] < 0.95
          ? "move"
          : "new"),
    };
  };
  stage.onpointermove = (e) => {
    if (!drag || !e.isPrimary) return;
    const [a, b] = pt(e),
      [x, y, w, h] = drag.start;
    if (drag.type === "move")
      return setPhotoRect([
        clip(x + a - drag.x, 0, 1 - w),
        clip(y + b - drag.y, 0, 1 - h),
        w,
        h,
      ]);
    let fromX = drag.x,
      fromY = drag.y;
    if (drag.type !== "new") {
      fromX = drag.type.includes("l") ? x + w : x;
      fromY = drag.type.includes("t") ? y + h : y;
    }
    if (Math.abs(fromX - a) < 0.025 || Math.abs(fromY - b) < 0.025) return;
    setPhotoRect([
      Math.min(a, fromX),
      Math.min(b, fromY),
      Math.abs(a - fromX),
      Math.abs(b - fromY),
    ]);
  };
  stage.onpointerup = stage.onpointercancel = () => {
    drag = null;
  };
  setPhotoRect(p.box);
}
function cropPhoto(multi, restore = false) {
  const p = photoSession;
  p.multi = multi;
  if (!restore) p.box = multi ? [0.05, 0.08, 0.41, 0.7] : [0, 0, 1, 1];
  const prior = p.items.length
    ? `<div class="cut-list">${grid(p.items, (r, i) => bt("cutDelete:" + i, cv(r) + `<span>${E(r.title)}</span>` + IC("X", 14), "cut-pill"))}</div>`
    : "";
  sheet(
    p.target >= 0 ? "표지 바꾸기" : multi ? "표지 여러 권 선택" : "표지 선택",
    `<div id="photoCrop">
 <p class="meta">모서리로 크기를 조절하고 안쪽을 끌어 이동하세요. 바깥쪽에서 드래그하면 다시 선택합니다.</p>
 <div id="cropScroll"><div id="cropStage"><img draggable="false" alt="표지를 선택할 사진"><div id="cropBox"><i data-corner="tl"></i><i data-corner="tr"></i><i data-corner="bl"></i><i data-corner="br"></i></div></div></div>
 <div class="crop-actions">${chip("fullCrop", "전체")}${chip("zoomCrop", "확대")}${bt("panCrop", "사진 이동", "chip", "hidden")}${p.target < 0 && !p.items.length ? link("photoMenu", "종류 변경") : ""}</div>
 ${prior}
 <p class="meta">선택한 부분의 축소본은 독서 기록에 저장되며 연결한 기기와 동기화됩니다.</p>
 ${primary("takeCut", p.target >= 0 ? "선택한 표지 저장" : "선택 영역으로 한 권 등록하기")}
 ${p.items.length ? primary("finishCuts", `담은 ${p.items.length}권 확인`) : ""}</div>`,
  );
  $("#cropStage").style.setProperty(
    "--aspect",
    p.img.naturalWidth / p.img.naturalHeight,
  );
  const img = $("#cropStage img");
  img.onload = () => {
    if (img.isConnected) activateCrop();
  };
  img.src = p.img.src;
  if (img.complete) activateCrop();
}
function regionOcr(c) {
  return new Promise((resolve) => {
    if (!native?.readRegion) return resolve(null);
    let tag = "region" + ++seq;
    const timer = setTimeout(() => {
      pending.delete(tag);
      resolve(null);
    }, 13000);
    pending.set(tag, (v) => {
      clearTimeout(timer);
      try {
        resolve(JSON.parse(v));
      } catch {
        resolve(null);
      }
    });
    try {
      native.readRegion(tag, c.toDataURL("image/jpeg", 0.94).split(",")[1]);
    } catch {
      pending.delete(tag);
      clearTimeout(timer);
      resolve(null);
    }
  });
}
function guessTitle(lines) {
  const usable = lines.filter(
    (l) =>
      l.text &&
      !/^(?:ISBN|저자|출판|글\s|그림\s|https?:)|^\s*[\d -]{9,}/i.test(
        l.text.trim(),
      ),
  );
  const h = Math.max(0, ...usable.map((l) => l.height));
  return usable
    .filter((l) => l.height >= h * 0.71)
    .sort((a, b) => a.y - b.y)
    .slice(0, 4)
    .map((l) => l.text.trim())
    .join(" ");
}
async function takeCut() {
  let p = photoSession,
    el = $('[data-a="takeCut"]');
  el.disabled = true;
  el.textContent = "표지 준비 중…";
  try {
    let box = p.box.slice(),
      [x, y, w, h] = box;
    let c = resizeArea(p.img, box, 1750, true);
    const cover = await shortCover(c);
    if (!cover || !el.isConnected) return;
    if (p.target >= 0) {
      book(p.target).cover = cover;
      commit("표지를 바꿨어요.", true);
      detail(p.target);
      return;
    }
    const lines = p.lines.filter(
      (l) => l.x >= x && l.y >= y && l.x <= x + w && l.y <= y + h,
    );
    const ocr = await regionOcr(c);
    if (!el.isConnected) return;
    let text =
      guessTitle(ocr?.lines || []) ||
      guessTitle(lines) ||
      ocr?.text?.split("\n")[0] ||
      "";
    const isbn = isbn13(ocr?.isbn) || (!p.multi ? p.isbn : "");
    const exact = D.books.find((b) => isbn && isbn === b.isbn);
    p.pending = { title: exact?.title || text, cover, isbn };
    editCut(ocr?.lines?.length ? ocr.lines : lines);
  } finally {
    if (el.isConnected) {
      el.disabled = false;
      el.textContent = "선택한 부분 사용";
    }
  }
}
function editCut(lines) {
  const p = photoSession,
    r = p.pending;
  p.words = lines
    .map((l) => l.text.trim())
    .filter(Boolean)
    .slice(0, 25);
  sheet(
    "제목 확인",
    `<div id="photoFlow"><div class="row detail">${cv(r)}<div class="grow"><strong>${r.cover ? "선택한 표지" : "바코드로 등록"}</strong><p class="meta">글자가 깨졌다면 제목 일부만 입력하고 검색하세요.</p></div></div>
 ${inp("cutTitle", "책 제목", r.title)}<div class="word-row">${grid(p.words, (s, i) => chip("cutWord:" + i, E(s)))}</div>
 ${inp("cutISBN", "ISBN · 선택", r.isbn)}
 ${chip("cutSearch", "제목 또는 ISBN으로 검색")}${native && r.cover ? chip("cutRetry", "글자 대비 높여 다시 읽기") : ""}
 <div id="cutResults"></div>
 ${primary("keepCut", p.multi ? "이 책 담고 다음 표지 선택" : "등록 정보 확인")}
 ${p.multi ? primary("lastCut", "이 책까지 담고 확인") : ""}
 ${chip("backToCrop", "다시 선택")}</div>`,
  );
}
function highContrast(c) {
  const context = c.getContext("2d"),
    buffer = context.getImageData(0, 0, c.width, c.height),
    data = buffer.data;
  for (let i = 0; i < data.length; i += 4) {
    const light = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
    data[i] = data[i + 1] = data[i + 2] = 128 + (light - 128) * 1.75;
  }
  context.putImageData(buffer, 0, 0);
  return c;
}
async function retryCut() {
  const p = photoSession,
    c = highContrast(resizeArea(p.img, p.box, 1960, true));
  let el = $("#cutResults");
  el.innerHTML = info("휴대폰에서 다시 읽고 있어요.");
  let ocr = await regionOcr(c);
  if (!el.isConnected) return;
  const words = ocr?.lines?.map((l) => l.text).filter(Boolean) || [];
  if (!words.length) {
    el.innerHTML = info("인식된 글자가 없어요. 제목 일부로 찾아보세요.");
    return;
  }
  p.words = words;
  $(".word-row").innerHTML = grid(words, (s, i) => chip("cutWord:" + i, E(s)));
  el.innerHTML = info("위의 인식된 줄을 누르면 제목에 입력돼요.");
}
async function cutSearch() {
  const q = isbn13(val("cutISBN")) || val("cutTitle"),
    el = $("#cutResults");
  if (!q) return toast("제목 일부나 ISBN을 입력하세요.");
  el.innerHTML = info("책숲에서 찾는 중…");
  let results = uniqueChoices(q, await gs(q, 0), true);
  if (!el.isConnected) return;
  if (!results.length) {
    const term = titleParts(q).find((t) => t !== q);
    if (term) results = uniqueChoices(term, await gs(term, 0), true);
  }
  if (!el.isConnected) return;
  photoSession.options = results;
  el.innerHTML =
    grid(results, (r, i) =>
      bt(
        "pickResult:" + i,
        cv(r) +
          `<span class="grow"><b>${E(r.title)}</b><span class="meta">${E([r.author, r.publisher].filter(Boolean).join(" · "))}</span></span>`,
        "panelrow",
      ),
    ) ||
    info(
      "일치하는 자료를 찾지 못했어요. 제목을 직접 입력하거나 ISBN을 비우고 짧은 단어로 검색하세요.",
    );
}
function keepCut(finish) {
  const p = photoSession,
    r = p.pending;
  if (!val("cutTitle")) return toast("책 제목을 확인하세요.");
  const isbn = val("cutISBN") ? isbn13(val("cutISBN")) : "";
  if (val("cutISBN") && !isbn)
    return toast("ISBN 13자리를 확인하거나 비워 주세요.");
  if (r.selection && norm(r.selection.title) !== norm(val("cutTitle"))) {
    delete r.selection;
    delete r.author;
    delete r.publisher;
  }
  r.title = val("cutTitle");
  r.isbn = isbn;
  r.en = language(r.title);
  p.items.push(r);
  if (finish || !p.multi) finishCuts();
  else {
    const [x, y, w, h] = p.box;
    p.box = [Math.min(1 - w, x + w + 0.02), y, w, h];
    cropPhoto(true, true);
  }
}
function finishCuts() {
  const p = photoSession;
  if (!p.items.length) return toast("표지를 먼저 담아 주세요.");
  if (p.ref) {
    const extra = refText ? parseLines(refText) : [];
    const rows = [...extra, ...p.items];
    refText = rows.map((r) => r.title).join("\n");
    refReview(rows);
  } else preview(p.items, 0);
}
function listText(value) {
  const p = photoSession;
  sheet(
    "제목 목록 읽기",
    `<div id="photoFlow"><details><summary>원본과 비교하기</summary><img alt="원본 사진" style="width:100%"></details>
 <p class="meta">흐리거나 깨진 글자가 있으면 대비를 높여 다시 읽거나 직접 고쳐 주세요. 다시 읽으면 아래 내용이 바뀝니다.</p>
 <div class="crop-actions">${chip("listRetry", "대비 높여 다시 읽기")}${chip("listNormal", "처음 결과")}</div>
 <textarea id="listPhotoText" style="min-height:200px" placeholder="한 줄에 한 권씩 제목 입력">${E(value)}</textarea>
 ${primary("listApply", "이 내용으로 계속")}${chip("photoMenu", "사진으로 돌아가기")}</div>`,
  );
  $("#photoFlow img").src = p.img.src;
}
Object.assign(A, {
  photoMenu,
  cropOne: () => cropPhoto(false),
  cropMany: () => cropPhoto(true),
  fullCrop: () => setPhotoRect([0, 0, 1, 1]),
  zoomCrop: () => {
    const frame = $("#cropScroll"),
      wide = frame.classList.toggle("wide");
    $("#cropStage").classList.remove("pan");
    const pan = $('[data-a="panCrop"]');
    pan.hidden = !wide;
    pan.textContent = "사진 이동";
    $('[data-a="zoomCrop"]').textContent = wide ? "축소" : "확대";
    if (wide) {
      const [x, y, w, h] = photoSession.box;
      frame.scrollTop =
        (y + h / 2) * frame.scrollHeight - frame.clientHeight / 2;
      frame.scrollLeft =
        (x + w / 2) * frame.scrollWidth - frame.clientWidth / 2;
    }
  },
  panCrop: () => {
    const moving = $("#cropStage").classList.toggle("pan");
    $('[data-a="panCrop"]').textContent = moving ? "영역 선택" : "사진 이동";
  },
  takeCut,
  cutRetry: retryCut,
  cutSearch,
  cutWord: (i) => {
    $("#cutTitle").value = photoSession.words[i];
  },
  backToCrop: () =>
    photoSession.pending.cover
      ? cropPhoto(photoSession.multi, true)
      : photoMenu(),
  keepCut: () => keepCut(false),
  lastCut: () => keepCut(true),
  finishCuts,
  cutDelete: (i) => {
    photoSession.items.splice(i, 1);
    cropPhoto(true, true);
  },
  pickResult: (i) => {
    let p = photoSession,
      r = p.options[i];
    p.pending.selection = r;
    Object.assign(p.pending, {
      author: r.author,
      publisher: r.publisher,
      cover: p.pending.cover || r.cover,
    });
    $("#cutTitle").value = r.title;
    $("#cutISBN").value = r.isbn || "";
    $("#cutResults").innerHTML = info(E(r.title) + " · 선택했어요.");
  },
  barcodeOnly: () => {
    let p = photoSession;
    p.pending = { title: "", isbn: p.isbn };
    editCut([]);
    return cutSearch();
  },
  receiptText: () => paste(photoSession.text),
  cropList: () => listText(photoSession.text),
  listNormal: () => listText(photoSession.text),
  listRetry: async () => {
    const p = photoSession,
      btn = $('[data-a="listRetry"]');
    btn.disabled = true;
    btn.textContent = "다시 읽는 중…";
    try {
      let c = highContrast(resizeArea(p.img, [0, 0, 1, 1], 2020, true));
      const result = await regionOcr(c);
      if (!btn.isConnected) return;
      if (!result?.text)
        return toast("글자를 읽지 못했어요. 제목을 직접 입력할 수 있어요.");
      listText(result.text);
    } finally {
      if (btn.isConnected) {
        btn.disabled = false;
        btn.textContent = "대비 높여 다시 읽기";
      }
    }
  },
  listApply: () => {
    const p = photoSession,
      text = val("listPhotoText");
    if (!text) return toast("한 줄 이상 입력해 주세요.");
    if (p.ref) scanRef(text);
    else paste(text);
  },
  coverCam: () => native.pick(1),
  coverGallery: () => (native ? native.pick(2) : pickDesktop(false)),
  desktopPhoto: () => pickDesktop(false),
  desktopRef: () => {
    captureRef();
    pickDesktop(true);
  },
});
