// 공부숲 계획표(주간 블록, 하루 원형)와 달력(월·주·일)
const PX = 0.8; // 1분당 픽셀
let planWeek = mondayOf(today()),
  planMode = 0,
  planDay = today(),
  calMode = 0,
  calDate = today(),
  calFilter = [],
  drag = null,
  dragJustEnded = false,
  pendingMove = null;
// 계획표 잠금: 일정이 정해지면 부모가 잠가서 아이는 보기만(끌기·고치기 없음, 스크롤만).
const planLocked = () => !!S().planLock,
  weekDates = (m = planWeek) => WEEK_ORDER.map((_, i) => addDays(m, i)),
  md = (d) => `${Number(d.slice(5, 7))}.${Number(d.slice(8))}`;
function hourRange(dates) {
  let lo = 7 * 60,
    hi = 22 * 60;
  for (const d of dates)
    for (const b of blocksOn(d)) {
      lo = Math.min(lo, Math.floor(mins(b.start) / 60) * 60);
      hi = Math.max(hi, Math.ceil(mins(b.end) / 60) * 60);
    }
  return [lo, Math.min(hi, 1440)];
}
function blockHtml(b, d, lo) {
  const top = (mins(b.start) - lo) * PX,
    h = Math.max(18, (mins(b.end) - mins(b.start)) * PX);
  return `<div class="blk ${b.date ? "once" : ""}" tabindex="0" role="button"${planLocked() ? ` data-a="blkEdit:${b.id}"` : ""} data-id="${b.id}" data-date="${d}" style="top:${top}px;height:${h}px;background:${blockColor(b)}" aria-label="${E(b.title)} ${b.start}부터 ${b.end}까지"><b>${E(b.title)}</b><small>${b.start}–${b.end}</small></div>`;
}
function weekGrid() {
  const dates = weekDates(),
    [lo, hi] = hourRange(dates),
    hours = [];
  for (let m = lo; m < hi; m += 60) hours.push(m);
  const nowM = new Date().getHours() * 60 + new Date().getMinutes();
  return `<div class="wk ${planLocked() ? "locked" : ""}"><div class="wkhead"><span></span>${grid(dates, (d) => {
    const st = dayStatus(d);
    return bt(
      "pday:" + dates.indexOf(d),
      `<small>${WEEK[dow(d)]}</small><b>${Number(d.slice(8))}</b>`,
      `${d === today() ? "today" : ""} ${st?.ok ? "ok" : ""} ${isHoliday(d) ? "hol" : ""}`,
    );
  })}</div><div class="wkbody" style="height:${(hi - lo) * PX}px">${`<div class="hours">${grid(hours, (m) => `<span style="top:${(m - lo) * PX}px">${m / 60}</span>`)}</div>`}${grid(
    dates,
    (d) =>
      `<div class="wcol ${d === today() ? "today" : ""}" data-date="${d}">${grid(hours, (m) => `<i style="top:${(m - lo) * PX}px"></i>`)}${d === today() && nowM >= lo && nowM < hi ? `<hr class="nowline" style="top:${(nowM - lo) * PX}px">` : ""}${grid(blocksOn(d), (b) => blockHtml(b, d, lo))}</div>`,
  )}</div></div>`;
}
// 하루 원형 계획표: 위쪽이 0시, 시계 방향
function circle(d) {
  const R = 118,
    C = 140,
    pt = (m, r) => {
      const a = (m / 1440) * 2 * Math.PI - Math.PI / 2;
      return [C + r * Math.cos(a), C + r * Math.sin(a)];
    },
    arc = (s, e) => {
      const [x1, y1] = pt(s, R),
        [x2, y2] = pt(e, R);
      return `M${C},${C} L${x1.toFixed(1)},${y1.toFixed(1)} A${R},${R} 0 ${e - s > 720 ? 1 : 0} 1 ${x2.toFixed(1)},${y2.toFixed(1)} Z`;
    };
  const list = blocksOn(d),
    nowM = new Date().getHours() * 60 + new Date().getMinutes();
  const slices = grid(list, (b) => {
    const s = mins(b.start),
      e = Math.max(s + 5, mins(b.end)),
      [tx, ty] = pt((s + e) / 2, R * 0.66);
    return `<path d="${arc(s, e)}" fill="${blockColor(b)}" stroke="#fffef9" stroke-width="1.5"/>${e - s >= 40 ? `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="middle" dominant-baseline="middle">${E(b.title.slice(0, 6))}</text>` : ""}`;
  });
  const ticks = grid([...Array(24)].map((_, h) => h), (h) => {
    const [x1, y1] = pt(h * 60, R),
      [x2, y2] = pt(h * 60, R + (h % 3 ? 4 : 8)),
      [lx, ly] = pt(h * 60, R + 17);
    return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#9aa79c"/>${h % 3 ? "" : `<text class="hr" x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" dominant-baseline="middle">${h}</text>`}`;
  });
  const [hx, hy] = pt(nowM, R - 6);
  return `<svg class="circle" viewBox="0 0 280 280" role="img" aria-label="${dateLabel(d)} 원형 계획표"><circle cx="${C}" cy="${C}" r="${R}" fill="#f3f5ec"/>${slices}${ticks}${d === today() ? `<line x1="${C}" y1="${C}" x2="${hx.toFixed(1)}" y2="${hy.toFixed(1)}" stroke="#155b43" stroke-width="2.5" stroke-linecap="round"/><circle cx="${C}" cy="${C}" r="4" fill="#155b43"/>` : ""}</svg>`;
}
function dayList(d) {
  const list = blocksOn(d, true);
  return list.length
    ? grid(
        list,
        (b) =>
          `<button type="button" class="drow" data-a="blkEdit:${b.id}" data-date="${d}"><i style="background:${blockColor(b)}"></i><span class="grow"><b>${E(b.title)}</b><small class="meta">${KINDS[b.kind]}${b.date ? " · 이날만" : " · 매주 " + WEEK_ORDER.filter((w) => b.days.includes(w)).map((w) => WEEK[w]).join("")}${b.memo ? " · " + E(b.memo) : ""}</small></span><span class="tm">${b.allDay ? "하루<br>종일" : b.start + "<br>" + b.end}</span></button>`,
      )
    : `<p class="muted">이 날 일정이 없어요.</p>`;
}
function planPage() {
  const dates = weekDates();
  return (
    studyBar(
      "일정",
      switcher(["주간", "하루"], planMode, "pmode", "langswitch") +
        bt("planLock", IC(planLocked() ? "Lock" : "LockOpen", 15) + (planLocked() ? "잠금 풀기" : "잠그기"), "chip") +
        (planLocked() ? "" : bt("blkNew", IC("Plus", 17) + "일정", "chip sel")),
    ) +
    `<div class="pad"><div class="between wknav">${ib("pweek:-1", "ChevronLeft", "지난주")}${bt("pweek:0", `${md(dates[0])} – ${md(dates[6])}`, "tiny tint")}${ib("pweek:1", "ChevronRight", "다음 주")}</div>` +
    (planMode === 0
      ? weekGrid() +
        `<p class="meta center">${planLocked() ? "잠긴 계획표예요. 블록을 누르면 내용을 볼 수 있어요." : "블록을 끌어 시간·요일을 옮기고, 눌러서 고쳐요."}</p>`
      : `<div class="choicegroup daychips">${grid(dates, (d, i) => bt("pday:" + i, `${WEEK[dow(d)]} ${Number(d.slice(8))}`, d === planDay ? "chosen" : ""))}</div>${circle(planDay)}${dayList(planDay)}`) +
    `</div>`
  );
}

