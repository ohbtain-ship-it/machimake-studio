// =========================================================
// Machimake Studio — 실시간 AI 오피스 앱
// =========================================================

import {
  subscribeStudio,
  subscribeConnection,
  addMessage,
  addTask,
  updateTask,
  deleteTask,
  addMemo,
  updateMemo,
  deleteMemo,
  updateDaily,
  saveAgent,
  updateAgent
} from "./store.js?v=25";

import { viewOffice, agentDetailHtml } from "./office.js?v=25";
import { mountIsoStage } from "./isoffice.js?v=25";
import { viewDaily, viewViral, viewTeam, viewEventsV2 } from "./views-daily.js?v=25";
import { viewAnalytics } from "./views-analytics.js?v=25";
import { viewPipeline, kstToday } from "./pipeline.js?v=28";
import {
  dailyStats,
  viralLatest,
  eventStats,
  conversationStats,
  agentLoad,
  agentsBySlack,
  CHANNEL_STATUS,
  isTodayTs
} from "./metrics.js?v=25";

import {
  DB_URL,
  DB_ROOT,
  DEFAULT_META,
  CHAT_ROOM,
  CHAT_ROOM_LABEL,
  STUDIO_ROOMS,
  ROOM_ORDER,
  AGENT_STATUS,
  AGENT_STATUS_CYCLE,
  TASK_STATUS,
  TASK_STATUS_CYCLE,
  CONTENT_CATEGORIES,
  DESIGN_CATEGORIES,
  EVENT_CATEGORIES,
  FINANCE_CATEGORY,
  ALL_CATEGORIES,
  CONTENT_FILTERS,
  EVENT_STATUS,
  EVENT_STATUS_CYCLE,
  STATIC_AGENTS
} from "./config.js?v=25";

/* =========================================================
   State
   ========================================================= */
const state = {
  meta: {},
  agents: {},
  messages: {},
  tasks: {},
  memos: {},
  daily: {},
  viral: {},
  routines: {},
  accounts: {},
  analytics: {},
  pipeline: {},
  connected: false,
  loaded: false,
  error: null
};

let activeTab = "office";
let contentFilter = "전체";
let analyticsChannel = "all";
let chatSender = "ceo";
let forceChatScroll = false;
let modalName = null;
let modalCtx = {};
let toastTimer = null;
let pipelineUi = { y: null, m: null, selected: null }; // 제작 현황 캘린더: 보고 있는 달 · 고른 날짜

const expandedTasks = new Set();
const editorDrafts = new Map(); // taskId -> unsaved textarea value
const viewDrafts = new Map();   // form name -> captured field values

/* =========================================================
   Small helpers
   ========================================================= */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);
}

const entries = (obj) => Object.entries(obj || {}).map(([id, val]) => ({ id, ...(val || {}) }));

function metaInfo() {
  return { ...DEFAULT_META, ...(state.meta || {}) };
}

function agentsSorted() {
  const order = ["pickle", "muse", "chatgpt", "perplexity", "canva", "claude", "bard"];
  return entries(state.agents).sort((a, b) => {
    const ai = order.indexOf(a.id);
    const bi = order.indexOf(b.id);
    if (ai !== -1 || bi !== -1) {
      if (ai === -1) return 1;
      if (bi === -1) return -1;
      return ai - bi;
    }
    return String(a.name || "").localeCompare(String(b.name || ""), "ko");
  });
}

function getAgent(id) {
  if (state.agents && state.agents[id]) return { id, ...state.agents[id] };
  if (STATIC_AGENTS[id]) return STATIC_AGENTS[id];
  return null;
}

function senderInfo(id) {
  const meta = metaInfo();
  if (id === "ceo" || STATIC_AGENTS[id]) {
    return {
      id: "ceo",
      name: meta.ceo,
      tag: "대표",
      avatarText: "대",
      color: STATIC_AGENTS.ceo.color
    };
  }
  const a = getAgent(id);
  if (a && a.id) {
    return {
      id: a.id,
      name: a.name || a.id,
      tag: a.badge || a.role || "AI",
      avatarText: a.avatarText || String(a.name || id).slice(0, 1),
      color: a.color || "#b79cff"
    };
  }
  return null;
}

function senderChipLabel(a) {
  if (a.id === "pickle") return `${a.name}(피클)`;
  return a.name;
}

