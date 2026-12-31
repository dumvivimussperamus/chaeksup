let refText = "",
  refSource = "",
  refDrafts = [],
  refISBN = "";
function showReferrals() {
  reset();
  ft = 8;
  if (
    !D.books.some((b) => b.referral && !b.removed && b.en === lang) &&
    D.books.some((b) => b.referral && !b.removed && b.en !== lang)
  )
    lang = 1 - lang;
  go(1);
}
function referralInput() {
  sheet(
    "추천받은 책 등록",
    (native
      ? `<div class="actions">${bt("refCamera", IC("Camera", 19) + "사진 찍기", "primary")}${bt("refAlbum", IC("ScanText", 19) + "사진첩", "secondary")}</div>` +
        row(
          "refDrive",
          "구글 드라이브 바로가기",
          "‘새로 등록할 책’ 폴더에 사진 올리기",
          "FolderUp",
        )
      : primary("desktopRef", IC("ScanText") + "사진 파일에서 표지 선택")) +
      inp(
        "refSource",
        "추천 출처 · 선택",
        refSource,
        "text",
        'placeholder="예: 담임 선생님, 친구, 블로그" maxlength="120"',
      ) +
      `<label for="refText">책 제목 · 한 줄에 한 권</label><textarea id="refText" placeholder="긴긴밤 | 루리&#10;Frog and Toad Are Friends">${E(refText)}</textarea>` +
      `<p class="meta">표지에 함께 찍힌 문구를 지우고 제목을 확인하세요. 저자는 제목 뒤에 | 로 구분해 적을 수 있어요.</p>` +
      (refISBN
        ? `<p class="meta">인식한 ISBN ${E(refISBN)}</p>` +
          ""
        : "") +
      primary("refPreview", "등록할 책 확인") +
      (refText.includes("\n")
        ? chip("refJoin", "여러 줄을 한 제목으로 합치기")
        : ""),
  );
}
function captureRef() {
  refText = val("refText");
  refSource = val("refSource");
}
function scanRef(raw) {
  if ($("#refText")) captureRef();
  if (!raw.trim()) return toast("글씨가 보이도록 다시 찍어 주세요.");
  let isbn = raw.replace(/[- ]/g, "").match(/97[89]\d{10}/)?.[0];
  const cleaned = raw
    .split(/\r?\n/)
    .flatMap((line) => {
      let titles = [...line.matchAll(/[《〈「『]([^》〉」』]+)[》〉」』]/gu)];
      if (titles.length) return titles.map((m) => m[1].trim());
      return [
        line
          .trim()
          .replace(/^(?:[•●▪◦▶✓✔★○◆✓·-]|\d+[.)]|[①-⑳])\s*/u, "")
          .replace(/^(?:제목|서명|도서명)\s*[:：]\s*/, "")
          .trim(),
      ];
    })
    .filter(
      (v) =>
        v &&
        !/^(?:ISBN|https?:|추천\s*(?:도서|책)\s*(?:목록|리스트)?$|(?:출판사|저자|지은이|글|그림|가격)\s*[:：]|[0-9 -]+원?$)/i.test(
          v,
        ),
    );
  refISBN = refText ? "" : isbn || "";
  refText = [refText, ...cleaned].filter(Boolean).join("\n");
  referralInput();
}
function findReferralBook(r) {
  return D.books.find(
    (b) =>
      b.en === r.en &&
      (r.isbn && b.isbn
        ? norm(r.isbn) === norm(b.isbn)
        : norm(b.title) === norm(r.title) &&
          (!b.author || !r.author || norm(b.author) === norm(r.author))),
  );
}
function refReview(fromPhoto) {
  if (!Array.isArray(fromPhoto)) captureRef();
  const lines = refText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return toast("사진을 추가하거나 제목을 입력하세요.");
  if (lines.length > 100) return toast("한 번에 100권까지 나눠서 등록하세요.");
  refDrafts = Array.isArray(fromPhoto)
    ? fromPhoto
    : lines.map((s) => {
        let [title, author = "", publisher = "", isbn = ""] = s
          .replace(/^(?:[•●▪·-]|\d+[.)])\s*/, "")
          .split(/[|\t]/)
          .map((x) => x.trim());
        return {
          title,
          author,
          publisher,
          isbn: isbn || (lines.length === 1 ? refISBN : ""),
          en: language(title),
        };
      });
  sheet(
    "추천 도서 확인",
    `<p class="meta">${E(refSource || "출처 미입력")} · ${refDrafts.length}권</p>` +
      info(
        "등록할 책만 체크하세요. 이미 있는 책은 기존 기록에 출처를 추가합니다. 영어책은 난이도를 확인하면 맞춤 추천에도 반영돼요.",
      ) +
      batchButton() +
      grid(refDrafts, (r, i) => {
        const b = findReferralBook(r);
        const knownLevel =
          b &&
          !b.referral?.unknown &&
          (b.img || b.custom || b.why || b.referral);
        return `<div class="ref-draft">${ck("rt" + i, `${i + 1}번째 책${b ? " · 기존 책과 연결" : ""}`, true)}
    ${inp("rb" + i, "책 제목", r.title)}${makeCoverDraft(r, i, "ref")}
    <div class="forms"><div>${sel("re" + i, "언어", langs, r.en)}</div><div>${sel("rl" + i, "예상 난이도", ["미확인", ...levels], knownLevel ? b.level + 1 : 0)}</div></div>
    ${inp("rg" + i, "관심사", b?.topic || referralTopic(r.title), "text", 'placeholder="농구, 과학, 모험 등"')}
    <details><summary>저자 · 출판사 · ISBN</summary>${inp("ra" + i, "저자", r.author || b?.author)}${inp("rp" + i, "출판사", r.publisher || b?.publisher)}${inp("ri" + i, "ISBN", r.isbn || b?.isbn)}</details></div>`;
      }) +
      ck("refPick", "도서관에서 찾을 목록에도 추가") +
      `<div id="refVisit" hidden>${sel("refBranch", "방문할 도서관", libs, D.branch)}</div>` +
      (refDrafts.some((r) => r.cover) ? "" : chip("refBack", "원문 수정")) +
      `<div class="sticky">${primary("refStore", "선택한 책 등록")}</div>`,
  );
}
function saveRefs() {
  const values = [];
  for (let i = 0; i < refDrafts.length; i++) {
    if (!yes("rt" + i)) continue;
    let r = {
      title: val("rb" + i),
      author: val("ra" + i),
      en: num("re" + i),
      publisher: val("rp" + i),
      isbn: val("ri" + i).replace(/[- ]/g, ""),
    };
    if (!norm(r.title)) return toast(`${i + 1}번째 제목을 확인하세요.`);
    values.push({
      idx: i,
      r,
      topic: val("rg" + i) || referralTopic(r.title),
      level: num("rl" + i) - 1,
    });
  }
  if (!values.length) return toast("한 권 이상 선택해 주세요.");
  const ids = new Set(),
    pick = yes("refPick");
  if (pick) D.branch = num("refBranch");
  let kept = 0;
  for (let { r, topic, level, idx } of values) {
    let foundBook = findReferralBook(r);
    let b = add({
      ...r,
      topic: topic || "기타",
      field: fields.includes(topic) ? topic : "기타",
      level: level < 0 ? 1 : level,
    });
    assignCover(b, refDrafts[idx]);
    if (ids.has(b.id)) continue;
    if (b.referral) kept++;
    if (topic) b.topic = topic;
    let sources = new Set([
      ...(b.referral?.sources || []),
      ...(refSource ? [refSource] : []),
    ]);
    let unknown = level < 0;
    if (
      level >= 0 &&
      (!foundBook ||
        b.referral?.unknown ||
        b.level !== level ||
        !(b.img || b.why))
    ) {
      b.level = level;
      b.custom = true;
    }
    b.referral = { sources: [...sources], date: today(), unknown };
    b.registered = true;
    ids.add(b.id);
    if (pick && !selected().includes(b.id)) selected().push(b.id);
  }
  refText = refISBN = refSource = "";
  refDrafts = [];
  reset();
  lang = book([...ids][0]).en;
  ft = 8;
  page = 1;
  marked = [];
  commit(
    `추천받은 책 ${ids.size}권${kept ? " · 기존 추천 " + kept + "권 포함" : ""}`,
    true,
  );
  $(".main").scrollTop = 0;
}
function refManage(i) {
  const b = book(i);
  sheet(
    "추천 정보",
    `<h3>${E(b.title)}</h3>` +
      inp(
        "sourceEdit",
        "추천 출처 · 여러 곳은 쉼표로 구분",
        b.referral?.sources?.join(", "),
      ) +
      inp(
        "topicEdit",
        "관심사",
        b.topic === "기타" ? referralTopic(b.title) : b.topic,
      ) +
      sel(
        "levelEdit",
        "예상 난이도",
        ["미확인", ...levels],
        b.referral?.unknown ? 0 : b.level + 1,
      ) +
      primary(
        "refChange:" + i,
        b.referral ? "추천 정보 저장" : "추천받은 책에 추가",
      ) +
      (b.referral ? chip("unref:" + i, "추천받은 목록에서만 빼기") : ""),
  );
}
function refTag(b) {
  const label = referralMatch(b);
  return `<span class="ref-note"><b class="${label === "맞춤 추천" ? "good" : ""}">${label}</b> ${E(b.referral.sources.join(", ") || "추천받은 책")}${b.own && read(b) ? " · 보유" : ""}</span>`;
}
Object.assign(A, {
  referrals: showReferrals,
  refNew: () => {
    refText = refSource = refISBN = "";
    referralInput();
  },
  refDrive: () => native.openDriveInbox(),
  refCamera: () => {
    captureRef();
    native.pick(6);
  },
  refAlbum: () => {
    captureRef();
    native.pick(7);
  },
  refJoin: () => {
    $("#refText").value = val("refText").replace(/\s*\n\s*/g, " ");
  },
  refLookup: async () => {
    const input = $("#refText"),
      isbn = refISBN;
    toast("도서관에서 제목을 찾고 있어요.");
    const hits = await gs(isbn, 0);
    if (!input?.isConnected || isbn !== refISBN) return;
    if (!hits.length)
      return toast("제목을 확인할 수 없어요. 직접 입력해 주세요.");
    const h = hits[0];
    input.value = [h.title, h.author, h.publisher, isbn].join(" | ");
    toast("제목과 판본을 확인하세요.");
  },
  refBack: referralInput,
  refPreview: refReview,
  refStore: saveRefs,
  refManage,
  refChange: (i) => {
    const b = book(i),
      level = num("levelEdit") - 1;
    b.referral = {
      sources: [
        ...new Set(
          val("sourceEdit")
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        ),
      ],
      date: b.referral?.date || today(),
      unknown: level < 0,
    };
    b.topic = val("topicEdit") || "기타";
    b.registered = true;
    if (level >= 0) {
      b.level = level;
      b.custom = true;
    }
    commit("추천 정보를 저장했어요.", true);
  },
  unref: (i) => {
    delete book(i).referral;
    commit("추천 목록에서 뺐어요. 책장과 기록은 유지됩니다.", true);
  },
});