// ---------- 끌어서 옮기기 ----------
root.addEventListener("pointerdown", (e) => {
  const el = e.target.closest(".wk .blk");
  if (!el || e.button > 0) return;
  if (planLocked()) return; // 잠금: 끌지 않고 손가락 스크롤에 맡긴다(누르면 click으로 내용 보기)
  drag = {
    el,
    id: Number(el.dataset.id),
    date: el.dataset.date,
    x: e.clientX,
    y: e.clientY,
    w: el.closest(".wcol").getBoundingClientRect().width,
    moved: false,
    pid: e.pointerId,
  };
  el.setPointerCapture(e.pointerId);
});
root.addEventListener("pointermove", (e) => {
  if (!drag || e.pointerId !== drag.pid) return;
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 7) return;
  drag.moved = true;
  drag.el.classList.add("dragging");
  drag.el.style.transform = `translate(${dx}px,${dy}px)`;
});
function endDrag(e, cancel) {
  if (!drag || e.pointerId !== drag.pid) return;
  const d = drag;
  drag = null;
  d.el.classList.remove("dragging");
  d.el.style.transform = "";
  if (cancel) return;
  if (!d.moved) return blkEdit(d.id, d.date);
  dragJustEnded = true;
  setTimeout(() => (dragJustEnded = false), 50);
  const dd = Math.round((e.clientX - d.x) / d.w),
    // 글자 크기를 키우면 계획표도 커지므로(가족 설정) 화면 거리를 그만큼 나눠 분으로 바꾼다.
    dm = Math.round((e.clientY - d.y) / (typeof devFont === "function" ? devFont() : 1) / PX / 10) * 10;
  if (dd || dm) moveBlock(d.id, d.date, dd, dm);
}
root.addEventListener("pointerup", (e) => endDrag(e, false));
root.addEventListener("pointercancel", (e) => endDrag(e, true));
root.addEventListener("keydown", (e) => {
  const el = e.target.closest?.(".blk");
  if (el && (e.key === "Enter" || e.key === " ")) {
    e.preventDefault();
    blkEdit(Number(el.dataset.id), el.dataset.date);
  }
});
const shiftTime = (t, dm) => hm(Math.max(0, Math.min(1435, mins(t) + dm)));
function moveBlock(id, date, dd, dm) {
  const b = S().blocks.find((x) => x.id === id);
  if (!b || planLocked()) return;
  const o = blocksOn(date).find((x) => x.id === id) || b,
    len = mins(o.end) - mins(o.start),
    start = shiftTime(o.start, dm),
    end = hm(Math.min(1440, mins(start) + len)).replace("00:00", "24:00");
  if (b.date) {
    b.date = addDays(b.date, dd);
    b.start = start;
    b.end = end;
    return commit("옮겼어요.", true);
  }
  pendingMove = { id, date, dd, start, end };
  sheet(
    "반복 일정 옮기기",
    `<p>${E(b.title)} · ${WEEK[dow(addDays(date, dd))]}요일 ${start}–${end}</p>` +
      `<div class="actions">${bt("mvOnce", "이번만", "secondary")}${bt("mvAll", "앞으로 모두", "primary")}</div>`,
  );
}
function applyMove(all) {
  const m = pendingMove,
    b = S().blocks.find((x) => x.id === m?.id);
  pendingMove = null;
  close();
  if (!b) return;
  if (all && b.times && Object.keys(b.times).length) {
    // 요일마다 시간이 다른 일정: 그 요일 칸만 옮긴다.
    const from = dow(m.date),
      to = dow(addDays(m.date, m.dd));
    delete b.times[from];
    if (from !== to) b.days = [...new Set(b.days.filter((w) => w !== from).concat(to))];
    b.times[to] = { start: m.start, end: m.end };
  } else if (all) {
    b.days = b.days.map((w) => (w + m.dd + 7) % 7);
    b.start = m.start;
    b.end = m.end;
  } else {
    b.skip = [...(b.skip || []), m.date];
    S().blocks.push({
      ...b,
      id: nid(),
      days: [],
      skip: [],
      from: "",
      to: "",
      date: addDays(m.date, m.dd),
      start: m.start,
      end: m.end,
    });
  }
  commit(all ? "앞으로 모두 옮겼어요." : "이번 한 번만 옮겼어요.", true);
}

