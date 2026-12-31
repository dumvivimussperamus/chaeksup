function settings() {
  sheet(
    "설정과 데이터 관리",
    inp("focus", "요즘 관심사", D.focus) +
      chip("changeFocus", "관심사 저장") +
      row("pairMenu", "휴대폰 · 노트북 연결", pairLabel(), "RefreshCw") +
      row("layout", "홈 화면 편집", "순서와 표시할 항목", "SlidersHorizontal") +
      row("alerts", "반납 알림", "시간과 날짜 설정", "Bell") +
      heading("백업과 복원") +
      info(
        "이 기기에 자동 저장합니다. 앱을 삭제하거나 브라우저 데이터를 지우기 전에 파일로 백업해 주세요.",
      ) +
      row(
        "xlsx",
        "엑셀 내보내기",
        "독서 기록 · 대출 · 소장처 · 복원본",
        "FileText",
      ) +
      row("json", "전체 백업", "휴대폰과 PC 간 옮기기", "BookCopy") +
      row(
        "import",
        "복원 또는 대출 이력 가져오기",
        "JSON · XLSX · 텍스트",
        "History",
      ) +
      row(
        "connect",
        "개인 서버 · AI 설정",
        config.url ? "개인 서버 설정됨" : "연결 안 됨",
        "Settings2",
      ) +
      `<p class="meta space">책숲 공개판</p>`,
  );
}
function filterForm() {
  sheet(
    "상세 필터",
    sel("fl", "난이도", ["전체", ...levels], (filters.level ?? -1) + 1) +
      sel(
        "ff",
        "분야",
        ["전체", ...fields],
        fields.indexOf(filters.field) + 1,
      ) +
      inp("series", "시리즈", filters.series) +
      inp("max", "최대 쪽수 · 분량이 있는 책만", filters.max, "number") +
      ck("comic", "만화 제외", filters.comic) +
      ck("own", "보유 도서 제외", filters.own) +
      ck("read", "이미 읽은 책 제외", filters.read) +
      primary("apply", "필터 적용") +
      chip("clear", "초기화"),
  );
}
function reset() {
  filters = {};
  query = "";
  only = false;
  ft = 0;
  limit = 10;
}
function search(q) {
  if (ft === 8) {
    query = q.trim();
    limit = 10;
    return render();
  }
  reset();
  if (/영어책|영어로|원서/.test(q)) lang = 1;
  if (/한국어|한글책/.test(q)) lang = 0;
  if (/쉬운|쉽게|더 쉽/.test(q)) filters.level = 0;
  if (/어려운|도전/.test(q)) filters.level = 2;
  if (/혼자 읽/.test(q)) filters.level = 1;
  let topic = [
    D.focus,
    "농구",
    "동물",
    "과학",
    "모험",
    "판타지",
    "역사",
    "유머",
    "인문",
    "사회",
    "수학",
  ].find((t) => t && q.includes(t));
  query = topic && /(찾아|추천|관한|읽을)/.test(q) ? topic : q.trim();
  render();
}
Object.assign(A, {
  settings,
  changeFocus: () => {
    D.focus = val("focus");
    commit("관심사를 바꿨어요.");
  },
  close,
  go,
  undo: () => {
    if (undo) {
      D = JSON.parse(undo);
      marked = [];
      commit("변경을 취소했어요.");
    }
  },
  moreHome: () => {
    reset();
    go(1);
  },
  hen: (i) => {
    lang = i;
    render(true);
  },
  lang: (i) => {
    lang = i;
    limit = 10;
    render();
  },
  more: () => {
    limit += 10;
    render(true);
  },
  list: (i) => {
    if (i === 8 || ft === 8) {
      query = "";
      filters = {};
      only = false;
    }
    ft = ft === i ? 0 : i;
    limit = 10;
    render();
  },
  avail: () => {
    only = !only;
    render();
  },
  clear: () => {
    reset();
    render();
  },
  filters: filterForm,
  apply: () => {
    filters = {};
    if (num("fl")) filters.level = num("fl") - 1;
    if (num("ff")) filters.field = fields[num("ff") - 1];
    for (let k of ["series", "max"]) if (val(k)) filters[k] = val(k);
    for (let k of ["read", "comic", "own"]) if (yes(k)) filters[k] = true;
    render();
  },
  branches: () =>
    sheet(
      "방문할 도서관",
      grid(libs, (t, j) =>
        row(
          "branch:" + j,
          t,
          "선택한 책 " + D.pick[j].length + "권",
          D.branch === j ? "Check" : "Library",
        ),
      ),
    ),
  branch: (i) => {
    D.branch = i;
    commit();
  },
  pick: (i) => {
    toggle(selected(), i);
    if (found().includes(i)) toggle(found(), i);
    commit();
  },
  pickDetail: (i) => {
    A.pick(i);
    if (selected().includes(i)) go(3);
  },
  found: (i) => {
    toggle(found(), i);
    commit();
  },
  hidefound: () => {
    manual = !manual;
    render(true);
  },
  clearFound: () => {
    const completed = new Set(found());
    D.pick[D.branch] = selected().filter((id) => !completed.has(id));
    D.found[D.branch] = [];
    commit("찾은 책을 이번 방문 목록에서 뺐어요.", true);
  },
  save: (i) => {
    book(i).saved = !book(i).saved;
    commit(book(i).saved ? "찜했어요." : "찜을 해제했어요.");
  },
  shelf: (i) => {
    shelf = i;
    marked = [];
    render();
  },
  sreset: () => {
    searchShelf = "";
    marked = [];
    render();
  },
  loanTab: (i) => {
    tabLoan = i;
    marked = [];
    render();
  },
  mark: (i) => {
    toggle(marked, i);
    render(true);
  },
  select: (i) => A.mark(i),
  all: () => {
    marked = marked.length === active().length ? [] : active().map((l) => l.id);
    render(true);
  },
  group: (i) => {
    let ids = dueGroups()[i][2].map((l) => l.id);
    marked = ids.every((id) => marked.includes(id))
      ? marked.filter((id) => !ids.includes(id))
      : [...new Set([...marked, ...ids])];
    render(true);
  },
  byMonth: () => {
    month = val("month");
    render();
  },
  byYear: () => {
    month = val("month").slice(0, 4);
    render();
  },
  byAll: () => {
    month = "";
    render();
  },
  similar: (i) => {
    reset();
    let b = book(i);
    lang = b.en;
    filters.level = b.level;
    query = b.topic;
    go(1);
  },
});
let press;
root.addEventListener("pointerdown", (e) => {
  if (page === 0 && e.target.closest(".section"))
    press = setTimeout(layout, 650);
});
for (let name of ["pointerup", "pointercancel", "pointermove"])
  root.addEventListener(name, () => clearTimeout(press));
