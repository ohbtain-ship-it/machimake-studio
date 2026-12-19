// =========================================================
// Machimake Studio — 지표 계산 (부하·1·1·1·이벤트·대화)
// 화면과 요약 바가 같은 숫자를 쓰도록 한 곳에 모은다.
// =========================================================

const STATUS_POINTS = { todo: 2, in_progress: 3, review: 3, done: 0 };

export const DAILY_CHANNELS = [
  { id: "instagram", label: "인스타", icon: "📸", hint: "카드뉴스 5장" },
  { id: "threads", label: "스레드", icon: "🧵", hint: "8~12줄" },
  { id: "blog", label: "블로그", icon: "📝", hint: "티스토리 1편" },
  /* 숏폼 1편은 3곳에 나뉘어 올라간다 — channels/reels·youtube·tiktok 노드가 있으면 그걸 쓰고,
     없으면 channels/shorts 하나로 기록된 값을 3장의 카드로 나눠 보여준다. */
  { id: "reels", label: "인스타 릴스", icon: "🎬", hint: "9:16 릴스", account: "@machimake.ai", shortform: "instagram", labels: ["인스타 릴스", "릴스"] },
  { id: "youtube", label: "유튜브 쇼츠", icon: "📺", hint: "쇼츠", account: "@machimake_ai", shortform: "youtube", labels: ["유튜브 쇼츠", "쇼츠"] },
  { id: "tiktok", label: "틱톡", icon: "🎵", hint: "틱톡", account: "@machimake1", shortform: "tiktok", labels: ["틱톡"] }
];

export const SHORTFORM_IDS = ["reels", "youtube", "tiktok"];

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

/* KST HH:MM — ms 숫자·ISO 문자열 모두 허용 */
export function kstClock(v) {
  if (v == null || v === "") return "";
  const d = new Date(v);
  if (isNaN(d.getTime())) return "";
  try {
    return new Intl.DateTimeFormat("ko-KR", {
      timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hour12: false
    }).format(d);
  } catch (e) { return ""; }
}

function shortformUrl(shorts, key) {
  if (!shorts) return "";
  const u = shorts.urls || {};
  const field = { instagram: "instagramUrl", youtube: "youtubeUrl", tiktok: "tiktokUrl" }[key];
  return (field && shorts[field]) || u[key] || "";
}

/* shorts.note 안에서 해당 플랫폼 이름 뒤 첫 괄호 메모를 꺼낸다. 예) "인스타 릴스 @…: URL (AI 레이블 추가 ON · …)" */
function shortformMemo(note, labels) {
  const s = String(note || "");
  for (const label of labels || []) {
    const i = s.indexOf(label);
    if (i < 0) continue;
    const rest = s.slice(i + label.length);
    const open = rest.indexOf("(");
    if (open < 0) continue;
    const close = rest.indexOf(")", open + 1);
    if (close < 0) continue;
    return rest.slice(open + 1, close).trim();
  }
  return "";
}

function shortenText(text, max) {
  const t = String(text || "").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const sp = Math.max(cut.lastIndexOf(" · "), cut.lastIndexOf(", "), cut.lastIndexOf(" — "));
  return (sp > max * 0.5 ? cut.slice(0, sp) : cut).replace(/[\s·,—-]+$/, "") + "…";
}

/** channels/shorts 하나로 기록된 숏폼을 릴스·쇼츠·틱톡 카드 3장으로 나눈다 */
function shortformChannel(c, shorts, uploadLinks) {
  if (!shorts || typeof shorts !== "object") return null;
  const url = shortformUrl(shorts, c.shortform);
  if (!url && !shorts.status && !shorts.title) return null;
  const match = uploadLinks.find((l) => l && url && l.url === url)
    || uploadLinks.find((l) => l && l.label && (c.labels || []).some((x) => String(l.label).includes(x)));
  const at = (match && match.at) || shorts.publishedAt || null;
  const clock = at ? kstClock(at) : "";
  const memo = shortenText(
    shortformMemo(shorts.note, c.labels).replace(/\b\d{1,2}:\d{2}\s*KST\b\s*/g, ""),
    58
  );
  const note = [clock ? `${clock} KST` : "", memo].filter(Boolean).join(" · ");
  return {
    status: shorts.status || (url ? "done" : "todo"),
    title: String(shorts.title || "").split(/\s+—\s+/)[0].trim(),
    note,
    url,
    publishedAt: at,
    ownerId: shorts.ownerId || "",
    taskId: shorts.taskId || "",
    account: c.account || ""
  };
}