// ---------- 블록 편집 ----------
let editBlk = null;
// 잠긴 계획표에서 블록을 누르면 내용만 보여 준다.
const repeatText = (b) =>
  b.date
    ? dateLabel(b.date) + " 하루"
    : "매주 " +
      WEEK_ORDER.filter((w) => b.days.includes(w))
        .map((w) => WEEK[w] + (b.times?.[w] ? ` ${b.times[w].start}–${b.times[w].end}` : ""))
        .join(b.times && Object.keys(b.times).length ? ", " : "");
function blkView(b, date) {
  sheet(
    b.title || "일정",
    `<p><b>${b.allDay ? "하루 종일" : `${b.start}–${b.end}`}</b> · ${KINDS[b.kind]}</p><p class="meta">${repeatText(b)}</p>` +
      (b.memo ? `<p class="smemo">${IC("StickyNote", 14)}${E(b.memo)}</p>` : "") +
      ((b.contacts || []).length && typeof contactLinks === "function" ? `<div class="contacts">${contactLinks(b)}</div>` : "") +
      (planLocked() ? info("일정이 잠겨 있어요. 고치려면 '잠금 풀기'를 눌러 주세요.") + (isKid() ? "" : bt("planLock", IC("LockOpen", 15) + "잠금 풀기", "secondary")) : ""),
  );
}
function blkEdit(id, date, kind = 0) {
  if (dragJustEnded) return;
  if (planLocked()) {
    const b = S().blocks.find((x) => x.id === id);
    return b ? blkView(b, date) : toast("계획표가 잠겨 있어요.");
  }
  const b = S().blocks.find((x) => x.id === id) || {
    id: 0,
    kind,
    title: "",
    start: "14:00",
    end: "15:00",
    days: [dow(date || planDay)],
    from: "",
    to: "",
    // 특별 일정(생신·도서관 수업 등)은 그 날 하루로 시작한다.
    date: kind === 5 ? date || planDay : "",
    skip: [],
  };
  editBlk = { id: b.id, date: date || planDay };
  const acad = S().academies.map((a) => a.name),
    repeat = !b.date;
  sheet(
    b.id ? "일정 고치기" : "일정 추가",
    `<div id="bform" data-kind="${b.kind}">` +
      `<p class="field">종류</p><div class="choicegroup">${grid(KINDS, (k, i) => bt("bkind:" + i, k, i === b.kind ? "chosen" : ""))}</div>` +
      `<div class="k0">${inp("bAcad", "학원 이름", b.kind === 0 ? b.title : "", "text", 'list="acadList" placeholder="예: 영어 학원, 피아노"')}<datalist id="acadList">${grid(acad, (a) => `<option value="${E(a)}">`)}</datalist></div>` +
      `<div class="k2">${sel("bSubj", "과목", SUBJ, Math.max(0, SUBJ.indexOf(b.title)))}</div>` +
      `<div class="k1 k3 k4 k5">${inp("bTitle", "이름", b.kind === 1 && !b.title ? "학교 정규수업" : b.title, "text", 'placeholder="예: 할아버지 생신, 도서관 수업, 점심"')}</div>` +
      `<p class="field">색</p><div class="swatches">${bt("bcolor:-1", "기본", "swatch auto" + (BLOCK_COLORS[b.color] ? "" : " chosen"), 'aria-label="기본 색" title="종류·과목에 따른 기본 색"')}${grid(BLOCK_COLORS, ([n, c], i) => bt("bcolor:" + i, "", "swatch" + (b.color === i ? " chosen" : ""), `style="background:${c}" aria-label="${n}" title="${n}"`))}</div>` +
      ck("bAllDay", "하루 종일 (시간 없이)", !!b.allDay) +
      `<div class="two btime"><div>${inp("bStart", "시작", b.allDay ? "14:00" : b.start, "time", 'step="300"')}</div><div>${inp("bEnd", "끝", b.allDay ? "15:00" : b.end, "time", 'step="300"')}</div></div>` +
      ck("bOnce", "이 날 한 번만 (" + dateLabel(b.date || editBlk.date) + ")", !repeat) +
      `<div class="rep"><p class="field">반복 요일</p><div class="choicegroup">${grid(WEEK_ORDER, (w) => bt("bday:" + w, WEEK[w], "bday " + (b.days.includes(w) ? "chosen" : "")))}</div>` +
      ck("bDiff", "요일마다 시간이 달라요", !!(b.times && Object.keys(b.times).length)) +
      `<div class="btimes">${grid(WEEK_ORDER, (w) => `<div class="trow" data-w="${w}"><b>${WEEK[w]}</b><input id="t${w}s" type="time" step="300" value="${b.times?.[w]?.start || b.start || "14:00"}" aria-label="${WEEK[w]}요일 시작"><span>–</span><input id="t${w}e" type="time" step="300" value="${b.times?.[w]?.end || b.end || "15:00"}" aria-label="${WEEK[w]}요일 끝"></div>`)}</div>` +
      `<details${b.from || b.to ? " open" : ""}><summary>반복 기간 (비우면 계속)</summary><div class="two"><div>${inp("bFrom", "부터", b.from, "date")}</div><div>${inp("bTo", "까지", b.to, "date")}</div></div>${chip("bVac", "겨울방학 기간으로")}</details></div>` +
      `<label for="bMemo">메모 · 선택</label><textarea id="bMemo" rows="2" placeholder="예: 학교 앞 13:40 픽업">${E(b.memo || "")}</textarea>` +
      `<p class="field">연락처 · 선택</p><div id="bContacts">${grid([...(b.contacts || []), { name: "", tel: "" }], (c) => contactRow(c))}</div>${chip("bContact", "+ 연락처")}` +
      `</div>` +
      (b.id && repeat
        ? `<div class="actions">${bt("blkSave:1", "이번만 바꾸기", "secondary")}${bt("blkSave:2", "앞으로 모두", "primary")}</div><div class="actions">${bt("blkDel:1", "이번만 지우기", "soft")}${bt("blkDel:2", "모두 지우기", "soft")}</div>`
        : `<div class="actions">${b.id ? bt("blkDel:2", "지우기", "soft") : ""}${bt("blkSave:2", "저장", "primary")}</div>`),
  );
  $("#bOnce").closest("label").classList.add("onceck");
  syncOnce();
}
const contactRow = (c) =>
  `<div class="two crow"><input class="cname" value="${E(c.name || "")}" placeholder="이름 (예: 차량 기사님)" aria-label="연락처 이름"><input class="ctel" type="tel" inputmode="tel" value="${E(c.tel || "")}" placeholder="010-0000-0000" aria-label="전화번호"></div>`;