const config = JSON.parse(localStorage.getItem("forest-connection") || "{}");
let syncing = false,
  timer,
  change = 0;
function remember() {
  localStorage.setItem("forest-connection", JSON.stringify(config));
}
function dirty() {
  if (pair) queuePair(750);
  change++;
  if (config.url) {
    config.dirty = true;
    remember();
    if (!pair && config.auto) {
      clearTimeout(timer);
      timer = setTimeout(() => sync().catch(failed), 2000);
    }
  }
}
function failed(err) {
  console.error(err);
  toast("처리하지 못했어요. 연결과 입력 내용을 확인해 주세요.");
}
async function api(path, data) {
  if (!config.url) throw Error("offline");
  const resp = await fetch(config.url + "/" + path, {
    method: data ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + config.token,
      "Content-Type": "application/json",
    },
    body: data ? JSON.stringify(data) : undefined,
    redirect: "error",
    cache: "no-store",
  });
  if (!resp.ok) throw Error("HTTP " + resp.status);
  return resp.json();
}
async function sync(action = "") {
  if (pair) return toast("책숲 자동 동기화가 연결되어 있어요.");
  if (syncing) return;
  syncing = true;
  try {
    let remote = await api("state");
    if (
      action === "pull" ||
      (remote.rev > config.rev && !config.dirty && config.rev > 0)
    ) {
      if (!remote.data) return toast("서버에 백업이 없어요.");
      if (
        !action &&
        ($(".layer") || document.activeElement?.matches("input,textarea"))
      )
        return;
      if (action && !confirm("기기 기록 전체를 서버 기록으로 바꿀까요?"))
        return;
      let data = validate(remote.data);
      localStorage.setItem(key, JSON.stringify(data));
      D = data;
      marked = [];
      undo = "";
      config.rev = remote.rev;
      config.dirty = false;
      remember();
      schedule();
      go(0);
      toast("서버 기록을 불러왔어요.");
      return;
    }
    if (action !== "push" && remote.rev !== config.rev)
      return sheet(
        "동기화할 기록 선택",
        info(
          "서버와 이 기기의 기록이 달라요. 먼저 파일로 백업한 후 유지할 쪽을 선택하세요.",
        ) +
          chip("json", "현재 기기 백업") +
          primary("pull", "서버 기록 유지") +
          primary("push", "이 기기 기록 유지"),
      );
    if (!config.dirty && !action && remote.rev) {
      toast("이미 동기화되어 있어요.");
      return;
    }
    if (
      action === "push" &&
      !confirm("서버 기록 전체를 이 기기 내용으로 교체할까요?")
    )
      return;
    let c = change,
      r = await api("state", { rev: remote.rev, data: D });
    config.rev = r.rev;
    config.dirty = c !== change;
    remember();
    if (config.dirty) dirty();
    else toast("동기화했어요.");
  } finally {
    syncing = false;
  }
}
Object.assign(A, {
  connect: () =>
    sheet(
      "개인 서버 · AI 설정",
      info(
        "직접 관리하는 HTTPS 서버만 연결하세요. 동기화는 전체 기록을 저장합니다. AI 기능은 누를 때만 요청하며 API 비용이 발생할 수 있어요. OpenAI 키는 이곳에 입력하지 마세요.",
      ) +
        inp("url", "개인 서버 주소", config.url, "url") +
        inp("token", "전용 접속 암호", config.token, "password") +
        ck("auto", "변경 시 자동 동기화", config.auto) +
        primary("configure", "연결 정보 저장") +
        (config.url
          ? chip("sync", "지금 동기화") + chip("disconnect", "연결 해제")
          : ""),
    ),
  configure: () => {
    let u = val("url").replace(/\/+$/, "");
    if (
      !/^https:\/\/[a-zA-Z0-9.-]+(:\d+)?$/.test(u) ||
      val("token").length < 24 ||
      val("token").startsWith("sk-")
    )
      return toast("HTTPS 주소와 전용 암호를 확인하세요.");
    Object.assign(config, {
      url: u,
      token: val("token"),
      auto: !pair && yes("auto"),
      dirty: true,
      rev: u === config.url ? config.rev : 0,
    });
    remember();
    if (config.auto) return sync();
    A.connect();
  },
  disconnect: () => {
    clearTimeout(timer);
    Object.assign(config, { url: "", token: "", auto: false, rev: 0 });
    remember();
    settings();
  },
  sync: () => sync(),
  pull: () => sync("pull"),
  push: () => sync("push"),
  suggest: () =>
    sheet(
      "다른 책 추천받기",
      inp("want", "원하는 책", query || D.focus) +
        primary("local", "책숲에서 추천 찾기") +
        chip("wantLookup", "도서관에서 검색") +
        heading("AI로 새 후보 찾기") +
        info(
          config.url
            ? "관심사와 최근 평가, 읽은 책 제목을 전송해요. 추천 정보는 도서관에서 확인하세요."
            : "개인 서버를 연결하면 새 제목을 제안받을 수 있어요.",
        ) +
        primary(
          config.url ? "ai" : "connect",
          config.url ? "AI로 추천받기" : "서버 설정",
        ),
    ),
  local: () => search(val("want")),
  wantLookup: () => lookup(val("want")),
  ai: async () => {
    let el = $("#want");
    toast("추천을 요청했어요.");
    let r = await api("recommend", {
      en: lang,
      focus: D.focus,
      want: el.value,
      exclude: D.books
        .filter((b) => b.en === lang)
        .slice(-80)
        .map((b) => b.title)
        .concat(D.past),
      ratings: D.reads
        .slice(-15)
        .map((r) => [book(r.id).title, r.stars, r.level, r.way]),
    });
    if (!el.isConnected) return;
    aiList = r.items
      .slice(0, 10)
      .map((x) => ({
        ...clean(x),
        en: lang,
        level: [0, 1, 2].includes(x.level) ? x.level : 1,
        why: String(x.why || ""),
        topic: String(x.topic || "기타"),
      }))
      .filter(
        (b) =>
          b.title &&
          !known(b) &&
          !D.books.some(
            (x) => x.en === lang && norm(x.title) === norm(b.title),
          ),
      );
    sheet(
      "추천 후보 · 확인 필요",
      grid(aiList, (b, i) =>
        row("aiAdd:" + i, E(b.title), E(b.author + " · " + b.why), "Sparkles"),
      ) || info("새로운 후보가 없어요."),
    );
  },
  aiAdd: (i) => {
    let b = add(aiList[i]);
    b.saved = true;
    commit();
    detail(b.id);
  },
  aiParse: async () => {
    if (!config.url) return toast("설정에서 개인 서버를 연결해 주세요.");
    if (
      !confirm(
        "이 텍스트를 개인 서버와 OpenAI에 보낼까요? 회원번호와 이름은 먼저 지워 주세요.",
      )
    )
      return;
    rawText = val("raw");
    let r = await api("parse", { text: rawText });
    preview(r.items.map(clean));
  },
});
function clean(x) {
  return Object.fromEntries(
    [
      "title",
      "author",
      "publisher",
      "isbn",
      "series",
      "field",
      "start",
      "end",
    ].map((k) => [k, String(x[k] || "").slice(0, 250)]),
  );
}
document.addEventListener("click", async (e) => {
  let el = e.target.closest("[data-a]");
  if (!el) {
    if (e.target.classList.contains("layer")) close();
    return;
  }
  // "이름:번호" 또는 여러 값 "이름:값:값…"(공개판의 아이·일정 단추)
  let [a, ...rest] = el.dataset.a.split(":"),
    i = rest[0],
    args = rest.length > 1 ? rest.map((x) => (/^-?\d+$/.test(x) ? Number(x) : x)) : [Number(i)];
  try {
    if (kidBlocked(a, Number(i))) return gate(() => A[a](...args, el));
    await A[a](...args, el);
  } catch (err) {
    failed(err);
  }
});
document.addEventListener("submit", (e) => {
  e.preventDefault();
  if (e.target.id === "todoForm") return A.todoAdd();
  if (e.target.id === "habForm") return A.habAdd();
  let q = e.target.querySelector("input").value;
  if (e.target.id === "refFind") {
    refQ = q.trim();
    return render(true);
  }
  if (e.target.id === "find") search(q);
  else {
    searchShelf = q;
    marked = [];
    render();
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") window.backApp();
});
document.addEventListener("change", (e) => {
  if (e.target.id === "refPick") $("#refVisit").hidden = !e.target.checked;
  if (e.target.id === "mainPick" && e.target.value) {
    mainDate = e.target.value === today() ? "" : e.target.value;
    render(true);
  }
  if (e.target.id === "mode" && num("mode") === 1) {
    for (let i = 0; i < drafts.length; i++) {
      if (!val("s" + i)) $("#s" + i).value = today();
      if (!val("e" + i)) $("#e" + i).value = after(14, val("s" + i));
    }
  }
  if (e.target.id === "unknown") $("#date").disabled = e.target.checked;
  if (e.target.id === "source")
    $("[data-a=runLookup]").textContent =
      "소장 자료 검색";
});
sideMenu();
document.querySelector("#status").textContent = "기기에 자동 저장 · v0.9.2";
window.addEventListener("storage", (e) => {
  if (e.key === FAM_KEY && e.newValue) {
    FAM = loadFamily();
    applyFamily();
    render(true);
  }
  if (e.key === key && e.newValue) {
    D = validate(JSON.parse(e.newValue));
    marked = [];
    render();
    toast("다른 창의 변경을 반영했어요.");
  }
});
function resume() {
  if (!pair && config.url && config.auto) sync().catch(failed);
}
// 화면을 며칠씩 열어 두면 예전 버전으로 붙여넣기 등을 하게 된다.
// 앱으로 돌아올 때(그리고 20분마다) 새 배포본이 있으면, 열린 창이 없을 때 새로고침한다(기록은 이미 기기에 저장돼 있다).
async function checkUpdate() {
  if (typeof BUILD !== "string" || location.protocol !== "https:" || document.hidden || $(".layer")) return;
  try {
    const t = await fetch("./", { cache: "no-store" }).then((r) => (r.ok ? r.text() : "")),
      b = t.match(/<meta name="build" content="([0-9a-f]+)"/)?.[1];
    if (b && b !== BUILD && !$(".layer")) location.reload();
  } catch {}
}
setInterval(checkUpdate, 20 * 60 * 1000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    if (!$(".layer")) render(true);
    resume();
    checkUpdate();
  }
});
initFamily();
render();
schedule();
resume();
document.querySelector("#status").textContent =
  location.protocol === "file:"
    ? "파일 모드 · 이 브라우저에 저장"
    : "기기에 자동 저장";