export function dailyStats(daily, key) {
  const { key: k, day, isToday } = dailyFor(daily, key);
  const channels = day && day.channels ? day.channels : {};
  const shorts = channels.shorts && typeof channels.shorts === "object" ? channels.shorts : null;
  const uploadSlot = (((day || {}).schedule || {}).slots || {}).upload;
  const uploadLinks = uploadSlot && Array.isArray(uploadSlot.links) ? uploadSlot.links : [];
  const rows = DAILY_CHANNELS.map((c) => {
    let ch = channels[c.id];
    if ((!ch || typeof ch !== "object") && c.shortform) ch = shortformChannel(c, shorts, uploadLinks);
    if (!ch || typeof ch !== "object") ch = { status: "todo" };
    const st = CHANNEL_STATUS[ch.status] ? ch.status : "todo";
    return { ...c, ...ch, status: st, meta: CHANNEL_STATUS[st] };
  });
  const done = rows.filter((r) => r.status === "done").length;
  const review = rows.filter((r) => r.status === "review").length;
  const total = rows.length;
  return { key: k, day, isToday, rows, done, review, total, pct: widthPercent(done, total) };
}

/* ---------------------------- 매일 자동 스케줄 ---------------------------- */
/* 2026-12-19 대표님 확정 — 매일 08:00 / 10:00(금~일)·17:00(월~목) / 12:00 */
export const SCHEDULE_SLOTS = [
  {
    id: "morning",
    time: "08:00",
    timeNote: "매일",
    title: "참고 사이트 4곳 분석 → 숏폼 후보 5개 컨펌 + 블로그 1편(티스토리·네이버용) 제작",
    short: "4곳 분석 · 후보 5개 컨펌 · 블로그 1편"
  },
  {
    id: "upload",
    time: "10:00",
    altTime: "17:00",
    timeNote: "금~일 10:00 · 월~목 17:00",
    title: "승인된 숏폼 3곳(인스타 릴스·유튜브 쇼츠·틱톡) 업로드",
    short: "승인 숏폼 3곳 업로드"
  },
  {
    id: "noon",
    time: "12:00",
    timeNote: "매일",
    title: "당일 영상 제작법 연계 인스타 카드뉴스 5장·스레드 작성 및 발행",
    short: "영상 연계 카드뉴스 5장·스레드"
  }
];

export const SCHEDULE_STATUS = {
  done: { label: "완료", icon: "✅", tone: "done" },
  working: { label: "진행중", icon: "🔄", tone: "working" },
  review: { label: "대표 확인", icon: "👀", tone: "review" },
  hold: { label: "보류", icon: "⏸", tone: "hold" },
  idle: { label: "대기", icon: "⏳", tone: "idle" }
};

function scheduleTsMs(v) {
  if (typeof v === "number" && isFinite(v)) return v;
  if (typeof v === "string" && v) {
    const t = Date.parse(v);
    if (!isNaN(t)) return t;
  }
  return null;
}

function weekdayOfKey(key) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || ""));
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12).getDay();
}

/** 업로드 슬롯 시각 — 금~일 10:00, 월~목 17:00 */
export function scheduleSlotTime(slot, key) {
  if (!slot) return "";
  if (slot.id !== "upload") return slot.time;
  const wd = weekdayOfKey(key);
  if (wd == null) return slot.time;
  return (wd === 0 || wd === 5 || wd === 6) ? "10:00" : "17:00";
}

/**
 * 그날의 매일 자동 스케줄 3슬롯 상태.
 * ① /studio/daily/<date>/schedule.slots.<slotId> 가 있으면 그 값을 우선 사용(루틴이 직접 기록)
 * ② 없으면 /studio/daily/<date>/channels 의 blog·shorts·instagram·threads 상태로 자동 계산
 *    - morning: 블로그 발행 완료 + 숏폼 존재 → done / 일부 진행 → working
 *    - upload : shorts.status === "done" → done / shorts 존재 → working
 *    - noon   : instagram·threads 모두 done → done / 하나라도 진행 → working
 */
