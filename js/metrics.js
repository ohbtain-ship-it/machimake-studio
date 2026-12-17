// =========================================================
// Machimake Studio — 지표 계산 (부하·1·1·1·이벤트·대화)
// 화면과 요약 바가 같은 숫자를 쓰도록 한 곳에 모은다.
// =========================================================

const STATUS_POINTS = { todo: 2, in_progress: 3, review: 3, done: 0 };

export const DAILY_CHANNELS = [
  { id: "instagram", label: "인스타", icon: "📸", hint: "카드뉴스 5장" },
  { id: "threads", label: "스레드", icon: "🧵", hint: "8~12줄" },
  { id: "blog", label: "블로그", icon: "📝", hint: "티스토리 1편" }
];

export const CHANNEL_STATUS = {
  todo: { label: "대기", icon: "⚪", tone: "idle" },
  drafting: { label: "제작 중", icon: "✏️", tone: "working" },
  review: { label: "대표 확인", icon: "👀", tone: "review" },
  approved: { label: "발행 승인", icon: "✅", tone: "done" },
  done: { label: "발행 완료", icon: "🚀", tone: "done" },
  hold: { label: "보류", icon: "⏸️", tone: "hold" }
};

export const ACCOUNT_STATUS = {
  connected: { label: "연결됨", tone: "ok" },
  method: { label: "간편로그인", tone: "ok" },
  verify: { label: "확인 필요", tone: "warn" },
  missing: { label: "추가 필요", tone: "bad" }
};

/* ------------------------------ 날짜 ------------------------------ */
export function dateKey(d) {
  const x = d ? new Date(d) : new Date();
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
}

export function isTodayTs(ts) {
  if (!ts) return false;
  return dateKey(new Date(ts)) === dateKey();
}

/* ------------------------------ 업무 ------------------------------ */
export function taskPoints(t) {
  if (!t) return 0;
  if (t.status === "done") return 0;
  if (typeof t.points === "number" && t.points >= 0) return t.points;
  return STATUS_POINTS[t.status] != null ? STATUS_POINTS[t.status] : 2;
}

export function openTasksOf(tasks, agentId) {
  return Object.entries(tasks || {})
    .map(([id, t]) => ({ id, ...(t || {}) }))
    .filter((t) => t.assigneeId === agentId && t.status !== "done");
}

/** 에이전트 한 명의 오늘 부하 (열린 업무 + 맡은 루틴) */
export function agentLoad(agent, tasks, routines) {
  const id = agent.id;
  const open = openTasksOf(tasks, id);
  let points = open.reduce((sum, t) => sum + taskPoints(t), 0);
  const items = Object.values((routines && routines.items) || {});
  const ownedRoutines = items.filter((r) => r && r.ownerId === id && r.status !== "idle" && r.status !== "done");
  points += ownedRoutines.length;
  const limit = typeof agent.dailyLimit === "number" && agent.dailyLimit > 0 ? agent.dailyLimit : 10;
  const pct = Math.min(200, Math.round((points / limit) * 100));
  const level = pct >= 85 ? "over" : pct >= 60 ? "warn" : "ok";
  return { points, limit, pct, level, openCount: open.length, open, ownedRoutines };
}

/** 여유 있는 순서 (부하율 낮은 순) */
export function agentsBySlack(agents, tasks, routines) {
  return agents
    .map((a) => ({ agent: a, load: agentLoad(a, tasks, routines) }))
    .sort((x, y) => x.load.pct - y.load.pct);
}

export function widthPercent(n, total) {
  if (!total) return 0;
  return Math.max(0, Math.min(100, Math.round((n / total) * 100)));
}

/* ------------------------------ 1·1·1 ------------------------------ */
export function dailyFor(daily, key) {
  const all = (daily && typeof daily === "object") ? daily : {};
  const today = key || dateKey();
  if (all[today]) return { key: today, day: all[today], isToday: true };
  const keys = Object.keys(all).filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort();
  if (!keys.length) return { key: today, day: null, isToday: true };
  const last = keys[keys.length - 1];
  return { key: last, day: all[last], isToday: last === today };
}

export function dailyStats(daily, key) {
  const { key: k, day, isToday } = dailyFor(daily, key);
  const channels = day && day.channels ? day.channels : {};
  const rows = DAILY_CHANNELS.map((c) => {
    const ch = channels[c.id] || { status: "todo" };
    const st = CHANNEL_STATUS[ch.status] ? ch.status : "todo";
    return { ...c, ...ch, status: st, meta: CHANNEL_STATUS[st] };
  });
  const done = rows.filter((r) => r.status === "done").length;
  const review = rows.filter((r) => r.status === "review").length;
  const total = DAILY_CHANNELS.length;
  return { key: k, day, isToday, rows, done, review, total, pct: widthPercent(done, total) };
}

/* ---------------------------- 바이럴 리포트 ---------------------------- */
export function viralLatest(viral) {
  const reports = (viral && viral.reports) || {};
  const latestId = viral && viral.latest;
  if (latestId && reports[latestId]) return { id: latestId, report: reports[latestId] };
  const ids = Object.keys(reports);
  if (!ids.length) return { id: null, report: null };
  ids.sort((a, b) => String(reports[b].date || "").localeCompare(String(reports[a].date || "")));
  return { id: ids[0], report: reports[ids[0]] };
}

export function viralList(viral) {
  const reports = (viral && viral.reports) || {};
  return Object.entries(reports)
    .map(([id, r]) => ({ id, ...r }))
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
}

/* ---------------------------- 이벤트·체험단 ---------------------------- */
export function eventStats(tasks) {
  const list = Object.entries(tasks || {})
    .map(([id, t]) => ({ id, ...(t || {}) }))
    .filter((t) => t.department === "events" || ["이벤트 응모", "체험단", "데일리 참여", "계정 연결"].includes(t.category));
  const counts = { waiting: 0, applied: 0, won: 0 };
  list.forEach((t) => {
    const st = t.eventStatus || (t.status === "done" ? "applied" : "waiting");
    if (counts[st] != null) counts[st] += 1;
  });
  return { list, counts, total: list.length };
}

/* ------------------------------ 대화 ------------------------------ */
export function conversationStats(messages) {
  const list = Object.entries(messages || {})
    .map(([id, m]) => ({ id, ...(m || {}) }))
    .sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
  const today = list.filter((m) => isTodayTs(m.timestamp));
  const handoffs = today.filter((m) => m.toId || m.kind === "handoff");
  const last = list[list.length - 1] || null;
  return { list, todayCount: today.length, handoffCount: handoffs.length, last, handoffs };
}

export function fmtClock(ts) {
  if (!ts) return "";
  try {
    return new Date(ts).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" });
  } catch { return ""; }
}