// 한 번만·하루 종일·요일별 시간에 따라 보이는 칸을 맞춘다.
function syncOnce() {
  const rep = $(".rep");
  if (rep) rep.hidden = yes("bOnce");
  const allDay = yes("bAllDay"),
    diff = yes("bDiff") && !yes("bOnce");
  const bt2 = $(".btime");
  if (bt2) bt2.hidden = allDay || diff;
  const ts = $(".btimes");
  if (ts) {
    ts.hidden = allDay || !diff;
    const on = [...root.querySelectorAll(".bday.chosen")].map((x) => x.dataset.a.split(":")[1]);
    ts.querySelectorAll(".trow").forEach((r) => (r.hidden = !on.includes(r.dataset.w)));
  }
  const dl = $("#bDiff")?.closest("label");
  if (dl) dl.hidden = allDay;
}
function readBlock() {
  const kind = Number($("#bform").dataset.kind),
    acad = val("bAcad"),
    title =
      kind === 0 ? acad || "" : kind === 2 ? SUBJ[num("bSubj")] : val("bTitle"),
    allDay = yes("bAllDay"),
    once = yes("bOnce"),
    diff = !allDay && !once && yes("bDiff"),
    days = [...root.querySelectorAll(".bday.chosen")].map((x) =>
      Number(x.dataset.a.split(":")[1]),
    ),
    color = Number(root.querySelector(".swatch.chosen")?.dataset.a.split(":")[1] ?? -1);
  if (!title) return toast("이름을 정해 주세요.");
  if (!once && !days.length) return toast("반복할 요일을 하나 이상 골라 주세요.");
  let start = allDay ? "00:00" : val("bStart"),
    end = allDay ? "24:00" : val("bEnd"),
    times = null;
  if (diff) {
    times = {};
    for (const w of days) {
      const s = val(`t${w}s`),
        e = val(`t${w}e`);
      if (!s || !e || mins(e) <= mins(s)) return toast(`${WEEK[w]}요일 끝 시각이 시작보다 늦어야 해요.`);
      times[w] = { start: s, end: e };
    }
    // 기본 시각은 첫 요일 것으로(예전 화면·정렬용).
    start = times[days[0]].start;
    end = times[days[0]].end;
  } else if (!allDay && (!start || !end || mins(end) <= mins(start))) return toast("끝 시각이 시작보다 늦어야 해요.");
  const contacts = [...root.querySelectorAll("#bContacts .crow")]
    .map((r) => ({ name: r.querySelector(".cname").value.trim(), tel: r.querySelector(".ctel").value.trim() }))
    .filter((c) => c.tel);
  return {
    kind,
    title,
    start,
    end,
    allDay: allDay || undefined,
    times: times || undefined,
    memo: val("bMemo"),
    contacts,
    days: once ? [] : days,
    date: once ? editBlk.date : "",
    from: once ? "" : val("bFrom"),
    to: once ? "" : val("bTo"),
    skip: [],
    color: BLOCK_COLORS[color] ? color : null,
  };
}
function blkSave(scope) {
  const v = readBlock();
  if (!v) return;
  // 처음 쓰는 학원 이름은 학원 목록에도 넣어 둔다(다음에 고르기 쉽게).
  if (v.kind === 0 && !S().academies.some((a) => a.name === v.title)) S().academies.push({ id: nid(), name: v.title });
  const b = S().blocks.find((x) => x.id === editBlk.id);
  if (!b) S().blocks.push({ id: nid(), ...v });
  else if (scope === 1 && !b.date) {
    b.skip = [...(b.skip || []), editBlk.date];
    S().blocks.push({ ...v, id: nid(), days: [], from: "", to: "", date: editBlk.date });
  } else Object.assign(b, v, { skip: v.date ? [] : b.skip || [] });
  close();
  commit("계획표에 저장했어요.", true);
}
function blkDel(scope) {
  const b = S().blocks.find((x) => x.id === editBlk.id);
  if (!b) return close();
  if (scope === 1 && !b.date) b.skip = [...(b.skip || []), editBlk.date];
  else S().blocks = S().blocks.filter((x) => x !== b);
  close();
  commit("지웠어요.", true);
}

