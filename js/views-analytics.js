// =========================================================
// Machimake Studio — 📈 수익·게시물 지표 그래프
//  ① 애드센스 · 쿠팡파트너스 노출/클릭/수익 (막대 + 꺾은선)
//  ② 게시물별 조회수(막대) · 댓글수(꺾은선) — 인스타·릴스·스레드·유튜브·틱톡·티스토리·네이버
// 데이터: /studio/analytics (Firebase Realtime DB) — 없으면 '측정 전' 안내만 표시
// 모든 그래프는 HTML/CSS + tiny SVG(선 오버레이) — 외부 라이브러리 없음
// =========================================================

const CHANNEL_META = {
  instagram: { short: "인스타", icon: "📸", color: "#b06cf0" },
  reels: { short: "릴스", icon: "🎬", color: "#e1306c" },
  threads: { short: "스레드", icon: "🧵", color: "#5a5a6e" },
  youtube: { short: "유튜브", icon: "▶️", color: "#ff2b2b" },
  tiktok: { short: "틱톡", icon: "🎵", color: "#00a3b5" },
  tistory: { short: "티스토리", icon: "📝", color: "#ff8c42" },
  naverblog: { short: "네이버", icon: "🅝", color: "#2fbf71" }
};

/* 채널 필터 — 이 순서대로 항상 표시 (게시물이 없는 채널도 0으로 보임) */
const DEFAULT_FILTERS = [
  { id: "all", label: "전체", icon: "📊" },
  { id: "instagram", label: "인스타", icon: "📸" },
  { id: "reels", label: "릴스", icon: "🎬" },
  { id: "threads", label: "스레드", icon: "🧵" },
  { id: "youtube", label: "유튜브", icon: "▶️" },
  { id: "tiktok", label: "틱톡", icon: "🎵" },
  { id: "tistory", label: "티스토리", icon: "📝" },
  { id: "naverblog", label: "네이버", icon: "🅝" }
];

const STATUS_LABEL = {
  verified: "확인",
  partial: "일부 확인",
  pending: "측정 전",
  noData: "기록 없음"
};