// On some keyboards only the visual viewport shrinks. Reserve just the
// remaining overlap after Android's native window resize has taken effect.
let memoFrame = 0;
function alignMemo() {
  memoFrame = 0;
  const memo = $("#memo");
  if (!memo) return;
  const layer = memo.closest(".layer");
  const panel = memo.closest(".sheet");
  const viewport = window.visualViewport;
  const frame = layer.getBoundingClientRect();
  const bottom = viewport
    ? viewport.offsetTop + viewport.height
    : window.innerHeight;
  const overlap = Math.max(0, Math.ceil(frame.bottom - bottom));
  layer.style.paddingBottom = overlap + "px";
  const available = Math.max(0, panel.clientHeight - 110);
  memo.style.height = Math.max(58, Math.min(148, available)) + "px";
  if (document.activeElement !== memo) return;

  // Move only the scrolling sheet. Leave the selection and Korean IME intact.
  const bounds = panel.getBoundingClientRect();
  const top = Math.max(bounds.top, viewport?.offsetTop || 0) + 10;
  const end = Math.min(bottom, bounds.bottom) - 12;
  const box = memo.getBoundingClientRect();
  const buttons = memo.nextElementSibling.getBoundingClientRect();
  const target =
    buttons.bottom - box.top <= end - top ? buttons.bottom : box.bottom;
  if (target > end) panel.scrollTop += Math.ceil(target - end);
  else if (box.top < top) panel.scrollTop -= Math.ceil(top - box.top);
}
function queueMemoLayout() {
  if (!memoFrame && $("#memo")) memoFrame = requestAnimationFrame(alignMemo);
}
window.addEventListener("resize", queueMemoLayout);
window.visualViewport?.addEventListener("resize", queueMemoLayout);
window.visualViewport?.addEventListener("scroll", queueMemoLayout);
root.addEventListener("focusin", (event) => {
  if (event.target.id === "memo") queueMemoLayout();
});
root.addEventListener("input", (event) => {
  if (event.target.id === "memo") queueMemoLayout();
});

initPairSync();
initImages();