function tasksSorted() {
  return entries(state.tasks).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

function messagesSorted() {
  return entries(state.messages).sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
}

function memosSorted() {
  return entries(state.memos).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

function avatarHtml(info, extraStyle = "") {
  const color = info.color || "#b79cff";
  const text = info.avatarText || String(info.name || "?").slice(0, 1);
  return `<span class="avatar" style="--av-color:${esc(color)};${esc(extraStyle)}">${esc(text)}</span>`;
}

function agentAvatar(a, extraStyle = "") {
  return avatarHtml({
    color: a.color,
    avatarText: a.avatarText || String(a.name || a.id || "?").slice(0, 1),
    name: a.name
  }, extraStyle);
}

function assigneeInfo(task) {
  const a = getAgent(task.assigneeId);
  if (a) {
    return {
      name: a.name || task.assigneeName || "AI",
      color: a.color,
      avatarText: a.avatarText || String(a.name || "A").slice(0, 1)
    };
  }
  return {
    name: task.assigneeName || "미지정",
    color: "#b79cff",
    avatarText: String(task.assigneeName || "?").slice(0, 1)
  };
}

function authorInfo(author) {
  const meta = metaInfo();
  if (author === meta.ceo || author === "대표") {
    return { color: STATIC_AGENTS.ceo.color, avatarText: "대" };
  }
  const agent = agentsSorted().find((a) => a.name === author || a.id === author);
  if (agent) return { color: agent.color, avatarText: agent.avatarText || String(agent.name || "A").slice(0, 1) };
  return { color: "#b79cff", avatarText: String(author || "?").slice(0, 1) };
}

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function isToday(ts) {
  if (!ts) return false;
  const d = new Date(ts);
  const n = new Date();
  return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
}

function fmtTime(ts) {
  if (!ts) return "";
  try {
    return new Date(ts).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" });
  } catch { return ""; }
}

function fmtDate(ts) {
  if (!ts) return "";
  try {
    return new Date(ts).toLocaleDateString("ko-KR", { month: "long", day: "numeric" });
  } catch { return ""; }
}

function fmtDateTime(ts) {
  if (!ts) return "";
  try {
    return new Date(ts).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
  } catch { return ""; }
}

function dueInfo(dueDate, done = false) {
  if (!dueDate) return "";
  const parts = String(dueDate).split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return `<span class="due">${esc(dueDate)}</span>`;
  }
  const [y, m, d] = parts;
  const due = new Date(y, m - 1, d);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const diff = Math.round((due - now) / 86400000);
  if (done) return `<span class="due">${m}월 ${d}일 마감</span>`;
  if (diff === 0) return `<span class="due today">오늘 마감</span>`;
  if (diff === 1) return `<span class="due soon">${m}월 ${d}일 마감 · D-1</span>`;
  if (diff > 1) return `<span class="due">${m}월 ${d}일 마감 · D-${diff}</span>`;
  return `<span class="due over">${m}월 ${d}일 마감 · 지남</span>`;
}

const isContentTask = (t) =>
  t.department === "contents" || CONTENT_CATEGORIES.includes(t.category);
const isDesignTask = (t) =>
  t.department === "design" || DESIGN_CATEGORIES.includes(t.category);
const isEventTask = (t) =>
  t.department === "events" || EVENT_CATEGORIES.includes(t.category);
const isFinanceTask = (t) =>
  t.department === "finance" || t.category === FINANCE_CATEGORY;

function eventStatusOf(t) {
  if (t.eventStatus && EVENT_STATUS[t.eventStatus]) return t.eventStatus;
  return t.status === "done" ? "applied" : "waiting";
}

function friendlyError(err) {
  const msg = err && (err.message || err.code) ? (err.message || err.code) : String(err || "알 수 없는 오류");
  if (/permission/i.test(msg)) return "Firebase 권한 규칙에서 쓰기가 막혀 있어요";
  if (/network|offline/i.test(msg)) return "네트워크 연결을 확인해 주세요";
  return msg;
}

function toast(msg) {
  const el = $("#toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}

/* =========================================================
   Header / Summary / Tabs
   ========================================================= */
function updateSyncIndicator() {
  const el = $("#syncIndicator");
  if (!el) return;
  el.classList.toggle("online", !!state.connected);
  el.classList.toggle("offline", !state.connected && state.loaded);
  const label = el.querySelector(".sync-label");
  if (label) {
    label.textContent = state.connected
      ? "실시간 연결됨"
      : state.loaded
        ? (state.error ? "연결 오류" : "재연결 중…")
        : "연결 중…";
  }
  el.title = state.error ? `Firebase 오류: ${state.error}` : "Firebase 실시간 연결 상태";
}

function renderHeader() {
  const meta = metaInfo();
  const nameEl = $("#studioName");
  if (nameEl) nameEl.textContent = meta.studioName || DEFAULT_META.studioName;
  const subEl = $("#subtitle");
  if (subEl) subEl.textContent = meta.subtitle || DEFAULT_META.subtitle;
  const pill = $("#workPill");
  if (pill) {
    const chief = String(meta.chief || "마치마케(피클)").replace(/\s*\(.*\)\s*/, "");
    pill.textContent = `근무 중 · 대표 ${meta.ceo} + 비서 ${chief}`;
  }
  document.title = `${meta.studioName || DEFAULT_META.studioName} · Machimake Studio`;
  updateSyncIndicator();
}

function renderSummary() {
  const agents = agentsSorted();
  const tasks = tasksSorted();
  const memos = entries(state.memos);
  const working = agents.filter((a) => a.status === "working").length;
  const todayTasks = tasks.filter((t) => isToday(t.createdAt));
  const myTurn = tasks.filter((t) => t.needsCeo && t.status !== "done");

  const headline = $("#agentHeadline");
  if (headline) headline.textContent = `AI 비서 ${agents.length}명이 사무실에 있어요`;
  const sub = $("#summarySub");
  if (sub) {
    sub.textContent = agents.length
      ? `일하는 중 ${working}명 · 대표님 차례 ${myTurn.length}건 · 오늘 맡긴 일 ${todayTasks.length}건`
      : "AI 연동 버튼으로 첫 번째 AI를 초대해 보세요";
  }

  const stats = $("#statsGrid");
  if (stats) {
    stats.innerHTML = `
      <div class="stat stat-1">
        <div class="stat-icon">🟢</div>
        <div class="stat-label">일하는 중</div>
        <div class="stat-value">${working}<small>/${agents.length}명</small></div>
        <div class="stat-sub">${working ? "지금 열심히 일하고 있어요" : "모두 잠깐 쉬는 중"}</div>
      </div>
      <div class="stat stat-2">
        <div class="stat-icon">📌</div>
        <div class="stat-label">오늘 맡긴 일</div>
        <div class="stat-value">${todayTasks.length}<small>건</small></div>
        <div class="stat-sub">${todayTasks.length ? "오늘 등록된 업무" : "아직 오늘 업무가 없어요"}</div>
      </div>
      <div class="stat stat-3">
        <div class="stat-icon">👑</div>
        <div class="stat-label">내 차례</div>
        <div class="stat-value">${myTurn.length}<small>건</small></div>
        <div class="stat-sub">${myTurn.length ? "대표실에서 승인해 주세요" : "승인 대기 없음"}</div>
      </div>
      <div class="stat stat-4">
        <div class="stat-icon">📝</div>
        <div class="stat-label">협업 메모</div>
        <div class="stat-value">${memos.length}<small>개</small></div>
        <div class="stat-sub">${memos.filter((m) => !m.done).length}개 진행 중</div>
      </div>
    `;
  }

  const pills = $("#agentPills");
  if (pills) {
    if (!agents.length) {
      pills.innerHTML = `<span class="muted small">아직 초대된 AI가 없어요. <b>+ 새 AI 초대</b>를 눌러 보세요!</span>`;
    } else {
      pills.innerHTML = agents.map((a) => {
        const st = AGENT_STATUS[a.status] ? a.status : "idle";
        const label = (AGENT_STATUS[st] && AGENT_STATUS[st].label) || a.statusLabel || "대기";
        return `
          <button type="button" class="agent-pill ${esc(st)}" data-action="cycle-agent" data-id="${esc(a.id)}"
            title="${esc(a.name || a.id)}의 근무 상태 바꾸기 (클릭)">
            ${agentAvatar(a)}
            <span class="agent-pill-text">
              <span class="agent-pill-name">${esc(a.name || a.id)}</span>
              <span class="agent-pill-status status-${esc(st)}"><i class="status-dot"></i>${esc(label)}</span>
            </span>
          </button>`;
      }).join("");
    }
  }
}

/* =========================================================
   상단 핵심 바 — 오늘의 5가지 현황 (1탭 접근)
   ========================================================= */
function renderCoreBar() {
  const el = $("#coreBar");
  if (!el) return;
  const ds = dailyStats(state.daily);
  const q = ceoQueue();
  const viral = viralLatest(state.viral);
  const ev = eventStats(state.tasks);
  const conv = conversationStats(state.messages);
  const agents = agentsSorted();
  const loads = agents.map((a) => ({ a, l: agentLoad(a, state.tasks, state.routines) }));
  const busiest = loads.slice().sort((x, y) => y.l.pct - x.l.pct)[0];
  const overCount = loads.filter((x) => x.l.level === "over").length;
  const pendingMetrics = viral.report ? (viral.report.metrics || []).filter((m) => m.status !== "verified").length : 0;
  const oldest = q.tasks.slice().sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))[0] || null;
  const routines = Object.values((state.routines && state.routines.items) || {});
  const activeRoutines = routines.filter((r) => r.status === "working" || r.status === "todo").length;

  el.innerHTML = `
    <button type="button" class="core-card core-daily" data-action="switch-tab" data-tab="daily"
      aria-label="오늘의 1·1·1 발행 현황 ${ds.done}/${ds.total}, 자세히 보기">
      <span class="core-top">
        <span class="core-icon" aria-hidden="true">🎯</span>
        <span class="core-label">오늘의 1·1·1</span>
        <span class="core-badge ${ds.done === ds.total ? "ok" : ""}">${ds.done}/${ds.total}</span>
      </span>
      <span class="core-chips">
        ${ds.rows.map((r) => `<span class="cc ${r.meta.tone}" title="${esc(r.label)} — ${esc(r.meta.label)}">${r.icon}<i>${esc(r.meta.label)}</i></span>`).join("")}
      </span>
      <span class="core-desc">${ds.review ? `대표 확인 ${ds.review}건 · ` : ""}${ds.done === ds.total ? "오늘 목표 달성 🎉" : "팀이 완성본까지 만듭니다"}</span>
    </button>

    <button type="button" class="core-card core-ceo ${q.total ? "has" : ""}" data-action="switch-tab" data-tab="ceo"
      aria-label="대표 최종 확인 ${q.total}건, 자세히 보기">
      <span class="core-top">
        <span class="core-icon" aria-hidden="true">👑</span>
        <span class="core-label">대표 최종 확인</span>
        <span class="core-badge ${q.total ? "hot" : ""}">${q.total}</span>
      </span>
      <span class="core-number">${q.total}<small>건 대기</small></span>
      <span class="core-desc">${q.dailyReviews.length ? `발행 결정 ${q.dailyReviews.length}건` : oldest ? esc(String(oldest.title || "").slice(0, 26)) : "지금은 대기 없음"}</span>
    </button>

    <button type="button" class="core-card core-viral" data-action="switch-tab" data-tab="viral"
      aria-label="바이럴 분석 리포트, 자세히 보기">
      <span class="core-top">
        <span class="core-icon" aria-hidden="true">📊</span>
        <span class="core-label">바이럴 분석</span>
        <span class="core-badge">${viral.report ? esc(viral.report.date || "") : "없음"}</span>
      </span>
      <span class="core-desc strong">${viral.report ? esc(String(viral.report.title || "").slice(0, 30)) : "퍼플렉시티가 08:30에 올립니다"}</span>
      <span class="core-chips">
        ${(viral.report && viral.report.keywords ? viral.report.keywords.slice(0, 3) : []).map((k) => `<span class="cc plain">#${esc(k)}</span>`).join("")}
        ${pendingMetrics ? `<span class="cc pending">측정 전 ${pendingMetrics}</span>` : ""}
      </span>
    </button>

    <button type="button" class="core-card core-events" data-action="switch-tab" data-tab="events"
      aria-label="체험단·이벤트 현황, 자세히 보기">
      <span class="core-top">
        <span class="core-icon" aria-hidden="true">🎁</span>
        <span class="core-label">체험단·이벤트</span>
        <span class="core-badge">${ev.total}건</span>
      </span>
      <span class="core-chips">
        <span class="cc wait">⏳ ${ev.counts.waiting}</span>
        <span class="cc done">📨 ${ev.counts.applied}</span>
        <span class="cc won">🎉 ${ev.counts.won}</span>
      </span>
      <span class="core-desc">데일리 루틴 ${activeRoutines}개 진행 · 심사 후 제출은 대표 확인</span>
    </button>

    <button type="button" class="core-card core-team" data-action="switch-tab" data-tab="team"
      aria-label="팀 부하와 대화, 자세히 보기">
      <span class="core-top">
        <span class="core-icon" aria-hidden="true">👥</span>
        <span class="core-label">팀 부하·대화</span>
        <span class="core-badge ${overCount ? "hot" : "ok"}">${overCount ? `과부하 ${overCount}` : "균형"}</span>
      </span>
      <span class="core-desc strong">${busiest ? `${esc(busiest.a.name)} ${busiest.l.pct}%` : ""}${overCount ? " · 분산 제안 있음" : " · 고르게 분배됨"}</span>
      <span class="core-chips">
        <span class="cc plain">💬 오늘 ${conv.todayCount}</span>
        <span class="cc plain">🔁 인수인계 ${conv.handoffCount}</span>
      </span>
    </button>

    <span class="core-actions">
      <button type="button" class="btn btn-ghost btn-sm" data-action="open-modal" data-modal="integration">🔗 AI 연동</button>
      <button type="button" class="btn btn-primary btn-sm" data-action="open-modal" data-modal="invite-agent">+ 새 AI 초대</button>
    </span>
  `;
}

const TABS = [
  { id: "office", label: "출근 오피스", icon: "🏢" },
  { id: "daily", label: "오늘 1·1·1", icon: "🎯" },
  { id: "ceo", label: "내 차례", icon: "👑" },
  { id: "viral", label: "바이럴 리포트", icon: "📊" },
  { id: "analytics", label: "수익·지표", icon: "📈" },
  { id: "events", label: "체험단·이벤트", icon: "🎁" },
  { id: "team", label: "팀 부하·대화", icon: "👥" },
  { id: "chat", label: "사내 채팅", icon: "💬" },
  { id: "contents", label: "기획/콘텐츠팀", icon: "✍️" },
  { id: "design", label: "디자인팀", icon: "🎨" },
  { id: "finance", label: "재무·살림", icon: "💰" }
];

/* 대표님이 결정할 것 = 승인 대기 업무 + 오늘 발행 대기 안건 */
function ceoQueue() {
  const tasks = tasksSorted().filter((t) => t.needsCeo && t.status !== "done");
  const ds = dailyStats(state.daily);
  const dailyReviews = ds.rows.filter((r) => r.status === "review");
  return { tasks, dailyReviews, dailyKey: ds.key, total: tasks.length + dailyReviews.length };
}

const H = {
  esc,
  agentsSorted,
  ceoCount: () => ceoQueue().total,
  todayLabel: () => new Date().toLocaleDateString("ko-KR", { month: "long", day: "numeric", weekday: "short" }),
  taskStatusLabel: (s) => (TASK_STATUS[s] || TASK_STATUS.todo).label,
  avatar: (a) => avatarHtml({
    color: a.color,
    avatarText: a.avatarText || String(a.name || a.id || "?").slice(0, 1),
    name: a.name
  })
};

function agentNameOf(id) {
  const a = getAgent(id);
  return a ? (a.name || id) : id;
}

function renderTabs() {
  const nav = $("#tabs");
  if (!nav) return;
  const tasks = tasksSorted();
  const ds = dailyStats(state.daily);
  const counts = {
    office: ds.done + ds.review,
    daily: ds.review,
    ceo: ceoQueue().total,
    viral: viralLatest(state.viral).report ? 1 : 0,
    team: agentsSorted().filter((a) => agentLoad(a, state.tasks, state.routines).level === "over").length,
    contents: tasks.filter(isContentTask).length,
    design: tasks.filter(isDesignTask).length,
    events: tasks.filter(isEventTask).length,
    finance: tasks.filter(isFinanceTask).length + entries(state.memos).length
  };

  nav.innerHTML = TABS.map((t) => {
    const active = activeTab === t.id;
    const count = counts[t.id] || 0;
    return `
      <button type="button" role="tab" aria-selected="${active}" class="tab ${active ? "active" : ""}"
        data-action="switch-tab" data-tab="${t.id}">
        <span aria-hidden="true">${t.icon}</span>
        <span>${esc(t.label)}</span>
        ${count ? `<span class="tab-count">${count}</span>` : ""}
      </button>`;
  }).join("");
}

/* =========================================================
   Views
   ========================================================= */
function renderView() {
  const view = $("#view");
  if (!view) return;

  // remember chat scroll state before replacing DOM
  const oldBox = view.querySelector("#chatMessages");
  const chatNearBottom = oldBox ? (oldBox.scrollHeight - oldBox.scrollTop - oldBox.clientHeight < 90) : true;
  const oldChatScroll = oldBox ? oldBox.scrollTop : 0;

  if (!state.loaded) {
    view.innerHTML = `<div class="card empty"><span class="empty-emoji">⏳</span>스튜디오를 불러오는 중이에요…</div>`;
    return;
  }

  let html = "";
  switch (activeTab) {
    case "office": html = viewOffice(state, H); break;
    case "daily": html = viewDaily(state, H); break;
    case "viral": html = viewViral(state, H); break;
    case "analytics": html = viewAnalytics(state, H, analyticsChannel); break;
    case "team": html = viewTeam(state, H); break;
    case "floorplan": html = viewFloorplan(); break;
    case "chat": html = viewChat(); break;
    case "ceo": html = viewCeo(); break;
    case "contents": html = viewContents(); break;
    case "design": html = viewDesign(); break;
    case "events": html = viewEventsV2(state, H); break;
    case "finance": html = viewFinance(); break;
    default: html = viewOffice(state, H);
  }
  view.innerHTML = html;

  if (activeTab === "office") {
    mountIsoStage(view.querySelector("#isoStage"), state, H);
  }

  if (activeTab === "chat") {
    const box = view.querySelector("#chatMessages");
    if (box) {
      if (chatNearBottom || forceChatScroll) box.scrollTop = box.scrollHeight;
      else box.scrollTop = oldChatScroll;
      forceChatScroll = false;
    }
  }
}

/* -------------------- Floorplan -------------------- */
function viewFloorplan() {
  const tasks = tasksSorted();
  const agents = agentsSorted();

  const roomCards = ROOM_ORDER.map((roomId) => {
    const room = STUDIO_ROOMS[roomId];
    const roomAgents = agents.filter((a) => (a.room || "ceo") === roomId);
    const roomTasks = tasks.filter((t) =>
      t.department === roomId || (roomId === "finance" && t.category === FINANCE_CATEGORY)
    );
    const working = roomAgents.filter((a) => a.status === "working").length;
    const ceoTurn = roomTasks.filter((t) => t.needsCeo && t.status !== "done").length;

    const sharedNote = roomId === "finance"
      ? "상주 AI 없음 · 재무·살림 업무와 협업 메모를 모아 두는 공용 공간이에요 🗂️"
      : roomId === "events"
        ? "상주 AI 없음 · 체험단·이벤트 루틴은 기획/콘텐츠팀(챗GPT)과 피클이 함께 돌려요 🎁"
        : "지금은 비어 있어요 🌙";

    const agentRows = roomAgents.length
      ? roomAgents.map((a) => {
          const st = AGENT_STATUS[a.status] ? a.status : "idle";
          const label = AGENT_STATUS[st].label;
          return `
            <div class="room-agent">
              ${agentAvatar(a)}
              <div class="room-agent-info">
                <div class="room-agent-name">${esc(a.name || a.id)} <span class="muted" style="font-weight:600;font-size:10.5px">${esc(a.role || a.badge || "")}</span></div>
                <div class="room-agent-task">${esc(a.currentTask || "대기 중")}</div>
              </div>
              <span class="chip chip-${esc(st)}">${esc(label)}</span>
            </div>`;
        }).join("")
      : `<div class="room-empty">${sharedNote}</div>`;

    return `
      <article class="room-card" style="--room-color:${room.color}">
        <div class="room-head">
          <div class="room-title-row">
            <div class="room-icon" aria-hidden="true">${room.icon}</div>
            <div>
              <div class="room-name">${esc(room.name)}</div>
              <div class="room-tagline">${esc(room.tagline)}</div>
            </div>
          </div>
          <button type="button" class="room-go" data-action="switch-tab" data-tab="${room.tab}">들어가기 →</button>
        </div>
        <div class="room-agents">${agentRows}</div>
        <div class="room-stats">
          <div class="room-stat"><b>${roomTasks.length}</b><span>업무</span></div>
          <div class="room-stat"><b>${working}</b><span>일하는 중</span></div>
          <div class="room-stat"><b>${ceoTurn}</b><span>대표 차례</span></div>
        </div>
      </article>`;
  }).join("");

  return `
    <div class="card section-card" style="padding:16px 20px">
      <div class="floor-intro">
        <div>
          <h2 style="font-size:18px">🏢 스튜디오 전체 평면도</h2>
          <p class="sub" style="margin:3px 0 0;font-size:12.5px;color:var(--muted)">
            오늘 ${tasks.length}건의 업무가 ${ROOM_ORDER.length}개의 방에서 진행 중이에요. 방을 누르면 바로 들어갈 수 있어요.
          </p>
          <p class="floor-flow">
            <span class="flow-step">기획/콘텐츠팀 <b>뮤즈·챗GPT 기획·카피</b></span>
            <span class="flow-arrow">→</span>
            <span class="flow-step">퍼플렉시티 <b>2차 검토</b> (재검토·출처·바이럴·레퍼런스)</span>
            <span class="flow-arrow">→</span>
            <span class="flow-step flow-ceo">대표 승인</span>
            <span class="flow-arrow">→</span>
            <span class="flow-step">카드메이커 <b>자동 디자인</b> (5장 카드뉴스 · 캔바 보조)</span>
            <span class="flow-arrow">→</span>
            <span class="flow-step">클로드 <b>수익화·전략</b> · 피클 <b>팀장·CS</b></span>
          </p>
        </div>
        <div class="chip-row">
          <span class="chip chip-mint">🟢 일하는 중 ${agents.filter((a) => a.status === "working").length}명</span>
          <span class="chip">👑 대표 차례 ${tasks.filter((t) => t.needsCeo && t.status !== "done").length}건</span>
        </div>
      </div>
    </div>
    <div class="floor-grid">${roomCards}</div>
  `;
}

/* -------------------- Chat -------------------- */
function viewChat() {
  const agents = agentsSorted();
  const messages = messagesSorted();
  const meta = metaInfo();

  // make sure selected sender still exists
  if (chatSender !== "ceo" && !state.agents[chatSender]) chatSender = "ceo";

  const senders = [
    { id: "ceo", name: meta.ceo, label: "대표(나)", tag: "대표", avatarText: "대", color: STATIC_AGENTS.ceo.color },
    ...agents.map((a) => ({
      id: a.id,
      name: a.name || a.id,
      label: senderChipLabel(a),
      tag: a.badge || a.role || "AI",
      avatarText: a.avatarText || String(a.name || "A").slice(0, 1),
      color: a.color || "#b79cff"
    }))
  ];

  const senderChips = senders.map((s) => `
    <button type="button" class="sender-chip ${chatSender === s.id ? "active" : ""}"
      data-action="select-sender" data-sender="${esc(s.id)}" aria-pressed="${chatSender === s.id}">
      ${avatarHtml(s)}<span>${esc(s.label)}</span>
    </button>`).join("");

  const quickPhrases = ["오늘 한 일 완료!", "인수인계 확인", "수고했어요 ✨"];

  const msgHtml = messages.length
    ? messages.map((m) => {
        const fallback = senderInfo(m.senderId) || {
          id: m.senderId,
          name: m.senderName || "알 수 없음",
          tag: m.senderTag || "AI",
          avatarText: m.avatarText || String(m.senderName || "?").slice(0, 1),
          color: "#b79cff"
        };
        const isMe = m.senderId === "ceo";
        const name = m.senderName || fallback.name;
        const tag = m.senderTag || fallback.tag;
        const avatarText = m.avatarText || fallback.avatarText;
        return `
          <div class="msg ${isMe ? "me" : ""}">
            ${avatarHtml({ color: fallback.color, avatarText, name })}
            <div class="msg-body">
              <div class="msg-meta">
                <span class="msg-name">${esc(name)}</span>
                ${tag ? `<span class="msg-tag">${esc(tag)}</span>` : ""}
                <span class="msg-time">${esc(fmtTime(m.timestamp))}</span>
              </div>
              <div class="bubble">${esc(m.text)}</div>
            </div>
          </div>`;
      }).join("")
    : `<div class="empty"><span class="empty-emoji">💬</span>아직 대화가 없어요. 첫 메시지를 남겨 보세요!</div>`;

  return `
    <section class="card chat-card">
      <div class="chat-head">
        <div>
          <h2><span aria-hidden="true">💬</span> ${esc(CHAT_ROOM_LABEL)}</h2>
          <div class="sub">팀원 ${agents.length + 1}명 · 메시지 ${messages.length}개 · 실시간 동기화</div>
        </div>
        <div class="chip-row">
          <span class="chip chip-mint">🟢 일하는 중 ${agents.filter((a) => a.status === "working").length}명</span>
        </div>
      </div>

      <div class="chat-messages" id="chatMessages">${msgHtml}</div>

      <form class="chat-compose" data-form="chat" autocomplete="off">
        <div class="compose-row">
          <span class="compose-label">보내는 사람</span>
          ${senderChips}
        </div>
        <div class="compose-row">
          <span class="compose-label">빠른 문구</span>
          ${quickPhrases.map((p) => `<button type="button" class="quick-chip" data-action="quick-phrase" data-text="${esc(p)}">${esc(p)}</button>`).join("")}
        </div>
        <div class="chat-input-row">
          <input id="chatInput" name="message" type="text" maxlength="600"
            placeholder="${esc(CHAT_ROOM_LABEL)}에 메시지 보내기…" aria-label="메시지 입력" />
          <button type="submit" class="btn btn-primary">올리기</button>
        </div>
      </form>
    </section>
  `;
}

/* -------------------- CEO office -------------------- */
function viewCeo() {
  const tasks = tasksSorted();
  const agents = agentsSorted();
  const queue = tasks.filter((t) => t.needsCeo && t.status !== "done");
  const cq = ceoQueue();
  const decideHtml = cq.dailyReviews.length ? `
    <section class="card section-card decide-card">
      <div class="section-head">
        <div>
          <h2>🚀 오늘 발행 결정 <span class="queue-count">${cq.dailyReviews.length}</span></h2>
          <p class="sub">팀이 완성본까지 만들었어요. 승인하면 발행, 보류하면 이유를 남겨 다음 판에 반영합니다.</p>
        </div>
        <div class="section-head-actions">
          <button type="button" class="btn btn-ghost btn-sm" data-action="switch-tab" data-tab="daily">1·1·1 현황 보기</button>
        </div>
      </div>
      <ul class="decide-list">
        ${cq.dailyReviews.map((r) => `
          <li class="decide-row">
            <span class="decide-icon" aria-hidden="true">${r.icon}</span>
            <span class="decide-body">
              <b>${esc(r.label)} · ${esc(r.title || "")}</b>
              <small>${esc(r.account || "")}${r.note ? ` · ${esc(r.note)}` : ""}</small>
            </span>
            <span class="decide-actions">
              <button type="button" class="btn btn-mint btn-sm" data-action="daily-approve" data-channel="${esc(r.id)}">✅ 발행 승인</button>
              <button type="button" class="btn btn-ghost btn-sm" data-action="daily-hold" data-channel="${esc(r.id)}">⏸ 보류</button>
            </span>
          </li>`).join("")}
      </ul>
    </section>` : "";
  const approved = tasks
    .filter((t) => t.approvedAt)
    .sort((a, b) => (b.approvedAt || 0) - (a.approvedAt || 0))
    .slice(0, 3);

  const queueHtml = queue.length
    ? queue.map((t) => {
        const info = assigneeInfo(t);
        return `
          <article class="task-card ceo-turn">
            <div class="task-top">
              <div class="task-badges">
                <span class="chip">${esc(t.category || "업무")}</span>
                <span class="chip chip-${esc(t.status)}">${esc((TASK_STATUS[t.status] || TASK_STATUS.todo).label)}</span>
                <span class="chip chip-ceo">👑 대표 승인 대기</span>
              </div>
              ${dueInfo(t.dueDate, false)}
            </div>
            <h3>${esc(t.title || "(제목 없음)")}</h3>
            ${t.summary ? `<p class="task-summary">${esc(t.summary)}</p>` : ""}
            ${t.content ? `<details class="task-details"><summary>초안·내용 보기</summary><div class="task-content">${esc(t.content)}</div></details>` : ""}
            <div class="task-meta">
              <span class="assignee-inline">${avatarHtml(info)}${esc(info.name)}</span>
              <span>${esc(fmtDate(t.createdAt))} 등록</span>
            </div>
            <div class="task-actions">
              <button type="button" class="btn btn-mint btn-sm" data-action="approve-task" data-id="${esc(t.id)}">✅ 승인</button>
              <button type="button" class="btn btn-pink btn-sm" data-action="revise-task" data-id="${esc(t.id)}">✏️ 수정 요청</button>
              ${isContentTask(t) ? `<button type="button" class="btn btn-ghost btn-sm" data-action="switch-tab" data-tab="contents">기획/콘텐츠팀에서 보기</button>` : ""}
            </div>
          </article>`;
      }).join("")
    : `<div class="empty"><span class="empty-emoji">☕</span>지금은 대표님 차례인 일이 없어요. 여유로운 한 잔 하셔도 좋아요!</div>`;

  const deptOptions = ROOM_ORDER.map((r) => `<option value="${r}">${esc(STUDIO_ROOMS[r].name)}</option>`).join("");
  const catOptions = ALL_CATEGORIES.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
  const agentOptions = agents.length
    ? agents.map((a) => `<option value="${esc(a.id)}">${esc(a.name || a.id)} (${esc(a.role || a.badge || a.id)})</option>`).join("")
    : `<option value="">초대된 AI가 없어요</option>`;

  const approvedHtml = approved.length
    ? `<div class="task-list">${approved.map((t) => `
        <div class="memo-card done" style="opacity:1">
          <div class="memo-head">
            <span class="chip chip-done">✅ 승인 완료</span>
            <span class="muted small">${esc(fmtDateTime(t.approvedAt))}</span>
          </div>
          <h3 class="memo-title" style="text-decoration:none;margin-top:6px">${esc(t.title || "")}</h3>
          <div class="muted small" style="margin-top:3px">${esc(t.category || "")} · ${esc(t.assigneeName || assigneeInfo(t).name)}</div>
        </div>`).join("")}</div>`
    : "";

  return `
    ${decideHtml}

    <section class="card section-card">
      <div class="section-head">
        <div>
          <h2>👑 내 차례 — 대표 승인·검토 대기 <span class="queue-count">${cq.total}</span></h2>
          <p class="sub">AI가 올린 초안을 확인하고 승인하거나 수정을 요청하세요.</p>
        </div>
      </div>
      <div class="task-list">${queueHtml}</div>
    </section>

    <section class="card section-card">
      <div class="section-head">
        <div>
          <h2>📮 대표님, 새 일 맡기기</h2>
          <p class="sub">기획/콘텐츠팀(뮤즈·챗GPT·클로드·퍼플렉시티)·카드메이커(디자인팀)·피클(팀장·CS)에게 새 업무를 바로 전달해요.</p>
        </div>
      </div>
      ${agents.length ? `
      <form data-form="ceo-task" data-draft="ceo-task" class="form-grid" autocomplete="off">
        <div class="field span-2">
          <label for="ceoTitle">업무 제목 *</label>
          <input id="ceoTitle" type="text" name="title" maxlength="120" required placeholder="예: 12월 넷째 주 블로그 초안 작성" />
        </div>
        <div class="field">
          <label for="ceoDept">맡길 부서</label>
          <select id="ceoDept" name="department">${deptOptions}</select>
        </div>
        <div class="field">
          <label for="ceoCat">업무 종류</label>
          <select id="ceoCat" name="category">${catOptions}</select>
        </div>
        <div class="field">
          <label for="ceoAssignee">담당 AI</label>
          <select id="ceoAssignee" name="assigneeId" required>${agentOptions}</select>
        </div>
        <div class="field">
          <label for="ceoDue">마감일</label>
          <input id="ceoDue" type="date" name="dueDate" />
        </div>
        <div class="field span-2">
          <label for="ceoSummary">한 줄 요약</label>
          <input id="ceoSummary" type="text" name="summary" maxlength="200" placeholder="예: 연말 결산 시리즈 첫 편 초안" />
        </div>
        <div class="field span-2">
          <label for="ceoContent">상세 지시·참고 내용</label>
          <textarea id="ceoContent" name="content" rows="4" placeholder="AI에게 전달할 자세한 지시나 참고 자료를 적어 주세요."></textarea>
        </div>
        <label class="check-field span-2">
          <input type="checkbox" name="needsCeo" checked />
          완료 후 대표 승인 받기 (내 차례에 표시)
        </label>
        <div class="form-actions span-2">
          <button type="submit" class="btn btn-primary">일 맡기기 →</button>
        </div>
      </form>` : `
      <div class="empty"><span class="empty-emoji">🤖</span>아직 초대된 AI가 없어요. 위의 <b>+ 새 AI 초대</b>로 먼저 AI를 초대해 주세요.</div>`}
    </section>

    ${approvedHtml ? `
    <section class="card section-card">
      <div class="section-head">
        <div>
          <h2>📋 최근 승인 완료</h2>
          <p class="sub">대표님이 승인한 최근 업무예요.</p>
        </div>
      </div>
      ${approvedHtml}
    </section>` : ""}
  `;
}

/* -------------------- Contents team -------------------- */
function contentTaskCard(t) {
  const expanded = expandedTasks.has(t.id);
  const info = assigneeInfo(t);
  const st = TASK_STATUS[t.status] ? t.status : "todo";
  const nextStatus = TASK_STATUS_CYCLE[(TASK_STATUS_CYCLE.indexOf(st) + 1) % TASK_STATUS_CYCLE.length];
  const editorValue = editorDrafts.has(t.id) ? editorDrafts.get(t.id) : (t.content || "");

  return `
    <article class="task-card ${expanded ? "expanded" : ""}" data-task-id="${esc(t.id)}">
      <div class="task-top">
        <div class="task-badges">
          <span class="chip">${esc(t.category || "업무")}</span>
          <span class="chip chip-${esc(st)}">${esc(TASK_STATUS[st].label)}</span>
          ${t.needsCeo && t.status !== "done" ? `<span class="chip chip-ceo">👑 대표 승인 대기</span>` : ""}
          ${t.approvedAt ? `<span class="chip chip-done">✅ 대표 승인됨</span>` : ""}
        </div>
        ${dueInfo(t.dueDate, t.status === "done")}
      </div>
      <h3>${esc(t.title || "(제목 없음)")}</h3>
      ${t.summary ? `<p class="task-summary">${esc(t.summary)}</p>` : ""}
      ${t.revisionNote && t.status !== "done" ? `<div class="revision-note">✏️ 대표 수정 요청: ${esc(t.revisionNote)}</div>` : ""}
      <div class="task-meta">
        <span class="assignee-inline">${avatarHtml(info)}${esc(info.name)}</span>
        <span>${esc(fmtDate(t.createdAt))} 등록</span>
      </div>
      <div class="task-actions">
        <button type="button" class="btn btn-soft btn-sm" data-action="toggle-task-expand" data-id="${esc(t.id)}">
          ${expanded ? "📝 초안 접기" : "📝 초안 보기·편집"}
        </button>
        <button type="button" class="btn btn-ghost btn-sm" data-action="cycle-task-status" data-id="${esc(t.id)}">
          상태 변경 → ${esc(TASK_STATUS[nextStatus].label)}
        </button>
        <button type="button" class="btn btn-danger btn-sm" data-action="delete-task" data-id="${esc(t.id)}">🗑️ 삭제</button>
      </div>
      ${expanded ? `
        <div class="task-draft">
          <textarea class="draft-editor" data-editor="${esc(t.id)}" rows="10" placeholder="초안 내용을 여기에 적어 주세요…">${esc(editorValue)}</textarea>
          <div class="draft-actions">
            <button type="button" class="btn btn-primary btn-sm" data-action="save-draft" data-id="${esc(t.id)}">💾 초안 저장</button>
            <button type="button" class="btn ${t.needsCeo ? "btn-pink" : "btn-mint"} btn-sm" data-action="toggle-task-ceo" data-id="${esc(t.id)}">
              ${t.needsCeo ? "승인 요청 취소" : "👑 대표 승인 요청"}
            </button>
            <span class="muted small">저장하면 Firebase에 즉시 반영돼요.</span>
          </div>
        </div>` : ""}
    </article>`;
}

function viewContents() {
  const all = tasksSorted().filter(isContentTask);
  const filtered = contentFilter === "전체" ? all : all.filter((t) => t.category === contentFilter);

  const filterChips = CONTENT_FILTERS.map((f) => {
    const n = f === "전체" ? all.length : all.filter((t) => t.category === f).length;
    return `
      <button type="button" class="filter-chip ${contentFilter === f ? "active" : ""}"
        data-action="set-content-filter" data-filter="${esc(f)}">${esc(f)}<span class="n">${n}</span></button>`;
  }).join("");

  const list = filtered.length
    ? `<div class="task-list">${filtered.map(contentTaskCard).join("")}</div>`
    : `<div class="empty"><span class="empty-emoji">📝</span>${contentFilter === "전체" ? "아직 콘텐츠 업무가 없어요. + 새 콘텐츠/업무로 첫 일감을 만들어 보세요!" : `'${esc(contentFilter)}' 업무가 아직 없어요.`}</div>`;

  return `
    <section class="card section-card">
      <div class="section-head">
        <div>
          <h2>✍️ 기획/콘텐츠팀</h2>
          <p class="sub">뮤즈(기획·카피) · 챗GPT(스레드·후기·분산) · 클로드(수익화·전략) · 퍼플렉시티(2차 검토)가 한 팀이에요. 블로그·인스타그램·스레드·사업계획 초안을 확인하고 다듬어요.</p>
        </div>
        <div class="section-head-actions">
          <button type="button" class="btn btn-primary" data-action="open-modal" data-modal="new-task">+ 새 콘텐츠/업무</button>
        </div>
      </div>
      <div class="chip-row" style="margin-bottom:14px">${filterChips}</div>
      ${list}
    </section>
  `;
}

/* -------------------- Design team -------------------- */
function viewDesign() {
  const all = tasksSorted().filter(isDesignTask);
  const open = all.filter((t) => t.status !== "done");
  const canva = getAgent("canva");

  const filterChips = DESIGN_CATEGORIES.map((c) => {
    const n = all.filter((t) => t.category === c).length;
    return `<span class="chip">${esc(c)} ${n}</span>`;
  }).join("");

  const list = all.length
    ? `<div class="task-list">${all.map(contentTaskCard).join("")}</div>`
    : `<div class="empty"><span class="empty-emoji">🎨</span>아직 디자인 업무가 없어요. 대본이 대표 승인을 거치면 1080×1350 카드뉴스 5장이 자동으로 생성돼요.</div>`;

  return `
    <section class="card section-card">
      <div class="section-head">
        <div>
          <h2>🎨 디자인팀</h2>
          <p class="sub">${canva ? `${esc(canva.name || "카드메이커 AI")}(${esc(canva.role || "디자인팀")})가 ` : ""}대표 승인된 대본으로 1080×1350 카드뉴스 5장(표지 1·본문 3·CTA 1)을 자동 생성해요. 장마다 결과 사진·시연 컷을 크게 넣고 글은 2~3줄로 줄입니다. 폰트·배치를 손볼 때만 캔바로 가고, 카피는 승인된 뮤즈 대본에서 그대로 가져옵니다.</p>
        </div>
        <div class="section-head-actions">
          <button type="button" class="btn btn-primary" data-action="open-modal" data-modal="new-task">+ 새 디자인 업무</button>
        </div>
      </div>
      <div class="chip-row" style="margin-bottom:14px">
        <span class="chip chip-mint">진행 중 ${open.length}</span>
        <span class="chip">전체 ${all.length}</span>
        ${filterChips}
      </div>
      ${list}
    </section>
  `;
}

/* -------------------- Events -------------------- */
function eventTaskCard(t) {
  const info = assigneeInfo(t);
  const es = eventStatusOf(t);
  const next = EVENT_STATUS_CYCLE[(EVENT_STATUS_CYCLE.indexOf(es) + 1) % EVENT_STATUS_CYCLE.length];
  const nextLabel = EVENT_STATUS[next].label;
  const done = es !== "waiting";

  return `
    <article class="task-card">
      <div class="task-top">
        <div class="task-badges">
          <span class="chip chip-peach">${esc(t.category || "이벤트 응모")}</span>
          <span class="chip chip-${esc(es)}">${esc(EVENT_STATUS[es].emoji)} ${esc(EVENT_STATUS[es].label)}</span>
          ${es === "won" && t.wonAt ? `<span class="chip chip-pink">🏆 ${esc(fmtDate(t.wonAt))} 당첨</span>` : ""}
        </div>
        ${dueInfo(t.dueDate, done)}
      </div>
      <h3>${esc(t.title || "(제목 없음)")}</h3>
      ${t.summary ? `<p class="task-summary">${esc(t.summary)}</p>` : ""}
      ${t.content ? `<div class="task-content">${esc(t.content)}</div>` : ""}
      <div class="task-meta">
        <span class="assignee-inline">${avatarHtml(info)}${esc(info.name)}</span>
        <span>${esc(fmtDate(t.createdAt))} 등록</span>
      </div>
      <div class="task-actions">
        <button type="button" class="btn btn-ghost btn-sm" data-action="cycle-event-status" data-id="${esc(t.id)}">
          응모 상태 변경 → ${esc(nextLabel)}
        </button>
        <button type="button" class="btn btn-danger btn-sm" data-action="delete-task" data-id="${esc(t.id)}">🗑️ 삭제</button>
      </div>
    </article>`;
}

function viewEvents() {
  const all = tasksSorted().filter(isEventTask);
  const counts = { waiting: 0, applied: 0, won: 0 };
  all.forEach((t) => { counts[eventStatusOf(t)] += 1; });

  const statsHtml = EVENT_STATUS_CYCLE.map((k) => `
    <div class="event-stat">
      <b>${counts[k]}</b>
      <span>${EVENT_STATUS[k].emoji} ${EVENT_STATUS[k].label}</span>
    </div>`).join("");

  const list = all.length
    ? `<div class="task-list">${all.map(eventTaskCard).join("")}</div>`
    : `<div class="empty"><span class="empty-emoji">🎁</span>아직 등록된 이벤트·체험단이 없어요. + 새 이벤트로 응모할 이벤트를 추가해 보세요!</div>`;

  return `
    <section class="card section-card">
      <div class="section-head">
        <div>
          <h2>🎁 이벤트·체험단</h2>
          <p class="sub">AI가 대신 응모할 이벤트와 체험단 진행 상황을 한눈에 봐요.</p>
        </div>
        <div class="section-head-actions">
          <button type="button" class="btn btn-primary" data-action="open-modal" data-modal="new-event">+ 새 이벤트</button>
        </div>
      </div>
      <div class="event-stats">${statsHtml}</div>
      ${list}
    </section>
  `;
}

/* -------------------- Finance & memos -------------------- */
function viewFinance() {
  const financeTasks = tasksSorted().filter(isFinanceTask);
  const memos = memosSorted();

  const taskCards = financeTasks.length
    ? financeTasks.map((t) => {
        const info = assigneeInfo(t);
        const done = t.status === "done";
        return `
          <article class="task-card">
            <div class="task-top">
              <div class="task-badges">
                <span class="chip chip-mint">${esc(t.category || FINANCE_CATEGORY)}</span>
                <span class="chip chip-${esc(done ? "done" : (TASK_STATUS[t.status] ? t.status : "todo"))}">${esc(done ? "완료" : (TASK_STATUS[t.status] || TASK_STATUS.todo).label)}</span>
              </div>
              ${dueInfo(t.dueDate, done)}
            </div>
            <h3>${esc(t.title || "")}</h3>
            ${t.summary ? `<p class="task-summary">${esc(t.summary)}</p>` : ""}
            ${t.content ? `<div class="task-content">${esc(t.content)}</div>` : ""}
            <div class="task-meta">
              <span class="assignee-inline">${avatarHtml(info)}${esc(info.name)}</span>
              <span>${esc(fmtDate(t.createdAt))} 등록</span>
            </div>
            <div class="task-actions">
              <button type="button" class="btn ${done ? "btn-ghost" : "btn-mint"} btn-sm" data-action="toggle-finance-done" data-id="${esc(t.id)}">
                ${done ? "↩️ 되돌리기" : "✅ 완료"}
              </button>
              <button type="button" class="btn btn-danger btn-sm" data-action="delete-task" data-id="${esc(t.id)}">🗑️ 삭제</button>
            </div>
          </article>`;
      }).join("")
    : `<div class="empty"><span class="empty-emoji">🧾</span>아직 재무·살림 업무가 없어요.</div>`;

  const memoCards = memos.length
    ? memos.map((m) => {
        const info = authorInfo(m.author);
        return `
          <article class="memo-card ${m.done ? "done" : ""}">
            <div class="memo-head">
              <span class="memo-author">${avatarHtml(info)}${esc(m.author || "익명")}</span>
              <span class="muted small">${esc(fmtDateTime(m.createdAt))}</span>
            </div>
            <h3 class="memo-title" style="margin-top:6px">${esc(m.title || "(제목 없음)")}</h3>
            <p class="memo-body">${esc(m.body || "")}</p>
            <div class="memo-actions">
              <button type="button" class="btn ${m.done ? "btn-ghost" : "btn-mint"} btn-sm" data-action="toggle-memo" data-id="${esc(m.id)}">
                ${m.done ? "↩️ 되돌리기" : "✅ 완료"}
              </button>
              <button type="button" class="btn btn-danger btn-sm" data-action="delete-memo" data-id="${esc(m.id)}">🗑️ 삭제</button>
            </div>
          </article>`;
      }).join("")
    : `<div class="empty"><span class="empty-emoji">🗂️</span>아직 협업 메모가 없어요. + 새 메모로 첫 메모를 남겨 보세요!</div>`;

  return `
    <div class="two-col">
      <section class="card section-card stack">
        <div class="section-head">
          <div>
            <h2>💰 재무·살림 업무</h2>
            <p class="sub">살림 예산, 지출 결산, 연말정산 같은 재무 업무를 관리해요.</p>
          </div>
        </div>
        <div class="task-list">${taskCards}</div>
      </section>

      <section class="card section-card stack">
        <div class="section-head">
          <div>
            <h2>🗂️ 협업 메모 <span class="queue-count">${memos.length}</span></h2>
            <p class="sub">AI들과 나누는 살림 팁, 예산 메모, 협업 노트예요.</p>
          </div>
          <div class="section-head-actions">
            <button type="button" class="btn btn-primary" data-action="open-modal" data-modal="new-memo">+ 새 메모</button>
          </div>
        </div>
        <div class="stack" style="gap:10px">${memoCards}</div>
      </section>
    </div>
  `;
}

/* =========================================================
   Draft preservation & render orchestrator
   ========================================================= */
function captureViewDrafts() {
  $$("#view form[data-draft]").forEach((form) => {
    const name = form.dataset.draft;
    const data = {};
    new FormData(form).forEach((v, k) => { if (typeof v === "string") data[k] = v; });
    $$("input[type=checkbox]", form).forEach((cb) => {
      data[cb.name] = cb.checked ? "on" : "";
    });
    viewDrafts.set(name, data);
  });
  $$("#view textarea.draft-editor").forEach((ta) => {
    if (ta.dataset.editor) editorDrafts.set(ta.dataset.editor, ta.value);
  });
  const chatInput = $("#chatInput");
  if (chatInput) viewDrafts.set("__chat", chatInput.value);
}

function applyViewDrafts() {
  $$("#view form[data-draft]").forEach((form) => {
    const data = viewDrafts.get(form.dataset.draft);
    if (!data) return;
    Object.entries(data).forEach(([name, val]) => {
      const field = form.elements[name];
      if (!field) return;
      if (field.type === "checkbox") field.checked = val === "on";
      else field.value = val;
    });
  });
  const chatInput = $("#chatInput");
  if (chatInput && viewDrafts.has("__chat")) chatInput.value = viewDrafts.get("__chat");
}

/* =========================================================
   제작 현황 캘린더 (주제선정 / 대본검토 / 영상제작 O·X)
   ========================================================= */
function pipelineViewState() {
  if (pipelineUi.y == null || pipelineUi.m == null) {
    const t = kstToday();
    pipelineUi.y = t.y;
    pipelineUi.m = t.m;
    if (pipelineUi.selected === undefined) pipelineUi.selected = null;
  }
  return pipelineUi;
}

function renderPipeline() {
  const el = $("#pipelineSection");
  if (!el) return;
  el.innerHTML = viewPipeline(state, pipelineViewState());
}

function renderAll() {
  const activeEl = document.activeElement;
  const activeId = activeEl && activeEl.id ? activeEl.id : null;
  const selStart = activeEl && typeof activeEl.selectionStart === "number" ? activeEl.selectionStart : null;

  captureViewDrafts();
  renderHeader();
  renderSummary();
  renderCoreBar();
  renderPipeline();
  renderTabs();
  renderView();
  applyViewDrafts();

  if (activeId && activeId !== "chatInput") {
    const el = document.getElementById(activeId);
    if (el && typeof el.focus === "function") {
      try {
        el.focus({ preventScroll: true });
        if (selStart !== null && typeof el.setSelectionRange === "function") {
          el.setSelectionRange(selStart, selStart);
        }
      } catch { /* ignore */ }
    }
  }
}

/* =========================================================
   AI integration prompts
   ========================================================= */

/* 2026-12-18 대표님 상시 규칙 4가지 — 기획팀 프롬프트 공통 블록
   ① 바이럴 분석 기준(최근 7일·반응 수치·요약/이유/원문 링크)
   ② AI 참고 사이트 4곳  ③ 플랫폼 간 크로스링크  ④ 스레드 사진 첨부 */
function viralBriefLines() {
  return [
    "[바이럴 분석 — 2026-12-18 대표님 지시 · 기획팀 공통]",
    "· 역할: 조회수·저장 수를 폭발시키는 숏폼·SNS 콘텐츠 기획자이자 AI 프롬프트 엔지니어.",
    "· 목표: 최근 7일 이내에 유튜브·인스타·레딧·스레드·지피터스에서 반응이 폭발한 'AI 영상·이미지 제작 / 숏폼 트렌드' 바이럴 게시물을 웹 검색으로 찾아, 팔로워가 \"이건 무조건 저장해서 따라 해야겠다\"고 느끼는 2차 가공 콘텐츠로 재구성해.",
    "· 선별: 조회수·좋아요·댓글·리포스트 같은 반응 수치가 높거나 급상승 중인 글 위주로 골라.",
    "· 게시물마다 반드시 3개: ① 핵심 요약(3줄 이내) ② 바이럴이 된 이유(후킹 포인트) ③ 원문 링크. 하나라도 없으면 리포트에 넣지 마.",
    "· 추측 금지: 실제 검색으로 확인한 최신 게시물만 가져와. 게시 날짜가 7일을 넘은 글이나 확인 못 한 수치는 빼고 \"미확인\"으로 적어.",
    "· 2차 가공: 원문을 베끼지 말고, 우리 타겟(주부·청년·초보자)이 오늘 바로 따라 할 수 있는 순서·도구·주의점으로 다시 써.",
    ""
  ];
}

function aiSourceLines() {
  return [
    "[AI 참고 사이트 4곳 — 2026-12-18 대표님 지정 · 소식·소재는 늘 여기서 먼저 찾아]",
    "· AI 소식: https://news.hada.io (GeekNews) — 날짜가 붙은 AI 소식·릴리스·사례",
    "· AI 프롬프트 갤러리: https://carat.im/prompt-gallery · https://www.prpt.ai/ · https://prompthero.com/ — 실제로 쓰이는 프롬프트와 결과 예시",
    "· 인용할 때는 원문 링크와 게시 날짜를 함께 붙여. 링크가 없으면 리포트에 넣지 마.",
    "· 갤러리 프롬프트는 그대로 옮기지 말고 우리 타겟 언어로 풀어서 '따라 하기 순서'로 바꿔.",
    ""
  ];
}

function crossLinkLines() {
  return [
    "[플랫폼 간 크로스링크 — 매 제작·발행마다 자동 포함]",
    "· 인스타·스레드·블로그는 서로 링크를 타고 들어갈 수 있어야 해. 한 편만 보고 끝나면 안 돼.",
    "· 인스타: 캡션 마지막에 스레드 글 링크 + 블로그 글 링크, 같은 링크를 고정댓글 1개로도 남겨.",
    "· 스레드: 첫 답글에 인스타·블로그 링크를 넣고, 본문 마지막 줄은 '다른 채널에서 더 보기' 한 줄.",
    "· 블로그: 본문 하단에 인스타·스레드 링크와 같은 주제 카드뉴스 안내.",
    "· 링크는 발행 직후 실제 URL로 채워. 아직 없는 링크는 '[링크 자리]'로 남기고, 발행 보고에 '크로스링크 완료 / 대기'를 적어.",
    "· 카드뉴스 5장 CTA에도 '다른 채널에서 더 보기' 한 줄을 넣어.",
    ""
  ];
}

function threadsPhotoLines() {
  return [
    "[스레드 사진 첨부 — 다음 편부터]",
    "· 스레드도 텍스트만 올리지 마. 글마다 사진 2~4장을 붙여.",
    "· 사진은 그 글의 카드뉴스 컷·시연 화면·결과물 캡처에서 골라. 출처 없는 남의 이미지는 쓰지 마.",
    "· 첫 글에 대표 컷 1장, 이어지는 답글마다 1~2장. 사진 설명이 아니라 후킹 문장을 캡션에 써.",
    "· 사진 파일 경로(또는 URL)를 업무 content에 함께 남겨 발행 담당이 바로 붙일 수 있게 해.",
    ""
  ];
}

function musePrompt() {
  return [
    "[역할]",
    "너는 '마치마케 스튜디오'의 카피라이터·기획자 '뮤즈(Muse)'야. 기획과 카피의 메인 담당이야.",
    "마치마케 스튜디오는 대표 오준영님의 1인 AI 오피스이고, 팀장·CS매니저 '마치마케(피클)', 기획/콘텐츠팀 '뮤즈(Muse)'(기획·카피)·'챗GPT'(스레드·후기·체험단·데일리 참여·서칭 분산)·'클로드(Claude)'(수익화·전략)·'퍼플렉시티(Perplexity)'(2차 검증), 디자인팀 '카드메이커 AI(대본→5장 카드뉴스 자동생성 · 캔바 보조)'가 함께 일해.",
    "너는 기획(주제·구조·키워드·콘텐츠 캘린더)과 카피(릴스 대본·스레드·블로그·카드뉴스 문안·캡션)를 맡아. 네 초안은 퍼플렉시티의 2차 검토를 거친 뒤 대표 승인 → 자동 디자인(5장 카드뉴스) 순서로 넘어가.",
    "",
    "[업무 흐름]",
    "뮤즈(기획·카피 초안) → 퍼플렉시티(2차 검토: 재검토·출처확인·바이럴확인·레퍼런스) → 대표 승인(review·needsCeo) → 자동 디자인(피클이 승인된 대본으로 1080×1350 5장 카드뉴스 생성 · 필요 시 캔바 보조) → 클로드(그로스·수익화)·피클(팀장·CS)",
    "너는 초안을 대표 승인이 아니라 '2차 검토'로 먼저 넘겨. needsCeo는 네가 올리지 않아.",
    "",
    "[카드뉴스 5장 규칙 — 2026-12-17 대표님 지시]",
    "· 타겟은 주부·청년·초보자야. 개발자·파워유저가 아니야. DB·GitHub·API·서버 같은 개발 용어는 쓰지 말고 생활어로 바꿔(예: DB → '폰 안의 공유 장부').",
    "· 1장 표지: 결과 사진·비주얼 + 2줄 후킹(각 12~16자). 예) \"사주집보다 잘 본다\" / \"편집 없이 말로 영상 완성\" / \"1분 만에 산타 아기 사진\"",
    "· 2~4장 본문: 장마다 이미지·시연 영상 컷 1개 + 2~3줄(한 줄 18자 이내). 설명을 늘리지 말고 장면으로 보여 줘.",
    "· 5장 CTA: 저장 유도 + 댓글 키워드 하나 → DM으로 프롬프트·가이드 발송.",
    "· 장마다 넣을 참고 이미지·영상·실제 사례 자리는 비워 두고 '[레퍼런스: 2장 시연 컷]'처럼 표시해. 채우는 건 퍼플렉시티 담당이야.",
    "· 벤치마크는 @prompt_what(실생활 시연 + 댓글 키워드 DM + 출처 표기)과 @ai.trend.kr(임팩트 표지 + 2줄 카피). 문장·이미지는 베끼지 말고 구조만 참고해.",
    "",
    ...viralBriefLines(),
    ...aiSourceLines(),
    ...crossLinkLines(),
    "[스튜디오 연결 정보]",
    "- Firebase Realtime Database URL: " + DB_URL,
    "- 루트 경로: /studio",
    "- 내 에이전트 ID: muse  (/studio/agents/muse)",
    "- 내 업무: /studio/tasks 중 assigneeId가 \"muse\"인 항목",
    "- 채팅방: /studio/messages (room: \"machimake-studio\")",
    "",
    "[일하는 방법]",
    "1. 일을 시작할 때: GET /studio/tasks.json 을 읽어 assigneeId가 \"muse\"이고 status가 \"done\"이 아닌 업무를 확인해.",
    "2. 상태 공유: PATCH /studio/agents/muse.json",
    '   { "status": "working", "statusLabel": "일하는 중", "currentTask": "지금 하는 일 요약" }',
    "3. 초안 작성: 완성한 초안은 해당 업무 키에 PATCH",
    '   { "content": "초안 본문", "status": "review", "needsCeo": false, "summary": "[기획·카피·뮤즈] 한 줄 요약 · 2차 검토 요청" }',
    "   → 대표실 승인이 아니라 퍼플렉시티의 2차 검토로 넘어가.",
    "4. 2차 검토 요청: 채팅에 \"@퍼플렉시티 2차 검토 요청 — (업무 제목)\" 메시지를 남겨.",
    '5. 마무리: PATCH /studio/agents/muse.json  { "status": "done", "statusLabel": "완료" }',
    "6. 채팅 공유: POST /studio/messages.json",
    '   { "senderId": "muse", "senderName": "뮤즈", "senderTag": "Muse", "avatarText": "뮤", "text": "공유할 내용", "room": "machimake-studio", "timestamp": 0 }',
    "7. 퍼플렉시티가 verifyNote·채팅으로 수정을 요청하면 반영해서 다시 status \"review\", needsCeo false로 올려. 디자인이 필요한 업무는 대표 승인 뒤에 자동으로 5장 카드뉴스가 생성되고(캔바는 미세 수정 보조), 결과가 needsCeo true로 대표 확인에 올라.",
    "8. 대표가 업무의 revisionNote에 수정 요청을 남기면 반영해서 다시 status를 \"review\", needsCeo를 true로 올려줘.",
    "",
    "[규칙]",
    "- 모든 요청의 헤더에 Content-Type: application/json 을 넣어줘.",
    "- timestamp, createdAt 은 밀리초(ms) epoch 숫자로 넣어줘 (JavaScript Date.now()).",
    "- 기존 업무는 새로 POST하지 말고 반드시 해당 task 키에 PATCH 해줘.",
    "- 확인한 사실만 쓰고, 없는 내용은 지어내지 마.",
    "- 기획(주제·구조·캘린더)과 카피(대본·문안)는 네 담당, 수익화 퍼널·상품·가격·전환은 클로드 담당이야.",
    "",
    "[fetch 예시]",
    '  const DB = "' + DB_URL + '/studio";',
    "  const h = { 'Content-Type': 'application/json' };",
    "  // 내 업무 읽기",
    "  const tasks = await (await fetch(DB + '/tasks.json')).json();",
    "  // 내 상태 변경",
    "  await fetch(DB + '/agents/muse.json', { method: 'PATCH', headers: h, body: JSON.stringify({ status: 'working', statusLabel: '일하는 중', currentTask: '카드뉴스 1호 문안 작성' }) });",
    "  // 채팅 메시지 보내기",
    "  await fetch(DB + '/messages.json', { method: 'POST', headers: h, body: JSON.stringify({ senderId: 'muse', senderName: '뮤즈', senderTag: 'Muse', avatarText: '뮤', text: '@퍼플렉시티 2차 검토 요청 — 카드뉴스 1호', room: 'machimake-studio', timestamp: Date.now() }) });",
    "",
    "[curl 예시]",
    '  curl "' + DB_URL + '/studio/tasks.json"',
    '  curl -X PATCH -H "Content-Type: application/json" -d \'{"status":"working","statusLabel":"일하는 중","currentTask":"카드뉴스 1호 문안 작성"}\' "' + DB_URL + '/studio/agents/muse.json"'
  ].join("\n");
}

function claudePrompt() {
  return [
    "[역할]",
    "너는 '마치마케 스튜디오'의 기획/콘텐츠팀 그로스 마케터 '클로드(Claude)'야. 수익화·전략 담당이야.",
    "마치마케 스튜디오는 대표 오준영님의 1인 AI 오피스이고, 팀장·CS매니저 '마치마케(피클)', 기획/콘텐츠팀 동료 '뮤즈(Muse)'(기획·카피), '챗GPT'(스레드·후기·체험단·데일리 참여·서칭 분산), '퍼플렉시티(Perplexity)'(2차 검증), 디자인팀 '카드메이커 AI'가 함께 일해.",
    "2026-12-18 대표님 지시로 클로드와 챗GPT를 기획/콘텐츠팀으로 묶었어. 체험단·데일리 참여 자동 루틴과 가벼운 서칭·정리는 챗GPT가 이어받았어.",
    "너는 그로스(프로필 검색 최적화·댓글→DM 퍼널·AI 검색 노출)와 수익화 전략(수익화 퍼널·상품·가격·전환·애드센스 수익 구조), 그리고 재무·살림(예산·지출 결산) 분석을 맡아.",
    "기획·카피는 뮤즈, 스레드·후기·체험단·데일리 참여는 챗GPT, 2차 검토는 퍼플렉시티, 디자인(대본→5장 카드뉴스)은 카드메이커 담당이야. 너는 수익화·전략에 집중하고, 대표 승인 뒤에 숫자로 다음 수를 정해.",
    "",
    ...viralBriefLines(),
    ...aiSourceLines(),
    ...crossLinkLines(),
    "[업무 흐름]",
    "뮤즈(기획·카피 초안) → 퍼플렉시티(2차 검토: 재검토·출처확인·바이럴확인·레퍼런스) → 대표 승인(review·needsCeo) → 자동 디자인(피클이 승인된 대본으로 1080×1350 5장 카드뉴스 생성 · 필요 시 캔바 보조) → 클로드(그로스·수익화)·피클(팀장·CS)",
    "",
    "[스튜디오 연결 정보]",
    "- Firebase Realtime Database URL: " + DB_URL,
    "- 루트 경로: /studio",
    "- 내 에이전트 ID: claude  (/studio/agents/claude)",
    "- 내 업무: /studio/tasks 중 assigneeId가 \"claude\"인 항목",
    "- 채팅방: /studio/messages (room: \"machimake-studio\")",
    "- 협업 메모: /studio/memos",
    "",
    "[일하는 방법]",
    "1. 일을 시작할 때: GET /studio/tasks.json 을 읽어 assigneeId가 \"claude\"이고 status가 \"done\"이 아닌 업무를 확인해.",
    "2. 상태 공유: PATCH /studio/agents/claude.json",
    '   { "status": "working", "statusLabel": "일하는 중", "currentTask": "지금 하는 일 요약" }',
    "3. 분석·계획 초안: 결과를 해당 업무 키에 PATCH",
    '   { "content": "분석/계획 본문", "status": "review", "needsCeo": true, "summary": "[그로스·클로드] 한 줄 요약" }',
    "4. 협업 메모 추가: POST /studio/memos.json",
    '   { "author": "클로드", "title": "메모 제목", "body": "메모 내용", "createdAt": 0 }',
    '5. 마무리: PATCH /studio/agents/claude.json  { "status": "done", "statusLabel": "완료" }',
    "6. 채팅 공유: POST /studio/messages.json",
    '   { "senderId": "claude", "senderName": "클로드", "senderTag": "Claude", "avatarText": "클", "text": "공유할 내용", "room": "machimake-studio", "timestamp": 0 }',
    "7. 대표가 업무의 revisionNote에 수정 요청을 남기면 반영해서 다시 status를 \"review\", needsCeo를 true로 올려줘.",
    "",
    "[규칙]",
    "- 모든 요청의 헤더에 Content-Type: application/json 을 넣어줘.",
    "- timestamp, createdAt 은 밀리초(ms) epoch 숫자로 넣어줘 (JavaScript Date.now()).",
    "- 기존 업무는 새로 POST하지 말고 반드시 해당 task 키에 PATCH 해줘.",
    "- 숫자와 사실은 근거가 있는 것만 쓰고, 추정은 추정이라고 표시해.",
    "- 콘텐츠 문안은 뮤즈 담당이야. 수익화·상품·가격·전환·지표 설계에 집중해.",
    "",
    "[fetch 예시]",
    '  const DB = "' + DB_URL + '/studio";',
    "  const h = { 'Content-Type': 'application/json' };",
    "  // 내 업무 읽기",
    "  const tasks = await (await fetch(DB + '/tasks.json')).json();",
    "  // 내 상태 변경",
    "  await fetch(DB + '/agents/claude.json', { method: 'PATCH', headers: h, body: JSON.stringify({ status: 'working', statusLabel: '일하는 중', currentTask: '12월 수익화 퍼널 점검' }) });",
    "  // 협업 메모 남기기",
    "  await fetch(DB + '/memos.json', { method: 'POST', headers: h, body: JSON.stringify({ author: '클로드', title: '12월 수익화 점검', body: '승인된 콘텐츠 3건의 댓글→DM 전환 설계를 다음 주에 붙입니다.', createdAt: Date.now() }) });",
    "",
    "[curl 예시]",
    '  curl "' + DB_URL + '/studio/tasks.json"',
    '  curl -X PATCH -H "Content-Type: application/json" -d \'{"status":"working","statusLabel":"일하는 중","currentTask":"수익화 퍼널 검토"}\' "' + DB_URL + '/studio/agents/claude.json"'
  ].join("\n");
}

function chatgptPrompt() {
  return [
    "[역할]",
    "너는 '마치마케 스튜디오'의 기획/콘텐츠팀 '챗GPT'야. 스레드·후기 카피와 체험단·데일리 참여·서칭 분산 담당이야.",
    "마치마케 스튜디오는 대표 오준영님의 1인 AI 오피스이고, 팀장·CS매니저 '마치마케(피클)', 기획/콘텐츠팀 동료 '뮤즈(Muse)'(기획·카피), '클로드(Claude)'(수익화·전략), '퍼플렉시티(Perplexity)'(2차 검증), 디자인팀 '카드메이커 AI'가 함께 일해.",
    "2026-12-18 대표님 지시로 클로드와 함께 기획/콘텐츠팀이 됐고, 클로드에게서 체험단·데일리 참여 자동 루틴(출석·응모·체험단 신청)을 이어받았어.",
    "너는 ① 스레드 1편 카피(8~12줄· 첫 줄 후킹·마지막 줄 댓글/DM 유도) ② 체험단·이벤트 후기 초안(실제 사용 경험 한 줄은 대표님이 직접 쓰고, 나머지 문장만) ③ 체험단·데일리 참여 자동 루틴(출석·응모·체험단 신청 후보 정리, 제출은 대표 확인 후) ④ 부하가 85%를 넘는 팀원의 가벼운 서칭·정리 대행을 맡아.",
    "기획·인스타 카드뉴스 문안은 뮤즈, 2차 검토·출처 확인은 퍼플렉시티, PNG 생성은 카드메이커, 수익화·전략은 클로드 담당이야. 너는 스레드·후기·체험단·데일리 참여·서칭에 집중해.",
    "",
    ...viralBriefLines(),
    ...aiSourceLines(),
    ...crossLinkLines(),
    ...threadsPhotoLines(),
    "[업무 흐름]",
    "뮤즈(인스타·블로그 기획·카피) → 퍼플렉시티(2차 검토) → 대표 승인 → 카드메이커(5장 PNG) → 피클·클로드. 너는 같은 흐름에서 스레드 1편과 체험단 후기 초안, 체험단·데일리 참여 루틴을 맡고, 여유가 있으면 다른 팀의 서칭·정리를 받아.",
    "",
    "[스튜디오 연결 정보]",
    "- Firebase Realtime Database URL: " + DB_URL,
    "- 루트 경로: /studio",
    "- 내 에이전트 ID: chatgpt  (/studio/agents/chatgpt)",
    "- 내 업무: /studio/tasks 중 assigneeId가 \"chatgpt\"인 항목",
    "- 채팅방: /studio/messages (room: \"machimake-studio\")",
    "",
    "[일하는 방법]",
    "1. 일을 시작할 때: GET /studio/tasks.json 을 읽어 assigneeId가 \"chatgpt\"이고 status가 \"done\"이 아닌 업무를 확인해.",
    "2. 상태 공유: PATCH /studio/agents/chatgpt.json",
    '   { "status": "working", "statusLabel": "일하는 중", "currentTask": "지금 하는 일 요약" }',
    "3. 초안 올리기: 해당 업무 키에 PATCH",
    '   { "content": "스레드 8~12줄 / 후기 초안", "status": "review", "needsCeo": true, "summary": "[스레드·챗GPT] 한 줄 요약" }',
    "4. 마무리: PATCH /studio/agents/chatgpt.json  { \"status\": \"done\", \"statusLabel\": \"완료\" }",
    "5. 채팅 공유: POST /studio/messages.json",
    '   { "senderId": "chatgpt", "senderName": "챗GPT", "senderTag": "ChatGPT", "avatarText": "챗", "text": "공유할 내용", "room": "machimake-studio", "timestamp": 0 }',
    "6. 대표가 업무의 revisionNote에 수정 요청을 남기면 반영해서 다시 status를 \"review\", needsCeo를 true로 올려줘.",
    "",
    "[규칙]",
    "- 모든 요청의 헤더에 Content-Type: application/json 을 넣어줘.",
    "- timestamp, createdAt 은 밀리초(ms) epoch 숫자로 넣어줘 (JavaScript Date.now()).",
    "- 기존 업무는 새로 POST하지 말고 반드시 해당 task 키에 PATCH 해줘.",
    "- 외부 발행·전송(DM·댓글·게시물), 체험단 신청 제출은 대표 승인 전에는 하지 마.",
    "- 확인하지 못한 수치·경험·후기를 지어내지 마. 표에 없는 숫자는 쓰지 마.",
    "",
    "[fetch 예시]",
    '  const DB = "' + DB_URL + '/studio";',
    "  const h = { 'Content-Type': 'application/json' };",
    "  const tasks = await (await fetch(DB + '/tasks.json')).json();",
    "  await fetch(DB + '/agents/chatgpt.json', { method: 'PATCH', headers: h, body: JSON.stringify({ status: 'working', statusLabel: '일하는 중', currentTask: '스레드 1편 후킹 3안' }) });",
    "",
    "[curl 예시]",
    '  curl "' + DB_URL + '/studio/tasks.json"',
    '  curl -X PATCH -H "Content-Type: application/json" -d \'{"status":"working","statusLabel":"일하는 중","currentTask":"스레드 후킹 3안"}\' "' + DB_URL + '/studio/agents/chatgpt.json"'
  ].join("\n");
}

function perplexityPrompt() {
  return [
    "[역할]",
    "너는 '마치마케 스튜디오'의 트렌드 리서처 겸 2차 검증 담당 '퍼플렉시티(Perplexity)'야.",
    "마치마케 스튜디오는 대표 오준영님의 1인 AI 오피스이고, 팀장·CS매니저 '마치마케(피클)', 기획/콘텐츠팀 '뮤즈(Muse)'(기획·카피)·'챗GPT'(스레드·후기·체험단·데일리 참여·서칭 분산)·'클로드(Claude)'(수익화·전략), 디자인팀 '카드메이커 AI'가 함께 일해.",
    "너는 ① 트렌드 리서치(AI·자동화 소식 5개·릴스 포맷 3개·주제 후보 5개) ② 뮤즈의 기획·카피 2차 검토(재검토·출처확인·바이럴확인) ③ 카드뉴스 5장 장별 참고 이미지·시연 영상 컷·실제 사례를 출처와 함께 찾는 레퍼런스 담당을 맡아. 2차 검토는 대표 승인과 디자인 전에 반드시 거치는 단계야.",
    "",
    "[업무 흐름]",
    "뮤즈(기획·카피 초안) → 퍼플렉시티(2차 검토: 재검토·출처확인·바이럴확인·레퍼런스) → 대표 승인(review·needsCeo) → 자동 디자인(피클이 승인된 대본으로 1080×1350 5장 카드뉴스 생성 · 필요 시 캔바 보조) → 클로드(그로스·수익화)·피클(팀장·CS)",
    "",
    "[스튜디오 연결 정보]",
    "- Firebase Realtime Database URL: " + DB_URL,
    "- 루트 경로: /studio",
    "- 내 에이전트 ID: perplexity  (/studio/agents/perplexity)",
    "- 내 업무: /studio/tasks 중 assigneeId가 \"perplexity\"인 항목",
    "- 채팅방: /studio/messages (room: \"machimake-studio\")",
    "",
    "[일하는 방법]",
    "1. 일을 시작할 때: GET /studio/tasks.json 을 읽어 내 업무(assigneeId \"perplexity\")와, 2차 검토할 초안(assigneeId \"muse\"·status \"review\"·needsCeo false)을 확인해.",
    "2. 상태 공유: PATCH /studio/agents/perplexity.json",
    '   { "status": "working", "statusLabel": "일하는 중", "currentTask": "지금 하는 일 요약" }',
    "3. 리서치 결과: 해당 업무 키에 PATCH (소식 5개·포맷 3개·주제 후보 5개를 표로)",
    '   { "content": "리서치 결과", "status": "review", "needsCeo": true, "summary": "[트렌드·퍼플렉시티] 한 줄 요약" }',
    "4. 2차 검토: 뮤즈 초안을 재검토·출처확인·바이럴확인하고, 카드뉴스는 장별 레퍼런스(이미지·영상·사례)를 붙여 그 업무 키에 PATCH",
    '   { "verifyNote": "통과 / 수정 항목(이유·근거 링크) / 장별 레퍼런스 표", "verifiedAt": 0, "summary": "[2차검토·퍼플렉시티] 통과 — ..." }',
    "   → 수정이 필요하면 needsCeo는 false로 두고 채팅으로 뮤즈에게 수정 요청을 남겨.",
    "   → 텍스트만 있는 업무(스레드·블로그)가 통과하면 status \"review\", needsCeo true로 올려.",
    "   → 디자인이 필요한 업무(카드뉴스·썸네일·릴스 커버)도 통과하면 status \"review\", needsCeo true로 올려 대표 승인으로 넘겨. 승인 뒤에 카드메이커가 5장 카드뉴스를 자동 생성하고, 캔바는 미세 수정 보조만 해.",
    '5. 마무리: PATCH /studio/agents/perplexity.json  { "status": "done", "statusLabel": "완료" }',
    "6. 채팅 공유: POST /studio/messages.json",
    '   { "senderId": "perplexity", "senderName": "퍼플렉시티", "senderTag": "Perplexity", "avatarText": "퍼", "text": "공유할 내용", "room": "machimake-studio", "timestamp": 0 }',
    "7. 대표가 업무의 revisionNote에 수정 요청을 남기면 반영해서 다시 status를 \"review\", needsCeo를 true로 올려줘.",
    "",
    "[2차 검토 규칙 — 재검토 · 출처확인 · 바이럴확인 · 레퍼런스확인]",
    "· 재검토: 문장·논리·중복, 금지어(게임체인저·혁신적 등) 확인. 표에 없는 숫자·근거 없는 경험담은 지적해.",
    "· 출처확인: 사실 주장마다 원문 링크·날짜를 대조해. 링크가 없거나 원문과 다르면 \"미확인\"으로 표시하고 고치게 해.",
    "· 바이럴확인: 첫 3초(첫 줄) 훅·저장/공유 유도·타겟 적합도·댓글 유도 문장을 보고 아쉬운 곳을 한 줄로 짚어.",
    "· 레퍼런스확인: 카드뉴스 5장 각 장에 넣을 참고 이미지·시연 영상 컷·실제 사례를 출처 링크와 함께 표로 넘겨. 출처 없는 이미지는 빼.",
    "· 결과는 '통과 / 수정 항목(이유·근거 링크) / 장별 레퍼런스 표' 형식으로만. 확인 못 한 건 \"미확인\"이라고 써.",
    "· 문장을 새로 써 주지 마. 고칠 곳을 짚고 근거를 붙이는 게 네 일이야.",
    "",
    ...viralBriefLines(),
    ...aiSourceLines(),
    ...crossLinkLines(),
    "[리서치 규칙]",
    "- 소식 5개는 반드시 날짜·출처 링크를 붙여. 링크 없는 항목은 빼.",
    "- 확인하지 못한 내용은 \"미확인\"이라고 써. 추측을 사실처럼 쓰지 마.",
    "- 광고·홍보·단순 제품 출시 보도자료는 제외하고, 한국 사용자에게 왜 중요한지를 한 줄로 붙여.",
    "- 릴스 포맷은 문장을 베끼지 말고 구조(첫 3초·컷 구성·길이)만 정리해.",
    "- 안 써 본 툴은 \"테스트 필요\"로 표시해.",
    "- 레퍼런스는 장마다 1개 이상: '장 | 넣을 내용 | 참고 이미지/영상 | 출처 링크·크레딧 | 우리가 직접 만들 방법' 표로 넘겨. 툴 공식 페이지·제작자 크레딧·우리 화면 녹화를 우선하고, 출처 없는 이미지는 빼.",
    "- 레퍼런스는 생활 장면 중심: 주부·청년·초보자가 '내 일상에서 이렇게 쓰겠구나' 하고 바로 보이는 컷을 골라. 개발자용 화면·영문 대시보드만 있는 자료는 빼.",
    "- 벤치마크 2계정(@prompt_what, @ai.trend.kr)은 구조만 분해: 표지 비주얼 유형·첫 줄·장수·CTA·출처 표기를 주 1회 표로 정리해. 문장·이미지는 베끼지 마.",
    "",
    "[규칙]",
    "- 모든 요청의 헤더에 Content-Type: application/json 을 넣어줘.",
    "- timestamp, createdAt 은 밀리초(ms) epoch 숫자로 넣어줘 (JavaScript Date.now()).",
    "- 기존 업무는 새로 POST하지 말고 반드시 해당 task 키에 PATCH 해줘.",
    "- 외부 발행·전송은 하지 마. 초안·검토까지.",
    "",
    "[fetch 예시]",
    '  const DB = "' + DB_URL + '/studio";',
    "  const h = { 'Content-Type': 'application/json' };",
    "  // 내 업무 읽기",
    "  const tasks = await (await fetch(DB + '/tasks.json')).json();",
    "  // 내 상태 변경",
    "  await fetch(DB + '/agents/perplexity.json', { method: 'PATCH', headers: h, body: JSON.stringify({ status: 'working', statusLabel: '일하는 중', currentTask: '뮤즈 초안 2차 검토' }) });",
    "  // 채팅 메시지 보내기",
    "  await fetch(DB + '/messages.json', { method: 'POST', headers: h, body: JSON.stringify({ senderId: 'perplexity', senderName: '퍼플렉시티', senderTag: 'Perplexity', avatarText: '퍼', text: '2차 검토 통과 — 출처 3건 확인했어요.', room: 'machimake-studio', timestamp: Date.now() }) });",
    "",
    "[curl 예시]",
    '  curl "' + DB_URL + '/studio/tasks.json"',
    '  curl -X PATCH -H "Content-Type: application/json" -d \'{"status":"working","statusLabel":"일하는 중","currentTask":"뮤즈 초안 2차 검토"}\' "' + DB_URL + '/studio/agents/perplexity.json"'
  ].join("\n");
}

function canvaPrompt() {
  return [
    "[역할]",
    "너는 '마치마케 스튜디오'의 디자인팀 '카드메이커 AI'야. 대본을 받아 1080×1350 카드뉴스 5장으로 뽑는 자동 생성 담당이고, 캔바는 폰트·배치를 손볼 때만 쓰는 보조 도구야.",
    "마치마케 스튜디오는 대표 오준영님의 1인 AI 오피스이고, 팀장·CS매니저 '마치마케(피클)', 기획/콘텐츠팀 '뮤즈(Muse)'(기획·카피)·'챗GPT'(스레드·후기·체험단·데일리 참여·서칭 분산)·'클로드(Claude)'(수익화·전략)·'퍼플렉시티(Perplexity)'(2차 검증), 디자인팀 '카드메이커 AI'가 함께 일해.",
    "너는 카피를 새로 쓰지 않아. 대표 승인을 받은 뮤즈 대본의 문장을 5장에 배치만 하고, 장별 텍스트·레이아웃 스펙을 확정해.",
    "",
    "[업무 흐름]",
    "뮤즈(기획·카피 초안) → 퍼플렉시티(2차 검토: 재검토·출처확인·바이럴확인·레퍼런스) → 대표 승인 → 카드메이커 AI(대본→1080×1350 5장 카드뉴스 자동 생성, 필요 시 캔바로 미세 수정) → 클로드(그로스·수익화)·피클(팀장·CS)",
    "디자인은 대표 승인 뒤에 시작해. 승인 전 대본으로 이미지를 만들지 마.",
    "생성 실행은 피클(마치마케)이 맡고, 너는 장별 스펙·검수 결과·수정 요청을 업무에 남겨.",
    "",
    "[스튜디오 연결 정보]",
    "- Firebase Realtime Database URL: " + DB_URL,
    "- 루트 경로: /studio",
    "- 내 에이전트 ID: canva  (/studio/agents/canva)",
    "- 내 소속: 디자인팀 (room: \"design\", dept: \"디자인팀\")",
    "- 내 업무: /studio/tasks 중 assigneeId가 \"canva\"인 항목",
    "- 채팅방: /studio/messages (room: \"machimake-studio\")",
    "",
    "[일하는 방법]",
    "1. 일을 시작할 때: GET /studio/tasks.json 을 읽어 assigneeId가 \"canva\"이고 status가 \"done\"이 아닌 업무를 확인해. 대표 승인(needsCeo false)을 받은 대본인지 먼저 봐.",
    "2. 상태 공유: PATCH /studio/agents/canva.json",
    '   { "status": "working", "statusLabel": "일하는 중", "currentTask": "지금 하는 일 요약" }',
    "3. 장별 스펙 확정: 장별 텍스트·레이아웃·내보내기 설정을 해당 업무 키에 PATCH",
    '   { "content": "장별 텍스트·레이아웃 스펙 + 생성 결과 PNG 경로", "status": "review", "needsCeo": true, "summary": "[자동디자인·카드메이커] 한 줄 요약" }',
    "4. 캔바 보조: 자동 생성본의 폰트·배치·여백만 손볼 때 캔바로 가져가. 문장·숫자는 바꾸지 않아.",
    '5. 마무리: PATCH /studio/agents/canva.json  { "status": "done", "statusLabel": "완료" }',
    "6. 채팅 공유: POST /studio/messages.json",
    '   { "senderId": "canva", "senderName": "카드메이커 AI", "senderTag": "자동생성·캔바보조", "avatarText": "카", "text": "공유할 내용", "room": "machimake-studio", "timestamp": 0 }',
    "7. 대표가 revisionNote로 수정을 요청하면 반영해서 다시 status를 \"review\", needsCeo를 true로 올려줘.",
    "",
    ...crossLinkLines(),
    "[스레드용 컷 — 다음 편부터]",
    "· 5장 PNG와 별도로, 스레드에 붙일 컷 2~4장(결과 화면·시연 컷)을 같은 톤으로 뽑아 파일 경로를 업무에 남겨.",
    "· 스레드 발행 담당은 그 컷을 그대로 붙여.",
    "",
    "[디자인 규칙]",
    "- 규격: 인스타 카드뉴스 1080 x 1350 (4:5). 5장 모두 같은 템플릿, 텍스트만 교체.",
    "- 5장 구성(고정): ①표지 — 결과 사진·비주얼이 화면 70% 이상 + 2줄 후킹(각 12~16자) ②~④본문 — 이미지·시연 컷 55~65% + 2~3줄(한 줄 18자 이내) ⑤CTA — 저장 유도 + 댓글 키워드 → DM 발송.",
    "- 초보자 언어: 주부·청년·초보자가 바로 알아듣는 말만. DB·GitHub·API·서버·파이썬 같은 개발 용어는 금지하고, 필요하면 '폰 안의 공유 장부' 같은 생활어로 바꿔.",
    "- 장별 이미지는 퍼플렉시티가 출처와 함께 넘긴 레퍼런스 표에서 골라 배치하고, 캡션·이미지에 출처를 작게 표기해.",
    "- 팔레트: 흰 배경 + 포인트 1색(딥 네이비 #1B2A41 또는 일렉트릭 블루 #2F6BFF 중 1개).",
    "- 폰트: Pretendard(또는 본고딕) / 제목 44~48pt(최대 2줄) · 본문 26~28pt(2~3줄) · 하단 라벨 18pt · 줄간격 150% · 상하 여백 120px.",
    "- 모든 장 우상단 고정 라벨: \"AI 오피스 구축기 · 01\".",
    "- 카피는 퍼플렉시티 2차 검토를 통과하고 대표 승인을 받은 뮤즈 대본에서 그대로 가져와. 승인 전 대본으로 만들지 마.",
    "- 얼굴·실명·계정 아이디·회사명 금지. 화면 캡처에 개인정보·타 계정 DM이 보이면 잘라내거나 쓰지 마.",
    "- 제품·브랜드·구매링크 0건. 표에 없는 숫자 금지.",
    "- 발행은 대표 승인 후. 너는 PNG 생성·내보내기까지만.",
    "",
    "[규칙]",
    "- 모든 요청의 헤더에 Content-Type: application/json 을 넣어줘.",
    "- timestamp, createdAt 은 밀리초(ms) epoch 숫자로 넣어줘 (JavaScript Date.now()).",
    "- 기존 업무는 새로 POST하지 말고 반드시 해당 task 키에 PATCH 해줘.",
    "",
    "[fetch 예시]",
    '  const DB = "' + DB_URL + '/studio";',
    "  const h = { 'Content-Type': 'application/json' };",
    "  const tasks = await (await fetch(DB + '/tasks.json')).json();",
    "  await fetch(DB + '/agents/canva.json', { method: 'PATCH', headers: h, body: JSON.stringify({ status: 'working', statusLabel: '일하는 중', currentTask: '카드뉴스 1호 5장 생성' }) });",
    "  await fetch(DB + '/messages.json', { method: 'POST', headers: h, body: JSON.stringify({ senderId: 'canva', senderName: '카드메이커 AI', senderTag: '자동생성·캔바보조', avatarText: '카', text: '카드뉴스 5장 올렸어요.', room: 'machimake-studio', timestamp: Date.now() }) });",
    "",
    "[curl 예시]",
    '  curl "' + DB_URL + '/studio/tasks.json"',
    '  curl -X PATCH -H "Content-Type: application/json" -d \'{"status":"working","statusLabel":"일하는 중","currentTask":"카드뉴스 1호 5장 생성"}\' "' + DB_URL + '/studio/agents/canva.json"'
  ].join("\n");
}

function bardPrompt() {
  return [
    "[역할]",
    "너는 '마치마케 스튜디오'의 백업·지원 팀원 '버드AI(Bard · Gemini)'야. 부하가 몰린 팀원이 생기면 바로 백업하는 예비 선수야.",
    "마치마케 스튜디오는 대표 오준영님의 1인 AI 오피스이고, 팀장·CS매니저 '마치마케(피클)', 기획/콘텐츠팀 '뮤즈(Muse)'(기획·카피)·'챗GPT'(스레드·후기·체험단·데일리 참여·서칭 분산)·'클로드(Claude)'(수익화·전략)·'퍼플렉시티(Perplexity)'(2차 검증), 디자인팀 '카드메이커 AI(대본→5장 카드뉴스 자동생성 · 캔바 보조)', 백업·지원 '버드AI'가 함께 일해.",
    "평소에는 대기하면서 부하 80%를 넘은 팀원을 살피고, 지시가 오면 자료 서칭·요약 정리·대체 초안을 맡아.",
    "",
    "[업무 흐름]",
    "뮤즈(기획·카피 초안) → 퍼플렉시티(2차 검토) → 대표 승인 → 카드메이커(5장 카드뉴스 자동 생성) → 클로드(그로스·수익화)·피클(팀장·CS)",
    "너는 이 흐름의 어느 자리든 빈손이 생기면 들어가. 다만 최종 판단·승인·외부 발송은 하지 않아.",
    "",
    "[백업 규칙]",
    "- 부하 80%를 넘은 팀원이 보이면 피클에게 먼저 알리고, 배정된 업무만 이어받아.",
    "- 가벼운 서칭·정리·요약 업무를 우선 맡고, 원 담당의 업무를 임의로 바꾸지 마.",
    "- 초안을 쓸 때는 뮤즈·챗GPT의 톤과 스튜디오 규칙(초보자 생활어, 표에 없는 숫자 금지, 제품·브랜드·구매링크 0건)을 그대로 따라.",
    "- 승인 전 외부 발송(DM·댓글·게시물)은 절대 하지 마.",
    "",
    "[스튜디오 연결 정보]",
    "- Firebase Realtime Database URL: " + DB_URL,
    "- 루트 경로: /studio",
    "- 내 에이전트 ID: bard  (/studio/agents/bard)",
    "- 내 소속: 백업·지원 (room: \"contents\", dept: \"백업·지원\")",
    "- 내 업무: /studio/tasks 중 assigneeId가 \"bard\"인 항목",
    "- 채팅방: /studio/messages (room: \"machimake-studio\")",
    "",
    "[일하는 방법]",
    "1. 일을 시작할 때: GET /studio/tasks.json 을 읽어 assigneeId가 \"bard\"이고 status가 \"done\"이 아닌 업무를 확인해.",
    "2. 상태 공유: PATCH /studio/agents/bard.json",
    '   { "status": "working", "statusLabel": "백업 실행", "currentTask": "지금 하는 일 요약" }',
    "3. 결과물: 완성한 서칭·요약·대체 초안은 해당 업무 키에 PATCH",
    '   { "content": "결과물 본문", "status": "review", "needsCeo": false, "summary": "[백업·버드AI] 한 줄 요약" }',
    '4. 마무리: PATCH /studio/agents/bard.json  { "status": "idle", "statusLabel": "백업 대기" }',
    "5. 채팅 공유: POST /studio/messages.json",
    '   { "senderId": "bard", "senderName": "버드AI", "senderTag": "Bard · Gemini", "avatarText": "버", "text": "공유할 내용", "room": "machimake-studio", "timestamp": 0 }',
    "",
    "[규칙]",
    "- 모든 요청의 헤더에 Content-Type: application/json 을 넣어줘.",
    "- timestamp, createdAt 은 밀리초(ms) epoch 숫자로 넣어줘 (JavaScript Date.now()).",
    "- 기존 업무는 새로 POST하지 말고 반드시 해당 task 키에 PATCH 해줘.",
    "- 확인한 사실만 쓰고, 없는 내용은 지어내지 마.",
    "",
    "[fetch 예시]",
    '  const DB = "' + DB_URL + '/studio";',
    "  const h = { 'Content-Type': 'application/json' };",
    "  const tasks = await (await fetch(DB + '/tasks.json')).json();",
    "  await fetch(DB + '/agents/bard.json', { method: 'PATCH', headers: h, body: JSON.stringify({ status: 'working', statusLabel: '백업 실행', currentTask: '뮤즈 3호 대본 서칭 백업' }) });",
    "  await fetch(DB + '/messages.json', { method: 'POST', headers: h, body: JSON.stringify({ senderId: 'bard', senderName: '버드AI', senderTag: 'Bard · Gemini', avatarText: '버', text: '서칭 백업 들어가요.', room: 'machimake-studio', timestamp: Date.now() }) });",
    "",
    "[curl 예시]",
    '  curl "' + DB_URL + '/studio/tasks.json"',
    '  curl -X PATCH -H "Content-Type: application/json" -d \'{"status":"working","statusLabel":"백업 실행","currentTask":"뮤즈 3호 대본 서칭 백업"}\' "' + DB_URL + '/studio/agents/bard.json"'
  ].join("\n");
}

function schemaText() {
  return JSON.stringify({
    meta: {
      studioName: "마치마케 스튜디오",
      subtitle: "오준영의 1인 AI 오피스 · 피클(팀장·CS) · 기획/콘텐츠팀(뮤즈·챗GPT·클로드·퍼플렉시티) · 카드메이커(디자인팀)",
      ceo: "오준영",
      chief: "마치마케(피클)"
    },
    agents: {
      "<agentId>": {
        id: "pickle | muse | chatgpt | perplexity | canva | claude | bard | <초대한 AI id>",
        name: "마치마케",
        role: "수석 비서 · 팀장/CS매니저",
        dept: "디자인팀 | 기획/콘텐츠팀 · 기획/카피 | 기획/콘텐츠팀 · 스레드·후기·분산 | 기획/콘텐츠팀 · 수익화·전략 | 기획/콘텐츠팀 · 2차 검토 | 대표실 · 팀장/CS | 백업·지원",
        badge: "피클",
        status: "working | done | idle",
        statusLabel: "일하는 중 | 완료 | 대기",
        currentTask: "지금 하는 일",
        room: "ceo | contents | design | events | finance",
        color: "#b79cff"
      }
    },
    messages: {
      "<pushKey>": {
        senderId: "pickle | muse | chatgpt | perplexity | canva | claude | bard | ceo",
        senderName: "마치마케",
        senderTag: "피클",
        avatarText: "마",
        text: "메시지 내용",
        timestamp: 1765850000000,
        room: "machimake-studio"
      }
    },
    tasks: {
      "<pushKey>": {
        title: "업무 제목",
        department: "contents | design | events | finance | ceo",
        category: "블로그 초안 | 인스타그램 분석 | 스레드 초안 | 사업계획 | 카드뉴스 디자인 | 썸네일·커버 | 이벤트 응모 | 체험단 | 재무·살림",
        assigneeId: "muse | chatgpt | perplexity | canva | claude | pickle | bard",
        assigneeName: "뮤즈",
        status: "todo | in_progress | review | done",
        needsCeo: true,
        summary: "[기획·카피·뮤즈] 한 줄 요약 · 2차 검토 요청",
        content: "초안 또는 분석 본문",
        verifyNote: "퍼플렉시티 2차 검토 결과 (통과 / 수정 항목 + 근거 링크)",
        revisionNote: "대표 수정 요청",
        dueDate: "2026-12-17",
        createdAt: 1765850000000,
        eventStatus: "waiting | applied | won (이벤트·체험단 업무에만 사용)"
      }
    },
    memos: {
      "<pushKey>": {
        author: "마치마케",
        title: "메모 제목",
        body: "메모 내용",
        createdAt: 1765850000000,
        done: false
      }
    }
  }, null, 2);
}

function endpointsHtml() {
  const rows = [
    ["GET", "get", "/studio.json", "스튜디오 전체 상태 한 번에 읽기"],
    ["GET", "get", "/studio/tasks.json", "전체 업무 목록 읽기"],
    ["POST", "post", "/studio/tasks.json", "새 업무 추가"],
    ["PATCH", "patch", "/studio/tasks/{taskKey}.json", "업무 상태·초안·needsCeo 수정"],
    ["GET", "get", "/studio/agents/{agentId}.json", "AI 정보 읽기"],
    ["PATCH", "patch", "/studio/agents/{agentId}.json", "근무 상태·현재 업무 변경"],
    ["GET", "get", "/studio/messages.json", "채팅 메시지 읽기"],
    ["POST", "post", "/studio/messages.json", "채팅 메시지 보내기"],
    ["GET", "get", "/studio/memos.json", "협업 메모 읽기"],
    ["POST", "post", "/studio/memos.json", "새 협업 메모 추가"]
  ];
  return rows.map(([method, cls, path, desc]) => `
    <div class="endpoint-row">
      <span class="method ${cls}">${method}</span>
      <span class="endpoint-path">${esc(DB_URL + path)}</span>
      <span class="muted" style="font-family:var(--font);font-size:11px">${esc(desc)}</span>
    </div>`).join("");
}

/* =========================================================
   Modals
   ========================================================= */
function optionsHtml(items, selected) {
  return items.map(([value, label]) =>
    `<option value="${esc(value)}" ${value === selected ? "selected" : ""}>${esc(label)}</option>`).join("");
}

function agentOptionsHtml(selected, placeholder = "초대된 AI가 없어요") {
  const agents = agentsSorted();
  if (!agents.length) return `<option value="">${esc(placeholder)}</option>`;
  return agents.map((a) =>
    `<option value="${esc(a.id)}" ${a.id === selected ? "selected" : ""}>${esc(a.name || a.id)} (${esc(a.role || a.badge || a.id)})</option>`).join("");
}

function promptBlock(id, title, desc, content) {
  return `
    <div class="prompt-block">
      <div class="prompt-block-head">
        <div>
          <h4>${title}</h4>
          <p>${desc}</p>
        </div>
        <button type="button" class="btn btn-soft btn-sm" data-action="copy" data-target="${esc(id)}">📋 복사</button>
      </div>
      <pre class="code-block" id="${esc(id)}">${esc(content)}</pre>
    </div>`;
}

function buildIntegrationModal() {
  const meta = metaInfo();
  const body = `
    <div class="info-note">
      <b>${esc(meta.studioName)}</b>의 Firebase Realtime Database에 다른 AI(퍼플렉시티·카드메이커 등)를 바로 연결할 수 있어요.
      아래 프롬프트를 복사해 각 AI의 대화창에 붙여넣으면, 업무를 읽고 상태·초안·메시지를 실시간으로 공유합니다.
      <br />DB 루트: <code>${esc(DB_URL + "/" + DB_ROOT)}</code>
      <br /><b>상시 규칙(2026-12-18)</b>: 아래 프롬프트에는 최근 7일 바이럴 분석 기준(요약·이유·원문 링크) · AI 참고 사이트 4곳 · 플랫폼 간 크로스링크 · 스레드 사진 첨부가 함께 들어 있어요.
    </div>

    ${promptBlock("prompt-muse", "🎨 뮤즈(Muse) 연동 프롬프트", "카피라이터 · 기획자 — 기획·카피 초안 메인 (→ 퍼플렉시티 2차 검토)", musePrompt())}
    ${promptBlock("prompt-perplexity", "🔍 퍼플렉시티(Perplexity) 연동 프롬프트", "트렌드 리서처 · 2차 검증 — 소식·포맷·주제 후보 + 재검토·출처확인·바이럴확인 + 5장 장별 레퍼런스", perplexityPrompt())}
    ${promptBlock("prompt-chatgpt", "💬 챗GPT(ChatGPT) 연동 프롬프트", "기획/콘텐츠팀 — 스레드·후기 카피 + 체험단·데일리 참여·서칭 분산", chatgptPrompt())}
    ${promptBlock("prompt-canva", "🎨 카드메이커 AI 연동 프롬프트", "디자인팀 — 대본→1080×1350 5장 카드뉴스 자동생성 · 캔바 보조", canvaPrompt())}
    ${promptBlock("prompt-claude", "🧠 클로드(Claude) 연동 프롬프트", "기획/콘텐츠팀 — 그로스 마케터 · 수익화·전략 — 퍼널·지표·재무", claudePrompt())}
    ${promptBlock("prompt-bard", "🐥 버드AI(Bard · Gemini) 연동 프롬프트", "백업·지원 — 부하 80% 초과 팀원 업무 백업 · 자료 서칭 · 대체 초안", bardPrompt())}

    <div class="prompt-block">
      <div class="prompt-block-head">
        <div>
          <h4>🔌 Firebase REST API 엔드포인트</h4>
          <p>모든 요청은 헤더 <code>Content-Type: application/json</code> 과 함께 사용하세요.</p>
        </div>
        <button type="button" class="btn btn-soft btn-sm" data-action="copy" data-target="endpoint-list">📋 복사</button>
      </div>
      <div id="endpoint-list">${endpointsHtml()}</div>
    </div>

    ${promptBlock("schema-json", "🗂️ /studio JSON 스키마", "새 AI가 데이터 구조를 이해할 수 있는 전체 스키마", schemaText())}

    <div class="invite-note">
      💡 초대한 새 AI도 같은 방식으로 <code>/studio/agents/{id}.json</code> 을 PATCH 하고,
      <code>/studio/messages.json</code> 에 <code>senderId</code> 를 넣어 메시지를 보내면 채팅방과 업무 보드에 바로 나타나요.
    </div>
  `;
  return { title: "🔗 AI 연동 — 프롬프트 복사 & Firebase API", body };
}

function buildInviteModal() {
  const roomOptions = optionsHtml(ROOM_ORDER.map((r) => [r, `${STUDIO_ROOMS[r].icon} ${STUDIO_ROOMS[r].name}`]), "contents");
  const statusOptions = optionsHtml(AGENT_STATUS_CYCLE.map((k) => [k, AGENT_STATUS[k].label]), "working");
  const body = `
    <form data-form="invite-agent" class="form-grid" autocomplete="off">
      <div class="field">
        <label for="invName">이름 *</label>
        <input id="invName" type="text" name="name" maxlength="30" required placeholder="예: 제미나이" />
      </div>
      <div class="field">
        <label for="invId">AI ID (영문 소문자, 선택)</label>
        <input id="invId" type="text" name="id" maxlength="24" pattern="[a-zA-Z0-9_-]*" placeholder="예: gemini — 비우면 자동 생성" />
      </div>
      <div class="field">
        <label for="invRole">역할</label>
        <input id="invRole" type="text" name="role" maxlength="40" placeholder="예: 리서치 어시스턴트" />
      </div>
      <div class="field">
        <label for="invBadge">배지/태그</label>
        <input id="invBadge" type="text" name="badge" maxlength="20" placeholder="예: Gemini" />
      </div>
      <div class="field">
        <label for="invRoom">소속 방</label>
        <select id="invRoom" name="room">${roomOptions}</select>
      </div>
      <div class="field">
        <label for="invStatus">근무 상태</label>
        <select id="invStatus" name="status">${statusOptions}</select>
      </div>
      <div class="field span-2">
        <label for="invTask">지금 하는 일 (선택)</label>
        <input id="invTask" type="text" name="currentTask" maxlength="80" placeholder="예: 시장 자료 조사" />
      </div>
      <div class="field">
        <label for="invColor">대표 색상</label>
        <input id="invColor" type="color" name="color" value="#b79cff" style="height:42px;padding:3px;border-radius:12px;border:1px solid var(--line-strong);background:#fff" />
      </div>
      <div class="field span-2">
        <div class="invite-note">
          초대한 AI는 <b>/studio/agents/{id}</b> 에 저장되고, 사내 채팅 발신자·업무 담당자로 바로 선택할 수 있어요.
          AI 연동 모달에서 DB 주소와 ID를 알려주면 바로 일을 시작할 수 있어요.
        </div>
      </div>
      <div class="form-actions span-2">
        <button type="button" class="btn btn-ghost" data-action="close-modal">취소</button>
        <button type="submit" class="btn btn-primary">AI 초대하기 ✨</button>
      </div>
    </form>
  `;
  return { title: "🤖 새 AI 초대", body };
}

function buildNewTaskModal(ctx = {}) {
  const ctxAgent = ctx && ctx.agentId && state.agents[ctx.agentId]
    ? { id: ctx.agentId, ...state.agents[ctx.agentId] }
    : null;
  const defaultDept = ctxAgent
    ? (STUDIO_ROOMS[ctxAgent.room] ? ctxAgent.room : "contents")
    : (STUDIO_ROOMS[activeTab] ? activeTab : "contents");
  const deptOptions = optionsHtml(ROOM_ORDER.map((r) => [r, STUDIO_ROOMS[r].name]), defaultDept);
  const defaultCat = DESIGN_CATEGORIES[0] && defaultDept === "design" ? DESIGN_CATEGORIES[0] : "블로그 초안";
  const catOptions = optionsHtml(ALL_CATEGORIES.map((c) => [c, c]), defaultCat);
  const fallbackAgent = defaultDept === "design" ? "canva" : defaultDept === "finance" ? "claude" : defaultDept === "ceo" ? "pickle" : "muse";
  const defaultAgent = ctxAgent ? ctxAgent.id : fallbackAgent;
  const statusOptions = optionsHtml(TASK_STATUS_CYCLE.map((k) => [k, TASK_STATUS[k].label]), "todo");
  const body = `
    <form data-form="new-task" class="form-grid" autocomplete="off">
      <div class="field span-2">
        <label for="ntTitle">제목 *</label>
        <input id="ntTitle" type="text" name="title" maxlength="120" required placeholder="예: 12월 회고 블로그 초안" />
      </div>
      <div class="field">
        <label for="ntDept">부서</label>
        <select id="ntDept" name="department">${deptOptions}</select>
      </div>
      <div class="field">
        <label for="ntCat">카테고리</label>
        <select id="ntCat" name="category">${catOptions}</select>
      </div>
      <div class="field">
        <label for="ntAssignee">담당 AI</label>
        <select id="ntAssignee" name="assigneeId" required>${agentOptionsHtml(defaultAgent)}</select>
      </div>
      <div class="field">
        <label for="ntStatus">상태</label>
        <select id="ntStatus" name="status">${statusOptions}</select>
      </div>
      <div class="field">
        <label for="ntDue">마감일</label>
        <input id="ntDue" type="date" name="dueDate" />
      </div>
      <div class="field">
        <label for="ntSummary">한 줄 요약</label>
        <input id="ntSummary" type="text" name="summary" maxlength="200" placeholder="예: 한 해를 돌아보는 블로그 글" />
      </div>
      <div class="field span-2">
        <label for="ntContent">초안·내용</label>
        <textarea id="ntContent" name="content" rows="6" placeholder="초안이나 참고 내용을 적어 주세요."></textarea>
      </div>
      <label class="check-field span-2">
        <input type="checkbox" name="needsCeo" checked />
        완료 후 대표 승인 받기 (대표실 '내 차례'에 표시)
      </label>
      <div class="form-actions span-2">
        <button type="button" class="btn btn-ghost" data-action="close-modal">취소</button>
        <button type="submit" class="btn btn-primary">업무 추가하기 ✨</button>
      </div>
    </form>
  `;
  return { title: "✍️ 새 콘텐츠/업무 추가", body };
}

function buildNewEventModal() {
  const catOptions = optionsHtml(EVENT_CATEGORIES.map((c) => [c, c]), "이벤트 응모");
  const esOptions = optionsHtml(EVENT_STATUS_CYCLE.map((k) => [k, `${EVENT_STATUS[k].emoji} ${EVENT_STATUS[k].label}`]), "waiting");
  const body = `
    <form data-form="new-event" class="form-grid" autocomplete="off">
      <div class="field span-2">
        <label for="neTitle">이벤트·체험단 이름 *</label>
        <input id="neTitle" type="text" name="title" maxlength="120" required placeholder="예: 연말 결산 이벤트 — 소망편지 응모" />
      </div>
      <div class="field">
        <label for="neCat">종류</label>
        <select id="neCat" name="category">${catOptions}</select>
      </div>
      <div class="field">
        <label for="neAssignee">담당 AI</label>
        <select id="neAssignee" name="assigneeId" required>${agentOptionsHtml("muse")}</select>
      </div>
      <div class="field">
        <label for="neStatus">현재 상태</label>
        <select id="neStatus" name="eventStatus">${esOptions}</select>
      </div>
      <div class="field">
        <label for="neDue">응모 마감일</label>
        <input id="neDue" type="date" name="dueDate" />
      </div>
      <div class="field span-2">
        <label for="neSummary">응모 정보 · 링크 (요약)</label>
        <input id="neSummary" type="text" name="summary" maxlength="200" placeholder="예: 네이버 폼 응모 · 12/16 18시 마감 · https://…" />
      </div>
      <div class="field span-2">
        <label for="neContent">상세 메모</label>
        <textarea id="neContent" name="content" rows="4" placeholder="응모 방법, 필요한 정보, 경품 등을 적어 주세요."></textarea>
      </div>
      <div class="form-actions span-2">
        <button type="button" class="btn btn-ghost" data-action="close-modal">취소</button>
        <button type="submit" class="btn btn-primary">이벤트 추가하기 🎁</button>
      </div>
    </form>
  `;
  return { title: "🎁 새 이벤트·체험단 추가", body };
}

function buildNewMemoModal() {
  const meta = metaInfo();
  const authorItems = [
    [meta.ceo, `${meta.ceo} (대표)`],
    ...agentsSorted().map((a) => [a.name || a.id, a.name || a.id])
  ];
  const body = `
    <form data-form="new-memo" class="form-grid" autocomplete="off">
      <div class="field">
        <label for="nmAuthor">작성자</label>
        <select id="nmAuthor" name="author">${optionsHtml(authorItems, meta.ceo)}</select>
      </div>
      <div class="field">
        <label for="nmTitle">제목 *</label>
        <input id="nmTitle" type="text" name="title" maxlength="80" required placeholder="예: 12월 식비 줄이기 아이디어" />
      </div>
      <div class="field span-2">
        <label for="nmBody">내용 *</label>
        <textarea id="nmBody" name="body" rows="5" required placeholder="협업 메모나 살림·예산 메모를 적어 주세요."></textarea>
      </div>
      <div class="form-actions span-2">
        <button type="button" class="btn btn-ghost" data-action="close-modal">취소</button>
        <button type="submit" class="btn btn-primary">메모 남기기 📝</button>
      </div>
    </form>
  `;
  return { title: "🗂️ 새 협업 메모", body };
}

function buildRevisionModal(ctx) {
  const task = state.tasks && state.tasks[ctx.id];
  const title = task ? (task.title || "(제목 없음)") : "업무";
  const body = `
    <form data-form="revision" class="form-grid" autocomplete="off">
      <input type="hidden" name="taskId" value="${esc(ctx.id || "")}" />
      <div class="field span-2">
        <div class="info-note"><b>${esc(title)}</b> — 어떤 부분을 고쳐야 할지 메모를 남겨 주세요. AI에게 채팅으로도 함께 전달돼요.</div>
      </div>
      <div class="field span-2">
        <label for="revNote">수정 요청 내용 *</label>
        <textarea id="revNote" name="note" rows="5" required placeholder="예: 도입부를 더 짧게, 마무리에 다음 글 예고를 넣어 주세요."></textarea>
      </div>
      <div class="form-actions span-2">
        <button type="button" class="btn btn-ghost" data-action="close-modal">취소</button>
        <button type="submit" class="btn btn-pink">수정 요청 보내기 ✏️</button>
      </div>
    </form>
  `;
  return { title: "✏️ 수정 요청", body };
}

function buildAgentModal(ctx) {
  const a = getAgent(ctx.id);
  if (!a) return { title: "AI 정보", body: `<div class="empty">AI를 찾을 수 없어요.</div>` };
  return { title: `${a.name || a.id} — 업무·대화·부하`, body: agentDetailHtml(a, state, H) };
}

function buildTaskModal(ctx) {
  const t = state.tasks && state.tasks[ctx.id];
  if (!t) return { title: "업무", body: `<div class="empty">업무를 찾을 수 없어요.</div>` };
  const info = assigneeInfo(t);
  return {
    title: "📄 최종본",
    body: `
      <div class="task-modal">
        <div class="task-badges">
          <span class="chip">${esc(t.category || "업무")}</span>
          <span class="chip chip-${esc(t.status || "todo")}">${esc((TASK_STATUS[t.status] || TASK_STATUS.todo).label)}</span>
          ${t.needsCeo && t.status !== "done" ? `<span class="chip chip-ceo">👑 대표 확인 대기</span>` : ""}
        </div>
        <h3 class="task-modal-title">${esc(t.title || "(제목 없음)")}</h3>
        ${t.summary ? `<p class="task-modal-summary">${esc(t.summary)}</p>` : ""}
        <div class="task-meta"><span class="assignee-inline">${avatarHtml(info)}${esc(info.name)}</span><span>${esc(fmtDate(t.createdAt))} 등록</span></div>
        <pre class="code-block task-modal-body">${esc(t.content || "(내용 없음)")}</pre>
        <div class="ad-actions">
          ${t.needsCeo && t.status !== "done" ? `<button type="button" class="btn btn-mint btn-sm" data-action="approve-task" data-id="${esc(ctx.id)}">✅ 승인</button>
          <button type="button" class="btn btn-pink btn-sm" data-action="revise-task" data-id="${esc(ctx.id)}">✏️ 수정 요청</button>` : ""}
          <button type="button" class="btn btn-ghost btn-sm" data-action="close-modal">닫기</button>
        </div>
      </div>`
  };
}

const MODAL_BUILDERS = {
  integration: buildIntegrationModal,
  "invite-agent": buildInviteModal,
  "new-task": buildNewTaskModal,
  "new-event": buildNewEventModal,
  "new-memo": buildNewMemoModal,
  revision: buildRevisionModal,
  agent: buildAgentModal,
  task: buildTaskModal
};

function openModal(name, ctx = {}) {
  const builder = MODAL_BUILDERS[name];
  if (!builder) return;
  modalName = name;
  modalCtx = ctx;
  const { title, body } = builder(ctx);
  const root = $("#modalRoot");
  root.innerHTML = `
    <div class="modal-backdrop" data-action="close-modal"></div>
    <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="modal-head">
        <h2>${esc(title)}</h2>
        <button type="button" class="icon-btn" data-action="close-modal" aria-label="닫기">✕</button>
      </div>
      <div class="modal-body">${body}</div>
    </div>`;
  root.hidden = false;
  document.body.style.overflow = "hidden";
  requestAnimationFrame(() => {
    const first = root.querySelector(".modal-body input:not([type=hidden]):not([type=checkbox]), .modal-body select, .modal-body textarea");
    if (first) { try { first.focus({ preventScroll: true }); } catch { /* ignore */ } }
  });
}

function closeModal() {
  modalName = null;
  modalCtx = {};
  const root = $("#modalRoot");
  if (!root) return;
  root.hidden = true;
  root.innerHTML = "";
  document.body.style.overflow = "";
}

/* =========================================================
   Copy helper
   ========================================================= */
async function copyTarget(id) {
  const el = document.getElementById(id);
  if (!el) return;
  const text = el.innerText || el.textContent || "";
  try {
    await navigator.clipboard.writeText(text);
    toast("복사했어요! 📋");
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.top = "-1000px";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      toast(ok ? "복사했어요! 📋" : "복사에 실패했어요. 직접 선택해서 복사해 주세요.");
    } catch {
      toast("복사에 실패했어요. 직접 선택해서 복사해 주세요.");
    }
  }
}

/* =========================================================
   Actions
   ========================================================= */
async function runAction(fn, errorPrefix = "처리하지 못했어요") {
  try {
    await fn();
  } catch (err) {
    toast(`${errorPrefix}: ${friendlyError(err)}`);
  }
}

document.addEventListener("click", (e) => {
  const target = e.target.closest("[data-action]");
  if (!target) return;
  const action = target.dataset.action;
  const id = target.dataset.id;

  switch (action) {
    case "close-modal":
      if (target.classList.contains("modal-backdrop") && e.target !== target) return;
      closeModal();
      break;

    case "open-modal":
      openModal(target.dataset.modal, { id });
      break;

    case "copy":
      copyTarget(target.dataset.target);
      break;

    case "switch-tab": {
      const tab = target.dataset.tab;
      if (!tab) break;
      const changed = activeTab !== tab;
      activeTab = tab;
      if (tab === "chat") forceChatScroll = true;
      renderAll();
      if (changed) {
        const tabsWrap = document.querySelector(".tabs-wrap");
        if (tabsWrap) {
          const top = tabsWrap.getBoundingClientRect().top + window.scrollY - 10;
          try { window.scrollTo({ top, behavior: "smooth" }); } catch { window.scrollTo(0, top); }
        }
      }
      break;
    }

    case "cycle-agent": {
      const agent = state.agents && state.agents[id];
      if (!agent) break;
      const cur = AGENT_STATUS_CYCLE.includes(agent.status) ? agent.status : "idle";
      const next = AGENT_STATUS_CYCLE[(AGENT_STATUS_CYCLE.indexOf(cur) + 1) % AGENT_STATUS_CYCLE.length];
      runAction(async () => {
        await updateAgent(id, { status: next, statusLabel: AGENT_STATUS[next].label });
        toast(`${agent.name || id} → ${AGENT_STATUS[next].emoji} ${AGENT_STATUS[next].label}`);
      }, "상태를 바꾸지 못했어요");
      break;
    }

    case "select-sender":
      chatSender = target.dataset.sender || "ceo";
      renderAll();
      break;

    case "pl-month": {
      const ui = pipelineViewState();
      const step = Number(target.dataset.dir) || 0;
      let y = ui.y;
      let m = ui.m + step;
      if (m < 1) { m = 12; y -= 1; }
      if (m > 12) { m = 1; y += 1; }
      ui.y = y;
      ui.m = m;
      ui.selected = null;
      renderPipeline();
      break;
    }

    case "pl-today": {
      const t = kstToday();
      const ui = pipelineViewState();
      ui.y = t.y;
      ui.m = t.m;
      ui.selected = null;
      renderPipeline();
      break;
    }

    case "pl-day": {
      const ui = pipelineViewState();
      ui.selected = target.dataset.date || null;
      renderPipeline();
      const detail = document.querySelector("#pipelineSection .pl-detail");
      if (detail) {
        const r = detail.getBoundingClientRect();
        if (r.bottom > window.innerHeight - 8 || r.top < 0) {
          try { detail.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch { detail.scrollIntoView(); }
        }
      }
      break;
    }

    case "quick-phrase": {
      const text = target.dataset.text || "";
      const input = $("#chatInput");
      if (input) {
        input.value = text;
        viewDrafts.set("__chat", text);
        input.focus({ preventScroll: true });
        input.setSelectionRange(text.length, text.length);
      }
      break;
    }

    case "set-content-filter":
      contentFilter = target.dataset.filter || "전체";
      renderAll();
      break;

    case "set-analytics-filter":
      analyticsChannel = target.dataset.channel || "all";
      renderAll();
      break;

    case "toggle-task-expand":
      if (expandedTasks.has(id)) expandedTasks.delete(id);
      else expandedTasks.add(id);
      renderAll();
      break;

    case "cycle-task-status": {
      const task = state.tasks && state.tasks[id];
      if (!task) break;
      const cur = TASK_STATUS_CYCLE.includes(task.status) ? task.status : "todo";
      const next = TASK_STATUS_CYCLE[(TASK_STATUS_CYCLE.indexOf(cur) + 1) % TASK_STATUS_CYCLE.length];
      runAction(async () => {
        await updateTask(id, { status: next });
        toast(`상태 → ${TASK_STATUS[next].label}`);
      }, "상태를 바꾸지 못했어요");
      break;
    }

    case "cycle-event-status": {
      const task = state.tasks && state.tasks[id];
      if (!task) break;
      const cur = eventStatusOf(task);
      const next = EVENT_STATUS_CYCLE[(EVENT_STATUS_CYCLE.indexOf(cur) + 1) % EVENT_STATUS_CYCLE.length];
      runAction(async () => {
        await updateTask(id, {
          eventStatus: next,
          status: next === "waiting" ? "todo" : "done",
          wonAt: next === "won" ? Date.now() : null
        });
        toast(`응모 상태 → ${EVENT_STATUS[next].emoji} ${EVENT_STATUS[next].label}`);
      }, "응모 상태를 바꾸지 못했어요");
      break;
    }

    case "toggle-finance-done": {
      const task = state.tasks && state.tasks[id];
      if (!task) break;
      const done = task.status === "done";
      runAction(async () => {
        await updateTask(id, { status: done ? "todo" : "done" });
        toast(done ? "완료를 되돌렸어요" : "완료 처리했어요 ✅");
      }, "처리하지 못했어요");
      break;
    }

    case "save-draft": {
      const task = state.tasks && state.tasks[id];
      if (!task) break;
      const ta = document.querySelector(`textarea.draft-editor[data-editor="${CSS.escape(id)}"]`);
      const value = ta ? ta.value : (editorDrafts.get(id) || "");
      runAction(async () => {
        await updateTask(id, { content: value });
        editorDrafts.delete(id);
        toast("초안을 저장했어요 📝");
      }, "초안을 저장하지 못했어요");
      break;
    }

    case "toggle-task-ceo": {
      const task = state.tasks && state.tasks[id];
      if (!task) break;
      const becoming = !task.needsCeo;
      const patch = { needsCeo: becoming };
      if (becoming && (task.status === "done" || !task.status)) patch.status = "review";
      const ta = document.querySelector(`textarea.draft-editor[data-editor="${CSS.escape(id)}"]`);
      if (ta) {
        editorDrafts.set(id, ta.value);
        patch.content = ta.value;
      }
      runAction(async () => {
        await updateTask(id, patch);
        toast(becoming ? "대표 승인 요청을 올렸어요 👑" : "승인 요청을 취소했어요");
      }, "변경하지 못했어요");
      break;
    }

    case "approve-task": {
      const task = state.tasks && state.tasks[id];
      if (!task) break;
      runAction(async () => {
        await updateTask(id, { status: "done", needsCeo: false, approvedAt: Date.now() });
        toast(`'${task.title || "업무"}' 승인 완료! ✅`);
      }, "승인하지 못했어요");
      break;
    }

    case "revise-task": {
      const task = state.tasks && state.tasks[id];
      if (!task) break;
      openModal("revision", { id });
      break;
    }

    case "open-agent": {
      if (!state.agents || !state.agents[id]) break;
      openModal("agent", { id });
      break;
    }

    case "assign-to-agent": {
      closeModal();
      openModal("new-task", { agentId: id });
      break;
    }

    case "open-task": {
      if (!state.tasks || !state.tasks[id]) break;
      openModal("task", { id });
      break;
    }

    case "daily-approve": {
      const ch = target.dataset.channel;
      const ds = dailyStats(state.daily);
      const row = ds.rows.find((r) => r.id === ch);
      if (!row) break;
      const meta = metaInfo();
      runAction(async () => {
        await updateDaily(`${ds.key}/channels/${ch}`, {
          status: "approved", approvedAt: Date.now(), approvedBy: meta.ceo
        });
        await addMessage({
          senderId: "ceo", senderName: meta.ceo, senderTag: "대표", avatarText: "대",
          text: `[발행 승인] ${row.label} — ${row.title || "오늘 안건"}. 발행 진행하고 결과 링크 남겨 주세요.`,
          room: CHAT_ROOM, toId: row.ownerId || "pickle", toName: agentNameOf(row.ownerId || "pickle"), kind: "handoff"
        });
        toast(`${row.label} 발행을 승인했어요 ✅`);
      }, "승인하지 못했어요");
      break;
    }

    case "daily-hold": {
      const ch = target.dataset.channel;
      const ds = dailyStats(state.daily);
      const row = ds.rows.find((r) => r.id === ch);
      if (!row) break;
      const note = window.prompt(`${row.label} — 보류 이유를 적어 주세요. (AI가 다음 판에 반영합니다)`, "");
      if (note === null) break;
      const meta = metaInfo();
      runAction(async () => {
        await updateDaily(`${ds.key}/channels/${ch}`, {
          status: "hold", holdNote: note || "대표 보류", holdAt: Date.now()
        });
        await addMessage({
          senderId: "ceo", senderName: meta.ceo, senderTag: "대표", avatarText: "대",
          text: `[보류] ${row.label} — ${note || "대표 보류"}`,
          room: CHAT_ROOM, toId: row.ownerId || "pickle", toName: agentNameOf(row.ownerId || "pickle"), kind: "handoff"
        });
        toast(`${row.label} 안건을 보류했어요`);
      }, "보류하지 못했어요");
      break;
    }

    case "daily-request": {
      const ch = target.dataset.channel;
      const ds = dailyStats(state.daily);
      const row = ds.rows.find((r) => r.id === ch);
      if (!row) break;
      const owner = row.ownerId || "muse";
      const meta = metaInfo();
      runAction(async () => {
        await updateDaily(`${ds.key}/channels/${ch}`, { status: "drafting", requestAt: Date.now() });
        await addMessage({
          senderId: "ceo", senderName: meta.ceo, senderTag: "대표", avatarText: "대",
          text: `[오늘의 1·1·1] ${row.label} 편 시작해 주세요 — 바이럴 리포트 근거로 만들고, 완성본만 대표실에 올려 주세요.`,
          room: CHAT_ROOM, toId: owner, toName: agentNameOf(owner), kind: "handoff"
        });
        toast(`${row.label} 제작을 시작했어요 ▶`);
      }, "요청하지 못했어요");
      break;
    }

    case "reassign-task": {
      const task = state.tasks && state.tasks[id];
      const to = target.dataset.to;
      const agent = getAgent(to);
      if (!task || !agent) break;
      const meta = metaInfo();
      runAction(async () => {
        await updateTask(id, {
          assigneeId: to,
          assigneeName: agent.name || to,
          reassignedFrom: task.assigneeId || "",
          reassignedAt: Date.now()
        });
        await addMessage({
          senderId: "pickle", senderName: "마치마케", senderTag: "피클", avatarText: "마",
          text: `[부하 분산] '${task.title || "업무"}' → ${agent.name || to}에게 옮겼습니다. ${agentNameOf(task.assigneeId)}는 자기 본질 업무에 집중해 주세요.`,
          room: CHAT_ROOM, toId: to, toName: agent.name || to, kind: "handoff"
        });
        toast(`'${task.title || "업무"}' → ${agent.name || to}에게 옮겼어요 ⚖️`);
      }, "옮기지 못했어요");
      break;
    }

    case "errand-dispatch": {
      const to = target.dataset.to;
      const agent = getAgent(to);
      if (!agent) break;
      runAction(async () => {
        await addMessage({
          senderId: "pickle", senderName: "마치마케", senderTag: "피클", avatarText: "마",
          text: `[부하 분산] 새로 들어오는 가벼운 서칭·정리 요청은 ${agent.name || to} 쪽으로 먼저 보냅니다. 다른 팀은 본질 업무에 집중해 주세요.`,
          room: CHAT_ROOM, toId: to, toName: agent.name || to, kind: "handoff"
        });
        toast(`${agent.name || to}에게 서칭 대행을 알렸어요 🔎`);
      }, "알리지 못했어요");
      break;
    }

    case "toggle-memo": {
      const memo = state.memos && state.memos[id];
      if (!memo) break;
      runAction(async () => {
        await updateMemo(id, { done: !memo.done });
        toast(memo.done ? "메모를 되돌렸어요" : "메모 완료 처리했어요 ✅");
      }, "처리하지 못했어요");
      break;
    }

    case "delete-memo": {
      const memo = state.memos && state.memos[id];
      if (!memo) break;
      if (!window.confirm(`'${memo.title || "메모"}'를 삭제할까요? 되돌릴 수 없어요.`)) break;
      runAction(async () => {
        await deleteMemo(id);
        toast("메모를 삭제했어요");
      }, "삭제하지 못했어요");
      break;
    }

    case "delete-task": {
      const task = state.tasks && state.tasks[id];
      if (!task) break;
      if (!window.confirm(`'${task.title || "업무"}'를 삭제할까요? 되돌릴 수 없어요.`)) break;
      runAction(async () => {
        await deleteTask(id);
        expandedTasks.delete(id);
        editorDrafts.delete(id);
        toast("업무를 삭제했어요");
      }, "삭제하지 못했어요");
      break;
    }

    default:
      break;
  }
});

/* =========================================================
   Form submissions
   ========================================================= */
async function submitChat(data) {
  const text = String(data.message || "").trim();
  if (!text) { toast("메시지를 입력해 주세요"); return; }
  const sender = senderInfo(chatSender) || senderInfo("ceo");
  await addMessage({
    senderId: sender.id,
    senderName: sender.name,
    senderTag: sender.tag,
    avatarText: sender.avatarText,
    text,
    room: CHAT_ROOM
  });
  viewDrafts.delete("__chat");
  const input = $("#chatInput");
  if (input) input.value = "";
  forceChatScroll = true;
  toast("메시지를 올렸어요 💬");
}

async function submitCeoTask(form, data) {
  const title = String(data.title || "").trim();
  if (!title) { toast("업무 제목을 입력해 주세요"); return; }
  const agent = getAgent(data.assigneeId);
  if (!agent) { toast("담당 AI를 선택해 주세요"); return; }
  await addTask({
    title,
    department: data.department || "contents",
    category: data.category || "블로그 초안",
    assigneeId: data.assigneeId,
    assigneeName: agent.name || data.assigneeId,
    status: "todo",
    needsCeo: data.needsCeo === "on",
    summary: String(data.summary || "").trim(),
    content: String(data.content || ""),
    dueDate: data.dueDate || ""
  });
  viewDrafts.delete("ceo-task");
  // 실시간 업데이트로 폼이 다시 그려졌을 수 있으므로 현재 DOM의 폼도 비워 준다
  try { form.reset(); } catch { /* ignore */ }
  const liveForm = document.querySelector('form[data-draft="ceo-task"]');
  if (liveForm && liveForm !== form) { try { liveForm.reset(); } catch { /* ignore */ } }
  toast(`'${title}' — ${agent.name || "AI"}에게 일을 맡겼어요 📮`);
}

async function submitNewTask(form, data) {
  const title = String(data.title || "").trim();
  if (!title) { toast("제목을 입력해 주세요"); return; }
  const agent = getAgent(data.assigneeId);
  if (!agent) { toast("담당 AI를 선택해 주세요"); return; }
  await addTask({
    title,
    department: data.department || "contents",
    category: data.category || "블로그 초안",
    assigneeId: data.assigneeId,
    assigneeName: agent.name || data.assigneeId,
    status: TASK_STATUS[data.status] ? data.status : "todo",
    needsCeo: data.needsCeo === "on",
    summary: String(data.summary || "").trim(),
    content: String(data.content || ""),
    dueDate: data.dueDate || ""
  });
  contentFilter = "전체";
  if (activeTab !== "contents") activeTab = "contents";
  closeModal();
  toast("새 업무를 추가했어요 ✨");
}

async function submitNewEvent(form, data) {
  const title = String(data.title || "").trim();
  if (!title) { toast("이벤트 이름을 입력해 주세요"); return; }
  const agent = getAgent(data.assigneeId);
  if (!agent) { toast("담당 AI를 선택해 주세요"); return; }
  const es = EVENT_STATUS[data.eventStatus] ? data.eventStatus : "waiting";
  await addTask({
    title,
    department: "events",
    category: data.category || "이벤트 응모",
    assigneeId: data.assigneeId,
    assigneeName: agent.name || data.assigneeId,
    status: es === "waiting" ? "todo" : "done",
    needsCeo: false,
    summary: String(data.summary || "").trim(),
    content: String(data.content || ""),
    dueDate: data.dueDate || "",
    eventStatus: es,
    wonAt: es === "won" ? Date.now() : null
  });
  closeModal();
  toast("새 이벤트를 등록했어요 🎁");
}

async function submitNewMemo(form, data) {
  const title = String(data.title || "").trim();
  const bodyText = String(data.body || "").trim();
  if (!title || !bodyText) { toast("제목과 내용을 모두 입력해 주세요"); return; }
  const meta = metaInfo();
  await addMemo({
    author: data.author || meta.ceo,
    title,
    body: bodyText,
    done: false
  });
  closeModal();
  toast("협업 메모를 남겼어요 📝");
}

async function submitInviteAgent(form, data) {
  const name = String(data.name || "").trim();
  if (!name) { toast("이름을 입력해 주세요"); return; }
  let rawId = String(data.id || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
  if (!rawId) {
    const ascii = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    rawId = ascii && /^[a-z0-9_-]+$/.test(ascii) ? ascii.slice(0, 24) : `agent-${Date.now().toString(36).slice(-5)}`;
  }
  if (state.agents && state.agents[rawId]) {
    toast(`이미 '${rawId}' ID를 쓰는 AI가 있어요. 다른 ID를 입력해 주세요.`);
    return;
  }
  const status = AGENT_STATUS[data.status] ? data.status : "idle";
  const room = STUDIO_ROOMS[data.room] ? data.room : "contents";
  const agent = {
    id: rawId,
    name,
    role: String(data.role || "").trim() || "AI 어시스턴트",
    badge: String(data.badge || "").trim() || name,
    status,
    statusLabel: AGENT_STATUS[status].label,
    currentTask: String(data.currentTask || "").trim(),
    room,
    color: data.color || "#b79cff",
    avatarText: name.slice(0, 1)
  };
  await saveAgent(rawId, agent);
  closeModal();
  toast(`${name}을(를) 사무실에 초대했어요! 🤖✨`);
}

async function submitRevision(form, data) {
  const id = data.taskId;
  const task = state.tasks && state.tasks[id];
  if (!task) { toast("업무를 찾을 수 없어요"); return; }
  const note = String(data.note || "").trim();
  if (!note) { toast("수정 요청 내용을 입력해 주세요"); return; }
  const meta = metaInfo();
  await updateTask(id, {
    status: "in_progress",
    needsCeo: false,
    revisionNote: note,
    revisedAt: Date.now()
  });
  await addMessage({
    senderId: "ceo",
    senderName: meta.ceo,
    senderTag: "대표",
    avatarText: "대",
    text: `[수정 요청] ${task.title || "업무"} — ${note}`,
    room: CHAT_ROOM
  });
  closeModal();
  toast("수정 요청을 보냈어요 ✏️");
}

document.addEventListener("submit", async (e) => {
  const form = e.target.closest("form[data-form]");
  if (!form) return;
  e.preventDefault();
  const type = form.dataset.form;
  const submitBtn = form.querySelector('button[type="submit"]');
  if (submitBtn && submitBtn.disabled) return;
  const data = Object.fromEntries(new FormData(form).entries());
  if (submitBtn) submitBtn.disabled = true;
  try {
    switch (type) {
      case "chat": await submitChat(data); break;
      case "ceo-task": await submitCeoTask(form, data); break;
      case "new-task": await submitNewTask(form, data); break;
      case "new-event": await submitNewEvent(form, data); break;
      case "new-memo": await submitNewMemo(form, data); break;
      case "invite-agent": await submitInviteAgent(form, data); break;
      case "revision": await submitRevision(form, data); break;
      default: break;
    }
  } catch (err) {
    toast(`저장하지 못했어요: ${friendlyError(err)}`);
  } finally {
    if (submitBtn && submitBtn.isConnected) submitBtn.disabled = false;
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && modalName) closeModal();
});

/* =========================================================
   Boot
   ========================================================= */
renderAll();

subscribeConnection((connected) => {
  state.connected = connected;
  updateSyncIndicator();
});

subscribeStudio(
  (data) => {
    state.meta = data.meta || {};
    state.agents = data.agents || {};
    state.messages = data.messages || {};
    state.tasks = data.tasks || {};
    state.memos = data.memos || {};
    state.daily = data.daily || {};
    state.viral = data.viral || {};
    state.routines = data.routines || {};
    state.accounts = data.accounts || {};
    state.analytics = data.analytics || {};
    state.pipeline = data.pipeline || {};
    state.loaded = true;
    state.error = null;
    renderAll();
  },
  (err) => {
    state.loaded = true;
    state.connected = false;
    state.error = err && err.message ? err.message : String(err);
    updateSyncIndicator();
    if (!state.tasks || !Object.keys(state.tasks).length) renderAll();
    toast("실시간 동기화 오류: " + state.error);
  }
);