// ---------- 달력 ----------
const calOnly = () => (calFilter.length ? calFilter : null);
function subjectsOn(d) {
  const only = calOnly(),
    s = new Set();
  for (const l of logsOn(d)) {
    const b = sBook(l.book);
    if (b) s.add(b.subject);
  }
  if (D.reads.some((r) => r.date === d)) s.add("독서");
  for (const g of segsOn(d)) s.add(keySubject(g.key));
  return [...SUBJ, "활동"].filter((x) => s.has(x) && (!only || only.includes(x)));
}
function calCell(d, inMonth) {
  const st = dayStatus(d, calOnly()),
    t = minutesOn(d, "", calOnly()),
    subs = subjectsOn(d);
  return bt(
    "cday:" + Number(d.replaceAll("-", "")),
    `<b>${Number(d.slice(8))}</b><span class="dots">${grid(subs, (s) => subjDot(s))}</span>${t ? `<small>${t >= 60 ? Math.floor(t / 60) + "h" + (t % 60 ? t % 60 : "") : t + "m"}</small>` : ""}`,
    `cell ${inMonth ? "" : "out"} ${d === today() ? "today" : ""} ${st?.ok ? "ok" : ""} ${st?.parent ? "parent" : ""} ${isHoliday(d) ? "hol" : ""}`,
    `aria-label="${dateLabel(d)}${st?.ok ? " 할당량 완료" : ""}"`,
  );
}
function monthView() {
  const first = calDate.slice(0, 8) + "01",
    start = mondayOf(first),
    cells = [];
  for (let i = 0; i < 42; i++) {
    const d = addDays(start, i);
    if (i >= 35 && d.slice(0, 7) !== calDate.slice(0, 7)) break;
    cells.push(d);
  }
  return `<div class="between wknav">${ib("cmove:-1", "ChevronLeft", "이전 달")}<h3>${calDate.slice(0, 4)}년 ${Number(calDate.slice(5, 7))}월</h3>${ib("cmove:1", "ChevronRight", "다음 달")}</div><div class="month"><div class="mhead">${grid(WEEK_ORDER, (w) => `<span>${WEEK[w]}</span>`)}</div>${grid(cells, (d) => calCell(d, d.slice(0, 7) === calDate.slice(0, 7)))}</div><p class="meta center"><span class="okchip"></span>연한 초록: 하루 할당량을 다 한 날</p>`;
}
function weekView() {
  const dates = weekDates(mondayOf(calDate));
  return `<div class="between wknav">${ib("cmove:-1", "ChevronLeft", "지난주")}<h3>${md(dates[0])} – ${md(dates[6])}</h3>${ib("cmove:1", "ChevronRight", "다음 주")}</div>${grid(dates, (d) => {
    const st = dayStatus(d, calOnly()),
      t = minutesOn(d, "", calOnly());
    return bt(
      "cday:" + Number(d.replaceAll("-", "")),
      `<span class="wd"><small>${WEEK[dow(d)]}</small><b>${Number(d.slice(8))}</b></span><span class="grow"><span class="dots">${grid(subjectsOn(d), (s) => subjDot(s) + `<small>${s}</small>`)}</span>${st ? `<small class="meta">${grid(st.parts, ([s, a, n]) => `${s} ${a}/${n} `)}${st.parent ? " · 부모 완료" : ""}</small>` : ""}</span><small>${t ? dur(t) : ""}</small>`,
      `wrow ${st?.ok ? "ok" : ""} ${d === today() ? "today" : ""} ${isHoliday(d) ? "hol" : ""}`,
    );
  })}`;
}
function dayView() {
  const d = calDate,
    only = calOnly(),
    st = dayStatus(d, only),
    logs = logsOn(d).filter((l) => {
      const b = sBook(l.book);
      return b && (!only || only.includes(b.subject));
    }),
    segs = segsOn(d).filter((g) => !only || only.includes(keySubject(g.key))),
    reads = D.reads.filter((r) => r.date === d && (!only || only.includes("독서")));
  const logText = (l) =>
    l.day ? `${l.day}일차` : l.score ? `${l.score}점` : `${l.from}~${l.to}쪽`;
  return (
    `<div class="between wknav">${ib("cmove:-1", "ChevronLeft", "전날")}<h3>${dateLabel(d)}</h3>${ib("cmove:1", "ChevronRight", "다음 날")}</div>` +
    `<div class="scard ${st?.ok ? "green" : ""}"><h2>${st ? (st.ok ? "할당량 완료" : "할당량 " + st.parts.map(([s, a, n]) => `${s} ${a}/${n}`).join(" · ")) : "할당량 없는 날"}</h2>${st?.parent ? `<p class="meta">부모 완료 · ${E(st.parent)}</p>` : ""}<p class="meta">공부 시간 ${dur(minutesOn(d, "", only))}</p><div class="row wrap">${isHoliday(d) ? '<span class="holtag">공휴일</span>' : ""}${isKid() ? "" : chip("holToggle", isHoliday(d) ? "공휴일 해제" : "공휴일로 지정")}</div></div>` +
    section(
      heading("공부한 것") +
        (logs.length || reads.length
          ? grid(
              logs,
              (l) => {
                const b = sBook(l.book);
                return `<div class="listitem">${sCover(b, "mini")}<div class="grow"><span class="bookTitle">${E(b.title)}</span><span class="meta">${subjDot(b.subject)}${b.subject} · ${logText(l)}</span></div>${ib("logDel:" + l.id, "Trash2", "기록 지우기")}</div>`;
              },
            ) +
            grid(reads, (r) => `<div class="listitem"><div class="grow"><span class="bookTitle">${E(book(r.id).title)}</span><span class="meta">${subjDot("독서")}독서 · 완독</span></div></div>`)
          : `<p class="muted">기록이 없어요.</p>`) +
        bt("logAny", IC("Plus", 16) + "이 날 기록 추가", "tiny tint"),
    ) +
    section(
      heading("시간 기록") +
        (segs.length
          ? grid(
              segs,
              (g) =>
                `<div class="between seg">${subjDot(keySubject(g.key))}<span class="grow">${E(keyName(g.key))}</span><span>${g.start}–${g.end}</span>${ib("segDel:" + g.id, "X", "지우기")}</div>`,
            )
          : `<p class="muted">시간 기록이 없어요.</p>`),
    ) +
    section(heading("일정") + dayList(d)) +
    section(heading("할 일") + todoList(d).replace('id="todoForm"', 'id="todoForm" data-date="' + d + '"')) +
    section(bt("parentDone", IC("CheckCheck", 18) + (S().parent[d] ? "부모 완료 취소" : "이 날 부모 완료 처리"), "soft full"))
  );
}
function calPage() {
  return (
    studyBar("달력", switcher(["월", "주", "일"], calMode, "cmode", "langswitch")) +
    `<div class="pad"><div class="filters">${chip("cfilt:-1", "전체", !calFilter.length)}${grid([...SUBJ, "활동"], (s, i) => chip("cfilt:" + i, subjDot(s) + s, calFilter.includes(s)))}</div>` +
    [monthView, weekView, dayView][calMode]() +
    `</div>`
  );
}