export function dailySchedule(daily, key) {
  const { key: k, day, isToday } = dailyFor(daily, key);
  const ch = (day && day.channels) || {};
  const blog = ch.blog || null;
  const shorts = ch.shorts || null;
  const ig = ch.instagram || null;
  const th = ch.threads || null;
  const explicit = (day && day.schedule && day.schedule.slots) || {};
  const st = (x) => (x && CHANNEL_STATUS[x.status] ? x.status : null);
  const hasTrio = (x) => !!(x && typeof x === "object" && (x.status || x.url || x.title || x.publishedAt));
  const trio = SHORTFORM_IDS.map((id) => ch[id]).filter(hasTrio);

  const deriveStatus = {
    morning() {
      const b = st(blog);
      const hasShorts = !!(shorts && (shorts.status || shorts.title || shorts.taskId || shorts.url));
      if (b === "done" && hasShorts) return "done";
      if (b === "hold" || (shorts && shorts.status === "hold")) return "hold";
      if ((b && b !== "todo") || hasShorts) return "working";
      return "idle";
    },
    upload() {
      /* 채널별 노드(reels·youtube·tiktok)가 있으면 셋 다 done 일 때 완료, 아니면 진행 중 */
      if (trio.length) {
        const trioSt = trio.map((x) => st(x) || "todo");
        if (trioSt.includes("hold")) return "hold";
        if (trioSt.every((x) => x === "done")) return "done";
        if (trioSt.some((x) => x !== "todo")) return "working";
      }
      const s = shorts && shorts.status;
      if (s === "done") return "done";
      if (s === "hold") return "hold";
      if (s) return "working";
      return "idle";
    },
    noon() {
      const i = st(ig);
      const t = st(th);
      if (i === "done" && t === "done") return "done";
      if (i === "hold" || t === "hold") return "hold";
      if ((i && i !== "todo") || (t && t !== "todo")) return "working";
      return "idle";
    }
  };

  const deriveNote = {
    morning() {
      if (!blog && !shorts) return "아직 시작 전 — 08:00 루틴이 참고 사이트 4곳과 숏폼 후보·블로그를 준비합니다.";
      const parts = [];
      if (blog) parts.push(`블로그 ${CHANNEL_STATUS[st(blog) || "todo"].label}`);
      if (shorts) parts.push(`숏폼 ${CHANNEL_STATUS[st(shorts) || "todo"].label}`);
      return parts.join(" · ");
    },
    upload() {
      const parts = [];
      SHORTFORM_IDS.forEach((id) => {
        if (!hasTrio(ch[id])) return;
        const meta = DAILY_CHANNELS.find((c) => c.id === id);
        parts.push(`${meta ? meta.label : id} ${CHANNEL_STATUS[st(ch[id]) || "todo"].label}`);
      });
      if (parts.length) return parts.join(" · ");
      if (!shorts) return "승인된 숏폼이 아직 없어요.";
      return `숏폼 ${CHANNEL_STATUS[st(shorts) || "todo"].label}`;
    },
    noon() {
      if (!ig && !th) return "아직 시작 전 — 12:00 루틴이 영상 연계 인스타·스레드를 준비합니다.";
      return `인스타 ${CHANNEL_STATUS[st(ig) || "todo"].label} · 스레드 ${CHANNEL_STATUS[st(th) || "todo"].label}`;
    }
  };

  const deriveLinks = {
    morning() {
      const arr = [];
      if (blog && blog.url) arr.push({ label: "블로그", url: blog.url, at: blog.publishedAt || null });
      return arr;
    },
    upload() {
      const arr = [];
      const seen = new Set();
      const push = (label, url, at) => {
        if (!url || seen.has(url)) return;
        seen.add(url);
        arr.push({ label, url, at: at || null });
      };
      const at = shorts ? shorts.publishedAt || null : null;
      const covered = new Set();
      SHORTFORM_IDS.forEach((id) => {
        if (!hasTrio(ch[id]) || !ch[id].url) return;
        const meta = DAILY_CHANNELS.find((c) => c.id === id);
        push(meta ? meta.label : id, ch[id].url, ch[id].publishedAt || at);
        if (meta && meta.shortform) covered.add(meta.shortform);
      });
      if (shorts) {
        if (!covered.has("instagram")) push("인스타 릴스", shortformUrl(shorts, "instagram"), at);
        if (!covered.has("youtube")) push("유튜브 쇼츠", shortformUrl(shorts, "youtube"), at);
        if (!covered.has("tiktok")) push("틱톡", shortformUrl(shorts, "tiktok"), at);
      }
      return arr;
    },
    noon() {
      const arr = [];
      if (ig && ig.url) arr.push({ label: "인스타", url: ig.url, at: ig.publishedAt || null });
      if (th && th.url) arr.push({ label: "스레드", url: th.url, at: th.publishedAt || null });
      return arr;
    }
  };

  const slots = SCHEDULE_SLOTS.map((slot) => {
    const ex = explicit[slot.id] || {};
    const derived = deriveStatus[slot.id]();
    const status = ex.status && SCHEDULE_STATUS[ex.status] ? ex.status : derived;
    const exLinks = Array.isArray(ex.links) ? ex.links.filter((l) => l && l.url) : [];
    const links = exLinks.length ? exLinks : deriveLinks[slot.id]();
    let completedAt = ex.completedAt || null;
    if (!completedAt && status === "done") {
      const ts = links.map((l) => scheduleTsMs(l.at)).filter((n) => n != null);
      if (ts.length) completedAt = Math.max(...ts);
    }
    return {
      ...slot,
      time: scheduleSlotTime(slot, k),
      status,
      meta: SCHEDULE_STATUS[status] || SCHEDULE_STATUS.idle,
      note: ex.note || deriveNote[slot.id](),
      links,
      completedAt
    };
  });

  const done = slots.filter((s) => s.status === "done").length;
  return { key: k, day, isToday, slots, done, total: slots.length };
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
