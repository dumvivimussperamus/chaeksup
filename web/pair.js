const linkStorage = "forest-paired-v1",
  safetyStorage = "forest-before-sync";
let pair = JSON.parse(localStorage.getItem(linkStorage) || "null"),
  pairBusy = false,
  again = false,
  pairTimer,
  warning = "",
  conflict = null;
const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
// 아직 아무것도 기록하지 않은 기기(처음 연 휴대폰 등): 연결하면 서버 기록을 그대로 받는다.
function blankData(d) {
  const s = d && d.study;
  return (
    !!d &&
    same({ ...d, study: undefined }, { ...initial(), study: undefined }) &&
    (!s ||
      (!s.logs.length &&
        !s.plants?.length &&
        !s.segs.length &&
        !s.todos.length &&
        !s.blocks.length &&
        !s.run &&
        !Object.keys(s.parent || {}).length))
  );
}
const localDesktop = false;
// 공개판: 서버에는 가족 전체(가족 설정 + 아이마다 기록)를 한 묶음으로 보낸다.
const syncDoc = () => famBundle();
function validateDoc(b) {
  if (!b || b.app !== "책숲" || !b.family || !b.kids || typeof b.kids !== "object") throw Error("invalid-data");
  const family = famFix(JSON.parse(JSON.stringify(b.family))),
    kids = {};
  for (const k of family.kids) kids[k.id] = validate(JSON.parse(JSON.stringify(b.kids[k.id] || initial())));
  return { app: "책숲", v: 1, family, kids };
}
// 처음 연 기기(아이를 아직 안 만든 기기): 연결하면 서버의 가족 기록을 그대로 받는다.
const blankDoc = (b) => !b.family.kids.length;
// 두 기기에서 따로 바꾼 것을 합친다. 아이 목록은 id로 합치고, 아이마다 기록은 예전처럼 합친다.
function mergeDoc(base, left, right) {
  if (!base || base.app !== "책숲") return null;
  const family = {};
  for (const k of new Set([...Object.keys(left.family), ...Object.keys(right.family)])) {
    const o = base.family[k],
      x = left.family[k],
      y = right.family[k];
    if (k === "kids") family.kids = mergeById(o, x, y);
    else if (k === "seq") family.seq = Math.max(x || 0, y || 0);
    else
      try {
        family[k] = combine(o, x, y);
      } catch {
        family[k] = x;
      }
  }
  const kids = {};
  for (const k of family.kids) {
    const o = base.kids[k.id],
      x = left.kids[k.id],
      y = right.kids[k.id];
    if (!x || !y) kids[k.id] = x || y;
    else if (!o) kids[k.id] = same(x, y) ? x : null;
    else kids[k.id] = same(x, y) ? x : mergeIndependent(o, x, y);
    if (!kids[k.id]) return null;
  }
  try {
    return validateDoc({ app: "책숲", v: 1, family, kids });
  } catch {
    return null;
  }
}
const docTotals = (b) =>
  `아이 ${b.family.kids.length}명 · ` +
  b.family.kids
    .map((k) => {
      const d = b.kids[k.id];
      return `${k.name} 공부 ${d?.study?.logs?.length || 0}회·일정 ${d?.study?.blocks?.length || 0}개·독서 ${d?.reads?.length || 0}회`;
    })
    .join(" / ");