/* ------------------------------ formatting ------------------------------ */
const num = (n) => (typeof n === "number" && isFinite(n) ? n.toLocaleString("ko-KR") : "—");
/* 막대 위 라벨용 짧은 숫자 — 좁은 칸(모바일 13개 게시물)에서도 겹치지 않게 */
const shortNum = (n) => {
  if (typeof n !== "number" || !isFinite(n)) return "—";
  if (n >= 10000) return `${(n / 10000).toFixed(1).replace(/\.0$/, "")}만`;
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}천`;
  return num(n);
};
const usd = (n) => (typeof n === "number" && isFinite(n) ? `$${n.toFixed(2)}` : "—");
const krw = (n) => (typeof n === "number" && isFinite(n) ? `₩${Math.round(n).toLocaleString("ko-KR")}` : "—");

function kstShort(iso) {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso).slice(0, 16).replace("T", " ");
    return new Intl.DateTimeFormat("ko-KR", {
      timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false
    }).format(d);
  } catch (e) { return String(iso).slice(0, 16).replace("T", " "); }
}

function kstDate(iso) {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso).slice(0, 10);
    return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  } catch (e) { return String(iso).slice(0, 10); }
}

/** 5칸 눈금(0·25·50·75·100%)이 정수로 떨어지는 축 최대값 */
function axisMax(v) {
  if (!v || v <= 0) return 4;
  if (v <= 4) return 4;
  const steps = [8, 12, 16, 20, 40, 80, 120, 160, 200, 400, 800, 1200, 1600, 2000, 4000, 8000, 12000, 20000, 40000, 80000, 120000, 400000, 800000];
  for (const s of steps) if (v <= s) return s;
  return Math.ceil(v / 400000) * 400000;
}
function ticks5(max) {
  return [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(max * f * 1000) / 1000);
}
function axisMaxMoney(v) {
  if (!v || v <= 0) return 1;
  const steps = [1, 2, 4, 8, 10, 20, 40, 80, 100, 200, 400, 800, 1000, 2000, 4000, 8000];
  for (const s of steps) if (v <= s) return s;
  return Math.ceil(v / 8000) * 8000;
}

/* ------------------------------ shared chart bits ------------------------------ */
function yAxisHtml(ticks, fmt, side = "") {
  const list = ticks.slice().reverse();
  return `<div class="an-yaxis ${side}" aria-hidden="true">${list.map((t) => `<span>${fmt(t)}</span>`).join("")}</div>`;
}
function gridHtml(ticks) {
  return `<div class="an-grid" aria-hidden="true">${ticks.map(() => "<i></i>").join("")}</div>`;
}

/* =========================================================
   Chart 1 — 일별 노출·클릭 (묶은 막대)
   ========================================================= */
function daysRangeLabel(days) {
  if (!days || !days.length) return "";
  const fmt = (s) => `${Number(String(s).slice(5, 7))}월 ${Number(String(s).slice(8, 10))}일`;
  const a = days[0].date, b = days[days.length - 1].date;
  return a === b ? fmt(a) : `${fmt(a)}부터 ${fmt(b)}까지`;
}

function activityChart(days) {
  const rangeLabel = daysRangeLabel(days);
  const imp = days.map((d) => (d.adsense ? d.adsense.impressions : null));
  const clk = days.map((d) => (d.coupang ? d.coupang.clicks : null));
  const maxVal = Math.max(1, ...days.map((d) => {
    const a = d.adsense && typeof d.adsense.impressions === "number" ? d.adsense.impressions : 0;
    const c = d.coupang && typeof d.coupang.clicks === "number" ? d.coupang.clicks : 0;
    return Math.max(a, c);
  }));
  const yMax = axisMax(maxVal);
  const ticks = ticks5(yMax);
  const n = days.length;

  const cols = days.map((d, i) => {
    const md = Number(d.date.slice(5, 7));
    const dd = Number(d.date.slice(8, 10));
    const a = d.adsense || {};
    const c = d.coupang || {};
    const aV = typeof a.impressions === "number" ? a.impressions : null;
    const cV = typeof c.clicks === "number" ? c.clicks : null;
    const tip = [
      `${md}월 ${dd}일`,
      `🟣 애드센스 노출 ${aV == null ? (a.status === "noData" ? "기록 없음" : "측정 전") : num(aV) + "회"}`,
      `🟠 쿠팡 클릭 ${cV == null ? "집계 전" : num(cV) + "회"}`
    ].join(" · ");

    let bars = "";
    // AdSense
    if (aV == null) {
      bars += `<div class="an-barcol" aria-hidden="true"></div>`;
    } else {
      const pct = Math.max(0, Math.min(94, (aV / yMax) * 100));
      bars += `<div class="an-barcol">
        ${aV > 0 ? `<span class="an-bval">${num(aV)}</span>` : ""}
        <div class="an-bar adsense ${a.status === "partial" ? "partial" : ""}" style="height:${pct}%"></div>
      </div>`;
    }
    // Coupang
    if (cV == null) {
      bars += `<div class="an-barcol"><div class="an-ghost" style="height:10%" title="쿠팡파트너스 ${md}/${dd} 집계 전"></div></div>`;
    } else {
      const pct = Math.max(0, Math.min(94, (cV / yMax) * 100));
      bars += `<div class="an-barcol">
        ${cV > 0 ? `<span class="an-bval coupang">${num(cV)}</span>` : ""}
        <div class="an-bar coupang" style="height:${pct}%"></div>
      </div>`;
    }

    return `<div class="an-col ${i === n - 1 ? "is-today" : ""}" title="${escAttr(tip)}">
      <div class="an-bars">${bars}</div>
    </div>`;
  }).join("");

  return `
    <div class="an-chart" role="img" aria-label="${escAttr(rangeLabel ? rangeLabel + " " : "")}일별 애드센스 노출수와 쿠팡파트너스 클릭수 막대그래프">
      ${yAxisHtml(ticks, (t) => num(Math.round(t)))}
      <div class="an-plotcol">
        <div class="an-plot">
          ${gridHtml(ticks)}
          <div class="an-cols">${cols}</div>
          <div class="an-xaxis">${days.map((d, i) => `<span>${(i % 3 === 0 || i === n - 1) ? Number(d.date.slice(8, 10)) : ""}</span>`).join("")}</div>
        </div>
      </div>
    </div>`;
}

/* =========================================================
   Chart 2 — 일별 수익 (꺾은선, 좌 US$ · 우 ₩)
   ========================================================= */
function revenueChart(days) {
  const rangeLabel = daysRangeLabel(days);
  const n = days.length;
  const usdVals = days.map((d) => (d.adsense && typeof d.adsense.revenueUsd === "number" ? d.adsense.revenueUsd : null));
  const krwVals = days.map((d) => (d.coupang && typeof d.coupang.revenueKrw === "number" ? d.coupang.revenueKrw : null));
  const usdMax = axisMaxMoney(Math.max(0, ...usdVals.filter((v) => v != null)));
  const krwBase = Math.max(0, ...krwVals.filter((v) => v != null));
  const krwMax = krwBase <= 0 ? 1000 : axisMaxMoney(krwBase);
  const usdTicks = ticks5(usdMax);
  const krwTicks = ticks5(krwMax);

  const xy = (vals, max) => vals.map((v, i) => (v == null ? null : [((i + 0.5) / n) * 100, 100 - (v / max) * 100]));
  const polySegs = (pts) => {
    const segs = [];
    let cur = [];
    pts.forEach((p) => {
      if (p == null) { if (cur.length > 1) segs.push(cur); cur = []; }
      else cur.push(p);
    });
    if (cur.length > 1) segs.push(cur);
    return segs;
  };
  const pUsd = xy(usdVals, usdMax);
  const pKrw = xy(krwVals, krwMax);

  const lines = (pts, cls) => polySegs(pts).map((seg) =>
    `<polyline class="an-line ${cls}" vector-effect="non-scaling-stroke" points="${seg.map((p) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(" ")}" />`
  ).join("");

  const dots = (vals, pts, cls, fmt) => vals.map((v, i) => {
    if (v == null || !pts[i]) return "";
    return `<span class="an-dot ${cls}" style="left:${pts[i][0].toFixed(2)}%;top:${pts[i][1].toFixed(2)}%" title="${escAttr(fmt(v))}"></span>`;
  }).join("");

  const fmtUsd = (t) => (t === 0 ? "$0" : t < 1 ? `$${t.toFixed(2)}` : `$${Number.isInteger(t) ? t : t.toFixed(1)}`);
  const fmtKrw = (t) => `₩${Math.round(t).toLocaleString("ko-KR")}`;
  const noRevenue = !usdMax || usdMax <= 1 && Math.max(0, ...usdVals.filter((v) => v != null)) === 0;

  return `
    <div class="an-chart an-chart-line" role="img" aria-label="${escAttr(rangeLabel ? rangeLabel + " " : "")}일별 애드센스 예상 수입과 쿠팡파트너스 수익 꺾은선그래프">
      ${yAxisHtml(usdTicks, fmtUsd)}
      <div class="an-plotcol">
        <div class="an-plot">
          ${gridHtml(usdTicks)}
          <svg class="an-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            ${lines(pUsd, "usd")}
            ${lines(pKrw, "krw")}
          </svg>
          <div class="an-dots">
            ${dots(usdVals, pUsd, "usd", (v) => `애드센스 예상 수입 ${usd(v)}`)}
            ${dots(krwVals, pKrw, "krw", (v) => `쿠팡파트너스 수익 ${krw(v)}`)}
          </div>
          ${noRevenue ? `<div class="an-zero-note">아직 발생한 수익이 없어요 · 애드센스 ${usd(0)} / 쿠팡파트너스 ${krw(0)}</div>` : ""}
          <div class="an-xaxis">${days.map((d, i) => `<span>${(i % 3 === 0 || i === n - 1) ? Number(d.date.slice(8, 10)) : ""}</span>`).join("")}</div>
        </div>
      </div>
      ${yAxisHtml(krwTicks, fmtKrw, "right")}
    </div>`;
}

/* =========================================================
   Chart 3 — 게시물별 조회수(막대) · 댓글수(꺾은선)
   ========================================================= */
function postsChart(items) {
  const n = items.length;
  if (!n) return `<div class="empty"><span class="empty-emoji">📭</span>이 채널의 게시물이 아직 없어요.</div>`;

  const views = items.map((p) => (typeof p.views === "number" ? p.views : null));
  const comments = items.map((p) => (typeof p.comments === "number" ? p.comments : 0));
  const vMax = axisMax(Math.max(0, ...views.filter((v) => v != null)));
  const cMax = axisMax(Math.max(0, ...comments));
  const vTicks = ticks5(vMax);
  const cTicks = ticks5(cMax);
  const pts = comments.map((v, i) => [((i + 0.5) / n) * 100, 100 - (v / cMax) * 100]);
  const poly = pts.map((p) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(" ");
  /* 게시물이 9개 이상이면 모바일에서 칸이 좁아져 — 채널명 대신 채널 아이콘·짧은 라벨로 바꾼다 */
  const crowded = n > 8;

  const cols = items.map((p, i) => {
    const meta = CHANNEL_META[p.channel] || { short: p.channelLabel || p.channel, icon: "📄", color: "#8f7bff" };
    const v = views[i];
    const tip = [
      `${meta.short} ${p.label || ""} · ${p.title || ""}`,
      v == null ? `조회수 측정 전${p.viewsNote ? " (" + p.viewsNote + ")" : ""}` : `조회수 ${num(v)}`,
      `댓글 ${num(comments[i])}${p.commentsNote ? " (" + p.commentsNote + ")" : ""}`
    ].join(" · ");
    const bar = v == null
      ? `<div class="an-barcol"><span class="an-ghostlabel"><span class="gl-full">측정 전</span><span class="gl-mini">—</span></span><div class="an-ghost" style="height:16%" title="조회수 측정 전"></div></div>`
      : `<div class="an-barcol">${v >= 0 ? `<span class="an-bval" style="color:${meta.color}">${shortNum(v)}</span>` : ""}<div class="an-bar views" style="height:${Math.max(0, Math.min(94, (v / vMax) * 100))}%;--ch:${meta.color}"></div></div>`;
    return { col: `<div class="an-col" title="${escAttr(tip)}"><div class="an-bars single">${bar}</div></div>`, p, meta, i };
  });

  return `
    <div class="an-chart an-postchart${crowded ? " is-crowded" : ""}" role="img" aria-label="채널별 색상의 게시물별 조회수 막대와 댓글수 꺾은선 그래프">
      ${yAxisHtml(vTicks, (t) => num(Math.round(t)))}
      <div class="an-plotcol">
        <div class="an-plot">
          ${gridHtml(vTicks)}
          <div class="an-cols">${cols.map((c) => c.col).join("")}</div>
          <svg class="an-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            ${n > 1 ? `<polyline class="an-line comments" vector-effect="non-scaling-stroke" points="${poly}" />` : ""}
          </svg>
          <div class="an-dots">
            ${cols.map((c) => `<span class="an-dot comments" style="left:${pts[c.i][0].toFixed(2)}%;top:${pts[c.i][1].toFixed(2)}%" title="댓글 ${num(comments[c.i])}">
              ${comments[c.i] > 0 ? `<b>${num(comments[c.i])}</b>` : ""}
            </span>`).join("")}
          </div>
          <div class="an-xaxis an-xaxis-2">${cols.map((c) => `<span><i class="x-full">${escAttr(c.meta.short)}</i><i class="x-mini" aria-hidden="true">${escAttr(c.meta.icon)}</i><b>${escAttr(c.p.label || "")}</b></span>`).join("")}</div>
        </div>
      </div>
      ${yAxisHtml(cTicks, (t) => num(Math.round(t)), "right")}
    </div>`;
}

/* ------------------------------ small helpers ------------------------------ */
function escAttr(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/* =========================================================
   Main view
   ========================================================= */
export function viewAnalytics(S, H, channelFilter = "all") {
  const esc = H.esc;
  const A = (S && S.analytics) || null;

  if (!A || !A.revenue || !A.posts || !(A.posts.items || []).length) {
    return `<section class="card section-card"><div class="empty"><span class="empty-emoji">📈</span>아직 수익·지표 데이터가 없어요.<br/>매일 08:30 루틴이 실측값을 <b>/studio/analytics</b>에 채우면 여기에 그래프가 그려집니다.</div></section>`;
  }

  const rev = A.revenue;
  const ch = rev.channels || {};
  const ads = ch.adsense || {};
  const cou = ch.coupang || {};
  const adsT = ads.totals || {};
  const couT = cou.totals || {};
  const days = (rev.days || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));

  /* ---------- summary ---------- */
  const totalClicks = (adsT.clicks || 0) + (couT.clicks || 0);
  const measured = kstShort(A.measuredAt || rev.measuredAt);
  const measuredRev = kstShort(rev.measuredAt || A.measuredAt);

  /* ---------- posts filter — 발행 시각 오름차순(왼쪽=먼저, 오른쪽=최신) ---------- */
  const posts = (A.posts.items || []).slice().sort((a, b) => String(a.publishedAt || "").localeCompare(String(b.publishedAt || "")));
  const filterDefs = DEFAULT_FILTERS.map((c) => ({
    ...c,
    color: CHANNEL_META[c.id] ? CHANNEL_META[c.id].color : null,
    count: c.id === "all" ? posts.length : posts.filter((p) => p.channel === c.id).length
  }));
  const active = filterDefs.some((c) => c.id === channelFilter) ? channelFilter : "all";
  const filtered = active === "all" ? posts : posts.filter((p) => p.channel === active);
  const presentChannels = Object.keys(CHANNEL_META).filter((id) => filtered.some((p) => p.channel === id));
  const chLegend = presentChannels.map((id) => {
    const m = CHANNEL_META[id];
    return `<span><i class="sw" style="background:${m.color}"></i>${m.icon} ${esc(m.short)}</span>`;
  }).join("");

  const viewsKnown = filtered.filter((p) => typeof p.views === "number");
  const viewsPending = filtered.length - viewsKnown.length;
  const sumViews = viewsKnown.reduce((s, p) => s + p.views, 0);
  const sumComments = filtered.reduce((s, p) => s + (typeof p.comments === "number" ? p.comments : 0), 0);

  const postCards = filtered.map((p) => {
    const meta = CHANNEL_META[p.channel] || { short: p.channelLabel || p.channel, icon: "📄", color: "#8f7bff" };
    const viewsBadge = typeof p.views === "number"
      ? `<span class="an-metric"><i>👁 조회수</i><b>${num(p.views)}</b></span>`
      : `<span class="an-metric pending"><i>👁 조회수</i><b>측정 전</b></span>`;
    return `
      <article class="an-post" style="--ch:${meta.color}">
        <div class="an-post-top">
          <span class="an-ch-badge" style="--ch:${meta.color}">${meta.icon} ${esc(meta.short)}${p.label ? ` · ${esc(p.label)}` : ""}</span>
          <span class="an-post-account">${esc(p.account || "")}</span>
          <span class="an-post-date">${esc(kstDate(p.publishedAt))} 발행</span>
        </div>
        <a class="an-post-title" href="${esc(p.url || "#")}" target="_blank" rel="noopener">${esc(p.title || "(제목 없음)")} <span aria-hidden="true">↗</span></a>
        <div class="an-post-metrics">
          ${viewsBadge}
          <span class="an-metric"><i>💬 댓글</i><b>${num(p.comments || 0)}</b></span>
          <span class="an-metric"><i>❤️ 좋아요</i><b>${num(p.likes || 0)}</b></span>
          <span class="metric-badge ${p.viewsStatus === "verified" ? "ok" : "pending"}">${esc(STATUS_LABEL[p.viewsStatus || p.status] || "측정 전")}</span>
        </div>
        ${(p.viewsStatus !== "verified" && p.viewsNote) || (p.commentsNote && p.comments > 0) ? `
          <p class="an-post-note">
            ${p.viewsStatus !== "verified" && p.viewsNote ? `👁 ${esc(p.viewsNote)}` : ""}
            ${p.viewsStatus !== "verified" && p.viewsNote && p.commentsNote && p.comments > 0 ? " · " : ""}
            ${p.commentsNote && p.comments > 0 ? `💬 ${esc(p.commentsNote)}` : ""}
          </p>` : ""}
        <p class="an-post-measured">실측 ${esc(kstShort(p.measuredAt || A.measuredAt))} KST</p>
      </article>`;
  }).join("");

  return `
    <!-- ============ ① 수익 현황 ============ -->
    <section class="card section-card an-card">
      <div class="section-head">
        <div>
          <h2>💹 애드센스 · 쿠팡파트너스 <span class="queue-count">노출·수익</span></h2>
          <p class="sub">각 대시보드에서 직접 읽은 값만 표시합니다 · 집계 전·비공개 항목은 <b>측정 전</b>으로 구분해요.</p>
        </div>
        <div class="section-head-actions">
          <span class="chip chip-mint">🕒 수익 실측 ${esc(measuredRev)}</span>
        </div>
      </div>

      <div class="an-summary">
        <div class="an-stat">
          <span class="an-stat-label">👁 총 노출수</span>
          <span class="an-stat-value">${num(adsT.impressions)}<small>회</small></span>
          <span class="an-stat-sub">애드센스 기준 · 쿠팡파트너스는 노출 지표 미제공(클릭 기준)</span>
        </div>
        <div class="an-stat">
          <span class="an-stat-label">🖱 총 클릭수</span>
          <span class="an-stat-value">${num(totalClicks)}<small>회</small></span>
          <span class="an-stat-sub">애드센스 ${num(adsT.clicks || 0)} · 쿠팡파트너스 ${num(couT.clicks || 0)}</span>
        </div>
        <div class="an-stat">
          <span class="an-stat-label">💰 누적 수익</span>
          <span class="an-stat-value an-stat-money">${usd(adsT.revenueUsd || 0)}<small>· ${krw(couT.revenueKrw || 0)}</small></span>
          <span class="an-stat-sub">애드센스 잔고 ${usd(ads.balanceUsd || 0)} · 최종 지급 ${usd(ads.lastPaymentUsd || 0)}</span>
        </div>
        <div class="an-stat">
          <span class="an-stat-label">🕒 최종 실측 일시</span>
          <span class="an-stat-value an-stat-date">${esc(measuredRev)}</span>
          <span class="an-stat-sub">애드센스 ${esc(ads.periodFrom || "")}~${esc(ads.periodTo || "")} · 쿠팡파트너스 ${esc(cou.periodFrom || "")}~${esc(cou.periodTo || "")}${(cou.pendingDates || []).length ? ` (${esc((cou.pendingDates || []).join(", "))} 집계 전)` : ""}</span>
        </div>
      </div>

      <div class="an-channels">
        <article class="an-channel an-adsense">
          <header class="an-channel-head">
            <b>🟣 ${esc(ads.label || "구글 애드센스")}</b>
            <span class="metric-badge ok">✅ 실측 확인</span>
          </header>
          <div class="an-ch-grid">
            <div><small>노출수</small><b>${num(adsT.impressions)}</b></div>
            <div><small>클릭수</small><b>${num(adsT.clicks || 0)}</b></div>
            <div><small>페이지뷰</small><b>${num(adsT.pageviews)}</b></div>
            <div><small>예상 수입</small><b>${usd(adsT.revenueUsd || 0)}</b></div>
          </div>
          <p class="an-channel-note">${esc(ads.publisherId || "")} · ${esc(ads.periodFrom || "")} ~ ${esc(ads.periodTo || "")} · ${esc(ads.note || "")}</p>
        </article>
        <article class="an-channel an-coupang">
          <header class="an-channel-head">
            <b>🟠 ${esc(cou.label || "쿠팡 파트너스")}</b>
            <span class="metric-badge ok">✅ ${esc(cou.periodTo || "")}까지</span>
          </header>
          <div class="an-ch-grid">
            <div><small>클릭수</small><b>${num(couT.clicks || 0)}</b></div>
            <div><small>구매 건수</small><b>${num(couT.purchases || 0)}</b></div>
            <div><small>수익</small><b>${krw(couT.revenueKrw || 0)}</b></div>
            <div><small>전환율</small><b>${(Number(couT.conversionRate || 0)).toFixed(2)}%</b></div>
          </div>
          <p class="an-channel-note">${esc(cou.periodFrom || "")} ~ ${esc(cou.periodTo || "")} · ${esc(cou.note || "")}</p>
        </article>
      </div>

      <div class="an-charts">
        <div class="an-chart-card">
          <div class="an-chart-head">
            <h3>📊 일별 노출·클릭 추이</h3>
            <div class="an-legend">
              <span><i class="sw adsense"></i>애드센스 노출수</span>
              <span><i class="sw coupang"></i>쿠팡파트너스 클릭수</span>
            </div>
          </div>
          ${activityChart(days)}
          <p class="an-chart-note">단위: 회 · ${esc(daysRangeLabel(days).replace("부터 ", "~").replace("까지", ""))} · 선명한 막대=확정, 연한 막대=당일 잠정(애드센스 ${esc(ads.periodTo || "")}), 점선 자리=집계 전(쿠팡 ${esc((cou.pendingDates || []).join(", ") || "—")})</p>
        </div>
        <div class="an-chart-card">
          <div class="an-chart-head">
            <h3>📈 일별 수익 추이</h3>
            <div class="an-legend">
              <span><i class="sw line adsense"></i>애드센스 예상 수입 (US$)</span>
              <span><i class="sw line coupang"></i>쿠팡파트너스 수익 (₩)</span>
            </div>
          </div>
          ${revenueChart(days)}
          <p class="an-chart-note">왼쪽 눈금 US$ · 오른쪽 눈금 ₩ · 막대가 아니라 날짜별 꺾은선으로 수익 흐름을 봅니다.</p>
        </div>
      </div>
    </section>

    <!-- ============ ② 게시물별 조회수·댓글 ============ -->
    <section class="card section-card an-card">
      <div class="section-head">
        <div>
          <h2>📊 게시물별 조회수 · 댓글 현황 <span class="queue-count">${filtered.length}개 게시물</span></h2>
          <p class="sub">막대 = 조회수(왼쪽 눈금 · 채널별 색상) · 꺾은선 = 댓글수(오른쪽 눈금) · 조회수를 확인하지 못한 게시물은 <b>측정 전</b>으로 표시합니다.</p>
        </div>
        <div class="section-head-actions">
          <span class="chip chip-mint">합계 조회 ${num(sumViews)}${viewsPending ? ` · 측정 전 ${viewsPending}` : ""}</span>
          <span class="chip chip-pink">합계 댓글 ${num(sumComments)}</span>
          <span class="chip">🕒 게시물 실측 ${esc(measured)}</span>
        </div>
      </div>

      <div class="chip-row an-filters" role="tablist" aria-label="채널 필터">
        ${filterDefs.map((c) => `
          <button type="button" class="filter-chip an-fchip ${active === c.id ? "active" : ""}" ${c.color ? `style="--ch:${c.color}"` : ""} data-action="set-analytics-filter" data-channel="${esc(c.id)}" aria-pressed="${active === c.id}">
            ${c.color ? `<i class="an-fdot" aria-hidden="true"></i>` : ""}${esc(c.icon || "")} ${esc(c.label)}<span class="n">${c.count}</span>
          </button>`).join("")}
      </div>

      <div class="an-chart-head an-post-head">
        <h3>${active === "all" ? "전체 채널" : esc((filterDefs.find((c) => c.id === active) || {}).label || "")} 게시물 비교</h3>
        <div class="an-legend">
          <span><i class="sw views"></i>조회수 (막대)</span>
          <span><i class="sw line comments"></i>댓글수 (꺾은선)</span>
          <span><i class="sw ghost"></i>측정 전</span>
        </div>
      </div>
      ${chLegend ? `<div class="an-legend an-ch-legend" aria-label="채널 색상 범례">${chLegend}</div>` : ""}
      ${postsChart(filtered)}

      <div class="an-post-list">
        ${postCards}
      </div>
      <p class="an-chart-note">댓글 수는 플랫폼에 표시된 값이며, 자체 고정 댓글·자체 연결 답글이 포함될 수 있어 각 게시물 아래에 구분해 적었습니다. 원문은 제목을 누르면 새 탭에서 열립니다.</p>
    </section>
  `;
}
