// Firebase Realtime Database 연동 (읽기 구독 + 쓰기 도우미)

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getDatabase,
  ref,
  onValue,
  push,
  set,
  update,
  remove
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";
import { firebaseConfig, DB_ROOT } from "./config.js?v=14";

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);

const rootRef = ref(db, DB_ROOT);
const connectedRef = ref(db, ".info/connected");

function path(child) {
  return ref(db, `${DB_ROOT}/${child}`);
}

/** /studio 전체를 실시간 구독 */
export function subscribeStudio(onData, onError) {
  return onValue(
    rootRef,
    (snap) => onData(snap.val() || {}),
    (err) => {
      if (onError) onError(err);
    }
  );
}

/** 연결 상태(.info/connected) 구독 */
export function subscribeConnection(onChange) {
  return onValue(connectedRef, (snap) => onChange(snap.val() === true));
}

/* ---------------------------- messages ---------------------------- */
export async function addMessage(message) {
  const newRef = push(path("messages"));
  await set(newRef, { ...message, timestamp: Date.now() });
  return newRef.key;
}

export async function deleteMessage(id) {
  await remove(path(`messages/${id}`));
}

/* ----------------------------- tasks ------------------------------ */
export async function addTask(task) {
  const newRef = push(path("tasks"));
  await set(newRef, {
    ...task,
    createdAt: Date.now()
  });
  return newRef.key;
}

export async function updateTask(id, patch) {
  await update(path(`tasks/${id}`), patch);
}

export async function deleteTask(id) {
  await remove(path(`tasks/${id}`));
}

/* ----------------------------- daily ------------------------------ */
/** key 는 'YYYY-MM-DD' 또는 'YYYY-MM-DD/channels/blog' 처럼 하위 경로도 된다 */
export async function updateDaily(key, patch) {
  await update(path(`daily/${key}`), patch);
}

/* ----------------------------- memos ------------------------------ */
export async function addMemo(memo) {
  const newRef = push(path("memos"));
  await set(newRef, {
    done: false,
    ...memo,
    createdAt: Date.now()
  });
  return newRef.key;
}

export async function updateMemo(id, patch) {
  await update(path(`memos/${id}`), patch);
}

export async function deleteMemo(id) {
  await remove(path(`memos/${id}`));
}

/* ----------------------------- agents ----------------------------- */
export async function saveAgent(id, agent) {
  await set(path(`agents/${id}`), agent);
}

export async function updateAgent(id, patch) {
  await update(path(`agents/${id}`), patch);
}

export async function deleteAgent(id) {
  await remove(path(`agents/${id}`));
}

/* ------------------------------ meta ------------------------------ */
export async function updateMeta(patch) {
  await update(path("meta"), patch);
}