function pairLabel() {
  if (!pair) return "연결 안 됨";
  if (conflict) return "기록 확인 필요";
  if (warning) return warning;
  if (pairBusy) return "동기화 중…";
  if (!same(pair.base, syncDoc())) return "이 기기에 저장됨 · 전송 대기";
  return "자동 동기화 · " + (pair.last || "연결됨");
}
function showStatus() {
  const homeLabel = document.getElementById("homeSync");
  if (homeLabel) homeLabel.textContent = pairLabel();
  const st = document.getElementById("sync-status");
  if (st) st.textContent = pairLabel();
  const pc = document.getElementById("status");
  if (pc) pc.textContent = pair ? pairLabel() : "기기에 자동 저장 · v0.9.2";
}
function pairMessage(err) {
  if (err?.name === "QuotaExceededError")
    return "저장 공간이 부족해요. 파일로 백업하세요.";
  if (err.message === "too-large")
    return "전송 용량을 초과했어요. 파일로 백업하세요.";
  if (err.message === "http-403" || err.message === "invalid-key")
    return "연결 키를 확인하고 다시 연결하세요.";
  if (err.message === "invalid-data")
    return "서버 기록을 확인할 수 없어 기기 기록을 유지했어요.";
  if (err.message === "stale") return "다른 기기에서 변경 중 · 다시 확인 중";
  if (err.message === "no-server") return "동기화 서버가 설정되지 않았어요 (설명서 참고)";
  return "연결 대기 · 인터넷 연결 후 다시 시도합니다.";
}
function setPairState(link, remote, base) {
  if (pair !== link) return;
  const updated = { code: link.code, rev: remote.rev, last: now(), base };
  localStorage.setItem(linkStorage, JSON.stringify(updated));
  pair = updated;
  warning = "";
  conflict = null;
}
function canReplace() {
  return (
    !document.activeElement?.matches("input,textarea,select") &&
    !$(".layer") &&
    !marked.length
  );
}
function loadRemote(data) {
  data = validateDoc(data);
  try {
    localStorage.setItem(safetyStorage, JSON.stringify(syncDoc()));
  } catch {}
  famLoad(data);
  sideMenu();
  undo = "";
  marked = [];
  schedule();
  render(true);
}
function queuePair(delay = 1000) {
  if (!pair) return;
  clearTimeout(pairTimer);
  pairTimer = setTimeout(() => syncPair(), delay);
  showStatus();
}
// Only combine independent edits. Arrays holding book ids remain atomic.
// Divergent edits to the same record always require a choice.
function combine(base, left, right) {
  if (same(left, right)) return left;
  if (same(base, right)) return left;
  if (same(base, left)) return right;
  if (!base || !left || !right) throw Error("conflict");
  if (
    [base, left, right].every(
      (v) => Object.getPrototypeOf(v) === Object.prototype,
    )
  ) {
    const merged = {};
    for (const k of new Set([
      ...Object.keys(base),
      ...Object.keys(left),
      ...Object.keys(right),
    ])) {
      if (["__proto__", "constructor", "prototype"].includes(k))
        throw Error("conflict");
      let v = combine(base[k], left[k], right[k]);
      if (v !== undefined) merged[k] = v;
    }
    return merged;
  }
  throw Error("conflict");
}
function mergeIndependent(base, left, right) {
  if (!base) return null;
  try {
    const out = {};
    for (const k of new Set([
      ...Object.keys(base),
      ...Object.keys(left),
      ...Object.keys(right),
    ])) {
      const old = base[k],
        x = k in left ? left[k] : old,
        y = k in right ? right[k] : old;
      if (k === "books") {
        if (x.length < old.length || y.length < old.length)
          throw Error("conflict");
        if (
          x.length > old.length &&
          y.length > old.length &&
          !same(x.slice(old.length), y.slice(old.length))
        )
          throw Error("conflict");
        out.books = old
          .map((b, i) => combine(b, x[i], y[i]))
          .concat((x.length > y.length ? x : y).slice(old.length));
      } else if (
        (k === "reads" || k === "loans") &&
        x.length >= old.length &&
        y.length >= old.length &&
        same(old, x.slice(0, old.length)) &&
        same(old, y.slice(0, old.length))
      ) {
        const a = x.slice(old.length),
          b = y.slice(old.length);
        if (a.some((i) => b.some((j) => i.id === j.id && !same(i, j))))
          throw Error("conflict");
        out[k] = old.concat(
          b,
          a.filter((i) => !b.some((j) => same(i, j))),
        );
      } else if (k === "study") out[k] = studyMerge(old, x, y);
      else out[k] = combine(old, x, y);
    }
    function additions(d) {
      return d.loans.filter((l) => !l.history && !l.returned).map((l) => l.id);
    }
    const ids = additions(out);
    if (
      ids.length !== new Set(ids).size ||
      ids.some((i) => out.pick.some((p) => p.includes(i)))
    )
      return null;
    return validate(out);
  } catch {
    return null;
  }
}
async function syncPair(force = "", manual = false) {
  if (!pair) return;
  if (pairBusy) {
    again = true;
    return;
  }
  if (conflict && !force) {
    if (manual || canReplace()) showConflict();
    return;
  }
  pairBusy = true;
  showStatus();
  const link = pair;
  try {
    const vault = await forestVault(link.code);
    const remote = await vault.read();
    if (link !== pair) return;
    const local = JSON.parse(JSON.stringify(syncDoc()));
    let cloud = null;
    // 서버 기록이 검사에 걸리면 인터넷 문제처럼 보이지 않게 따로 알린다.
    if (remote.data !== null)
      try {
        cloud = validateDoc(remote.data);
      } catch {
        throw Error("invalid-data");
      }
    const equal = cloud && same(local, cloud);
    const clean = link.base ? same(local, link.base) : blankDoc(local);
    if (
      force &&
      (!conflict || conflict.rev !== remote.rev || !same(conflict.local, local))
    )
      force = "";
    if (!equal && remote.rev !== link.rev && cloud) {
      if (!force && !canReplace() && !manual) {
        warning = "새 기록 도착 · 편집 후 반영";
        return;
      }
      if (clean || force === "pull") {
        loadRemote(cloud);
        setPairState(link, remote, cloud);
        toast("다른 기기의 기록을 가져왔어요.");
        return;
      }
      if (force !== "push") {
        const merged = mergeDoc(link.base, local, cloud);
        if (merged) {
          loadRemote(merged);
          setPairState(link, remote, cloud);
          again = true;
          return;
        }
        conflict = { rev: remote.rev, local, cloud };
        showConflict();
        return;
      }
    }
    if (equal || (!cloud && blankDoc(local))) {
      setPairState(link, remote, local);
      if (manual) toast("동기화가 완료됐어요.");
      return;
    }
    if (!cloud && link.base && link.rev && remote.rev !== link.rev)
      throw Error("invalid-data");
    if (force === "push")
      localStorage.setItem(safetyStorage, JSON.stringify(cloud));
    const result = await vault.write(remote, local);
    if (pair !== link) return;
    setPairState(link, result, local);
    if (!same(local, syncDoc())) again = true;
    if (manual || force) toast("서버에 기록을 저장했어요.");
  } catch (err) {
    if (link === pair) {
      warning = pairMessage(err);
      if (err.message === "stale") again = true;
      if (manual || force) toast(warning);
    }
  } finally {
    pairBusy = false;
    showStatus();
    if (again) {
      again = false;
      queuePair(1100);
    }
  }
}
const recordTotals = (d) =>
  `완독 ${d.reads.length}회 · 대출 ${d.loans.length}건 · 선택 ${d.pick.flat().length}권`;
