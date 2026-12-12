import { validateInputs } from './validation.js';

export const STORAGE_KEY = 'tw-retirement-planner:v1';
export const SCHEMA_VERSION = 1;

/** No writes on import or page load; a valid saved record is evidence of opt-in. */
export function loadSavedPlan(storage) {
  try {
    const content = (storage ?? globalThis.localStorage).getItem(STORAGE_KEY);
    if (content === null) return { status: 'empty', inputs: null };
    const data = JSON.parse(content);
    if (!data || data.schemaVersion !== SCHEMA_VERSION || typeof data.savedAt !== 'string' || !Number.isFinite(Date.parse(data.savedAt)) || !validateInputs(data.inputs).ok) {
      return { status: 'invalid', inputs: null, message: '本機資料格式或欄位無效，已忽略並載入示範；請先清除無效資料再選擇儲存。' };
    }
    return { status: 'loaded', inputs: data.inputs, savedAt: data.savedAt };
  } catch {
    return { status: 'error', inputs: null, message: '無法讀取本機資料，已使用示範。瀏覽器可能限制了儲存，或資料已損壞。' };
  }
}

export function savePlan(rawInputs, optedIn, storage) {
  if (!optedIn) return { ok: true, saved: false };
  if (!validateInputs(rawInputs).ok) return { ok: false, message: '輸入尚有錯誤，本次未儲存；請修正後重新試算。' };
  try {
    (storage ?? globalThis.localStorage).setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: SCHEMA_VERSION, inputs: rawInputs, savedAt: new Date().toISOString() }));
    return { ok: true, saved: true };
  } catch {
    return { ok: false, message: '無法儲存，可能是瀏覽器禁止儲存或空間不足。仍可繼續試算與匯出。' };
  }
}

export function clearSavedPlan(storage) {
  try {
    (storage ?? globalThis.localStorage).removeItem(STORAGE_KEY);
    return { ok: true };
  } catch {
    return { ok: false, message: '無法清除本機資料，請至瀏覽器網站設定手動清除。' };
  }
}
