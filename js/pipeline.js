// =========================================================
// Machimake Studio — 제작 현황 캘린더
//   Firebase /studio/pipeline/<YYYY-MM-DD> =
//     { title, topic, script, video, uploadLabel, note }
//   topic = 주제선정 · script = 대본검토 · video = 영상제작  (O / X)
//   uploadLabel = 업로드 방식 한 줄 배지 (발행완료 / 인스타완료 / 10:00직접 …)
// =========================================================

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
const STAGES = [
  { key: "topic", short: "주", label: "주제선정" },
  { key: "script", short: "대", label: "대본검토" },
  { key: "video", short: "영", label: "영상제작" }
];
const KST_OFFSET = 9 * 60 * 60 * 1000;

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);
}

const pad2 = (n) => String(n).padStart(2, "0");
const dateKey = (y, m, d) => `${y}-${pad2(m)}-${pad2(d)}`;
const validKey = (key) => typeof key === "string" && /^\d{4}-\d{2}-\d{2}$/.test(key);

function parseKey(key) {
  const [y, m, d] = String(key || "").split("-").map(Number);
  return { y, m, d };
}

function weekdayOf(key) {
  const { y, m, d } = parseKey(key);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** 한국 시간(KST) 기준 오늘 — 브라우저 시간대와 무관하게 고정 */
export function kstToday(now = Date.now()) {
  const k = new Date(now + KST_OFFSET);
  const y = k.getUTCFullYear();
  const m = k.getUTCMonth() + 1;
  const d = k.getUTCDate();
  return { y, m, d, key: dateKey(y, m, d) };
}

/** Firebase 원본값을 화면용 레코드로 정리 */
export function normalizePipeline(pipeline) {
  const out = {};
  Object.entries(pipeline || {}).forEach(([key, val]) => {
    if (!validKey(key) || !val || typeof val !== "object") return;
    out[key] = {
      title: String(val.title || ""),
      topic: val.topic === true,
      script: val.script === true,
      video: val.video === true,
      uploadLabel: String(val.uploadLabel || ""),
      note: String(val.note || "")
    };
  });
  return out;
}

/** 영상제작(video) === true 인 날짜 중 가장 늦은 날 */
export function latestVideoKey(records) {
  const keys = Object.keys(records).filter((k) => records[k].video).sort();
  return keys.length ? keys[keys.length - 1] : null;
}

/** 업로드 배지 색상 종류: done(초록) · insta(노랑) · direct(파랑) · plain */
export function uploadTone(label) {
  const s = String(label || "");
  if (!s) return "";
  if (s.includes("인스타")) return "insta";
  if (s.includes("직접")) return "direct";
  if (s.includes("발행") || s.includes("완료")) return "done";
  return "plain";
}

function shortDate(key) {
  const { m, d } = parseKey(key);
  return `${m}/${d}(${WEEKDAYS[weekdayOf(key)]})`;
}

function inMonth(key, y, m) {
  const p = parseKey(key);
  return p.y === y && p.m === m;
}

/** 그 달에서 기본으로 펼쳐 보여 줄 날짜: 오늘(기록 있으면) → 마지막 영상완료일 → 마지막 기록일 */
function defaultSelection(records, y, m, today) {
  const keys = Object.keys(records).filter((k) => inMonth(k, y, m)).sort();
  if (today.y === y && today.m === m && records[today.key]) return today.key;
  const videos = keys.filter((k) => records[k].video);
  if (videos.length) return videos[videos.length - 1];
  return keys.length ? keys[keys.length - 1] : null;
}

function compactLabelHtml(label) {
  const s = String(label || "");
  const t = s.match(/^(\d{1,2}:\d{2})\s*(.+)$/);
  if (t) return `${esc(t[1])}<wbr>${esc(t[2])}`;
  if (s.length > 3 && s.endsWith("완료")) return `${esc(s.slice(0, -2))}<wbr>완료`;
  return esc(s);
}

function uploadBadge(label, extraClass = "", compact = false) {
  const tone = uploadTone(label);
  if (!tone) return "";
  const inner = compact ? compactLabelHtml(label) : esc(label);
  return `<span class="pl-upload up-${tone}${extraClass ? " " + extraClass : ""}">${inner}</span>`;
}

function cellAria(y, m, d, dow, rec) {
  const stage = STAGES.map((s) => `${s.label} ${rec[s.key] ? "O" : "X"}`).join(" · ");
  const up = rec.uploadLabel ? ` · 업로드 ${rec.uploadLabel}` : "";
  const title = rec.title ? ` · ${rec.title}` : "";
  return `${m}월 ${d}일 ${WEEKDAYS[dow]}요일 · ${stage}${up}${title}`;
}

/**
 * 제작 현황 캘린더 HTML
 * @param {object} state  { pipeline, error }
 * @param {object} ui     { y, m, selected }  (selected === null 이면 기본 선택)
 */
export function viewPipeline(state, ui) {
  const records = normalizePipeline(state && state.pipeline);
  const today = kstToday();
  const y = ui && ui.y ? ui.y : today.y;
  const m = ui && ui.m ? ui.m : today.m;

  const latest = latestVideoKey(records);
  const recordCount = Object.keys(records).length;
  const monthKeys = Object.keys(records).filter((k) => inMonth(k, y, m));
  const monthVideoCount = monthKeys.filter((k) => records[k].video).length;

  let selected = ui && validKey(ui.selected) && inMonth(ui.selected, y, m) ? ui.selected : null;
  if (!selected) selected = defaultSelection(records, y, m, today);

  /* ---------- 달력 칸 ---------- */
  const firstDow = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells = [];

  for (let i = 0; i < firstDow; i += 1) {
    cells.push(`<div class="pl-cell pl-blank" aria-hidden="true"></div>`);
  }

  for (let d = 1; d <= daysInMonth; d += 1) {
    const key = dateKey(y, m, d);
    const dow = (firstDow + d - 1) % 7;
    const rec = records[key];
    const isToday = key === today.key;
    const isSel = selected === key;
    const classes = ["pl-cell", `pl-dow-${dow}`];
    if (rec) classes.push("has-data");
    else classes.push("no-data");
    if (rec && rec.topic && rec.script && rec.video) classes.push("all-done");
    if (isToday) classes.push("today");
    if (isSel) classes.push("selected");

    const top = `<span class="pl-top"><span class="pl-num">${d}</span>${isToday ? `<em class="pl-today-tag">오늘</em>` : ""}</span>`;

    if (rec) {
      const pills = STAGES.map((s) => {
        const ok = rec[s.key] === true;
        return `<span class="pl-pill ${ok ? "ok" : "no"}"><i>${s.short}</i><b>${ok ? "O" : "X"}</b></span>`;
      }).join("");
      const badge = uploadBadge(rec.uploadLabel, "", true);
      cells.push(`<button type="button" class="${classes.join(" ")}" data-action="pl-day" data-date="${key}" aria-pressed="${isSel}" aria-label="${esc(cellAria(y, m, d, dow, rec))}">${top}<span class="pl-badges">${pills}</span>${badge}</button>`);
    } else {
      cells.push(`<button type="button" class="${classes.join(" ")}" data-action="pl-day" data-date="${key}" aria-pressed="${isSel}" aria-label="${m}월 ${d}일 ${WEEKDAYS[dow]}요일 · 제작 기록 없음">${top}</button>`);
    }
  }

  const tail = (7 - ((firstDow + daysInMonth) % 7)) % 7;
  for (let i = 0; i < tail; i += 1) {
    cells.push(`<div class="pl-cell pl-blank" aria-hidden="true"></div>`);
  }

  const dowHead = WEEKDAYS.map((w, i) => `<div class="pl-dow${i === 0 ? " sun" : ""}${i === 6 ? " sat" : ""}" aria-hidden="true">${w}</div>`).join("");

  /* ---------- 상세 바 ---------- */
  let detail = "";
  const rec = selected ? records[selected] : null;
  if (selected && rec) {
    const p = parseKey(selected);
    const dow = weekdayOf(selected);
    const isToday = selected === today.key;
    const chips = STAGES.map((s) => {
      const ok = rec[s.key] === true;
      return `<span class="pl-chip ${ok ? "ok" : "no"}">${s.label} <b>${ok ? "O" : "X"}</b></span>`;
    }).join("");
    const upChip = rec.uploadLabel
      ? uploadBadge(rec.uploadLabel, "pl-upload-lg")
      : `<span class="pl-chip plain">업로드 <b>—</b></span>`;
    detail = `
      <div class="pl-detail${rec.video ? " video-done" : ""}">
        <div class="pl-detail-head">
          <span class="pl-detail-date">${p.m}/${p.d} (${WEEKDAYS[dow]})${isToday ? " · 오늘" : ""}</span>
          <strong class="pl-detail-title">${esc(rec.title || "제목 없음")}</strong>
        </div>
        <div class="pl-detail-row">
          ${chips}
          <span class="pl-detail-sep" aria-hidden="true"></span>
          ${upChip}
        </div>
        <div class="pl-detail-note"><span class="pl-note-tag">메모</span>${rec.note ? esc(rec.note) : `<span class="pl-note-empty">메모 없음</span>`}</div>
      </div>`;
  } else if (selected) {
    const p = parseKey(selected);
    detail = `
      <div class="pl-detail is-empty">
        <div class="pl-detail-head">
          <span class="pl-detail-date">${p.m}/${p.d} (${WEEKDAYS[weekdayOf(selected)]})</span>
          <strong class="pl-detail-title">이 날은 아직 제작 기록이 없어요</strong>
        </div>
        <div class="pl-detail-note"><span class="pl-note-empty">기록이 있는 날짜를 누르면 제목·주제선정/대본검토/영상제작 O·X·업로드 방식·메모가 여기에 보여요.</span></div>
      </div>`;
  } else {
    detail = `
      <div class="pl-detail is-empty">
        <strong class="pl-detail-title">아직 기록된 제작 현황이 없어요</strong>
        <div class="pl-detail-note"><span class="pl-note-empty">날짜별 제작 현황이 쌓이면 이 달력에 바로 보여요.</span></div>
      </div>`;
  }

  /* ---------- 헤더 ---------- */
  const errorBanner = state && state.error
    ? `<div class="pl-error" role="alert">⚠️ 실시간 동기화 오류 — ${esc(state.error)}</div>`
    : "";

  return `
    <div class="pl-card">
      <div class="pl-head">
        <div class="pl-title-wrap">
          <h2 class="pl-title"><span aria-hidden="true">📅</span> 제작 현황 캘린더</h2>
          <p class="pl-sub">날짜를 누르면 제목·메모·업로드 방식이 아래에 보여요</p>
        </div>
        <div class="pl-head-right">
          <div class="pl-summary${latest ? "" : " is-empty"}" role="status" aria-label="영상제작 완료 ${latest ? esc(shortDate(latest)) : "기록 없음"}까지">
            <span class="pl-sum-dot" aria-hidden="true"></span>
            <span class="pl-sum-label">영상제작 완료:</span>
            <strong>${latest ? `~${esc(shortDate(latest))}` : "—"}</strong>
          </div>
          <div class="pl-nav" role="group" aria-label="월 이동">
            <button type="button" class="pl-nav-btn" data-action="pl-month" data-dir="-1" aria-label="이전 달">‹</button>
            <span class="pl-nav-month" aria-live="polite">${y}년 ${m}월</span>
            <button type="button" class="pl-nav-btn" data-action="pl-month" data-dir="1" aria-label="다음 달">›</button>
            <button type="button" class="pl-nav-today" data-action="pl-today">오늘</button>
          </div>
        </div>
      </div>

      <div class="pl-legend" aria-label="범례">
        <span class="pl-legend-item"><i class="pl-key">주</i>주제선정</span>
        <span class="pl-legend-item"><i class="pl-key">대</i>대본검토</span>
        <span class="pl-legend-item"><i class="pl-key">영</i>영상제작</span>
        <span class="pl-legend-sep" aria-hidden="true"></span>
        <span class="pl-legend-item"><i class="pl-legend-pill ok">O</i>완료</span>
        <span class="pl-legend-item"><i class="pl-legend-pill no">X</i>미완료</span>
        <span class="pl-legend-item"><i class="pl-legend-swatch all" aria-hidden="true"></i>셋 다 O</span>
        <span class="pl-legend-sep" aria-hidden="true"></span>
        <span class="pl-legend-item">업로드</span>
        <span class="pl-upload up-done">발행완료</span>
        <span class="pl-upload up-insta">인스타완료</span>
        <span class="pl-upload up-direct">10:00직접</span>
      </div>

      ${errorBanner}

      <div class="pl-grid" role="group" aria-label="${y}년 ${m}월 제작 현황">
        ${dowHead}
        ${cells.join("")}
      </div>

      ${detail}

      <p class="pl-foot">이 달 기록 <b>${monthKeys.length}</b>일 · 영상제작 완료 <b>${monthVideoCount}</b>편 · 전체 <b>${recordCount}</b>일 · <b>직접</b> = 그날 3곳 직접 업로드(사이트 예약 X)</p>
    </div>`;
}