function showConflict() {
  if (!conflict) return;
  sheet(
    "두 기기의 기록 확인",
    info(
      "같은 항목이 다르게 바뀌어 자동 동기화를 멈췄어요. 먼저 백업한 뒤 유지할 기록을 선택하세요. 선택하지 않은 쪽도 이 기기의 임시 백업에 보관합니다.",
    ) +
      heading("이 기기") +
      `<p>${docTotals(syncDoc())}</p>` +
      heading("서버") +
      `<p>${docTotals(conflict.cloud)}</p>` +
      chip("famBackup", "이 기기 백업") +
      chip("remoteBackup", "서버 기록 백업") +
      primary("chooseRemote", "서버 기록 사용") +
      primary("chooseLocal", "이 기기 기록 사용"),
  );
}
function resolvePair(action) {
  if (
    !confirm(
      action === "pull"
        ? "이 기기의 기록을 서버 내용으로 바꿀까요?"
        : "서버 기록을 이 기기의 내용으로 바꿀까요?",
    )
  )
    return;
  close();
  return syncPair(action, true);
}

// 공개판 기기 연결: 첫 기기에서 '새 연결 만들기'로 코드를 만들고, 초대 링크를 가족 기기에 보내 연다.
// 링크(#join=코드)를 연 기기는 같은 가족 기록을 받는다. 코드는 기록을 여는 열쇠라 가족에게만 보낸다.
const inviteLink = () => location.origin + location.pathname + "#join=" + pair.code;
function pairMenu() {
  if (typeof FIREBASE_PROJECT === "string" && !FIREBASE_PROJECT)
    return sheet(
      "기기 연결 · 동기화",
      info("이 책숲에는 동기화 서버가 설정되지 않아 이 기기에만 저장돼요. 여러 기기에서 같이 보려면 설명서(README)의 ‘동기화 서버 만들기’를 따라 Firebase 프로젝트를 연결해 다시 배포하세요.") +
        row("famBackup", "가족 전체 백업 파일 저장", "다른 기기로 옮길 때는 백업 파일로 복원해요", "FolderUp"),
    );
  const view = pair
    ? info(
        `<strong id="sync-status">${E(pairLabel())}</strong>앱을 열거나 기록을 바꾸면 동기화해요. 연결된 기기끼리는 모든 아이의 기록을 같이 봐요. 기록은 이 기기에서 암호화돼서 서버에서도 읽을 수 없어요.`,
      ) +
      primary("pairSync", conflict ? "기록 선택하기" : "지금 동기화") +
      `<p class="field">다른 가족 기기 연결</p><p class="meta">아래 초대 링크를 가족(할머니·할아버지, 아이 기기)에게만 보내 주세요. 링크를 연 기기는 같은 기록을 보게 돼요.</p>` +
      `<div class="row">${chip("shareInvite", IC("Share2", 15) + "초대 링크 보내기")}${chip("copyInvite", IC("Link", 15) + "링크 복사")}${chip("copyCode", "코드만 복사")}</div>` +
      chip("unpair", "이 기기 연결 해제")
    : info("연결하면 이 기기의 가족 기록(모든 아이)을 암호화해 다른 기기와 자동으로 맞춰요. 처음 쓰는 기기라면 ‘새 연결 만들기’, 이미 연결된 가족이 있다면 받은 초대 링크를 열거나 코드를 넣으세요.") +
      primary("pairCreate", "새 연결 만들기 (첫 기기)") +
      `<details><summary>연결 코드 직접 입력</summary>${inp("joinCode", "연결 코드", "", "password", 'autocomplete="off"')}${primary("joinCodeNow", "연결하기")}</details>`;
  sheet(
    "기기 연결 · 동기화",
    view +
      (localStorage.getItem(safetyStorage)
        ? row("safetyBackup", "직전 동기화 백업 내보내기", "이전 기록을 JSON으로 저장", "History")
        : ""),
  );
}
function pairCreate() {
  if (pair) return pairMenu();
  if (!confirm("이 기기를 첫 기기로 새 연결을 만들까요? 이미 연결된 가족이 있다면 '취소'를 누르고 받은 초대 링크를 여세요.")) return;
  const b = crypto.getRandomValues(new Uint8Array(32)),
    code = btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return joinPair(code);
}
async function joinPair(code) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(code))
    return toast("책숲 연결 코드를 확인하세요.");
  if (pair && pair.code !== code)
    return toast("현재 기기의 연결을 먼저 해제하세요.");
  if (!pair) {
    if (
      config.url &&
      config.auto &&
      !confirm("개인 서버 자동 동기화를 끄고 책숲 동기화로 바꿀까요?")
    )
      return;
    config.auto = false;
    clearTimeout(timer);
    remember();
    pair = { code, rev: 0, base: null, last: "" };
    localStorage.setItem(linkStorage, JSON.stringify(pair));
  }
  render(true);
  showStatus();
  toast("기기 연결을 확인하고 있어요.");
  await syncPair("", true);
  if (!conflict && !$(".layer")) pairMenu();
}
async function showQr() {
  try {
    const res = await fetch("/pair", {
      headers: { "X-Forest": "pair" },
      cache: "no-store",
      redirect: "error",
    });
    if (!res.ok) throw Error();
    const { code, qr, web } = await res.json();
    if (
      !/^[A-Za-z0-9_-]{43}$/.test(code) ||
      !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(qr)
    )
      throw Error();
    if (!pair) await joinPair(code);
    if (conflict || pair?.code !== code) return;
    sheet(
      "휴대폰 연결",
      `<p id="sync-status" class="meta">${E(pairLabel())}</p><p class="space">휴대폰 책숲의 설정에서 <b>휴대폰 · 노트북 연결 → 노트북 QR 촬영</b>을 누르고 아래 코드를 찍으세요.</p><img style="width:min(100%,320px);display:block;margin:auto" src="${qr}" alt="이 책숲 전용 연결 QR">${web && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(web) ? `<p class="space"><b>웹앱(공부숲)</b> · 아이 휴대폰·태블릿의 카메라로 아래 코드를 찍으면 공부숲이 열리고 바로 연결돼요.</p><img style="width:min(100%,320px);display:block;margin:auto" src="${web}" alt="웹앱 연결 QR">` : ""}${info("이 코드는 독서 기록에 접근하는 열쇠예요. 다른 사람에게 보내거나 화면을 공유하지 마세요.")}${chip("copyCode", "직접 입력용 코드 복사")}${primary("closeQr", "연결 화면 닫기")}`,
    );
  } catch {
    toast(
      "연결 코드를 열지 못했어요. 이 노트북의 책숲 실행.cmd에서 다시 시도하세요.",
    );
  }
}
function initPairSync() {
  Object.assign(A, {
    pairMenu,
    showQr,
    closeQr: () => {
      close();
      queuePair(250);
    },
    scanQr: () => native.pick(5),
    joinCodeNow: () => joinPair(val("joinCode")),
    pairSync: () => syncPair("", true),
    pairCreate,
    copyInvite: async () => {
      await navigator.clipboard.writeText(inviteLink());
      toast("초대 링크를 복사했어요. 가족에게만 보내 주세요.");
    },
    shareInvite: async () => {
      if (navigator.share)
        try {
          return await navigator.share({ title: "책숲 가족 연결", text: "책숲 가족 기록 연결 링크예요. 열면 같은 기록을 볼 수 있어요.", url: inviteLink() });
        } catch {
          return;
        }
      await navigator.clipboard.writeText(inviteLink());
      toast("초대 링크를 복사했어요. 메신저에 붙여넣어 가족에게만 보내 주세요.");
    },
    chooseRemote: () => resolvePair("pull"),
    chooseLocal: () => resolvePair("push"),
    remoteBackup: () => backup(false, conflict.cloud, "server"),
    safetyBackup: () =>
      backup(
        false,
        JSON.parse(localStorage.getItem(safetyStorage)),
        "previous",
      ),
    copyCode: async () => {
      await navigator.clipboard.writeText(pair.code);
      toast("연결 코드를 복사했어요. 안전하게 보관하세요.");
    },
    unpair: () => {
      if (
        !confirm(
          "이 기기에서 자동 동기화를 해제할까요? 저장한 기록은 유지됩니다.",
        )
      )
        return;
      clearTimeout(pairTimer);
      pair = null;
      warning = "";
      conflict = null;
      localStorage.removeItem(linkStorage);
      render(true);
      showStatus();
      pairMenu();
    },
  });
  window.addEventListener("online", () => queuePair(250));
  window.addEventListener("focus", () => queuePair(600));
  window.addEventListener("storage", (e) => {
    if (e.key === linkStorage) {
      pair = JSON.parse(e.newValue || "null");
      conflict = null;
      showStatus();
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (!pair) return;
    if (!document.hidden) queuePair(300);
    else if (!same(syncDoc(), pair.base) && !conflict) syncPair();
  });
  setInterval(() => {
    if (pair && !document.hidden && !pairBusy && !conflict && navigator.onLine)
      syncPair();
  }, 30000);
  showStatus();
  if (pair) queuePair(200);
  // 연결 링크(#join=…)로 열었을 때, 그리고 앱이 열려 있는 탭에서 주소만 바뀌었을 때도 연결한다.
  const joinFromHash = () => {
    const join = location.hash.match(/^#join=([A-Za-z0-9_-]{43})$/);
    if (!join) return;
    history.replaceState(null, "", location.pathname);
    joinPair(join[1]).catch(failed);
  };
  window.addEventListener("hashchange", joinFromHash);
  joinFromHash();
  if (localDesktop && location.pathname === "/connect") {
    history.replaceState(null, "", "/");
    pairMenu();
  }
}
