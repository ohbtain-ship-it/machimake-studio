// Machimake Studio — 공용 설정

export const firebaseConfig = {
  apiKey: "AIzaSyDxf_hxHTLPzdzzbcAXT48z3apLsQwp41U",
  authDomain: "machimake-studio.firebaseapp.com",
  databaseURL: "https://machimake-studio-default-rtdb.firebaseio.com",
  projectId: "machimake-studio",
  storageBucket: "machimake-studio.firebasestorage.app",
  messagingSenderId: "818159501478",
  appId: "1:818159501478:web:1c37f6998ae63243577467"
};

export const DB_ROOT = "studio";
export const DB_URL = firebaseConfig.databaseURL;
export const CHAT_ROOM = "machimake-studio";
export const CHAT_ROOM_LABEL = "# 마치마케-스튜디오";

export const DEFAULT_META = {
  studioName: "마치마케 스튜디오",
  subtitle: "오준영의 1인 AI 오피스 · 피클(팀장·CS) · 뮤즈(기획·카피) · 챗GPT(스레드·후기) · 퍼플렉시티(2차 검토) · 카드메이커(디자인팀) · 클로드(그로스)",
  ceo: "오준영",
  chief: "마치마케(피클)"
};

export const STUDIO_ROOMS = {
  ceo: {
    id: "ceo",
    name: "대표실",
    icon: "👑",
    emoji: "🪑",
    tagline: "승인·결재와 대표 업무",
    color: "#b79cff",
    tab: "ceo"
  },
  contents: {
    id: "contents",
    name: "콘텐츠팀",
    icon: "✍️",
    emoji: "📝",
    tagline: "기획·카피 초안 → 2차 검토",
    color: "#ff9fbe",
    tab: "contents"
  },
  design: {
    id: "design",
    name: "디자인팀",
    icon: "🎨",
    emoji: "🖼️",
    tagline: "대본→5장 카드뉴스 자동생성 · 캔바 보조",
    color: "#8b3dff",
    tab: "design"
  },
  events: {
    id: "events",
    name: "이벤트·체험단",
    icon: "🎁",
    emoji: "🎀",
    tagline: "이벤트 대리 응모와 체험단",
    color: "#ffc07a",
    tab: "events"
  },
  finance: {
    id: "finance",
    name: "재무·살림",
    icon: "💰",
    emoji: "🧾",
    tagline: "살림 예산과 협업 메모",
    color: "#7fd6c2",
    tab: "finance"
  }
};

export const ROOM_ORDER = ["ceo", "contents", "design", "events", "finance"];

export const AGENT_STATUS = {
  working: { label: "일하는 중", emoji: "🟢" },
  done: { label: "완료", emoji: "🌸" },
  idle: { label: "대기", emoji: "⚪" }
};
export const AGENT_STATUS_CYCLE = ["working", "done", "idle"];

export const TASK_STATUS = {
  todo: { label: "할 일", emoji: "📋" },
  in_progress: { label: "진행 중", emoji: "✏️" },
  review: { label: "검토 대기", emoji: "👀" },
  done: { label: "완료", emoji: "✅" }
};
export const TASK_STATUS_CYCLE = ["todo", "in_progress", "review", "done"];

export const CONTENT_CATEGORIES = ["블로그 초안", "인스타그램 기획", "인스타그램 제작", "인스타그램 분석", "스레드 초안", "바이럴 분석", "사업계획"];
export const DESIGN_CATEGORIES = ["카드뉴스 디자인", "썸네일·커버"];
export const EVENT_CATEGORIES = ["이벤트 응모", "체험단", "데일리 참여"];
export const FINANCE_CATEGORY = "재무·살림";
export const OPERATION_CATEGORIES = ["1·1·1 운영", "계정 연결"];
export const ALL_CATEGORIES = [
  ...OPERATION_CATEGORIES,
  ...CONTENT_CATEGORIES,
  ...DESIGN_CATEGORIES,
  ...EVENT_CATEGORIES,
  FINANCE_CATEGORY
];
export const CONTENT_FILTERS = ["전체", ...CONTENT_CATEGORIES];

export const EVENT_STATUS = {
  waiting: { label: "응모 대기", emoji: "⏳" },
  applied: { label: "응모 완료", emoji: "📨" },
  won: { label: "당첨", emoji: "🎉" }
};
export const EVENT_STATUS_CYCLE = ["waiting", "applied", "won"];

export const STATIC_AGENTS = {
  ceo: {
    id: "ceo",
    name: "오준영",
    role: "대표",
    badge: "CEO",
    avatarText: "대",
    color: "#8f7bff"
  }
};

export const DEFAULT_COLORS = ["#b79cff", "#ff9fbe", "#7fd6c2", "#ffc07a", "#8fb8ff", "#f6a6d8"];
