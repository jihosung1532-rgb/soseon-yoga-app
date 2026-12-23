import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  Calendar, Users, ClipboardList, Sparkles, Plus, X, Clock,
  ChevronLeft, ChevronRight, Upload, FileText, Trash2,
  Edit3, Check, Camera, Loader2, CreditCard, Leaf, Home,
  MessageSquare, Bell, RefreshCw, TrendingUp, UserPlus,
  AlertCircle, Copy, Phone, ChevronDown, Settings, Download, Search, ChevronUp
} from "lucide-react";

/* =========================================================
   Fonts + Theme — Palette E (Soseon Cool)
   ========================================================= */
const fontLink = document.querySelector('link[data-sosun-fonts]');
if (!fontLink) {
  // preconnect 먼저 추가 (폰트 로드 속도 향상)
  if (!document.querySelector('link[data-sosun-preconnect-1]')) {
    const pc1 = document.createElement('link');
    pc1.rel = 'preconnect';
    pc1.href = 'https://fonts.googleapis.com';
    pc1.setAttribute('data-sosun-preconnect-1', '1');
    document.head.appendChild(pc1);
  }
  if (!document.querySelector('link[data-sosun-preconnect-2]')) {
    const pc2 = document.createElement('link');
    pc2.rel = 'preconnect';
    pc2.href = 'https://fonts.gstatic.com';
    pc2.crossOrigin = 'anonymous';
    pc2.setAttribute('data-sosun-preconnect-2', '1');
    document.head.appendChild(pc2);
  }
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.setAttribute('data-sosun-fonts', '1');
  l.href = 'https://fonts.googleapis.com/css2?family=Black+Han+Sans&family=Noto+Sans+KR:wght@300;400;500;600;700&family=Cormorant+Garamond:ital,wght@0,500;1,500&display=swap';
  document.head.appendChild(l);
}

const theme = {
  bg: '#FAFAF7',
  card: '#FFFFFF',
  cardAlt: '#F0EFE8',
  cardAlt2: '#F5F4EC',
  cardDark: '#2C4A3B',
  ink: '#1F2A22',
  inkSoft: '#3D4A3E',
  inkMute: '#8A9088',
  line: '#DAD9CC',
  lineLight: '#E8E7DC',
  accent: '#2C4A3B',
  accent2: '#B85A3E',
  accentSoft: '#E8EDE4',
  highlight: '#F3F1E6',
  danger: '#A84535',
  dangerBg: '#F0D8D2',
  warn: '#B8863E',
  warnBg: '#F0E2C4',
  success: '#2C4A3B',
  successBg: '#DDE4D6',
  serif: '"Cormorant Garamond", Georgia, serif',
  sans: '"Noto Sans KR", sans-serif',
  radius: '16px',
};

/* =========================================================
   Storage
   ========================================================= */
/* =========================================================
   Supabase 설정
   ========================================================= */
// Vercel에 등록된 환경변수 우선 사용. 로컬 개발 / 환경변수 누락 시 fallback.
const SUPABASE_URL = import.meta.env?.VITE_SUPABASE_URL || 'https://vcemcdzilelnoebupxyp.supabase.co';
const SUPABASE_ANON_KEY = import.meta.env?.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZjZW1jZHppbGVsbm9lYnVweHlwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzcwMzE1MjAsImV4cCI6MjA5MjYwNzUyMH0._OQ1vEDNgNhyNgV70Ph6Pi6Bwn9fA3HcbZ9bVC6gsv8';

// 인증 상태
const sbAuth = { token: null, user: null };

// 🔐 로그인 만료(401) 시 refresh_token으로 갱신 후 한 번 더 시도하는 fetch
//   (예전엔 앱을 오래 켜두면 토큰이 만료돼서 저장이 조용히 실패 — 화면에만 바뀌고 서버엔 안 들어갔음)
let sbRefreshing = null;
async function sbEnsureFreshToken() {
  const refresh = localStorage.getItem('sb_refresh');
  if (!refresh) return false;
  if (!sbRefreshing) {
    sbRefreshing = sbRefreshToken(refresh).catch(() => false).finally(() => { setTimeout(() => { sbRefreshing = null; }, 0); });
  }
  return await sbRefreshing;
}
async function sbFetch(url, opts = {}) {
  const build = () => ({ ...opts, headers: { ...sb.headers(), ...(opts.extraHeaders || {}) } });
  let res = await fetch(url, build());
  if (res.status === 401 || res.status === 403) {
    const ok = await sbEnsureFreshToken();
    if (ok) res = await fetch(url, build());
  }
  return res;
}

// Supabase REST API 헬퍼
const sb = {
  headers: () => ({
    'Content-Type': 'application/json',
    'apikey': SUPABASE_ANON_KEY,
    'Authorization': `Bearer ${sbAuth.token || SUPABASE_ANON_KEY}`,
  }),

  async from(table) {
    return `${SUPABASE_URL}/rest/v1/${table}`;
  },

  async get(table, id) {
    // ⭐ settings 테이블만 컬럼명이 다름 (key/value), 나머지는 id/data
    const idCol = table === 'settings' ? 'key' : 'id';
    const dataCol = table === 'settings' ? 'value' : 'data';
    const res = await sbFetch(
      `${SUPABASE_URL}/rest/v1/${table}?${idCol}=eq.${encodeURIComponent(id)}&select=${dataCol}`
    );
    if (!res.ok) return null;
    const rows = await res.json();
    return rows[0]?.[dataCol] ?? null;
  },

  async upsert(table, id, data) {
    const idCol = table === 'settings' ? 'key' : 'id';
    const dataCol = table === 'settings' ? 'value' : 'data';
    const res = await sbFetch(`${SUPABASE_URL}/rest/v1/${table}`, {
      method: 'POST',
      extraHeaders: { 'Prefer': 'resolution=merge-duplicates' },
      body: JSON.stringify({ [idCol]: id, [dataCol]: data, updated_at: new Date().toISOString() }),
    });
    if (!res.ok) {
      const t = await res.text().catch(() => '');
      throw new Error(`저장 실패 ${res.status} ${t.slice(0, 120)}`);
    }
  },

  async getAll(table) {
    const idCol = table === 'settings' ? 'key' : 'id';
    const dataCol = table === 'settings' ? 'value' : 'data';
    const res = await sbFetch(
      `${SUPABASE_URL}/rest/v1/${table}?select=${idCol},${dataCol}`
    );
    if (!res.ok) return null;
    const rows = await res.json();
    // 호출부는 다 .id/.data로 접근하므로 settings여도 동일한 모양으로 맞춰서 반환
    if (table === 'settings') return rows.map(r => ({ id: r.key, data: r.value }));
    return rows;
  },

  // === bookings 테이블 (예약 요청 시스템) ===
  // pending: 추가 예약 요청 / pending_cancel: 취소 요청 / pending_cancel_late: 5시간 이내 취소 요청(차감 예정)
  async getPendingBookings() {
    try {
      const res = await sbFetch(
        `${SUPABASE_URL}/rest/v1/bookings?status=in.(pending,pending_cancel,pending_cancel_late)&order=created_at.asc`
      );
      if (!res.ok) return [];
      return res.json();
    } catch { return []; }
  },
  
  async getAllBookings() {
    try {
      const res = await sbFetch(
        `${SUPABASE_URL}/rest/v1/bookings?order=created_at.desc&limit=100`
      );
      if (!res.ok) return [];
      return res.json();
    } catch { return []; }
  },

  async updateBooking(id, updates) {
    try {
      const res = await sbFetch(
        `${SUPABASE_URL}/rest/v1/bookings?id=eq.${encodeURIComponent(id)}`,
        {
          method: 'PATCH',
          extraHeaders: { 'Prefer': 'return=representation' },
          body: JSON.stringify(updates),
        }
      );
      if (!res.ok) console.error('updateBooking failed', res.status);
    } catch (e) { console.error('updateBooking', e); }
  },

  // 회원 비밀번호 초기화 (강사가 호출 - authenticated 필요)
  async resetMemberPassword(memberId) {
    try {
      const res = await sbFetch(
        `${SUPABASE_URL}/rest/v1/rpc/reset_member_password`,
        { method: 'POST', body: JSON.stringify({ p_member_id: memberId }) }
      );
      if (!res.ok) {
        const errText = await res.text();
        console.error('resetMemberPassword error', res.status, errText);
        return { ok: false, error: res.status === 401 ? '로그인이 만료됐어요. 다시 로그인해 주세요' : '네트워크 오류' };
      }
      return await res.json();
    } catch (e) {
      console.error('resetMemberPassword exception', e);
      return { ok: false, error: e.message };
    }
  },

  // === Storage 헬퍼 (member-files 버킷) ===
  // 파일 업로드 (File/Blob → 버킷 경로)
  async uploadFile(bucket, path, file) {
    try {
      const res = await fetch(
        `${SUPABASE_URL}/storage/v1/object/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`,
        {
          method: 'POST',
          headers: {
            'apikey': SUPABASE_ANON_KEY,
            'Authorization': `Bearer ${sbAuth.token || SUPABASE_ANON_KEY}`,
            'Content-Type': file.type || 'application/octet-stream',
            'x-upsert': 'true',
          },
          body: file,
        }
      );
      if (!res.ok) {
        const err = await res.text();
        console.error('uploadFile error', err);
        return { ok: false, error: err };
      }
      return { ok: true, path };
    } catch (e) {
      console.error('uploadFile exception', e);
      return { ok: false, error: e.message };
    }
  },

  // 파일 목록 (버킷 안 경로 prefix로 검색)
  async listFiles(bucket, prefix) {
    try {
      const res = await fetch(
        `${SUPABASE_URL}/storage/v1/object/list/${bucket}`,
        {
          method: 'POST',
          headers: {
            'apikey': SUPABASE_ANON_KEY,
            'Authorization': `Bearer ${sbAuth.token || SUPABASE_ANON_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ prefix: prefix || '', limit: 1000, sortBy: { column: 'created_at', order: 'desc' } }),
        }
      );
      if (!res.ok) return [];
      return await res.json();
    } catch { return []; }
  },

  // Signed URL 생성 (private 버킷 — 임시 보기/다운로드 URL, 1시간 유효)
  async getSignedUrl(bucket, path, expiresIn = 3600) {
    try {
      const res = await fetch(
        `${SUPABASE_URL}/storage/v1/object/sign/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`,
        {
          method: 'POST',
          headers: {
            'apikey': SUPABASE_ANON_KEY,
            'Authorization': `Bearer ${sbAuth.token || SUPABASE_ANON_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ expiresIn }),
        }
      );
      if (!res.ok) {
        const err = await res.text();
        console.error('getSignedUrl error', res.status, err);
        return null;
      }
      const data = await res.json();
      const signed = data.signedURL || data.signedUrl || '';
      // signedURL이 /object/sign/... 형태면 storage/v1 prefix 붙여야 함
      if (signed.startsWith('http')) return signed;
      if (signed.startsWith('/storage/v1/')) return `${SUPABASE_URL}${signed}`;
      return `${SUPABASE_URL}/storage/v1${signed.startsWith('/') ? '' : '/'}${signed}`;
    } catch (e) {
      console.error('getSignedUrl exception', e);
      return null;
    }
  },

  // 파일 삭제
  async deleteFile(bucket, path) {
    try {
      const res = await fetch(
        `${SUPABASE_URL}/storage/v1/object/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`,
        {
          method: 'DELETE',
          headers: {
            'apikey': SUPABASE_ANON_KEY,
            'Authorization': `Bearer ${sbAuth.token || SUPABASE_ANON_KEY}`,
          },
        }
      );
      return res.ok;
    } catch { return false; }
  },
};

// Supabase 로그인
async function sbSignIn(email, password) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'apikey': SUPABASE_ANON_KEY },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (data.access_token) {
    sbAuth.token = data.access_token;
    sbAuth.user = data.user;
    // access_token + refresh_token 둘 다 저장
    localStorage.setItem('sb_token', data.access_token);
    localStorage.setItem('sb_refresh', data.refresh_token || '');
    return true;
  }
  return false;
}

// 토큰 갱신
async function sbRefreshToken(refreshToken) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'apikey': SUPABASE_ANON_KEY },
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
  const data = await res.json();
  if (data.access_token) {
    sbAuth.token = data.access_token;
    localStorage.setItem('sb_token', data.access_token);
    localStorage.setItem('sb_refresh', data.refresh_token || '');
    return true;
  }
  return false;
}

// 저장된 토큰 복원 — 만료시 refresh_token으로 자동 갱신
async function sbRestoreSession() {
  const token = localStorage.getItem('sb_token');
  const refresh = localStorage.getItem('sb_refresh');
  if (!token && !refresh) return false;

  if (token) {
    sbAuth.token = token;
    const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { 'apikey': SUPABASE_ANON_KEY, 'Authorization': `Bearer ${token}` },
    });
    if (res.ok) {
      sbAuth.user = await res.json();
      return true;
    }
  }

  // access_token 만료 → refresh_token으로 갱신
  if (refresh) {
    const ok = await sbRefreshToken(refresh);
    if (ok) return true;
  }

  localStorage.removeItem('sb_token');
  localStorage.removeItem('sb_refresh');
  sbAuth.token = null;
  return false;
}

function sbSignOut() {
  sbAuth.token = null;
  sbAuth.user = null;
  localStorage.removeItem('sb_token');
  localStorage.removeItem('sb_refresh');
}

/* =========================================================
   Storage — Supabase 기반
   K 키 → Supabase 테이블 매핑
   ========================================================= */
const K = {
  members:     { lkey: 'sosun:members:v8',     table: 'members',  id: 'all' },
  sessions:    { lkey: 'sosun:sessions:v8',    table: 'sessions', id: 'all' },
  classlog:    { lkey: 'sosun:classlog:v8',    table: 'classlog', id: 'all' },
  trials:      { lkey: 'sosun:trials:v8',      table: 'trials',   id: 'all' },
  dashDismiss: { lkey: 'sosun:dashDismiss:v8', table: 'settings', id: 'dashDismiss' },
  smsConfirmed:{ lkey: 'sosun:smsConfirmed:v8',table: 'settings', id: 'smsConfirmed' },
  seeded:      { lkey: 'sosun:seeded:v8',      table: 'settings', id: 'seeded' },
  groupSlots:  { lkey: 'sosun:groupSlots:v8',  table: 'settings', id: 'groupSlots' },
  closedDays:  { lkey: 'sosun:closedDays:v8',  table: 'settings', id: 'closedDays' },
  feeRates:    { lkey: 'sosun:feeRates:v8',    table: 'settings', id: 'feeRates' },
  careLog:     { lkey: 'sosun:careLog:v8',     table: 'settings', id: 'careLog' },
};

async function loadKey(k, fallback) {
  try {
    // 토큰이 없으면 (로그인 안 된 상태) localStorage만 사용
    if (!sbAuth.token) {
      const v = localStorage.getItem(k.lkey);
      if (v === null) return fallback;
      return JSON.parse(v);
    }
    // Supabase에서 로드 시도
    const val = await sb.get(k.table, k.id);
    if (val !== null && val !== undefined) {
      // Supabase에 데이터 있으면 localStorage에도 캐시
      try { localStorage.setItem(k.lkey, JSON.stringify(val)); } catch {}
      return val;
    }
    // Supabase에 없으면 localStorage에서 자동 마이그레이션
    const local = localStorage.getItem(k.lkey);
    if (local !== null) {
      const parsed = JSON.parse(local);
      console.log(`[migrate] ${k.id}: localStorage → Supabase`);
      try { await sb.upsert(k.table, k.id, parsed); } catch (e) { console.error('migrate error', k.id, e); }
      return parsed;
    }
    return fallback;
  } catch (e) {
    console.error('load error', k.id, e);
    // 에러 시 localStorage fallback
    try {
      const v = localStorage.getItem(k.lkey);
      if (v !== null) return JSON.parse(v);
    } catch {}
    return fallback;
  }
}

async function saveKey(k, value) {
  // localStorage는 항상 캐시로 저장 (오프라인 대비)
  try { localStorage.setItem(k.lkey, JSON.stringify(value)); } catch {}
  // 로그인된 상태면 Supabase에도 저장
  if (sbAuth.token) {
    try {
      await sb.upsert(k.table, k.id, value);
      sbPendingSaves.delete(k.lkey);
      if (sbPendingSaves.size === 0) window.dispatchEvent(new CustomEvent('sosun-save-ok'));
    } catch (e) {
      console.error('save error', k.id, e);
      sbPendingSaves.add(k.lkey);
      window.dispatchEvent(new CustomEvent('sosun-save-failed', { detail: { key: k.id } }));
    }
  }
}

// 저장 실패한 키 → "다시 저장" 때 localStorage 최신값으로 재전송
const sbPendingSaves = new Set();
async function retryPendingSaves() {
  await sbEnsureFreshToken();
  const keys = Object.values(K).filter(k => sbPendingSaves.has(k.lkey));
  for (const k of keys) {
    try {
      const raw = localStorage.getItem(k.lkey);
      if (raw === null) { sbPendingSaves.delete(k.lkey); continue; }
      await sb.upsert(k.table, k.id, JSON.parse(raw));
      sbPendingSaves.delete(k.lkey);
    } catch (e) {
      console.error('retry save error', k.id, e);
    }
  }
  window.dispatchEvent(new CustomEvent(sbPendingSaves.size === 0 ? 'sosun-save-ok' : 'sosun-save-failed'));
  return sbPendingSaves.size === 0;
}


/* =========================================================
   🔙 전역 백 스택 (안드로이드 뒤로가기 통합 처리)
   - 모달/시트/탭 등 닫을 수 있는 것을 push
   - popstate 발생 시 가장 위의 것 하나만 onClose 호출
   - 한 곳에서만 popstate 리스너를 두기 때문에 타이밍 충돌 X
   ========================================================= */
const sosunBackStack = {
  stack: [], // [{ id, onClose }]
  initialized: false,
  exitArmed: false, // true이면 다음 popstate에서 자연스럽게 종료
  init() {
    if (this.initialized) return;
    this.initialized = true;
    if (typeof window === 'undefined') return;
    if (!window.history.state || !window.history.state.sosunBase) {
      window.history.replaceState({ sosunBase: true }, '');
    }
    window.addEventListener('popstate', () => {
      const top = this.stack[this.stack.length - 1];
      if (top) {
        // 스택에 뭔가 있으면 맨 위 것 닫기
        this.stack.pop();
        try { top.onClose && top.onClose(); } catch (e) { console.error('back close error', e); }
        // 다음 뒤로가기 위해 dummy 다시 push
        window.history.pushState({ sosunBase: true }, '');
        this.exitArmed = false;
      } else {
        // 스택 비어있음 (홈 상태)
        if (this.exitArmed) {
          // 두 번째 뒤로가기 → 자연스럽게 종료 (dummy push 안 함)
          this.exitArmed = false;
        } else {
          // 첫 번째 뒤로가기 → 종료 안 하고 토스트 같은 안내 (선택)
          // 일단은 그냥 dummy push로 막아두기
          window.history.pushState({ sosunBase: true }, '');
          this.exitArmed = true;
          // 2초 안에 또 누르지 않으면 armed 해제
          setTimeout(() => { this.exitArmed = false; }, 2000);
        }
      }
    });
  },
  push(onClose) {
    this.init();
    const id = 'b_' + Math.random().toString(36).slice(2, 9);
    this.stack.push({ id, onClose });
    window.history.pushState({ sosunStack: id }, '');
    this.exitArmed = false;
    return id;
  },
  remove(id) {
    const idx = this.stack.findIndex(s => s.id === id);
    if (idx === -1) return;
    this.stack.splice(idx, 1);
    try {
      if (window.history.state && window.history.state.sosunStack) {
        window.history.replaceState({ sosunBase: true }, '');
      }
    } catch (e) {}
  },
};


/* =========================================================
   Date utilities
   ========================================================= */
const uid = () => Math.random().toString(36).slice(2, 11);
const pad = (n) => String(n).padStart(2, '0');
const toYMD = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromYMD = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
// 명시적 로컬 Date 생성 — iOS Safari의 시간대 모호성 회피
// (ISO 형식 'YYYY-MM-DDTHH:MM'은 환경에 따라 UTC로 해석될 수 있어 위험)
const fromYMDHM = (ymd, hm) => {
  const [y, m, d] = ymd.split('-').map(Number);
  const [hh, mm] = (hm || '00:00').split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm, 0, 0);
};
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const startOfWeek = (d) => {
  const x = new Date(d);
  const day = x.getDay();
  const diff = (day === 0 ? -6 : 1 - day);
  x.setDate(x.getDate() + diff);
  x.setHours(0, 0, 0, 0);
  return x;
};
const WEEK_KR = ['일', '월', '화', '수', '목', '금', '토'];
const fmtKR = (d) => `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEK_KR[d.getDay()]})`;
const fmtKRShort = (ymd) => { const d = fromYMD(ymd); return `${d.getMonth() + 1}/${d.getDate()}`; };
// "7:20" → "07:20", "19:20" → "19:20", 항상 24시간 hh:mm 형식
const fmtTime24 = (t) => {
  if (!t) return '';
  const m = String(t).match(/^(\d{1,2}):(\d{1,2})$/);
  if (!m) return t;
  return `${pad(parseInt(m[1], 10))}:${pad(parseInt(m[2], 10))}`;
};
const daysBetween = (a, b) => Math.round((fromYMD(b) - fromYMD(a)) / 86400000);

// 예약/취소 요청이 접수된 시각을 "M/D HH:MM"로 표시
const fmtRequestedAt = (isoStr) => {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return '';
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
// 취소 요청 시각 기준, 수업 시작까지 몇 시간 몇 분 남았었는지 계산 (음수면 이미 지난 시각에 요청)
const getRequestLeadHours = (booking) => {
  if (!booking?.date || !booking?.time || !booking?.created_at) return null;
  const classStart = new Date(`${booking.date}T${fmtTime24(booking.time)}:00`);
  const requestedAt = new Date(booking.created_at);
  if (isNaN(classStart.getTime()) || isNaN(requestedAt.getTime())) return null;
  return (classStart.getTime() - requestedAt.getTime()) / 3600000;
};

// 친밀한 호칭: 이름 두 글자 + 님 (예: 김재영 → 재영님, 이은조 → 은조님)
// 두 글자 이름은 그대로 (예: 박민 → 박민님)
const friendlyName = (name) => {
  if (!name) return '';
  if (name.length <= 2) return `${name}님`;
  // 3글자 이상 → 마지막 2글자 + 님
  return `${name.slice(-2)}님`;
};

/* =========================================================
   Korean public holidays 2026
   ========================================================= */
const HOLIDAYS = new Set([
  '2026-01-01',
  '2026-02-16', '2026-02-17', '2026-02-18',
  '2026-03-01', '2026-03-02',
  '2026-05-05',
  '2026-05-24', '2026-05-25',
  '2026-06-06',
  '2026-08-15', '2026-08-17',
  '2026-09-24', '2026-09-25', '2026-09-26',
  '2026-10-03', '2026-10-05',
  '2026-10-09',
  '2026-12-25',
]);

function countHolidaysIn(startYMD, endYMD) {
  let n = 0;
  let d = fromYMD(startYMD);
  const end = fromYMD(endYMD);
  while (d <= end) {
    if (HOLIDAYS.has(toYMD(d))) n++;
    d = addDays(d, 1);
  }
  return n;
}

/* =========================================================
   개인레슨 고정 시간 → 자동 일정
   수강권(category === 'private')에 fixedSlots: [{ dow, time }]를 지정하면
   남은 회수만큼 가까운 날짜부터 자동 일정으로 표시 (소그룹 고정 회원과 같은 방식)
   반환: Map("YYYY-MM-DD_HH:MM" → [{ member, pass }])
   ========================================================= */
const CANCELLED_STATUSES = ['cancelled_advance', 'cancelled_sameday', 'cancelled_by_teacher'];
function computePrivateAutoSlots(members, sessions, closedDays = []) {
  const result = new Map();
  const todayStr = toYMD(new Date());
  const closedDates = new Set((closedDays || []).filter(c => c?.date && !c.time).map(c => c.date));
  const closedSlots = new Set((closedDays || []).filter(c => c?.date && c.time).map(c => `${c.date}_${c.time}`));
  (members || []).forEach(m => {
    (m.passes || []).forEach(p => {
      if (p.archived || p.category !== 'private') return;
      if (!Array.isArray(p.fixedSlots) || p.fixedSlots.length === 0) return;
      if (!p.startDate || !p.expiryDate || p.expiryDate < todayStr) return;
      // 오늘 이후 이 회원이 들어간 슬롯(취소 포함) — 강사가 직접 처리한 슬롯엔 자동이 끼어들지 않음
      const touchedKeys = new Set();
      const passDates = new Set(); // 이 수강권으로 이미 잡힌 날짜 (하루 1회)
      let registered = 0;
      Object.entries(sessions || {}).forEach(([k, sess]) => {
        if (k.slice(0, 10) < todayStr) return;
        const part = (sess?.participants || []).find(x => x.memberId === m.id);
        if (!part) return;
        touchedKeys.add(k);
        if (part.cancelled || CANCELLED_STATUSES.includes(part.status)) return;
        if (part.passId === p.id) { registered++; passDates.add(k.slice(0, 10)); }
      });
      const usedBefore = (p.sessionDates || []).filter(d => d < todayStr).length;
      let remaining = (p.totalSessions || 0) - usedBefore - registered;
      if (remaining <= 0) return;
      const cursor = fromYMD(p.startDate > todayStr ? p.startDate : todayStr);
      const limit = fromYMD(p.expiryDate);
      const slots = [...p.fixedSlots].filter(fs => fs && fs.time != null).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
      while (cursor <= limit && remaining > 0) {
        const ymd = toYMD(cursor);
        const dow = cursor.getDay();
        const blocked = HOLIDAYS.has(ymd) || closedDates.has(ymd) || passDates.has(ymd)
          || (p.holdStart && p.holdEnd && ymd >= p.holdStart && ymd <= p.holdEnd);
        if (!blocked) {
          for (const fs of slots) {
            if (fs.dow !== dow) continue;
            const key = `${ymd}_${fs.time}`;
            if (touchedKeys.has(key) || closedSlots.has(key)) continue;
            if (!result.has(key)) result.set(key, []);
            result.get(key).push({ member: m, pass: p });
            remaining--;
            break; // 하루 1회
          }
        }
        cursor.setDate(cursor.getDate() + 1);
      }
    });
  });
  return result;
}

// 개인레슨 고정 시간 선택 (요일 + 시간)
function PrivateSlotPicker({ value = [], onChange }) {
  const [dow, setDow] = useState(2);
  const [time, setTime] = useState('14:00');
  const DOWS = [1, 2, 3, 4, 5, 6, 0];
  const add = () => {
    if (!time) return;
    if (value.some(v => v.dow === dow && v.time === time)) return;
    onChange([...value, { dow, time }].sort((a, b) => ((a.dow + 6) % 7) - ((b.dow + 6) % 7) || a.time.localeCompare(b.time)));
  };
  return (
    <div className="rounded-xl p-3 space-y-2" style={{ backgroundColor: theme.cardAlt2 || '#F5F4EC', border: `1px solid ${theme.line}` }}>
      <div className="text-[11px] font-bold" style={{ color: theme.ink }}>🗓 고정 수업 시간 (선택)</div>
      <div className="text-[10px] leading-relaxed" style={{ color: theme.inkMute }}>
        지정하면 남은 회수만큼 일정에 자동으로 표시돼요. 회원앱에도 본인에게만 개인레슨으로 보여요.
      </div>
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {value.map(v => (
            <span key={`${v.dow}_${v.time}`} className="inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-full text-[11px] font-semibold"
              style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}`, color: theme.ink }}>
              {WEEK_KR[v.dow]} {v.time}
              <button type="button" onClick={() => onChange(value.filter(x => !(x.dow === v.dow && x.time === v.time)))}
                className="w-5 h-5 flex items-center justify-center rounded-full" style={{ color: theme.inkMute }}>
                <X size={11} />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-1">
        {DOWS.map(d => (
          <button key={d} type="button" onClick={() => setDow(d)}
            className="w-8 h-8 rounded-full text-[12px] font-semibold"
            style={{
              backgroundColor: dow === d ? theme.accent : theme.card,
              color: dow === d ? '#FFF' : theme.ink,
              border: `1px solid ${dow === d ? theme.accent : theme.line}`,
            }}>
            {WEEK_KR[d]}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <input type="time" value={time} onChange={e => setTime(e.target.value)} step="600"
          className="flex-1 px-3 py-2 rounded-lg text-sm"
          style={{ border: `1px solid ${theme.lineLight || theme.line}`, backgroundColor: theme.card }} />
        <button type="button" onClick={add}
          className="px-3 py-2 rounded-lg text-[12px] font-semibold inline-flex items-center gap-1"
          style={{ backgroundColor: theme.accent, color: '#FFF' }}>
          <Plus size={13} /> 추가
        </button>
      </div>
    </div>
  );
}

// 💰 수강권 회당 단가 (매출 계산은 모두 이 함수 하나로)
//   스타터 패키지: 결제 금액이 소그룹 쪽 수강권에 몰려 있어서 나누면 틀어짐
//   → 개인레슨 70,000원 / 소그룹 25,000원 고정 (3×70,000 + 6×25,000 = 360,000)
const STARTER_PRIVATE_UNIT = 70000;
const STARTER_GROUP_UNIT = 25000;
function passUnitPrice(pass) {
  if (!pass) return 0;
  if (pass.bundleOf && String(pass.bundleOf).includes('스타터')) {
    if (pass.category === 'private') return STARTER_PRIVATE_UNIT;
    if (pass.category === 'group') return STARTER_GROUP_UNIT;
  }
  if (pass.pricePerSession) return pass.pricePerSession;
  if (pass.price > 0 && pass.totalSessions > 0) return Math.round(pass.price / pass.totalSessions);
  return 0;
}

// 🗓 휴강·폐강 공지 — 강사앱·회원앱 공통 규칙 (closedDays 항목의 notice 필드)
//   notice: { on, who: 'all'|'class', banner, popup, headline, msg }
//   저장된 값이 없으면 기본값: 하루 휴강 = 전체 회원 · 홈 배너로 공지 / 한 수업 폐강 = 공지 안 함
const NOTICE_DOW = ['일', '월', '화', '수', '목', '금', '토'];
const NOTICE_CLASS_DOWS = [1, 2, 4]; // 정규 수업 요일 (월·화·목) — 이 요일이 아닌 공휴일은 "쉬어요" 대신 인사만
function noticeJongseong(word) {
  const ch = (word || '').trim().slice(-1);
  const code = ch ? ch.charCodeAt(0) - 0xAC00 : -1;
  if (code < 0 || code > 11171) return -1;
  return code % 28; // 0 = 받침 없음, 8 = ㄹ받침
}
function noticeEmoji(reason) {
  const r = reason || '';
  if (/크리스마스|성탄/.test(r)) return '🎄';
  if (/설|새해|신정|연말/.test(r)) return '🌅';
  if (/추석|한가위/.test(r)) return '🌕';
  if (/휴가|여행/.test(r)) return '🏖️';
  if (/워크숍|연수|교육|세미나/.test(r)) return '📚';
  if (/아파|병원|건강/.test(r)) return '🩹';
  return '🌿';
}
function defaultClosureNotice(c) {
  const [y, m, d] = String(c.date).split('-').map(Number);
  const dow = NOTICE_DOW[new Date(y, m - 1, d).getDay()];
  const raw = (c.reason || '').trim();
  const r = raw && raw !== '휴무' && raw !== '휴강' ? raw : '';
  const e = noticeEmoji(r);
  if (!c.time) {
    const j = noticeJongseong(r);
    const ro = j > 0 && j !== 8 ? '으로' : '로';
    return {
      on: true, who: 'all', banner: true, popup: false,
      headline: `${e} ${m}/${d} (${dow}) ${r ? r + ro + ' ' : ''}하루 쉬어가요`,
      msg: `안녕하세요, 소선요가예요 🙂\n${m}월 ${d}일(${dow})은 ${r ? r + ro + ' ' : ''}하루 쉬어가요.\n그날은 수업이 없으니 일정에 참고해 주세요 🙏\n푹 쉬고, 더 좋은 에너지로 다음 수업에서 만나요 ✨`,
    };
  }
  return {
    on: false, who: 'class', banner: true, popup: false,
    headline: `🕊️ ${m}/${d} (${dow}) ${c.time} 수업은 쉬어가요`,
    msg: `안녕하세요, 소선요가예요 🙂\n${m}월 ${d}일(${dow}) ${c.time} 수업은 이번 한 번 쉬어가요.${r ? ` (${r})` : ''}\n다른 시간으로 옮기고 싶으시면 예약 탭에서 편하게 골라 주세요 🙏`,
  };
}
// 원래 수업이 없는 공휴일 → 휴무 공지 대신 그날 인사 (해당 명절만)
function holidayGreeting(date, name) {
  const n = name || '';
  if (/크리스마스|성탄/.test(n)) return {
    headline: '🎄 메리 크리스마스!',
    msg: '안녕하세요, 소선요가예요 🎄\n따뜻하고 포근한 크리스마스 보내세요.\n올 한 해 함께 호흡해 주셔서 정말 고마워요 ✨',
  };
  if (/설|신정|새해/.test(n)) return {
    headline: '🌅 새해 복 많이 받으세요',
    msg: '안녕하세요, 소선요가예요 🌅\n새해에도 몸과 마음 편안하시길 바라요.\n올해도 매트 위에서 자주 만나요 🙏',
  };
  if (/추석|한가위/.test(n)) return {
    headline: '🌕 풍성한 한가위 보내세요',
    msg: '안녕하세요, 소선요가예요 🌕\n가족과 함께 따뜻한 명절 보내세요.\n과식한 몸은 다음 수업에서 같이 풀어봐요 😊',
  };
  return null;
}
// 오전만/오후만 휴강 공지 기본 문구 (강사가 고칠 수 있음)
function partialClosureDraft(date, part, reason, closedTimes, openTimes) {
  const [y, m, d] = String(date).split('-').map(Number);
  const dow = NOTICE_DOW[new Date(y, m - 1, d).getDay()];
  const r = (reason || '').trim();
  const j = noticeJongseong(r);
  const rp = r ? `${r}${j > 0 ? '이라' : '라'} ` : '';
  const partKo = part === 'pm' ? '오후' : '오전';
  const e = r ? noticeEmoji(r) : (part === 'pm' ? '🌙' : '🌤️');
  const ending = /연말|송년|한 해/.test(r) ? '한 해 동안 함께 호흡해 주셔서 고마워요. 따뜻한 연말 보내세요 ✨' : '다음 수업에서 반갑게 만나요 ✨';
  return {
    headline: `${e} ${m}/${d} (${dow}) ${rp}${partKo} 수업은 쉬어가요`,
    msg: `안녕하세요, 소선요가예요 🙂\n${m}월 ${d}일(${dow})은 ${rp}${partKo} 수업${closedTimes.length ? `(${closedTimes.join(' · ')})` : ''}만 쉬어가요.`
      + (openTimes.length ? `\n${openTimes.join(' · ')} 수업은 그대로 진행해요 🙏` : '')
      + `\n${ending}`,
  };
}
function defaultPostFrom(date) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const [y, m, d] = String(date).split('-').map(Number);
  const t = new Date(y, m - 1, d); t.setDate(t.getDate() - 7);
  const pick = t > today ? t : today;
  return `${pick.getFullYear()}-${String(pick.getMonth() + 1).padStart(2, '0')}-${String(pick.getDate()).padStart(2, '0')}`;
}
function resolveClosureNotice(c) {
  const base = defaultClosureNotice(c);
  const n = c && c.notice ? c.notice : {};
  return {
    ...base, ...n,
    headline: (n.headline || '').trim() ? n.headline : base.headline,
    msg: (n.msg || '').trim() ? n.msg : base.msg,
  };
}

function computeExpiry(startDate, days) {
  let end = toYMD(addDays(fromYMD(startDate), days - 1));
  let h = countHolidaysIn(startDate, end);
  let extra = 0;
  while (h > extra) {
    extra = h;
    end = toYMD(addDays(fromYMD(startDate), days - 1 + extra));
    h = countHolidaysIn(startDate, end);
  }
  return end;
}

/* =========================================================
   Pass presets
   ========================================================= */
const PASS_PRESETS = [
  { label: '체험 수업 (1회)', total: 1, days: 14, price: 30000, category: 'trial' },
  { label: '1개월 (8회)', total: 8, days: 42, price: 200000, category: 'group', note: '주 2회 · 6주 이내' },
  { label: '3개월 (24회)', total: 24, days: 112, price: 540000, category: 'group', note: '16주 이내 · 1회 홀딩', canHold: true },
  { label: '횟수권 (10회)', total: 10, days: 70, price: 270000, category: 'group', note: '10주 이내' },
  { label: '개인레슨 1회 (60분)', total: 1, days: 60, price: 80000, category: 'private' },
  { label: '스타터 패키지', special: 'starter', price: 360000, note: '개인 3회 + 소그룹 6회' },
  { label: '커스텀 수강권', special: 'custom', price: 0, note: '할인가·특수 수강권 자유 입력' },
];

// 소그룹 기본 시간 (사용자가 설정에서 변경 가능)
const DEFAULT_GROUP_SLOTS = ['09:30', '11:00', '19:20', '20:50'];
// 호환성 유지용 (기존 코드에서 사용)
const TIME_PRESETS = ['09:30', '11:00', '12:30', '15:00', '19:20', '19:30', '20:50'];
const TRIAL_FEE = 30000; // 체험비 (3만원)

/* =========================================================
   SMS Templates
   ========================================================= */
const SMS_TEMPLATES = {
  expiring: (member, pass, rhythmAchieved = false) => ({
    title: '수강권 소진 안내',
    body: `안녕하세요 ${friendlyName(member.name)} ☺️
소선요가입니다

수강권이 ${pass.totalSessions - pass.usedSessions}회 남았어요.
${fmtKRShort(pass.expiryDate)}까지 이용 가능합니다.
${rhythmAchieved ? "\n🏆 리듬 수련을 완주하셔서\n재등록 시 1회가 추가됩니다!" : ""}

편하게 이어서 수련하실 수 있도록
미리 안내드려요.

좋은 하루 보내세요 🌿`,
  }),
  expired: (member, pass) => ({
    title: '수강권 종료 안내',
    body: `안녕하세요 ${friendlyName(member.name)} ☺️
소선요가입니다

수강권이 종료되어 안내드려요.

그동안 수련 함께해주셔서 감사드립니다.
언제든 수련이 필요하실 때
다시 찾아주세요.

좋은 하루 보내세요 🌿`,
  }),
  registered: (member, pass) => ({
    title: '수강권 등록 안내',
    body: `안녕하세요 ${friendlyName(member.name)} ☺️
소선요가입니다

수강권 등록 완료되었어요.

· 이용 기간: ${fmtKRShort(pass.startDate)} ~ ${fmtKRShort(pass.expiryDate)}
· 총 ${pass.totalSessions}회

예약 후 이용 가능하며
수업 5시간 이내 취소는 차감될 수 있어요.

편하게 수련 이어가시면 됩니다 🌿`,
  }),
  hold: (member, pass, holdStart, holdEnd) => ({
    title: '홀딩 안내',
    body: `안녕하세요 ${friendlyName(member.name)} ☺️
소선요가입니다

요청하신 휴회 처리 완료되었어요.

· 휴회 기간: ${fmtKRShort(holdStart)} ~ ${fmtKRShort(holdEnd)}

해당 기간 이후 이어서 수련이 가능합니다.
· 변경된 만료일: ${fmtKRShort(pass.expiryDate)}

변동사항 있으시면 편하게 말씀 주세요 🌿`,
  }),
  trial: (trial) => ({
    title: '체험 예약 안내',
    body: `안녕하세요 ${friendlyName(trial.name)} ☺️
소선요가입니다

${fmtKRShort(trial.date)} ${fmtTime24(trial.time)} 체험 수업 예약되어 있어요.

편안한 복장으로
5분 전 도착 부탁드려요.

혹시 변동사항 생기시면
미리 말씀 주세요 🌿`,
  }),
  upcomingStart: (member, pass) => ({
    title: '수강권 시작 안내',
    body: `안녕하세요 ${friendlyName(member.name)} ☺️
소선요가입니다

${fmtKRShort(pass.startDate)}부터
수강권이 시작됩니다.

편안한 복장으로
5분 전 도착 부탁드려요.

변동사항 있으시면
미리 말씀 주세요 🌿`,
  }),
  privateLessonSchedule: (member, schedule) => ({
    title: '개인레슨 일정 안내',
    body: `안녕하세요 ${friendlyName(member.name)} ☺️
소선요가입니다

협의해주신 개인레슨 일정
정리해서 보내드려요!

${schedule}

혹시 변동사항 생기시면
편하게 미리 말씀 주세요 🙏🏻

좋은 하루 보내세요 🌿`,
  }),
  privateLessonRecap: (member, bodyStatus, lastClass, keyPoints, direction) => {
    const bullet = (arr) => (arr || []).filter(Boolean).map(l => `· ${l}`).join('\n');
    const bodyLines = bullet(bodyStatus);
    const classLines = bullet(lastClass);
    const keyLines = bullet(keyPoints);
    return {
      title: '개인레슨 관찰 정리',
      body: `안녕하세요 ${friendlyName(member.name)} 😊
지난 수업에서 관찰한 내용 간단히 정리해서 보내드려요.

🧘 현재 몸 상태
${bodyLines}

📝 지난 수업 내용
${classLines}

💡 기억할 내용
${keyLines}

🌱 앞으로 수업 방향
${direction || ''} 🙂`,
    };
  },
};

/* =========================================================
   Seed data — 김은화님 샘플 (스타터 → 개인레슨 5회 전환)
   ========================================================= */
const SEED_MEMBERS = [
  // ==========================================================
  // 1. 김은화 (기존 샘플 유지)
  // ==========================================================
  {
    id: 'm_kimunhwa', name: '김은화', birthYear: '',
    gender: '여', phone: '010-5878-4348', job: '치위생사',
    yogaExperience: '요가 3년', notes: '',
    fixedSlots: [{ dow: 2, time: '12:30' }],
    keyPoint: '발목 인대 파열(왼쪽), 종아리 근육 파열 이력',
    createdAt: '2026-03-26',
    memoTimeline: [
      { id: 'mm_kuh1', date: '2026-04-21', text: '전신에 순환이 필요. 개인레슨에서는 순환되는 동작 위주로 사용. 골반의 열림이나 햄스트링 등 유연성이 나쁜 편은 아님.\n\n골반 전방경사가 있고, 무릎 발목 등이 좋지 않으나 순환과 체중 감량이 있으면 요가의 효과를 잘 볼 수 있는 편.' },
      { id: 'mm_kuh2', date: '2026-04-17', text: '4/14 개인레슨 4시간 전 취소 (미차감, 다음에 해주기로 함)\n\n나머지 소그룹 레슨 개인레슨으로 바꿈!\n4/28, 5/12 → 1만원 환불로 진행' },
    ],
    progressLog: [
      { id: 'pg_kuh1', date: '2026-04-02', classType: '개인레슨 1회차', bodyState: '상체 긴장↑, 골반 전방이동, 하체 지지 부족 → 긴장형 + 전방체중, 발 아치X', afterChange: '귀, 어깨, 골반, 발목까지 몸에 중심에 집중 / 상체 긴장 완화', memo: '' },
      { id: 'pg_kuh2', date: '2026-04-07', classType: '개인레슨 2회차', bodyState: '몸의 순환에 초점\n골반의 다양한 열기\n상체 풀기', afterChange: '허리 움직임, 등등\n몸의 상태 양호', memo: '' },
    ],
    assessment: {
      summary: '치위생사로 오래 앉아 있는 생활 습관과 운동 공백이 있고, 왼쪽 발목 인대 파열 및 종아리 근육 파열 이력이 있는 상태입니다. 골반 전방경사와 발 아치 무너짐이 관찰되며, 상체 긴장이 높고 하체 지지가 부족합니다.',
      keyPoint: '발목 인대 파열(왼쪽) · 종아리 근육 파열 → 안정성 우선, 회복 중심으로 접근 필요',
      observations: [
        '자세: 힘 빠짐, 발 아치 무너짐, 긴장 많음',
        '하체: 무릎 오른쪽 / 고관절 오른쪽 굴곡에서 걸림',
        '상체: 전신 긴장형, 어깨 말림 경향',
        '골반: 전방경사 뚜렷, 전방체중',
        '호흡: 움직임에 긴장 반응',
        '스트레스: 높음, 수면 자주 깸',
      ],
      recommendations: [
        '하체 안정성 강화: 발 아치 되살리기, 발목 주변 소근육 활성',
        '골반 중립 훈련: 전방경사 완화, 코어 깨우기',
        '순환 중심 시퀀스: 강한 부하보다 흐름 위주 동작',
        '상체 긴장 이완: 어깨·목·가슴 풀기 충분히',
        '호흡과 함께 천천히 움직임 연결',
      ],
      cautions: [
        '왼쪽 발목 체중 싣는 동작 주의 (전사자세, 나무자세 좌측)',
        '무릎 과신전 유도 동작 피하기',
        '급격한 점프·강한 수축 동작 자제',
        '통증 시 즉시 중단 지시',
      ],
      rawInput: '스타터 패키지 A · 매주 화요일 12:30-13:20 수업',
      updatedAt: '2026-04-21',
    },
    passes: [
      {
        id: 'p_kuh_starter', type: '스타터 패키지 A (개인 3회 부분)', category: 'private',
        totalSessions: 3, usedSessions: 3,
        paymentDate: '2026-03-26', startDate: '2026-04-02', expiryDate: '2026-04-21',
        price: 360000, sessionDates: ['2026-04-02', '2026-04-07', '2026-04-21'],
        bundleOf: '스타터 패키지 A',
        convertedTo: 'p_kuh_private5', convertedAt: '2026-04-21',
        convertedNote: '몸 상태로 인해 소그룹 6회를 개인레슨으로 전환. 1만원 환불.',
        archived: true,
      },
      {
        id: 'p_kuh_private5', type: '개인레슨 5회 (할인가)', category: 'private',
        totalSessions: 5, usedSessions: 3,
        paymentDate: '2026-04-21', startDate: '2026-04-21',
        expiryDate: computeExpiry('2026-04-21', 70),
        price: 350000, pricePerSession: 70000,
        sessionDates: ['2026-04-21', '2026-04-28', '2026-05-12'],
        note: '스타터 패키지 A에서 전환 · 정가 80,000원 → 할인가 70,000원. 협의된 일정: 4/28, 5/12.',
        convertedFrom: 'p_kuh_starter',
      },
    ],
    refunds: [
      { id: 'r_kuh1', date: '2026-04-21', amount: 10000, reason: '스타터 소그룹 6회 → 개인레슨 전환 차액 환불' },
    ],
  },

  // ==========================================================
  // 2. 이은조 (1985.09, 사무직)
  // ==========================================================
  {
    id: 'm_leeeunjo', name: '이은조', birthYear: '1985',
    gender: '여', phone: '010-6383-9220', job: '사무직',
    yogaExperience: '필라테스 1년',
    notes: '스트레스 받을 때 자주 깸',
    fixedSlots: [{ dow: 2, time: '19:20' }, { dow: 4, time: '19:20' }],
    keyPoint: '목·어깨·등·고관절(좌) 불편 / 3개월 이상 지속',
    createdAt: '2026-03-26',
    memoTimeline: [],
    progressLog: [],
    assessment: {
      summary: '40대 초반 사무직 여성으로 오래 앉아 있는 생활 습관과 비대칭 습관이 있습니다. 목·어깨·등·왼쪽 고관절 부위 뻐근함과 찌릿함이 3개월 이상 지속되고 있습니다.',
      keyPoint: '목·어깨·등·고관절(좌) 불편 · 뻐근함·찌릿함 3개월 이상 지속',
      observations: [
        '직업: 사무직, 오래 앉아 있는 습관',
        '불편 부위: 목, 어깨, 등, 왼쪽 고관절',
        '통증 느낌: 뻐근함 + 찌릿함 (3개월 이상)',
        '생활 습관: 비대칭 습관 있음',
        '수면: 잘 자지만 자주 깸',
      ],
      recommendations: [
        '목·어깨 이완 및 가동성 회복 동작',
        '흉추 가동성 늘리기 (등 뻣뻣함 완화)',
        '왼쪽 고관절 주변 이완 + 좌우 균형 맞추기',
        '체형 자세 교정 중심 시퀀스',
        '근력·안정성 강화 점진적 추가',
      ],
      cautions: [
        '왼쪽 고관절에 과도한 부하 피하기',
        '찌릿함 있는 부위는 무리 없이 진행',
      ],
      rawInput: '회원용 상태 기록지 2026-03-26 작성',
      updatedAt: '2026-03-26',
    },
    passes: [{
      id: 'p_lej1', type: '1개월 (8회)', category: 'group',
      totalSessions: 8, usedSessions: 6,
      paymentDate: '2026-03-26', startDate: '2026-03-31',
      expiryDate: computeExpiry('2026-03-31', 42),
      price: 200000, paymentMethod: '지역화폐',
      sessionDates: ['2026-03-31','2026-04-02','2026-04-07','2026-04-09','2026-04-14','2026-04-16'],
    }],
  },

  // ==========================================================
  // 3. 정하니 (1989, 가정주부)
  // ==========================================================
  {
    id: 'm_jeonghani', name: '정하니', birthYear: '1989',
    gender: '여', phone: '010-9597-8967', job: '가정주부',
    yogaExperience: '요가 2개월',
    notes: '',
    fixedSlots: [{ dow: 2, time: '11:00' }, { dow: 4, time: '11:00' }],
    keyPoint: '허리·골반 뻣뻣함 / 골반 후방경사, 햄스트링 타이트',
    createdAt: '2026-04-07',
    memoTimeline: [],
    progressLog: [],
    assessment: {
      summary: '30대 후반 가정주부로 오래 앉아 있는 습관이 있고, 허리와 골반 부위 뻣뻣함을 호소합니다. 어깨와 가슴 뒷면이 말려 고개가 자꾸 아래로 떨어지며, 골반 후방경사와 햄스트링 타이트가 관찰됩니다.',
      keyPoint: '허리·골반 뻣뻣함 / 어깨 말림 + 골반 후방경사 + 햄스트링 타이트',
      observations: [
        '자세: 어깨와 가슴 뒷면이 많이 말려 있어 고개가 자꾸 아래로 떨어짐',
        '골반: 후방경사 추정, 좌우 가동성은 있음',
        '하체: 햄스트링이 매우 타이트',
        '후면 근력: 나쁘지 않음',
        '어깨 비대칭: 오른쪽 어깨 하강',
        '오래 앉아 있을 때 팔 통증 → 근력 부족',
      ],
      recommendations: [
        '흉추 신전 & 어깨 가동성 회복 동작',
        '햄스트링 점진적 스트레칭',
        '골반 중립 훈련 (후방경사 완화)',
        '후면 사슬 활성화 (기본 근력 살리기)',
        '어깨 비대칭 좌우 균형 맞추기',
      ],
      cautions: [
        '처음엔 강한 햄스트링 스트레칭 피하기',
        '앞으로 숙이는 동작에서 허리 무리 주의',
      ],
      rawInput: '상체 긴장도 높음. 하체는 힘 좋음, 하체 쓰는 동작에서 수행력 우수. 바시스타아사나, 셋뚜반다아에서 다리들기, 우티타하스타파당구쉬타 가능.',
      updatedAt: '2026-04-07',
    },
    passes: [{
      id: 'p_jh1', type: '1개월 (8회)', category: 'group',
      totalSessions: 8, usedSessions: 5,
      paymentDate: '2026-04-07', startDate: '2026-04-07',
      expiryDate: computeExpiry('2026-04-07', 42),
      price: 200000, paymentMethod: '카드(제로이체)',
      sessionDates: ['2026-04-07','2026-04-09','2026-04-14','2026-04-16','2026-04-21'],
    }],
  },

  // ==========================================================
  // 4. 김재영 (1974.01.20, 방과후 활동 지도)
  // ==========================================================
  {
    id: 'm_kimjaeyoung', name: '김재영', birthYear: '1974',
    gender: '여', phone: '010-7466-1129',
    job: '방과후 활동 지도 (발달장애 아동, 오후 근무)',
    yogaExperience: '요가 6년, 필라테스 3년',
    notes: '공황장애 이력 있음, 약 복용 후 호전',
    fixedSlots: [{ dow: 2, time: '20:50' }, { dow: 4, time: '20:50' }],
    keyPoint: '목·허리·고관절·무릎 묵직함 / 공황장애 이력(약 복용 후 호전)',
    createdAt: '2026-04-07',
    memoTimeline: [
      { id: 'mm_kjy1', date: '2026-04-07', text: '과거 공황장애 이력 있음. 약 복용 후 현재는 많이 호전됨. 현재는 발달장애 아이들 방과후 활동 지도하시는 일을 하고 계시고, 오후에만 나가서 아이들 돌봐주심.' },
      { id: 'mm_kjy2', date: '2026-04-07', text: '원래 "2개월권 38만원"으로 등록. 체험 1만원 선불 차감해서 실제 결제는 37만원. 이 수강권 종류(2개월 16회 10주)는 현재 소선요가 정식 수강권 리스트에서 단종된 형태.' },
    ],
    progressLog: [],
    assessment: {
      summary: '50대 초반 여성으로 요가 6년, 필라테스 3년 경력이 있습니다. 목·허리·고관절·무릎 부위에 묵직함이 3개월 이상 지속되며, 한쪽 다리 체중 실기·오래 걸을 때·몸 비틀 때 불편합니다. 비대칭 습관과 자주 깨는 수면 패턴도 있습니다.',
      keyPoint: '목·허리·고관절·무릎 묵직함 (3개월 이상) · 공황장애 이력',
      observations: [
        '요가 6년 + 필라테스 3년 경력',
        '불편 부위: 목, 허리, 고관절, 무릎',
        '통증 느낌: 묵직함 (3개월 이상)',
        '상황: 한쪽 다리 체중 실기, 오래 걸을 때, 몸 비틀 때',
        '생활 습관: 비대칭 습관',
        '수면: 자주 깸',
        '운동: 주 2~3회 (요가 외 활동)',
      ],
      recommendations: [
        '관절 가동성 회복 중심 시퀀스 (고관절·무릎)',
        '허리 부담 적은 동작부터 시작',
        '좌우 균형 맞추는 정렬 훈련',
        '호흡 안정화 + 스트레스 완화 포즈 포함',
        '경험자라서 심화 자세도 단계적 가능',
      ],
      cautions: [
        '공황장애 이력 → 급격한 호흡 변화나 긴 유지 자세 주의',
        '무릎 묵직함 있는 동작 회피',
        '회원 컨디션 수시로 체크',
      ],
      rawInput: '회원용 상태 기록지 2026-04-07 작성',
      updatedAt: '2026-04-07',
    },
    passes: [{
      id: 'p_kjy1', type: '2개월권 (16회 · 10주) · 단종', category: 'group',
      totalSessions: 16, usedSessions: 3,
      paymentDate: '2026-04-07', startDate: '2026-04-09',
      expiryDate: computeExpiry('2026-04-09', 70),
      price: 370000, paymentMethod: '지역화폐',
      sessionDates: ['2026-04-14','2026-04-16','2026-04-21'],
      note: '원래 정식 수강권이었던 2개월권(정가 38만원). 체험 1만원 선불 차감 후 37만원 결제. 현재 단종됨.',
    }],
  },

  // ==========================================================
  // 5. 마영선 (1984.02.09)
  // ==========================================================
  {
    id: 'm_mayoungsun', name: '마영선', birthYear: '1984',
    gender: '여', phone: '010-3359-4523', job: '',
    yogaExperience: '필라테스 경력, 발레 경력 조금',
    notes: '',
    fixedSlots: [{ dow: 2, time: '11:00' }, { dow: 4, time: '11:00' }],
    keyPoint: '유연성 좋음, 햄스트링 약간 타이트, 후면 근력 부족 / 머리서기 희망',
    createdAt: '2026-04-09',
    memoTimeline: [
      { id: 'mm_my1', date: '2026-04-14', text: '필라테스 경력, 잠깐의 발레 경력 등. 몸의 유연성이 좋으나 햄스트링 약간 타이트. 몸의 후면의 근력이 부족. 머리서기 희망!' },
      { id: 'mm_my2', date: '2026-04-14', text: '처음 1개월권 19만원 카드 결제 → 취소. 이후 남양주 지역화폐(카드기로 결제 가능)로 25만 + 28만 분할 결제 = 53만원 (정가 54만에서 체험비 1만원 차감).' },
    ],
    progressLog: [],
    assessment: {
      summary: '40대 초반 여성으로 필라테스와 발레 경력이 있습니다. 몸의 유연성은 좋은 편이나 햄스트링이 약간 타이트하고 후면 근력이 부족합니다. 어깨 부위 뻐근함·뻣뻣함이 최근 2주 이내 발생했으며, 머리서기를 희망하십니다.',
      keyPoint: '유연성 좋음 · 햄스트링 약간 타이트 · 후면 근력 부족 · 머리서기 목표',
      observations: [
        '경력: 필라테스 + 발레 조금',
        '유연성: 좋음 (전반적)',
        '햄스트링: 약간 타이트',
        '후면 근력: 부족',
        '어깨 뻐근함·뻣뻣함 (최근 2주 이내)',
        '비대칭 습관 있음, 주 1회 운동',
      ],
      recommendations: [
        '후면 사슬 강화 (몸 뒤쪽 근력 살리기)',
        '햄스트링 점진적 스트레칭 유지',
        '머리서기 준비 단계: 어깨-코어 기초 근력부터',
        '어깨 뻐근함 완화 동작 포함',
        '좌우 균형 정렬 훈련',
      ],
      cautions: [
        '어깨 뻐근함 있는 동안 무리한 머리서기 유보',
        '비대칭 습관 강화되지 않도록 양쪽 균등하게',
      ],
      rawInput: '회원용 상태 기록지 + 강사 메모 4/14',
      updatedAt: '2026-04-14',
    },
    passes: [{
      id: 'p_my1', type: '3개월 (24회, 1회 홀딩 가능)', category: 'group',
      totalSessions: 24, usedSessions: 3,
      paymentDate: '2026-04-14', startDate: '2026-04-14',
      expiryDate: computeExpiry('2026-04-14', 112),
      price: 530000, paymentMethod: '지역화폐 (25만 + 28만 분할)',
      sessionDates: ['2026-04-14','2026-04-16','2026-04-21'], canHold: true,
      note: '정가 54만원 → 체험비 1만원 차감 → 53만원. 처음 카드 19만 결제했다가 취소 후 지역화폐 분할.',
    }],
  },

  // ==========================================================
  // 6. 유연선 (1982, 톨게이트 3교대)
  // ==========================================================
  {
    id: 'm_yuyeonseon', name: '유연선', birthYear: '1982',
    gender: '여', phone: '010-6727-0948',
    job: '톨게이트 3교대 근무',
    yogaExperience: '없음 (다양한 운동 경험 있음)',
    notes: '운동 좋아하심. 유연성 좋음, 골반 좌우 열림 좋음.',
    fixedSlots: [], // 개인레슨 유동적
    keyPoint: '공황장애 이력 · 당뇨(마운자로 처방, 10일간 5kg 감량)',
    createdAt: '2026-04-09',
    memoTimeline: [
      { id: 'mm_yys1', date: '2026-04-09', text: '4/9일 상담 → 2주간 화,목 15시 개인레슨 / 4/14일 지역화폐 결제\n\n당뇨가 심해서 마운자로를 맞고 계심. 10일간 5키로가 빠졌음.\n공황장애가 있었고, 5년전 부터 직장에서 다니면서 많이 좋아짐.\n\n운동을 좋아하는 편 / 유연성도 좋음, 골반의 좌우 열림이 좋음.' },
      { id: 'mm_yys2', date: '2026-04-09', text: '계획: 개인레슨 4회 끝나고 스타터 패키지 결제 예정 (미결제) → 개인레슨 3회 더 추가 후 소그룹 레슨 투입 예정. 소그룹 레슨 들어가기 전까지 개인레슨 7회.' },
    ],
    progressLog: [
      { id: 'pg_yys1', date: '2026-04-14', classType: '개인레슨 1회차', bodyState: '골반의 움직임 나쁘지 않음. 라운드숄더와 코어의 힘 X', afterChange: '손발 간격 / 런지 준비 간격', memo: '' },
      { id: 'pg_yys2', date: '2026-04-20', classType: '개인레슨 2회차', bodyState: '', afterChange: '하이런지 - 전사2', memo: '' },
      { id: 'pg_yys3', date: '2026-04-22', classType: '개인레슨 3회차', bodyState: '', afterChange: '하이런지 전사2 측각도', memo: '' },
      { id: 'pg_yys4', date: '2026-04-24', classType: '개인레슨 4회차', bodyState: '', afterChange: '하이런지 전사2 측각도 삼각자세', memo: '' },
    ],
    assessment: {
      summary: '40대 중반 여성으로 톨게이트 3교대 근무를 하십니다. 당뇨로 마운자로 치료 중이며 10일간 5kg 감량하셨고, 과거 공황장애가 있었으나 5년 전부터 직장 다니면서 많이 호전되셨습니다. 유연성과 골반 좌우 열림은 좋은 편이나, 라운드숄더와 코어 힘이 부족합니다.',
      keyPoint: '당뇨(마운자로) · 공황장애 이력(호전 중) · 라운드숄더 + 코어 약함',
      observations: [
        '직업: 톨게이트 3교대 (불규칙 근무)',
        '건강 이력: 공황장애(5년 전 호전), 당뇨(치료 중)',
        '목·어깨 뻐근함 (3개월 이상, 특별한 상황 없이 지속)',
        '유연성: 좋음',
        '골반 좌우 열림: 좋음',
        '라운드숄더 뚜렷',
        '코어 근력 부족',
        '운동 좋아함, 스트레스 낮음, 자주 깸',
      ],
      recommendations: [
        '코어 안정성 훈련 (복부 활성화부터)',
        '라운드숄더 완화: 흉추 신전, 어깨 정렬',
        '유연성 유지하면서 근력 점진 강화',
        '런지·전사 시퀀스로 하체-코어 연결',
        '3교대라 체력 편차 있으니 컨디션별 강도 조절',
      ],
      cautions: [
        '당뇨 → 공복·저혈당 주의, 수업 전 식사 여부 확인',
        '공황장애 이력 → 긴 호흡 유지나 강한 압박 자세 주의',
        '3교대 근무로 피로 심한 날 강도 조절',
      ],
      rawInput: '4/9 상담 메모 + 회원용 상태 기록지',
      updatedAt: '2026-04-14',
    },
    passes: [
      {
        id: 'p_yys1', type: '개인레슨 4회 (할인가)', category: 'private',
        totalSessions: 4, usedSessions: 4,
        paymentDate: '2026-04-14', startDate: '2026-04-14',
        expiryDate: computeExpiry('2026-04-14', 30),
        price: 280000, pricePerSession: 70000, paymentMethod: '지역화폐',
        sessionDates: ['2026-04-14','2026-04-20','2026-04-22','2026-04-24'],
        note: '정가 80,000원 → 할인가 70,000원 × 4회.',
      },
      {
        id: 'p_yys_starter_pvt', type: '스타터 · 개인레슨 3회', category: 'private',
        totalSessions: 3, usedSessions: 0,
        paymentDate: '2026-04-24', startDate: '2026-04-29',
        expiryDate: computeExpiry('2026-04-29', 90),
        price: 0, bundleOf: '스타터 패키지 A',
        sessionDates: [],
        note: '스타터 패키지 A. 개인레슨 일정: 4/29(수) 16:00, 5/6(수) 15:00, 5/8(금) 15:00.',
      },
      {
        id: 'p_yys_starter_grp', type: '스타터 · 소그룹 6회', category: 'group',
        totalSessions: 6, usedSessions: 0,
        paymentDate: '2026-04-24', startDate: '2026-05-12',
        expiryDate: computeExpiry('2026-05-12', 35),
        price: 360000, paymentMethod: '신한카드 일시불', bundleOf: '스타터 패키지 A',
        sessionDates: [],
        note: '스타터 패키지 A (개인 3회 + 소그룹 6회 = 360,000원). 소그룹 시작일 미정 (3교대 근무로 유동적). 임시로 5/12 기준. 첫 수업일 기준 5주 이내 사용.',
      },
    ],
  },

  // ==========================================================
  // 7. 유민경 (1994)
  // ==========================================================
  {
    id: 'm_yuminkyung', name: '유민경', birthYear: '1994',
    gender: '여', phone: '010-9586-9433', job: '',
    yogaExperience: '요가, 클라이밍',
    notes: '스트레스 시 허리 부분이 굳어서 뻣뻣한 느낌',
    fixedSlots: [{ dow: 2, time: '20:50' }, { dow: 4, time: '20:50' }],
    keyPoint: '허리 뻣뻣함 (3개월 이상) / 유연성 좋으나 힘이 없음',
    createdAt: '2026-04-16',
    memoTimeline: [
      { id: 'mm_ymk1', date: '2026-04-16', text: '20:50 고정 / 4/23일부터 시작\n\n유연성이 좋으나 힘이 없음.' },
      { id: 'mm_ymk2', date: '2026-04-16', text: '4/16 체험(1만원) + 당일 정식 등록 (1개월권 20만원 = 체험비 1만원 + 추가 19만원). 지역화폐 결제.' },
    ],
    progressLog: [],
    assessment: {
      summary: '30대 초반 여성으로 요가와 줄넘이 경험이 있습니다. 허리 부위의 뻐근함·찌릿함·뻣뻣함이 3개월 이상 지속되며, 오래 앉아 있을 때 특히 심해집니다. 유연성은 좋은 편이나 전반적인 근력이 부족합니다.',
      keyPoint: '허리 뻣뻣함 (3개월 이상, 앉아 있을 때) · 유연성 좋음, 힘 부족',
      observations: [
        '요가·줄넘이 경험 있음',
        '불편 부위: 허리',
        '통증 느낌: 뻐근함 + 찌릿함 + 뻣뻣함',
        '지속 기간: 3개월 이상',
        '상황: 오래 앉아 있을 때 심해짐',
        '생활 습관: 오래 앉아 있음, 운동 없음',
        '수면: 잘 잠, 스트레스 보통',
        '스트레스 반응: 허리 부분이 굳어서 뻣뻣함',
      ],
      recommendations: [
        '코어 근력 기초부터 강화',
        '허리 주변 이완 + 흉추 가동성',
        '오래 앉아 있는 습관 보완: 고관절·햄스트링 관리',
        '체형·자세 교정 중심 시퀀스',
        '유연성 활용하되 근력 보완 우선',
      ],
      cautions: [
        '허리 과신전 동작 주의 (뻣뻣함 있을 때)',
        '찌릿함 있는 부위는 무리 없이 진행',
      ],
      rawInput: '회원용 상태 기록지 2026-04-16',
      updatedAt: '2026-04-16',
    },
    passes: [{
      id: 'p_ymk1', type: '1개월 (8회)', category: 'group',
      totalSessions: 8, usedSessions: 0,
      paymentDate: '2026-04-16', startDate: '2026-04-23',
      expiryDate: computeExpiry('2026-04-23', 42),
      price: 200000, paymentMethod: '지역화폐',
      sessionDates: [],
      note: '4/16 체험 당일 등록 (체험비 1만원 + 19만원). 수강권 사용은 4/23부터.',
    }],
  },

  // ==========================================================
  // 8. 권민서 (1991, 인스타 유입 → 4/23 정식 등록)
  // ==========================================================
  {
    id: 'm_kwonminseo', name: '권민서', birthYear: '1991',
    gender: '여', phone: '010-7139-6369', job: '베이킹 가게 운영 (이전)',
    yogaExperience: '웨이트 3~4년, 클라이밍 1년',
    notes: '잠들기 어려움, 스트레스 높음, 비대칭 습관. 스트레스 반응 없음. 잘 부탁드립니다.',
    fixedSlots: [{ dow: 2, time: '11:00' }, { dow: 4, time: '11:00' }],
    keyPoint: '허리 전방경사, 찌릿함 (3개월 이상) · 무리하면 바로 아픔',
    createdAt: '2026-04-23',
    memoTimeline: [
      { id: 'mm_kms1', date: '2026-04-23', text: '4/23 11:00 체험 → 당일 정식 회원 등록. 인스타 유입.\n허리가 좋지 않음. 항상 안 좋은 건 아닌데 무리하면 바로 아파함.' },
    ],
    progressLog: [],
    assessment: {
      summary: '30대 초반 여성으로 웨이트 3~4년, 클라이밍 1년 경력이 있습니다. 허리 부위에 전방경사와 찌릿함이 3개월 이상 지속되며, 무리하면 바로 통증이 나타납니다. 잠들기 어려움과 높은 스트레스가 있으나 몸의 특별한 스트레스 반응은 없다고 하셨습니다.',
      keyPoint: '허리 전방경사 + 찌릿함 · 무리 시 즉시 통증 · 잠들기 어려움',
      observations: [
        '경력: 웨이트 3~4년, 클라이밍 1년',
        '허리 전방경사 + 찌릿함 (3개월 이상)',
        '무리하면 바로 통증 나타남',
        '생활 습관: 비대칭 습관',
        '운동 빈도: 주 1~3회',
        '수면: 잠들기 어려움',
        '스트레스: 높음',
      ],
      recommendations: [
        '체형·자세 교정 중심 시퀀스',
        '코어 안정성 강화 (허리 부담 줄이기)',
        '골반 중립 훈련 (전방경사 완화)',
        '운동 경력 있으니 난이도 조절 가능',
        '이완·호흡 중심 동작으로 수면 개선 도모',
      ],
      cautions: [
        '허리 과신전 동작 주의 (찌릿함 있을 때)',
        '무리한 강도 피하기 — 바로 통증 올 수 있음',
        '클라이밍 경력으로 상체 긴장 있을 수 있음, 이완 충분히',
      ],
      rawInput: '회원용 상태 기록지 2026-04-23',
      updatedAt: '2026-04-23',
    },
    passes: [{
      id: 'p_kms1', type: '1개월 (8회)', category: 'group',
      totalSessions: 8, usedSessions: 0,
      paymentDate: '2026-04-23', startDate: '2026-04-28',
      expiryDate: computeExpiry('2026-04-28', 42),
      price: 200000, paymentMethod: '계좌이체',
      sessionDates: [],
      note: '4/23 체험 후 당일 정식 등록. 인스타 유입. 현금영수증 요청 번호: 010-9262-9664. 4/28부터 수업 카운트 시작.',
    }],
  },

  // ==========================================================
  // 9. 김선정 (1974.04.30, 산책 중 발견 → 4/23 체험 → 등록)
  // ==========================================================
  {
    id: 'm_kimsunjung', name: '김선정', birthYear: '1974',
    gender: '여', phone: '010-2764-1782', job: '프리랜서',
    yogaExperience: '요가 1년 정도 (초보와 다를 것 없음)',
    notes: '체력 매우 약함, 근력 거의 없음. 초보자 수준으로 접근 필요. 시간 유동적.',
    fixedSlots: [{ dow: 2, time: '19:20' }, { dow: 4, time: '19:20' }],
    keyPoint: '골반 후방경사 · 손가락 방아쇠증후군 · 목디스크(경미) · 오른쪽 골반 외회전 · 오른쪽 어깨 올라감 · 근손실 잦음',
    createdAt: '2026-04-23',
    memoTimeline: [
      { id: 'mm_ksj1', date: '2026-04-23', text: '산책 중 발견으로 유입. 4/23 19:20 체험 → 당일 정식 등록 (수강권 시작 5/12).\n본인이 "요가 1년 정도 다녔지만 초보와 다를 것 없다"고 함. 실제로 체력 매우 약함, 근력 거의 없음 — 초보자 수준으로 접근 필요.\n프리랜서라 시간 유동적. 화·목 가능한 시간대로 바꿔가며 수업 가능한지 문의.' },
    ],
    progressLog: [],
    assessment: {
      summary: '50대 초반 프리랜서 여성으로 본인은 요가 1년 경험이 있다고 하나 초보자 수준입니다. 체력과 근력이 매우 약해 기초부터 접근이 필요합니다. 골반 후방경사, 오른쪽 골반 외회전, 오른쪽 어깨 올라감 등 비대칭과 상·하체 약점이 다수 관찰됩니다. 목디스크(경미)와 손가락 방아쇠증후군도 있습니다.',
      keyPoint: '체력·근력 매우 약함 · 초보자 접근 · 골반 후방경사 + 비대칭 다수 · 목디스크(경미) · 손가락 방아쇠증후군',
      observations: [
        '52세 프리랜서 (시간 유동적)',
        '체력·근력 매우 약함 (근손실 잦음)',
        '골반 후방경사',
        '오른쪽 골반 외회전 이슈',
        '오른쪽 어깨 올라감',
        '목디스크 (경미)',
        '손가락 방아쇠증후군',
        '요가 1년 다녔다 하나 초보 수준',
        '통증 강도: 뻣뻣함 (1~3개월)',
        '수면 잘 잠, 스트레스 보통',
      ],
      recommendations: [
        '초보자 기준으로 기초 동작부터',
        '코어 근력 기초 강화 (복부 활성)',
        '골반 중립 훈련 (후방경사 완화)',
        '오른쪽 어깨·골반 비대칭 좌우 균형 맞추기',
        '목 부담 없는 변형 자세로 대체',
        '손가락 부담 덜 주는 프롭(블록·스트랩) 활용',
      ],
      cautions: [
        '과도한 근력 요구 자세 피하기 (근손실 잦음)',
        '목디스크 경미 → 목 과신전·압박 자세 주의',
        '손가락 방아쇠증후군 → 손 무게 싣는 자세(플랭크 등) 주의, 주먹 쥐거나 프롭 활용',
        '컨디션 수시로 체크',
      ],
      rawInput: '회원용 상태 기록지 + 강사 메모 2026-04-23',
      updatedAt: '2026-04-23',
    },
    passes: [{
      id: 'p_ksj1', type: '1개월 (8회)', category: 'group',
      totalSessions: 8, usedSessions: 0,
      paymentDate: '2026-04-23', startDate: '2026-05-12',
      expiryDate: computeExpiry('2026-05-12', 42),
      price: 200000, paymentMethod: '계좌이체',
      sessionDates: [],
      note: '4/23 체험 후 당일 정식 등록. 산책 중 발견으로 유입. 5/12부터 수업 카운트 시작.',
    }],
  },
  // 10. 조상범 (테스트 계정 - 사장님 남친)
  {
    id: 'm_chosangbeom', name: '조상범', phone: '010-7701-2202', birthYear: '',
    gender: '남', createdAt: '2026-05-02',
    fixedSlots: [
      { dow: 2, time: '19:20' },
      { dow: 4, time: '19:20' },
    ],
    keyPoint: '코어 강화 필요',
    notes: '테스트 계정 · 코어 강화 필요',
    progressLog: [],
    memoTimeline: [
      { id: 'mm_csb1', date: '2026-05-02', text: '체험 후 당일 정식 등록. 1개월권 8회 (200,000원, 계좌이체). 화·목 19:20 고정. 코어 강화 우선.' },
    ],
    analysis: {
      summary: '체험 후 정식 등록한 회원으로 코어 강화가 가장 큰 과제입니다. 플랭크 변형부터 시작해 점진적으로 난이도를 올리며 코어 안정성 훈련에 집중합니다.',
      keyPoint: '코어 약함 · 코어 안정성 강화 우선',
      observations: [
        '코어 안정성 약함',
        '체력 보통',
        '요가 초보자',
      ],
      recommendations: [
        '플랭크 변형 - 코어 활성화',
        '호흡 깊이 들이마시기 (횡격막 호흡)',
        '엉덩이·복부 동시에 사용하기',
        '코어와 호흡 연동 훈련',
      ],
      cautions: [
        '초반엔 무리하지 말고 짧은 시간부터',
        '플랭크 30초씩 3번 → 점진적 증가',
      ],
      rawInput: '체험 후 등록 2026-05-02',
      updatedAt: '2026-05-02',
    },
    passes: [{
      id: 'p_csb1', type: '1개월 (8회)', category: 'group',
      totalSessions: 8, usedSessions: 0,
      paymentDate: '2026-05-02', startDate: '2026-05-02',
      expiryDate: computeExpiry('2026-05-02', 42),
      price: 200000, paymentMethod: '계좌이체',
      sessionDates: [],
      note: '체험 후 당일 정식 등록. 화·목 19:20 고정.',
    }],
  },
];

const SEED_TRIALS = [
  // 회원 전환된 사람들 (체험 이력 보존)
  { name: '이은조', phone: '010-6383-9220', date: '2026-03-26', time: '19:20', experience: '필라테스 1년', painPoints: '목·어깨·등·고관절(좌)', status: '회원전환', convertedAt: '2026-03-26', convertedToMemberId: 'm_leeeunjo', memo: 'open class 체험 → 당일 등록', source: 'open class' },
  { name: '정하니', phone: '010-9597-8967', date: '2026-04-02', time: '11:00', experience: '요가 2개월', painPoints: '', status: '회원전환', convertedAt: '2026-04-07', convertedToMemberId: 'm_jeonghani', memo: '화,목 오전 희망' },
  { name: '김재영', phone: '010-7466-1129', date: '2026-04-07', time: '20:50', experience: '요가 6년, 필라테스 3년', painPoints: '목·허리·고관절·무릎', status: '회원전환', convertedAt: '2026-04-07', convertedToMemberId: 'm_kimjaeyoung', memo: '오후 20시50분 요청', source: '카채널', paid: true },
  { name: '마영선', phone: '010-3359-4523', date: '2026-04-09', time: '11:00', experience: '필라테스, 발레 조금', painPoints: '어깨', status: '회원전환', convertedAt: '2026-04-14', convertedToMemberId: 'm_mayoungsun', memo: '입금 완', source: '인스타', paid: true },
  { name: '유민경', phone: '010-9586-9433', date: '2026-04-16', time: '20:50', experience: '요가, 클라이밍', painPoints: '허리', status: '회원전환', convertedAt: '2026-04-16', convertedToMemberId: 'm_yuminkyung', memo: '체험 당일 정식 등록', paid: true },
  { name: '권민서', phone: '010-7139-6369', date: '2026-04-23', time: '11:00', experience: '웨이트 3~4년, 클라이밍 1년', painPoints: '허리 전방경사', status: '회원전환', convertedAt: '2026-04-23', convertedToMemberId: 'm_kwonminseo', memo: '체험 당일 정식 등록', source: '인스타' },

  // 수업완료 (미전환)
  { name: '박세린', phone: '010-8417-5503', date: '2026-03-26', time: '19:20', experience: '요가 잠깐 경험', painPoints: '불편한 곳 없음', status: '수업완료', memo: 'open class 체험' },
  { name: '이유리', phone: '010-7342-2046', date: '2026-03-26', time: '19:20', experience: '', painPoints: '', status: '수업완료', memo: 'open class 체험, 기상담자' },
  { name: '김재원', phone: '010-9930-2709', date: '2026-03-26', time: '19:20', experience: '요가 경험 있음 (최근 한 달 쉼)', painPoints: '승모근·어깨·쇄골 쪽 많이 아픔, 골반 틀어짐, 허벅지 근력 부족', status: '수업완료', memo: 'open class 체험. 원래 자세로 하면서 힘든 자세들이 많음' },
  { name: '정화영', phone: '010-7979-0683', date: '2026-04-02', time: '11:00', experience: '', painPoints: '', status: '수업완료', memo: '' },
  { name: '조상범', phone: '010-7701-2202', date: '2026-05-02', time: '19:20', experience: '', painPoints: '코어 약함', status: '회원전환', convertedAt: '2026-05-02', convertedToMemberId: 'm_chosangbeom', memo: '체험 후 당일 정식 등록 (테스트 계정)', source: '소개', paid: true },
  { name: '한영원', phone: '010-9497-0136', date: '2026-04-07', time: '20:50', experience: '요가 6년 (코로나 이후 중단)', painPoints: '지금은 몸이 많이 굳음', status: '수업완료', memo: '입금 완', paid: true },
  { name: '문다운', phone: '010-2768-0368', date: '2026-04-14', time: '20:50', experience: '요가 4개월', painPoints: '', status: '수업완료', memo: '', source: '카채널', paid: false },
  { name: '김백준', date: '2026-04-14', time: '20:50', experience: '처음', painPoints: '', status: '수업완료', memo: '20:50 체험 신청', source: '카채널', paid: false },
  { name: '한아영', phone: '010-5032-8983', date: '2026-04-23', time: '11:00', experience: '요가 경험 있음', painPoints: '몸이 잘 붓고 어깨·목 긴장도 높음', status: '수업완료', memo: '', source: '카채널', paid: true },
  { name: '김혜정', phone: '010-3143-3536', date: '2026-04-28', time: '19:20', experience: '요가 경험 무', painPoints: '해당없음', status: '예약확정', memo: '4/23 19:20 요청 → 4/28 19:20으로 변경 요청', source: '카채널', paid: true },
  { name: '고하은', phone: '010-6888-4056', date: '2026-04-28', time: '19:20', experience: '요가 경험 유', painPoints: '해당없음', status: '예약확정', memo: '4/23 19:20 요청 → 4/28 19:20으로 변경 요청', source: '카채널', paid: true },
  { name: '김정락', phone: '010-9182-2222', date: '2026-04-28', time: '19:20', experience: '요가 4~5번', painPoints: '허리, 등', status: '예약확정', memo: '', source: '카채널', paid: true },
  { name: '송유진', phone: '010-7484-0502', date: '2026-04-28', time: '19:20', experience: '요가 경험 없음', painPoints: '불편한 부위 없음', status: '예약확정', memo: '', source: '인스타', paid: true },
  { name: '손보민', phone: '010-2240-2272', date: '2026-04-28', time: '20:50', experience: '없음', painPoints: '거북목, 목·어깨 간헐적 통증', status: '예약확정', memo: '이전에 요가 체험 해봤는데 호흡 하는 게 어려웠음. 호흡이나 이런 것에 대해 알고 싶음.', source: '카채널', paid: false },
  { name: '윤지원', phone: '010-3001-3915', date: '2026-04-28', time: '20:50', experience: '요가 1년 전에 9개월 정도', painPoints: '몸의 불편함 없음', status: '예약확정', memo: '정말 오랜만에 하는 요가!', source: '카채널', paid: false },

  // 예약확정 (아직 체험 전)
  { name: '김선정', phone: '010-2764-1782', date: '2026-04-23', time: '19:20', experience: '요가 1년 정도 (초보 수준)', painPoints: '목디스크(경미), 손가락 방아쇠증후군', status: '회원전환', convertedAt: '2026-04-23', convertedToMemberId: 'm_kimsunjung', memo: '산책 중 발견. 52세. 프리랜서라 시간 유동적. 4/23 체험 당일 정식 등록.', source: '산책 중 발견', paid: false },

  // 취소
  { name: '유진주', phone: '010-9436-8263', date: '2026-04-09', time: '11:00', experience: '', painPoints: '', status: '취소', memo: '몸살로 체험 취소', source: '당근', paid: false },
];

const SEED_CLASSLOG = {
  '2026-03-26': [
    { id: 'cl_0326_1920', time: '19:20', content: 'open class 체험 수업 (4인)\n우카타에서 런지 반복, 등 후면 상체 이완' },
  ],
  '2026-03-31': [
    { id: 'cl_0331_1920', time: '19:20', content: '상체 풀기 & 런지' },
  ],
  '2026-04-02': [
    { id: 'cl_0402_1100', time: '11:00', content: '체험 (2인)' },
    { id: 'cl_0402_1230', time: '12:30', content: '개인레슨\n바르게 선 자세, 상체 풀기' },
    { id: 'cl_0402_1920', time: '19:20', content: '런지에서 삼각자세\n바시스타아사나' },
  ],
  '2026-04-07': [
    { id: 'cl_0407_1100', time: '11:00', content: '골반 풀기' },
    { id: 'cl_0407_1230', time: '12:30', content: '개인레슨\n몸 순환, 골반의 다양한 열기, 상체 풀기' },
    { id: 'cl_0407_1920', time: '19:20', content: '선1, 선2\n셋뚜반다아사나 다리 들기' },
    { id: 'cl_0407_2050', time: '20:50', content: '체험 2인\n셋뚜반다아사나 다리 들기' },
  ],
  '2026-04-09': [
    { id: 'cl_0409_1100', time: '11:00', content: '정하니, 체험 1인' },
    { id: 'cl_0409_1920', time: '19:20', content: '우스트라아사나' },
    { id: 'cl_0409_2050', time: '20:50', content: '감기로 노쇼' },
  ],
  '2026-04-14': [
    { id: 'cl_0414_1100', time: '11:00', content: '다누라아사나' },
    { id: 'cl_0414_1230', time: '12:30', content: '캔슬' },
    { id: 'cl_0414_1500', time: '15:00', content: '개인레슨 · 손발 간격 / 런지 준비 간격' },
    { id: 'cl_0414_1920', time: '19:20', content: '수리야나마스카라 A\n다누라아사나' },
    { id: 'cl_0414_2050', time: '20:50', content: '바시스타아사나' },
  ],
  '2026-04-16': [
    { id: 'cl_0416_1100', time: '11:00', content: '비튼 측각도' },
    { id: 'cl_0416_1500', time: '15:00', content: '캔슬' },
    { id: 'cl_0416_1920', time: '19:20', content: '비튼 측각도' },
    { id: 'cl_0416_2050', time: '20:50', content: '비튼 측각도' },
  ],
  '2026-04-20': [
    { id: 'cl_0420_1500', time: '15:00', content: '개인레슨 · 하이런지 - 전사2' },
  ],
  '2026-04-21': [
    { id: 'cl_0421_1100', time: '11:00', content: '바시스타아사나' },
    { id: 'cl_0421_1230', time: '12:30', content: '개인레슨\n케어링 몸 풀기' },
    { id: 'cl_0421_1920', time: '19:20', content: '캔슬' },
    { id: 'cl_0421_2050', time: '20:50', content: '비둘기 자세' },
  ],
  '2026-04-22': [
    { id: 'cl_0422_1500', time: '15:00', content: '개인레슨 · 하이런지 전사2 측각도' },
  ],
  '2026-04-23': [
    { id: 'cl_0423_1100', time: '11:00', content: '극락조' },
    { id: 'cl_0423_1920', time: '19:20', content: '' },
    { id: 'cl_0423_2050', time: '20:50', content: '' },
  ],
  '2026-04-24': [
    { id: 'cl_0424_1500', time: '15:00', content: '개인레슨 · 하이런지 전사2 측각도 삼각자세' },
  ],
};

const SEED_SESSIONS_RAW = [
  ['2026-03-26', '19:20', [
    { n: '박세린', t: true }, { n: '이유리', t: true },
    { n: '김재원', t: true }, { n: '이은조', t: true },
  ], 'open class'],
  ['2026-03-31', '19:20', [
    { n: '이은조', mid: 'm_leeeunjo', pid: 'p_lej1', sn: 1, tot: 8 },
    { n: '조상범', t: true },
  ]],
  ['2026-04-02', '11:00', [{ n: '정하니', t: true }, { n: '정화영', t: true }]],
  ['2026-04-02', '12:30', [{ n: '김은화', mid: 'm_kimunhwa', pid: 'p_kuh_starter', sn: 1, tot: 3, classType: '개인' }]],
  ['2026-04-02', '19:20', [{ n: '이은조', mid: 'm_leeeunjo', pid: 'p_lej1', sn: 2, tot: 8 }]],
  ['2026-04-07', '11:00', [{ n: '정하니', mid: 'm_jeonghani', pid: 'p_jh1', sn: 1, tot: 8 }]],
  ['2026-04-07', '12:30', [{ n: '김은화', mid: 'm_kimunhwa', pid: 'p_kuh_starter', sn: 2, tot: 3, classType: '개인' }]],
  ['2026-04-07', '19:20', [{ n: '이은조', mid: 'm_leeeunjo', pid: 'p_lej1', sn: 3, tot: 8 }]],
  ['2026-04-07', '20:50', [{ n: '김재영', t: true }, { n: '한영원', t: true }]],
  ['2026-04-09', '11:00', [
    { n: '정하니', mid: 'm_jeonghani', pid: 'p_jh1', sn: 2, tot: 8 },
    { n: '마영선', t: true },
  ]],
  ['2026-04-09', '19:20', [{ n: '이은조', mid: 'm_leeeunjo', pid: 'p_lej1', sn: 4, tot: 8 }]],
  ['2026-04-14', '11:00', [
    { n: '정하니', mid: 'm_jeonghani', pid: 'p_jh1', sn: 3, tot: 8 },
    { n: '마영선', mid: 'm_mayoungsun', pid: 'p_my1', sn: 1, tot: 24 },
  ]],
  // 김은화 4/14 미차감 취소
  ['2026-04-14', '12:30', [{ n: '김은화', mid: 'm_kimunhwa', cancelled: 'no_charge', cancelNote: '4시간 전 취소' }]],
  ['2026-04-14', '15:00', [{ n: '유연선', mid: 'm_yuyeonseon', pid: 'p_yys1', sn: 1, tot: 4 }]],
  ['2026-04-14', '19:20', [{ n: '이은조', mid: 'm_leeeunjo', pid: 'p_lej1', sn: 5, tot: 8 }]],
  ['2026-04-14', '20:50', [
    { n: '김재영', mid: 'm_kimjaeyoung', pid: 'p_kjy1', sn: 1, tot: 16 },
    { n: '문다운', t: true }, { n: '김백준', t: true },
  ]],
  ['2026-04-16', '11:00', [
    { n: '정하니', mid: 'm_jeonghani', pid: 'p_jh1', sn: 4, tot: 8 },
    { n: '마영선', mid: 'm_mayoungsun', pid: 'p_my1', sn: 2, tot: 24 },
    { n: '한영미', t: true }, { n: '최윤형', t: true }, { n: '소정선', t: true },
  ]],
  ['2026-04-16', '19:20', [{ n: '이은조', mid: 'm_leeeunjo', pid: 'p_lej1', sn: 6, tot: 8 }]],
  ['2026-04-16', '20:50', [
    { n: '김재영', mid: 'm_kimjaeyoung', pid: 'p_kjy1', sn: 2, tot: 16 },
    { n: '유민경', t: true },
  ]],
  ['2026-04-20', '15:00', [{ n: '유연선', mid: 'm_yuyeonseon', pid: 'p_yys1', sn: 2, tot: 4 }]],
  ['2026-04-21', '11:00', [
    { n: '정하니', mid: 'm_jeonghani', pid: 'p_jh1', sn: 5, tot: 8 },
    { n: '마영선', mid: 'm_mayoungsun', pid: 'p_my1', sn: 3, tot: 24 },
  ]],
  ['2026-04-21', '12:30', [{ n: '김은화', mid: 'm_kimunhwa', pid: 'p_kuh_starter', sn: 3, tot: 3, classType: '개인' }]],
  ['2026-04-21', '19:20', [
    { n: '이은조', mid: 'm_leeeunjo', pid: 'p_lej1', cancelled: 'no_charge', cancelNote: '미차감 취소' },
  ]],
  ['2026-04-21', '20:50', [{ n: '김재영', mid: 'm_kimjaeyoung', pid: 'p_kjy1', sn: 3, tot: 16 }]],
  ['2026-04-22', '15:00', [{ n: '유연선', mid: 'm_yuyeonseon', pid: 'p_yys1', sn: 3, tot: 4 }]],
  ['2026-04-23', '11:00', [
    { n: '정하니', mid: 'm_jeonghani', pid: 'p_jh1', sn: 6, tot: 8 },
    { n: '마영선', mid: 'm_mayoungsun', pid: 'p_my1', sn: 4, tot: 24 },
    { n: '권민서', t: true },
    { n: '한아영', t: true },
  ]],
  ['2026-04-23', '19:20', [
    { n: '이은조', mid: 'm_leeeunjo', pid: 'p_lej1', cancelled: 'no_charge', cancelNote: '오늘 수업 빠짐' },
    { n: '김선정', t: true },
  ]],
  ['2026-04-23', '20:50', [
    { n: '김재영', mid: 'm_kimjaeyoung', pid: 'p_kjy1', sn: 4, tot: 16 },
    { n: '유민경', mid: 'm_yuminkyung', pid: 'p_ymk1', sn: 1, tot: 8 },
  ]],
  ['2026-04-24', '15:00', [{ n: '유연선', mid: 'm_yuyeonseon', pid: 'p_yys1', sn: 4, tot: 4 }]],
  ['2026-04-29', '16:00', [{ n: '유연선', mid: 'm_yuyeonseon', pid: 'p_yys_starter_pvt', sn: 1, tot: 3, classType: '개인' }]],
  ['2026-05-06', '15:00', [{ n: '유연선', mid: 'm_yuyeonseon', pid: 'p_yys_starter_pvt', sn: 2, tot: 3, classType: '개인' }]],
  ['2026-05-08', '15:00', [{ n: '유연선', mid: 'm_yuyeonseon', pid: 'p_yys_starter_pvt', sn: 3, tot: 3, classType: '개인' }]],
  ['2026-04-28', '19:20', [
    { n: '이은조', mid: 'm_leeeunjo', pid: 'p_lej1', sn: 7, tot: 8 },
    { n: '김재영', mid: 'm_kimjaeyoung', pid: 'p_kjy1', sn: 5, tot: 16 },
    { n: '김정락', t: true },
    { n: '김혜정', t: true },
    { n: '고하은', t: true },
    { n: '송유진', t: true },
  ]],
  ['2026-04-28', '20:50', [
    { n: '손보민', t: true },
    { n: '윤지원', t: true },
  ]],
  ['2026-04-28', '12:30', [{ n: '김은화', mid: 'm_kimunhwa', pid: 'p_kuh_private5', sn: 4, tot: 5, classType: '개인' }]],
  ['2026-05-12', '12:30', [{ n: '김은화', mid: 'm_kimunhwa', pid: 'p_kuh_private5', sn: 5, tot: 5, classType: '개인' }]],
];

function buildSeedSessions() {
  const out = {};
  for (const [date, time, parts, note] of SEED_SESSIONS_RAW) {
    out[`${date}_${time}`] = {
      date, time, note,
      participants: parts.map(p => ({
        memberName: p.n, memberId: p.mid, passId: p.pid,
        sessionNumber: p.sn, totalSessions: p.tot, isTrial: !!p.t,
        classType: p.classType,
        cancelled: p.cancelled, // 'no_charge' | 'charged' | undefined
        cancelNote: p.cancelNote,
      })),
    };
  }
  return out;
}

/* =========================================================
   Pass / member helpers
   ========================================================= */
// === 5월 감사 이벤트 ===
// 2026년 5월 한정: 체험자가 회원권 등록 시 수강권 +1회 보너스
const MAY_EVENT_START = '2026-05-01';
const MAY_EVENT_END = '2026-05-31';
// 오늘 5월이면 안내 배너 표시
function isMayEventActive() {
  const today = toYMD(new Date());
  return today >= MAY_EVENT_START && today <= MAY_EVENT_END;
}
// 체험 날짜가 5월이면 보너스 대상
function isMayEventTrial(trialDate) {
  if (!trialDate) return false;
  return trialDate >= MAY_EVENT_START && trialDate <= MAY_EVENT_END;
}

function activePass(member, category) {
  if (!member?.passes?.length) return null;
  const today = toYMD(new Date());
  const active = member.passes
    .filter(p => !p.archived && p.usedSessions < p.totalSessions && p.expiryDate >= today)
    .filter(p => !category || p.category === category)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  return active[0] || null;
}

// 차감 판정 - 모든 곳에서 이 함수 하나만 사용 (saveSession, 마이그레이션, 통계)
// 차감 대상: 출석(attended), 노쇼, 당일취소(charged), 그리고 수업 시작 시각 지난 일반 등록
// 차감 안 함: 예약확정(reserved), 사전취소, 당일취소(no_charge), 수업 시작 전 등록
//
// sessionDateTime 인자: { date: 'YYYY-MM-DD', time: 'HH:MM' } - 옵셔널
//   주어지면 "수업 시작 시각이 지났는지"로 자동 판정 (앞=차감, 뒤=미차감)
function isPartCharged(p, sessionDateTime = null) {
  if (!p) return false;
  // 새 status 시스템 (명시적 우선)
  if (p.status === 'reserved') return false;
  if (p.status === 'cancelled_advance') return false;
  if (p.status === 'cancelled_by_teacher') return false;
  if (p.status === 'cancelled_sameday') return p.cancelled === 'charged';
  if (p.status === 'no_show') return true;
  if (p.status === 'attended') return true;
  // 옛 cancelled 시스템 호환
  if (p.cancelled === 'no_charge') return false;
  if (p.cancelled === 'charged') return true;
  // status 명시 안 됐으면 → 수업 시작 시각 기준으로 자동 판정
  if (sessionDateTime?.date && sessionDateTime?.time) {
    const now = new Date();
    const todayStr = toYMD(now);
    const nowHHMM = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
    const sessionStarted = 
      sessionDateTime.date < todayStr ||
      (sessionDateTime.date === todayStr && sessionDateTime.time <= nowHHMM);
    return sessionStarted; // 시작 후 = 차감, 시작 전 = 미차감
  }
  // sessionDateTime 안 줬으면 (옛 호출) — 기본 차감
  return true;
}

// 📊 매출·통계에 넣을 참가자 = "수업이 시작된" 세션에서 "회차가 차감된" 사람
//   - 오늘 아직 시작 안 한 수업은 제외 (예약만 된 상태)
//   - 노쇼·당일취소(차감)는 포함 — 회차가 빠졌으니 매출
//   - 체험자는 실제 참석한 경우만
function statsChargedParts(s) {
  if (!s?.date) return [];
  const now = new Date();
  const todayStr = toYMD(now);
  const nowHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  if (s.date > todayStr) return [];
  if (s.date === todayStr && (s.time || '00:00') > nowHHMM) return [];
  return (s.participants || []).filter(p => {
    if (p.isTrial) return !p.cancelled && !['reserved', 'cancelled_advance', 'cancelled_sameday', 'cancelled_by_teacher', 'no_show'].includes(p.status);
    return isPartCharged(p, { date: s.date, time: s.time });
  });
}

function passStatus(p) {
  if (!p) return null;
  const today = toYMD(new Date());
  const daysLeft = daysBetween(today, p.expiryDate);
  const daysUntilStart = p.startDate > today ? daysBetween(today, p.startDate) : 0;
  const done = p.usedSessions >= p.totalSessions;

  let tone, label;

  if (p.archived && p.convertedTo) {
    return { tone: 'neutral', label: '전환됨', daysLeft, done };
  }
  if (done) {
    return { tone: 'success', label: '완료', daysLeft, done };
  }
  if (p.expiryDate < today) {
    return { tone: 'danger', label: '만료', daysLeft, done };
  }
  // 홀딩 중
  if (p.holdUsed && p.holdStart && p.holdEnd) {
    const holdEndDate = p.holdEnd;
    if (today >= p.holdStart && today <= holdEndDate) {
      return { tone: 'warn', label: '홀딩', daysLeft, done };
    }
  }
  // 아직 시작 안 함
  if (p.startDate > today) {
    if (daysUntilStart <= 7) {
      return { tone: 'warn', label: '시작예정', daysLeft, done, notStarted: true, daysUntilStart };
    }
    return { tone: 'neutral', label: '시작예정', daysLeft, done, notStarted: true };
  }
  // 진행 중 + 만료 임박
  if (daysLeft <= 7) {
    return { tone: 'danger', label: `D-${daysLeft}`, daysLeft, done };
  }
  return { tone: 'accent', label: '진행중', daysLeft, done };
}

/* =========================================================
   Rhythm Reward — 리듬 수련 보상 계산
   1개월(8회): 4주 동안 화·목 빠지지 않고 출석 → +1회
   3개월(24회): 12주 동안 화·목 빠지지 않고 출석 → +3회
   - 면제일 (공휴일 / 휴강일 / 회원 홀딩 기간): 카운트에서 제외
   - 결석 (예약취소·당일취소·노쇼): 1회라도 있으면 탈락
   ========================================================= */
// 두 날짜 사이의 화·목 날짜 목록 (시작일 포함, 종료일 포함)
function tueThuDatesBetween(startYMD, endYMD) {
  const dates = [];
  let d = fromYMD(startYMD);
  const end = fromYMD(endYMD);
  while (d <= end) {
    const dow = d.getDay();
    if (dow === 2 || dow === 4) dates.push(toYMD(d));
    d = addDays(d, 1);
  }
  return dates;
}

// 그날이 면제 대상인가? (공휴일 / 휴강일 / 홀딩 기간)
// ⚠️ closedDays 중 time이 있는 건 "그 시간만 이번만 폐강" — 그날 전체 휴강이 아님
//    → 그 시간이 본인 고정 시간(fixedSlots)인 회원에게만 면제. 다른 시간 회원은 평소대로 출석해야 함
//    (예전엔 한 시간만 폐강해도 그날 전체를 면제 처리 → 다른 시간에 출석한 날이 '메꿈'으로 잘못 쓰이던 버그)
function isExemptDay(ymd, pass, closedDays, fixedSlots = null) {
  if (HOLIDAYS.has(ymd)) return true;
  if (Array.isArray(closedDays)) {
    if (closedDays.some(c => c.date === ymd && !c.time)) return true;
    if (Array.isArray(fixedSlots) && fixedSlots.length > 0) {
      const dow = fromYMD(ymd).getDay();
      if (closedDays.some(c => c.date === ymd && c.time && fixedSlots.some(fs => fs.dow === dow && fs.time === c.time))) return true;
    }
  }
  // 홀딩 기간 (pass.holdStart ~ pass.holdEnd 사이)
  if (pass?.holdStart && pass?.holdEnd && ymd >= pass.holdStart && ymd <= pass.holdEnd) return true;
  return false;
}

function rhythmStatus(p, closedDays = [], cancelledDates = null, fixedSlots = null, groupAttendDates = null) {
  if (!p) return null;
  if (p.archived) return null;
  if (p.category === 'trial') return null;
  if (p.category === 'private') return null; // 개인레슨은 대상 X
  
  // 자격 대상 수강권 종류 판단 (체험 보너스 +1 포함 인정)
  // ⭐ 이전 리듬 완주 보상(+1/2/3) 등이 이번 패스 totalSessions에 이미 얹혀있으면 그만큼 빼고 순수 기본 회차로 판단
  //    (안 그러면 예: 24회 + 리듬보상 3회 = 27회가 되어 8/9,16/17,24/25 어느 것에도 안 걸려 도전 대상에서 통째로 빠짐)
  const priorBonusAdjust = (p.rhythmBonus || 0) + (p.mayEventBonus || 0) + (p.reviewEventBonus || 0);
  const coreTotal = (p.totalSessions || 0) - priorBonusAdjust;
  let weeks, bonus, baseSessions;
  if (coreTotal === 8 || coreTotal === 9) {
    weeks = 4; bonus = 1; baseSessions = 8; // 1개월 8회 (또는 +체험 1회)
  } else if (coreTotal === 16 || coreTotal === 17) {
    weeks = 8; bonus = 2; baseSessions = 16; // 2개월 16회 (단종)
  } else if (coreTotal === 24 || coreTotal === 25) {
    weeks = 12; bonus = 3; baseSessions = 24; // 3개월 24회
  } else {
    return null; // 대상 아님
  }
  
  if (!p.startDate) return null;
  const todayMs = new Date().setHours(0,0,0,0);
  const todayStr = toYMD(new Date());
  
  // 도전 기준일 = 첫 출석일 (sessionDates의 가장 이른 날짜).
  // 출석 0회면 수강권 시작일을 임시 기준으로 함 (시작 전 / 막 시작 회원 표시용).
  const sortedDates = [...(p.sessionDates || [])].sort();
  const firstAttendDate = sortedDates[0] || null;
  const challengeStartYMD = firstAttendDate || p.startDate;
  const challengeStartMs = fromYMD(challengeStartYMD).getTime();
  
  // 도전 종료일 = 첫 출석일부터 "와야 하는 화·목"을 정규 회수(8/16/24)만큼 센 마지막 날
  //   공휴일·휴강·홀딩으로 면제된 날은 세지 않으므로 그만큼만 정확히 뒤로 밀림
  //   (예전: 면제 1회당 7일씩 연장 → 홀딩 2주면 5주가 늘어나서, 회수를 다 채운 뒤의 결석까지 판정에 들어가던 버그)
  let challengeEndYMD = null;
  {
    let cnt = 0;
    let cur = fromYMD(challengeStartYMD);
    for (let guard = 0; guard < 800; guard++) {
      const w = cur.getDay();
      const y = toYMD(cur);
      if ((w === 2 || w === 4) && !isExemptDay(y, p, closedDays, fixedSlots)) {
        cnt++;
        if (cnt >= baseSessions) { challengeEndYMD = y; break; }
      }
      cur = addDays(cur, 1);
    }
    if (!challengeEndYMD) challengeEndYMD = toYMD(addDays(fromYMD(challengeStartYMD), weeks * 7 - 1));
  }
  const challengeEndMs = fromYMD(challengeEndYMD).getTime();
  
  // 아직 첫 출석 전(=수강권 시작도 안 했거나, 시작했지만 한 번도 안 옴)
  const startMs = fromYMD(p.startDate).getTime();
  if (todayMs < startMs) {
    return { eligible: true, notStarted: true, weeks, bonus, challengeEndYMD };
  }
  // 시작은 했는데 출석이 0회면 — 도전은 첫 출석부터 시작이라 아직 트래커 표시 X
  if (!firstAttendDate) {
    return { eligible: true, notStarted: true, weeks, bonus };
  }
  
  // 도전 기간 내의 모든 화·목 날짜 (첫 출석일부터)
  const allTueThu = tueThuDatesBetween(challengeStartYMD, challengeEndYMD);
  // 면제일 제외 → 진짜 와야 할 슬롯 후보
  const validSlots = allTueThu.filter(d => !isExemptDay(d, p, closedDays, fixedSlots));
  
  // 출석한 날짜
  const attendedSet = new Set(sortedDates);
  
  // 결석 검증: validSlots 중 "어제까지" 지나간 날 중 출석 안 한 날 + "취소 확정"한 날(오늘 포함)
  // ⭐ 오늘 슬롯은 기본적으로 결석 판정 제외 — 수업이 아직 안 끝났을 수 있으므로
  //    단, 명시적으로 취소(cancelled_advance 등)한 날은 오늘이어도 결석 확정
  const yesterdayStr = toYMD(addDays(new Date(), -1));
  const cancelledSet = cancelledDates instanceof Set ? cancelledDates : new Set();
  const missedDays = validSlots.filter(d => {
    // 취소 확정한 날 → 무조건 결석 (오늘이어도)
    if (cancelledSet.has(d)) return true;
    // 어제까지 지나간 날 중 출석 안 한 날 → 결석
    if (d <= yesterdayStr && !attendedSet.has(d)) return true;
    return false;
  });
  
  // requiredDays = 정규 회수 (8 / 16 / 24) — 체험 보너스(+1)는 보너스로 두고 도전 기준은 base
  const requiredCount = baseSessions;
  // 취소(당일취소 포함)된 날은 실제 출석에서 제외
  const attendedCount = sortedDates.filter(d => !cancelledSet.has(d)).length;
  const remaining = Math.max(0, requiredCount - attendedCount);
  
  // ⭐ 메꿈 처리: 화/목이 아닌 다른 요일(예: 월요일반)에 도전 기간 안에서 추가로 출석한 날이 있으면
  //    화/목 결석을 그 날로 메꿔서 인정 — 소선요가가 화·목 2일 운영에서 월·화·목 3일 운영으로 바뀌면서 추가됨
  const validSlotSet = new Set(validSlots);
  // ⚠️ 메꿈은 화·목이 아닌 다른 요일(월요일반 등) 출석만 인정
  //    화·목에 출석한 날은 그 자체로 출석이지, 다른 결석을 메꾸는 용도가 아님
  const makeupPool = [...new Set(sortedDates)].filter(d => {
    if (cancelledSet.has(d) || d < challengeStartYMD || d > challengeEndYMD || validSlotSet.has(d)) return false;
    const dw = fromYMD(d).getDay();
    if (dw === 2 || dw === 4) return false;
    // 그날 실제 소그룹 수업 출석 기록이 있어야 메꿈 인정 (sessions 정보가 있을 때)
    if (groupAttendDates instanceof Set && !groupAttendDates.has(d)) return false;
    return true;
  }).sort();
  const makeupPairs = [];
  const unresolvedMissedDays = [];
  const poolLeft = [...makeupPool];
  missedDays.forEach(md => {
    if (poolLeft.length > 0) {
      makeupPairs.push({ missed: md, makeup: poolLeft.shift() });
    } else {
      unresolvedMissedDays.push(md);
    }
  });
  const makeupUsedSet = new Set(makeupPairs.map(mp => mp.makeup));
  const makeupCoveredSet = new Set(makeupPairs.map(mp => mp.missed));

  const buildSlots = () => {
    const challengeSlots = tueThuDatesBetween(challengeStartYMD, challengeEndYMD).map(d => {
      const dow = fromYMD(d).getDay() === 2 ? '화' : '목';
      let st;
      // ⭐ 실제 출석 기록이 있으면 그게 최우선 — 홀딩/휴무일 설정과 상관없이 실제로 온 건 온 거임
      if (attendedSet.has(d) && !cancelledSet.has(d)) st = 'attended';
      else if (p.holdStart && p.holdEnd && d >= p.holdStart && d <= p.holdEnd) st = 'hold';
      else if (isExemptDay(d, p, closedDays, fixedSlots)) st = 'exempt';
      else if (cancelledSet.has(d)) st = makeupCoveredSet.has(d) ? 'missed_covered' : 'missed';   // 취소 먼저 (당일취소 차감도 결석)
      else if (d <= yesterdayStr) st = makeupCoveredSet.has(d) ? 'missed_covered' : 'missed';
      else st = 'future';
      return { date: d, dow, status: st };
    });
    // 메꿈으로 쓰인 날(주로 월요일) — 별도 슬롯으로 추가해서 달력에 표시
    const makeupSlots = makeupPairs.map(mp => ({
      date: mp.makeup,
      dow: WEEK_KR[fromYMD(mp.makeup).getDay()],
      status: 'makeup',
      forMissed: mp.missed,
    }));
    const extraSlots = sortedDates
      .filter(d => d > challengeEndYMD && !cancelledSet.has(d))
      .map(d => ({ date: d, dow: fromYMD(d).getDay() === 2 ? '화' : '목', status: 'extra' }));
    return [...challengeSlots, ...makeupSlots, ...extraSlots];
  };
  const slots = buildSlots();
  
  // 도전 기간 종료 후 판정 — 결석 0회(메꿈 반영) + 회수 달성 필요
  if (todayMs > challengeEndMs) {
    const achieved = unresolvedMissedDays.length === 0 && attendedCount >= requiredCount;
    return {
      eligible: true,
      completed: true,
      achieved,
      weeks, bonus,
      challengeEndYMD,
      requiredDays: requiredCount,
      attendedDays: attendedCount,
      missedDays: unresolvedMissedDays, rawMissedDays: missedDays, makeupPairs, slots,
      message: achieved
        ? (makeupPairs.length > 0 ? `${requiredCount}회 출석 완주 (월요일 등 ${makeupPairs.length}회 메꿈)` : `${requiredCount}회 출석 완주`)
        : (unresolvedMissedDays.length > 0
            ? `${unresolvedMissedDays.length}회 결석으로 미달`
            : `${requiredCount}회 미달 (${attendedCount}회 출석)`),
    };
  }

  // 진행 중 — 이미 결석(지나간 화/목 중 안 온 날, 메꿈 반영)이 있으면 탈락 확정
  if (unresolvedMissedDays.length > 0) {
    return {
      eligible: true,
      completed: false,
      achieved: false,
      challenging: false,
      expired: true,
      weeks, bonus,
      challengeEndYMD,
      requiredDays: requiredCount,
      attendedDays: attendedCount,
      missedDays: unresolvedMissedDays, rawMissedDays: missedDays, makeupPairs, slots,
      message: `${unresolvedMissedDays.length}회 결석으로 대상 제외`,
    };
  }

  // 도전 중 — 아직 결석 없음(메꿈 반영)
  // 조기 완주: 결석 0 + 회수 달성 → 기간 종료 전이라도 완주 처리
  if (unresolvedMissedDays.length === 0 && attendedCount >= requiredCount) {
    return {
      eligible: true,
      completed: true,
      achieved: true,
      challenging: false,
      weeks, bonus,
      challengeEndYMD,
      requiredDays: requiredCount,
      attendedDays: attendedCount,
      remaining: 0,
      missedDays: unresolvedMissedDays, rawMissedDays: missedDays, makeupPairs, slots,
      message: makeupPairs.length > 0 ? `${weeks}주 빠짐없이 완주 (메꿈 ${makeupPairs.length}회 포함)` : `${weeks}주 빠짐없이 완주`,
    };
  }
  return {
    eligible: true,
    completed: false,
    achieved: false,
    challenging: true,
    weeks, bonus,
    challengeEndYMD,
    requiredDays: requiredCount,
    attendedDays: attendedCount,
    remaining,
    missedDays: unresolvedMissedDays, rawMissedDays: missedDays, makeupPairs, slots,
    message: remaining > 0 
      ? `남은 ${remaining}회 빠짐없이`
      : `완주 직전`,
  };
}

// 회원의 활성 수강권 중 리듬 수련 상태
function memberRhythmStatus(member, closedDays = []) {
  if (!member?.passes) return null;
  // 소그룹 활성 수강권만 (개인레슨은 대상 X)
  const active = member.passes.find(p => !p.archived && p.category === 'group' && p.totalSessions);
  if (!active) return null;
  return rhythmStatus(active, closedDays, null, member.fixedSlots);
}

// sessions에서 회원이 실제로 "소그룹 수업"에 출석한 날짜 Set
// (리듬 수련 메꿈은 소그룹 수업 출석만 인정 — 개인레슨·잘못 차감된 날은 제외)
function getGroupAttendDates(sessions, memberId) {
  const set = new Set();
  if (!sessions || !memberId) return set;
  Object.entries(sessions).forEach(([key, sess]) => {
    const date = key.split('_')[0];
    const part = (sess?.participants || []).find(x => x.memberId === memberId);
    if (!part || part.cancelled) return;
    if (['cancelled_advance', 'cancelled_sameday', 'cancelled_by_teacher', 'no_show', 'reserved'].includes(part.status)) return;
    if (sess.category === 'private' || part.classType === '개인') return;
    set.add(date);
  });
  return set;
}

// sessions에서 특정 회원+패스의 "취소 확정" 날짜 Set 추출
// (cancelled_advance / cancelled_sameday / cancelled 상태인 participant의 날짜)
// rhythmStatus에 넘기면 — 취소한 날은 오늘이어도 결석으로 카운트됨
function getCancelledDatesForPass(sessions, memberId, passId) {
  if (!sessions || !memberId) return new Set();
  const cancelledDates = new Set();
  const attendedDates = new Set();

  Object.entries(sessions).forEach(([key, s]) => {
    const date = key.split('_')[0];
    (s?.participants || []).forEach(p => {
      if (p.memberId !== memberId) return;
      if (passId && p.passId !== passId) return;
      // 출석한 날짜 수집
      if (p.status === 'attended' && !p.cancelled) attendedDates.add(date);
      // 취소된 날짜 수집
      // 노쇼도 결석 (회차는 차감되지만 리듬 수련에선 출석 아님)
      if (p.status === 'cancelled_advance' || p.status === 'cancelled_sameday' || p.status === 'cancelled_by_teacher' || p.status === 'no_show' || p.cancelled) {
        cancelledDates.add(date);
      }
    });
  });

  // 같은 날 다른 시간에 출석한 경우 취소 무시 (시간대 변경 케이스)
  attendedDates.forEach(d => cancelledDates.delete(d));

  return cancelledDates;
}

/* =========================================================
   Anthropic API
   ========================================================= */
// 이미지를 base64로 변환하면서 자동 압축 (큰 사진을 1568px로 리사이즈, JPEG 80%)
// → fetch body 크기 줄여서 "string did not match the expected pattern" 에러 회피
async function fileToCompressedBase64(file, maxDim = 1280, quality = 0.75) {
  // 이미지 로드 - createImageBitmap 사용해서 EXIF orientation 자동 보정
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch (e) {
    // createImageBitmap 미지원 환경 → 폴백
    const dataUrl = await new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(r.result);
      r.onerror = () => rej(new Error('파일 읽기 실패'));
      r.readAsDataURL(file);
    });
    bitmap = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error('이미지 디코드 실패'));
      i.src = dataUrl;
    });
  }
  // 리사이즈 비율 계산
  const w0 = bitmap.width, h0 = bitmap.height;
  const ratio = Math.min(1, maxDim / Math.max(w0, h0));
  const w = Math.round(w0 * ratio);
  const h = Math.round(h0 * ratio);
  // canvas로 압축
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bitmap, 0, 0, w, h);
  // JPEG로 인코딩 (PNG보다 훨씬 작음)
  const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
  // base64만 추출 + 정리
  const raw = compressedDataUrl.split(',')[1] || '';
  const clean = raw.replace(/[\r\n\s]/g, '');
  // bitmap 메모리 해제
  if (bitmap.close) bitmap.close();
  return { data: clean, media_type: 'image/jpeg' };
}

async function callClaude(messages, system, modelOverride) {
  const body = { 
    model: modelOverride || 'claude-sonnet-4-5', 
    max_tokens: 4096, 
    messages,
  };
  if (system) body.system = system;
  
  // body 직렬화 단계
  let bodyStr;
  try {
    bodyStr = JSON.stringify(body);
  } catch (e) {
    throw new Error(`JSON.stringify 실패: ${e.message}`);
  }
  
  const sizeMB = (bodyStr.length / 1024 / 1024).toFixed(2);
  
  // fetch 호출
  let res;
  try {
    res = await fetch('/api/claude', {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json; charset=utf-8',
        'Accept': 'application/json',
      },
      body: bodyStr,
      cache: 'no-store',
    });
  } catch (e) {
    throw new Error(`fetch 실패 (body ${sizeMB}MB): ${e.message}`);
  }
  
  // 응답 파싱
  let data;
  try {
    data = await res.json();
  } catch (e) {
    throw new Error(`응답 파싱 실패 (status ${res.status}, body ${sizeMB}MB): ${e.message}`);
  }
  
  // 에러 응답 처리
  if (!res.ok || data.error) {
    let errMsg = data.error || data.detail || `API 에러 (${res.status})`;
    if (data.detail && typeof data.detail === 'object') {
      errMsg += ' [' + JSON.stringify(data.detail) + ']';
    }
    if (data.imageInfo) {
      errMsg += ' [imgs: ' + JSON.stringify(data.imageInfo) + ']';
    }
    if (data.anthropicStatus) {
      errMsg += ' [Anthropic ' + data.anthropicStatus + ']';
    }
    errMsg += ` (body ${sizeMB}MB)`;
    throw new Error(errMsg);
  }
  return (data.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n');
}

function tryParseJSON(text) {
  let t = text.replace(/```json|```/g, '').trim();
  const s = t.indexOf('{');
  const e = t.lastIndexOf('}');
  if (s >= 0 && e > s) t = t.slice(s, e + 1);
  try { return JSON.parse(t); } catch { return null; }
}

/* =========================================================
   Shared UI
   ========================================================= */
function Button({ children, variant = 'primary', size = 'md', onClick, disabled, className = '', type = 'button', icon: Icon }) {
  const base = 'inline-flex items-center justify-center gap-1.5 font-medium transition-all rounded-lg border';
  const sizes = { sm: 'px-2.5 py-1 text-xs', md: 'px-3.5 py-2 text-sm', lg: 'px-4 py-2.5 text-sm' };
  const variants = {
    primary: 'text-white border-transparent',
    soft: '', ghost: 'border-transparent',
    danger: 'text-white border-transparent',
    accent: 'text-white border-transparent',
  };
  const style = variant === 'primary'
    ? { backgroundColor: theme.accent, color: '#FFFFFF' }
    : variant === 'accent'
    ? { backgroundColor: theme.accent2, color: '#FFFFFF' }
    : variant === 'soft'
    ? { backgroundColor: theme.cardAlt, color: theme.ink, borderColor: theme.line }
    : variant === 'danger'
    ? { backgroundColor: theme.danger, color: '#FFFFFF' }
    : { color: theme.inkSoft };
  return (
    <button type={type} disabled={disabled} onClick={onClick}
      className={`${base} ${sizes[size]} ${variants[variant]} ${className} ${disabled ? 'opacity-50 cursor-not-allowed' : 'hover:opacity-90 active:scale-95'}`}
      style={style}>
      {Icon && <Icon size={size === 'sm' ? 13 : 15} />}
      {children}
    </button>
  );
}

function Field({ label, children, hint }) {
  return (
    <label className="block">
      <div className="text-xs font-medium mb-1" style={{ color: theme.inkSoft }}>{label}</div>
      {children}
      {hint && <div className="text-[11px] mt-1" style={{ color: theme.inkMute }}>{hint}</div>}
    </label>
  );
}

function Input(props) {
  return (
    <input {...props}
      className={`w-full px-3 py-2 text-sm rounded-lg outline-none focus:ring-2 ${props.className || ''}`}
      style={{
        backgroundColor: theme.card, color: theme.ink,
        border: `1px solid ${theme.line}`,
        '--tw-ring-color': theme.accent + '55',
        ...(props.style || {}),
      }} />
  );
}

function TextArea(props) {
  return (
    <textarea {...props}
      className={`w-full px-3 py-2 text-sm rounded-lg outline-none focus:ring-2 ${props.className || ''}`}
      style={{
        backgroundColor: theme.card, color: theme.ink,
        border: `1px solid ${theme.line}`,
        minHeight: 90, resize: 'vertical',
        '--tw-ring-color': theme.accent + '55',
      }} />
  );
}

function Select({ value, onChange, options, placeholder }) {
  return (
    <select value={value || ''} onChange={onChange}
      className="w-full px-3 py-2 text-sm rounded-lg outline-none focus:ring-2"
      style={{
        backgroundColor: theme.card, color: theme.ink,
        border: `1px solid ${theme.line}`,
        '--tw-ring-color': theme.accent + '55',
      }}>
      {placeholder && <option value="">{placeholder}</option>}
      {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

function Modal({ open, onClose, title, children, maxWidth = 'max-w-lg' }) {
  useEffect(() => {
    if (open) document.body.style.overflow = 'hidden';
    else document.body.style.overflow = '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);
  
  // 🔙 안드로이드 뒤로가기 처리 (전역 스택 사용)
  useEffect(() => {
    if (!open) return;
    const id = sosunBackStack.push(onClose);
    return () => sosunBackStack.remove(id);
  }, [open]);
  
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      style={{ backgroundColor: '#1F2A22CC', backdropFilter: 'blur(4px)' }}
      onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()}
        className={`w-full ${maxWidth} rounded-t-2xl sm:rounded-2xl overflow-hidden shadow-2xl max-h-[92vh] flex flex-col`}
        style={{ backgroundColor: theme.card }}>
        <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: theme.line }}>
          <div className="font-bold text-[15px]" style={{ color: theme.ink, fontFamily: theme.sans }}>{title}</div>
          <button onClick={onClose} className="p-1 rounded-md" style={{ color: theme.inkSoft }}>
            <X size={18} />
          </button>
        </div>
        <div className="overflow-y-auto p-4" style={{ color: theme.ink }}>
          {children}
        </div>
      </div>
    </div>
  );
}

function Chip({ children, tone = 'neutral', size = 'md' }) {
  const tones = {
    neutral: { bg: theme.cardAlt, fg: theme.ink, bd: theme.line },
    peach: { bg: '#F3DCC4', fg: '#5E3A20', bd: '#D4A876' },
    success: { bg: theme.successBg, fg: theme.success, bd: '#A5B69B' },
    warn: { bg: theme.warnBg, fg: '#5E4520', bd: '#C8A366' },
    danger: { bg: theme.dangerBg, fg: theme.danger, bd: '#D19B91' },
    accent: { bg: theme.accentSoft, fg: theme.accent, bd: '#B7C5AB' },
    terra: { bg: '#F3DCD0', fg: theme.accent2, bd: '#D4A28C' },
    gold: { bg: 'linear-gradient(135deg, #F5E5A8 0%, #E5C870 100%)', fg: '#6B5410', bd: '#C9A961' },
    goldSoft: { bg: '#F5EBC8', fg: '#6B5410', bd: '#C9A961' },
  };
  const t = tones[tone] || tones.neutral;
  const sz = size === 'sm' ? 'text-[10px] px-1.5 py-0.5' : 'text-[11px] px-2 py-0.5';
  const bgStyle = t.bg.startsWith('linear-gradient') 
    ? { backgroundImage: t.bg } 
    : { backgroundColor: t.bg };
  return (
    <span className={`${sz} rounded-full font-medium inline-flex items-center gap-1`}
      style={{ ...bgStyle, color: t.fg, border: `1px solid ${t.bd}`, whiteSpace: 'nowrap' }}>
      {children}
    </span>
  );
}

function EmptyState({ icon: Icon, title, hint }) {
  return (
    <div className="text-center py-10" style={{ color: theme.inkMute }}>
      {Icon && <Icon size={32} className="mx-auto mb-2 opacity-60" />}
      <div className="text-sm font-medium" style={{ color: theme.inkSoft }}>{title}</div>
      {hint && <div className="text-xs mt-1">{hint}</div>}
    </div>
  );
}

function Toast({ msg, onDone }) {
  useEffect(() => {
    if (msg) { 
      // 긴 메시지(에러 진단)는 8초, 짧은 건 2.4초
      const duration = msg.length > 60 ? 12000 : 2400;
      const t = setTimeout(onDone, duration); 
      return () => clearTimeout(t); 
    }
  }, [msg, onDone]);
  if (!msg) return null;
  const isLong = msg.length > 60;
  return (
    <div className="fixed left-1/2 -translate-x-1/2 z-[100]" style={{ bottom: 32, maxWidth: '92vw' }}>
      <div className={isLong ? "px-4 py-3 rounded-2xl text-xs shadow-lg" : "px-4 py-2 rounded-full text-sm shadow-lg"}
        style={{ backgroundColor: theme.ink, color: theme.card, wordBreak: 'break-all', whiteSpace: 'pre-wrap', maxHeight: '40vh', overflow: 'auto' }}
        onClick={onDone}>
        {msg}
      </div>
    </div>
  );
}

function Section({ title, items, color, bullet = '·' }) {
  return (
    <div>
      <div className="text-[11px] font-semibold mb-1" style={{ color }}>{title}</div>
      <ul className="space-y-1">
        {items.map((o, i) => (
          <li key={`${i}-${typeof o === 'string' ? o.slice(0, 20) : ''}`} className="text-[13px] flex gap-2" style={{ color: theme.ink }}>
            <span style={{ color }}>{bullet}</span><span>{o}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* =========================================================
   Header — 소선요가 with 素禪 · So-Seon
   ========================================================= */
function Header({ tab, setTab, onOpenSettings, onRefresh, refreshing }) {
  const tabs = [
    { id: 'schedule', label: '일정', icon: Calendar },
    { id: 'members', label: '회원', icon: Users },
    { id: 'trials', label: '체험', icon: UserPlus },
    { id: 'manage', label: '관리', icon: MessageSquare },
    { id: 'classlog', label: '수업 기록', icon: ClipboardList },
    { id: 'stats', label: '통계', icon: TrendingUp },
  ];
  return (
    <div className="sticky top-0 z-40" style={{ backgroundColor: theme.bg, borderBottom: `1px solid ${theme.line}` }}>
      <div className="px-4 pt-3 pb-2 flex items-center justify-between">
        <div className="flex items-baseline gap-3">
          <div onClick={() => setTab('home')} style={{
            fontFamily: theme.serif,
            fontSize: 30, color: theme.ink,
            letterSpacing: '-0.02em', lineHeight: 1,
            cursor: 'pointer',
          }}>
            소선요가
            <span style={{ fontFamily: 'system-ui, sans-serif', fontSize: 10, fontWeight: 500, color: '#9A9A8E', marginLeft: 6, letterSpacing: 0 }}>v154</span>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {/* 새로고침 버튼 */}
          <button onClick={onRefresh} disabled={refreshing}
            className="p-1.5 rounded-lg transition-colors"
            style={{ color: theme.inkSoft, opacity: refreshing ? 0.5 : 1, cursor: refreshing ? 'wait' : 'pointer' }}
            aria-label="새로고침">
            <RefreshCw size={18} style={{
              animation: refreshing ? 'sosun-spin 0.8s linear infinite' : 'none',
            }} />
          </button>
          <button onClick={onOpenSettings}
            className="p-1.5 rounded-lg transition-colors"
            style={{ color: theme.inkSoft }}
            aria-label="설정">
            <Settings size={18} />
          </button>
        </div>
      </div>
      <div className="flex gap-1 px-2 pt-1 pb-2 overflow-x-auto no-scrollbar">
        {tabs.map(t => {
          const active = tab === t.id;
          const Icon = t.icon;
          return (
            <button key={t.id} onClick={() => setTab(t.id)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[13px] whitespace-nowrap transition-all"
              style={{
                backgroundColor: active ? theme.accent : 'transparent',
                color: active ? theme.card : theme.inkSoft,
                border: active ? 'none' : `1px solid ${theme.line}`,
                fontWeight: active ? 600 : 500,
              }}>
              <Icon size={14} />{t.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* =========================================================
   SMS helper — opens native SMS app + copy
   ========================================================= */
function openSMS(phone, body) {
  const cleaned = (phone || '').replace(/[^0-9]/g, '');
  const encoded = encodeURIComponent(body);
  // iOS prefers sms:&body= ; Android prefers sms:?body=
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const sep = isIOS ? '&' : '?';
  const url = cleaned
    ? `sms:${cleaned}${sep}body=${encoded}`
    : `sms:${sep}body=${encoded}`;
  window.location.href = url;
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function SMSDialog({ open, onClose, phone, name, template, onConfirmed }) {
  const [copied, setCopied] = useState(false);
  const [step, setStep] = useState('compose'); // compose | confirm
  useEffect(() => {
    if (open) setStep('compose');
  }, [open]);
  if (!open || !template) return null;
  const fullBody = template.body;
  return (
    <Modal open={open} onClose={onClose} title={template.title} maxWidth="max-w-md">
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-sm">
          <Phone size={14} style={{ color: theme.accent }} />
          <span className="font-medium" style={{ color: theme.ink }}>{name || '이름 없음'}</span>
          {phone && <span style={{ color: theme.inkMute }}>· {phone}</span>}
        </div>

        {step === 'compose' && (
          <>
            <div className="p-3 rounded-2xl text-[13px] whitespace-pre-wrap"
              style={{ backgroundColor: theme.cardAlt, color: theme.ink, border: `1px solid ${theme.lineLight}` }}>
              {fullBody}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={async () => {
                  const ok = await copyText(fullBody);
                  if (ok) { setCopied(true); setTimeout(() => setCopied(false), 1500); }
                }}
                className="py-2.5 rounded-lg text-sm font-medium flex items-center justify-center gap-1.5"
                style={{
                  backgroundColor: theme.cardAlt, color: theme.ink,
                  border: `1px solid ${theme.line}`,
                }}>
                <Copy size={14} /> {copied ? '복사됨' : '내용 복사'}
              </button>
              <button onClick={() => {
                  openSMS(phone, fullBody);
                  setStep('confirm');
                }}
                className="py-2.5 rounded-lg text-sm font-medium flex items-center justify-center gap-1.5"
                style={{ backgroundColor: theme.accent, color: '#FFF' }}>
                <MessageSquare size={14} /> 문자 앱 열기
              </button>
            </div>
            <div className="text-[11px] text-center" style={{ color: theme.inkMute }}>
              문자는 기기의 기본 문자 앱에서 발송됩니다
            </div>
          </>
        )}

        {step === 'confirm' && (
          <>
            <div className="p-3 rounded-2xl text-center" style={{ backgroundColor: theme.highlight }}>
              <div className="text-sm font-bold mb-1" style={{ color: theme.ink }}>
                {name || '이 회원'}님께 문자를 보내셨나요?
              </div>
              <div className="text-[11px]" style={{ color: theme.inkSoft }}>
                보냈다고 체크하면 오늘 알림에서 사라져요
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => { setStep('compose'); }}
                className="py-2.5 rounded-lg text-sm font-medium"
                style={{ backgroundColor: theme.cardAlt, color: theme.ink, border: `1px solid ${theme.line}` }}>
                아직 안 보냈어요
              </button>
              <button onClick={() => {
                  onConfirmed && onConfirmed();
                  onClose();
                }}
                className="py-2.5 rounded-lg text-sm font-medium flex items-center justify-center gap-1.5"
                style={{ backgroundColor: theme.accent, color: '#FFF' }}>
                <Check size={14} /> 보냈어요
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

/* =========================================================
   Home Dashboard — today's tasks with dismiss
   ========================================================= */
// 📊 정원현황 시트 - 시간대별 고정 회원 목록을 보여주는 하단 시트
function CapacitySheet({ time, allTimes, capacityStatus, capacity, onClose, onChangeTime, members = [], onAddFixed, onRemoveFixed }) {
  // ➕ 고정 회원 추가 피커 상태 (null이면 닫힘, 2=화 / 4=목)
  const [pickerDow, setPickerDow] = useState(null);
  const [pickerSearch, setPickerSearch] = useState('');
  const [bothDays, setBothDays] = useState(false);
  const [busy, setBusy] = useState(false);

  // 🔙 안드로이드 뒤로가기 처리 (전역 스택 사용) — 피커가 열려있으면 피커만 닫기
  const pickerRef = useRef(null);
  pickerRef.current = pickerDow;
  useEffect(() => {
    const id = sosunBackStack.push(() => {
      if (pickerRef.current !== null) { setPickerDow(null); return; }
      onClose();
    });
    return () => sosunBackStack.remove(id);
  }, []);
  
  const data = capacityStatus.find(c => c.time === time);
  if (!data) return null;
  
  const todayStr = toYMD(new Date());

  // 추가 가능한 회원: 활성 소그룹 수강권 보유 + 해당 요일·시간에 아직 고정 아님
  const hasValidGroupPass = (m) => (m.passes || []).some(p => {
    if (p.archived || !p.startDate || !p.expiryDate) return false;
    if (p.category !== 'group') return false;
    if (p.expiryDate < todayStr) return false;
    const trueUsed = (p.sessionDates || []).filter(d => d <= todayStr).length;
    return trueUsed < (p.totalSessions || 0);
  });
  const isFixedAt = (m, dow) => (m.fixedSlots || []).some(fs => fs.dow === dow && fs.time === time);
  const candidates = pickerDow === null ? [] : members
    .filter(m => !isFixedAt(m, pickerDow) && hasValidGroupPass(m))
    .filter(m => !pickerSearch.trim() || (m.name || '').includes(pickerSearch.trim()))
    .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ko'));
  const otherDow = pickerDow === 2 ? 4 : 2;

  const openPicker = (dow) => { setPickerDow(dow); setPickerSearch(''); setBothDays(false); };
  const handlePick = async (m) => {
    if (busy || !onAddFixed) return;
    const dows = [pickerDow];
    if (bothDays && !isFixedAt(m, otherDow)) dows.push(otherDow);
    setBusy(true);
    try { await onAddFixed(m.id, dows, time); setPickerDow(null); }
    finally { setBusy(false); }
  };
  const handleRemove = async (m, dow) => {
    if (!onRemoveFixed) return;
    if (!confirm(`${m.name}님을 ${WEEK_KR[dow]}요일 ${time} 고정에서 뺄까요?\n(지난 출석 기록은 그대로 유지돼요)`)) return;
    await onRemoveFixed(m.id, dow, time);
  };
  
  // 회원 한 명을 행으로 렌더링
  const renderRow = (dow) => (entry) => {
    const m = entry.member;
    const p = entry.pass;
    const since = p?.startDate || '';
    const isUpcoming = since > todayStr;
    const total = p?.totalSessions || 0;
    // 진짜 출석 회수 (오늘 이전 sessionDates만 카운트, 미래 예약 제외)
    const trueUsed = (p?.sessionDates || []).filter(d => d <= todayStr).length;
    const remaining = Math.max(0, total - trueUsed);
    return (
      <div key={m.id} className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl"
        style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}` }}>
        <div className="flex-1 min-w-0">
          <div className="text-[13px] font-semibold" style={{ color: theme.ink }}>
            {m.name}
          </div>
          <div className="text-[10px] mt-0.5" style={{ color: theme.inkMute, fontFamily: theme.serif, fontStyle: 'italic' }}>
            since {since.replace(/-/g, '.')}
          </div>
        </div>
        {isUpcoming ? (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold"
            style={{ backgroundColor: 'rgba(212,181,116,0.18)', color: '#8A6418' }}>
            시작 예정
          </span>
        ) : (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold"
            style={{ 
              backgroundColor: remaining <= 2 ? 'rgba(184,84,80,0.10)' : 'rgba(44,74,59,0.08)', 
              color: remaining <= 2 ? '#B85450' : theme.accent,
            }}>
            {remaining}회 남음
          </span>
        )}
        {onRemoveFixed && (
          <button onClick={() => handleRemove(m, dow)}
            aria-label={`${m.name} 고정 해제`}
            className="w-7 h-7 -mr-1 flex items-center justify-center rounded-full"
            style={{ color: theme.inkMute }}>
            <X size={14} />
          </button>
        )}
      </div>
    );
  };
  
  // 빈 슬롯 placeholder
  const emptySlot = (count, dow) => Array(Math.max(0, capacity - count)).fill(0).map((_, i) => (
    <button key={`empty-${i}`} onClick={() => openPicker(dow)}
      className="w-full flex items-center justify-center gap-1 px-3 py-2.5 rounded-xl active:opacity-70"
      style={{ 
        backgroundColor: 'transparent', 
        border: `1px dashed ${theme.line}`,
        color: theme.inkMute,
        fontSize: 11,
      }}>
      <Plus size={12} />
      <span style={{ fontStyle: 'italic', fontFamily: theme.serif }}>비어있음 · 회원 추가</span>
    </button>
  ));
  // 정원이 다 찬 경우에도 추가할 수 있도록 작은 버튼
  const overflowAdd = (count, dow) => count >= capacity && (
    <button onClick={() => openPicker(dow)}
      className="w-full flex items-center justify-center gap-1 py-2 rounded-xl text-[11px]"
      style={{ border: `1px dashed ${theme.line}`, color: theme.inkMute }}>
      <Plus size={12} /> 정원 초과로 추가
    </button>
  );
  
  return (
    <div onClick={onClose} 
      className="fixed inset-0 z-50 flex items-end"
      style={{ backgroundColor: 'rgba(0,0,0,0.4)' }}>
      <div onClick={(e) => e.stopPropagation()}
        className="w-full"
        style={{ 
          backgroundColor: theme.bg, 
          borderRadius: '20px 20px 0 0',
          padding: '14px 18px 24px',
          maxHeight: '88vh',
          overflowY: 'auto',
        }}>
        {/* 핸들 */}
        <div className="mx-auto mb-3" style={{ width: 36, height: 4, background: '#C8C7BA', borderRadius: 2 }}></div>
        
        {/* 타이틀 */}
        <div className="flex items-baseline justify-between mb-3">
          <div style={{ fontFamily: theme.serif, fontSize: 22, fontWeight: 500, color: theme.ink }}>
            고정 회원
          </div>
          <div className="text-[11px]" style={{ color: theme.inkSoft }}>
            화 <strong style={{ color: theme.ink }}>{data.tueCount}</strong>명
            <span className="mx-1.5" style={{ color: theme.inkMute }}>·</span>
            목 <strong style={{ color: theme.ink }}>{data.thuCount}</strong>명
          </div>
        </div>
        
        {/* 시간대 탭 */}
        {allTimes.length > 1 && (
          <div className="flex gap-1 p-1 rounded-xl mb-3"
            style={{ backgroundColor: theme.cardAlt2 || '#F5F4EC' }}>
            {allTimes.map(t => {
              const active = t === time;
              return (
                <button key={t}
                  onClick={() => onChangeTime(t)}
                  className="flex-1 py-2 rounded-lg text-[12px] font-semibold transition-all"
                  style={{
                    backgroundColor: active ? theme.card : 'transparent',
                    color: active ? theme.ink : theme.inkMute,
                    boxShadow: active ? '0 1px 3px rgba(0,0,0,0.06)' : 'none',
                  }}>
                  {t}
                </button>
              );
            })}
          </div>
        )}
        
        {/* 화요일 섹션 */}
        <div className="mb-3.5">
          <div className="text-[10px] font-bold mb-1.5 px-1" 
            style={{ color: theme.inkMute, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
            화요일 · {data.tueCount}/{capacity}
          </div>
          <div className="flex flex-col gap-1.5">
            {data.tueMembers.map(renderRow(2))}
            {emptySlot(data.tueCount, 2)}
            {overflowAdd(data.tueCount, 2)}
          </div>
        </div>
        
        {/* 목요일 섹션 */}
        <div className="mb-3">
          <div className="text-[10px] font-bold mb-1.5 px-1" 
            style={{ color: theme.inkMute, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
            목요일 · {data.thuCount}/{capacity}
          </div>
          <div className="flex flex-col gap-1.5">
            {data.thuMembers.map(renderRow(4))}
            {emptySlot(data.thuCount, 4)}
            {overflowAdd(data.thuCount, 4)}
          </div>
        </div>
        
        {/* 닫기 */}
        <button onClick={onClose}
          className="w-full py-3 rounded-xl text-[13px] font-medium mt-2"
          style={{ backgroundColor: 'transparent', border: `1px solid ${theme.line}`, color: theme.inkSoft }}>
          닫기
        </button>
      </div>

      {/* ➕ 고정 회원 추가 피커 */}
      {pickerDow !== null && (
        <div onClick={(e) => { e.stopPropagation(); setPickerDow(null); }}
          className="fixed inset-0 z-[60] flex items-end"
          style={{ backgroundColor: 'rgba(0,0,0,0.35)' }}>
          <div onClick={(e) => e.stopPropagation()}
            className="w-full flex flex-col"
            style={{ backgroundColor: theme.bg, borderRadius: '20px 20px 0 0', padding: '14px 18px 20px', maxHeight: '80vh' }}>
            <div className="mx-auto mb-3" style={{ width: 36, height: 4, background: '#C8C7BA', borderRadius: 2 }}></div>
            <div className="flex items-baseline justify-between mb-3">
              <div style={{ fontFamily: theme.serif, fontSize: 20, fontWeight: 500, color: theme.ink }}>
                {WEEK_KR[pickerDow]}요일 {time} 추가
              </div>
              <button onClick={() => setPickerDow(null)} style={{ color: theme.inkMute }}><X size={18} /></button>
            </div>
            <input value={pickerSearch} onChange={(e) => setPickerSearch(e.target.value)}
              placeholder="이름 검색"
              className="w-full px-3 py-2.5 rounded-xl text-[13px] mb-2 outline-none"
              style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}`, color: theme.ink }} />
            <label className="flex items-center gap-2 px-1 py-1.5 mb-2 text-[12px]" style={{ color: theme.inkSoft }}>
              <input type="checkbox" checked={bothDays} onChange={(e) => setBothDays(e.target.checked)} />
              {WEEK_KR[otherDow]}요일 {time}에도 함께 고정
            </label>
            <div className="flex flex-col gap-1.5 overflow-y-auto" style={{ minHeight: 0 }}>
              {candidates.length === 0 ? (
                <div className="text-center py-8 text-[12px] leading-relaxed" style={{ color: theme.inkMute }}>
                  추가할 수 있는 회원이 없어요<br/>
                  <span className="text-[11px]">활성 소그룹 수강권이 있는 회원만 표시돼요</span>
                </div>
              ) : candidates.map(m => {
                const slots = (m.fixedSlots || []).map(fs => `${WEEK_KR[fs.dow]} ${fs.time}`).join(' · ');
                return (
                  <button key={m.id} disabled={busy} onClick={() => handlePick(m)}
                    className="w-full text-left flex items-center gap-2.5 px-3 py-2.5 rounded-xl active:opacity-70"
                    style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}`, opacity: busy ? 0.5 : 1 }}>
                    <div className="flex-1 min-w-0">
                      <div className="text-[13px] font-semibold" style={{ color: theme.ink }}>{m.name}</div>
                      <div className="text-[10px] mt-0.5 truncate" style={{ color: theme.inkMute }}>
                        {slots ? `현재 고정: ${slots}` : '고정 시간 없음'}
                      </div>
                    </div>
                    <Plus size={16} style={{ color: theme.accent }} />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function HomeView({ members, setMembers, sessions, setSessions, trials, classLog, dashDismiss, setDashDismiss, smsConfirmed = {}, closedDays = [], groupSlots = [], toast, onSendSMS, goto, onOpenSettings }) {
  const todayYMD = toYMD(new Date());
  const dismissedToday = (dashDismiss[todayYMD] || []);
  const [daysSinceBackup, setDaysSinceBackup] = useState(null);

  useEffect(() => {
    (async () => {
      const last = await loadKey(K_LAST_BACKUP, null);
      if (!last) { setDaysSinceBackup(999); return; }
      setDaysSinceBackup(Math.floor((Date.now() - new Date(last).getTime()) / 86400000));
    })();
  }, []);

  // Collect today's alerts
  const alerts = useMemo(() => {
    const list = [];
    members.forEach(m => {
      const pass = activePass(m);
      if (!pass) return;
      const remaining = pass.totalSessions - pass.usedSessions;
      const daysLeft = daysBetween(todayYMD, pass.expiryDate);

      // Expiring soon by sessions (≤2 remaining and still active)
      if (remaining <= 2 && remaining > 0) {
        list.push({
          id: `exp-sess-${m.id}-${pass.id}`,
          kind: 'expiring',
          priority: 1,
          member: m, pass,
          title: `${m.name} · 수강권 ${remaining}회 남음`,
          desc: '수강권 소진 안내 문자',
          template: SMS_TEMPLATES.expiring(m, pass, !!rhythmStatus(pass, closedDays, getCancelledDatesForPass(sessions, m.id, pass.id), m.fixedSlots, getGroupAttendDates(sessions, m.id))?.achieved),
        });
      }
      // Expired
      if (pass.expiryDate < todayYMD && pass.usedSessions < pass.totalSessions) {
        list.push({
          id: `expired-${m.id}-${pass.id}`,
          kind: 'expired',
          priority: 2,
          member: m, pass,
          title: `${m.name} · 수강권 만료`,
          desc: '수강권 종료 안내 문자',
          template: SMS_TEMPLATES.expired(m, pass),
        });
      }
      // Expiring by date (D-7 이내)
      else if (daysLeft <= 7 && daysLeft >= 0 && remaining > 0) {
        list.push({
          id: `exp-date-${m.id}-${pass.id}`,
          kind: 'expiring_soon',
          priority: 1,
          member: m, pass,
          title: `${m.name} · 만료 D-${daysLeft}`,
          desc: '수강권 소진 안내 문자',
          template: SMS_TEMPLATES.expiring(m, pass),
        });
      }
    });

    // Trial reminders — today or tomorrow trial sessions
    trials.forEach(t => {
      if (t.status === '예약확정' && (t.date === todayYMD || t.date === toYMD(addDays(new Date(), 1)))) {
        list.push({
          id: `trial-${t.id}`,
          kind: 'trial',
          priority: 3,
          trial: t,
          title: `${t.name} · ${fmtKRShort(t.date)} ${fmtTime24(t.time)} 체험 예약`,
          desc: '체험 예약 안내 문자',
          template: SMS_TEMPLATES.trial(t),
        });
      }
    });

    // Upcoming pass start (D-7 to D-0, not yet started)
    members.forEach(m => {
      (m.passes || []).forEach(p => {
        if (p.archived || p.usedSessions > 0) return;
        if (p.startDate <= todayYMD) return;
        const daysUntilStart = daysBetween(todayYMD, p.startDate);
        if (daysUntilStart <= 7 && daysUntilStart >= 0) {
          list.push({
            id: `startsoon-${m.id}-${p.id}`,
            kind: 'upcoming_start',
            priority: 2,
            member: m, pass: p,
            title: `${m.name} · 수강권 시작 D-${daysUntilStart}`,
            desc: `${fmtKRShort(p.startDate)} 시작 안내 문자`,
            template: SMS_TEMPLATES.upcomingStart(m, p),
          });
        }
      });
    });

    // Private lesson upcoming schedule (members with future private sessions)
    members.forEach(m => {
      const futurePrivate = [];
      Object.values(sessions).forEach(s => {
        if (s.date <= todayYMD) return;
        const part = s.participants.find(p => p.memberId === m.id && !p.cancelled && p.classType === '개인');
        if (part) futurePrivate.push({ date: s.date, time: s.time });
      });
      if (futurePrivate.length > 0) {
        futurePrivate.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
        const schedule = futurePrivate.slice(0, 5)
          .map(s => `${fmtKRShort(s.date)} ${fmtTime24(s.time)}`)
          .join('\n');
        list.push({
          id: `pvtlesson-${m.id}`,
          kind: 'private_schedule',
          priority: 4,
          member: m,
          title: `${m.name} · 개인레슨 ${futurePrivate.length}회 예정`,
          desc: '개인레슨 일정 안내 문자',
          template: SMS_TEMPLATES.privateLessonSchedule(m, schedule),
        });
      }
    });

    const HOUR24 = 24 * 60 * 60 * 1000;
    const now = Date.now();
    return list
      .filter(a => !dismissedToday.includes(a.id))
      .filter(a => {
        const ts = smsConfirmed[a.id];
        if (!ts) return true; // never confirmed → show
        return (now - ts) > HOUR24; // show again if > 24h
      })
      .sort((a, b) => a.priority - b.priority);
  }, [members, trials, sessions, dashDismiss, smsConfirmed, todayYMD]);

  // Today's classes
  const todaySessions = useMemo(() => {
    // 1) sessions에 확정된 것
    const confirmed = Object.values(sessions)
      .filter(s => s.date === todayYMD);
    const confirmedTimes = new Set(confirmed.map(s => s.time));
    
    // 2) 자동 일정 (회원 fixedSlots 기반) — 확정 슬롯 외에 표시
    // 휴일/휴강 체크
    const isHol = HOLIDAYS.has(todayYMD);
    const isClosed = closedDays?.includes?.(todayYMD);
    const autoList = [];
    if (!isHol && !isClosed) {
      const todayDate = new Date(todayYMD);
      const todayDow = todayDate.getDay();
      // 화/목만 그룹 슬롯 운영 (smallGroupDay)
      if (todayDow === 2 || todayDow === 4) {
        // 그룹 슬롯 시간대별로 자동 등록될 회원 카운트
        (groupSlots || []).forEach(time => {
          if (confirmedTimes.has(time)) return; // 확정 슬롯 우선
          const autoMembers = members.filter(m => {
            const slotKey = `${todayYMD}_${time}`;
            // autoSlotsForMembers와 동일한 계산 — 활성 패스 + 회수 체크
            if (!m.fixedSlots?.some(fs => fs.dow === todayDow && fs.time === time)) return false;
            const validPasses = (m.passes || []).filter(p =>
              !p.archived 
              && p.startDate && p.expiryDate
              && todayYMD <= p.expiryDate
              && (p.usedSessions || 0) < (p.totalSessions || 0)
              && !(p.holdStart && p.holdEnd && todayYMD >= p.holdStart && todayYMD <= p.holdEnd)
            );
            if (validPasses.length === 0) return false;
            return true; // 활성 패스 있으면 일단 표시
          });
          if (autoMembers.length > 0) {
            autoList.push({
              date: todayYMD,
              time,
              category: 'group',
              isAuto: true,
              participants: autoMembers.map(m => ({ memberId: m.id, memberName: m.name })),
            });
          }
        });
      }
    }
    
    // 개인레슨 고정 시간 자동 일정 (오늘)
    computePrivateAutoSlots(members, sessions, closedDays).forEach((entries, key) => {
      if (!key.startsWith(todayYMD + '_')) return;
      const time = key.slice(todayYMD.length + 1);
      if (confirmedTimes.has(time) || autoList.some(a => a.time === time)) return;
      autoList.push({
        date: todayYMD,
        time,
        category: 'private',
        isAuto: true,
        participants: entries.map(({ member, pass }) => ({
          memberId: member.id, memberName: member.name, passId: pass.id, classType: '개인',
        })),
      });
    });

    return [...confirmed, ...autoList]
      .sort((a, b) => a.time.localeCompare(b.time));
  }, [sessions, todayYMD, members, groupSlots, closedDays]);

  const dismiss = async (id) => {
    const next = { ...dashDismiss, [todayYMD]: [...dismissedToday, id] };
    setDashDismiss(next);
    await saveKey(K.dashDismiss, next);
  };

  const clearDismissed = async () => {
    const next = { ...dashDismiss };
    delete next[todayYMD];
    setDashDismiss(next);
    await saveKey(K.dashDismiss, next);
  };

  const activeMembers = members.filter(m => activePass(m)).length;
  const expiringMembersList = members.map(m => {
    const p = activePass(m);
    if (!p) return null;
    const d = daysBetween(todayYMD, p.expiryDate);
    if (d > 7 || d < 0) return null;
    return { member: m, pass: p, daysLeft: d };
  }).filter(Boolean).sort((a, b) => a.daysLeft - b.daysLeft);
  const expiringSoon = expiringMembersList.length;
  const isWeekend = new Date().getDay() === 0 || new Date().getDay() === 6;
  const todayTrials = trials.filter(t => 
    t.date === todayYMD && 
    (t.status === '예약확정' || t.status === '회원전환')
  ).length;
  
  // 모달 state
  const [showExpiringModal, setShowExpiringModal] = useState(false);
  
  // 💼 사업 일정 팝업 (5/22 월세 D-7, 5/31 종소세 등 임박 시)
  const [showFinanceAlert, setShowFinanceAlert] = useState(false);
  const [financeAlertItems, setFinanceAlertItems] = useState([]);
  
  // 📩 예약 요청 (bookings)
  const [pendingBookings, setPendingBookings] = useState([]);
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  
  // 📊 정원현황 시트 (시간대 탭하면 회원 목록 보기)
  const [capacitySheetTime, setCapacitySheetTime] = useState(null); // 선택된 시간 (null이면 닫힘)
  
  // 페이지 진입 시 + 30초마다 자동으로 예약 요청 확인
  useEffect(() => {
    const load = async () => {
      const items = await sb.getPendingBookings();
      setPendingBookings(items || []);
    };
    load();
    const interval = setInterval(load, 30000); // 30초마다
    return () => clearInterval(interval);
  }, []);
  
  // 예약 승인 (status에 따라 분기)
  // - status='pending': 신규 예약 요청 → sessions에 참여자 추가
  // - status='pending_cancel': 취소 요청 → sessions에서 해당 회원 cancelled_advance로 변경
  const approveBooking = async (booking) => {
    const isCancelReq = booking.status === 'pending_cancel' || booking.status === 'pending_cancel_late';
    const isLateCancel = booking.status === 'pending_cancel_late';
    const confirmMsg = isCancelReq
      ? (isLateCancel
          ? `${booking.member_name}님의 ${booking.date} ${fmtTime24(booking.time)} 취소 요청을 승인할까요?\n⚠️ 수업 5시간 이내 취소라 1회 차감 처리됩니다.`
          : `${booking.member_name}님의 ${booking.date} ${fmtTime24(booking.time)} 취소 요청을 승인할까요?\n(이번 회차만 취소되고, 사전취소로 처리됩니다 - 회수 차감 X)`)
      : `${booking.member_name}님의 ${booking.date} ${fmtTime24(booking.time)} 예약을 승인할까요?`;
    if (!confirm(confirmMsg)) return;
    
    // 1. bookings 상태 업데이트
    await sb.updateBooking(booking.id, {
      status: isCancelReq ? 'cancel_approved' : 'approved',
      responded_at: new Date().toISOString(),
    });
    
    // 2. sessions 처리
    const sessKey = `${booking.date}_${booking.time}`;
    const existing = sessions[sessKey];
    
    if (isCancelReq) {
      // === 취소 요청 승인 ===
      // sessions의 participants에서 해당 회원을 cancelled_advance(무차감) 또는 cancelled_sameday(차감, 5시간 이내) 상태로 박음 (통째 제거 X)
      // → 회원 앱 fixedActive 로직이 "취소된 슬롯"으로 인식해서 "예약됨 · 고정" 안 뜨게 됨
      // 취소 이력은 bookings 테이블의 cancel_approved status에도 남음
      const oldPart = existing?.participants?.find(p => p.memberId === booking.member_id);
      const wasCharged = oldPart && oldPart.passId && isPartCharged(oldPart);
      
      const cancelStatus = isLateCancel ? 'cancelled_sameday' : 'cancelled_advance';
      const cancelCharge = isLateCancel ? 'charged' : 'no_charge';
      const cancelNoteText = isLateCancel 
        ? '회원 앱 취소 요청 승인 (5시간 이내 · 차감)'
        : '회원 앱 취소 요청 승인';
      
      // 취소된 회원 정보 만들기 (기존 oldPart 있으면 그것 기반, 없으면 새로)
      const cancelledPart = oldPart 
        ? { ...oldPart, status: cancelStatus, cancelled: cancelCharge, cancelNote: cancelNoteText }
        : {
            memberId: booking.member_id,
            memberName: booking.member_name,
            classType: booking.class_type === '개인' ? '개인' : '그룹',
            status: cancelStatus,
            cancelled: cancelCharge,
            cancelNote: cancelNoteText,
          };
      
      let newSession;
      if (existing) {
        // 기존 슬롯 있으면 해당 회원만 업데이트
        const newParts = existing.participants.find(p => p.memberId === booking.member_id)
          ? existing.participants.map(p => p.memberId === booking.member_id ? cancelledPart : p)
          : [...(existing.participants || []), cancelledPart];
        newSession = { ...existing, participants: newParts };
      } else {
        // 슬롯이 아예 없으면 새로 만들고 그 회원만 cancelled로 박음
        newSession = {
          date: booking.date,
          time: booking.time,
          participants: [cancelledPart],
          note: '',
          classNote: '',
        };
      }
      const newSessions = { ...sessions, [sessKey]: newSession };
      setSessions(newSessions);
      await saveKey(K.sessions, newSessions);
      
      // 회원 수강권 회수 보정 (취소는 차감 안 함)
      if (wasCharged) {
        // 원래 차감됐던 것 → 되돌리기
        const updatedMembers = members.map(m => {
          if (m.id !== booking.member_id) return m;
          return {
            ...m,
            passes: (m.passes || []).map(p => {
              if (p.id !== oldPart.passId) return p;
              const newUsed = Math.max(0, p.usedSessions - 1);
              const sessionDates = (p.sessionDates || []).filter((d, idx, arr) => {
                if (d !== booking.date) return true;
                return arr.indexOf(d) !== idx;
              });
              return { ...p, usedSessions: newUsed, sessionDates };
            }),
          };
        });
        setMembers(updatedMembers);
        await saveKey(K.members, updatedMembers);
      }
      toast(`${booking.member_name}님 ${booking.date} 취소 처리 완료`);
    } else {
      // === 신규 예약 요청 승인 ===
      const newPart = {
        memberId: booking.member_id,
        memberName: booking.member_name,
        classType: booking.class_type === '개인' ? '개인' : '그룹',
        status: 'reserved',
      };
      
      let newSession;
      if (existing) {
        const existingPart = existing.participants?.find(p => p.memberId === booking.member_id);
        if (!existingPart) {
          // 처음 추가
          newSession = { ...existing, participants: [...(existing.participants || []), newPart] };
        } else {
          // 이미 있음 — 이전에 취소된 흔적이 있으면 살아있는 상태로 복구
          // (회원이 취소 → 다시 예약 요청한 경우)
          const wasCancelled = 
            existingPart.cancelled 
            || existingPart.status === 'cancelled_advance' 
            || existingPart.status === 'cancelled_sameday';
          if (wasCancelled) {
            const newParts = existing.participants.map(p => {
              if (p.memberId !== booking.member_id) return p;
              const { cancelled, cancelNote, ...rest } = p;
              return { ...rest, status: 'reserved' };
            });
            newSession = { ...existing, participants: newParts };
          } else {
            newSession = existing;
          }
        }
      } else {
        newSession = {
          date: booking.date,
          time: booking.time,
          participants: [newPart],
        };
      }
      
      const newSessions = { ...sessions, [sessKey]: newSession };
      setSessions(newSessions);
      await saveKey(K.sessions, newSessions);
      toast(`${booking.member_name}님 예약 승인됨`);
    }
    
    // 3. 새로고침
    const items = await sb.getPendingBookings();
    setPendingBookings(items || []);
  };
  
  // 예약/취소 요청 거절
  const rejectBooking = async (booking, reason) => {
    const isCancelReq = booking.status === 'pending_cancel' || booking.status === 'pending_cancel_late';
    await sb.updateBooking(booking.id, {
      status: isCancelReq ? 'cancel_rejected' : 'rejected',
      responded_at: new Date().toISOString(),
      ...(reason ? { note: reason } : {}),
    });
    const items = await sb.getPendingBookings();
    setPendingBookings(items || []);
    toast(isCancelReq ? '취소 요청 거절됨' : '예약 거절됨');
  };
  
  useEffect(() => {
    // 오늘 기준으로 임박한 사업 일정 체크
    const todayDate = new Date();
    const todayStr = toYMD(todayDate);
    // 마지막으로 본 날짜
    const lastSeen = (typeof localStorage !== 'undefined') 
      ? localStorage.getItem('sosun_finance_alert_seen') : null;
    if (lastSeen === todayStr) return; // 오늘 이미 봤으면 스킵
    
    const alerts = getMonthlyAlerts(todayDate);
    const urgent = alerts.filter(a => {
      if (a.urgent) return true; // 종소세, 부가세 등은 항상 urgent
      if (a.dDay) {
        const num = parseInt(a.dDay.replace(/[^0-9]/g, '')) || 0;
        return a.dDay === 'D-day' || num <= 7; // D-day 또는 7일 이내
      }
      return false;
    });
    
    if (urgent.length > 0) {
      setFinanceAlertItems(urgent);
      setShowFinanceAlert(true);
    }
  }, []);
  
  const dismissFinanceAlert = () => {
    setShowFinanceAlert(false);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('sosun_finance_alert_seen', toYMD(new Date()));
    }
  };
  
  // === 정원 현황 (소그룹 화·목 시간대별 등록 인원) ===
  // CAPACITY: 정원 4명 (사장님이 신규 회원 받을 자리 판단용 - 기존 회원이 다른 시간에 오는 여유분 1명은 회원 앱에서만 5명으로 보여줌)
  const CAPACITY = 4;
  const capacityStatus = useMemo(() => {
    // 각 시간대별로 화/목에 등록된 회원 수 계산
    // fixedSlots 기반 (활성 수강권 + 시작일~만료일 범위 안에 있는 회원만)
    // 회차 소진 판단은 "진짜 출석한 회수" (오늘 이전 sessionDates) 기준
    // - 미래 예약은 출석 전이므로 자리는 그대로 유지
    const todayStr = toYMD(new Date());
    const filterValidMember = (m, dow, time) => {
      if (!m.fixedSlots?.some(fs => fs.dow === dow && fs.time === time)) return null;
      const validPass = (m.passes || []).find(p => {
        if (p.archived || !p.startDate || !p.expiryDate) return false;
        if (p.category !== 'group') return false;
        if (p.expiryDate < todayStr) return false;
        // 진짜 출석한 회수 (미래 예약 제외)
        const trueUsed = (p.sessionDates || []).filter(d => d <= todayStr).length;
        return trueUsed < (p.totalSessions || 0);
      });
      if (!validPass) return null;
      return { member: m, pass: validPass };
    };
    const result = []; // [{ time, tueMembers, thuMembers, tueCount, thuCount }]
    // 19:30은 비정기 수업이라 정원 현황에서 제외
    const SKIP_CAPACITY_TIMES = ['19:30'];
    (groupSlots || []).filter(time => !SKIP_CAPACITY_TIMES.includes(time)).forEach(time => {
      const tueMembers = members.map(m => filterValidMember(m, 2, time)).filter(Boolean);
      const thuMembers = members.map(m => filterValidMember(m, 4, time)).filter(Boolean);
      result.push({ 
        time, 
        tueMembers, thuMembers,
        tueCount: tueMembers.length, 
        thuCount: thuMembers.length 
      });
    });
    return result;
  }, [members, groupSlots]);
  
  // 정원 상태 라벨 / 색깔
  const getCapacityState = (count) => {
    if (count >= CAPACITY) return 'full'; // 마감
    if (count >= Math.ceil(CAPACITY * 0.75)) return 'near'; // 거의참 (4명 정원이면 3명+)
    return 'free'; // 여유
  };
  
  // 자동 알림 데이터
  const homeAlerts = useMemo(() => {
    const alerts = [];
    // 오늘 첫 수업 (시작일 = 오늘인 회원 + 오늘 수업 있음)
    members.forEach(m => {
      const pass = activePass(m);
      if (!pass) return;
      if (pass.startDate === todayYMD) {
        const hasToday = todaySessions.some(s => 
          s.participants?.some(p => p.memberId === m.id && !p.cancelled)
        );
        if (hasToday) {
          alerts.push({ icon: '🌱', name: m.name, suffix: '님 첫 수업이에요' });
        }
      }
    });
    // 리듬 수련 대상자
    members.forEach(m => {
      const pass = activePass(m);
      if (!pass) return;
      const rs = rhythmStatus(pass, closedDays, getCancelledDatesForPass(sessions, m.id, pass.id), m.fixedSlots, getGroupAttendDates(sessions, m.id));
      if (rs?.achieved) {
        alerts.push({ icon: '🏆', name: m.name, suffix: '님 리듬 수련 대상자에요' });
      }
    });
    // 만료 D-3 이내 (활성)
    expiringMembersList.filter(x => x.daysLeft <= 3).forEach(({ member, daysLeft }) => {
      alerts.push({ 
        icon: '⚠', 
        name: member.name,
        suffix: `님 만료 ${daysLeft === 0 ? '오늘' : `D-${daysLeft}`}`
      });
    });
    return alerts;
  }, [members, todayYMD, todaySessions, expiringMembersList, closedDays]);

  return (
    <div className="px-3 pb-28 pt-2 space-y-3">

      {/* 통합 카드: 인사 + 통계 + 오늘 수업 + 알림 */}
      <div className="rounded-2xl overflow-hidden" style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}` }}>
        {/* 인사 + 통계 */}
        <div className="p-4">
          <div className="text-[11px]" style={{ color: theme.inkMute }}>{fmtKR(new Date())}</div>
          <div className="text-lg font-bold mt-0.5 mb-3" style={{ color: theme.ink }}>
            {isWeekend ? '오늘은 푹 쉬면서 충전 😴' : '오늘도 재밌게 수업하자 😘'}
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button onClick={() => goto('members')} className="rounded-xl p-3 text-center transition-all active:scale-95"
              style={{ backgroundColor: theme.cardAlt2, border: 'none', cursor: 'pointer' }}>
              <div className="font-bold tabular-nums" style={{ color: theme.accent, fontFamily: theme.serif, fontSize: 26, lineHeight: 1 }}>
                {activeMembers}
              </div>
              <div className="text-[10px] mt-1.5" style={{ color: theme.inkMute }}>활성 회원</div>
            </button>
            <button 
              onClick={() => expiringSoon > 0 && setShowExpiringModal(true)}
              disabled={expiringSoon === 0}
              className="rounded-xl p-3 text-center transition-all active:scale-95 disabled:opacity-60"
              style={{ backgroundColor: theme.cardAlt2, border: 'none', cursor: expiringSoon > 0 ? 'pointer' : 'default' }}>
              <div className="font-bold tabular-nums" style={{ color: expiringSoon > 0 ? theme.accent2 : theme.accent, fontFamily: theme.serif, fontSize: 26, lineHeight: 1 }}>
                {expiringSoon}
              </div>
              <div className="text-[10px] mt-1.5" style={{ color: theme.inkMute }}>만료 임박</div>
            </button>
            <button onClick={() => goto('trials')} className="rounded-xl p-3 text-center transition-all active:scale-95"
              style={{ backgroundColor: theme.cardAlt2, border: 'none', cursor: 'pointer' }}>
              <div className="font-bold tabular-nums" style={{ color: todayTrials > 0 ? theme.accent2 : theme.accent, fontFamily: theme.serif, fontSize: 26, lineHeight: 1 }}>
                {todayTrials}
              </div>
              <div className="text-[10px] mt-1.5" style={{ color: theme.inkMute }}>오늘 체험</div>
            </button>
          </div>
        </div>

        {/* 오늘 수업 */}
        {!isWeekend && (
          <>
            <div style={{ height: 1, background: theme.cardAlt }} />
            <div onClick={() => goto('schedule')} className="p-4 cursor-pointer">
              <div className="flex items-center justify-between mb-2">
                <div className="text-[13px] font-semibold flex items-center gap-1.5" style={{ color: theme.ink }}>
                  <Calendar size={14} style={{ color: theme.accent }} />
                  <span>오늘 수업</span>
                  {todaySessions.length > 0 && (
                    <span className="text-[11px] font-normal" style={{ color: theme.inkMute }}>{todaySessions.length}개</span>
                  )}
                </div>
                <ChevronRight size={14} style={{ color: theme.inkMute }} />
              </div>
              {todaySessions.length === 0 ? (
                <div className="text-[12px]" style={{ color: theme.inkMute }}>오늘 예정된 수업이 없어요</div>
              ) : (
                <div className="space-y-1.5">
                  {todaySessions.map(s => {
                    const active = s.participants.filter(p => !p.cancelled);
                    const cancelled = s.participants.filter(p => p.cancelled);
                    const sortedActive = [...active].sort((a, b) => {
                      if (a.isTrial && !b.isTrial) return 1;
                      if (!a.isTrial && b.isTrial) return -1;
                      return 0;
                    });
                    return (
                      <div key={s.date + s.time} className="flex items-start gap-2">
                        <span className="text-[13px] font-bold tabular-nums shrink-0"
                          style={{ color: theme.accent, fontFamily: theme.serif, minWidth: 44 }}>
                          {s.time}
                        </span>
                        <div className="flex flex-wrap gap-x-2 gap-y-0.5">
                          {sortedActive.map((p, i) => {
                            // 이름 fallback: memberName 없으면 members에서 찾기
                            const displayName = p.memberName || (members || []).find(m => m.id === p.memberId)?.name || '(이름 없음)';
                            // 회차 재계산: sessionDates 기준
                            let snDisplay = null;
                            if (!p.isTrial && !p.cancelled) {
                              const mem2 = p.passId ? (members || []).find(m => m.id === p.memberId) : null;
                              const pass2 = mem2?.passes?.find(pp => pp.id === p.passId);
                              if (pass2) {
                                const dates2 = [...(pass2.sessionDates || [])].sort();
                                const dateStr2 = s.date;
                                const idx2 = dates2.indexOf(dateStr2);
                                const sn2 = idx2 >= 0 ? idx2 + 1 : dates2.length + 1;
                                snDisplay = `${sn2}/${pass2.totalSessions}`;
                              } else if (p.sessionNumber && p.totalSessions) {
                                snDisplay = `${p.sessionNumber}/${p.totalSessions}`;
                              }
                            }
                            return (
                              <span key={p.memberId || `t-${i}-${displayName}`} className="text-[12px]" style={{ color: p.isTrial ? theme.accent2 : theme.ink }}>
                                {displayName}
                                {snDisplay && (
                                  <span style={{ color: theme.inkMute }}> ({snDisplay})</span>
                                )}
                                {p.isTrial && <span style={{ color: theme.inkMute, fontSize: 10 }}> 체험</span>}
                                {p.classType === '개인' && <span style={{ color: theme.accent, fontSize: 10 }}> 개인</span>}
                              </span>
                            );
                          })}
                          {cancelled.map((p, i) => (
                            <span key={`c-${p.memberId || p.memberName || i}`} className="text-[11px] line-through" style={{ color: theme.inkMute }}>
                              {p.memberName}
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
        
        {/* 알림 (자동) */}
        {homeAlerts.length > 0 && (
          <div className="px-4 py-3" style={{ backgroundColor: theme.terraSoft, borderTop: '1px solid #F0D6CB' }}>
            {homeAlerts.map((alert, i) => (
              <div key={`${alert.icon}-${alert.name}-${i}`} className="flex items-center gap-2 text-[12px] py-0.5" style={{ color: '#5E3A20' }}>
                <span className="flex-shrink-0">{alert.icon}</span>
                <span><strong>{alert.name}</strong>{alert.suffix}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 📩 새 요청 + 지난 요청 전체보기 (하나의 카드, 가로선으로 위/아래 구분) */}
      {(() => {
        const newReqs = pendingBookings.filter(b => b.status === 'pending');
        const cancelReqs = pendingBookings.filter(b => b.status === 'pending_cancel');
        const lateCancelReqs = pendingBookings.filter(b => b.status === 'pending_cancel_late');
        const hasUrgent = lateCancelReqs.length > 0;
        const summary = [];
        if (newReqs.length > 0) summary.push(`예약 ${newReqs.length}건`);
        if (cancelReqs.length > 0) summary.push(`취소 ${cancelReqs.length}건`);
        if (lateCancelReqs.length > 0) summary.push(`⚠️ 당일취소 ${lateCancelReqs.length}건`);
        // 당일취소(차감) 건을 맨 앞으로 정렬해서 보여줌
        const sortedForPreview = [...lateCancelReqs, ...pendingBookings.filter(b => b.status !== 'pending_cancel_late')];
        return (
          <div className="rounded-2xl overflow-hidden" style={{ border: `1px solid ${theme.line}` }}>
            {pendingBookings.length > 0 && (
              <div className="p-3 cursor-pointer transition-all active:scale-[0.99]"
                style={{
                  background: hasUrgent ? 'linear-gradient(135deg, #FFEDE8 0%, #FFC9B8 100%)' : 'linear-gradient(135deg, #FFF8ED 0%, #FFE8C9 100%)',
                }}
                onClick={() => setShowBookingModal(true)}>
                <div className="flex items-center gap-2">
                  <div style={{ fontSize: 18 }}>{hasUrgent ? '🚨' : '📩'}</div>
                  <div className="flex-1">
                    <div className="text-[13px] font-bold" style={{ color: hasUrgent ? '#C23A2A' : '#8A3F3C' }}>
                      새 요청 {summary.join(' · ')}
                    </div>
                    <div className="text-[11px]" style={{ color: '#A0573B' }}>
                      {sortedForPreview.slice(0, 2).map(b =>
                        `${b.member_name}님 ${b.date} ${fmtTime24(b.time)}${b.status === 'pending_cancel_late' ? ' (⚠️당일취소·차감)' : b.status === 'pending_cancel' ? ' (취소)' : ''}`
                      ).join(' · ')}
                      {pendingBookings.length > 2 && ` 외 ${pendingBookings.length - 2}건`}
                    </div>
                  </div>
                  <div style={{ color: hasUrgent ? '#C23A2A' : '#C26B4A', fontSize: 18, fontWeight: 600 }}>›</div>
                </div>
              </div>
            )}
            <div className="flex items-center justify-between px-3.5 py-2.5 cursor-pointer"
              style={{ backgroundColor: theme.card, borderTop: pendingBookings.length > 0 ? `1px solid ${theme.line}` : 'none' }}
              onClick={() => setShowHistoryModal(true)}>
              <span className="text-[12.5px] font-bold" style={{ color: theme.ink }}>📋 지난 요청</span>
              <span className="text-[10.5px]" style={{ color: theme.inkMute }}>전체보기 →</span>
            </div>
          </div>
        );
      })()}
      
      {/* 지난 요청 히스토리 모달 */}
      {showHistoryModal && (
        <BookingHistoryModal onClose={() => setShowHistoryModal(false)} />
      )}
      
      {/* 예약 요청 모달 */}
      {showBookingModal && (
        <Modal open={true} onClose={() => setShowBookingModal(false)} 
          title="📩 예약 / 취소 요청" 
          sub={`${pendingBookings.length}건 대기 중`}>
          <div className="space-y-2 mb-2">
            {pendingBookings.length === 0 ? (
              <div className="text-center py-8 text-[12px]" style={{ color: theme.inkMute }}>
                대기 중인 요청이 없어요
              </div>
            ) : [...pendingBookings].sort((a, b2) => {
                const rank = s => s === 'pending_cancel_late' ? 0 : s === 'pending_cancel' ? 1 : 2;
                return rank(a.status) - rank(b2.status);
              }).map(b => {
              const isCancel = b.status === 'pending_cancel' || b.status === 'pending_cancel_late';
              const isLateCancel = b.status === 'pending_cancel_late';
              return (
                <div key={b.id} className="rounded-xl p-3"
                  style={{ 
                    backgroundColor: isLateCancel ? '#FBD9D0' : isCancel ? '#FBE4DD' : theme.card, 
                    border: isLateCancel ? '2px solid #C23A2A' : `1px solid ${isCancel ? '#D19B91' : theme.line}` 
                  }}>
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded" 
                          style={{
                            backgroundColor: isLateCancel ? '#C23A2A' : isCancel ? '#C26B4A' : '#5C8A5C',
                            color: '#FFF',
                          }}>
                          {isLateCancel ? '⚠️ 당일취소 · 차감예정' : isCancel ? '취소 요청' : '예약 요청'}
                        </span>
                      </div>
                      <div className="text-[13px] font-bold" style={{ color: theme.ink }}>
                        {b.member_name}
                        <span className="text-[11px] font-normal ml-2" style={{ color: theme.inkMute }}>
                          {b.member_phone}
                        </span>
                      </div>
                      <div className="text-[12px] mt-1" style={{ color: theme.accent }}>
                        📅 {b.date} {b.time} · {b.class_type || '소그룹'}
                      </div>
                      {isCancel && b.created_at && (() => {
                        const leadHours = getRequestLeadHours(b);
                        const leadOk = leadHours !== null && leadHours >= 5;
                        return (
                          <div className="text-[10.5px] mt-1" style={{ color: leadOk ? theme.inkMute : '#C23A2A', fontWeight: leadOk ? 400 : 700 }}>
                            📝 {fmtRequestedAt(b.created_at)} 요청
                            {leadHours !== null && (
                              leadHours >= 0
                                ? ` · 수업 ${Math.floor(leadHours)}시간 ${Math.round((leadHours % 1) * 60)}분 전`
                                : ` · 수업 시작 후 요청`
                            )}
                            {!leadOk && ' (5시간 기준 미달)'}
                          </div>
                        );
                      })()}
                      {b.note && (
                        <div className="text-[10px] mt-1 italic" style={{ color: theme.inkSoft }}>
                          {b.note}
                        </div>
                      )}
                    </div>
                  </div>
                  {rejectingId === b.id ? (
                    /* 예약불가 사유 확인 */
                    <div className="mt-2 space-y-2">
                      <div className="text-[11px] px-3 py-2.5 rounded-lg" style={{ backgroundColor: theme.cardAlt, color: theme.inkSoft, border: `1px solid ${theme.line}` }}>
                        {isCancel
                          ? '취소 요청을 거절하고 예약을 유지합니다. 회원에게 안내해 주세요.'
                          : '해당 수업은 인원이 마감되었습니다. 다른 시간대를 이용해 주시면 감사하겠습니다 🙏'}
                      </div>
                      <div className="text-[10px]" style={{ color: theme.inkMute }}>
                        {isCancel ? '취소 요청이 거절되고 예약이 그대로 유지돼요' : '위 메시지가 회원 알림으로 전달돼요'}
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" variant="ghost" className="flex-1"
                          onClick={() => { setRejectingId(null); setRejectReason(''); }}>
                          돌아가기
                        </Button>
                        <Button size="sm" variant="danger" className="flex-1"
                          onClick={async () => {
                            await rejectBooking(b, isCancel ? '' : '해당 수업은 인원이 마감되었습니다. 다른 시간대를 이용해 주시면 감사하겠습니다 🙏');
                            setRejectingId(null);
                            setRejectReason('');
                          }}>
                          {isCancel ? '예약 유지 확정' : '예약불가 확정'}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex gap-2 mt-2">
                      <Button size="sm" variant="primary" className="flex-1"
                        onClick={() => approveBooking(b)}>
                        {isLateCancel ? '✓ 취소 승인 (1회 차감)' : isCancel ? '✓ 취소 승인' : '✓ 예약 승인'}
                      </Button>
                      <Button size="sm" variant="ghost" className="flex-1"
                        onClick={() => { setRejectingId(b.id); setRejectReason(''); }}>
                        {isCancel ? '예약 유지' : '예약불가'}
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <Button onClick={() => setShowBookingModal(false)} variant="ghost" className="w-full">닫기</Button>
        </Modal>
      )}

      {/* 5월 감사 이벤트 안내 배너 (5월 한정) */}
      {isMayEventActive() && (
        <div className="rounded-2xl p-3" style={{ backgroundColor: '#E8F0E5', border: '1px solid #5C8A5C' }}>
          <div className="text-[12px] font-bold mb-0.5" style={{ color: '#3F5A3F' }}>
            🌿 5월 감사 이벤트 진행 중
          </div>
          <div className="text-[11px]" style={{ color: '#4A6E4A', lineHeight: 1.5 }}>
            5월 체험자가 회원권 등록 시 → 수강권 +1회 보너스
          </div>
        </div>
      )}

      {/* 정원 현황 카드 (소그룹 화·목 시간대별 등록 인원) */}
      {capacityStatus.length > 0 && (
        <div className="rounded-2xl p-3.5" style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}` }}>
          <div className="flex items-center gap-1.5 mb-3">
            <span style={{ fontSize: 13 }}>📊</span>
            <span className="font-semibold text-[13px]" style={{ color: theme.ink }}>정원 현황</span>
            <span className="text-[11px]" style={{ color: theme.inkMute }}>· 정원 {CAPACITY}명</span>
            <span className="text-[10px] ml-auto italic" style={{ color: theme.inkMute, fontFamily: theme.serif }}>
              탭하면 회원 보기 →
            </span>
          </div>
          <div className="grid items-center gap-2" style={{ gridTemplateColumns: '52px 1fr 1fr' }}>
            <div></div>
            <div className="text-[10px] font-semibold text-center" style={{ color: theme.inkMute }}>화요일</div>
            <div className="text-[10px] font-semibold text-center" style={{ color: theme.inkMute }}>목요일</div>
            
            {capacityStatus.map(({ time, tueCount, thuCount }) => {
              const renderCell = (count) => {
                const state = getCapacityState(count);
                const filledDots = '●'.repeat(count);
                const emptyDots = '○'.repeat(Math.max(0, CAPACITY - count));
                const colors = {
                  free: { bg: 'rgba(165, 192, 165, 0.08)', border: '#A5C0A5', label: { bg: '#5C8A5C', text: '여유' } },
                  near: { bg: 'rgba(212, 181, 116, 0.10)', border: '#D4B574', label: { bg: '#C9A961', text: '거의참' } },
                  full: { bg: 'rgba(197, 146, 142, 0.12)', border: '#C5928E', label: { bg: '#B85450', text: '마감' } },
                }[state];
                return (
                  <div className="rounded-lg px-2 py-1.5 text-center relative cursor-pointer transition-transform active:scale-[0.97]" 
                    onClick={() => setCapacitySheetTime(time)}
                    style={{ backgroundColor: colors.bg, border: `1px solid ${colors.border}`, paddingTop: 14 }}>
                    {/* 라벨 - 우측 상단 모서리 */}
                    <span className="absolute px-1.5 py-0.5 rounded-md" 
                      style={{ 
                        backgroundColor: colors.label.bg, color: 'white', 
                        fontSize: 9, fontWeight: 700, letterSpacing: 0.5, lineHeight: 1.2,
                        top: -7, right: 6,
                      }}>
                      {colors.label.text}
                    </span>
                    <div className="mb-0.5" style={{ fontSize: 13, letterSpacing: 1, lineHeight: 1 }}>
                      <span style={{ color: theme.ink }}>{filledDots}</span>
                      <span style={{ color: '#D0CABB' }}>{emptyDots}</span>
                    </div>
                    <div className="text-[11px] tabular-nums" style={{ color: theme.inkSoft }}>
                      <strong style={{ color: theme.ink, fontWeight: 700 }}>{count}</strong>/{CAPACITY}
                    </div>
                  </div>
                );
              };
              return (
                <React.Fragment key={time}>
                  <div 
                    onClick={() => setCapacitySheetTime(time)}
                    className="text-[13px] font-semibold text-right pr-1 cursor-pointer" 
                    style={{ color: theme.ink }}>{time}</div>
                  {renderCell(tueCount)}
                  {renderCell(thuCount)}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      )}
      
      {/* 📊 정원현황 시트 (시간대별 회원 목록) */}
      {capacitySheetTime !== null && (
        <CapacitySheet
          time={capacitySheetTime}
          allTimes={(groupSlots || []).filter(t => capacityStatus.find(c => c.time === t))}
          capacityStatus={capacityStatus}
          capacity={CAPACITY}
          onClose={() => setCapacitySheetTime(null)}
          onChangeTime={(t) => setCapacitySheetTime(t)}
          members={members}
          onAddFixed={async (memberId, dows, time) => {
            const target = members.find(m => m.id === memberId);
            if (!target) return;
            const cur = target.fixedSlots || [];
            const add = dows.filter(d => !cur.some(fs => fs.dow === d && fs.time === time)).map(d => ({ dow: d, time }));
            const nextList = members.map(m => m.id === memberId ? { ...m, fixedSlots: [...cur, ...add] } : m);
            setMembers(nextList);
            await saveKey(K.members, nextList);
            toast && toast(`${target.name}님 ${dows.map(d => WEEK_KR[d]).join('·')} ${time} 고정 추가`);
          }}
          onRemoveFixed={async (memberId, dow, time) => {
            const nextList = members.map(m => m.id !== memberId ? m : {
              ...m,
              fixedSlots: (m.fixedSlots || []).filter(fs => !(fs.dow === dow && fs.time === time)),
            });
            setMembers(nextList);
            await saveKey(K.members, nextList);
            toast && toast(`${WEEK_KR[dow]} ${time} 고정 해제`);
          }}
        />
      )}

      {/* 💼 사업 일정 팝업 (홈 진입 시 자동) */}
      {showFinanceAlert && financeAlertItems.length > 0 && (
        <Modal open={true} onClose={dismissFinanceAlert} 
          title="💼 사업 일정 알림" 
          sub={`${financeAlertItems.length}건의 중요 일정이 있어요`}>
          <div className="space-y-2 mb-3">
            {financeAlertItems.map((a, i) => (
              <div key={i} className="rounded-xl p-3 flex gap-2.5"
                style={{
                  backgroundColor: a.urgent ? 'rgba(184,84,80,0.08)' : 'rgba(212,181,116,0.1)',
                  border: a.urgent ? '1px solid rgba(184,84,80,0.3)' : '1px solid rgba(212,181,116,0.4)',
                }}>
                <div className="flex-shrink-0 rounded-lg flex items-center justify-center"
                  style={{
                    width: 36, height: 36,
                    backgroundColor: a.urgent ? 'rgba(184,84,80,0.15)' : '#FFE8C9',
                    fontSize: 16,
                  }}>
                  {a.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] font-bold" style={{ color: theme.ink }}>
                    {a.title}
                    {a.dDay && <span className="ml-1.5 text-[11px]" style={{ color: a.urgent ? '#B85450' : '#C26B4A' }}>· {a.dDay}</span>}
                  </div>
                  {a.desc && <div className="text-[11px] mt-0.5" style={{ color: theme.inkSoft }}>{a.desc}</div>}
                  <div className="text-[10.5px] mt-1 font-semibold" style={{ color: a.urgent ? '#B85450' : '#8A6418' }}>
                    ⏰ {a.deadline}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="text-[10px] text-center mb-2 italic" style={{ color: theme.inkMute }}>
            오늘 이 알림은 다시 안 보여요. 통계 탭에서 자세히 확인하세요.
          </div>
          <Button onClick={dismissFinanceAlert} className="w-full">확인했어요</Button>
        </Modal>
      )}

      {/* 만료 임박 모달 */}
      {showExpiringModal && (
        <Modal open={true} onClose={() => setShowExpiringModal(false)} title="⚠ 만료 임박 회원" sub="D-7 이내 만료 예정">
          <div className="space-y-2">
            {expiringMembersList.map(({ member, pass, daysLeft }) => (
              <button key={member.id}
                onClick={() => { setShowExpiringModal(false); goto('members', { openId: member.id }); }}
                className="w-full rounded-xl p-3 text-left transition-all active:scale-[0.99]"
                style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}` }}>
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <div className="font-bold text-[14px]" style={{ color: theme.ink }}>{member.name}</div>
                    <div className="text-[11px] mt-0.5" style={{ color: theme.inkMute }}>
                      {pass.type} · {pass.usedSessions}/{pass.totalSessions}회 사용
                    </div>
                    <div className="text-[11px] mt-0.5" style={{ color: theme.inkMute }}>
                      만료: {pass.expiryDate}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[13px] font-bold" style={{ color: daysLeft <= 3 ? theme.danger : theme.accent2 }}>
                      D-{daysLeft}
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </Modal>
      )}

      {/* 🏆 리듬 수련 대상자 */}
      {(() => {
        const achievers = members
          .map(m => {
            const pass = activePass(m);
            const rs = pass ? rhythmStatus(pass, closedDays, getCancelledDatesForPass(sessions, m.id, pass.id), m.fixedSlots, getGroupAttendDates(sessions, m.id)) : null;
            return rs?.achieved ? { member: m, pass, rs } : null;
          })
          .filter(Boolean);
        if (achievers.length === 0) return null;
        return (
          <div className="rounded-2xl p-3"
            style={{ backgroundColor: '#F5EBC8', border: '1px solid #C9A961' }}>
            <div className="flex justify-between items-center mb-2">
              <div className="text-[13px] font-bold" style={{ color: '#6B5410' }}>
                🏆 리듬 수련 대상자
              </div>
              <div className="text-[11px]" style={{ color: '#8B6F30', fontFamily: theme.serif, fontStyle: 'italic' }}>
                {achievers.length}명
              </div>
            </div>
            <div className="flex gap-1.5 flex-wrap">
              {achievers.map(({ member, rs }) => (
                <button key={member.id} onClick={() => goto?.('members', { openId: member.id })}
                  className="px-2.5 py-1 rounded-full text-[11px] font-semibold border"
                  style={{ backgroundColor: '#FFF', borderColor: '#C9A961', color: '#6B5410' }}>
                  {member.name} <span style={{ fontWeight: 400 }}>+{rs.bonus}회</span>
                </button>
              ))}
            </div>
          </div>
        );
      })()}

      {/* 🔔 알림 (회원 예약 요청/취소) */}
      {(() => {
        // 임시 데이터 - 나중에 Supabase에서 로드
        const notifications = []; // 일단 빈 배열
        if (notifications.length === 0) return null;
        return (
          <div>
            <div className="flex items-center gap-2 mb-2 px-1">
              <Bell size={14} style={{ color: theme.accent2 }} />
              <div className="text-sm font-semibold" style={{ color: theme.ink }}>알림</div>
              <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full"
                style={{ backgroundColor: theme.accent2, color: '#FFF' }}>
                {notifications.length}
              </span>
            </div>
            {/* TODO: 알림 카드들 */}
          </div>
        );
      })()}

      {/* Alerts */}
      <div>
        <div className="flex items-center justify-between mb-2 px-1">
          <div className="text-sm font-semibold" style={{ color: theme.ink }}>
            <Bell size={14} className="inline mr-1" style={{ color: theme.accent2 }} /> 오늘 보내야 할 문자
          </div>
          {dismissedToday.length > 0 && (
            <button onClick={clearDismissed} className="text-[11px]" style={{ color: theme.inkMute }}>
              숨긴 항목 다시 보기
            </button>
          )}
        </div>
        {alerts.length === 0 ? (
          <div className="rounded-2xl p-4 text-center text-[13px]"
            style={{ backgroundColor: theme.successBg, border: `1px solid #A5B69B`, color: theme.success }}>
            <Check size={16} className="inline mr-1" />모두 처리되었어요
          </div>
        ) : (
          <div className="space-y-2">
            {alerts.map(a => (
              <div key={a.id} className="rounded-2xl p-3 flex items-start gap-3"
                style={{ backgroundColor: theme.card, border: `1px solid ${theme.lineLight}` }}>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm truncate" style={{ color: theme.ink }}>{a.title}</div>
                  <div className="text-[11px] mt-0.5" style={{ color: theme.inkMute }}>
                    {a.desc}
                    {a.member?.phone && ` · ${a.member.phone}`}
                    {a.trial?.phone && ` · ${a.trial.phone}`}
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <button onClick={() => onSendSMS({
                      phone: a.member?.phone || a.trial?.phone,
                      name: a.member?.name || a.trial?.name,
                      template: a.template,
                      alertId: a.id,
                    })}
                    className="px-3 py-1.5 rounded-lg text-[12px] font-medium flex items-center gap-1"
                    style={{ backgroundColor: theme.accent, color: '#FFF' }}>
                    <MessageSquare size={11} /> 문자
                  </button>
                  <button onClick={() => dismiss(a.id)}
                    className="px-3 py-1 rounded-lg text-[11px]"
                    style={{ color: theme.inkMute }}>
                    오늘 닫기
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, color }) {
  return (
    <div className="text-center py-2 rounded-xl" style={{ backgroundColor: theme.cardAlt2 }}>
      <div className="text-2xl font-bold tabular-nums" style={{ color, fontFamily: theme.serif }}>{value}</div>
      <div className="text-[10px] mt-0.5" style={{ color: theme.inkMute }}>{label}</div>
    </div>
  );
}

/* =========================================================
   Schedule View
   ========================================================= */
function ScheduleView({ members, setMembers, sessions, setSessions, classLog = {}, setClassLog, groupSlots, setGroupSlots, trials = [], setTrials, closedDays = [], setClosedDays, toast, goto, onSendSMS }) {
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [slotModal, setSlotModal] = useState(null);
  const [slotsManagerOpen, setSlotsManagerOpen] = useState(false);

  // members 저장 헬퍼 (setMembers + DB)
  const saveMembers = async (list) => {
    setMembers(list);
    await saveKey(K.members, list);
  };

  // 휴강일 토글
  const toggleClosedDay = async (ymd) => {
    // 하루 휴강만 확인 (같은 날 한 수업 폐강 기록이 있어도 하루 휴강은 따로 등록·해제)
    const exists = closedDays.some(c => c.date === ymd && !c.time);
    let next;
    if (exists) {
      next = closedDays.filter(c => !(c.date === ymd && !c.time));
      toast('휴강 표시를 해제했어요');
    } else {
      // 휴강 등록 창 열기 (하루 전체 / 오전만 / 오후만 · 사유 · 게시 시작일 · 공지 문구)
      setCloseDlg({ ymd, part: 'all', reason: '', notify: true, postFrom: defaultPostFrom(ymd), edited: false, headline: '', msg: '' });
      return;
    }
    setClosedDays(next);
    await saveKey(K.closedDays, next);
  };
  const [closeDlg, setCloseDlg] = useState(null);
  const isClosedDay = (ymd) => closedDays.some(c => c.date === ymd && !c.time);
  
  // ⭐ 슬롯 하나(날짜+시간)만 이번주만 임시 폐강 처리 — 인원 부족 등으로 이번만 안 여는 것, 반복 자체는 안 건드림
  const toggleClosedSlot = async (ymd, time) => {
    const exists = closedDays.some(c => c.date === ymd && c.time === time);
    let next;
    if (exists) {
      next = closedDays.filter(c => !(c.date === ymd && c.time === time));
      toast('폐강 표시를 해제했어요');
    } else {
      next = [...closedDays, { date: ymd, time, reason: '' }].sort((a, b) => a.date.localeCompare(b.date));
      toast('이 수업만 폐강으로 표시했어요');
    }
    setClosedDays(next);
    await saveKey(K.closedDays, next);
  };
  const isClosedSlot = (ymd, time) => closedDays.some(c => c.date === ymd && c.time === time);
  // 스와이프(밀기)로 휴강 처리 — 카드 하나 키 저장
  const [swipedKey, setSwipedKey] = useState(null);
  const swipeStartX = useRef(null);

  const days = [0, 1, 2, 3, 4].map(i => addDays(weekStart, i));

  const getSlotView = (date, time) => {
    const key = `${toYMD(date)}_${time}`;
    const explicit = sessions[key];
    if (explicit) return {
      participants: [...explicit.participants].sort((a, b) => {
        if (a.isTrial && !b.isTrial) return 1;
        if (!a.isTrial && b.isTrial) return -1;
        return 0;
      }),
      isAuto: false, note: explicit.note, classNote: explicit.classNote
    };
    // 공휴일이면 자동 슬롯 표시 안 함
    if (HOLIDAYS.has(toYMD(date))) return null;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    if (date < today) return null;
    const dateStr = toYMD(date);
    const dow = date.getDay();
    // 자동 추가: fixedSlots 일치 + 그날에 활성 수강권 있어야 함 (시작일~만료일 사이, 홀딩 기간 제외)
    const autoMembers = members.filter(m => {
      if (!m.fixedSlots?.some(fs => fs.dow === dow && fs.time === time)) return false;
      // 활성 수강권: 시작일 <= 그날 <= 만료일, archived 아님
      const validPass = (m.passes || []).find(p => 
        !p.archived 
        && p.startDate && p.expiryDate
        && p.startDate <= dateStr 
        && dateStr <= p.expiryDate
        // 홀딩 기간 안이면 제외
        && !(p.holdStart && p.holdEnd && dateStr >= p.holdStart && dateStr <= p.holdEnd)
      );
      return !!validPass;
    });
    if (!autoMembers.length) return null;
    return {
      isAuto: true,
      participants: autoMembers.map(m => ({ memberId: m.id, memberName: m.name })),
    };
  };

  const saveSession = async (date, time, data, oldKey = null) => {
    const key = `${toYMD(date)}_${time}`;
    const dateStr = toYMD(date);
    
    // 키가 바뀌면(이동) 옛 슬롯의 참여자를 먼저 차감 빼기 위해 가져옴
    const isMove = oldKey && oldKey !== key;
    const oldSess = isMove ? sessions[oldKey] : sessions[key];
    const oldParts = oldSess?.participants || [];
    const newParts = data?.participants || [];
    
    // 옛 슬롯의 차감은 옛 날짜 기준으로 빼야 함 (sessionDates 보정)
    const oldDateStr = isMove ? oldKey.slice(0, 10) : dateStr;

    // 차감 판정 - 모듈 레벨 isPartCharged 헬퍼 사용 (시간 기준 자동 판정)
    const oldDateTime = { date: oldDateStr, time: isMove ? oldKey.slice(11) : time };
    const newDateTime = { date: dateStr, time };
    const chargeOfOld = (p) => isPartCharged(p, oldDateTime) && p.memberId && p.passId ? `${p.memberId}|${p.passId}` : null;
    const chargeOfNew = (p) => {
      if (!isPartCharged(p, newDateTime) || !p.memberId || !p.passId) return null;
      // 이미 sessionDates에 dateStr이 있으면 차감 안 함 (autoMark와 이중차감 방지)
      const memberPass = members.find(m => m.id === p.memberId)?.passes?.find(pp => pp.id === p.passId);
      if (memberPass && (memberPass.sessionDates || []).includes(dateStr)) return null;
      return `${p.memberId}|${p.passId}`;
    };
    const oldCharges = oldParts.map(chargeOfOld).filter(Boolean);
    const newCharges = newParts.map(chargeOfNew).filter(Boolean);

    // pass key별로 (delta, 빼야 할 옛 날짜 개수, 더해야 할 새 날짜 개수)를 추적
    const adjustments = {};
    oldCharges.forEach(k => {
      adjustments[k] = adjustments[k] || { delta: 0, removeOld: 0, addNew: 0 };
      adjustments[k].delta -= 1;
      adjustments[k].removeOld += 1;
    });
    newCharges.forEach(k => {
      adjustments[k] = adjustments[k] || { delta: 0, removeOld: 0, addNew: 0 };
      adjustments[k].delta += 1;
      adjustments[k].addNew += 1;
    });

    if (Object.keys(adjustments).length > 0) {
      const updatedMembers = members.map(m => ({
        ...m,
        passes: (m.passes || []).map(p => {
          const k = `${m.id}|${p.id}`;
          if (!(k in adjustments)) return p;
          const { delta, removeOld, addNew } = adjustments[k];
          const newUsed = Math.max(0, Math.min(p.totalSessions, p.usedSessions + delta));
          let sessionDates = [...(p.sessionDates || [])];
          // 옛 날짜에서 removeOld번 제거
          for (let i = 0; i < removeOld; i++) {
            const idx = sessionDates.lastIndexOf(oldDateStr);
            if (idx >= 0) sessionDates.splice(idx, 1);
          }
          // 새 날짜를 addNew번 추가 (이미 존재하는 날짜는 건너뜀 - 이중차감 방지)
          for (let i = 0; i < addNew; i++) {
            const alreadyIn = sessionDates.filter(d => d === dateStr).length;
            const targetCount = (removeOld > 0 ? 0 : alreadyIn) + (i + 1);
            if (sessionDates.filter(d => d === dateStr).length < targetCount) {
              sessionDates.push(dateStr);
            }
          }
          return { ...p, usedSessions: newUsed, sessionDates };
        }),
      }));
      setMembers(updatedMembers);
      await saveKey(K.members, updatedMembers);
    }

    const next = { ...sessions };
    // 이동인 경우 옛 키 삭제
    if (isMove) delete next[oldKey];
    if (!data) delete next[key];
    else {
      // ⭐ 차감 처리되는 회원(newCharges) → status가 None이면 자동으로 'attended' 박기
      //    (sessionDates에 추가되는 회원은 출석 처리된 것으로 간주)
      const newChargesSet = new Set(newCharges);
      const fixedParts = (data.participants || []).map(p => {
        const k = `${p.memberId}|${p.passId}`;
        if (!newChargesSet.has(k)) return p;
        // 이미 명시적 상태(취소/노쇼/attended 등)면 건드리지 않음
        if (p.status) return p;
        if (p.cancelled) return p;
        return { ...p, status: 'attended' };
      });
      next[key] = { ...data, participants: fixedParts, date: dateStr, time };
    }
    setSessions(next);
    await saveKey(K.sessions, next);
    
    // 수업기록(classNote) → classLog 자동 동기화
    // 일정에 수업기록(우파비스타코나아사나 등)을 입력하면 수업기록 탭에도 자동 등록
    // 메모(note)는 강사 메모용으로 별도 (open class 등) → classLog에 저장 X
    if (setClassLog && data && data.classNote !== undefined) {
      const classNote = (data.classNote || '').trim();
      const cl = { ...classLog };
      const dayEntries = [...(cl[dateStr] || [])];
      const existingIdx = dayEntries.findIndex(e => e.time === time);
      if (classNote) {
        if (existingIdx >= 0) {
          dayEntries[existingIdx] = { ...dayEntries[existingIdx], content: classNote };
        } else {
          dayEntries.push({ 
            id: `cl_${dateStr}_${time}_${Math.random().toString(36).slice(2, 6)}`,
            time, 
            content: classNote,
          });
        }
        cl[dateStr] = dayEntries.sort((a, b) => (a.time || '').localeCompare(b.time || ''));
        setClassLog(cl);
        await saveKey(K.classlog, cl);
      } else if (existingIdx >= 0) {
        dayEntries.splice(existingIdx, 1);
        if (dayEntries.length) cl[dateStr] = dayEntries;
        else delete cl[dateStr];
        setClassLog(cl);
        await saveKey(K.classlog, cl);
      }
    }
    
    // 메모(note) + 수업기록(classNote) → 참여 회원들의 progressLog에 자동 기록
    // 소그룹 수업이면 참여한 모든 회원의 경과에 동일 기록 들어감
    const note = (data?.note || '').trim();
    const classNote = (data?.classNote || '').trim();
    const hasContent = note || classNote;
    
    if (newParts.length > 0) {
      // 진행 가능한 newCharges 회원들 (체험자 X, 차감 대상 회원만)
      // ⭐ 실제 차감된 회원만 포함 — 취소/예약대기/아직 출석처리 안 된 회원은 제외
      //    (안 들어온 사람한테 진도가 박히는 문제 방지)
      const memberIds = newParts
        .filter(p => {
          if (!p.memberId || p.isTrial) return false;
          // 명시적 취소 → 제외
          if (p.cancelled === 'no_charge') return false;
          if (p.status === 'cancelled_advance' || p.status === 'cancelled_sameday' || p.status === 'cancelled_by_teacher') return false;
          // 예약 상태(아직 출석 처리 전) → 제외
          if (p.status === 'reserved') return false;
          // 그 외(출석/당일취소charged/노쇼) → 포함
          return true;
        })
        .map(p => p.memberId);
      
      if (memberIds.length > 0) {
        // progressLog 엔트리 ID는 sessionKey 기반으로 만들어서 같은 수업의 같은 회원은 1개만
        const entryIdPrefix = `auto_${dateStr}_${time}_`;
        
        const updatedMembers2 = members.map(m => {
          if (!memberIds.includes(m.id)) return m;
          const log = [...(m.progressLog || [])];
          const entryId = entryIdPrefix + m.id;
          const existingIdx = log.findIndex(e => e.id === entryId);
          
          if (hasContent) {
            // 회차 표시 (개인레슨 N회차 형태)
            const memberPart = newParts.find(p => p.memberId === m.id);
            const sn = memberPart?.sessionNumber;
            const tot = memberPart?.totalSessions;
            const pass = (m.passes || []).find(p => p.id === memberPart?.passId);
            const isPrivate = pass?.category === 'private';
            const classType = isPrivate 
              ? `개인레슨${sn ? ` ${sn}회차` : ''}`
              : `소그룹${sn ? ` ${sn}회차` : ''}`;
            
            const newEntry = {
              id: entryId,
              date: dateStr,
              classType,
              afterChange: classNote || '',  // 수업기록(우파비스타코나아사나 등) → 배운 동작
              memo: note || '',  // 메모 (open class 등)
              bodyState: existingIdx >= 0 ? (log[existingIdx].bodyState || '') : '',
              autoGenerated: true,
            };
            
            if (existingIdx >= 0) log[existingIdx] = { ...log[existingIdx], ...newEntry };
            else log.push(newEntry);
          } else if (existingIdx >= 0 && log[existingIdx].autoGenerated) {
            // 메모/수업기록 둘 다 비웠고, 자동 생성된 엔트리면 제거
            log.splice(existingIdx, 1);
          }
          return { ...m, progressLog: log };
        });
        
        // 변화가 있을 때만 저장
        const changed = JSON.stringify(updatedMembers2) !== JSON.stringify(members);
        if (changed) {
          setMembers(updatedMembers2);
          await saveKey(K.members, updatedMembers2);
        }
      }
    }
  };

  // ⭐ 같은 날짜 안에서 회원 한 명만 다른 시간대로 옮기기 (예: 09:30 → 20:50)
  // 같은 날짜라 pass의 usedSessions/sessionDates(날짜 기준 차감)는 안 건드려도 됨 — 참가자만 옮기면 됨
  const moveParticipant = async (participant, fromKey, toTime) => {
    const dateStr = fromKey.slice(0, 10);
    const toKey = `${dateStr}_${toTime}`;
    if (toKey === fromKey) return;
    const targetExisting = sessions[toKey];
    const alreadyThere = (targetExisting?.participants || []).some(x =>
      participant.isTrial ? (x.isTrial && x.memberName === participant.memberName) : (x.memberId && x.memberId === participant.memberId)
    );
    if (alreadyThere) {
      toast('이미 그 시간에 있어요');
      return false;
    }
    const next = { ...sessions };
    const fromSess = next[fromKey];
    if (fromSess) {
      next[fromKey] = {
        ...fromSess,
        participants: (fromSess.participants || []).filter(x =>
          participant.isTrial ? !(x.isTrial && x.memberName === participant.memberName) : x.memberId !== participant.memberId
        ),
      };
    }
    const toSess = next[toKey] || { date: dateStr, time: toTime, participants: [] };
    next[toKey] = {
      ...toSess,
      participants: [...(toSess.participants || []), { ...participant, _isAutoAdded: false }],
    };
    setSessions(next);
    await saveKey(K.sessions, next);
    toast(`${fmtTime24(toTime)}로 이동했어요`);
    return true;
  };

  // ⭐ 수업 편집 화면에서 체험자를 바로 정식 회원으로 전환 (체험 탭 안 거쳐도 되게)
  const convertTrialToMemberInline = async (trial) => {
    if (!confirm(`${trial.name}님을 정식 회원으로 전환할까요?`)) return null;
    const buildTrialHistoryNote = (t) => {
      const parts = [];
      if (t.date && t.time) parts.push(`${t.date} ${fmtTime24(t.time)} 체험`);
      else if (t.date) parts.push(`${t.date} 체험`);
      if (t.source) parts.push(`유입: ${t.source}`);
      if (t.paid === true) parts.push('체험비 입금완료');
      else if (t.paid === false) parts.push('체험비 미입금');
      if (t.experience) parts.push(`요가 경험: ${t.experience}`);
      if (t.painPoints) parts.push(`통증: ${t.painPoints}`);
      if (t.memo) parts.push(`체험 메모: ${t.memo}`);
      return parts.join(' · ');
    };
    const trialHistoryNote = buildTrialHistoryNote(trial);
    const baseNotes = trial.painPoints || '';
    const isMayBonus = isMayEventTrial(trial.date);
    const eventNote = isMayBonus ? '🌿 5월 이벤트 대상 (수강권 등록 시 +1회 보너스 적용)' : '';
    const fullNotes = [baseNotes, trialHistoryNote, eventNote].filter(Boolean).join('\n\n');
    const m = {
      id: uid(), name: trial.name, phone: trial.phone,
      yogaExperience: trial.experience,
      notes: fullNotes,
      keyPoint: trial.painPoints,
      passes: [], memoTimeline: [], progressLog: [],
      fixedSlots: [], createdAt: toYMD(new Date()),
      fromTrial: trial.id,
      mayEventBonus: isMayBonus,
    };
    const newMembers = [...members, m];
    setMembers(newMembers);
    await saveKey(K.members, newMembers);
    if (setTrials) {
      const newTrials = trials.map(t => t.id === trial.id ? { ...t, status: '회원전환', convertedAt: toYMD(new Date()), convertedToMemberId: m.id } : t);
      setTrials(newTrials);
      await saveKey(K.trials, newTrials);
    }
    toast(isMayBonus ? '회원 전환됨 · 🌿 5월 이벤트 대상' : '정식 회원으로 전환됨');
    return m;
  };

  // ⭐ 방금 전환된 회원한테 수강권을 바로 등록 (오늘부터 시작해서 오늘 수업이 1회차로 차감되게)
  const addPassToMemberInline = async (memberObj, passData) => {
    let newPasses = [...(memberObj.passes || [])];
    let createdPass;
    if (Array.isArray(passData)) {
      const created = passData.map(p => ({ id: uid(), ...p, usedSessions: 0, sessionDates: [] }));
      newPasses = newPasses.concat(created);
      createdPass = created[created.length - 1];
    } else {
      createdPass = { id: uid(), ...passData, usedSessions: 0, sessionDates: [] };
      newPasses.push(createdPass);
    }
    const updatedMember = { ...memberObj, passes: newPasses };
    const newMembers = members.map(m => m.id === memberObj.id ? updatedMember : m);
    setMembers(newMembers);
    await saveKey(K.members, newMembers);
    return { updatedMember, createdPass };
  };

  const smallGroupDay = (d) => d.getDay() === 2 || d.getDay() === 4;
  const todayYMD = toYMD(new Date());
  
  // ⭐ 자동 일정 미리 계산 (회수 기반)
  // 각 회원의 활성 수강권 기준 — 남은 회수만큼만 가까운 날짜부터 자동 등록
  // sessions에 이미 들어가있는 미래 등록(차감/미차감 무관)도 계산에 포함
  const autoSlotsForMembers = useMemo(() => {
    const map = new Map(); // member_id → Set("YYYY-MM-DD_HH:MM")
    members.forEach(m => {
      if (!m.fixedSlots || m.fixedSlots.length === 0) return;
      
      // 활성 패스 후보: 
      //  - archived 아니고
      //  - 시작일/만료일 있고
      //  - 만료일이 오늘 이후 (아직 안 끝남)
      //  - 회수 남아있음 (다 안 씀)
      // → 그 중 시작일 가장 빠른 1개만 활성
      const activePasses = (m.passes || []).filter(p => 
        !p.archived 
        && p.startDate && p.expiryDate
        && todayYMD <= p.expiryDate
        && (p.usedSessions || 0) < (p.totalSessions || 0)
      );
      if (activePasses.length === 0) return;
      activePasses.sort((a, b) => (a.startDate || '').localeCompare(b.startDate || ''));
      const validPass = activePasses[0]; // 가장 빠른 1개만 활성
      
      const totalSessions = validPass.totalSessions || 0;
      const used = validPass.usedSessions || 0;
      // 이 패스로 "미래" sessions에 등록된 회수 (passId 기준)
      // ⭐ 오늘(todayYMD) 수업은 이미 used에 반영되므로 미래 카운트에서 제외 → 내일부터가 미래
      const tomorrowYMD = toYMD(addDays(new Date(), 1));
      let futureRegistered = 0;
      const futureSessKeys = new Set();
      Object.entries(sessions).forEach(([k, s]) => {
        const sDate = k.split('_')[0];
        if (sDate < tomorrowYMD) return; // 오늘까지는 과거 취급 (used에 이미 반영)
        const myPart = (s?.participants || []).find(p => p.memberId === m.id);
        if (!myPart) return;
        // 이 슬롯에 본인이 이미 박혀있으면 (cancelled든 reserved든) 자동 추천 X
        // → sessions에 본인이 들어있는 슬롯은 강사가 명시적으로 처리한 거니까 자동이 끼어들면 안 됨
        futureSessKeys.add(k);
        // 차감 카운트(futureRegistered)는 cancelled 회원은 제외
        if (myPart.cancelled || myPart.status === 'cancelled_advance' || myPart.status === 'cancelled_sameday' || myPart.status === 'cancelled_by_teacher') return;
        if (myPart.passId === validPass.id) futureRegistered++;
      });
      
      const remaining = totalSessions - used - futureRegistered;
      if (remaining <= 0) return;
      
      // 패스 startDate부터 만료일까지 fixedSlots 매칭 날짜를 가까운 순서로 remaining만큼 채움
      // ⭐ 자동 표시는 "내일부터" — 오늘 수업은 일정 화면에서 따로 처리, 자동 추천은 미래만
      const slots = new Set();
      const startBase = validPass.startDate > tomorrowYMD ? validPass.startDate : tomorrowYMD;
      const cursor = new Date(startBase);
      const limit = new Date(validPass.expiryDate);
      while (cursor <= limit && slots.size < remaining) {
        const cYMD = toYMD(cursor);
        const cDow = cursor.getDay();
        const isHol = HOLIDAYS.has(cYMD);
        const isHold = validPass.holdStart && validPass.holdEnd && cYMD >= validPass.holdStart && cYMD <= validPass.holdEnd;
        if (!isHol && !isHold) {
          for (const fs of m.fixedSlots) {
            if (fs.dow !== cDow) continue;
            const k = `${cYMD}_${fs.time}`;
            if (futureSessKeys.has(k)) continue; // 확정 등록 우선
            if (slots.has(k)) continue;
            slots.add(k);
            if (slots.size >= remaining) break;
          }
        }
        cursor.setDate(cursor.getDate() + 1);
      }
      
      if (slots.size > 0) map.set(m.id, slots);
    });
    return map;
  }, [members, sessions, todayYMD]);

  // 개인레슨 고정 시간 자동 일정 (수강권별 fixedSlots)
  const privateAutoSlots = useMemo(
    () => computePrivateAutoSlots(members, sessions, closedDays),
    [members, sessions, closedDays]
  );

  // 🔧 개인/소그룹 표시를 세션에 명시적으로 기록 (회원 앱이 이 값을 보고 개인레슨을 숨김/표시)
  //    오늘 이후 세션 중 category가 없는 것만 한 번 채움. 참가자 classType도 같이 맞춤.
  const categoryBackfillDone = useRef(false);
  useEffect(() => {
    // 세션이 바뀔 때마다 category 없는 세션만 채움 (예약 승인 등 다른 경로로 생긴 세션 포함)
    if (!members.length || !Object.keys(sessions || {}).length) return;
    const todayStr = toYMD(new Date());
    let changed = false;
    const next = { ...sessions };
    Object.keys(sessions).forEach(key => {
      const sess = sessions[key];
      if (!sess || sess.category) return;
      const dateStr = key.slice(0, 10);
      // 오늘 기준 60일 전 수업부터 채움 (지난 수업도 개인/소그룹 표시가 맞게)
      const fromD = new Date(); fromD.setDate(fromD.getDate() - 60);
      if (dateStr < toYMD(fromD)) return;
      const time = key.slice(11);
      const alive = (sess.participants || []).filter(p => !p.cancelled && p.status !== 'cancelled_advance' && p.status !== 'cancelled_sameday');
      if (alive.length === 0) return;
      const hasPrivate = alive.some(p => p.classType === '개인');
      const hasGroupPass = alive.some(p => {
        const pass = members.find(m => m.id === p.memberId)?.passes?.find(pp => pp.id === p.passId);
        return pass?.category === 'group';
      });
      const category = hasPrivate ? 'private' : (hasGroupPass || (groupSlots || []).includes(time)) ? 'group' : 'private';
      const participants = (sess.participants || []).map(p => {
        if (category === 'private') return p.classType === '개인' ? p : { ...p, classType: '개인' };
        return p;
      });
      next[key] = { ...sess, category, participants };
      changed = true;
    });
    if (changed) {
      setSessions(next);
      saveKey(K.sessions, next);
    }
  }, [members, sessions, groupSlots]);

  // 그날의 모든 수업을 시간순으로 모음 (확정 + 자동추천)
  const getDayClasses = (date) => {
    const ymd = toYMD(date);
    const isHol = HOLIDAYS.has(ymd);
    if (isHol) return { isHoliday: true, items: [] };

    const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
    const isPast = date < todayStart;
    const dow = date.getDay();

    // 1) 확정된 수업 (sessions에서 이 날짜로 시작하는 모든 키)
    const explicit = [];
    Object.keys(sessions).forEach(key => {
      if (key.startsWith(ymd + '_')) {
        const time = key.slice(ymd.length + 1);
        const sess = sessions[key];
        // 살아있는 참여자 (cancelled 제외)
        const aliveParticipants = (sess?.participants || []).filter(p =>
          !p.cancelled 
          && p.status !== 'cancelled_advance' 
          && p.status !== 'cancelled_sameday'
        );
        if (sess) {
          // 개인/소그룹 판단 순서:
          //  1) 수업 편집에서 저장한 명시값(sess.category)이 최우선
          //  2) 참석자 중 classType === '개인' 있으면 개인
          //  3) 참석자 수강권 중 소그룹(group) 수강권이 있으면 소그룹 (그룹 슬롯 밖 시간이어도)
          //  4) 그 외엔 그룹 슬롯 시간이면 소그룹, 아니면 개인
          const hasPrivate = aliveParticipants.some(p => p.classType === '개인');
          const hasGroupPass = aliveParticipants.some(p => {
            if (!p.memberId || !p.passId) return false;
            const pass = members.find(m => m.id === p.memberId)?.passes?.find(pp => pp.id === p.passId);
            return pass?.category === 'group';
          });
          const isGroupSlot = groupSlots.includes(time);
          const category = (sess.category === 'group' || sess.category === 'private')
            ? sess.category
            : hasPrivate ? 'private' : (hasGroupPass || isGroupSlot) ? 'group' : 'private';
          explicit.push({
            time,
            category,
            isAuto: false,
            note: sess.note,
            classNote: sess.classNote,
            participants: [...sess.participants].sort((a, b) => {
              if (a.isTrial && !b.isTrial) return 1;
              if (!a.isTrial && b.isTrial) return -1;
              return 0;
            }),
            sessionKey: key,
          });
        }
      }
    });

    // 2) 자동 추천 (회원 fixedSlots 기반) - 미래 날짜만, 그룹 슬롯에만
    // 회수 기반: autoSlotsForMembers Map(member_id → Set of "YYYY-MM-DD_HH:MM")에 미리 계산된 거 사용
    const autoItems = [];
    if (!isPast) {
      groupSlots.forEach(time => {
        const slotStr = `${ymd}_${time}`;
        const autoMembers = members.filter(m => 
          autoSlotsForMembers.get(m.id)?.has(slotStr)
        );
        if (autoMembers.length === 0) return;
        
        // 이 시간에 확정 슬롯이 있는 경우
        const existingExplicit = explicit.find(e => e.time === time);
        if (existingExplicit) {
          // 확정 슬롯에 아직 안 들어간 자동 회원만 골라서 "추가 예정"으로 합침
          const existingIds = new Set(
            (existingExplicit.participants || []).map(p => p.memberId)
          );
          const missingAuto = autoMembers.filter(m => !existingIds.has(m.id));
          if (missingAuto.length > 0) {
            // 확정 슬롯에 autoAppend 정보 부착 — 카드에서 "+이름" 흐리게 표시
            existingExplicit.autoAppend = missingAuto.map(m => ({ 
              memberId: m.id, memberName: m.name 
            }));
          }
          return; // autoItems에는 별도로 안 넣음 (확정 카드에 합침)
        }
        
        // 확정 슬롯 없으면 통째로 자동 카드
        autoItems.push({
          time,
          category: 'group',
          isAuto: true,
          participants: autoMembers.map(m => ({ memberId: m.id, memberName: m.name })),
        });
      });
    }

    // 2-b) 개인레슨 자동 일정 (개인 수강권 고정 시간) — 같은 시간에 다른 수업이 있으면 표시 안 함
    privateAutoSlots.forEach((entries, key) => {
      if (!key.startsWith(ymd + '_')) return;
      const time = key.slice(ymd.length + 1);
      if (explicit.some(e => e.time === time) || autoItems.some(a => a.time === time)) return;
      autoItems.push({
        time,
        category: 'private',
        isAuto: true,
        participants: entries.map(({ member, pass }) => ({
          memberId: member.id, memberName: member.name, passId: pass.id, classType: '개인',
        })),
      });
    });

    // 3) 고정 반복 빈 수업 (참여자 없어도 항상 표시)
    const RECURRING_EMPTY = [
      { dow: 1, time: '19:30', startDate: '2026-07-20' }, // 월요일 19:30 (7/20부터)
    ];
    const recurringItems = [];
    RECURRING_EMPTY.forEach(({ dow: rdow, time, startDate }) => {
      if (dow !== rdow) return;
      if (ymd < startDate) return;
      // 이미 explicit에 같은 시간대 있으면 패스
      if (explicit.some(e => e.time === time)) return;
      recurringItems.push({
        time,
        category: 'group',
        isAuto: false,
        participants: [],
        isRecurring: true,
      });
    });

    const items = [...explicit, ...autoItems, ...recurringItems].sort((a, b) => a.time.localeCompare(b.time));
    return { isHoliday: false, isPast, items };
  };

  // 다음 수업 찾기 (오늘 이후, 가장 가까운 시간)
  const findNextClassKey = () => {
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const todayStr = toYMD(now);
    
    // 1) 오늘 남은 수업 중 가장 빠른 거
    for (const date of days) {
      const ymd = toYMD(date);
      const dayInfo = getDayClasses(date);
      if (dayInfo.isHoliday || dayInfo.isPast) continue;
      
      for (const item of dayInfo.items) {
        if (item.isAuto) continue;
        const [hh, mm] = item.time.split(':').map(Number);
        const itemMin = hh * 60 + mm;
        // 오늘이면 현재 시각 이후만
        if (ymd === todayStr && itemMin <= nowMin) continue;
        return `${ymd}_${item.time}`;
      }
    }
    return null;
  };
  const nextClassKey = findNextClassKey();

  // Swipe to change weeks
  const touchStartRef = useRef(null);
  const handleTouchStart = (e) => {
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const handleTouchEnd = (e) => {
    if (!touchStartRef.current) return;
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    if (Math.abs(dx) > 120 && Math.abs(dy) < 60) {
      if (dx > 0) setWeekStart(addDays(weekStart, -7));
      else setWeekStart(addDays(weekStart, 7));
    }
    touchStartRef.current = null;
  };

  // 카드 탭 핸들러: 확정 카드면 그 카드 모달, 자동 카드면 그 시간대로 새 모달
  const onCardClick = (date, item) => {
    if (HOLIDAYS.has(toYMD(date))) return;
    // 자동 카드: 전체가 자동 후보 / 확정 카드: autoAppend(추가 예정 자동 회원)만
    const autoFill = item.isAuto 
      ? item.participants 
      : (item.autoAppend && item.autoAppend.length > 0 ? item.autoAppend : null);
    setSlotModal({
      date,
      time: item.time,
      existing: sessions[`${toYMD(date)}_${item.time}`],
      autoFill,
      category: item.category,
    });
  };

  // "수업 완료" — 그 슬롯의 미처리(reserved) 회원 전원을 출석+차감 처리
  const completeSession = async (date, item) => {
    const dateStr = toYMD(date);
    // 미래 수업 완료 방지
    const today = toYMD(new Date());
    if (dateStr > today) {
      if (!confirm(`${dateStr}은 아직 지나지 않은 날짜예요.\n미래 수업을 완료 처리하면 출석·차감이 잘못될 수 있어요.\n그래도 처리할까요?`)) return;
    }
    const key = `${dateStr}_${item.time}`;
    const sess = sessions[key];
    if (!sess?.participants?.length) { toast('처리할 참여자가 없어요'); return; }
    const cat = item.category === 'private' ? 'private' : 'group';

    const newParts = sess.participants.map(p => {
      // 취소/노쇼는 건드리지 않음
      if (p.cancelled || p.status === 'no_show') return p;
      // 이미 출석이고 passId도 있으면 그대로 (정상 처리된 것)
      if (p.status === 'attended' && (p.passId || p.isTrial || !p.memberId)) return p;
      // attended인데 passId 없는 경우도 아래에서 재처리 (차감 누락 케이스)
      const next = { ...p, status: 'attended' };
      // 체험/게스트는 차감 없음
      if (next.isTrial || !next.memberId) return next;
      // passId 이미 있으면 그대로 (저장 시 차감됨)
      if (next.passId) return next;
      // passId 없으면 회수 남은 패스 우선 매칭
      const member = (members || []).find(m => m.id === next.memberId);
      if (!member?.passes?.length) return next;
      // 그날 유효한(만료 전·시작 후) 패스
      const valid = member.passes.filter(pp =>
        !pp.archived && pp.startDate && pp.expiryDate
        && pp.startDate <= dateStr && pp.expiryDate >= dateStr
      );
      const hasRoom = pp => (pp.sessionDates || []).length < (pp.totalSessions || 0);
      // 우선순위: 카테고리 일치+회수남음 → 카테고리 일치
      // ⚠️ 다른 카테고리 수강권(소그룹 수업에 개인레슨권 등)으로는 절대 차감하지 않음
      const sameCat = valid.filter(pp => pp.category === cat || (cat === 'group' && !pp.category));
      const matched = sameCat.find(pp => hasRoom(pp)) || sameCat[0];
      if (matched) {
        next.passId = matched.id;
        next.totalSessions = matched.totalSessions;
        const dates = matched.sessionDates || [];
        next.sessionNumber = dates.includes(dateStr) ? dates.length : dates.length + 1;
      }
      return next;
    });

    await saveSession(date, item.time, { ...sess, participants: newParts });
    const n = newParts.filter(p => !p.cancelled && p.status === 'attended' && !p.isTrial).length;
    toast(`✓ 수업 완료 — ${n}명 출석 처리`);
  };

  // 슬롯에 아직 출석 안 됐거나, 출석됐어도 passId 없는 정규 회원이 있는지
  const hasPendingAttendance = (date, item) => {
    const sess = sessions[`${toYMD(date)}_${item.time}`];
    if (!sess?.participants?.length) return false;
    return sess.participants.some(p =>
      !p.isTrial && !p.cancelled && p.status !== 'no_show' &&
      (p.status !== 'attended' || (!p.passId && p.memberId))
    );
  };

  // 슬롯이 처리 완료됐는지 (출석한 정규 회원 1명 이상 + 미처리 없음)
  const isSessionDone = (date, item) => {
    const sess = sessions[`${toYMD(date)}_${item.time}`];
    if (!sess?.participants?.length) return false;
    const attended = sess.participants.filter(p => !p.isTrial && p.status === 'attended' && !p.cancelled);
    return attended.length > 0 && !hasPendingAttendance(date, item);
  };

  // "+ 수업 추가" 버튼: 새 수업 모달 (시간/카테고리 선택부터)
  const onAddClass = (date) => {
    if (HOLIDAYS.has(toYMD(date))) return;
    setSlotModal({
      date,
      time: null, // 시간 미정 (모달에서 선택)
      existing: null,
      autoFill: null,
      category: null, // 카테고리 미정
      isNew: true,
    });
  };

  return (
    <div className="px-3 pb-28 pt-2" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
      {/* Week navigator */}
      <div className="flex items-center justify-between mb-3">
        <button onClick={() => setWeekStart(addDays(weekStart, -7))} className="p-1.5 rounded-lg" style={{ color: theme.ink, backgroundColor: theme.cardAlt }}>
          <ChevronLeft size={16} />
        </button>
        <div className="text-center">
          <div className="text-[12px]" style={{ color: theme.inkMute, fontFamily: theme.serif, fontStyle: 'italic' }}>{weekStart.getFullYear()}년</div>
          <div className="font-bold" style={{ color: theme.ink }}>
            {weekStart.getMonth() + 1}월 {weekStart.getDate()}일 ~ {addDays(weekStart, 4).getDate()}일
          </div>
        </div>
        <button onClick={() => setWeekStart(addDays(weekStart, 7))} className="p-1.5 rounded-lg" style={{ color: theme.ink, backgroundColor: theme.cardAlt }}>
          <ChevronRight size={16} />
        </button>
      </div>

      <div className="flex justify-between items-center mb-3">
        <button onClick={() => setWeekStart(startOfWeek(new Date()))} className="text-[12px] underline-offset-2 hover:underline" style={{ color: theme.accent }}>
          이번 주로
        </button>
        <button onClick={() => setSlotsManagerOpen(true)}
          className="rounded-full flex items-center justify-center transition-all"
          style={{
            width: 28, height: 28,
            backgroundColor: theme.accentSoft,
            color: theme.accent,
            border: `1px solid ${theme.accent}33`,
          }}
          title="소그룹 시간 관리"
          aria-label="소그룹 시간 관리">
          <Clock size={14} />
        </button>
      </div>

      {/* Day list */}
      <div className="space-y-4">
        {days.map((d, dayIdx) => {
          const ymd = toYMD(d);
          const isToday = ymd === todayYMD;
          const isHol = HOLIDAYS.has(ymd);
          const isClosed = isClosedDay(ymd);
          const isTueThu = d.getDay() === 2 || d.getDay() === 4;
          const dayInfo = getDayClasses(d);
          
          return (
            <div key={dayIdx}>
              {/* Day header */}
              <div className="flex items-baseline gap-2.5 pb-2 mb-2"
                style={{ borderBottom: `1px solid ${theme.line}` }}>
                <div style={{
                  fontFamily: theme.serif, fontSize: 24, fontWeight: 600,
                  color: isHol || isClosed ? theme.danger : theme.ink, lineHeight: 1,
                }}>
                  {d.getDate()}
                </div>
                <div className="font-semibold text-[13px]"
                  style={{ color: isHol || isClosed ? theme.danger : isToday ? theme.accent2 : theme.inkSoft }}>
                  {WEEK_KR[d.getDay()]}요일
                </div>
                {isToday && !isHol && !isClosed && (
                  <div className="ml-auto text-[11px]"
                    style={{ color: theme.accent2, fontFamily: theme.serif, fontStyle: 'italic', fontWeight: 500 }}>
                    오늘
                  </div>
                )}
                {isHol && (
                  <div className="ml-auto text-[10px]"
                    style={{ color: theme.danger, fontFamily: theme.serif, fontStyle: 'italic' }}>
                    공휴일
                  </div>
                )}
                {isClosed && !isHol && (
                  <div className="ml-auto text-[10px]"
                    style={{ color: theme.danger, fontFamily: theme.serif, fontStyle: 'italic' }}>
                    휴강
                  </div>
                )}
                {/* 화/목 휴강 토글 (공휴일 아닐 때만) */}
                {isTueThu && !isHol && (
                  <button onClick={() => toggleClosedDay(ymd)}
                    className={`text-[10px] px-2 py-0.5 rounded-full ${isToday || isClosed ? '' : 'ml-auto'}`}
                    style={{
                      color: isClosed ? theme.danger : theme.inkMute,
                      border: `1px solid ${isClosed ? theme.danger + '60' : theme.line}`,
                      backgroundColor: isClosed ? theme.dangerBg : 'transparent',
                    }}>
                    {isClosed ? '휴강 해제' : '휴강 표시'}
                  </button>
                )}
              </div>

              {/* Day content */}
              {isHol ? (
                <div className="text-center py-3 italic" style={{ color: theme.inkMute, fontFamily: theme.serif }}>
                  — 공휴일 —
                </div>
              ) : isClosed ? (
                <div className="text-center py-3 italic" style={{ color: theme.inkMute, fontFamily: theme.serif }}>
                  — 휴강{closedDays.find(c => c.date === ymd)?.reason ? ` · ${closedDays.find(c => c.date === ymd).reason}` : ''} —
                </div>
              ) : dayInfo.items.length === 0 ? (
                <>
                  <div className="text-center py-3 italic" style={{ color: theme.inkMute, fontFamily: theme.serif, fontSize: 13 }}>
                    — 수업 없음 —
                  </div>
                  <button onClick={() => onAddClass(d)}
                    className="w-full py-2 rounded-xl text-[12px] mt-1"
                    style={{ border: `1px dashed ${theme.line}`, color: theme.inkMute, backgroundColor: 'transparent' }}>
                    + 수업 추가
                  </button>
                </>
              ) : (
                <>
                  {dayInfo.items.map((item, i) => {
                    const isPrivate = item.category === 'private';
                    const cardKey = `${ymd}_${item.time}`;
                    const isNext = cardKey === nextClassKey;
                    const slotClosed = isClosedSlot(ymd, item.time);
                    const isSwiped = swipedKey === cardKey;
                    
                    if (slotClosed) {
                      return (
                        <div key={cardKey}
                          className="rounded-xl mb-1.5 px-3 py-2.5 flex items-center justify-between"
                          style={{ backgroundColor: theme.cardAlt, border: `1px solid ${theme.line}` }}>
                          <div className="flex items-center gap-2">
                            <span style={{ fontFamily: theme.serif, fontSize: 15, fontWeight: 600, color: theme.inkMute }}>{item.time}</span>
                            <span className="text-[11px] italic" style={{ color: theme.inkMute }}>폐강 (이번만 · 인원 부족)</span>
                          </div>
                          <button onClick={() => toggleClosedSlot(ymd, item.time)}
                            className="text-[10px] px-2.5 py-1 rounded-full"
                            style={{ color: theme.inkMute, border: `1px solid ${theme.line}`, backgroundColor: 'transparent' }}>
                            폐강 해제
                          </button>
                        </div>
                      );
                    }
                    
                    return (
                      <div key={cardKey} className="relative mb-1.5 overflow-hidden rounded-xl">
                        <div className="flex" style={{
                          transform: isSwiped ? 'translateX(-84px)' : 'translateX(0)',
                          transition: 'transform 0.15s ease-out',
                        }}>
                        <div
                        className="rounded-xl"
                        style={{
                          width: '100%',
                          flexShrink: 0,
                          backgroundColor: item.isAuto ? theme.bg : theme.card,
                          border: item.isAuto ? `1px dashed ${theme.line}` 
                                  : isNext ? `1px solid ${theme.accent2}` 
                                  : `1px solid ${theme.line}`,
                        }}
                        onTouchStart={(e) => { e.stopPropagation(); swipeStartX.current = e.touches[0].clientX; }}
                        onTouchMove={(e) => { e.stopPropagation(); }}
                        onTouchEnd={(e) => {
                          e.stopPropagation();
                          if (swipeStartX.current == null) return;
                          const deltaX = e.changedTouches[0].clientX - swipeStartX.current;
                          if (deltaX < -40) setSwipedKey(cardKey);
                          else if (deltaX > 20) setSwipedKey(null);
                          swipeStartX.current = null;
                        }}>
                        <div onClick={() => isSwiped ? setSwipedKey(null) : onCardClick(d, item)}
                          className="px-3 py-2.5 flex gap-3 cursor-pointer">
                        {/* Time block */}
                        <div className="flex flex-col justify-center pr-3 flex-shrink-0"
                          style={{ minWidth: 56, borderRight: `1px solid ${theme.line}` }}>
                          <div style={{
                            fontFamily: theme.serif, fontSize: 18, fontWeight: 600,
                            color: item.isAuto ? theme.inkMute : theme.ink,
                            letterSpacing: '-0.02em', lineHeight: 1,
                          }}>
                            {item.time}
                          </div>
                          <div className="text-[9px] mt-1 font-bold uppercase tracking-wider"
                            style={{ color: isPrivate ? theme.accent2 : theme.accent }}>
                            {isPrivate ? '개인' : '소그룹'}
                          </div>
                          {/* 여석 표시 (소그룹만) */}
                          {!isPrivate && !item.isAuto && (() => {
                            const SLOT_CAP = 5;
                            const activeCount = item.participants.filter(p => !p.cancelled && p.status !== 'no_show').length;
                            const remaining = Math.max(0, SLOT_CAP - activeCount);
                            const color = remaining === 0 ? theme.danger : remaining <= 1 ? theme.warn : theme.inkMute;
                            return (
                              <div className="text-[9px] mt-0.5 font-medium"
                                style={{ color }}>
                                {remaining === 0 ? '마감' : `여석 ${remaining}`}
                              </div>
                            );
                          })()}
                        </div>

                        {/* Content */}
                        <div className="flex-1 min-w-0">
                          {item.classNote && !item.isAuto && (
                            <div className="text-[11px] mb-1 italic"
                              style={{ color: theme.inkSoft }}>
                              {item.classNote}
                            </div>
                          )}
                          {/* 일반 회원 (체험자 아님) */}
                          {(() => {
                            const regulars = item.participants.filter(p => !p.isTrial);
                            const trials = item.participants.filter(p => p.isTrial);
                            return (
                              <>
                                {regulars.length > 0 && (
                                  <div className="text-[12.5px] leading-snug"
                                    style={{
                                      color: item.isAuto ? theme.inkMute : theme.ink,
                                      fontStyle: item.isAuto ? 'italic' : 'normal',
                                    }}>
                                    {regulars.map((p, j) => {
                                      const isCancelled = !!p.cancelled;
                                      const isCharged = p.cancelled === 'charged';
                                      // 이름 fallback
                                      const rName = p.memberName || (members || []).find(m => m.id === p.memberId)?.name || '(이름 없음)';
                                      // 회차 재계산
                                      let snText = null;
                                      if (!isCancelled && !p.isTrial && isPartCharged(p, { date: toYMD(d), time: item.time })) {
                                        const rMem = p.passId ? (members || []).find(m => m.id === p.memberId) : null;
                                        const rPass = rMem?.passes?.find(pp => pp.id === p.passId);
                                        if (rPass) {
                                          const rDates = [...(rPass.sessionDates || [])].sort();
                                          const rIdx = rDates.indexOf(toYMD(d));
                                          // 이미 sessionDates에 있으면 그 순번, 없으면 다음 순번 (오늘 수업)
                                          const rSn = rIdx >= 0 ? rIdx + 1 : Math.min(rDates.length + 1, rPass.totalSessions);
                                          snText = `${rSn}/${rPass.totalSessions}`;
                                        } else if (p.sessionNumber && p.totalSessions) {
                                          snText = `${Math.min(p.sessionNumber, p.totalSessions)}/${p.totalSessions}`;
                                        }
                                      }
                                      return (
                                        <React.Fragment key={j}>
                                          <span style={{
                                            color: isCharged ? theme.danger : 'inherit',
                                            textDecoration: isCancelled ? 'line-through' : 'none',
                                          }}>
                                            <span style={{ fontWeight: 600 }}>{rName}</span>
                                            {snText && (
                                              <span style={{ color: theme.inkMute, fontSize: 11, fontWeight: 400 }}>
                                                {' '}({snText})
                                              </span>
                                            )}
                                          </span>
                                          {j < regulars.length - 1 && <span style={{ color: theme.inkMute }}> · </span>}
                                        </React.Fragment>
                                      );
                                    })}
                                  </div>
                                )}
                                {trials.length > 0 && (
                                  <div className="text-[11.5px] leading-snug mt-0.5"
                                    style={{ color: theme.accent2 }}>
                                    {trials.map((p, j) => {
                                      const isCancelled = !!p.cancelled;
                                      const isCharged = p.cancelled === 'charged';
                                      return (
                                        <React.Fragment key={j}>
                                          <span style={{
                                            color: isCharged ? theme.danger : isCancelled ? theme.inkMute : theme.accent2,
                                            textDecoration: isCancelled ? 'line-through' : 'none',
                                          }}>
                                            <span style={{ fontWeight: 500 }}>{p.memberName}</span>
                                            <span style={{ color: theme.inkMute, fontSize: 10, marginLeft: 3 }}>체험</span>
                                          </span>
                                          {j < trials.length - 1 && <span style={{ color: theme.inkMute }}> · </span>}
                                        </React.Fragment>
                                      );
                                    })}
                                  </div>
                                )}
                                {/* 확정 카드에 아직 안 들어간 자동(고정) 회원 — 흐리게 "추가 예정" 표시 */}
                                {item.autoAppend && item.autoAppend.length > 0 && (
                                  <div className="text-[11.5px] leading-snug mt-0.5"
                                    style={{ color: theme.inkMute, fontStyle: 'italic' }}>
                                    {item.autoAppend.map((p, j) => (
                                      <React.Fragment key={`aa-${j}`}>
                                        <span style={{ fontWeight: 500 }}>+ {p.memberName}</span>
                                        {j < item.autoAppend.length - 1 && <span> · </span>}
                                      </React.Fragment>
                                    ))}
                                    <span style={{ fontSize: 10, marginLeft: 3 }}>고정 · 탭해서 추가</span>
                                  </div>
                                )}
                              </>
                            );
                          })()}
                        </div>
                        </div>
                        {/* 수업 완료 버튼 / 완료 표시 */}
                        {!item.isAuto && hasPendingAttendance(d, item) && (
                          <div className="px-3 pb-2.5" style={{ paddingLeft: 71 }}>
                            <button
                              onClick={(e) => { e.stopPropagation(); completeSession(d, item); }}
                              className="text-[12px] font-semibold px-3 py-1.5 rounded-lg"
                              style={{ backgroundColor: theme.accent, color: '#FFF', border: 'none' }}>
                              ✓ 수업 완료
                            </button>
                          </div>
                        )}
                        {!item.isAuto && !hasPendingAttendance(d, item) && isSessionDone(d, item) && (
                          <div className="px-3 pb-2.5" style={{ paddingLeft: 71 }}>
                            <span className="text-[11px] font-medium px-2 py-1 rounded-md inline-flex items-center gap-1"
                              style={{ backgroundColor: theme.cardAlt2, color: theme.inkMute }}>
                              ✓ 수업 완료됨
                            </span>
                          </div>
                        )}
                      </div>
                        <div style={{ minWidth: 84, flexShrink: 0 }}>
                          <button onClick={() => { toggleClosedSlot(ymd, item.time); setSwipedKey(null); }}
                            className="w-full h-full text-[12px] font-bold text-white"
                            style={{ backgroundColor: theme.inkMute }}>
                            폐강 처리
                          </button>
                        </div>
                        </div>
                      </div>
                    );
                  })}
                  <button onClick={() => onAddClass(d)}
                    className="w-full py-2 rounded-xl text-[11px] mt-1"
                    style={{ border: `1px dashed ${theme.line}`, color: theme.inkMute, backgroundColor: 'transparent' }}>
                    + 수업 추가
                  </button>
                </>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-4 text-[11px] text-center italic" style={{ color: theme.inkMute, fontFamily: theme.serif }}>
        — 흐린 카드는 자동 표시 · 탭해서 확정 —
      </div>

      {slotModal && (
        <SessionEditor
          slot={slotModal} members={members} setMembers={setMembers} saveMembers={saveMembers} groupSlots={groupSlots}
          toast={toast} goto={goto}
          onMoveParticipant={moveParticipant}
          onConvertTrial={convertTrialToMemberInline}
          onAddPass={addPassToMemberInline}
          closedDays={closedDays}
          trials={trials}
          onSendSMS={onSendSMS}
          onClose={() => setSlotModal(null)}
          onSave={async (data) => {
            // ⭐ "수업 삭제" 버튼 — 참여자만 비우는 게 아니라 이 날짜/시간 항목 자체를 통째로 삭제
            if (data.__delete) {
              const delDate = data.date ? new Date(data.date + 'T00:00:00') : slotModal.date;
              await saveSession(delDate, data.time || slotModal.time, null, data.originalKey);
              setSlotModal(null);
              toast('삭제되었어요');
              return;
            }
            const saveTime = data.time || slotModal.time;
            const saveDate = data.date ? new Date(data.date + 'T00:00:00') : slotModal.date;
            const newKey = `${toYMD(saveDate)}_${saveTime}`;
            const oldKey = data.originalKey;
            const isMoving = oldKey && oldKey !== newKey;
            const isDelete = false; // 빈 수업도 저장 (삭제는 수업삭제 버튼으로만)

            // 다른 슬롯으로 이동하는데 그 자리에 이미 다른 수업이 있으면 막기
            if (isMoving && !isDelete && sessions[newKey] && sessions[newKey].participants?.length > 0) {
              toast('이미 그 시간에 수업이 있어요. 다른 시간을 골라주세요.');
              return;
            }

            await saveSession(saveDate, saveTime, data, oldKey);
            setSlotModal(null);
            toast(isMoving && !isDelete ? '옮겨졌어요' : isDelete ? '삭제되었어요' : '저장되었어요');
          }}
        />
      )}

      {closeDlg && (() => {
        const ymd = closeDlg.ymd;
        const info = getDayClasses(fromYMD(ymd));
        const times = [...new Set((info.items || []).map(it => it.time).filter(Boolean))].sort();
        const pmTimes = times.filter(t => t >= '12:00');
        const amTimes = times.filter(t => t < '12:00');
        const closedT = closeDlg.part === 'pm' ? pmTimes : closeDlg.part === 'am' ? amTimes : times;
        const openT = closeDlg.part === 'pm' ? amTimes : closeDlg.part === 'am' ? pmTimes : [];
        const draft = closeDlg.part === 'all'
          ? defaultClosureNotice({ date: ymd, reason: closeDlg.reason })
          : partialClosureDraft(ymd, closeDlg.part, closeDlg.reason, closedT, openT);
        const headline = closeDlg.edited ? closeDlg.headline : draft.headline;
        const msg = closeDlg.edited ? closeDlg.msg : draft.msg;
        const set = (x) => setCloseDlg({ ...closeDlg, ...x });
        const pick = (on) => ({ backgroundColor: on ? theme.accent : theme.card, color: on ? '#FFF' : theme.ink, border: `1px solid ${on ? theme.accent : theme.line}` });
        const save = async () => {
          if (closeDlg.part !== 'all' && closedT.length === 0) { toast(`${closeDlg.part === 'pm' ? '오후' : '오전'}에 잡힌 수업이 없어요`); return; }
          const notice = { on: closeDlg.notify, who: 'all', banner: true, popup: false, headline, msg, postFrom: closeDlg.postFrom };
          let add;
          if (closeDlg.part === 'all') {
            add = [{ date: ymd, reason: closeDlg.reason, notice }];
          } else {
            add = closedT.map((t, i) => ({
              date: ymd, time: t, reason: closeDlg.reason,
              notice: i === 0 ? { ...notice, group: closeDlg.part } : { on: false },
            }));
          }
          const rest = closedDays.filter(c => !(c.date === ymd && (closeDlg.part === 'all' ? !c.time : closedT.includes(c.time))));
          const next = [...rest, ...add].sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
          setClosedDays(next);
          await saveKey(K.closedDays, next);
          setCloseDlg(null);
          toast(closeDlg.part === 'all' ? '휴강으로 표시했어요' : `${closeDlg.part === 'pm' ? '오후' : '오전'} 수업 ${closedT.length}개를 휴강했어요`);
        };
        const dow = WEEK_KR[fromYMD(ymd).getDay()];
        return (
          <Modal open={true} onClose={() => setCloseDlg(null)} title={`${ymd.slice(5).replace('-', '/')} (${dow}) 휴강 등록`} maxWidth="max-w-sm">
            <div className="space-y-3">
              <div className="space-y-1.5">
                <div className="text-[12px] font-bold" style={{ color: theme.ink }}>어떤 수업을 쉬나요?</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {[['all', '하루 전체'], ['am', '오전만'], ['pm', '오후만']].map(([k, l]) => (
                    <button key={k} onClick={() => set({ part: k })} className="h-10 rounded-lg text-[12px] font-semibold" style={pick(closeDlg.part === k)}>{l}</button>
                  ))}
                </div>
                <div className="text-[11px]" style={{ color: theme.inkSoft }}>
                  쉬는 수업: {closedT.length ? closedT.join(' · ') : '없음'}{openT.length ? `  ·  진행: ${openT.join(' · ')}` : ''}
                </div>
              </div>
              <div className="space-y-1">
                <label htmlFor="close-reason" className="text-[12px] font-bold" style={{ color: theme.ink }}>사유 (선택)</label>
                <input id="close-reason" value={closeDlg.reason} placeholder="예: 연말, 휴가, 워크숍" onChange={e => set({ reason: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg text-[13px]" style={{ border: `1px solid ${theme.line}`, backgroundColor: theme.card }} />
              </div>
              <div className="space-y-1.5">
                <div className="text-[12px] font-bold" style={{ color: theme.ink }}>회원앱에 공지할까요?</div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button onClick={() => set({ notify: true })} className="h-10 rounded-lg text-[12px] font-semibold" style={pick(closeDlg.notify)}>공지해요</button>
                  <button onClick={() => set({ notify: false })} className="h-10 rounded-lg text-[12px] font-semibold" style={pick(!closeDlg.notify)}>공지 안 해요</button>
                </div>
              </div>
              {closeDlg.notify && (
                <>
                  <div className="space-y-1">
                    <label htmlFor="close-post" className="text-[12px] font-bold" style={{ color: theme.ink }}>게시 시작일</label>
                    <input id="close-post" type="date" value={closeDlg.postFrom} max={ymd} onChange={e => set({ postFrom: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg text-[13px]" style={{ border: `1px solid ${theme.line}`, backgroundColor: theme.card }} />
                    <div className="text-[10.5px]" style={{ color: theme.inkSoft }}>이날부터 휴강일까지 회원앱 홈에 떠요</div>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-baseline justify-between">
                      <label htmlFor="close-headline" className="text-[12px] font-bold" style={{ color: theme.ink }}>배너 제목</label>
                      {closeDlg.edited && <button onClick={() => set({ edited: false })} className="text-[11px] underline" style={{ color: theme.accent }}>처음 문구로 되돌리기</button>}
                    </div>
                    <input id="close-headline" value={headline} onChange={e => set({ edited: true, headline: e.target.value, msg })}
                      className="w-full px-3 py-2 rounded-lg text-[13px]" style={{ border: `1px solid ${theme.line}`, backgroundColor: theme.card }} />
                    <label htmlFor="close-msg" className="block text-[12px] font-bold pt-1" style={{ color: theme.ink }}>안내 문구</label>
                    <textarea id="close-msg" value={msg} rows={5} onChange={e => set({ edited: true, msg: e.target.value, headline })}
                      className="w-full px-3 py-2 rounded-lg text-[13px] leading-relaxed" style={{ border: `1px solid ${theme.line}`, backgroundColor: theme.card, resize: 'none' }} />
                  </div>
                </>
              )}
              <div className="flex justify-end gap-2 pt-1">
                <Button variant="ghost" onClick={() => setCloseDlg(null)}>취소</Button>
                <Button icon={Check} onClick={save}>휴강 등록</Button>
              </div>
            </div>
          </Modal>
        );
      })()}

      {slotsManagerOpen && (
        <Modal open={true} onClose={() => setSlotsManagerOpen(false)} title="소그룹 시간 관리" maxWidth="max-w-sm">
          <GroupSlotsManager 
            groupSlots={groupSlots} 
            setGroupSlots={setGroupSlots} 
            toast={toast} 
          />
        </Modal>
      )}
    </div>
  );
}

function MemberSearchPicker({ members, selectedId, onChange, onAdd, existingPartIds = [] }) {
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const inputRef = useRef(null);
  const existingSet = new Set(existingPartIds);

  // 선택된 회원 이름 표시용
  const selectedMember = members.find(m => m.id === selectedId);

  // 검색 필터링 — 이름 부분 매칭 (대소문자/공백 무시)
  const filtered = useMemo(() => {
    const q = (query || '').toLowerCase().replace(/\s+/g, '');
    if (!q) return members;
    return members.filter(m => (m.name || '').toLowerCase().replace(/\s+/g, '').includes(q));
  }, [members, query]);

  const handlePick = (m) => {
    onChange(m.id);
    setQuery(m.name);
    setFocused(false);
    inputRef.current?.blur();
  };

  const handleAdd = () => {
    if (!selectedId) return;
    onAdd();
    setQuery('');
    setFocused(false);
  };

  return (
    <div className="flex gap-2 relative">
      <div className="flex-1 relative">
        <input
          ref={inputRef}
          value={focused ? query : (selectedMember ? selectedMember.name : query)}
          onChange={(e) => { setQuery(e.target.value); if (selectedId) onChange(''); }}
          onFocus={() => { setFocused(true); if (selectedMember) setQuery(''); }}
          onBlur={() => setTimeout(() => setFocused(false), 200)}
          placeholder="회원 이름 검색"
          className="w-full px-3 py-2 rounded-lg text-[13px] outline-none"
          style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}`, color: theme.ink }}
        />
        {focused && (
          <div className="absolute top-full left-0 right-0 mt-1 max-h-64 overflow-y-auto rounded-lg shadow-lg z-50"
            style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}` }}>
            {filtered.length === 0 ? (
              <div className="py-3 px-3 text-[12px] text-center" style={{ color: theme.inkMute }}>
                일치하는 회원이 없어요
              </div>
            ) : (
              filtered.map(m => {
                const already = existingSet.has(m.id);
                return (
                  <button key={m.id}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => !already && handlePick(m)}
                    disabled={already}
                    className="w-full text-left px-3 py-2 text-[13px] active:opacity-70 flex items-center justify-between"
                    style={{
                      color: already ? theme.inkMute : theme.ink,
                      borderBottom: `1px solid ${theme.lineLight}`,
                      opacity: already ? 0.5 : 1,
                      cursor: already ? 'not-allowed' : 'pointer',
                    }}>
                    <span>{m.name}</span>
                    {already && <span className="text-[10px]" style={{ color: theme.inkMute }}>이미 추가됨</span>}
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>
      <Button icon={Plus} onClick={handleAdd} disabled={!selectedId}>추가</Button>
    </div>
  );
}

function SessionEditor({ slot, members, setMembers, saveMembers, groupSlots, toast, onClose, onSave, goto, onMoveParticipant, onConvertTrial, onAddPass, closedDays = [], trials = [], onSendSMS }) {
  const existing = slot.existing;
  const isNewMode = !!slot.isNew;
  
  // 카테고리 (소그룹/개인) - isNew면 사용자가 선택, 아니면 slot.category로
  const [category, setCategory] = useState(() => {
    if (slot.category) return slot.category;
    if (existing?.category === 'group' || existing?.category === 'private') return existing.category;
    if (existing) {
      const hasPrivate = existing.participants?.some(p => p.classType === '개인');
      return hasPrivate ? 'private' : 'group';
    }
    return 'group';
  });
  
  // 시간 - isNew면 처음엔 빈값, 아니면 slot.time
  const [time, setTime] = useState(slot.time || (groupSlots?.[0] || '11:00'));
  // 소그룹 시간을 고정 목록이 아니라 직접 입력하는 중인지 (고정 목록에 없는 시간으로 시작한 기존 수업이면 자동으로 켜줌)
  const [customGroupTime, setCustomGroupTime] = useState(() => slot.time && groupSlots && !groupSlots.includes(slot.time));
  // 날짜 (YYYY-MM-DD 문자열로 관리, input[type=date]와 호환)
  const [date, setDate] = useState(slot.date ? toYMD(slot.date) : toYMD(new Date()));
  // 원래 키 (이동 감지용)
  const originalKey = !isNewMode && slot.date && slot.time ? `${toYMD(slot.date)}_${slot.time}` : null;
  
  // autoFill 멤버를 참가자 객체로 변환하는 헬퍼
  const buildAutoPart = (p) => {
    const m = members.find(x => x.id === p.memberId);
    const pass = m && (
      (p.passId && (m.passes || []).find(x => x.id === p.passId))
      || activePass(m, slot.category === 'private' ? 'private' : 'group')
    );
    // 자동 표시 슬롯은 미래 또는 오늘 수업 전 → reserved로 명시 박음
    const slotDateStr = slot.date ? toYMD(slot.date) : toYMD(new Date());
    const slotTime = slot.time || '';
    const now = new Date();
    const nowYMD = toYMD(now);
    const nowHHMM = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
    const beforeClass = slotDateStr > nowYMD || (slotDateStr === nowYMD && slotTime > nowHHMM);
    return {
      memberId: p.memberId, memberName: p.memberName,
      passId: pass?.id,
      sessionNumber: pass ? pass.usedSessions + 1 : undefined,
      totalSessions: pass?.totalSessions,
      _isAutoAdded: true, // 자동 추천으로 채워진 회원 — X 누르면 의도 물어봄
      ...((p.classType === '개인' || pass?.category === 'private' && slot.category === 'private') ? { classType: '개인' } : {}),
      ...(beforeClass ? { status: 'reserved' } : {}),
    };
  };

  const initial = (() => {
    // 확정 슬롯이 있으면: 기존 참가자 + autoFill(아직 안 들어간 자동 회원) 합침
    if (existing?.participants) {
      const existingIds = new Set(existing.participants.map(p => p.memberId));
      const appended = (slot.autoFill || [])
        .filter(p => !existingIds.has(p.memberId))
        .map(buildAutoPart);
      return [...existing.participants, ...appended];
    }
    // 확정 슬롯 없으면: autoFill 전체를 자동 참가자로
    if (slot.autoFill) {
      return slot.autoFill.map(buildAutoPart);
    }
    return [];
  })();

  const [parts, setParts] = useState(initial);
  const [note, setNote] = useState(existing?.note || '');
  const [classNote, setClassNote] = useState(existing?.classNote || '');
  const [recapFor, setRecapFor] = useState(null); // 관찰 정리 문자 작성 대상 회원
  const [addingMember, setAddingMember] = useState('');
  const [trialName, setTrialName] = useState('');
  const [mode, setMode] = useState('member');
  // 자동 추천 회원 제외 의도 모달
  const [excludeTarget, setExcludeTarget] = useState(null); // { idx, member }
  // 다른 시간대로 이동 — 이동할 참가자 인덱스 (인라인 선택기 표시용)
  const [movingIdx, setMovingIdx] = useState(null);
  // 체험→회원 전환 직후, 그 회원한테 바로 수강권 등록시키는 흐름
  const [passSetupFor, setPassSetupFor] = useState(null); // { idx, member }
  // 이미 회원+수강권 등록을 따로 해둔 경우 — 그 기존 회원과 이 참가자를 연결
  const [linkingIdx, setLinkingIdx] = useState(null);
  const [linkSearch, setLinkSearch] = useState('');

  const addExisting = () => {
    if (!addingMember) return;
    if (parts.some(p => p.memberId === addingMember && !p.cancelled)) { setAddingMember(''); return; }
    const m = members.find(x => x.id === addingMember);
    if (!m) return;
    const preferred = category === 'private' ? 'private' : 'group';
    const pass = activePass(m, preferred) || activePass(m, preferred === 'group' ? 'private' : 'group');
    
    // ⭐ 수업 시작 시각이 안 지났으면 → reserved (출석 처리 X, 차감 X)
    // 출석 처리는 수업 끝난 후 강사가 별도로 'attended' 등으로 변경
    const now = new Date();
    const todayStr = toYMD(now);
    const slotDateStr = slot.date ? toYMD(slot.date) : todayStr;
    const nowHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const isFuture = slotDateStr > todayStr || (slotDateStr === todayStr && time && time > nowHHMM);
    
    setParts([...parts, {
      memberId: m.id, memberName: m.name, passId: pass?.id,
      sessionNumber: pass ? pass.usedSessions + 1 : undefined,
      totalSessions: pass?.totalSessions,
      classType: (pass?.category === 'private' || category === 'private') ? '개인' : undefined,
      ...(isFuture ? { status: 'reserved' } : {}),
    }]);
    setAddingMember('');
  };

  const addTrial = () => {
    if (!trialName.trim()) return;
    setParts([...parts, { memberName: trialName.trim(), isTrial: true }]);
    setTrialName('');
  };

  // 상태 설정 - 'reserved' | 'attended' | 'cancelled_advance' | 'cancelled_sameday' | 'no_show'
  const setStatus = (idx, status, opts = {}) => {
    setParts(parts.map((p, i) => {
      if (i !== idx) return p;
      const next = { ...p, status };
      // 호환성: cancelled 필드도 같이 설정
      if (status === 'cancelled_advance') {
        next.cancelled = 'no_charge';
      } else if (status === 'cancelled_sameday') {
        next.cancelled = opts.charged ? 'charged' : 'no_charge';
      } else if (status === 'no_show') {
        next.cancelled = 'charged';
      } else {
        delete next.cancelled;
      }
      return next;
    }));
  };
  const setCancelled = (idx, kind) => {
    // 호환용 - 기존 코드가 호출
    setParts(parts.map((p, i) => i === idx ? { ...p, cancelled: kind } : p));
  };

  // 출석 처리 — passId 없으면 회수 남은 패스 자동 매칭 (autoMarkAttendance와 동일 규칙)
  const markAttended = (idx) => {
    setParts(parts.map((p, i) => {
      if (i !== idx) return p;
      const next = { ...p, status: 'attended' };
      delete next.cancelled;
      delete next.cancelNote;
      if (next.passId || next.isTrial || !next.memberId) return next;
      const member = (members || []).find(m => m.id === next.memberId);
      if (!member?.passes?.length) return next;
      const candidates = member.passes.filter(pp =>
        !pp.archived && pp.category === (category === 'private' ? 'private' : 'group')
        && pp.startDate && pp.expiryDate
        && pp.startDate <= date && pp.expiryDate >= date
      );
      // 회수 남은 패스 우선, 없으면 첫 후보
      const matched = candidates.find(pp =>
        (pp.sessionDates || []).length < (pp.totalSessions || 0)
      ) || candidates[0];
      if (matched) {
        next.passId = matched.id;
        next.totalSessions = matched.totalSessions;
        // 표시용 회차 = 차감 후 위치 (sessionDates 길이 + 1, 단 이미 든 날이면 그대로)
        const dates = matched.sessionDates || [];
        next.sessionNumber = dates.includes(date) ? dates.length : dates.length + 1;
      }
      return next;
    }));
  };
  const undoCancel = (idx) => {
    setParts(parts.map((p, i) => {
      if (i !== idx) return p;
      const { cancelled, cancelNote, status, ...rest } = p;
      return rest;
    }));
  };

  const titleText = isNewMode ? '새 수업' : '수업 편집';

  return (
    <Modal open={true} onClose={onClose} title={titleText} maxWidth="max-w-md">
      <div className="space-y-4">
        {/* 카테고리 토글 (새 수업뿐 아니라 기존 수업 편집 시에도 전환 가능) */}
        {true && (
          <div>
            <div className="text-xs font-medium mb-2" style={{ color: theme.inkSoft }}>수업 종류</div>
            <div className="flex gap-1 p-1 rounded-xl" style={{ backgroundColor: theme.cardAlt2 }}>
              <button onClick={() => { setCategory('group'); setAddingMember(''); }}
                className="flex-1 py-2 rounded-lg text-sm font-semibold transition-all"
                style={{
                  backgroundColor: category === 'group' ? theme.accent : 'transparent',
                  color: category === 'group' ? '#FFF' : theme.inkMute,
                }}>
                소그룹
              </button>
              <button onClick={() => { setCategory('private'); setAddingMember(''); }}
                className="flex-1 py-2 rounded-lg text-sm font-semibold transition-all"
                style={{
                  backgroundColor: category === 'private' ? theme.accent2 : 'transparent',
                  color: category === 'private' ? '#FFF' : theme.inkMute,
                }}>
                개인레슨
              </button>
            </div>
          </div>
        )}

        {/* 날짜 선택 (항상 편집 가능) */}
        <div>
          <div className="text-xs font-medium mb-2" style={{ color: theme.inkSoft }}>날짜</div>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
            className="px-3 py-2 rounded-lg text-sm w-full"
            style={{ backgroundColor: theme.cardAlt2, border: `1px solid ${theme.line}` }} />
          <div className="text-[11px] mt-1" style={{ color: theme.inkMute }}>
            {fmtKR(fromYMD(date))}
          </div>
        </div>

        {/* 시간 선택 (항상 편집 가능) */}
        <div>
          <div className="text-xs font-medium mb-2" style={{ color: theme.inkSoft }}>시간</div>
          {category === 'group' ? (
            <div>
              <div className="flex gap-1.5 flex-wrap mb-2">
                {(groupSlots || []).map(t => (
                  <button key={t} onClick={() => setTime(t)}
                    className="px-3 py-1.5 rounded-full text-xs font-semibold transition-all"
                    style={{
                      backgroundColor: time === t ? theme.accent : theme.card,
                      color: time === t ? '#FFF' : theme.inkSoft,
                      border: `1px solid ${time === t ? theme.accent : theme.line}`,
                    }}>
                    {t}
                  </button>
                ))}
                <button onClick={() => setCustomGroupTime(true)}
                  className="px-3 py-1.5 rounded-full text-xs font-semibold transition-all"
                  style={{
                    backgroundColor: customGroupTime ? theme.accent2 : theme.card,
                    color: customGroupTime ? '#FFF' : theme.inkSoft,
                    border: `1px solid ${customGroupTime ? theme.accent2 : theme.line}`,
                  }}>
                  + 직접 입력
                </button>
              </div>
              {customGroupTime && (
                <div className="flex items-center gap-2">
                  <input type="time" value={time} onChange={(e) => setTime(e.target.value)}
                    className="px-3 py-2 rounded-lg text-sm"
                    style={{ backgroundColor: theme.cardAlt2, border: `1px solid ${theme.line}`, maxWidth: 140 }} />
                  <span className="text-[11px]" style={{ color: theme.inkMute }}>
                    이번 수업만 — 고정 시간대엔 안 들어가요
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <input type="time" value={time} onChange={(e) => setTime(e.target.value)}
                className="px-3 py-2 rounded-lg text-sm"
                style={{ backgroundColor: theme.cardAlt2, border: `1px solid ${theme.line}`, maxWidth: 140 }} />
              <span className="text-[11px]" style={{ color: theme.inkMute }}>
                분 단위 자유 입력
              </span>
            </div>
          )}
        </div>

        {slot.autoFill && !existing && (
          <div className="text-[12px] p-2 rounded-lg" style={{ backgroundColor: theme.highlight, color: theme.ink }}>
            고정 슬롯에서 자동으로 채워졌어요. 확인 후 저장하시면 수강권이 차감됩니다.
          </div>
        )}

        <div>
          <div className="text-xs font-medium mb-2" style={{ color: theme.inkSoft }}>참여자</div>
          {parts.length === 0 ? (
            <div className="text-xs py-3 text-center rounded-lg" style={{ color: theme.inkMute, backgroundColor: theme.cardAlt }}>아직 없음</div>
          ) : (
            <div className="space-y-1.5">
              {parts.map((p, i) => {
                const isCancelled = !!p.cancelled;
                const isCharged = p.cancelled === 'charged';
                return (
                  <div key={p.memberId || `trial-${i}-${p.memberName || ''}`} className="rounded-lg p-2"
                    style={{
                      backgroundColor: 
                        p.status === 'no_show' || p.cancelled === 'charged' ? theme.dangerBg :
                        p.status === 'cancelled_sameday' ? theme.warnBg :
                        p.status === 'reserved' ? '#F5F4EC' :
                        isCancelled ? theme.cardAlt2 : theme.cardAlt,
                      border: `1px solid ${
                        p.status === 'no_show' || p.cancelled === 'charged' ? '#D19B91' :
                        p.status === 'cancelled_sameday' ? '#C8A366' :
                        theme.lineLight
                      }`,
                      opacity: isCancelled && !isCharged ? 0.7 : 1,
                    }}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium" style={{
                          color: p.status === 'no_show' || isCharged ? theme.danger : theme.ink,
                          textDecoration: isCancelled ? 'line-through' : 'none',
                          cursor: (!p.isTrial && p.memberId && goto) ? 'pointer' : 'default',
                        }}
                          onClick={(!p.isTrial && p.memberId && goto) ? (e) => {
                            e.stopPropagation();
                            onClose?.();
                            goto('members', { openId: p.memberId });
                          } : undefined}>
                          {p.memberName || (members || []).find(m => m.id === p.memberId)?.name || '(이름 없음)'}
                          {(!p.isTrial && p.memberId && goto) && <span style={{ fontSize: 10, color: theme.inkMute, marginLeft: 3 }}>›</span>}
                        </span>
                        {(() => {
                          if (p.isTrial || !p.passId || !p.memberId || isCancelled || p.status === 'reserved') return null;
                          const mem = (members || []).find(m => m.id === p.memberId);
                          const pass = mem?.passes?.find(pp => pp.id === p.passId);
                          if (!pass) {
                            return p.sessionNumber && p.totalSessions ? <Chip tone="accent" size="sm">{p.sessionNumber}/{p.totalSessions}</Chip> : null;
                          }
                          const dates = [...(pass.sessionDates || [])].sort();
                          const dateStr = toYMD(date instanceof Date ? date : new Date(date));
                          const idx = dates.indexOf(dateStr);
                          const sn = idx >= 0 ? idx + 1 : dates.length + 1;
                          const total = pass.totalSessions || p.totalSessions;
                          // 저장된 값과 재계산 값이 다르면 경고 표시
                          return <Chip tone="accent" size="sm">{sn}/{total}</Chip>;
                        })()}
                        {p.isTrial && <Chip tone="peach" size="sm">체험</Chip>}
                        {p.classType === '개인' && <Chip tone="accent" size="sm">개인</Chip>}
                        {/* 상태 칩 */}
                        {p.status === 'reserved' && <Chip tone="accent" size="sm">예약 확정</Chip>}
                        {p.status === 'no_show' && <Chip tone="danger" size="sm">노쇼</Chip>}
                        {p.status === 'cancelled_advance' && <Chip tone="neutral" size="sm">예약 취소</Chip>}
                        {p.status === 'cancelled_by_teacher' && <Chip tone="neutral" size="sm">강사 제외</Chip>}
                        {p.status === 'cancelled_sameday' && <Chip tone="warn" size="sm">당일 취소{p.cancelled === 'charged' ? ' (차감)' : ''}</Chip>}
                        {/* 호환: 옛 데이터 */}
                        {!p.status && p.cancelled === 'no_charge' && <Chip tone="neutral" size="sm">취소(미차감)</Chip>}
                        {!p.status && p.cancelled === 'charged' && <Chip tone="danger" size="sm">취소(차감)</Chip>}
                      </div>
                      {/* X 버튼은 활성 회원만 - 취소/노쇼 기록은 통계 보존 위해 유지 (상태 해제로 풀거나 그대로 둠) */}
                      {!isCancelled && p.status !== 'no_show' && (
                        <div className="flex items-center gap-0.5">
                          {onMoveParticipant && originalKey && !p.isTrial && (
                            <button onClick={() => setMovingIdx(movingIdx === i ? null : i)}
                              className="px-1.5 py-1 rounded text-[10px] font-bold" style={{ color: theme.accent }}>
                              ↔ 이동
                            </button>
                          )}
                          {p.isTrial && onConvertTrial && (
                            <button onClick={async () => {
                              const matchedTrial = trials.find(t => t.name === p.memberName && t.status !== '회원전환');
                              if (!matchedTrial) {
                                toast('체험 탭에서 해당 이름을 찾을 수 없어요');
                                return;
                              }
                              const newMember = await onConvertTrial(matchedTrial);
                              if (newMember) {
                                // 이 세션의 참가자도 정식 회원으로 갱신 (체험 표시 제거)
                                setParts(prevParts => prevParts.map((x, j) => j === i
                                  ? { memberId: newMember.id, memberName: newMember.name, classType: category === 'private' ? '개인' : undefined, ...(x.status ? { status: x.status } : {}) }
                                  : x
                                ));
                                // 바로 이어서 수강권 등록 (오늘부터 시작 → 오늘 수업이 1회차로 차감되게)
                                if (onAddPass) setPassSetupFor({ idx: i, member: newMember });
                              }
                            }}
                              className="px-1.5 py-1 rounded text-[10px] font-bold" style={{ color: theme.accent2 }}>
                              ✓ 정식 전환
                            </button>
                          )}
                          {p.isTrial && (
                            <button onClick={() => { setLinkingIdx(linkingIdx === i ? null : i); setLinkSearch(''); }}
                              className="px-1.5 py-1 rounded text-[10px] font-bold" style={{ color: theme.accent }}>
                              🔗 회원 연결
                            </button>
                          )}
                          {!p.isTrial && p.memberId && !p.passId && onAddPass && (() => {
                            const mem = (members || []).find(m => m.id === p.memberId);
                            if (!mem) return null;
                            return (
                              <button onClick={() => setPassSetupFor({ idx: i, member: mem })}
                                className="px-1.5 py-1 rounded text-[10px] font-bold" style={{ color: theme.accent2 }}>
                                + 수강권 등록
                              </button>
                            );
                          })()}
                          <button onClick={() => {
                            // 자동 추천으로 들어온 회원이면 의도 모달
                            if (p._isAutoAdded) {
                              setExcludeTarget({ idx: i, member: p });
                            } else {
                              setParts(parts.filter((_, j) => j !== i));
                            }
                          }} className="p-1 rounded" style={{ color: theme.danger }}>
                            <X size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                    {/* 이동할 시간대 선택 (같은 날짜 안에서만) */}
                    {movingIdx === i && (
                      <div className="flex flex-wrap gap-1.5 mt-2 p-2 rounded-lg" style={{ backgroundColor: theme.cardAlt2 }}>
                        <span className="text-[10.5px] w-full mb-0.5" style={{ color: theme.inkMute }}>같은 날 다른 시간으로 이동:</span>
                        {(groupSlots?.length > 0 ? groupSlots : ['09:30', '11:00', '13:00', '19:20', '20:50'])
                          .filter(t => t !== time)
                          .map(t => (
                            <button key={t} onClick={async () => {
                              const ok = await onMoveParticipant(p, originalKey, t);
                              if (ok) {
                                setParts(parts.filter((_, j) => j !== i));
                                setMovingIdx(null);
                              }
                            }}
                              className="px-2.5 py-1 rounded-full text-[11px] font-bold"
                              style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}`, color: theme.ink }}>
                              {fmtTime24(t)}
                            </button>
                          ))}
                      </div>
                    )}
                    {linkingIdx === i && (
                      <div className="mt-2 p-2 rounded-lg" style={{ backgroundColor: theme.cardAlt2 }}>
                        <div className="text-[10.5px] mb-1.5" style={{ color: theme.inkMute }}>
                          이미 등록해둔 회원 검색해서 연결 (수강권도 이미 있으면 자동으로 잡혀요):
                        </div>
                        <input
                          value={linkSearch}
                          onChange={(e) => setLinkSearch(e.target.value)}
                          placeholder="회원 이름 검색"
                          className="w-full px-2.5 py-1.5 rounded-lg text-[12px] mb-1.5"
                          style={{ border: `1px solid ${theme.line}`, backgroundColor: theme.card, color: theme.ink }}
                          autoFocus
                        />
                        {linkSearch.trim() && (
                          <div className="space-y-1 max-h-40 overflow-y-auto">
                            {(members || [])
                              .filter(m => m.name.includes(linkSearch.trim()))
                              .slice(0, 8)
                              .map(m => {
                                const pass = activePass(m, category === 'private' ? 'private' : 'group');
                                return (
                                  <button key={m.id} onClick={() => {
                                    setParts(parts.map((x, j) => j === i
                                      ? {
                                          memberId: m.id, memberName: m.name,
                                          passId: pass?.id,
                                          sessionNumber: pass ? pass.usedSessions + 1 : undefined,
                                          totalSessions: pass?.totalSessions,
                                          classType: (pass?.category === 'private' || category === 'private') ? '개인' : undefined,
                                        }
                                      : x
                                    ));
                                    setLinkingIdx(null);
                                    setLinkSearch('');
                                    toast(pass ? `${m.name}님 연결됨 (수강권 자동 연결)` : `${m.name}님 연결됨 (수강권 없음 — 회원 탭에서 확인해주세요)`);
                                  }}
                                    className="w-full text-left px-2.5 py-1.5 rounded-lg text-[12px] flex items-center justify-between"
                                    style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}` }}>
                                    <span>{m.name}</span>
                                    <span style={{ color: pass ? theme.accent : theme.inkMute, fontSize: 10 }}>
                                      {pass ? `${pass.type} · ${pass.usedSessions}/${pass.totalSessions}` : '활성 수강권 없음'}
                                    </span>
                                  </button>
                                );
                              })}
                            {(members || []).filter(m => m.name.includes(linkSearch.trim())).length === 0 && (
                              <div className="text-[11px] text-center py-1.5" style={{ color: theme.inkMute }}>검색 결과 없어요</div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                    {p.cancelNote && (
                      <div className="text-[10px] mt-1" style={{ color: theme.inkMute }}>메모: {p.cancelNote}</div>
                    )}
                    {/* 상태 변경 버튼 */}
                    {!isCancelled && p.status !== 'no_show' ? (
                      <div className="flex gap-1 mt-1.5 flex-wrap">
                        {(p.status !== 'attended' || (!p.passId && !p.isTrial && p.memberId)) && (
                          <button onClick={() => markAttended(i)}
                            className="text-[11px] px-2 py-0.5 rounded-md font-semibold"
                            style={{ color: '#FFF', backgroundColor: theme.accent, border: `1px solid ${theme.accent}` }}>
                            ✓ 출석
                          </button>
                        )}
                        <button onClick={() => setStatus(i, 'cancelled_advance')}
                          className="text-[11px] px-2 py-0.5 rounded-md"
                          style={{ color: theme.inkMute, border: `1px solid ${theme.line}` }}>
                          예약 취소
                        </button>
                        <button onClick={() => {
                          const charged = confirm('당일 취소 — 차감하시겠어요?\n\n[확인] 차감\n[취소] 미차감');
                          setStatus(i, 'cancelled_sameday', { charged });
                        }}
                          className="text-[11px] px-2 py-0.5 rounded-md"
                          style={{ color: '#5E4520', border: `1px solid #C8A366` }}>
                          당일 취소
                        </button>
                        <button onClick={() => setStatus(i, 'no_show')}
                          className="text-[11px] px-2 py-0.5 rounded-md"
                          style={{ color: theme.danger, border: `1px solid ${theme.danger}` }}>
                          노쇼
                        </button>
                      </div>
                    ) : (
                      <button onClick={() => undoCancel(i)}
                        className="text-[11px] mt-1.5 px-2 py-0.5 rounded-md"
                        style={{ color: theme.accent, border: `1px solid ${theme.accent}` }}>
                        상태 해제
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex gap-1 text-[12px]">
          <button onClick={() => setMode('member')} className="flex-1 py-1.5 rounded-md"
            style={{
              backgroundColor: mode === 'member' ? theme.accent : 'transparent',
              color: mode === 'member' ? theme.card : theme.inkSoft,
              border: `1px solid ${theme.line}`,
            }}>회원</button>
          <button onClick={() => setMode('trial')} className="flex-1 py-1.5 rounded-md"
            style={{
              backgroundColor: mode === 'trial' ? theme.accent : 'transparent',
              color: mode === 'trial' ? theme.card : theme.inkSoft,
              border: `1px solid ${theme.line}`,
            }}>체험 / 게스트</button>
        </div>

        {mode === 'member' ? (
          <MemberSearchPicker
            members={members.filter(m => activePass(m, category === 'private' ? 'private' : 'group'))}
            selectedId={addingMember}
            onChange={setAddingMember}
            onAdd={addExisting}
            existingPartIds={parts.filter(p => !p.cancelled).map(p => p.memberId)}
          />
        ) : (
          <div className="flex gap-2">
            <Input value={trialName} onChange={(e) => setTrialName(e.target.value)} placeholder="이름 (예: 박세린)" />
            <Button icon={Plus} onClick={addTrial}>추가</Button>
          </div>
        )}

        <Field label="수업기록 (선택)">
          <Input value={classNote} onChange={(e) => setClassNote(e.target.value)} placeholder="예: 우파비스타코나아사나" />
          <div className="text-[10px] mt-1" style={{ color: theme.inkMute }}>
            ↻ 수업기록 탭과 자동 연동
          </div>
        </Field>

        {category === 'private' && onSendSMS && (() => {
          const activePriv = parts.find(p => p.memberId && !p.isTrial);
          const mem = activePriv ? (members || []).find(m => m.id === activePriv.memberId) : null;
          if (!mem) return null;
          return (
            <Button variant="soft" onClick={() => setRecapFor(mem)}>
              📋 {mem.name}님 관찰 정리 문자 작성
            </Button>
          );
        })()}

        <Field label="메모 (선택)">
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="예: open class" />
        </Field>

        <div className="flex justify-between gap-2 pt-2">
          {existing && (
            <Button variant="danger" size="sm" icon={Trash2} onClick={() => onSave({ __delete: true, time, date, originalKey })}>수업 삭제</Button>
          )}
          <div className="flex gap-2 ml-auto">
            <Button variant="ghost" onClick={onClose}>취소</Button>
            <Button icon={Check} onClick={() => {
              // ⭐ 참가자들의 classType을 현재 선택된 카테고리에 맞춰 동기화
              // (이게 없으면 개인↔소그룹 전환해도 목록 화면이 참가자의 예전 classType을 보고 되돌려버림)
              const syncedParts = parts.map(p => {
                if (category === 'private') return { ...p, classType: '개인' };
                // 소그룹으로 전환 시 '개인' 표시 제거
                if (p.classType === '개인') { const { classType, ...rest } = p; return rest; }
                return p;
              });
              onSave({ participants: syncedParts, note, classNote, time, date, originalKey, category });
            }}>저장</Button>
          </div>
        </div>
      </div>

      {/* 자동 추천 회원 제외 의도 모달 */}
      {excludeTarget && (
        <Modal open={true} onClose={() => setExcludeTarget(null)} title={`${excludeTarget.member.memberName} 회원 제외`} maxWidth="max-w-sm">
          <div className="space-y-3">
            <div className="text-[13px]" style={{ color: theme.inkSoft }}>
              자동 추천에서 빼는 이유를 알려주세요. 회원 앱에도 반영돼요.
            </div>

            {/* 옵션 1: 이날만 못 와요 */}
            <button
              onClick={() => {
                // 그 회원을 제외 + status='cancelled_by_teacher'로 슬롯 저장
                // 그러려면 일단 parts에서 빼고, 저장 시 의도된 회원을 cancelled 상태로 넣어야 함
                // 단순화: 그 회원을 parts에서 cancelled_by_teacher 상태로 박아두고, 저장 시 같이 저장
                setParts(parts.map((p, i) =>
                  i === excludeTarget.idx
                    ? {
                        memberId: p.memberId, memberName: p.memberName,
                        passId: p.passId, sessionNumber: p.sessionNumber, totalSessions: p.totalSessions,
                        status: 'cancelled_by_teacher',
                        cancelled: 'no_charge',
                        cancelNote: '강사 제외 (이날만)',
                      }
                    : p
                ));
                setExcludeTarget(null);
                toast?.('저장하면 이날만 제외돼요');
              }}
              className="w-full text-left p-3 rounded-lg active:scale-95"
              style={{ backgroundColor: theme.cardAlt, border: `1px solid ${theme.line}` }}>
              <div className="text-[13px] font-semibold" style={{ color: theme.ink }}>이날만 못 와요</div>
              <div className="text-[11px] mt-0.5" style={{ color: theme.inkMute }}>
                이 날짜만 1회 제외 · 다음 주는 다시 자동으로 잡혀요
              </div>
            </button>

            {/* 옵션 2: 고정 해제 */}
            <button
              onClick={async () => {
                // 회원의 fixedSlots에서 (dow, time) 제거
                const memberId = excludeTarget.member.memberId;
                const targetDow = (date ? fromYMD(date) : new Date()).getDay();
                const targetTime = time;
                const updated = (members || []).map(m => {
                  if (m.id !== memberId) return m;
                  return {
                    ...m,
                    fixedSlots: (m.fixedSlots || []).filter(fs => !(fs.dow === targetDow && fs.time === targetTime)),
                  };
                });
                if (saveMembers) await saveMembers(updated);
                else setMembers?.(updated);
                // parts에서도 제거
                setParts(parts.filter((_, j) => j !== excludeTarget.idx));
                setExcludeTarget(null);
                toast?.('고정 시간을 해제했어요');
              }}
              className="w-full text-left p-3 rounded-lg active:scale-95"
              style={{ backgroundColor: theme.cardAlt, border: `1px solid ${theme.line}` }}>
              <div className="text-[13px] font-semibold" style={{ color: theme.ink }}>이 고정 시간 해제</div>
              <div className="text-[11px] mt-0.5" style={{ color: theme.inkMute }}>
                앞으로 이 요일·시간에 자동 추천 안 됨 · 회원 fixedSlots에서 삭제
              </div>
            </button>

            <button onClick={() => setExcludeTarget(null)}
              className="w-full py-2 rounded-lg text-[12px]"
              style={{ color: theme.inkMute }}>
              취소
            </button>
          </div>
        </Modal>
      )}
      {passSetupFor && onAddPass && (
        <PassEditor
          member={passSetupFor.member}
          closedDays={closedDays}
          onClose={() => setPassSetupFor(null)}
          onSave={async (data, rewardSourceId, mayBonusUsed) => {
            const { createdPass } = await onAddPass(passSetupFor.member, data);
            // 이 세션의 참가자한테 방금 만든 수강권 연결 → 저장하면 오늘 수업이 1회차로 정상 차감
            setParts(prevParts => prevParts.map((x, j) => j === passSetupFor.idx
              ? { ...x, passId: createdPass.id, sessionNumber: 1, totalSessions: createdPass.totalSessions }
              : x
            ));
            setPassSetupFor(null);
            toast('수강권 등록 완료 · 저장하면 오늘 수업이 1회차로 차감돼요');
          }}
        />
      )}
      {recapFor && onSendSMS && (
        <RecapComposerModal
          member={recapFor}
          onClose={() => setRecapFor(null)}
          onSave={async (bodyStatus, lastClass, keyPoints, direction) => {
            if (!setMembers) return;
            const newEntry = {
              id: `recap_${toYMD(new Date())}_${Date.now()}`,
              date: date,
              classType: '개인레슨 관찰 정리',
              bodyState: (bodyStatus || []).filter(Boolean).join('\n'),
              afterChange: (lastClass || []).filter(Boolean).join('\n'),
              memo: [
                keyPoints?.length ? `[기억할 내용]\n${keyPoints.filter(Boolean).join('\n')}` : '',
                direction ? `[앞으로 방향]\n${direction}` : '',
              ].filter(Boolean).join('\n\n'),
              autoGenerated: false,
            };
            const updatedMembers = members.map(m =>
              m.id === recapFor.id ? { ...m, progressLog: [...(m.progressLog || []), newEntry] } : m
            );
            setMembers(updatedMembers);
            await saveKey(K.members, updatedMembers);
            toast('경과에 저장했어요');
          }}
          onSend={(bodyStatus, lastClass, keyPoints, direction) => {
            onSendSMS({
              phone: recapFor.phone, name: recapFor.name,
              template: SMS_TEMPLATES.privateLessonRecap(recapFor, bodyStatus, lastClass, keyPoints, direction),
            });
            setRecapFor(null);
          }}
        />
      )}
    </Modal>
  );
}

function RecapComposerModal({ member, onClose, onSave, onSend }) {
  const [bodyStatus, setBodyStatus] = useState('');
  const [lastClass, setLastClass] = useState('');
  const [keyPoints, setKeyPoints] = useState('');
  const [direction, setDirection] = useState('');
  const [saved, setSaved] = useState(false);
  const toLines = (s) => s.split('\n').map(l => l.trim()).filter(Boolean);
  const isEmpty = !bodyStatus.trim() && !lastClass.trim() && !keyPoints.trim() && !direction.trim();

  return (
    <Modal open={true} onClose={onClose} title={`${member.name}님 관찰 정리`} sub="한 줄에 하나씩 적어주세요">
      <div className="space-y-3">
        <Field label="현재 몸 상태 (관찰 포인트, 줄바꿈으로 구분)">
          <textarea
            value={bodyStatus} onChange={(e) => { setBodyStatus(e.target.value); setSaved(false); }}
            placeholder={'예:\n목이 살짝 앞으로 나와 있고, 어깨도 안쪽으로 말려있는 편이에요\n골반은 앞으로 살짝 기울어져 있어요'}
            rows={4}
            className="w-full px-3 py-2 rounded-lg text-[12.5px]"
            style={{ border: `1px solid ${theme.line}`, backgroundColor: theme.card, color: theme.ink }}
          />
        </Field>
        <Field label="지난 수업 내용 (동작/자세, 줄바꿈으로 구분)">
          <textarea
            value={lastClass} onChange={(e) => { setLastClass(e.target.value); setSaved(false); }}
            placeholder={'예:\n손의 4지점, 발의 4지점\n수리야 나마스카라 A'}
            rows={3}
            className="w-full px-3 py-2 rounded-lg text-[12.5px]"
            style={{ border: `1px solid ${theme.line}`, backgroundColor: theme.card, color: theme.ink }}
          />
        </Field>
        <Field label="기억할 내용 (핵심 포인트, 줄바꿈으로 구분)">
          <textarea
            value={keyPoints} onChange={(e) => { setKeyPoints(e.target.value); setSaved(false); }}
            placeholder={'예:\n손의 4지점, 발의 4지점'}
            rows={2}
            className="w-full px-3 py-2 rounded-lg text-[12.5px]"
            style={{ border: `1px solid ${theme.line}`, backgroundColor: theme.card, color: theme.ink }}
          />
        </Field>
        <Field label="앞으로 수업 방향 (한두 문장)">
          <textarea
            value={direction} onChange={(e) => { setDirection(e.target.value); setSaved(false); }}
            placeholder="예: 무리하게 늘리기보다는, 먼저 몸의 긴장을 풀고 기본 정렬을 찾아가는 데 집중할 예정이에요."
            rows={2}
            className="w-full px-3 py-2 rounded-lg text-[12.5px]"
            style={{ border: `1px solid ${theme.line}`, backgroundColor: theme.card, color: theme.ink }}
          />
        </Field>
        <div className="flex gap-2">
          <Button
            variant="soft"
            disabled={isEmpty}
            onClick={async () => {
              await onSave(toLines(bodyStatus), toLines(lastClass), toLines(keyPoints), direction.trim());
              setSaved(true);
            }}>
            {saved ? '✓ 경과에 저장됨' : '💾 경과에 저장'}
          </Button>
          <Button
            disabled={isEmpty}
            onClick={() => onSend(toLines(bodyStatus), toLines(lastClass), toLines(keyPoints), direction.trim())}>
            문자 미리보기로 이동
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/* =========================================================
   Members View + Detail
   ========================================================= */
function MembersView({ members, setMembers, sessions, setSessions, groupSlots, closedDays = [], toast, onSendSMS, pendingOpenId, onConsumeOpenId }) {
  const [openId, setOpenId] = useState(null);
  const [openInitialTab, setOpenInitialTab] = useState(null);
  // 다른 탭에서 특정 회원으로 이동 요청 시 자동으로 상세 열기
  useEffect(() => {
    if (pendingOpenId) {
      setOpenId(pendingOpenId);
      setOpenInitialTab('history');
      onConsumeOpenId?.();
    }
  }, [pendingOpenId]);
  const [adding, setAdding] = useState(false);
  const [photoImporting, setPhotoImporting] = useState(false);
  const [filterType, setFilterType] = useState('all'); // all | group | private
  const [filterStatus, setFilterStatus] = useState('active'); // all | active | expired
  const [search, setSearch] = useState('');

  const saveMembers = async (list) => {
    setMembers(list);
    await saveKey(K.members, list);
  };

  // 안전한 회원 단건 추가/수정 - 항상 최신 members 기준 (stale closure 방지)
  const upsertMember = async (updated) => {
    let nextList = null;
    setMembers(prev => {
      const exists = prev.some(m => m.id === updated.id);
      nextList = exists ? prev.map(m => m.id === updated.id ? updated : m) : [...prev, updated];
      return nextList;
    });
    if (nextList) await saveKey(K.members, nextList);
  };

  const createMember = async (data) => {
    const m = { id: uid(), ...data, passes: [], memoTimeline: [], progressLog: [], createdAt: toYMD(new Date()) };
    await upsertMember(m);
    setAdding(false);
    toast(data.fixedSlots?.length ? '회원 등록 — 고정 슬롯이 일정에 표시됩니다' : '회원이 등록되었어요');
  };

  const handlePhotoImport = async (rows) => {
    const today = toYMD(new Date());
    const normalizePhone = (p) => {
      if (!p) return '';
      const d = String(p).replace(/\D/g, '');
      if (d.length === 11) return `${d.slice(0,3)}-${d.slice(3,7)}-${d.slice(7)}`;
      if (d.length === 10) return `${d.slice(0,3)}-${d.slice(3,6)}-${d.slice(6)}`;
      return p;
    };
    const buildPasses = (m) => {
      const pass = m.pass || {};
      if (!pass.totalSessions && !pass.type) return [];
      const paymentDate = pass.paymentDate || today;
      const startDate = pass.startDate || today;
      const price = Number(pass.price || 0);
      const totalSessions = Number(pass.totalSessions || 0);
      if (!totalSessions) return [];
      const days = Number(pass.days || 42);
      return [{
        id: uid(),
        type: pass.type || `${totalSessions}회 수강권`,
        category: pass.category === 'starter' ? 'group' : (pass.category || 'group'),
        totalSessions, usedSessions: Number(pass.usedSessions || 0), sessionDates: [],
        days, paymentDate, startDate,
        expiryDate: pass.expiryDate || computeExpiry(startDate, days),
        price, note: pass.note || undefined,
      }];
    };
    const newMembers = rows.filter(m => m?.name).map(m => ({
      id: uid(),
      name: String(m.name || '').trim(),
      phone: normalizePhone(m.phone),
      birthYear: m.birthYear || '',
      gender: m.gender || '',
      job: m.job || '',
      yogaExperience: m.yogaExperience || m.experience || '',
      keyPoint: m.keyPoint || m.painPoints || '',
      notes: m.notes || m.memo || '',
      fixedSlots: Array.isArray(m.fixedSlots) ? m.fixedSlots : [],
      passes: buildPasses(m),
      memoTimeline: m.notes ? [{ id: uid(), date: today, text: m.notes }] : [],
      progressLog: [],
      createdAt: today,
    }));
    if (!newMembers.length) { toast('읽어낸 회원 정보가 없어요'); return; }
    await saveMembers([...members, ...newMembers]);
    setPhotoImporting(false);
    toast(`${newMembers.length}명 회원을 사진에서 등록했어요`);
  };

  const updateMember = async (updated) => {
    await upsertMember(updated);
  };

  const deleteMember = async (id) => {
    // 1) 회원 목록에서 제거
    await saveMembers(members.filter(m => m.id !== id));
    
    // 2) sessions에서 그 회원의 참여 기록 제거 (남은 참여자가 없으면 슬롯 자체 삭제)
    if (sessions && setSessions) {
      const newSessions = {};
      let touched = false;
      Object.entries(sessions).forEach(([key, s]) => {
        if (!s?.participants) { newSessions[key] = s; return; }
        const filtered = s.participants.filter(p => p.memberId !== id);
        if (filtered.length === s.participants.length) {
          newSessions[key] = s; // 변경 없음
          return;
        }
        touched = true;
        if (filtered.length === 0) return; // 슬롯 자체 삭제
        newSessions[key] = { ...s, participants: filtered };
      });
      if (touched) {
        setSessions(newSessions);
        await saveKey(K.sessions, newSessions);
      }
    }
    
    setOpenId(null);
    toast('회원이 삭제되었어요');
  };

  // ───────── 수강이력 수정/삭제 (MemberDetail에서 호출) ─────────
  // sessions 슬롯의 participant status/날짜/시간을 바꾸고 DB 저장.
  // 차감(usedSessions/sessionDates)도 isPartCharged 기준으로 자동 동기화.
  const applyChargeAdjust = async (memberId, passId, oldDateStr, newDateStr, oldCharged, newCharged) => {
    if (!passId) return; // 패스 연결 없으면 차감 처리 대상 아님
    if (oldCharged === newCharged && oldDateStr === newDateStr) return;
    const updatedMembers = members.map(m => {
      if (m.id !== memberId) return m;
      return {
        ...m,
        passes: (m.passes || []).map(p => {
          if (p.id !== passId) return p;
          let sessionDates = [...(p.sessionDates || [])];
          let used = p.usedSessions || 0;
          // 옛 차감 제거
          if (oldCharged) {
            const idx = sessionDates.lastIndexOf(oldDateStr);
            if (idx >= 0) sessionDates.splice(idx, 1);
            used = Math.max(0, used - 1);
          }
          // 새 차감 추가
          if (newCharged) {
            sessionDates.push(newDateStr);
            used = Math.min(p.totalSessions ?? used + 1, used + 1);
          }
          return { ...p, sessionDates, usedSessions: used };
        }),
      };
    });
    setMembers(updatedMembers);
    await saveKey(K.members, updatedMembers);
  };

  const saveHistoryRecord = async (rec, updated) => {
    // rec: 기존 기록 {memberId, memberName, passId, date, time, status, sessionNumber, totalSessions}
    // updated: {date, time, status}
    const oldKey = `${rec.date}_${rec.time}`;
    const newKey = `${updated.date}_${updated.time}`;
    const oldDateTime = { date: rec.date, time: rec.time };
    const newDateTime = { date: updated.date, time: updated.time };
    const oldPart = { status: rec.status, cancelled: rec.cancelled, passId: rec.passId, memberId: rec.memberId };
    const newPart = { status: updated.status, passId: rec.passId, memberId: rec.memberId };
    const oldCharged = !!(rec.passId && isPartCharged(oldPart, oldDateTime));
    const newCharged = !!(rec.passId && isPartCharged(newPart, newDateTime));

    const next = { ...(sessions || {}) };
    // 옛 슬롯에서 제거
    if (next[oldKey]) {
      const op = (next[oldKey].participants || []).filter(p => p.memberId !== rec.memberId);
      if (op.length) next[oldKey] = { ...next[oldKey], participants: op };
      else delete next[oldKey];
    }
    // 새 슬롯에 추가
    if (!next[newKey]) next[newKey] = { date: updated.date, time: updated.time, participants: [] };
    const myPart = {
      memberId: rec.memberId,
      memberName: rec.memberName,
      passId: rec.passId,
      status: updated.status,
      sessionNumber: rec.sessionNumber,
      totalSessions: rec.totalSessions,
    };
    next[newKey] = {
      ...next[newKey],
      participants: [...(next[newKey].participants || []).filter(p => p.memberId !== rec.memberId), myPart],
    };
    setSessions(next);
    await saveKey(K.sessions, next);

    // 차감 동기화
    await applyChargeAdjust(rec.memberId, rec.passId, rec.date, updated.date, oldCharged, newCharged);
  };

  const deleteHistoryRecord = async (rec) => {
    const key = `${rec.date}_${rec.time}`;
    const oldPart = { status: rec.status, cancelled: rec.cancelled, passId: rec.passId, memberId: rec.memberId };
    const oldCharged = !!(rec.passId && isPartCharged(oldPart, { date: rec.date, time: rec.time }));
    const next = { ...(sessions || {}) };
    if (next[key]) {
      const op = (next[key].participants || []).filter(p => p.memberId !== rec.memberId);
      if (op.length) next[key] = { ...next[key], participants: op };
      else delete next[key];
    }
    setSessions(next);
    await saveKey(K.sessions, next);
    // 삭제 = 차감되어 있었으면 회수 되돌리기
    await applyChargeAdjust(rec.memberId, rec.passId, rec.date, rec.date, oldCharged, false);
  };

  // Classify member by active pass category
  const memberCategory = (m) => {
    const activePasses = (m.passes || []).filter(p => !p.archived);
    if (activePasses.length === 0) return null;
    const hasPrivate = activePasses.some(p => p.category === 'private');
    const hasGroup = activePasses.some(p => p.category === 'group');
    if (hasPrivate && hasGroup) return 'both';
    if (hasPrivate) return 'private';
    if (hasGroup) return 'group';
    return null;
  };

  const filtered = members.filter(m => {
    const typeOk = filterType === 'all' ? true :
      filterType === 'private' ? (memberCategory(m) === 'private' || memberCategory(m) === 'both') :
      filterType === 'group' ? (memberCategory(m) === 'group' || memberCategory(m) === 'both') : true;
    const statusOk = filterStatus === 'all' ? true :
      filterStatus === 'active' ? !!activePass(m) :
      filterStatus === 'expired' ? !activePass(m) : true;
    const q = search.trim();
    const searchOk = !q || m.name.includes(q) || (m.phone || '').replace(/-/g, '').includes(q.replace(/-/g, ''));
    return typeOk && statusOk && searchOk;
  });

  const sorted = [...filtered].sort((a, b) => {
    const pa = activePass(a), pb = activePass(b);
    if (!pa && pb) return 1;
    if (pa && !pb) return -1;
    return a.name.localeCompare(b.name, 'ko');
  });

  const counts = {
    all: members.length,
    group: members.filter(m => { const c = memberCategory(m); return c === 'group' || c === 'both'; }).length,
    private: members.filter(m => { const c = memberCategory(m); return c === 'private' || c === 'both'; }).length,
    active: members.filter(m => activePass(m)).length,
    expired: members.filter(m => !activePass(m)).length,
  };

  const openMember = members.find(m => m.id === openId);

  return (
    <div className="px-3 pb-28 pt-2">
      {/* 검색창 */}
      <div className="relative mb-3">
        <input
          value={search} onChange={e => setSearch(e.target.value)}
          placeholder="이름 또는 전화번호 검색"
          className="w-full px-4 py-2 rounded-2xl text-[13px] pr-8"
          style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}`, color: theme.ink, outline: 'none' }}
        />
        {search && (
          <button onClick={() => setSearch('')}
            className="absolute right-2 top-1/2 -translate-y-1/2"
            style={{ color: theme.inkMute }}>
            <X size={14} />
          </button>
        )}
      </div>
      <div className="flex items-center gap-1.5 mb-3">
        {/* 유효/만료/전체 — 맨 앞, 기본값 유효 */}
        <select
          value={filterStatus}
          onChange={e => setFilterStatus(e.target.value)}
          className="px-2 py-1.5 rounded-lg text-[12px] shrink-0"
          style={{
            backgroundColor: theme.accent,
            color: theme.card,
            border: `1px solid ${theme.accent}`,
            fontWeight: 600,
            outline: 'none', appearance: 'none',
            paddingRight: 22,
            backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23ffffff' stroke-width='2.5'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
            backgroundRepeat: 'no-repeat',
            backgroundPosition: 'right 5px center',
          }}>
          <option value="active">유효</option>
          <option value="expired">만료</option>
          <option value="all">전체</option>
        </select>

        {/* 소그룹/개인 드롭다운 */}
        <select
          value={filterType}
          onChange={e => setFilterType(e.target.value)}
          className="px-2 py-1.5 rounded-lg text-[12px] shrink-0"
          style={{
            backgroundColor: filterType !== 'all' ? theme.accent : theme.card,
            color: filterType !== 'all' ? theme.card : theme.inkSoft,
            border: `1px solid ${filterType !== 'all' ? theme.accent : theme.line}`,
            fontWeight: filterType !== 'all' ? 600 : 500,
            outline: 'none', appearance: 'none',
            paddingRight: 22,
            backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='${filterType !== 'all' ? '%23ffffff' : '%238A9088'}' stroke-width='2'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
            backgroundRepeat: 'no-repeat',
            backgroundPosition: 'right 5px center',
          }}>
          <option value="all">수련 유형</option>
          <option value="group">소그룹</option>
          <option value="private">개인</option>
        </select>

        <div className="flex-1" />
        <Button icon={Plus} onClick={() => setAdding(true)}>추가</Button>
      </div>

      {!members.length ? (
        <EmptyState icon={Users} title="아직 등록된 회원이 없어요" />
      ) : sorted.length === 0 ? (
        <EmptyState icon={Users} title="해당 회원이 없어요" />
      ) : (
        <div className="space-y-2">
          {sorted.map(m => <MemberCard key={m.id} member={m} onClick={() => setOpenId(m.id)} closedDays={closedDays} sessions={sessions} />)}
        </div>
      )}
      {adding && <MemberEditor onClose={() => setAdding(false)} onSave={createMember} groupSlots={groupSlots} />}
      {openMember && (
        <MemberDetail
          member={openMember}
          onClose={() => { setOpenId(null); setOpenInitialTab(null); }}
          initialTab={openInitialTab}
          onUpdate={updateMember}
          onDelete={() => deleteMember(openMember.id)}
          onSaveHistory={saveHistoryRecord} onDeleteHistory={deleteHistoryRecord}
          sessions={sessions} setSessions={setSessions} groupSlots={groupSlots} closedDays={closedDays} toast={toast} onSendSMS={onSendSMS}
        />
      )}
    </div>
  );
}

function MemberCard({ member, onClick, closedDays = [], sessions = {} }) {
  const pass = activePass(member);
  const ps = passStatus(pass);
  // 리듬 수련 — sessions의 취소 기록 반영 (취소한 날은 결석 처리)
  const rs = pass ? rhythmStatus(pass, closedDays, getCancelledDatesForPass(sessions, member.id, pass.id), member.fixedSlots, getGroupAttendDates(sessions, member.id)) : null;
  const progress = pass ? (pass.usedSessions / pass.totalSessions) : 0;
  const fixedLabel = member.fixedSlots?.length
    ? member.fixedSlots.map(fs => `${WEEK_KR[fs.dow]}${fs.time}`).join(' · ')
    : null;
  
  // 대상자면 카드 강조
  const isAchiever = rs?.achieved;
  
  // 상태 텍스트 (회수 앞에 인라인 표시)
  const statusText = (() => {
    if (!ps) return null;
    if (rs?.achieved) return { label: '🏆 대상자', color: '#6B5410' };
    if (ps.label === '진행중') return { label: '진행중', color: theme.accent };
    if (ps.label === '시작예정') return { label: '시작예정', color: '#8B6F30' };
    if (ps.label === '홀딩') return { label: '홀딩', color: theme.warn };
    if (ps.label === '완료') return { label: '완료', color: theme.success };
    if (ps.tone === 'danger') return { label: ps.label, color: theme.danger };
    return null;
  })();

  return (
    <div onClick={onClick} className="rounded-2xl p-3.5 cursor-pointer transition-all active:scale-[0.99]"
      style={{
        backgroundColor: theme.card,
        border: isAchiever ? `1.5px solid #C9A961` : `1px solid ${theme.line}`,
        boxShadow: isAchiever ? `0 0 0 3px rgba(201, 169, 97, 0.12)` : 'none',
      }}>
      <div className="flex items-start justify-between mb-2 gap-2">
        <div className="flex-1 min-w-0">
          <div className="font-bold text-[15px]" style={{ color: theme.ink }}>
            {member.name}
          </div>
          {fixedLabel && (
            <div className="text-[10px] mt-0.5" style={{ color: theme.accent }}>
              <Clock size={9} className="inline mb-0.5" /> {fixedLabel}
            </div>
          )}
          {member.keyPoint && (
            <div className="text-[10px] mt-0.5 truncate" style={{ color: theme.accent2, maxWidth: 220 }}>
              ⚠ {member.keyPoint}
            </div>
          )}
        </div>
        <div className="flex flex-col items-end gap-1 flex-shrink-0">
          {member.assessment && <Chip tone="accent" size="sm">분석</Chip>}
        </div>
      </div>

      {pass ? (
        <div>
          <div className="flex justify-between text-[12px] mb-1">
            <span style={{ color: theme.inkSoft }}>{pass.type}</span>
            <span className="tabular-nums">
              {statusText && (
                <span style={{ color: statusText.color, fontWeight: 600, marginRight: 6 }}>
                  {statusText.label}
                </span>
              )}
              <span style={{ fontWeight: 600, color: rs?.achieved ? '#6B5410' : theme.ink }}>
                {ps?.notStarted ? '0/' + pass.totalSessions + '회' : `${pass.usedSessions}/${pass.totalSessions}회`}
                {rs?.achieved && ' ✓'}
              </span>
            </span>
          </div>
          <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: theme.cardAlt }}>
            <div className="h-full rounded-full transition-all"
              style={{
                width: `${ps?.notStarted ? 0 : progress * 100}%`,
                backgroundColor: rs?.achieved ? '#C9A961' : ps?.tone === 'danger' ? theme.danger : theme.accent,
                backgroundImage: rs?.achieved ? 'linear-gradient(90deg, #C9A961, #E5C870)' : 'none',
              }} />
          </div>
          <div className="text-[10px] mt-1 flex justify-between items-center" style={{ color: theme.inkMute }}>
            <span>
              {ps?.notStarted
                ? `시작일: ${pass.startDate}`
                : rs?.achieved 
                  ? <span style={{ color: '#C9A961', fontWeight: 600 }}>{rs.message}</span>
                  : `~ ${pass.expiryDate}`}
              {pass.holdUsed && !ps?.notStarted && !rs?.achieved && (() => {
                const today = toYMD(new Date());
                const isActiveHold = pass.holdStart && pass.holdEnd && today >= pass.holdStart && today <= pass.holdEnd;
                return <span style={{ color: theme.warn }}> · {isActiveHold ? '홀딩 중' : '홀딩 사용함'}</span>;
              })()}
            </span>
            {!ps?.notStarted && !ps?.done && ps?.daysLeft !== undefined && !rs?.achieved && (
              <span style={{ color: ps.daysLeft <= 7 ? theme.danger : theme.inkMute, fontWeight: ps.daysLeft <= 7 ? 600 : 400 }}>
                D-{ps.daysLeft}
              </span>
            )}
            {rs?.achieved && (
              <span style={{ color: '#C9A961', fontWeight: 600 }}>완료</span>
            )}
          </div>
          {/* 도전중 미니 트래커 - 바 안에 텍스트 */}
          {rs?.challenging && (
            <div className="flex items-center gap-2 mt-1.5 px-2.5 py-1 rounded-full"
              style={{ backgroundColor: '#F5EBC8', color: '#6B5410', fontSize: 10 }}>
              <span style={{ fontWeight: 700, flexShrink: 0 }}>🏆 도전중</span>
              <div className="flex-1 h-1 rounded-full overflow-hidden" style={{ backgroundColor: 'rgba(201,169,97,0.25)' }}>
                <div className="h-full" style={{ width: `${Math.min(100, rs.requiredDays > 0 ? (rs.attendedDays / rs.requiredDays) * 100 : 0)}%`, backgroundColor: '#C9A961' }} />
              </div>
              <span style={{ fontWeight: 600, flexShrink: 0 }}>{rs.attendedDays}/{rs.requiredDays}회</span>
            </div>
          )}
        </div>
      ) : (
        <div className="text-[12px]" style={{ color: theme.inkMute }}>활성 수강권 없음</div>
      )}
    </div>
  );
}

function MemberPhotoImport({ onClose, onSave, toast }) {
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [parsed, setParsed] = useState(null);
  const fileRef = useRef();

  const handleFiles = async (files) => {
    const arr = [...images];
    for (const f of files) {
      try {
        // 이미지 자동 압축 (1568px, JPEG 85%) - fetch 에러 방지
        const { data, media_type } = await fileToCompressedBase64(f);
        arr.push({ name: f.name, data, media_type });
      } catch (e) {
        console.error('이미지 처리 실패:', f.name, e);
        if (toast) toast(`이미지 처리 실패: ${f.name}`);
      }
    }
    setImages(arr);
  };

  const analyze = async () => {
    if (!images.length) { toast('사진을 올려주세요'); return; }
    setLoading(true);
    let stage = 'start';
    try {
      stage = 'building_system';
      const system = `당신은 정직한 OCR 어시스턴트입니다. 사진에 **글자로 적혀있는 것만** 읽습니다.

🛑 가장 중요한 규칙 🛑
빈 칸은 빈 칸입니다. 절대 채우지 마세요.

사진에 회원이 자필로 쓴 정보가 있어야만 회원이 존재합니다.
- 빈 신청서 양식 = 회원 없음 → members: []
- 빈 상태기록지 = 회원 없음 → members: []
- 영수증만 있음 = 회원 없음 → members: []

[자주 보내는 사진 종류]
1. **회원권 신청서** — 양식: 성명/주소/연락처/회원권 종류(체크)/방문 경로/결제 방법/결제 금액/결제일/시작일/신청인 서명
   - 회원이 손으로 직접 쓴 글씨가 있어야 회원 정보입니다.
   - 양식만 있고 칸이 비어있으면 빈 양식입니다 → members: []

2. **상태 기록지 (회원용)** — 양식: 성함/출생년도/성별/요가경험/이유/통증부위/생활습관/회복리듬/경계/자유메모
   - 회원이 직접 표시(체크)와 손글씨로 채워야 회원 정보입니다.
   - 양식 글자 (예: "통증·불편 부위", "오래 앉아 있을 때")는 항목 이름일 뿐 회원 정보가 아닙니다.
   - 빈 체크박스만 있으면 빈 양식 → members: []

3. **카드 결제 영수증** — 자동으로 인쇄됨. 회원 정보 0%.
   - 영수증의 [소선요가] 113-29-01795 010-3040-4404 성지호 경기도 남양주시 가운로2길 63 = **요가원·사장님 정보**.
   - 회원이 아닙니다. 절대 회원 데이터에 쓰지 마세요.
   - 영수증에서 가져올 수 있는 건 결제금액, 거래일시뿐.

🛑 동그라미·체크 인식 🛑
회원이 신청서에서 회원권 종류를 고를 때 **동그라미·체크·밑줄**로 표시합니다.
- 사진에서 동그라미·체크·밑줄이 있는 항목만 선택된 것입니다.
- 동그라미가 "3개월권"에 있으면 → "3개월권" 선택. **"스타터B" 절대 X.**
- 표시가 안 보이거나 헷갈리면 빈칸으로 두세요. 추측 금지.

🛑 절대 만들지 말 것 🛑
- 가짜 이름 (강미란, 김미영, ... 어떤 이름도 사진에 없으면 X)
- 가짜 출생년도 (1990, 1985, ... 추측 X)
- 가짜 전화번호 (010-3040-4404는 요가원 번호, 회원 X)
- 가짜 주소
- 사진에 안 보이는 회원권 종류

[빈 응답이 정답인 경우]
사장님은 **빈 양식만 사진 찍어서 보내는 경우가 많습니다**. 
이때 정답은 **{"members": []}** 입니다. 빈 배열이 정답.
가짜 회원을 만들어내면 사장님이 잘못된 회원을 등록하게 되어 **신뢰가 무너집니다.**

[출력 형식 — JSON만, 설명 금지]
{
  "members": [
    // 회원이 손글씨로 쓴 정보가 있을 때만 객체 추가
    {
      "name": "사진에 손글씨로 적힌 이름. 못 읽거나 없으면 \"\"",
      "phone": "사진에 적힌 010-XXXX-XXXX. 없으면 \"\"",
      "birthYear": "사진에 적힌 4자리. 없으면 \"\"",
      "gender": "사진의 체크/표시. 없으면 \"\"",
      "address": "사진에 손글씨로 적힌 주소. 없으면 \"\". 요가원 주소 X",
      "source": "동그라미/체크된 방문 경로. 없으면 \"\"",
      "passType": "동그라미/체크된 회원권 종류. 안 보이면 \"\"",
      "keyPoint": "통증/주의사항. 없으면 \"\"",
      "notes": "기타. 영수증 결제정보(예: 카드결제 530,000원, 2026-04-30)는 여기에. 사업자번호 113-29-01795 절대 X.",
      "pass": {
        "type": "수강권 명칭. 모르면 \"\"",
        "category": "group/private/trial 중 하나. 모르면 \"\"",
        "totalSessions": 0,
        "paymentDate": "영수증 거래일시. 없으면 \"\"",
        "startDate": "신청서 시작일 손글씨. 없으면 \"\"",
        "price": 0,
        "paymentMethod": "카드/계좌이체/현금/지역화폐. 없으면 \"\""
      }
    }
  ]
}

[다시 강조]
빈 양식이면 → {"members": []}
영수증만 있으면 → {"members": []}
손글씨가 흐릿하면 → 그 필드만 ""
거짓 만들지 말고 빈칸이 100배 낫습니다.`;

      stage = 'building_content';
      const content = images.map(img => ({
        type: 'image',
        source: { type: 'base64', media_type: img.media_type, data: img.data },
      }));
      content.push({ type: 'text', text: `소선요가 회원 등록 자료입니다.

🚨 절대 추측하지 마세요. 사진에 손글씨로 적힌 글자만 읽으세요. 🚨

- 영수증의 "성지호"는 사장님(요가원 주인). 회원이 아닙니다.
- "010-3040-4404"는 요가원 전화. 회원이 아닙니다.
- "113-29-01795"는 요가원 사업자번호. 절대 어디에도 쓰지 마세요.
- 회원 정보(이름/전화/생년/주소)는 손으로 쓴 신청서에서만 읽으세요.
- 신청서 글씨가 흐릿하거나 안 보이면 그 필드는 빈 문자열 ""로 두세요.
- 사진에 신청서가 없고 영수증만 있으면 members: []로 반환하세요.

빈칸이 가짜 정보보다 100배 낫습니다.` });

      // base64 클라이언트단 검증 - 진짜 깨끗한지 확인
      stage = 'validating_images';
      for (let i = 0; i < images.length; i++) {
        const img = images[i];
        if (!img.data || typeof img.data !== 'string') throw new Error(`이미지 ${i+1}: 데이터 없음`);
        if (img.data.length < 100) throw new Error(`이미지 ${i+1}: 너무 짧음 (${img.data.length}자)`);
        // base64 문자만 있는지
        const bad = img.data.match(/[^A-Za-z0-9+/=]/);
        if (bad) {
          throw new Error(`이미지 ${i+1} (${img.name}): base64에 잘못된 문자 '${bad[0]}' (코드 ${bad[0].charCodeAt(0)}, 위치 ${bad.index})`);
        }
        if (!img.media_type || !img.media_type.startsWith('image/')) {
          throw new Error(`이미지 ${i+1}: media_type 잘못됨 (${img.media_type})`);
        }
      }

      stage = 'calling_api';
      // 사진 분석은 Opus (가장 강력, 환각 적음)
      const resp = await callClaude([{ role: 'user', content }], system, 'claude-opus-4-5');
      stage = 'parsing_response';
      console.log('[사진 분석] AI 응답:', resp);
      const result = tryParseJSON(resp);
      if (result?.members?.length) {
        // 사장님(요가원) 정보가 회원으로 잘못 들어왔으면 제거 — 가드
        const STUDIO_NAME = '성지호';
        const STUDIO_PHONE = '010-3040-4404';
        const STUDIO_BIZ = '113-29-01795';
        const STUDIO_ADDR_KEYWORDS = ['남양주', '가운로2길', '205호'];
        
        const cleaned = result.members.map(m => {
          const cm = { ...m };
          // 이름이 사장님이면 제거
          if (cm.name === STUDIO_NAME || cm.name?.includes(STUDIO_NAME)) cm.name = '';
          // 전화가 요가원이면 제거
          if (cm.phone === STUDIO_PHONE || cm.phone?.replace(/[^0-9]/g, '') === STUDIO_PHONE.replace(/[^0-9]/g, '')) cm.phone = '';
          // 주소가 요가원이면 제거
          if (cm.address && STUDIO_ADDR_KEYWORDS.some(k => cm.address.includes(k))) cm.address = '';
          // 메모/notes에 사업자번호 있으면 제거
          if (cm.notes) {
            cm.notes = cm.notes.replace(STUDIO_BIZ, '').replace(/사업자[등록번호 :]*\s*$/g, '').trim();
            if (cm.notes.includes(STUDIO_NAME)) cm.notes = cm.notes.replace(STUDIO_NAME, '').trim();
          }
          // keyPoint도 같이
          if (cm.keyPoint && (cm.keyPoint.includes(STUDIO_BIZ) || cm.keyPoint.includes(STUDIO_NAME))) {
            cm.keyPoint = cm.keyPoint.replace(STUDIO_BIZ, '').replace(STUDIO_NAME, '').trim();
          }
          return cm;
        }).filter(m => {
          // 이름·전화·주소·메모 다 비어있으면 제거 (사장님 정보만 들어왔던 케이스)
          const empty = !m.name && !m.phone && !m.address && !m.keyPoint && !m.notes;
          return !empty;
        });
        
        if (cleaned.length === 0) {
          toast('회원 정보를 못 찾았어요. 신청서가 있는 사진인지 확인해주세요');
        } else {
          setParsed(cleaned);
        }
      } else if (result) {
        toast('AI가 회원 정보를 못 찾았어요. 신청서/영수증 사진인지 확인해주세요');
      } else {
        const preview = resp.slice(0, 80);
        toast(`읽기 실패: ${preview}...`);
      }
    } catch (e) {
      toast(`분석 실패 [${stage}]: ${e.message || e}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal open={true} onClose={onClose} title="사진으로 회원 등록" maxWidth="max-w-lg">
      <div className="space-y-3">
        <div className="text-[12px] leading-relaxed" style={{ color: theme.inkSoft }}>
          회원권 신청서, 상태 기록지, 결제 영수증, 상담 메모 사진을 올리면 AI가 자동으로 읽어옵니다. 여러 장 한 번에 가능해요.
        </div>
        <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => handleFiles(e.target.files)} />
        <button onClick={() => fileRef.current?.click()}
          className="w-full rounded-2xl p-6 border-2 border-dashed flex flex-col items-center gap-2"
          style={{ borderColor: theme.line, backgroundColor: theme.cardAlt }}>
          <Upload size={24} style={{ color: theme.accent }} />
          <div className="text-sm font-medium" style={{ color: theme.ink }}>사진 선택</div>
          <div className="text-[11px]" style={{ color: theme.inkMute }}>신청서·영수증·메모 여러 장 가능</div>
        </button>
        {images.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {images.map((img, i) => (
              <div key={i} className="text-[11px] px-2 py-1 rounded-lg flex items-center gap-1"
                style={{ backgroundColor: theme.accentSoft, color: theme.inkSoft }}>
                <FileText size={11} /> {img.name}
                <button onClick={() => setImages(images.filter((_, j) => j !== i))}>×</button>
              </div>
            ))}
          </div>
        )}
        <Button icon={loading ? Loader2 : Sparkles} onClick={analyze} disabled={loading || !images.length} className="w-full">
          {loading ? 'AI가 읽는 중...' : 'AI로 회원 정보 읽기'}
        </Button>
        {parsed && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold" style={{ color: theme.accent }}>읽어온 내용 확인 · 수정 가능</div>
              <button onClick={() => setParsed(null)} className="text-[10px] underline" style={{ color: theme.inkMute }}>
                다시 읽기
              </button>
            </div>
            {parsed.map((m, i) => (
              <div key={i} className="rounded-2xl p-3 space-y-2"
                style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}` }}>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="text-[10px] mb-0.5" style={{ color: theme.inkMute }}>이름</div>
                    <Input value={m.name || ''} onChange={(e) => setParsed(parsed.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} placeholder="이름" />
                  </div>
                  <div>
                    <div className="text-[10px] mb-0.5" style={{ color: theme.inkMute }}>전화</div>
                    <Input value={m.phone || ''} onChange={(e) => setParsed(parsed.map((x, j) => j === i ? { ...x, phone: e.target.value } : x))} placeholder="010-0000-0000" />
                  </div>
                  <div>
                    <div className="text-[10px] mb-0.5" style={{ color: theme.inkMute }}>성별</div>
                    <Input value={m.gender || ''} onChange={(e) => setParsed(parsed.map((x, j) => j === i ? { ...x, gender: e.target.value } : x))} placeholder="여 / 남" />
                  </div>
                  <div>
                    <div className="text-[10px] mb-0.5" style={{ color: theme.inkMute }}>출생년도</div>
                    <Input value={m.birthYear || ''} onChange={(e) => setParsed(parsed.map((x, j) => j === i ? { ...x, birthYear: e.target.value } : x))} placeholder="1990" />
                  </div>
                </div>
                <div>
                  <div className="text-[10px] mb-0.5" style={{ color: theme.inkMute }}>핵심 포인트</div>
                  <TextArea value={m.keyPoint || ''} onChange={(e) => setParsed(parsed.map((x, j) => j === i ? { ...x, keyPoint: e.target.value } : x))} placeholder="통증·이력·주의사항" style={{ minHeight: 50 }} />
                </div>
                <div>
                  <div className="text-[10px] mb-0.5" style={{ color: theme.inkMute }}>메모</div>
                  <TextArea value={m.notes || ''} onChange={(e) => setParsed(parsed.map((x, j) => j === i ? { ...x, notes: e.target.value } : x))} placeholder="기타 메모" style={{ minHeight: 50 }} />
                </div>
                {m.pass && (
                  <div className="rounded-lg p-2" style={{ backgroundColor: theme.cardAlt2 }}>
                    <div className="text-[10px] mb-1" style={{ color: theme.inkMute }}>수강권 (자동 등록)</div>
                    <div className="text-[12px]" style={{ color: theme.accent }}>
                      {m.pass.type} · {Number(m.pass.price || 0).toLocaleString()}원
                    </div>
                  </div>
                )}
              </div>
            ))}
            <Button icon={Check} onClick={() => onSave(parsed)} className="w-full">이 내용으로 회원 등록</Button>
          </div>
        )}
      </div>
    </Modal>
  );
}

function MemberEditor({ member, onClose, onSave, groupSlots }) {
  const [data, setData] = useState(member || {
    name: '', birthYear: '', gender: '', phone: '', job: '', yogaExperience: '',
    keyPoint: '', notes: '', fixedSlots: [],
  });

  const toggleSlot = (dow, time) => {
    const slots = data.fixedSlots || [];
    const has = slots.some(s => s.dow === dow && s.time === time);
    setData({
      ...data,
      fixedSlots: has ? slots.filter(s => !(s.dow === dow && s.time === time)) : [...slots, { dow, time }],
    });
  };

  return (
    <Modal open={true} onClose={onClose} title={member ? '회원 정보 수정' : '새 회원'}>
      <div className="space-y-3">
        <Field label="성함 *">
          <Input value={data.name} onChange={(e) => setData({ ...data, name: e.target.value })} placeholder="홍길동" />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="출생년도">
            <Input type="number" value={data.birthYear || ''} onChange={(e) => setData({ ...data, birthYear: e.target.value })} placeholder="1990" />
          </Field>
          <Field label="성별">
            <Select value={data.gender || ''} onChange={(e) => setData({ ...data, gender: e.target.value })}
              placeholder="선택"
              options={[{ value: '여', label: '여' }, { value: '남', label: '남' }, { value: '기타', label: '기타' }]} />
          </Field>
        </div>
        <Field label="연락처">
          <Input value={data.phone || ''} onChange={(e) => setData({ ...data, phone: e.target.value })} placeholder="010-0000-0000" />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="직업">
            <Input value={data.job || ''} onChange={(e) => setData({ ...data, job: e.target.value })} placeholder="예: 사무직" />
          </Field>
          <Field label="요가·운동 경험">
            <Input value={data.yogaExperience || ''} onChange={(e) => setData({ ...data, yogaExperience: e.target.value })} placeholder="예: 요가 2년" />
          </Field>
        </div>
        <Field label="핵심 포인트" hint="일정·회원 목록에 항상 표시됩니다 (부상 · 주의사항)">
          <Input value={data.keyPoint || ''} onChange={(e) => setData({ ...data, keyPoint: e.target.value })} placeholder="예: 발목 인대 파열 왼쪽, 회복 중심" />
        </Field>

        <div>
          <div className="text-xs font-medium mb-1.5" style={{ color: theme.inkSoft }}>
            고정 수업 시간 <span style={{ color: theme.inkMute, fontWeight: 400 }}>· 소그룹 시간만 표시 · 일정에 자동으로 표시돼요</span>
          </div>
          <div className="rounded-2xl p-2" style={{ backgroundColor: theme.cardAlt, border: `1px solid ${theme.line}` }}>
            <div className="grid gap-1">
              <div className="grid grid-cols-3 text-center text-[10px] font-semibold">
                <div></div>
                <div style={{ color: theme.accent2 }}>{WEEK_KR[2]}</div>
                <div style={{ color: theme.accent2 }}>{WEEK_KR[4]}</div>
              </div>
              {(groupSlots || ['11:00', '19:20', '20:50']).map(time => (
                <div key={time} className="grid grid-cols-3 gap-0.5 items-center">
                  <div className="text-[10px] text-right pr-1 font-medium tabular-nums" style={{ color: theme.inkSoft }}>{time}</div>
                  {[2, 4].map(dow => {
                    const on = data.fixedSlots?.some(s => s.dow === dow && s.time === time);
                    return (
                      <button key={dow} onClick={() => toggleSlot(dow, time)}
                        className="h-7 rounded-md text-[11px] transition-all"
                        style={{
                          backgroundColor: on ? theme.accent : theme.accentSoft,
                          color: on ? theme.card : theme.inkMute,
                          border: `1px solid ${on ? theme.accent : theme.line}`,
                        }}>
                        {on ? '✓' : ''}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>

        <Field label="특이사항">
          <TextArea value={data.notes || ''} onChange={(e) => setData({ ...data, notes: e.target.value })} placeholder="회원 특이사항 (변하지 않는 정보)" />
        </Field>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>취소</Button>
          <Button icon={Check} onClick={() => data.name && onSave(data)} disabled={!data.name}>저장</Button>
        </div>
      </div>
    </Modal>
  );
}

/* =========================================================
   Member Detail — passes + history + memo + progress + assessment
   ========================================================= */
// 수강이력 탭 콘텐츠 — 수강권별 섹션 + 전체보기 토글 + 드롭다운 (C+A 혼합)
function HistoryTabContent({ history, passes, onEditRecord }) {
  const [viewMode, setViewMode] = useState('active'); // 'active' | 'all' | pass.id
  const [dropdownOpen, setDropdownOpen] = useState(false);
  
  const todayStr = toYMD(new Date());
  const isActivePass = (p) => {
    if (p.archived) return false;
    if (p.expiryDate && p.expiryDate < todayStr) return false;
    const used = p.usedSessions || (p.sessionDates || []).length;
    if (used >= (p.totalSessions || 0)) return false;
    return true;
  };
  const activePasses = (passes || []).filter(isActivePass);
  const archivedPasses = (passes || []).filter(p => !isActivePass(p));
  const allPasses = [...activePasses, ...archivedPasses];
  
  let visiblePasses = activePasses;
  if (viewMode === 'all') visiblePasses = allPasses;
  else if (viewMode !== 'active') visiblePasses = allPasses.filter(p => p.id === viewMode);
  
  const sortedPasses = [...visiblePasses].sort((a, b) => 
    (b.startDate || '').localeCompare(a.startDate || '')
  );
  
  const groups = sortedPasses.map(p => {
    const records = (history || []).filter(h => h.passId === p.id);
    return { pass: p, records };
  }).filter(g => g.records.length > 0);
  
  const orphans = (history || []).filter(h => !h.passId);
  
  const sameMonth = (passes || []).reduce((acc, p) => {
    const mm = p.startDate ? p.startDate.slice(0, 7) : '?';
    acc[mm] = (acc[mm] || 0) + 1;
    return acc;
  }, {});
  const passLabel = (p) => {
    const mm = p.startDate ? p.startDate.slice(0, 7) : '';
    const m = mm ? parseInt(mm.slice(5, 7)) : null;
    const dayPart = (sameMonth[mm] > 1 && p.startDate) 
      ? `${m}월 ${parseInt(p.startDate.slice(8, 10))}일~ ` 
      : (m ? `${m}월 ` : '');
    return `${dayPart}수강권 · ${p.type || `${p.totalSessions || ''}회`}`;
  };
  const passPeriod = (p) => {
    if (!p.startDate) return '';
    const s = `${parseInt(p.startDate.slice(5, 7))}/${parseInt(p.startDate.slice(8, 10))}`;
    const e = p.expiryDate ? `${parseInt(p.expiryDate.slice(5, 7))}/${parseInt(p.expiryDate.slice(8, 10))}` : '';
    return e ? `${s} ~ ${e}` : s;
  };
  
  const filterLabel = (() => {
    if (viewMode === 'active') return '현재 진행 수강권만';
    if (viewMode === 'all') return '전체 수강권';
    const p = allPasses.find(pp => pp.id === viewMode);
    return p ? passLabel(p) : '수강권 선택';
  })();
  
  const hasArchived = archivedPasses.length > 0;
  const hasAnyHistory = (history || []).length > 0;
  
  // 출석 카드 렌더
  const renderRecord = (h) => {
    const isFuture = h.date > todayStr;
    let statusChip = null;
    let bgColor = theme.cardAlt;
    let borderColor = theme.lineLight;
    let timeColor = theme.accent2;
    
    if (h.status === 'no_show') {
      statusChip = <Chip tone="danger" size="sm">노쇼</Chip>;
      bgColor = theme.dangerBg; borderColor = '#D19B91';
      timeColor = theme.danger;
    } else if (h.status === 'cancelled_sameday' || (h.cancelled && !h.status)) {
      if (h.cancelled === 'charged' || h.status === 'cancelled_sameday') {
        statusChip = <Chip tone="warn" size="sm">당일 취소{h.cancelled === 'charged' ? ' (차감)' : ''}</Chip>;
        bgColor = theme.warnBg; borderColor = '#C8A366';
      } else if (h.cancelled === 'no_charge') {
        statusChip = <Chip tone="neutral" size="sm">예약 취소</Chip>;
      }
    } else if (h.status === 'cancelled_advance') {
      statusChip = <Chip tone="neutral" size="sm">예약 취소</Chip>;
    } else if (h.status === 'reserved' || isFuture) {
      statusChip = <Chip tone="accent" size="sm">예약 확정</Chip>;
      bgColor = '#F5F4EC';
    } else {
      statusChip = <Chip tone="success" size="sm">출석</Chip>;
    }
    
    const legacyAutoNotes = ['오늘 수업 빠짐', '미차감 취소', '차감 취소', '취소'];
    const showCancelNote = h.cancelNote && !legacyAutoNotes.includes(h.cancelNote.trim());
    
    return (
      <div key={`${h.date}_${h.time}`} className="px-3 py-2 rounded-lg flex items-center gap-3 cursor-pointer hover:opacity-80"
        onClick={() => onEditRecord && onEditRecord(h)}
        style={{ backgroundColor: bgColor, border: `1px solid ${borderColor}` }}>
        <span className="text-[12px] tabular-nums shrink-0" style={{ color: theme.inkMute }}>{h.date}</span>
        <span className="text-[12px] font-medium tabular-nums shrink-0" style={{ color: timeColor, fontFamily: theme.serif, fontSize: 13 }}>{h.time}</span>
        {showCancelNote && <span className="text-[10px] flex-1" style={{ color: theme.inkMute }}>· {h.cancelNote}</span>}
        {!showCancelNote && <div className="flex-1"></div>}
        <div className="flex items-center gap-1.5 shrink-0">
          {h.category === 'private' && <Chip tone="accent" size="sm">개인</Chip>}
          {h.sessionNumber && h.totalSessions && !h.cancelled && h.status !== 'cancelled_advance' && h.status !== 'reserved' && !isFuture && (
            <span className="text-[11px] tabular-nums" style={{ color: theme.inkSoft }}>{h.sessionNumber}/{h.totalSessions}</span>
          )}
          {statusChip}
        </div>
      </div>
    );
  };
  
  if (!hasAnyHistory) {
    return <EmptyState icon={Clock} title="아직 수업 이력이 없어요" />;
  }
  
  return (
    <div className="max-h-[420px] overflow-y-auto">
      {/* 필터 바 */}
      {allPasses.length > 0 && (
        <div className="relative mb-3">
          <div className="flex justify-between items-center px-3 py-2.5 rounded-xl transition-all"
            style={{ 
              backgroundColor: dropdownOpen ? theme.goldBg : theme.card,
              border: `1px solid ${dropdownOpen ? theme.gold : theme.lineLight}`,
            }}>
            <button onClick={() => setDropdownOpen(!dropdownOpen)}
              className="flex items-center gap-1.5"
              style={{ background: 'transparent', border: 'none', fontSize: 12, fontWeight: 600, color: theme.ink }}>
              {filterLabel}
              <span style={{ fontSize: 9, color: theme.inkMute }}>{dropdownOpen ? '▴' : '▾'}</span>
            </button>
            {hasArchived && (
              <button onClick={() => setViewMode(viewMode === 'all' ? 'active' : 'all')}
                style={{ 
                  background: 'transparent', border: 'none', fontSize: 11, fontWeight: 500,
                  color: viewMode === 'all' ? theme.inkMute : theme.terra,
                }}>
                {viewMode === 'all' ? '현재만 ←' : '전체 보기 →'}
              </button>
            )}
          </div>
          
          {/* 드롭다운 */}
          {dropdownOpen && (
            <div className="absolute left-0 right-0 mt-1.5 p-1.5 rounded-xl z-50"
              style={{ 
                top: '100%', backgroundColor: theme.card, 
                border: `1px solid ${theme.lineLight}`,
                boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
              }}>
              {[
                { id: 'active', label: '현재 진행 수강권만' },
                ...activePasses.map(p => ({ id: p.id, label: passLabel(p) + ' · ' + passPeriod(p) })),
                ...archivedPasses.map(p => ({ id: p.id, label: passLabel(p) + ' · ' + passPeriod(p), archived: true })),
                { id: 'all', label: '전체 수강권' },
              ].map(opt => {
                const selected = viewMode === opt.id;
                return (
                  <div key={opt.id}
                    onClick={() => { setViewMode(opt.id); setDropdownOpen(false); }}
                    className="px-3 py-2.5 flex items-center gap-2 rounded-lg cursor-pointer"
                    style={{
                      backgroundColor: selected ? theme.goldBg : 'transparent',
                      color: selected ? '#8A6418' : (opt.archived ? theme.inkMute : theme.ink),
                      fontWeight: selected ? 600 : 400,
                      fontSize: 12,
                    }}>
                    <span style={{ width: 14, color: theme.terra, fontWeight: 700 }}>
                      {selected ? '✓' : ''}
                    </span>
                    <span>{opt.label}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
      
      {/* 수강권별 섹션 */}
      {groups.length === 0 && orphans.length === 0 && (
        <div className="text-center py-10" style={{ color: theme.inkMute, fontSize: 12, fontStyle: 'italic' }}>
          표시할 수업 이력이 없어요
        </div>
      )}
      
      {groups.map(({ pass, records }) => {
        const isArch = !isActivePass(pass);
        return (
          <div key={pass.id} className="mb-4" style={{ opacity: isArch ? 0.85 : 1 }}>
            <div className="flex items-baseline gap-2 mb-2 px-1">
              <div className="text-[12px] font-bold" style={{ color: isArch ? theme.inkMute : theme.ink }}>
                {passLabel(pass)}
              </div>
              <div className="text-[10px]" style={{ color: theme.inkMute }}>
                {passPeriod(pass)}{isArch && ' · 완료'}
              </div>
            </div>
            <div className="space-y-1.5">
              {records.map(renderRecord)}
            </div>
          </div>
        );
      })}
      
      {orphans.length > 0 && viewMode === 'all' && (
        <div className="mb-4" style={{ opacity: 0.85 }}>
          <div className="text-[12px] font-bold mb-2 px-1" style={{ color: theme.inkMute }}>기타 기록</div>
          <div className="space-y-1.5">
            {orphans.map(renderRecord)}
          </div>
        </div>
      )}
      
      {hasArchived && viewMode === 'active' && (
        <div className="text-center pt-3 pb-1" style={{ color: theme.inkMute, fontSize: 11, fontStyle: 'italic' }}>
          — 옛 수강권 기록은 '전체 보기' →
        </div>
      )}
    </div>
  );
}

function MemberDetail({ member, onClose, initialTab, onUpdate, onDelete, onSaveHistory, onDeleteHistory, sessions, setSessions, groupSlots, closedDays = [], toast, onSendSMS }) {
  const [tab, setTab] = useState(initialTab || 'passes');
  const [editing, setEditing] = useState(false);
  const [addingPass, setAddingPass] = useState(false);
  const [convertingPass, setConvertingPass] = useState(null);
  const [editingPass, setEditingPass] = useState(null);
  const [refundingPass, setRefundingPass] = useState(null);
  const [editingHistory, setEditingHistory] = useState(null); // {passId, date, time}
  const [rhythmCalPass, setRhythmCalPass] = useState(null); // 리듬 달력 모달 대상 패스
  const [holdModalFor, setHoldModalFor] = useState(null); // 홀딩 시작일/일수 지정 모달 대상 pass id

  const pass = activePass(member);
  
  // ⭐ 리듬 수련 상태 계산 — sessions의 취소 기록까지 반영
  // (취소한 날은 오늘이어도 결석 처리되도록 cancelledDates 전달)
  const rhythmFor = (p) => {
    if (!p) return null;
    const cancelledDates = getCancelledDatesForPass(sessions, member.id, p.id);

    // sessionDates가 비어있어도 실제 세션 출석 기록으로 재구성
    let passToUse = p;
    if ((!p.sessionDates || p.sessionDates.length === 0) && p.usedSessions > 0) {
      const attendedDates = [];
      const passStart = p.startDate || '0000-00-00';
      Object.keys(sessions || {}).forEach(key => {
        const dateStr = key.split('_')[0];
        if (dateStr < passStart) return; // 패스 시작일 이전 제외
        const part = (sessions[key]?.participants || []).find(pp =>
          pp.memberId === member.id &&
          !pp.cancelled &&
          pp.status === 'attended'
          // passId 체크 제거 — 시간 변경으로 다른 passId가 박혔을 수 있음
        );
        if (part) attendedDates.push(dateStr);
      });
      if (attendedDates.length > 0) {
        passToUse = { ...p, sessionDates: [...new Set(attendedDates)].sort() };
      }
    }

    return rhythmStatus(passToUse, closedDays, cancelledDates, member.fixedSlots, getGroupAttendDates(sessions, member.id));
  };

  const history = useMemo(() => {
    const arr = [];
    const passById = {};
    (member.passes || []).forEach(p => { passById[p.id] = p; });
    
    // 각 패스별 sessionDates 순번 맵 미리 (회차 재계산용)
    // part.sessionNumber는 슬롯 만든 순서 따라 잘못 박힐 수 있어서 sessionDates로 재계산
    const passDateToNum = {};
    (member.passes || []).forEach(p => {
      const sortedDates = [...(p.sessionDates || [])].sort();
      passDateToNum[p.id] = { 
        map: Object.fromEntries(sortedDates.map((dt, i) => [dt, i + 1])),
        total: p.totalSessions,
      };
    });
    
    Object.values(sessions).forEach(s => {
      s.participants.forEach(p => {
        if (p.memberId === member.id) {
          // 카테고리 추론: passId가 있으면 그 수강권의 category, 없으면 p.classType
          const pass = p.passId ? passById[p.passId] : null;
          const category = pass?.category || (p.classType === '개인' ? 'private' : null);
          
          // 회차 재계산: 차감된 경우(출석/당일취소charged/노쇼)만 sessionDates 기준 순번
          // 예약취소·예약상태는 회차 없음
          const isCharged = !(
            p.cancelled === 'no_charge' 
            || p.status === 'cancelled_advance' 
            || p.status === 'cancelled_sameday' 
            || p.status === 'reserved'
          );
          let recalcSn = null, recalcTot = null;
          if (isCharged && p.passId && passDateToNum[p.passId]) {
            const pinfo = passDateToNum[p.passId];
            recalcSn = pinfo.map[s.date] || null;
            recalcTot = pinfo.total;
          }
          
          arr.push({
            date: s.date, time: s.time,
            sessionNumber: recalcSn, // sessionDates 기준 재계산값
            totalSessions: recalcTot,
            cancelled: p.cancelled, cancelNote: p.cancelNote,
            classType: p.classType,
            category, // 'private' | 'group' | null
            status: p.status,
            passId: p.passId || null, // 수강권 그룹핑용
          });
        }
      });
    });
    return arr.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  }, [sessions, member.id, member.passes]);

  const addPass = async (passData, rewardSourceId) => {
    let passes = [...(member.passes || [])];
    if (Array.isArray(passData)) {
      passes = passes.concat(passData.map(p => ({ id: uid(), ...p, usedSessions: 0, sessionDates: [] })));
    } else {
      passes.push({ id: uid(), ...passData, usedSessions: 0, sessionDates: [] });
    }
    // 리듬 수련 보상 사용 표시
    if (rewardSourceId) {
      passes = passes.map(p => p.id === rewardSourceId ? { ...p, rhythmRewardUsed: true } : p);
    }
    await onUpdate({ ...member, passes });
    setAddingPass(false);
    toast(rewardSourceId ? '🏆 보상 포함하여 등록되었어요' : '수강권이 추가되었어요');
  };

  const deletePass = async (pid) => {
    if (!confirm('이 수강권을 삭제할까요?')) return;
    await onUpdate({ ...member, passes: member.passes.filter(p => p.id !== pid) });
  };

  const useSession = async (pid) => {
    await onUpdate({
      ...member,
      passes: member.passes.map(p => p.id === pid
        ? { ...p, usedSessions: Math.min(p.totalSessions, p.usedSessions + 1), sessionDates: [...(p.sessionDates || []), toYMD(new Date())] }
        : p),
    });
    toast('1회 차감');
  };

  const refundSession = async (pid) => {
    await onUpdate({
      ...member,
      passes: member.passes.map(p => p.id === pid
        ? { ...p, usedSessions: Math.max(0, p.usedSessions - 1), sessionDates: (p.sessionDates || []).slice(0, -1) }
        : p),
    });
    toast('1회 복구');
  };

  const applyHold = async (pid, days = 7, customStart = null) => {
    const p = member.passes.find(x => x.id === pid);
    if (!p) return;
    if (p.holdUsed) { toast('홀딩은 1회만 가능해요'); return; }
    const newExpiry = toYMD(addDays(fromYMD(p.expiryDate), days));
    const holdStart = customStart || toYMD(new Date());
    const holdEnd = toYMD(addDays(fromYMD(holdStart), days));
    await onUpdate({
      ...member,
      passes: member.passes.map(x => x.id === pid
        ? { ...x, expiryDate: newExpiry, holdUsed: true, holdDays: days, holdStart, holdEnd }
        : x),
    });
    // ⭐ 홀딩 기간 안에 이미 실제로 배정(저장)된 일정이 있으면 거기서도 이 회원을 빼줌
    // (지금까지는 수강권 만료일만 늘어나고, 일정엔 그대로 남아있는 버그가 있었음)
    if (sessions && setSessions) {
      let touched = false;
      const nextSessions = { ...sessions };
      Object.keys(nextSessions).forEach(key => {
        const sessDate = key.slice(0, 10);
        if (sessDate < holdStart || sessDate > holdEnd) return;
        const sess = nextSessions[key];
        const idx = (sess.participants || []).findIndex(x => x.memberId === member.id && !x.cancelled && x.status !== 'attended');
        if (idx === -1) return;
        touched = true;
        const newParticipants = [...sess.participants];
        newParticipants[idx] = {
          ...newParticipants[idx],
          status: 'cancelled_advance',
          cancelled: 'no_charge',
          cancelNote: '홀딩으로 자동 제외',
        };
        nextSessions[key] = { ...sess, participants: newParticipants };
      });
      if (touched) {
        setSessions(nextSessions);
        await saveKey(K.sessions, nextSessions);
      }
    }
    toast(`${days}일 홀딩 적용`);
    // Offer SMS
    onSendSMS({
      phone: member.phone, name: member.name,
      template: SMS_TEMPLATES.hold(member, { ...p, expiryDate: newExpiry }, holdStart, holdEnd),
    });
  };
  
  const cancelHold = async (pid) => {
    const p = member.passes.find(x => x.id === pid);
    if (!p) return;
    if (!p.holdUsed) { toast('홀딩이 적용되지 않은 수강권이에요'); return; }
    if (!confirm(`홀딩 ${p.holdDays}일을 취소할까요?\n만료일이 ${p.holdDays}일 앞당겨집니다.`)) return;
    const newExpiry = toYMD(addDays(fromYMD(p.expiryDate), -p.holdDays));
    await onUpdate({
      ...member,
      passes: member.passes.map(x => {
        if (x.id !== pid) return x;
        const { holdUsed, holdDays, holdStart, holdEnd, ...rest } = x;
        return { ...rest, expiryDate: newExpiry };
      }),
    });
    toast('홀딩이 취소되었어요');
  };

  const doConvert = async (oldPass, newPassData, refundAmount) => {
    const passes = [...(member.passes || [])];
    // Archive old
    const oldIdx = passes.findIndex(p => p.id === oldPass.id);
    const newPass = { id: uid(), ...newPassData, usedSessions: 0, sessionDates: [], convertedFrom: oldPass.id };
    if (oldIdx >= 0) {
      passes[oldIdx] = {
        ...oldPass, archived: true,
        convertedTo: newPass.id,
        convertedAt: toYMD(new Date()),
        convertedNote: newPassData.convertNote || '수강권 전환',
      };
    }
    passes.push(newPass);
    const refunds = [...(member.refunds || [])];
    if (refundAmount > 0) {
      refunds.push({
        id: uid(), date: toYMD(new Date()), amount: refundAmount,
        reason: `${oldPass.type} → ${newPass.type} 전환 차액`,
      });
    }
    await onUpdate({ ...member, passes, refunds });
    setConvertingPass(null);
    toast('수강권이 전환되었어요');
  };

  const sendSMSFor = (kind) => {
    if (!member.phone) { toast('연락처가 없어요'); return; }
    const p = activePass(member);
    let template;
    if (kind === 'expiring' && p) template = SMS_TEMPLATES.expiring(member, p, !!rhythmFor(p)?.achieved);
    else if (kind === 'expired' && p) template = SMS_TEMPLATES.expired(member, p);
    else if (kind === 'registered' && p) template = SMS_TEMPLATES.registered(member, p);
    if (template) onSendSMS({ phone: member.phone, name: member.name, template });
  };

  const updateMemoTimeline = async (memoTimeline) => {
    await onUpdate({ ...member, memoTimeline });
  };
  const updateProgressLog = async (progressLog) => {
    await onUpdate({ ...member, progressLog });
  };

  return (
    <Modal open={true} onClose={onClose} title={member.name} maxWidth="max-w-lg">
      <div className="space-y-4">
        {/* Key point banner */}
        {member.keyPoint && (
          <div className="p-3 rounded-2xl flex gap-2 items-start" style={{ backgroundColor: theme.warnBg, border: `1px solid #C8A366` }}>
            <AlertCircle size={16} className="mt-0.5 shrink-0" style={{ color: theme.warn }} />
            <div>
              <div className="text-[11px] font-semibold" style={{ color: theme.warn }}>핵심 포인트</div>
              <div className="text-sm mt-0.5" style={{ color: theme.ink }}>{member.keyPoint}</div>
            </div>
          </div>
        )}

        {/* Contact + SMS quick */}
        {member.phone && (
          <div className="flex items-center justify-between p-2 rounded-lg" style={{ backgroundColor: theme.cardAlt2 }}>
            <div className="text-[13px]" style={{ color: theme.ink }}>
              <Phone size={12} className="inline mr-1" />{member.phone}
            </div>
            <div className="flex gap-1">
              <button onClick={() => sendSMSFor('expiring')} className="text-[11px] px-2 py-1 rounded" style={{ color: theme.accent, border: `1px solid ${theme.line}` }}>
                소진
              </button>
              <button onClick={() => sendSMSFor('expired')} className="text-[11px] px-2 py-1 rounded" style={{ color: theme.inkSoft, border: `1px solid ${theme.line}` }}>
                종료
              </button>
              <button onClick={() => sendSMSFor('registered')} className="text-[11px] px-2 py-1 rounded" style={{ color: theme.inkSoft, border: `1px solid ${theme.line}` }}>
                등록
              </button>
            </div>
          </div>
        )}

        <div className="flex gap-1 text-[12px] overflow-x-auto no-scrollbar">
          {[
            { id: 'passes', label: '수강권' },
            { id: 'overview', label: '정보' },
            { id: 'history', label: '수강이력' },
            { id: 'memo', label: '메모' },
            { id: 'progress', label: '경과' },
            { id: 'assessment', label: '분석' },
            { id: 'files', label: '파일' },
          ].map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className="py-1.5 px-3 rounded-md whitespace-nowrap"
              style={{
                backgroundColor: tab === t.id ? theme.accent : 'transparent',
                color: tab === t.id ? theme.card : theme.inkSoft,
                border: `1px solid ${theme.line}`,
              }}>{t.label}</button>
          ))}
        </div>

        {tab === 'overview' && (
          <div className="space-y-3 text-sm">
            <InfoRow label="출생년도" value={member.birthYear} />
            <InfoRow label="성별" value={member.gender} />
            <InfoRow label="연락처" value={member.phone} />
            <InfoRow label="직업" value={member.job} />
            <InfoRow label="요가·운동 경험" value={member.yogaExperience} />
            <InfoRow label="고정 수업" value={member.fixedSlots?.map(fs => `${WEEK_KR[fs.dow]}요일 ${fs.time}`).join(', ')} />
            <InfoRow label="특이사항" value={member.notes} multiline />
            <InfoRow label="등록일" value={member.createdAt} />
            {member.refunds?.length > 0 && (
              <div>
                <div className="text-[11px] mb-1" style={{ color: theme.inkMute }}>환불 이력</div>
                <div className="space-y-1">
                  {member.refunds.map(r => (
                    <div key={r.id} className="text-[12px] p-2 rounded" style={{ backgroundColor: theme.cardAlt2 }}>
                      <span className="tabular-nums font-medium" style={{ color: theme.accent2 }}>
                        {r.date} · {r.amount.toLocaleString()}원
                      </span>
                      <div className="text-[11px]" style={{ color: theme.inkMute }}>{r.reason}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="flex justify-between pt-3 border-t" style={{ borderColor: theme.line }}>
              <Button variant="danger" size="sm" icon={Trash2} onClick={() => confirm(`${member.name} 회원을 삭제할까요?`) && onDelete()}>삭제</Button>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={async () => {
                  const last4 = (member.phone || '').replace(/[^0-9]/g, '').slice(-4);
                  if (!confirm(`${member.name}님 비밀번호를 초기화할까요?\n초기 비번: ${last4} (전화번호 뒷 4자리)\n\n회원에게 카톡으로 안내해주세요.`)) return;
                  const result = await sb.resetMemberPassword(member.id);
                  if (result?.ok) {
                    toast(`✓ ${member.name}님 비번 초기화 완료 (${last4})`);
                  } else {
                    toast(`⚠️ 초기화 실패: ${result?.error || '알 수 없는 오류'}`);
                  }
                }}>🔑 비번 초기화</Button>
                <Button variant="soft" size="sm" icon={Edit3} onClick={() => setEditing(true)}>수정</Button>
              </div>
            </div>
          </div>
        )}

        {tab === 'passes' && (
          <div className="space-y-3">
            {/* Summary block: key point + latest session */}
            {(() => {
              const activePassSum = activePass(member);
              const todayStr = toYMD(new Date());
              const latestSession = history.length > 0 
                ? history.find(h => !h.cancelled && h.date <= todayStr && h.status !== 'reserved' && h.status !== 'cancelled_advance' && h.status !== 'cancelled_sameday' && h.status !== 'cancelled_by_teacher')
                : null;
              return (
                <div className="rounded-2xl p-3" style={{ backgroundColor: theme.accentSoft, border: `1px solid ${theme.accent}44` }}>
                  {member.keyPoint && (
                    <div className="flex gap-2 items-start mb-2">
                      <AlertCircle size={14} className="mt-0.5 shrink-0" style={{ color: theme.accent2 }} />
                      <div className="text-[13px] font-medium" style={{ color: theme.ink }}>{member.keyPoint}</div>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <div style={{ color: theme.inkMute }}>활성 수강권</div>
                      <div className="font-bold" style={{ color: theme.ink }}>
                        {activePassSum ? `${activePassSum.type} (${activePassSum.usedSessions}/${activePassSum.totalSessions})` : '없음'}
                      </div>
                    </div>
                    <div>
                      <div style={{ color: theme.inkMute }}>최근 수업</div>
                      <div className="font-bold" style={{ color: theme.ink }}>
                        {latestSession ? `${latestSession.date} ${latestSession.time}` : '없음'}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            {(() => {
              const today = toYMD(new Date());
              const isDonePass = (p) => (p.usedSessions >= p.totalSessions) || (p.expiryDate < today);
              // 진행 중인(완료/만료 아님) 패스만 펼쳐서 표시
              const activePasses = (member.passes || []).filter(p => !p.archived && !isDonePass(p));
              // 묶음 그룹화: bundleOf 있는 것끼리 모으기
              const groups = []; // [{ bundleName, passes: [...] }, { bundleName: null, passes: [singlePass] }]
              const bundleMap = {};
              activePasses.forEach(p => {
                if (p.bundleOf) {
                  if (!bundleMap[p.bundleOf]) {
                    const g = { bundleName: p.bundleOf, passes: [] };
                    bundleMap[p.bundleOf] = g;
                    groups.push(g);
                  }
                  bundleMap[p.bundleOf].passes.push(p);
                } else {
                  groups.push({ bundleName: null, passes: [p] });
                }
              });
              
              // 패키지 카드 (bundleName 있음)
              const renderPassInner = (p) => {
                const st = passStatus(p);
                const progress = p.usedSessions / p.totalSessions;
                return (
                  <div key={p.id} className="rounded-xl p-2.5" style={{ backgroundColor: theme.card, border: `1px solid ${theme.lineLight}` }}>
                    <div className="flex items-start justify-between mb-1 gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-[13px]" style={{ color: theme.ink }}>{p.type.replace(/^스타터 · /, '')}</span>
                          {p.category === 'private' && <Chip tone="accent" size="sm">개인</Chip>}
                          {p.category === 'group' && <Chip tone="default" size="sm">소그룹</Chip>}
                        </div>
                        <div className="text-[10.5px] mt-0.5" style={{ color: theme.inkMute }}>
                          {p.startDate} ~ {p.expiryDate}
                          {p.holdUsed && (() => {
                            const today = toYMD(new Date());
                            const isActiveHold = p.holdStart && p.holdEnd && today >= p.holdStart && today <= p.holdEnd;
                            return <span style={{ color: theme.warn }}> · 홀딩{p.holdDays}일{isActiveHold ? ' 중' : ' 사용함'}</span>;
                          })()}
                        </div>
                        {(() => {
                          const perSession = passUnitPrice(p);
                          if (perSession > 0) {
                            return (
                              <div className="text-[10px] mt-0.5" style={{ color: theme.accent }}>
                                회당 {perSession.toLocaleString()}원
                              </div>
                            );
                          }
                          return null;
                        })()}
                        {p.category === 'private' && Array.isArray(p.fixedSlots) && p.fixedSlots.length > 0 && (
                            <div className="text-[11px] mt-1 font-semibold" style={{ color: theme.accent2 }}>
                              🗓 고정 {p.fixedSlots.map(fs => `${WEEK_KR[fs.dow]} ${fs.time}`).join(' · ')}
                            </div>
                          )}
                        {p.note && (
                          <div className="text-[10px] mt-1 italic" style={{ color: theme.inkSoft }}>{p.note}</div>
                        )}
                      </div>
                      <Chip tone={st.tone} size="sm">{st.text}</Chip>
                    </div>
                    {/* 진행 바 */}
                    <div className="flex justify-between items-center text-[11px] mb-1" style={{ color: theme.inkSoft }}>
                      <span>진행</span>
                      <span style={{ color: theme.ink, fontWeight: 600 }}>{p.usedSessions}/{p.totalSessions}회</span>
                    </div>
                    <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: theme.cardAlt2 }}>
                      <div className="h-full transition-all" style={{ width: `${progress * 100}%`, backgroundColor: progress >= 1 ? theme.warn : theme.accent }} />
                    </div>
                    {/* 리듬 트래커 박스 */}
                    {(() => {
                      const rsP = rhythmFor(p);
                      if (!rsP) return null;
                      if (rsP.achieved) {
                        return (
                          <div className="rounded-lg p-2 mt-2 cursor-pointer" style={{ backgroundColor: '#F5EBC8', border: '1px solid #C9A961' }}
                            onClick={(e) => { e.stopPropagation(); setRhythmCalPass(p); }}>
                            <div className="flex justify-between items-center mb-1">
                              <span className="text-[11px] font-bold" style={{ color: '#6B5410' }}>🏆 리듬 수련 도전 성공 ›</span>
                              <span className="text-[10px]" style={{ color: '#8B6F30' }}>{rsP.weeks}주 빠짐없이</span>
                            </div>
                            <div className="text-[10px]" style={{ color: '#8B6F30' }}>🎁 재등록 시 <strong>+{rsP.bonus}회 보상</strong></div>
                          </div>
                        );
                      }
                      if (rsP.challenging) {
                        const pct = rsP.requiredDays > 0 ? (rsP.attendedDays / rsP.requiredDays) * 100 : 0;
                        return (
                          <div className="rounded-lg p-2 mt-2 cursor-pointer" style={{ backgroundColor: '#F5EBC8', border: '1px solid #C9A961' }}
                            onClick={(e) => { e.stopPropagation(); setRhythmCalPass(p); }}>
                            <div className="flex justify-between items-center mb-1">
                              <span className="text-[11px] font-bold" style={{ color: '#6B5410' }}>리듬 수련 도전중 ›</span>
                              <span className="text-[10px]" style={{ color: '#8B6F30' }}>{rsP.attendedDays} / {rsP.requiredDays}회</span>
                            </div>
                            <div className="h-[3px] rounded-full overflow-hidden mb-1" style={{ backgroundColor: 'rgba(201,169,97,0.25)' }}>
                              <div className="h-full" style={{ width: `${pct}%`, backgroundColor: '#C9A961' }} />
                            </div>
                            <div className="text-[10px]" style={{ color: '#8B6F30' }}>
                              {rsP.remaining > 0 ? <>남은 {rsP.remaining}회 빠짐없이 → <strong>+{rsP.bonus}회 보상</strong></> : <>완주 직전! → <strong>+{rsP.bonus}회 보상</strong></>}
                            </div>
                          </div>
                        );
                      }
                      if (rsP.expired || (rsP.completed && !rsP.achieved)) {
                        return (
                          <div className="rounded-lg p-1.5 mt-2 cursor-pointer" style={{ backgroundColor: theme.cardAlt2, border: `1px solid ${theme.line}` }}
                            onClick={(e) => { e.stopPropagation(); setRhythmCalPass(p); }}>
                            <div className="text-[10.5px]" style={{ color: theme.inkMute }}>
                              리듬 수련 — {rsP.missedDays?.length > 0
                                ? `${rsP.missedDays.length}회 결석으로 대상 제외`
                                : `기간 내 ${rsP.requiredDays}회 미달 (${rsP.attendedDays}회 출석)`} ›
                            </div>
                          </div>
                        );
                      }
                      return null;
                    })()}
                    {/* 액션 버튼 */}
                    <div className="flex gap-1 mt-2 justify-end flex-wrap">
                      {p.canHold && !p.holdUsed && (
                        <Button size="sm" variant="ghost" onClick={() => applyHold(p.id, p.holdDays || 7)}>
                          <Pause size={11} /> 홀딩
                        </Button>
                      )}
                      {p.canHold && p.holdUsed && (
                        <Button size="sm" variant="ghost" onClick={() => cancelHold(p.id)}>
                          <RotateCcw size={11} /> 홀딩취소
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => setEditingPass(p)}>
                        ✏️ 수정
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setConvertingPass(p)}>
                        <RefreshCw size={11} /> 전환
                      </Button>
                      <Button size="sm" variant="ghost" icon={Trash2} onClick={() => deletePass(p.id)}></Button>
                      <Button size="sm" variant="ghost" onClick={async () => {
                        if (!confirm(`${p.type} 수강권을 종료 처리할까요?\n남은 회수는 소멸되며 이전 수강권으로 이동합니다.`)) return;
                        const nextMember = {
                          ...member,
                          passes: (member.passes || []).map(x =>
                            x.id === p.id ? { ...x, archived: true, terminatedAt: toYMD(new Date()) } : x
                          ),
                        };
                        await onUpdate(nextMember);
                        toast('✓ 수강권 종료 처리 완료');
                      }} style={{ color: theme.warn }}>
                        🔒 종료
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setRefundingPass(p)}
                        style={{ color: theme.danger }}>
                        💸 환불
                      </Button>
                    </div>
                  </div>
                );
              };
              
              return groups.map((group, gi) => {
                if (group.bundleName) {
                  // 패키지 묶음 카드
                  const totalPrice = group.passes.reduce((s, p) => s + (p.price || 0), 0);
                  const earliestPay = group.passes.map(p => p.paymentDate).filter(Boolean).sort()[0];
                  const noteFromBundle = group.passes.find(p => p.note)?.note || '';
                  return (
                    <div key={`bundle-${gi}-${group.bundleName}`} className="rounded-2xl p-3 space-y-2" style={{ backgroundColor: theme.cardAlt, border: `1px solid ${theme.line}` }}>
                      <div className="flex items-center gap-1.5">
                        <span style={{ fontSize: 14 }}>🎁</span>
                        <span className="font-bold text-sm" style={{ color: theme.ink }}>{group.bundleName}</span>
                      </div>
                      <div className="text-[11px]" style={{ color: theme.inkMute }}>
                        {earliestPay && `결제 ${earliestPay}`}
                        {totalPrice > 0 && <span style={{ color: theme.accent }}> · {totalPrice.toLocaleString()}원</span>}
                      </div>
                      {/* 묶인 수강권들 */}
                      <div className="space-y-2">
                        {group.passes.map(p => renderPassInner(p))}
                      </div>
                    </div>
                  );
                } else {
                  // 단일 수강권 - 기존 카드 스타일
                  const p = group.passes[0];
                  const st = passStatus(p);
                  const progress = p.usedSessions / p.totalSessions;
                  return (
                    <div key={p.id} className="rounded-2xl p-3" style={{ backgroundColor: theme.cardAlt, border: `1px solid ${theme.line}` }}>
                      <div className="flex items-start justify-between mb-2 gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-sm" style={{ color: theme.ink }}>{p.type}</span>
                            {p.category === 'private' && <Chip tone="accent" size="sm">개인</Chip>}
                            {p.category === 'trial' && <Chip tone="peach" size="sm">체험</Chip>}
                          </div>
                          <div className="text-[11px] mt-0.5" style={{ color: theme.inkMute }}>
                            {p.paymentDate && `결제 ${p.paymentDate} · `}{p.startDate} ~ {p.expiryDate}
                            {p.holdUsed && <span style={{ color: theme.warn }}> · 홀딩{p.holdDays}일 사용</span>}
                          </div>
                          {(p.price > 0 || p.bundleOf) && (() => {
                            const perSession = passUnitPrice(p);
                            return (
                              <div className="text-[11px] mt-0.5" style={{ color: theme.accent }}>
                                {(p.price || 0).toLocaleString()}원
                                {perSession > 0 && <span style={{ color: theme.inkMute }}> · 회당 {perSession.toLocaleString()}원</span>}
                              </div>
                            );
                          })()}
                          {p.category === 'private' && Array.isArray(p.fixedSlots) && p.fixedSlots.length > 0 && (
                            <div className="text-[11px] mt-1 font-semibold" style={{ color: theme.accent2 }}>
                              🗓 고정 {p.fixedSlots.map(fs => `${WEEK_KR[fs.dow]} ${fs.time}`).join(' · ')}
                            </div>
                          )}
                          {p.note && (
                            <div className="text-[10px] mt-1 italic" style={{ color: theme.inkSoft }}>{p.note}</div>
                          )}
                    </div>
                    <div className="flex flex-col items-end gap-1 flex-shrink-0">
                      {st && (() => {
                        if (st.label === '진행중') {
                          // 진행중일 땐 리듬 수련 칩으로
                          const rsP = rhythmFor(p);
                          if (rsP?.achieved) return <Chip tone="gold" size="sm">🏆 대상자</Chip>;
                          if (rsP?.challenging) return <Chip tone="goldSoft" size="sm">도전중</Chip>;
                          return null;
                        }
                        return (
                          <Chip tone={
                            st.label === '시작예정' ? 'warn' :
                            st.label === '홀딩' ? 'warn' :
                            st.label === '완료' ? 'success' :
                            st.tone
                          } size="sm">{st.label}</Chip>
                        );
                      })()}
                    </div>
                  </div>
                  <div className="flex justify-between text-[12px] mb-1">
                    <span style={{ color: theme.inkSoft }}>진행</span>
                    <span className="font-medium tabular-nums">{p.usedSessions}/{p.totalSessions}회</span>
                  </div>
                  <div className="h-1.5 rounded-full overflow-hidden mb-2" style={{ backgroundColor: theme.card }}>
                    <div className="h-full rounded-full" style={{
                      width: `${progress * 100}%`,
                      backgroundColor: rhythmFor(p)?.achieved ? '#C9A961' : theme.accent,
                      backgroundImage: rhythmFor(p)?.achieved ? 'linear-gradient(90deg, #C9A961, #E5C870)' : 'none',
                    }} />
                  </div>
                  
                  {/* 리듬 수련 트래커 박스 */}
                  {(() => {
                    const rsP = rhythmFor(p);
                    if (!rsP) return null;
                    if (rsP.achieved) {
                      return (
                        <div className="rounded-lg p-2 mb-2 cursor-pointer" style={{ backgroundColor: '#F5EBC8', border: '1px solid #C9A961' }}
                          onClick={(e) => { e.stopPropagation(); setRhythmCalPass(p); }}>
                          <div className="flex justify-between items-center mb-1">
                            <span className="text-[11px] font-bold" style={{ color: '#6B5410' }}>🏆 리듬 수련 도전 성공 ›</span>
                            <span className="text-[10px]" style={{ color: '#8B6F30' }}>{rsP.weeks}주 빠짐없이</span>
                          </div>
                          <div className="h-[3px] rounded-full overflow-hidden mb-1" style={{ backgroundColor: 'rgba(201,169,97,0.25)' }}>
                            <div className="h-full" style={{ width: '100%', backgroundColor: '#C9A961' }} />
                          </div>
                          <div className="text-[10px]" style={{ color: '#8B6F30' }}>
                            🎁 재등록 시 <strong>+{rsP.bonus}회 보상</strong>
                          </div>
                        </div>
                      );
                    }
                    if (rsP.challenging) {
                      const pct = rsP.requiredDays > 0 ? (rsP.attendedDays / rsP.requiredDays) * 100 : 0;
                      return (
                        <div className="rounded-lg p-2 mb-2 cursor-pointer" style={{ backgroundColor: '#F5EBC8', border: '1px solid #C9A961' }}
                          onClick={(e) => { e.stopPropagation(); setRhythmCalPass(p); }}>
                          <div className="flex justify-between items-center mb-1">
                            <span className="text-[11px] font-bold" style={{ color: '#6B5410' }}>리듬 수련 도전중 ›</span>
                            <span className="text-[10px]" style={{ color: '#8B6F30' }}>{rsP.attendedDays} / {rsP.requiredDays}회</span>
                          </div>
                          <div className="h-[3px] rounded-full overflow-hidden mb-1" style={{ backgroundColor: 'rgba(201,169,97,0.25)' }}>
                            <div className="h-full" style={{ width: `${pct}%`, backgroundColor: '#C9A961' }} />
                          </div>
                          <div className="text-[10px]" style={{ color: '#8B6F30' }}>
                            {rsP.remaining > 0 
                              ? <>남은 {rsP.remaining}회 빠짐없이 → <strong>+{rsP.bonus}회 보상</strong></>
                              : <>완주 직전! → <strong>+{rsP.bonus}회 보상</strong></>}
                          </div>
                        </div>
                      );
                    }
                    if (rsP.expired || (rsP.completed && !rsP.achieved)) {
                      return (
                        <div className="rounded-lg p-2 mb-2 cursor-pointer" style={{ backgroundColor: theme.cardAlt2, border: `1px solid ${theme.line}` }}
                          onClick={(e) => { e.stopPropagation(); setRhythmCalPass(p); }}>
                          <div className="text-[10.5px]" style={{ color: theme.inkMute }}>
                            리듬 수련 — {rsP.missedDays?.length > 0
                              ? `${rsP.missedDays.length}회 결석으로 대상 제외`
                              : `기간 내 ${rsP.requiredDays}회 미달 (${rsP.attendedDays}회 출석)`} ›
                          </div>
                        </div>
                      );
                    }
                    return null;
                  })()}
                  
                  <div className="flex gap-1.5 justify-end flex-wrap">
                    {p.canHold && !p.holdUsed && (
                      <Button size="sm" variant="ghost" onClick={() => setHoldModalFor(p.id)}>홀딩</Button>
                    )}
                    {p.holdUsed && (
                      <Button size="sm" variant="ghost" onClick={() => cancelHold(p.id)}
                        style={{ color: theme.warn }}>
                        홀딩 취소
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => setEditingPass(p)}>
                      ✏️ 수정
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setConvertingPass(p)}>
                      <RefreshCw size={11} /> 전환
                    </Button>
                    <Button size="sm" variant="ghost" icon={Trash2} onClick={() => deletePass(p.id)}></Button>
                    <Button size="sm" variant="ghost" onClick={async () => {
                      if (!confirm(`${p.type} 수강권을 종료 처리할까요?\n남은 회수는 소멸되며 이전 수강권으로 이동합니다.`)) return;
                      const nextMember = {
                        ...member,
                        passes: (member.passes || []).map(x =>
                          x.id === p.id ? { ...x, archived: true, terminatedAt: toYMD(new Date()) } : x
                        ),
                      };
                      await onUpdate(nextMember);
                      toast('✓ 수강권 종료 처리 완료');
                    }} style={{ color: theme.warn }}>
                      🔒 종료
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setRefundingPass(p)}
                      style={{ color: theme.danger }}>
                      💸 환불
                    </Button>
                  </div>
                </div>
              );
                }
              });
            })()}

            {/* 이전·완료 수강권 (archived + 완료/만료) */}
            {(() => {
              const today = toYMD(new Date());
              const isDonePass = (p) => (p.usedSessions >= p.totalSessions) || (p.expiryDate < today);
              const pastPasses = (member.passes || []).filter(p => p.archived || isDonePass(p));
              if (pastPasses.length === 0) return null;
              return (
              <details className="rounded-2xl p-3" style={{ backgroundColor: theme.cardAlt2, border: `1px dashed ${theme.line}` }}>
                <summary className="text-[12px] cursor-pointer font-medium" style={{ color: theme.inkSoft }}>
                  이전 수강권 {pastPasses.length}개
                </summary>
                <div className="space-y-2 mt-2">
                  {pastPasses.map(p => {
                    const hasRhythm = !!rhythmFor(p);
                    return (
                    <div key={p.id}
                      className={`p-2 rounded-lg${hasRhythm ? ' cursor-pointer' : ''}`}
                      style={{ backgroundColor: theme.card, border: `1px solid ${theme.lineLight}` }}
                      onClick={hasRhythm ? () => setRhythmCalPass(p) : undefined}>
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="text-[13px] font-medium" style={{ color: theme.ink }}>{p.type}</div>
                          <div className="text-[10px]" style={{ color: theme.inkMute }}>
                            {p.startDate} ~ {p.expiryDate} · {p.usedSessions}/{p.totalSessions}회 사용
                          </div>
                          {p.convertedNote && (
                            <div className="text-[11px] mt-1 italic" style={{ color: theme.accent2 }}>
                              → {p.convertedNote}
                            </div>
                          )}
                          {(() => {
                            // 이 수강권에 적용된 혜택 뱃지들
                            const badges = [];
                            if (p.mayEventBonus > 0) badges.push({ label: `5월 이벤트 +${p.mayEventBonus}`, bg: '#F5EBC8', fg: '#6B5410' });
                            if (p.reviewEventBonus > 0) badges.push({ label: `리뷰 이벤트 +${p.reviewEventBonus}`, bg: '#F5EBC8', fg: '#6B5410' });
                            if (p.rhythmBonus > 0) badges.push({ label: `리듬 완주 보상 +${p.rhythmBonus}`, bg: '#DCEAD9', fg: '#2F5D3A' });
                            // 리듬수련 도전 결과 (이 패스 기준)
                            const rs = rhythmStatus(p, closedDays, getCancelledDatesForPass(sessions, member.id, p.id), member.fixedSlots, getGroupAttendDates(sessions, member.id));
                            if (rs && !p.rhythmBonus) {
                              if (rs.achieved) badges.push({ label: '리듬 완주 ✓', bg: '#DCEAD9', fg: '#2F5D3A' });
                              else if (rs.missedDays?.length > 0) badges.push({ label: `리듬 제외 (${rs.missedDays.length}회 결석)`, bg: theme.cardAlt2, fg: theme.inkMute });
                              else if (rs.expired || rs.completed) badges.push({ label: '리듬 미달', bg: theme.cardAlt2, fg: theme.inkMute });
                            }
                            if (badges.length === 0) return null;
                            return (
                              <div className="flex flex-wrap gap-1 mt-1.5">
                                {badges.map((b, bi) => (
                                  <span key={bi} className="text-[9.5px] font-medium px-1.5 py-0.5 rounded"
                                    style={{ backgroundColor: b.bg, color: b.fg }}>
                                    {b.label}
                                  </span>
                                ))}
                              </div>
                            );
                          })()}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={(e) => { e.stopPropagation(); setEditingPass(p); }}
                            className="text-[10px] px-1.5 py-0.5 rounded"
                            style={{ color: theme.inkMute, border: `1px solid ${theme.lineLight}` }}>
                            ✏
                          </button>
                          <Chip tone="neutral" size="sm">{p.convertedTo ? '전환됨' : (p.usedSessions >= p.totalSessions ? '완료' : '만료')}</Chip>
                        </div>
                      </div>
                    </div>
                    );
                  })}
                </div>
              </details>
              );
            })()}

            {!(member.passes || []).filter(p => !p.archived && p.usedSessions < p.totalSessions && p.expiryDate >= toYMD(new Date())).length && (
              <EmptyState icon={CreditCard} title="진행 중인 수강권이 없어요" />
            )}
            {/* 회차 동기화 */}
            <button
              onClick={async () => {
                if (!sessions) return;
                // 이 회원의 모든 attended 세션을 passId별로 수집
                const updates = {};
                Object.entries(sessions).forEach(([key, s]) => {
                  const [dateStr] = key.split('_');
                  const part = (s?.participants || []).find(p =>
                    p.memberId === member.id && p.passId && p.status === 'attended' && !p.cancelled
                  );
                  if (!part) return;
                  if (!updates[key]) updates[key] = { s, dateStr, passId: part.passId };
                });
                if (Object.keys(updates).length === 0) { toast('동기화할 세션 없음'); return; }
                let newSessions = { ...sessions };
                let changed = 0;
                (member.passes || []).forEach(pass => {
                  const dates = [...(pass.sessionDates || [])].sort();
                  dates.forEach((dateStr, idx) => {
                    const sn = idx + 1;
                    // 해당 날짜 + 이 패스 참여한 세션 찾기
                    const matchKey = Object.keys(updates).find(k =>
                      updates[k].dateStr === dateStr && updates[k].passId === pass.id
                    );
                    if (!matchKey) return;
                    const s = newSessions[matchKey];
                    if (!s) return;
                    const newParts = s.participants.map(p => {
                      if (p.memberId !== member.id || p.passId !== pass.id) return p;
                      if (p.sessionNumber === sn && p.totalSessions === pass.totalSessions) return p;
                      changed++;
                      return { ...p, sessionNumber: sn, totalSessions: pass.totalSessions };
                    });
                    newSessions[matchKey] = { ...s, participants: newParts };
                  });
                });
                if (changed === 0 && Object.keys(updates).length === 0) { toast('동기화할 세션 없음'); return; }
                if (changed === 0) {
                  // 회차는 맞지만 usedSessions 보정만
                  const correctedPasses = member.passes.map(pass => ({
                    ...pass,
                    usedSessions: (pass.sessionDates || []).length,
                  }));
                  const hadWrongUsed = correctedPasses.some(
                    (cp, i) => cp.usedSessions !== (member.passes[i].usedSessions || 0)
                  );
                  if (hadWrongUsed) {
                    await onUpdate({ ...member, passes: correctedPasses });
                    toast('✓ 차감 횟수 보정 완료');
                  } else {
                    toast('이미 회차·횟수가 모두 맞아요');
                  }
                  return;
                }
                setSessions(newSessions);
                await saveKey(K.sessions, newSessions);
                // usedSessions도 실제 sessionDates 개수로 맞추기 (이중차감 보정)
                const correctedPasses = member.passes.map(pass => ({
                  ...pass,
                  usedSessions: (pass.sessionDates || []).length,
                }));
                const hadWrongUsed = correctedPasses.some(
                  (cp, i) => cp.usedSessions !== (member.passes[i].usedSessions || 0)
                );
                await onUpdate({ ...member, passes: correctedPasses });
                toast(`✓ 회차 ${changed}건 동기화 완료${hadWrongUsed ? ' · 차감 횟수도 보정됨' : ''}`);
              }}
              className="w-full text-[11px] py-1.5 rounded-lg"
              style={{ color: theme.inkMute, border: `1px dashed ${theme.line}`, backgroundColor: 'transparent' }}>
              🔄 수강권 회차 동기화 (세션 순서 재계산)
            </button>
            {/* 패스 초과분 이동 버튼 */}
            {(() => {
              const todayStr = toYMD(new Date());
              const sortedPasses = [...(member.passes || [])].sort((a,b)=>(a.startDate||'').localeCompare(b.startDate||''));
              const hasOverflow = sortedPasses.some((p,i) => {
                const sd = (p.sessionDates||[]).filter(d=>d<=todayStr);
                return sd.length > (p.totalSessions||0) && i < sortedPasses.length-1;
              });
              if (!hasOverflow) return null;
              return (
                <button
                  onClick={async () => {
                    if (!confirm('초과 사용된 수업을 다음 수강권으로 이동합니다.\n수강이력의 소속 패스가 변경돼요.')) return;
                    const todayStr2 = toYMD(new Date());
                    let newSessions2 = { ...sessions };
                    let overflow2 = [];
                    const fixedPasses2 = sortedPasses.map(p => {
                      const inDates = overflow2.map(o=>o.date);
                      const inFromId = overflow2.length>0 ? overflow2[0].fromPassId : null;
                      let sd = [...new Set([...(p.sessionDates||[]), ...inDates])].sort();
                      overflow2 = [];
                      const total = p.totalSessions||0;
                      // 넘어온 날짜의 세션 참여자 passId를 이 패스로 변경
                      if (inDates.length>0 && inFromId) {
                        Object.keys(newSessions2).forEach(key=>{
                          const d2=key.split('_')[0];
                          if (!inDates.includes(d2)) return;
                          const sess=newSessions2[key];
                          const newParts=(sess.participants||[]).map(pp=>
                            pp.memberId===member.id && pp.passId===inFromId
                              ? {...pp, passId: p.id}
                              : pp
                          );
                          newSessions2[key]={...sess, participants: newParts};
                        });
                      }
                      sd = sd.filter(d=>d<=todayStr2);
                      if (total>0 && sd.length>total) {
                        overflow2=sd.slice(total).map(d=>({date:d,fromPassId:p.id}));
                        sd=sd.slice(0,total);
                      }
                      return {...p, sessionDates:sd, usedSessions:sd.length};
                    });
                    const updatedMember = {...member, passes: fixedPasses2};
                    setSessions(newSessions2);
                    await saveKey(K.sessions, newSessions2);
                    await onUpdate(updatedMember);
                    toast('✓ 패스 초과분 이동 완료. 수강이력을 확인해주세요.');
                  }}
                  className="w-full text-[11px] py-1.5 rounded-lg mt-1"
                  style={{ color: '#4A7A5C', border: `1px dashed #4A7A5C`, backgroundColor: '#F0F7F3' }}>
                  📦 패스 초과 수업 다음 수강권으로 이동
                </button>
              );
            })()}
            <Button icon={Plus} onClick={() => setAddingPass(true)} className="w-full">수강권 추가</Button>
          </div>
        )}

        {tab === 'history' && (
          <HistoryTabContent history={history} passes={member.passes || []} onEditRecord={(h) => setEditingHistory({ ...h, memberId: member.id })} />
        )}

        {tab === 'memo' && (
          <MemoTimeline items={member.memoTimeline || []} onUpdate={updateMemoTimeline} toast={toast} memberName={member.name} />
        )}

        {tab === 'progress' && (
          <ProgressTimeline items={member.progressLog || []} passes={member.passes || []} onUpdate={updateProgressLog} toast={toast} memberName={member.name} />
        )}

        {tab === 'assessment' && (
          <AssessmentPanel member={member} onUpdate={onUpdate} toast={toast} />
        )}

        {tab === 'files' && (
          <FilesPanel member={member} toast={toast} />
        )}

        {editing && (
          <MemberEditor
            member={member} onClose={() => setEditing(false)}
            groupSlots={groupSlots}
            onSave={async (d) => { await onUpdate({ ...member, ...d }); setEditing(false); toast('수정되었어요'); }}
          />
        )}
        {addingPass && (
          <PassEditor
            member={member}
            closedDays={closedDays}
            sessions={sessions}
            onClose={() => setAddingPass(false)}
            onSave={async (data, rewardSourceId, mayBonusUsed) => {
              await addPass(data, rewardSourceId);
              // 5월 이벤트 보너스 사용 처리 - 회원에 플래그 저장 (재사용 방지)
              if (mayBonusUsed && !member.mayEventBonusUsed) {
                await onUpdate({ ...member, mayEventBonusUsed: true });
              }
              // Offer registration SMS
              const p = Array.isArray(data) ? data[data.length - 1] : data;
              if (member.phone && p && p.totalSessions) {
                onSendSMS({
                  phone: member.phone, name: member.name,
                  template: SMS_TEMPLATES.registered(member, p),
                });
              }
            }}
          />
        )}
        {convertingPass && (
          <PassConvertDialog
            oldPass={convertingPass}
            onClose={() => setConvertingPass(null)}
            onConvert={doConvert}
          />
        )}
        {editingPass && (
          <PassEditModal
            pass={editingPass}
            onClose={() => setEditingPass(null)}
            onSave={async (updated) => {
              const nextMember = {
                ...member,
                passes: (member.passes || []).map(p => p.id === editingPass.id ? { ...p, ...updated } : p),
              };
              await onUpdate(nextMember);
              setEditingPass(null);
              toast('✓ 수강권 수정 완료');
            }}
          />
        )}
        {refundingPass && (
          <RefundModal
            pass={refundingPass}
            member={member}
            onClose={() => setRefundingPass(null)}
            onConfirm={async (refundAmount, note) => {
              const today = toYMD(new Date());
              const refundRecord = {
                id: `rf-${Date.now()}`,
                passId: refundingPass.id,
                date: today,
                amount: refundAmount,
                note,
              };
              // 수강권 archived 처리 + 환불 기록 저장
              const nextMember = {
                ...member,
                passes: (member.passes || []).map(p =>
                  p.id === refundingPass.id ? { ...p, archived: true } : p
                ),
                refunds: [...(member.refunds || []), refundRecord],
              };
              await onUpdate(nextMember);
              setRefundingPass(null);
              toast(`✓ 환불 처리 완료 (${refundAmount.toLocaleString()}원)`);
            }}
          />
        )}
        {rhythmCalPass && (
          <RhythmCalendarModal
            rhythm={rhythmFor(rhythmCalPass)}
            passType={rhythmCalPass.type}
            onClose={() => setRhythmCalPass(null)}
          />
        )}
        {holdModalFor && (
          <HoldDateModal
            onClose={() => setHoldModalFor(null)}
            onConfirm={(startDate, days) => {
              applyHold(holdModalFor, days, startDate);
              setHoldModalFor(null);
            }}
          />
        )}
        {editingHistory && (
          <HistoryEditModal
            record={editingHistory}
            onClose={() => setEditingHistory(null)}
            onSave={async (updated) => {
              await onSaveHistory(editingHistory, updated);
              setEditingHistory(null);
              toast('✓ 수강이력 수정 완료');
            }}
            onDelete={async () => {
              await onDeleteHistory(editingHistory);
              setEditingHistory(null);
              toast('✓ 수강이력 삭제 완료');
            }}
          />
        )}
      </div>
    </Modal>
  );
}

function InfoRow({ label, value, multiline }) {
  return (
    <div className={multiline ? '' : 'flex items-baseline justify-between gap-3'}>
      <div className="text-[11px]" style={{ color: theme.inkMute }}>{label}</div>
      <div className={`text-sm ${multiline ? 'mt-1 whitespace-pre-wrap' : 'text-right'}`} style={{ color: value ? theme.ink : theme.inkMute }}>
        {value || '—'}
      </div>
    </div>
  );
}

/* ---------- Memo Timeline (date + text) ---------- */
function MemoTimeline({ items, onUpdate, toast, memberName }) {
  const [adding, setAdding] = useState(false);
  const [mode, setMode] = useState('text'); // text | kakao
  const [date, setDate] = useState(toYMD(new Date()));
  const [text, setText] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState('');
  const [editDate, setEditDate] = useState('');
  const [kakaoImages, setKakaoImages] = useState([]);
  const [kakaoLoading, setKakaoLoading] = useState(false);
  const [kakaoParsed, setKakaoParsed] = useState(null);
  const fileRef = useRef();

  const add = async () => {
    if (!text.trim()) return;
    const next = [{ id: uid(), date, text: text.trim() }, ...items]
      .sort((a, b) => b.date.localeCompare(a.date));
    await onUpdate(next);
    setAdding(false); setText(''); toast('메모 저장됨');
  };
  
  const startEdit = (m) => {
    setEditingId(m.id);
    setEditText(m.text);
    setEditDate(m.date);
  };
  
  const saveEdit = async () => {
    if (!editText.trim()) return;
    const next = items
      .map(m => m.id === editingId ? { ...m, text: editText.trim(), date: editDate } : m)
      .sort((a, b) => b.date.localeCompare(a.date));
    await onUpdate(next);
    setEditingId(null);
    toast('수정 완료');
  };

  const del = async (id) => {
    if (!confirm('삭제할까요?')) return;
    await onUpdate(items.filter(x => x.id !== id));
  };

  // 카톡 캡처 분석
  const handleKakaoFiles = async (files) => {
    const arr = [...kakaoImages];
    for (const f of files) {
      if (!f.type.startsWith('image/')) continue;
      const reader = new FileReader();
      const dataUrl = await new Promise(res => { reader.onload = e => res(e.target.result); reader.readAsDataURL(f); });
      arr.push({ id: uid(), name: f.name, dataUrl, base64: dataUrl.split(',')[1], mediaType: f.type });
    }
    setKakaoImages(arr);
  };

  const analyzeKakao = async () => {
    if (kakaoImages.length === 0) return;
    setKakaoLoading(true);
    try {
      const content = kakaoImages.map(img => ({
        type: 'image',
        source: { type: 'base64', media_type: img.mediaType, data: img.base64 },
      }));
      content.push({
        type: 'text',
        text: `이 카톡 캡처에서 ${memberName || '회원'}님과의 대화 내용을 정리해주세요.

다음 JSON 형식으로 응답해주세요 (다른 설명 없이 JSON만):
{
  "date": "YYYY-MM-DD (대화가 있었던 날짜, 추정 가능하면)",
  "summary": "대화 요약 (1-2줄)",
  "messages": [
    {"from": "회원" 또는 "강사", "time": "오전 10:30 같은 시간", "text": "메시지 내용"}
  ],
  "actionItems": ["일정 변경 요청", "취소" 등 강사가 처리해야 할 것]
}

날짜를 알 수 없으면 date는 빈 문자열로 두세요.`
      });
      const result = await callClaude([{ role: 'user', content }]);
      const cleaned = result.replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(cleaned);
      setKakaoParsed(parsed);
    } catch (e) {
      console.error(e);
      alert('분석 실패: ' + e.message);
    }
    setKakaoLoading(false);
  };

  const saveKakao = async () => {
    if (!kakaoParsed) return;
    const memoText = `📱 카톡 대화\n${kakaoParsed.summary || ''}\n\n` +
      (kakaoParsed.messages || []).map(m => `[${m.from}${m.time ? ` · ${m.time}` : ''}] ${m.text}`).join('\n') +
      ((kakaoParsed.actionItems || []).length ? `\n\n📌 처리 필요:\n${kakaoParsed.actionItems.map(a => '· ' + a).join('\n')}` : '');
    const memoDate = kakaoParsed.date || toYMD(new Date());
    const next = [{ id: uid(), date: memoDate, text: memoText, source: 'kakao' }, ...items]
      .sort((a, b) => b.date.localeCompare(a.date));
    await onUpdate(next);
    setAdding(false); setKakaoImages([]); setKakaoParsed(null); setMode('text');
    toast('카톡 대화 저장됨');
  };

  return (
    <div className="space-y-2">
      {!adding && (
        <div className="flex gap-2">
          <Button icon={Plus} variant="soft" onClick={() => { setAdding(true); setMode('text'); }} className="flex-1">새 기록</Button>
          <Button icon={Camera} variant="soft" onClick={() => { setAdding(true); setMode('kakao'); }} className="flex-1">카톡 캡처</Button>
        </div>
      )}
      {adding && mode === 'text' && (
        <div className="rounded-2xl p-3 space-y-2" style={{ backgroundColor: theme.cardAlt, border: `1px solid ${theme.line}` }}>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <TextArea value={text} onChange={(e) => setText(e.target.value)} placeholder="수업 내용, 회원 컨디션, 변경 사항, 상담 내용 등" />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => { setAdding(false); setText(''); }}>취소</Button>
            <Button icon={Check} onClick={add}>저장</Button>
          </div>
        </div>
      )}
      {adding && mode === 'kakao' && (
        <div className="rounded-2xl p-3 space-y-2" style={{ backgroundColor: '#FFF8E8', border: `1px solid #C8A366` }}>
          <div className="text-[12px] font-medium" style={{ color: '#5E4520' }}>📱 카톡 캡처 업로드</div>
          <div className="text-[10px]" style={{ color: '#8B6F30' }}>
            카톡 대화 캡처를 올리면 AI가 대화를 정리해서 저장해줘요.
          </div>
          
          {!kakaoParsed ? (
            <>
              <input ref={fileRef} type="file" accept="image/*" multiple
                onChange={(e) => handleKakaoFiles(e.target.files)} style={{ display: 'none' }} />
              <Button variant="soft" icon={Upload} onClick={() => fileRef.current?.click()} className="w-full">
                캡처 선택 ({kakaoImages.length}개)
              </Button>
              {kakaoImages.length > 0 && (
                <div className="grid grid-cols-3 gap-1.5">
                  {kakaoImages.map(img => (
                    <div key={img.id} className="relative">
                      <img src={img.dataUrl} className="w-full aspect-square object-cover rounded-md" />
                      <button onClick={() => setKakaoImages(kakaoImages.filter(x => x.id !== img.id))}
                        className="absolute top-1 right-1 w-5 h-5 rounded-full flex items-center justify-center"
                        style={{ backgroundColor: theme.danger, color: '#FFF' }}>
                        <X size={10} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={() => { setAdding(false); setKakaoImages([]); }}>취소</Button>
                <Button icon={Sparkles} onClick={analyzeKakao} disabled={kakaoLoading || kakaoImages.length === 0}>
                  {kakaoLoading ? '분석 중...' : 'AI 분석'}
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className="rounded-lg p-2" style={{ backgroundColor: '#FFF', border: `1px solid ${theme.line}` }}>
                <div className="text-[11px] font-bold mb-1" style={{ color: theme.accent }}>분석 결과</div>
                {kakaoParsed.date && <div className="text-[11px] mb-1" style={{ color: theme.inkMute }}>날짜: {kakaoParsed.date}</div>}
                <div className="text-[12px] mb-2" style={{ color: theme.ink }}>{kakaoParsed.summary}</div>
                {(kakaoParsed.messages || []).length > 0 && (
                  <div className="space-y-1 mb-2 max-h-32 overflow-y-auto text-[11px]">
                    {kakaoParsed.messages.map((m, i) => (
                      <div key={i} style={{ color: m.from === '강사' ? theme.accent : theme.ink }}>
                        <span style={{ fontWeight: 600 }}>{m.from}</span>
                        {m.time && <span style={{ color: theme.inkMute, fontSize: 10 }}> · {m.time}</span>}
                        <span style={{ marginLeft: 4 }}>{m.text}</span>
                      </div>
                    ))}
                  </div>
                )}
                {(kakaoParsed.actionItems || []).length > 0 && (
                  <div className="text-[11px] mt-2 p-2 rounded" style={{ backgroundColor: theme.warnBg, color: '#5E4520' }}>
                    <div style={{ fontWeight: 600, marginBottom: 2 }}>📌 처리 필요</div>
                    {kakaoParsed.actionItems.map((a, i) => <div key={i}>· {a}</div>)}
                  </div>
                )}
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={() => { setKakaoParsed(null); }}>다시 분석</Button>
                <Button icon={Check} onClick={saveKakao}>저장</Button>
              </div>
            </>
          )}
        </div>
      )}
      {items.length === 0 ? (
        <EmptyState icon={FileText} title="아직 메모가 없어요" />
      ) : (
        <div className="space-y-2">
          {items.map(m => (
            <div key={m.id} className="rounded-2xl p-3" style={{ backgroundColor: theme.card, border: `1px solid ${theme.lineLight}` }}>
              {editingId === m.id ? (
                <div className="space-y-2">
                  <Input type="date" value={editDate} onChange={(e) => setEditDate(e.target.value)} />
                  <TextArea value={editText} onChange={(e) => setEditText(e.target.value)} rows={4} />
                  <div className="flex justify-end gap-2">
                    <Button variant="ghost" size="sm" onClick={() => setEditingId(null)}>취소</Button>
                    <Button icon={Check} size="sm" onClick={saveEdit}>저장</Button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex justify-between items-baseline mb-1">
                    <div className="text-[12px] font-medium tabular-nums flex items-center gap-1" style={{ color: theme.accent }}>
                      {m.date}
                      {m.source === 'kakao' && <span style={{ fontSize: 10, color: '#C8A366' }}>📱 카톡</span>}
                    </div>
                    <div className="flex gap-1">
                      <button onClick={() => startEdit(m)} className="p-1" style={{ color: theme.inkMute }} title="수정">
                        <Edit3 size={12} />
                      </button>
                      <button onClick={() => del(m.id)} className="p-1" style={{ color: theme.inkMute }} title="삭제">
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                  <div className="text-[13px] whitespace-pre-wrap" style={{ color: theme.ink }}>{m.text}</div>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- Progress Timeline with AI photo import ---------- */
function ProgressTimeline({ items, passes = [], onUpdate, toast, memberName }) {
  const [adding, setAdding] = useState(false);
  const [mode, setMode] = useState('text'); // text | photo
  const [date, setDate] = useState(toYMD(new Date()));
  const [classType, setClassType] = useState('');
  const [bodyState, setBodyState] = useState('');
  const [afterChange, setAfterChange] = useState('');
  const [memo, setMemo] = useState('');
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(false);
  const fileRef = useRef();

  const reset = () => {
    setDate(toYMD(new Date())); setClassType('');
    setBodyState(''); setAfterChange(''); setMemo(''); setImages([]);
    setMode('text'); setAdding(false);
  };

  const add = async () => {
    if (!bodyState.trim() && !afterChange.trim() && !memo.trim()) {
      toast('내용을 입력해주세요');
      return;
    }
    const next = [{
      id: uid(), date, classType, bodyState, afterChange, memo,
    }, ...items].sort((a, b) => b.date.localeCompare(a.date));
    await onUpdate(next);
    reset();
    toast('경과 기록 저장됨');
  };

  const del = async (id) => {
    if (!confirm('삭제할까요?')) return;
    await onUpdate(items.filter(x => x.id !== id));
  };

  const handleFiles = async (files) => {
    const arr = [...images];
    for (const f of files) {
      try {
        // 이미지 자동 압축 (1568px, JPEG 85%) - fetch 에러 방지
        const { data, media_type } = await fileToCompressedBase64(f);
        arr.push({ name: f.name, data, media_type });
      } catch (e) {
        console.error('이미지 처리 실패:', f.name, e);
        if (toast) toast(`이미지 처리 실패: ${f.name}`);
      }
    }
    setImages(arr);
  };

  const analyzePhoto = async () => {
    if (images.length === 0) { toast('사진을 업로드해주세요'); return; }
    setLoading(true);
    try {
      const system = `당신은 한국 요가 강사의 경과 기록지 사진을 읽어내는 어시스턴트입니다. 사진에서 날짜, 수업 유형, 그날의 몸 상태, 수업 후 변화, 메모를 읽어 아래 JSON으로만 답해주세요. 날짜가 MM/DD 형식이면 2026년으로 보정해 YYYY-MM-DD로 작성해주세요.

{
  "entries": [
    {
      "date": "YYYY-MM-DD",
      "classType": "수업 유형 (예: 개인레슨 1회차)",
      "bodyState": "그날의 몸 상태",
      "afterChange": "수업 후 변화",
      "memo": "메모"
    }
  ]
}

JSON만 출력. 코드펜스 금지.`;
      const content = images.map(img => ({
        type: 'image', source: { type: 'base64', media_type: img.media_type, data: img.data },
      }));
      content.push({ type: 'text', text: `${memberName}님의 경과 기록지입니다. 각 행을 읽어서 entries 배열로 반환해주세요.` });
      const resp = await callClaude([{ role: 'user', content }], system);
      const parsed = tryParseJSON(resp);
      if (parsed?.entries?.length) {
        const newEntries = parsed.entries.map(e => ({ id: uid(), ...e }));
        const next = [...newEntries, ...items].sort((a, b) => b.date.localeCompare(a.date));
        await onUpdate(next);
        reset();
        toast(`${newEntries.length}개 경과 기록이 추가됐어요`);
      } else {
        toast('읽을 수 없었어요. 직접 입력해주세요');
      }
    } catch (e) {
      toast('분석 실패: ' + (e.message || ''));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-2">
      {!adding && (
        <Button icon={Plus} variant="soft" onClick={() => setAdding(true)} className="w-full">새 경과 기록</Button>
      )}
      {adding && (
        <div className="rounded-2xl p-3 space-y-3" style={{ backgroundColor: theme.cardAlt, border: `1px solid ${theme.line}` }}>
          <div className="flex gap-1 text-[12px]">
            <button onClick={() => setMode('text')} className="flex-1 py-1.5 rounded-md"
              style={{
                backgroundColor: mode === 'text' ? theme.accent : 'transparent',
                color: mode === 'text' ? theme.card : theme.inkSoft,
                border: `1px solid ${theme.line}`,
              }}>
              <FileText size={12} className="inline mr-1" /> 직접 입력
            </button>
            <button onClick={() => setMode('photo')} className="flex-1 py-1.5 rounded-md"
              style={{
                backgroundColor: mode === 'photo' ? theme.accent : 'transparent',
                color: mode === 'photo' ? theme.card : theme.inkSoft,
                border: `1px solid ${theme.line}`,
              }}>
              <Camera size={12} className="inline mr-1" /> 사진 업로드
            </button>
          </div>

          {mode === 'text' ? (
            <>
              <div className="grid grid-cols-2 gap-2">
                <Field label="날짜">
                  <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                </Field>
                <Field label="수업 유형">
                  <Input value={classType} onChange={(e) => setClassType(e.target.value)} placeholder="예: 개인레슨 1회차" />
                </Field>
              </div>
              <Field label="그날의 몸 상태">
                <TextArea value={bodyState} onChange={(e) => setBodyState(e.target.value)} style={{ minHeight: 60 }} />
              </Field>
              <Field label="수업 후 변화">
                <TextArea value={afterChange} onChange={(e) => setAfterChange(e.target.value)} style={{ minHeight: 60 }} />
              </Field>
              <Field label="메모 (선택)">
                <Input value={memo} onChange={(e) => setMemo(e.target.value)} />
              </Field>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={reset}>취소</Button>
                <Button icon={Check} onClick={add}>저장</Button>
              </div>
            </>
          ) : (
            <>
              <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => handleFiles(e.target.files)} />
              <button onClick={() => fileRef.current?.click()}
                className="w-full py-6 rounded-2xl flex flex-col items-center gap-1.5 border-2 border-dashed"
                style={{ borderColor: theme.line, color: theme.inkSoft, backgroundColor: theme.card }}>
                <Upload size={20} />
                <div className="text-sm font-medium">경과 기록지 사진</div>
                <div className="text-[11px]" style={{ color: theme.inkMute }}>여러 장 가능</div>
              </button>
              {images.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {images.map((img, i) => (
                    <div key={`${i}-${(img.data || '').slice(0, 16)}`} className="relative">
                      <img src={`data:${img.media_type};base64,${img.data}`} className="w-16 h-16 object-cover rounded-lg" alt="" />
                      <button onClick={() => setImages(images.filter((_, j) => j !== i))}
                        className="absolute -top-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center"
                        style={{ backgroundColor: theme.danger, color: 'white' }}>
                        <X size={10} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={reset}>취소</Button>
                <button onClick={analyzePhoto} disabled={loading || !images.length}
                  className="px-3.5 py-2 text-sm font-medium rounded-lg flex items-center gap-1.5 disabled:opacity-60"
                  style={{ backgroundColor: theme.accent, color: '#FFF' }}>
                  {loading ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                  {loading ? '읽는 중...' : 'AI로 읽어서 추가'}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {items.length === 0 ? (
        <EmptyState icon={ClipboardList} title="아직 경과 기록이 없어요" hint="개인레슨 중심으로 기록해보세요" />
      ) : (
        <div className="space-y-4">
          {(() => {
            // 경과 기록을 수강권별로 그룹핑
            // 각 기록의 날짜가 어느 수강권 기간(startDate~expiryDate)에 속하는지 매칭
            // 매칭 안 되는 건 '기타' 그룹으로
            const sortedPasses = [...passes]
              .filter(p => p.startDate)
              .sort((a, b) => (b.startDate || '').localeCompare(a.startDate || '')); // 최신 수강권 먼저
            
            // 각 record → passId 매칭
            const matchPass = (recDate) => {
              if (!recDate) return null;
              // 날짜가 기간 안에 들어가는 수강권 (여러 개면 startDate 늦은 것 우선)
              const candidates = sortedPasses.filter(p => 
                p.startDate <= recDate && (!p.expiryDate || recDate <= p.expiryDate)
              );
              if (candidates.length > 0) return candidates[0];
              // 기간 매칭 실패 — startDate가 가장 가까운(이전) 수강권
              const before = sortedPasses.filter(p => p.startDate <= recDate);
              if (before.length > 0) return before[0];
              return null;
            };
            
            // 그룹: passId → { pass, records[] }
            const groups = new Map();
            const noPassRecords = [];
            [...items].forEach(rec => {
              const pass = matchPass(rec.date);
              if (!pass) { noPassRecords.push(rec); return; }
              if (!groups.has(pass.id)) groups.set(pass.id, { pass, records: [] });
              groups.get(pass.id).records.push(rec);
            });
            
            // 수강권 라벨 만들기 (예: "5월 수강권 · 8회")
            // 같은 월에 여러 수강권이면 시작일(일자)까지 붙여서 구분
            const monthCount = {};
            sortedPasses.forEach(p => {
              const mm = p.startDate ? p.startDate.slice(0, 7) : '?';
              monthCount[mm] = (monthCount[mm] || 0) + 1;
            });
            const passLabel = (pass) => {
              const mm = pass.startDate ? pass.startDate.slice(0, 7) : '';
              const startM = pass.startDate ? parseInt(pass.startDate.slice(5, 7)) : null;
              const startD = pass.startDate ? parseInt(pass.startDate.slice(8, 10)) : null;
              // 같은 월에 2개 이상이면 "5월 14일~"처럼 일자까지
              const dateStr = (monthCount[mm] > 1 && startM && startD)
                ? `${startM}월 ${startD}일~ `
                : (startM ? `${startM}월 ` : '');
              const typeStr = pass.type || `${pass.totalSessions || ''}회`;
              return `${dateStr}수강권 · ${typeStr}`;
            };
            const passPeriod = (pass) => {
              const s = pass.startDate ? pass.startDate.slice(5).replace('-', '/') : '';
              const e = pass.expiryDate ? pass.expiryDate.slice(5).replace('-', '/') : '';
              return s && e ? `${s} ~ ${e}` : '';
            };
            
            // 섹션 렌더 순서: sortedPasses 순서대로 (그룹 있는 것만), 마지막에 기타
            const sections = [];
            sortedPasses.forEach(pass => {
              const g = groups.get(pass.id);
              if (g) sections.push(g);
            });
            // groups에 있지만 sortedPasses에 없는 경우 방어
            groups.forEach((g, pid) => {
              if (!sections.includes(g)) sections.push(g);
            });
            
            // 캔슬/취소성 기록 판별 (afterChange/bodyState가 '캔슬','취소' 등)
            const isCancelRecord = (p) => {
              const txt = `${p.afterChange || ''} ${p.bodyState || ''} ${p.classType || ''}`.trim();
              return /캔슬|취소|결석|노쇼|no.?show|cancel/i.test(txt) && txt.length < 30;
            };
            
            const renderRecord = (p, sessionNo) => {
              const cancelled = isCancelRecord(p);
              return (
              <div key={p.id} className="rounded-2xl p-3" style={{ 
                backgroundColor: cancelled ? theme.cardAlt : theme.card, 
                border: `1px solid ${theme.lineLight}`,
                opacity: cancelled ? 0.7 : 1,
              }}>
                <div className="flex justify-between items-baseline mb-2">
                  <div className="flex items-baseline gap-2">
                    <div className="text-[12px] font-medium tabular-nums" 
                      style={{ color: cancelled ? theme.inkMute : theme.accent }}>{p.date}</div>
                    {cancelled ? (
                      <Chip tone="neutral" size="sm">취소/결석</Chip>
                    ) : sessionNo != null ? (
                      <Chip tone="accent" size="sm">{sessionNo}회차</Chip>
                    ) : (
                      <Chip tone="neutral" size="sm">미차감</Chip>
                    )}
                  </div>
                  <button onClick={() => del(p.id)} className="p-1" style={{ color: theme.inkMute }}>
                    <Trash2 size={12} />
                  </button>
                </div>
                {p.bodyState && (
                  <div className="mb-1.5">
                    <div className="text-[10px] font-semibold" style={{ color: theme.inkSoft }}>그날의 몸 상태</div>
                    <div className="text-[13px] whitespace-pre-wrap" style={{ color: theme.ink }}>{p.bodyState}</div>
                  </div>
                )}
                {p.afterChange && (
                  <div className="mb-1.5">
                    <div className="text-[10px] font-semibold" style={{ color: theme.accent2 }}>
                      {cancelled ? '메모' : '수업 후 변화'}
                    </div>
                    <div className="text-[13px] whitespace-pre-wrap" style={{ color: theme.ink }}>{p.afterChange}</div>
                  </div>
                )}
                {p.memo && (
                  <div className="text-[11px] mt-1" style={{ color: theme.inkMute }}>메모: {p.memo}</div>
                )}
              </div>
              );
            };
            
            return (
              <>
                {sections.map(({ pass, records }) => {
                  // ⭐ 회차는 progressLog 개수가 아니라 "실제 출석(sessionDates)" 기준으로 매김
                  // 캔슬/미출석 기록(sessionDates에 없는 날짜)은 회차 안 매김
                  const attendedDates = [...(pass.sessionDates || [])].sort();
                  const dateToSessionNo = new Map();
                  attendedDates.forEach((dt, i) => dateToSessionNo.set(dt, i + 1));
                  
                  // 각 record의 회차: 그 날짜가 sessionDates에 있으면 순번, 없으면 null
                  const sessionNoMap = new Map();
                  records.forEach(r => {
                    sessionNoMap.set(r.id, dateToSessionNo.get(r.date) ?? null);
                  });
                  
                  const byDateDesc = [...records].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
                  return (
                    <div key={pass.id}>
                      <div className="flex items-baseline gap-2 mb-2 px-1">
                        <div className="text-[12px] font-bold" style={{ color: theme.ink }}>
                          {passLabel(pass)}
                        </div>
                        <div className="text-[10px]" style={{ color: theme.inkMute }}>
                          {passPeriod(pass)}
                        </div>
                      </div>
                      <div className="space-y-2">
                        {byDateDesc.map(r => renderRecord(r, sessionNoMap.get(r.id)))}
                      </div>
                    </div>
                  );
                })}
                {noPassRecords.length > 0 && (
                  <div>
                    <div className="text-[12px] font-bold mb-2 px-1" style={{ color: theme.inkMute }}>
                      기타 기록
                    </div>
                    <div className="space-y-2">
                      {[...noPassRecords]
                        .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
                        .map(r => renderRecord(r, null))}
                    </div>
                  </div>
                )}
              </>
            );
          })()}
        </div>
      )}
    </div>
  );
}

function AssessmentPanel({ member, onUpdate, toast }) {
  const [mode, setMode] = useState('view'); // view | edit | photo
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editData, setEditData] = useState(null);
  const fileRef = useRef();

  const a = member.assessment;

  // Enter edit mode with current data
  const startEdit = () => {
    setEditData({
      keyPoint: a?.keyPoint || '',
      summary: a?.summary || '',
      observations: (a?.observations || []).join('\n'),
      recommendations: (a?.recommendations || []).join('\n'),
      cautions: (a?.cautions || []).join('\n'),
    });
    setMode('edit');
  };

  const saveEdit = async () => {
    const updated = {
      ...a,
      keyPoint: editData.keyPoint,
      summary: editData.summary,
      observations: editData.observations.split('\n').filter(Boolean),
      recommendations: editData.recommendations.split('\n').filter(Boolean),
      cautions: editData.cautions.split('\n').filter(Boolean),
      updatedAt: toYMD(new Date()),
    };
    await onUpdate({ ...member, assessment: updated });
    toast('분석 내용을 수정했어요');
    setMode('view');
  };

  // Photo re-analysis
  const handleFiles = async (files) => {
    const arr = [...images];
    for (const f of files) {
      try {
        // 이미지 자동 압축 (1568px, JPEG 85%) - fetch 에러 방지
        const { data, media_type } = await fileToCompressedBase64(f);
        arr.push({ name: f.name, data, media_type });
      } catch (e) {
        console.error('이미지 처리 실패:', f.name, e);
        if (toast) toast(`이미지 처리 실패: ${f.name}`);
      }
    }
    setImages(arr);
  };

  const analyzePhotos = async () => {
    if (!images.length) { toast('사진을 올려주세요'); return; }
    setLoading(true);
    try {
      const existing = a ? `\n\n기존 분석 내용:\n${JSON.stringify(a, null, 2)}` : '';
      const system = `당신은 한국 요가원 강사를 돕는 몸 상태 분석 전문 어시스턴트입니다. 회원의 상태 기록지, 메모, 사진을 보고 수업에 활용할 분석을 작성합니다.

기존 분석이 있으면 새 자료와 합쳐서 업데이트하세요.${existing}

반드시 아래 JSON만 출력하세요. 설명/코드펜스 금지.
{
  "keyPoint": "핵심 주의사항 한 줄 요약 (예: 골반 후방경사 · 목디스크 경미 · 손가락 방아쇠증후군)",
  "summary": "전반적인 몸 상태 2-3문장 요약",
  "observations": ["관찰사항1", "관찰사항2"],
  "recommendations": ["추천동작1", "추천동작2"],
  "cautions": ["주의사항1", "주의사항2"]
}`;

      const content = images.map(img => ({
        type: 'image',
        source: { type: 'base64', media_type: img.media_type, data: img.data },
      }));
      content.push({ type: 'text', text: `${member.name}님의 자료입니다. 분석해주세요.` });

      const resp = await callClaude([{ role: 'user', content }], system);
      const result = tryParseJSON(resp);
      if (result?.keyPoint || result?.summary) {
        const updated = {
          ...a,
          ...result,
          updatedAt: toYMD(new Date()),
          rawInput: (a?.rawInput ? a.rawInput + '\n---\n' : '') + `사진 ${images.length}장 추가 분석 ${toYMD(new Date())}`,
        };
        await onUpdate({ ...member, assessment: updated });
        toast('분석이 업데이트됐어요');
        setImages([]);
        setMode('view');
      } else {
        toast('읽을 수 없었어요. 더 밝은 사진으로 다시 시도해주세요');
      }
    } catch (e) {
      toast('분석 실패: ' + (e.message || ''));
    } finally {
      setLoading(false);
    }
  };

  // ── 사진 분석 모드 ──
  if (mode === 'photo') return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 mb-1">
        <button onClick={() => { setMode('view'); setImages([]); }} style={{ color: theme.inkSoft }}>
          <ChevronLeft size={16} />
        </button>
        <div className="font-semibold text-sm" style={{ color: theme.ink }}>사진으로 분석 업데이트</div>
      </div>
      <div className="text-[12px]" style={{ color: theme.inkSoft }}>
        상태 기록지, 메모, 사진 등 새 자료를 올리면 기존 분석에 합쳐서 업데이트해요.
      </div>
      <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => handleFiles(e.target.files)} />
      <button onClick={() => fileRef.current?.click()}
        className="w-full rounded-2xl p-5 border-2 border-dashed flex flex-col items-center gap-1.5"
        style={{ borderColor: theme.line, backgroundColor: theme.cardAlt }}>
        <Upload size={20} style={{ color: theme.accent }} />
        <div className="text-sm font-medium" style={{ color: theme.ink }}>사진 선택</div>
        <div className="text-[11px]" style={{ color: theme.inkMute }}>여러 장 가능</div>
      </button>
      {images.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {images.map((img, i) => (
            <div key={i} className="text-[11px] px-2 py-1 rounded-lg flex items-center gap-1"
              style={{ backgroundColor: theme.accentSoft, color: theme.inkSoft }}>
              <FileText size={11} /> {img.name}
              <button onClick={() => setImages(images.filter((_, j) => j !== i))}>×</button>
            </div>
          ))}
        </div>
      )}
      <Button icon={loading ? Loader2 : Sparkles} onClick={analyzePhotos} disabled={loading || !images.length} className="w-full">
        {loading ? 'AI가 분석 중...' : 'AI로 분석 업데이트'}
      </Button>
    </div>
  );

  // ── 수동 편집 모드 ──
  if (mode === 'edit') return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 mb-1">
        <button onClick={() => setMode('view')} style={{ color: theme.inkSoft }}>
          <ChevronLeft size={16} />
        </button>
        <div className="font-semibold text-sm" style={{ color: theme.ink }}>분석 직접 수정</div>
      </div>
      {[
        { label: '핵심 포인트', key: 'keyPoint', rows: 2 },
        { label: '요약', key: 'summary', rows: 3 },
        { label: '관찰사항 (줄 구분)', key: 'observations', rows: 4 },
        { label: '추천 동작 (줄 구분)', key: 'recommendations', rows: 4 },
        { label: '주의사항 (줄 구분)', key: 'cautions', rows: 3 },
      ].map(({ label, key, rows }) => (
        <Field key={key} label={label}>
          <TextArea rows={rows} value={editData[key]}
            onChange={(e) => setEditData({ ...editData, [key]: e.target.value })} />
        </Field>
      ))}
      <div className="flex gap-2 justify-end">
        <Button variant="ghost" onClick={() => setMode('view')}>취소</Button>
        <Button icon={Check} onClick={saveEdit}>저장</Button>
      </div>
    </div>
  );

  // ── 보기 모드 ──
  return (
    <div className="space-y-3 text-sm">
      {/* 액션 버튼 */}
      <div className="flex gap-2">
        <Button icon={Edit3} variant="soft" size="sm" onClick={startEdit}>직접 수정</Button>
        <Button icon={Camera} variant="soft" size="sm" onClick={() => setMode('photo')}>사진으로 업데이트</Button>
      </div>

      {!a ? (
        <div className="text-center py-6">
          <Sparkles size={28} className="mx-auto mb-2 opacity-60" style={{ color: theme.accent }} />
          <div className="text-sm" style={{ color: theme.inkSoft }}>아직 분석 자료가 없어요</div>
          <div className="text-xs mt-1" style={{ color: theme.inkMute }}>
            위 버튼으로 직접 입력하거나 사진을 올려주세요
          </div>
        </div>
      ) : (
        <>
          {a.keyPoint && (
            <div className="p-3 rounded-2xl" style={{ backgroundColor: theme.highlight }}>
              <div className="text-[11px] font-semibold mb-1" style={{ color: theme.accent2 }}>핵심 포인트</div>
              <div className="text-sm" style={{ color: theme.ink }}>{a.keyPoint}</div>
            </div>
          )}
          {a.summary && (
            <div>
              <div className="text-[11px] font-semibold mb-1" style={{ color: theme.inkSoft }}>요약</div>
              <div className="text-sm whitespace-pre-wrap" style={{ color: theme.ink }}>{a.summary}</div>
            </div>
          )}
          {a.observations?.length > 0 && <Section title="관찰사항" items={a.observations} color={theme.accent} />}
          {a.recommendations?.length > 0 && <Section title="추천 동작" items={a.recommendations} color={theme.accent2} bullet="▸" />}
          {a.cautions?.length > 0 && <Section title="주의사항" items={a.cautions} color={theme.danger} bullet="⚠" />}
          <div className="flex items-center justify-between pt-1">
            <div className="text-[10px]" style={{ color: theme.inkMute }}>업데이트 {a.updatedAt}</div>
            <Button variant="ghost" size="sm" icon={Trash2}
              onClick={async () => {
                if (!confirm('분석 내용을 삭제할까요?')) return;
                const u = { ...member }; delete u.assessment;
                await onUpdate(u); toast('삭제됨');
              }}>삭제</Button>
          </div>
        </>
      )}
    </div>
  );
}

/* =========================================================
   Files Panel - 영수증/회원권 등록증 첨부
   ========================================================= */
function FilesPanel({ member, toast }) {
  const [category, setCategory] = useState('receipt'); // receipt | passcard
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(null);
  const fileInputRef = useRef(null);
  
  const BUCKET = 'member-files';
  const PREFIX = `${member.id}/${category}`;
  const CATEGORY_LABEL = { receipt: '영수증', passcard: '회원권 등록증' };
  
  // 파일 목록 로드
  const loadFiles = async () => {
    setLoading(true);
    try {
      const list = await sb.listFiles(BUCKET, PREFIX);
      setFiles(Array.isArray(list) ? list : []);
    } catch (e) {
      console.error(e);
      setFiles([]);
    }
    setLoading(false);
  };
  
  useEffect(() => {
    loadFiles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [member.id, category]);
  
  // 파일 업로드
  const handleUpload = async (e) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    
    setUploading(true);
    let successCount = 0;
    for (const file of files) {
      // 이미지인지 확인
      if (!file.type.startsWith('image/')) {
        toast(`${file.name}은 이미지가 아니라 건너뜀`);
        continue;
      }
      // 5MB 제한
      if (file.size > 10 * 1024 * 1024) {
        toast(`${file.name}은 10MB 초과 (건너뜀)`);
        continue;
      }
      
      // 파일명: {member_id}/{category}/{timestamp}-{원본파일명}
      const ext = file.name.split('.').pop();
      const timestamp = Date.now();
      const safeName = `${timestamp}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const path = `${PREFIX}/${safeName}`;
      
      const result = await sb.uploadFile(BUCKET, path, file);
      if (result.ok) successCount++;
      else toast(`업로드 실패: ${file.name}`);
    }
    setUploading(false);
    if (successCount > 0) {
      toast(`✓ ${successCount}개 업로드 완료`);
      await loadFiles();
    }
    // input 초기화 (같은 파일 다시 선택 가능하게)
    if (fileInputRef.current) fileInputRef.current.value = '';
  };
  
  // 파일 보기 (Signed URL)
  const handleView = async (filename) => {
    const path = `${PREFIX}/${filename}`;
    const url = await sb.getSignedUrl(BUCKET, path, 3600);
    if (url) {
      setPreviewUrl(url);
    } else {
      toast('파일 열기 실패');
    }
  };
  
  // 파일 삭제
  const handleDelete = async (filename) => {
    if (!confirm(`이 파일을 삭제할까요?\n${filename}`)) return;
    const path = `${PREFIX}/${filename}`;
    const ok = await sb.deleteFile(BUCKET, path);
    if (ok) {
      toast('삭제 완료');
      await loadFiles();
    } else {
      toast('삭제 실패');
    }
  };
  
  // 파일명에서 timestamp 빼고 보기 좋게
  const displayName = (name) => {
    const m = name.match(/^(\d+)-(.*)$/);
    if (!m) return name;
    const date = new Date(parseInt(m[1]));
    const dateStr = `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
    return `${dateStr} · ${m[2]}`;
  };
  
  return (
    <div className="space-y-3 pb-4">
      {/* 카테고리 탭 */}
      <div className="flex gap-2">
        {[
          { id: 'receipt', label: '영수증' },
          { id: 'passcard', label: '회원권 등록증' },
        ].map(c => (
          <button key={c.id} onClick={() => setCategory(c.id)}
            style={{
              flex: 1,
              padding: '8px 12px',
              borderRadius: 8,
              fontSize: 13,
              fontWeight: 600,
              background: category === c.id ? theme.accent : theme.cardAlt,
              color: category === c.id ? '#FFF' : theme.inkSoft,
              border: `1px solid ${category === c.id ? theme.accent : theme.line}`,
              cursor: 'pointer',
            }}>
            {c.label}
          </button>
        ))}
      </div>
      
      {/* 업로드 버튼 */}
      <div>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleUpload}
          style={{ display: 'none' }}
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          style={{
            width: '100%',
            padding: '10px',
            borderRadius: 10,
            background: theme.accent,
            color: '#FFF',
            border: 'none',
            fontSize: 13,
            fontWeight: 700,
            cursor: 'pointer',
            opacity: uploading ? 0.6 : 1,
          }}>
          {uploading ? '업로드 중...' : `📷 ${CATEGORY_LABEL[category]} 사진 추가`}
        </button>
        <div style={{ fontSize: 10.5, color: theme.inkMute, textAlign: 'center', marginTop: 4 }}>
          이미지 · 최대 10MB · 여러 장 동시 업로드 가능
        </div>
      </div>
      
      {/* 파일 목록 */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: 20, color: theme.inkMute, fontSize: 12 }}>
          불러오는 중...
        </div>
      ) : files.length === 0 ? (
        <div style={{ 
          textAlign: 'center', padding: '24px 12px', 
          color: theme.inkMute, fontSize: 12,
          background: theme.cardAlt, borderRadius: 10,
          border: `1px dashed ${theme.line}`,
        }}>
          {CATEGORY_LABEL[category]}이 없어요
        </div>
      ) : (
        <div className="space-y-2">
          {files.map(f => (
            <div key={f.name} style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '8px 10px',
              background: theme.card,
              border: `1px solid ${theme.line}`,
              borderRadius: 8,
            }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 12, color: theme.ink, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {displayName(f.name)}
                </div>
                {f.metadata?.size && (
                  <div style={{ fontSize: 10, color: theme.inkMute, marginTop: 2 }}>
                    {(f.metadata.size / 1024).toFixed(0)} KB
                  </div>
                )}
              </div>
              <button onClick={() => handleView(f.name)} style={{
                padding: '5px 10px', fontSize: 11, fontWeight: 600,
                background: theme.cardAlt, color: theme.ink,
                border: `1px solid ${theme.line}`, borderRadius: 6, cursor: 'pointer',
              }}>보기</button>
              <button onClick={() => handleDelete(f.name)} style={{
                padding: '5px 10px', fontSize: 11, fontWeight: 600,
                background: 'transparent', color: theme.danger || '#C26B4A',
                border: `1px solid ${theme.danger || '#C26B4A'}`, borderRadius: 6, cursor: 'pointer',
              }}>삭제</button>
            </div>
          ))}
        </div>
      )}
      
      {/* 미리보기 모달 */}
      {previewUrl && (
        <div onClick={() => setPreviewUrl(null)} style={{
          position: 'fixed', inset: 0,
          background: 'rgba(0,0,0,0.85)',
          zIndex: 9999,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: 16,
        }}>
          <img src={previewUrl} alt="preview" style={{
            maxWidth: '100%', maxHeight: '100%',
            objectFit: 'contain',
            borderRadius: 8,
          }} />
          <button onClick={() => setPreviewUrl(null)} style={{
            position: 'absolute', top: 16, right: 16,
            width: 36, height: 36, borderRadius: '50%',
            background: '#FFF', color: '#000', border: 'none',
            fontSize: 20, fontWeight: 700, cursor: 'pointer',
          }}>×</button>
        </div>
      )}
    </div>
  );
}

/* =========================================================
   Pass Editor + Pass Converter
   ========================================================= */
function PassEditor({ member, onClose, onSave, closedDays = [], sessions = null }) {
  const [presetIdx, setPresetIdx] = useState(1);
  const preset = PASS_PRESETS[presetIdx];
  const [paymentDate, setPaymentDate] = useState(toYMD(new Date()));
  const [startDate, setStartDate] = useState(toYMD(new Date()));
  const [type, setType] = useState(preset.label.replace('⭐ ', ''));
  const [total, setTotal] = useState(preset.total || 1);
  const [days, setDays] = useState(preset.days || 30);
  const [price, setPrice] = useState(preset.price);
  const [pricePerSession, setPricePerSession] = useState(0);
  
  // 리듬 수련 보상 - 이전 완료된 수강권 중 대상자
  const eligibleReward = useMemo(() => {
    if (!member?.passes) return null;
    // 가장 최근 완료된(대상자 + 보상 미사용) 수강권 찾기
    const candidates = member.passes
      .filter(p => !p.archived || p.archived) // 모든 수강권 (archived는 전환된 것)
      .map(p => ({ p, rs: rhythmStatus(p, closedDays, sessions ? getCancelledDatesForPass(sessions, member.id, p.id) : null, member.fixedSlots, sessions ? getGroupAttendDates(sessions, member.id) : null) }))
      .filter(({ rs }) => rs?.achieved && !rs?.bonusApplied);
    // p.rhythmRewardUsed === true 면 이미 적용됨
    const usable = candidates.find(({ p }) => !p.rhythmRewardUsed);
    return usable || null;
  }, [member, closedDays]);
  
  const [applyBonus, setApplyBonus] = useState(true);
  const bonus = (eligibleReward && applyBonus) ? eligibleReward.rs.bonus : 0;
  
  // 🌿 5월 이벤트 보너스 (체험자가 5월 1~31일에 체험한 경우)
  const isMayEventEligible = !!member?.mayEventBonus && !member?.mayEventBonusUsed;
  const [applyMayBonus, setApplyMayBonus] = useState(isMayEventEligible);
  const mayBonus = (isMayEventEligible && applyMayBonus) ? 1 : 0;

  // 📝 리뷰 이벤트 보너스 (강사가 수동 체크 - 리뷰 작성자)
  const [applyReviewBonus, setApplyReviewBonus] = useState(false);
  const reviewBonus = applyReviewBonus ? 1 : 0;
  
  const [category, setCategory] = useState(preset.category || 'group');
  const [canHold, setCanHold] = useState(!!preset.canHold);
  const [note, setNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [privSlots, setPrivSlots] = useState([]);

  useEffect(() => {
    const p = PASS_PRESETS[presetIdx];
    if (p.special) return;
    setType(p.label.replace('⭐ ', ''));
    setTotal(p.total || 1);
    setDays(p.days || 30);
    setPrice(p.price);
    setCategory(p.category || 'group');
    setCanHold(!!p.canHold);
    setPricePerSession(0);
  }, [presetIdx]);

  const rawExpiry = toYMD(addDays(fromYMD(startDate), days - 1));
  const extendedExpiry = computeExpiry(startDate, days);
  const holidayCount = countHolidaysIn(startDate, extendedExpiry);

  const handleSave = () => {
    if (preset.special === 'starter') {
      onSave([
        {
          type: '스타터 · 개인레슨 3회', category: 'private',
          totalSessions: 3, days: 90,
          paymentDate, startDate, expiryDate: computeExpiry(startDate, 90),
          price: 0, bundleOf: '스타터 패키지', paymentMethod: paymentMethod || undefined,
          ...(privSlots.length ? { fixedSlots: privSlots } : {}),
        },
        {
          type: '스타터 · 소그룹 6회', category: 'group',
          totalSessions: 6, days: 35,
          paymentDate, startDate, expiryDate: computeExpiry(startDate, 35),
          price: 360000, bundleOf: '스타터 패키지', paymentMethod: paymentMethod || undefined,
        },
      ]);
    } else {
      const totalBonus = bonus + mayBonus + reviewBonus; // 리듬 보상 + 5월 이벤트 + 리뷰 이벤트
      const data = {
        type, category, totalSessions: total + totalBonus,
        paymentDate, startDate, expiryDate: extendedExpiry,
        price, canHold, days, note: note || undefined,
        paymentMethod: paymentMethod || undefined,
        ...(category === 'private' && privSlots.length ? { fixedSlots: privSlots } : {}),
      };
      if (pricePerSession > 0) data.pricePerSession = pricePerSession;
      // 보상 적용 정보
      if (bonus > 0) {
        data.rhythmBonus = bonus;
        data.rhythmBonusFrom = eligibleReward.p.id;
      }
      if (mayBonus > 0) {
        data.mayEventBonus = mayBonus;
      }
      if (reviewBonus > 0) {
        data.reviewEventBonus = reviewBonus;
      }
      onSave(data, eligibleReward && applyBonus ? eligibleReward.p.id : null, mayBonus > 0);
    }
  };

  return (
    <Modal open={true} onClose={onClose} title="수강권 추가">
      <div className="space-y-3">
        {/* 🌿 5월 감사 이벤트 */}
        {isMayEventEligible && (
          <div className="rounded-xl p-3" style={{ backgroundColor: '#E8F0E5', border: '1px solid #5C8A5C' }}>
            <div className="text-[12px] font-bold mb-1" style={{ color: '#3F5A3F' }}>
              🌿 5월 감사 이벤트 대상자!
            </div>
            <div className="text-[10.5px] mb-2" style={{ color: '#4A6E4A' }}>
              5월 체험 후 등록 → <strong>수강권 +1회 보너스</strong>
            </div>
            <label className="flex items-center gap-2 cursor-pointer pt-2"
              style={{ borderTop: '1px dashed #5C8A5C' }}>
              <input 
                type="checkbox" 
                checked={applyMayBonus}
                onChange={(e) => setApplyMayBonus(e.target.checked)}
                style={{
                  width: 18, height: 18,
                  accentColor: '#5C8A5C',
                  cursor: 'pointer',
                }}
              />
              <div className="flex-1">
                <div className="text-[12px] font-bold" style={{ color: '#3F5A3F' }}>
                  5월 이벤트 보너스 +1회 적용
                </div>
                <div className="text-[10px]" style={{ color: '#4A6E4A' }}>
                  {applyMayBonus 
                    ? `${total + bonus}회 → ${total + bonus + 1}회로 등록`
                    : '체크 해제 시 보너스 없이 등록'}
                </div>
              </div>
            </label>
          </div>
        )}
        
        {/* 🏆 리듬 수련 보상 */}
        {eligibleReward && (
          <div className="rounded-xl p-3" style={{ backgroundColor: '#F5EBC8', border: '1px solid #C9A961' }}>
            <div className="text-[12px] font-bold mb-1" style={{ color: '#6B5410' }}>
              🏆 리듬 수련 대상자!
            </div>
            <div className="text-[10.5px] mb-2" style={{ color: '#8B6F30' }}>
              이전 {eligibleReward.p.type}을 {eligibleReward.rs.weeks}주 빠짐없이 완주 → <strong>+{eligibleReward.rs.bonus}회 보상 가능</strong>
            </div>
            <div className="flex justify-between items-center pt-2"
              style={{ borderTop: '1px dashed #C9A961' }}>
              <div>
                <div className="text-[12px] font-bold" style={{ color: '#6B5410' }}>
                  🏆 보상 {eligibleReward.rs.bonus}회 추가
                </div>
                <div className="text-[10px]" style={{ color: '#8B6F30' }}>
                  {applyBonus 
                    ? `${total}회 → ${total + eligibleReward.rs.bonus}회로 등록`
                    : '보상 없이 등록'}
                </div>
              </div>
              <button onClick={() => setApplyBonus(!applyBonus)}
                className="rounded-full transition-all"
                style={{
                  width: 38, height: 22,
                  backgroundColor: applyBonus ? '#C9A961' : '#CCC',
                  position: 'relative',
                  border: 'none',
                  flexShrink: 0,
                }}>
                <div style={{
                  position: 'absolute',
                  width: 18, height: 18,
                  borderRadius: '50%',
                  backgroundColor: '#FFF',
                  top: 2,
                  [applyBonus ? 'right' : 'left']: 2,
                  boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
                  transition: 'all 0.2s',
                }} />
              </button>
            </div>
          </div>
        )}

        {/* 📝 리뷰 이벤트 (수동 체크) */}
        <div className="rounded-xl p-3" style={{ backgroundColor: '#F5EBC8', border: '1px solid #C9A961' }}>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={applyReviewBonus}
              onChange={(e) => setApplyReviewBonus(e.target.checked)}
              style={{ width: 18, height: 18, accentColor: '#C9A961', cursor: 'pointer' }}
            />
            <div className="flex-1">
              <div className="text-[12px] font-bold" style={{ color: '#6B5410' }}>
                📝 리뷰 이벤트 +1회 적용
              </div>
              <div className="text-[10px]" style={{ color: '#8B6F30' }}>
                {applyReviewBonus
                  ? `${total + bonus + mayBonus}회 → ${total + bonus + mayBonus + 1}회로 등록`
                  : '리뷰 작성자에게 +1회 (체크 시 적용)'}
              </div>
            </div>
          </label>
        </div>

        <div>
          <div className="text-xs font-medium mb-1.5" style={{ color: theme.inkSoft }}>소선요가 수강권</div>
          <div className="space-y-1.5">
            {PASS_PRESETS.map((p, i) => (
              <button key={p.label} onClick={() => setPresetIdx(i)}
                className="w-full text-left px-3 py-2 rounded-lg transition-all"
                style={{
                  backgroundColor: presetIdx === i ? theme.accent : theme.card,
                  color: presetIdx === i ? theme.card : theme.ink,
                  border: `1px solid ${presetIdx === i ? theme.accent : theme.line}`,
                }}>
                <div className="flex justify-between items-baseline">
                  <span className="text-sm font-medium">{p.label}</span>
                  <span className="text-[12px] tabular-nums">
                    {p.price > 0 ? `${p.price.toLocaleString()}원` : '자유 입력'}
                  </span>
                </div>
                {p.note && (
                  <div className="text-[11px] mt-0.5" style={{ color: presetIdx === i ? '#FFFFFFCC' : theme.inkMute }}>
                    {p.note}
                  </div>
                )}
              </button>
            ))}
          </div>
        </div>

        {preset.special === 'starter' ? (
          <div className="space-y-2 text-sm p-3 rounded-lg" style={{ backgroundColor: theme.highlight, color: theme.ink }}>
            <div className="font-semibold">스타터 패키지 구성</div>
            <div className="text-[12px]">
              · 개인레슨 3회 · 등록 후 선생님과 일정 조율<br />
              · 소그룹 레슨 6회 · 첫 그룹 수업 시작일 기준 5주 이내 사용 (35일)
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <Field label="결제일">
                <Input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
              </Field>
              <Field label="소그룹 시작일">
                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              </Field>
            </div>
          </div>
        ) : (
          <>
            <Field label="수강권 이름">
              <Input value={type} onChange={(e) => setType(e.target.value)} />
            </Field>
            <div className="grid grid-cols-3 gap-2">
              <Field label="총 횟수">
                <Input type="number" value={total} onChange={(e) => setTotal(Number(e.target.value))} />
              </Field>
              <Field label="유효기간(일)">
                <Input type="number" value={days} onChange={(e) => setDays(Number(e.target.value))} />
              </Field>
              <Field label="종류">
                <Select value={category} onChange={(e) => setCategory(e.target.value)}
                  options={[
                    { value: 'group', label: '소그룹' },
                    { value: 'private', label: '개인' },
                    { value: 'trial', label: '체험' },
                  ]} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label="결제일">
                <Input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
              </Field>
              <Field label="사용 시작일">
                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label="결제 금액">
                <Input type="number" value={price} onChange={(e) => setPrice(Number(e.target.value))} />
              </Field>
              <Field label="회당 금액 (할인가)" hint="정가와 다를 때만 입력">
                <Input type="number" value={pricePerSession} onChange={(e) => setPricePerSession(Number(e.target.value))} placeholder="0" />
              </Field>
            </div>
            <Field label="결제수단">
              <div className="flex flex-wrap gap-1.5 mb-2">
                {['카드', '지역화폐', '계좌이체', '현금(영수증O)', '현금(영수증X)'].map(opt => (
                  <button key={opt} type="button"
                    onClick={() => setPaymentMethod(opt)}
                    className="px-2.5 py-1 rounded-full text-[11px] font-medium"
                    style={{
                      backgroundColor: paymentMethod === opt ? theme.accent : theme.cardAlt2,
                      color: paymentMethod === opt ? '#FFF' : theme.ink,
                      border: `1px solid ${paymentMethod === opt ? theme.accent : theme.line}`,
                    }}>
                    {opt}
                  </button>
                ))}
              </div>
              <Input value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} placeholder="예: 현대카드 일시불, 지역화폐 분할..." />
            </Field>
            <Field label="메모 (선택)">
              <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="예: 할인가 적용, 특별 사항" />
            </Field>

            <div className="text-[12px] p-2.5 rounded-lg space-y-1" style={{ backgroundColor: theme.cardAlt }}>
              <div className="flex justify-between">
                <span style={{ color: theme.inkSoft }}>원래 만료일</span>
                <span className="tabular-nums" style={{ color: theme.ink }}>{rawExpiry}</span>
              </div>
              {holidayCount > 0 ? (
                <>
                  <div className="flex justify-between">
                    <span style={{ color: theme.accent2 }}>공휴일 {holidayCount}일 연장</span>
                    <span className="font-semibold tabular-nums" style={{ color: theme.accent }}>{extendedExpiry}</span>
                  </div>
                  <div className="text-[10px]" style={{ color: theme.inkMute }}>빨간날은 공휴일로 처리해 유효기간이 자동 연장돼요</div>
                </>
              ) : (
                <div className="flex justify-between">
                  <span style={{ color: theme.inkSoft }}>만료일</span>
                  <span className="font-semibold tabular-nums" style={{ color: theme.accent }}>{extendedExpiry}</span>
                </div>
              )}
            </div>
            {canHold && (
              <div className="text-[11px] p-2 rounded-lg" style={{ backgroundColor: theme.highlight, color: theme.ink }}>
                ⏸ 이 수강권은 최대 1주 홀딩이 가능해요 (수강권 상세에서 적용)
              </div>
            )}
          </>
        )}

        {((category === 'private' && !preset.special) || preset.special === 'starter') && (
          <PrivateSlotPicker value={privSlots} onChange={setPrivSlots} />
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>취소</Button>
          <Button icon={Check} onClick={handleSave}>저장</Button>
        </div>
      </div>
    </Modal>
  );
}

/* ---------- Pass Conversion (one-click) ---------- */
function PassConvertDialog({ oldPass, onClose, onConvert }) {
  const remaining = oldPass.totalSessions - oldPass.usedSessions;
  const [newType, setNewType] = useState(`${oldPass.type} 전환`);
  const [newTotal, setNewTotal] = useState(remaining);
  const [newDays, setNewDays] = useState(oldPass.days || 60);
  const [newPrice, setNewPrice] = useState(0);
  const [newCategory, setNewCategory] = useState(oldPass.category || 'group');
  const [newStartDate, setNewStartDate] = useState(toYMD(new Date()));
  const [refundAmount, setRefundAmount] = useState(0);
  const [convertNote, setConvertNote] = useState('');
  const [presetIdx, setPresetIdx] = useState(-1);

  const applyPreset = (i) => {
    setPresetIdx(i);
    const p = PASS_PRESETS[i];
    if (p.special) return;
    setNewType(p.label.replace('⭐ ', ''));
    setNewTotal(p.total || 1);
    setNewDays(p.days || 30);
    setNewPrice(p.price);
    setNewCategory(p.category || 'group');
  };

  const expiryDate = computeExpiry(newStartDate, newDays);

  const handleConvert = () => {
    onConvert(oldPass, {
      type: newType, category: newCategory,
      totalSessions: newTotal, days: newDays,
      paymentDate: toYMD(new Date()), startDate: newStartDate, expiryDate,
      price: newPrice,
      pricePerSession: newPrice > 0 && newTotal > 0 ? Math.round(newPrice / newTotal) : undefined,
      note: convertNote || `${oldPass.type}에서 전환`,
      convertNote: convertNote || `${oldPass.type} → ${newType}`,
    }, refundAmount);
  };

  return (
    <Modal open={true} onClose={onClose} title="수강권 전환">
      <div className="space-y-3">
        <div className="p-3 rounded-2xl" style={{ backgroundColor: theme.cardAlt }}>
          <div className="text-[11px]" style={{ color: theme.inkMute }}>현재 수강권</div>
          <div className="font-semibold" style={{ color: theme.ink }}>{oldPass.type}</div>
          <div className="text-[12px] mt-1" style={{ color: theme.inkSoft }}>
            사용 {oldPass.usedSessions}/{oldPass.totalSessions}회 · 남은 {remaining}회
          </div>
        </div>

        <div className="text-center text-sm" style={{ color: theme.accent }}>
          <ChevronDown size={20} className="mx-auto" />
          새 수강권으로 전환
        </div>

        <div>
          <div className="text-xs font-medium mb-1.5" style={{ color: theme.inkSoft }}>프리셋 (선택)</div>
          <div className="flex flex-wrap gap-1">
            {PASS_PRESETS.filter(p => !p.special).map((p, i) => (
              <button key={p.label} onClick={() => applyPreset(i)}
                className="text-[11px] px-2 py-1 rounded"
                style={{
                  backgroundColor: presetIdx === i ? theme.accent : theme.cardAlt,
                  color: presetIdx === i ? theme.card : theme.inkSoft,
                  border: `1px solid ${theme.line}`,
                }}>
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <Field label="새 수강권 이름">
          <Input value={newType} onChange={(e) => setNewType(e.target.value)} />
        </Field>
        <div className="grid grid-cols-3 gap-2">
          <Field label="횟수">
            <Input type="number" value={newTotal} onChange={(e) => setNewTotal(Number(e.target.value))} />
          </Field>
          <Field label="유효기간(일)">
            <Input type="number" value={newDays} onChange={(e) => setNewDays(Number(e.target.value))} />
          </Field>
          <Field label="종류">
            <Select value={newCategory} onChange={(e) => setNewCategory(e.target.value)}
              options={[
                { value: 'group', label: '소그룹' },
                { value: 'private', label: '개인' },
                { value: 'trial', label: '체험' },
              ]} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="시작일">
            <Input type="date" value={newStartDate} onChange={(e) => setNewStartDate(e.target.value)} />
          </Field>
          <Field label="결제 금액">
            <Input type="number" value={newPrice} onChange={(e) => setNewPrice(Number(e.target.value))} />
          </Field>
        </div>
        <Field label="환불 금액" hint="차액 환불이 있다면 입력 (없으면 0)">
          <Input type="number" value={refundAmount} onChange={(e) => setRefundAmount(Number(e.target.value))} />
        </Field>
        <Field label="전환 사유 / 메모">
          <TextArea value={convertNote} onChange={(e) => setConvertNote(e.target.value)}
            placeholder="예: 몸 상태로 인해 소그룹 → 개인레슨으로 전환" style={{ minHeight: 60 }} />
        </Field>

        <div className="text-[12px] p-2.5 rounded-lg" style={{ backgroundColor: theme.successBg }}>
          <div className="flex justify-between">
            <span>새 만료일</span>
            <span className="font-bold tabular-nums">{expiryDate}</span>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>취소</Button>
          <Button icon={RefreshCw} onClick={handleConvert}>전환하기</Button>
        </div>
      </div>
    </Modal>
  );
}

/* =========================================================
   Class Log — monthly calendar with expanded cells (B option)
   ========================================================= */
function ClassLogView({ classLog, setClassLog, sessions, setSessions, members = [], groupSlots = [], toast }) {
  const [month, setMonth] = useState(() => { const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); return d; });

  const days = useMemo(() => {
    const first = new Date(month);
    const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
    // Monday = 1, Sunday = 0. We show Mon-Fri only.
    // First column index: 0=Mon, 1=Tue, ... 4=Fri
    const firstDow = first.getDay(); // 0=Sun, 1=Mon, ...
    const firstCol = firstDow === 0 || firstDow === 6 ? 0 : firstDow - 1;
    const arr = [];
    for (let i = 0; i < firstCol; i++) arr.push(null);
    for (let d = 1; d <= last.getDate(); d++) {
      const date = new Date(month.getFullYear(), month.getMonth(), d);
      const dow = date.getDay();
      if (dow === 0 || dow === 6) continue; // skip weekends
      arr.push(date);
    }
    while (arr.length % 5 !== 0) arr.push(null);
    return arr;
  }, [month]);

  const [editingDate, setEditingDate] = useState(null);
  const [recDate, setRecDate] = useState(null); // 추천 모달 — 빈 셀 탭하면 열림

  // ===== 검색 (캘린더 인라인, 한글 글자찾기 스타일) =====
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [matchIdx, setMatchIdx] = useState(0);
  const searchInputRef = useRef(null);

  // 검색어를 정규화 (공백/대소문자 무시)
  const normalize = (s) => (s || '').toLowerCase().replace(/\s+/g, '');

  // 전체 classLog에서 매칭된 항목 모두 인덱싱 (날짜순)
  // 각 매칭: { date, entryId, time, content }
  const matches = useMemo(() => {
    const q = normalize(searchQuery);
    if (!q) return [];
    const results = [];
    const dates = Object.keys(classLog).sort();
    dates.forEach(date => {
      const entries = classLog[date] || [];
      entries.forEach(e => {
        const content = e.content || '';
        if (normalize(content).includes(q)) {
          results.push({ date, entryId: e.id, time: e.time, content });
        }
      });
    });
    return results;
  }, [classLog, searchQuery]);

  // 검색어 바뀌면 첫 매칭으로 이동
  useEffect(() => {
    setMatchIdx(0);
  }, [searchQuery]);

  // 현재 매칭이 다른 달이면 자동으로 그 달로 이동
  useEffect(() => {
    if (!matches.length) return;
    const cur = matches[matchIdx];
    if (!cur) return;
    const [y, m] = cur.date.split('-').map(Number);
    if (month.getFullYear() !== y || month.getMonth() !== m - 1) {
      setMonth(new Date(y, m - 1, 1));
    }
  }, [matchIdx, matches]);

  const goPrev = () => {
    if (!matches.length) return;
    setMatchIdx((matchIdx - 1 + matches.length) % matches.length);
  };
  const goNext = () => {
    if (!matches.length) return;
    setMatchIdx((matchIdx + 1) % matches.length);
  };
  const closeSearch = () => {
    setSearchOpen(false);
    setSearchQuery('');
    setMatchIdx(0);
  };

  // 셀 안에서 텍스트 하이라이트용
  // text를 query에 맞춰 쪼개서 노란/주황 marker 적용
  // currentMatch가 이 entry의 매칭이면 첫 매칭을 주황으로
  const renderHighlighted = (text, isCurrentEntry) => {
    const q = normalize(searchQuery);
    if (!q) return text;
    const lower = (text || '').toLowerCase();
    const parts = [];
    let i = 0;
    let firstMatch = true;
    while (i < text.length) {
      // 공백 무시 검색이라 단순 indexOf 안 됨 → 위치 매핑 필요
      // 간단히: 공백 빼고 매칭 위치 찾기
      // 정확도보다 시각 표시 우선이므로, 원본 텍스트에서 q를 직접 검색
      // (검색어에 공백 있는 경우만 별도 처리 — 일단 공백 없다고 가정)
      const idx = lower.indexOf(q, i);
      if (idx === -1) {
        parts.push(text.slice(i));
        break;
      }
      if (idx > i) parts.push(text.slice(i, idx));
      const matched = text.slice(idx, idx + q.length);
      const isFirst = firstMatch && isCurrentEntry;
      parts.push(
        <mark key={`m${idx}`} style={{
          backgroundColor: isFirst ? '#FF9A3D' : '#FFE066',
          color: isFirst ? '#FFF' : 'inherit',
          fontWeight: isFirst ? 700 : 600,
          borderRadius: 2,
          padding: '0 2px',
          boxShadow: isFirst ? '0 0 0 2px #FFD9B3' : 'none',
        }}>{matched}</mark>
      );
      firstMatch = false;
      i = idx + q.length;
    }
    return parts;
  };

  // 현재 매칭의 entryId
  const currentMatchEntryId = matches[matchIdx]?.entryId;

  const saveEntries = async (date, entries) => {
    const next = { ...classLog };
    if (!entries.length) delete next[date]; else next[date] = entries;
    setClassLog(next);
    await saveKey(K.classlog, next);
    
    // sessions의 classNote도 동기화 (양방향 — 수업 기록에 쓰면 일정의 수업기록 칸에 자동 반영)
    if (setSessions && sessions) {
      const oldEntries = classLog[date] || [];
      const oldByTime = {};
      oldEntries.forEach(e => { if (e.time) oldByTime[e.time] = e.content || ''; });
      const newByTime = {};
      entries.forEach(e => { if (e.time) newByTime[e.time] = e.content || ''; });
      
      const allTimes = new Set([...Object.keys(oldByTime), ...Object.keys(newByTime)]);
      const sessNext = { ...sessions };
      let touched = false;
      allTimes.forEach(time => {
        const newContent = (newByTime[time] || '').trim();
        const sessKey = `${date}_${time}`;
        const sess = sessNext[sessKey];
        if (sess && sess.participants && sess.participants.length > 0) {
          if ((sess.classNote || '') !== newContent) {
            sessNext[sessKey] = { ...sess, classNote: newContent };
            touched = true;
          }
        }
      });
      if (touched) {
        setSessions(sessNext);
        await saveKey(K.sessions, sessNext);
      }
    }
  };

  // Swipe to change months
  const touchStartRef = useRef(null);
  const handleTouchStart = (e) => {
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const handleTouchEnd = (e) => {
    if (!touchStartRef.current) return;
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    if (Math.abs(dx) > 120 && Math.abs(dy) < 60) {
      if (dx > 0) setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1));
      else setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1));
    }
    touchStartRef.current = null;
  };

  return (
    <div className="px-3 pb-28 pt-2" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
      {/* 검색바 (열려있을 때만) */}
      {searchOpen && (
        <div className="mb-2 flex items-center gap-2 px-3 py-2 rounded-xl"
          style={{ backgroundColor: theme.card, border: `1.5px solid ${theme.accent}`, boxShadow: '0 2px 8px rgba(74,107,92,0.08)' }}>
          <Search size={16} style={{ color: theme.accent }} />
          <input
            ref={searchInputRef}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="동작·메모 검색"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); goNext(); }
              else if (e.key === 'Escape') { e.preventDefault(); closeSearch(); }
            }}
            className="flex-1 text-[14px] outline-none bg-transparent"
            style={{ color: theme.ink }}
          />
          {searchQuery && (
            <span className="text-[12px] font-semibold tabular-nums" style={{ color: matches.length ? theme.accent : theme.inkMute, minWidth: 44, textAlign: 'right' }}>
              {matches.length ? `${matchIdx + 1} / ${matches.length}` : '0건'}
            </span>
          )}
          <button onClick={goPrev} disabled={!matches.length}
            className="w-7 h-7 rounded-md flex items-center justify-center active:scale-95"
            style={{ backgroundColor: theme.cardAlt, border: `1px solid ${theme.line}`, color: matches.length ? theme.accent : theme.inkMute, opacity: matches.length ? 1 : 0.5 }}>
            <ChevronUp size={14} />
          </button>
          <button onClick={goNext} disabled={!matches.length}
            className="w-7 h-7 rounded-md flex items-center justify-center active:scale-95"
            style={{ backgroundColor: theme.cardAlt, border: `1px solid ${theme.line}`, color: matches.length ? theme.accent : theme.inkMute, opacity: matches.length ? 1 : 0.5 }}>
            <ChevronDown size={14} />
          </button>
          <button onClick={closeSearch} className="p-1 active:scale-95" style={{ color: theme.inkMute }}>
            <X size={16} />
          </button>
        </div>
      )}

      <div className="flex items-center justify-between mb-3">
        <button onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} className="p-1.5 rounded-lg" style={{ color: theme.ink, backgroundColor: theme.cardAlt }}>
          <ChevronLeft size={16} />
        </button>
        <div className="text-center">
          <div className="text-[11px]" style={{ color: theme.inkMute }}>{month.getFullYear()}</div>
          <div className="font-bold text-lg" style={{ color: theme.ink }}>
            {month.getMonth() + 1}월
          </div>
        </div>
        <div className="flex items-center gap-1">
          {!searchOpen && (
            <button onClick={() => setSearchOpen(true)} className="p-1.5 rounded-lg active:scale-95"
              style={{ color: theme.ink, backgroundColor: theme.cardAlt }}>
              <Search size={16} />
            </button>
          )}
          <button onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} className="p-1.5 rounded-lg" style={{ color: theme.ink, backgroundColor: theme.cardAlt }}>
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div className="rounded-2xl overflow-hidden" style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}` }}>
        <div className="grid grid-cols-5 text-center text-[11px] py-2" style={{ backgroundColor: theme.cardAlt }}>
          {['월', '화', '수', '목', '금'].map((d, i) => (
            <div key={i} style={{ color: (i === 1 || i === 3) ? theme.accent2 : theme.inkSoft, fontWeight: 500 }}>{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-5">
          {days.map((d, i) => {
            if (!d) return <div key={i} className="border-b border-r min-h-[150px]" style={{ borderColor: theme.lineLight }} />;
            const key = toYMD(d);
            const entries = [...(classLog[key] || [])].sort((a, b) => (a.time || '').localeCompare(b.time || ''));
            const isToday = sameDay(d, new Date());
            const isHoliday = HOLIDAYS.has(key);
            const isSmGroup = d.getDay() === 2 || d.getDay() === 4;
            const isEmpty = entries.length === 0;
            return (
              <button key={key} onClick={() => {
                // 빈 셀(휴일/주말 제외) → 추천 모달, 수업 있으면 편집기
                if (isEmpty && !isHoliday) setRecDate(key);
                else setEditingDate(key);
              }}
                className="relative text-left p-1.5 transition-colors overflow-hidden active:scale-95 min-h-[150px]"
                style={{
                  borderBottom: `1px solid ${theme.lineLight}`,
                  borderRight: (i + 1) % 5 === 0 ? 'none' : `1px solid ${theme.lineLight}`,
                  backgroundColor: isToday ? theme.highlight : isHoliday ? theme.dangerBg + '40' : isSmGroup ? theme.accentSoft + '44' : 'transparent',
                }}>
                <div className="text-[12px] font-bold" style={{
                  color: isHoliday ? theme.danger : theme.ink,
                }}>
                  {d.getDate()}
                </div>
                <div className="mt-1 space-y-0.5">
                  {entries.slice(0, 6).map((e, j) => {
                    const isCancelled = /캔슬|노쇼|취소/.test(e.content || '') || !e.content;
                    const isCurrentMatch = e.id === currentMatchEntryId;
                    const isMatchEntry = searchQuery && normalize(e.content || '').includes(normalize(searchQuery));
                    // 26자 잘림 — 매칭이 뒤쪽에 있을 때 매칭 부분이 보이도록 윈도우 조정
                    let shortContent = e.content || '(미기록)';
                    if (e.content && e.content.length > 26) {
                      if (isMatchEntry) {
                        const q = normalize(searchQuery);
                        const matchPos = normalize(e.content).indexOf(q);
                        if (matchPos > 13) {
                          const start = Math.max(0, matchPos - 8);
                          shortContent = (start > 0 ? '…' : '') + e.content.slice(start, start + 25);
                        } else {
                          shortContent = e.content.slice(0, 26);
                        }
                      } else {
                        shortContent = e.content.slice(0, 26);
                      }
                    }
                    return (
                      <div key={j} className="text-[10px] leading-[1.3] px-1 py-0.5 rounded"
                        style={{
                          backgroundColor: isCancelled ? theme.cardAlt : theme.accentSoft,
                          color: isCancelled ? theme.inkMute : theme.accent,
                          border: `1px solid ${isCurrentMatch ? '#FF9A3D' : (isCancelled ? theme.line : theme.accent + '33')}`,
                          textDecoration: isCancelled && e.content ? 'line-through' : 'none',
                          boxShadow: isCurrentMatch ? '0 0 0 2px #FFD9B3' : 'none',
                        }}>
                        {e.time && <span className="font-semibold">{e.time} </span>}
                        {isMatchEntry && e.content ? renderHighlighted(shortContent, isCurrentMatch) : shortContent}
                      </div>
                    );
                  })}
                  {entries.length > 6 && <div className="text-[9px]" style={{ color: theme.inkMute }}>+{entries.length - 6}</div>}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-3 flex items-center gap-3 text-[11px] justify-center flex-wrap" style={{ color: theme.inkSoft }}>
        <span className="flex items-center gap-1">
          <div className="w-3 h-3 rounded" style={{ backgroundColor: theme.accentSoft, border: `1px solid ${theme.accent}33` }} />수업
        </span>
        <span className="flex items-center gap-1">
          <div className="w-3 h-3 rounded" style={{ backgroundColor: theme.dangerBg + '80' }} />공휴일
        </span>
        <span className="flex items-center gap-1">
          <div className="w-3 h-3 rounded" style={{ backgroundColor: theme.accentSoft + '66' }} />소그룹(화·목)
        </span>
      </div>

      {editingDate && (
        <DayLogEditor
          date={editingDate} entries={classLog[editingDate] || []}
          sessions={sessions}
          groupSlots={groupSlots}
          onClose={() => setEditingDate(null)}
          onSave={async (entries) => { await saveEntries(editingDate, entries); setEditingDate(null); toast('저장되었어요'); }}
        />
      )}

      {recDate && (
        <ClassRecommendModal
          date={recDate}
          members={members}
          sessions={sessions}
          classLog={classLog}
          groupSlots={groupSlots}
          onClose={() => setRecDate(null)}
          onPick={async (time, content) => {
            // 추천 시퀀스 그대로 저장 — 셀에 바로 반영됨
            const cur = classLog[recDate] || [];
            const next = [...cur, { id: uid(), time, content }]
              .sort((a, b) => (a.time || '').localeCompare(b.time || ''));
            await saveEntries(recDate, next);
            setRecDate(null);
            toast('추천 시퀀스로 저장했어요');
          }}
          onEditDirect={() => {
            setRecDate(null);
            setEditingDate(recDate);
          }}
        />
      )}
    </div>
  );
}

function ClassRecommendModal({ date, members, sessions, classLog, groupSlots = [], onClose, onPick, onEditDirect }) {
  // date: 'YYYY-MM-DD'
  const dateObj = fromYMD(date);
  const dow = dateObj.getDay(); // 0=일 .. 6=토
  const isSmGroup = dow === 2 || dow === 4; // 화목

  // 그룹 시간대 후보 — groupSlots 우선, 없으면 기본값
  const groupTimes = isSmGroup
    ? (groupSlots.length > 0 ? groupSlots : ['11:00', '19:20', '20:50'])
    : [];

  const [time, setTime] = useState(groupTimes[0] || '');

  // 그 요일/시간에 고정 슬롯 가진 활성 회원
  const fixedMembers = useMemo(() => {
    if (!time) return [];
    return (members || []).filter(m => {
      const fs = m.fixedSlots || [];
      const hasSlot = fs.some(s => s.dow === dow && s.time === time);
      if (!hasSlot) return false;
      // 그 날짜에 활성 패스 보유
      const passes = m.passes || [];
      return passes.some(p =>
        !p.archived && p.category === 'group'
        && p.startDate && p.expiryDate
        && p.startDate <= date && p.expiryDate >= date
        && (p.usedSessions || 0) < (p.totalSessions || 0)
      );
    });
  }, [members, dow, time, date]);

  // 자세 토큰화 (콤마/+/공백 등 구분자로 쪼개기)
  const tokenize = (text) => {
    if (!text) return [];
    // 괄호 안 제거 (메모성)
    let t = text.replace(/\([^)]*\)/g, ' ');
    const parts = t.split(/[,\+\>\n]/);
    const tokens = [];
    parts.forEach(p => {
      p = p.trim();
      if (!p) return;
      // 무시할 키워드
      if (/^(캔슬|노쇼|취소|개인레슨|체험|감기|반복|준비|풀기|이완)$/.test(p)) return;
      tokens.push(p);
    });
    return tokens;
  };

  // 회원별 출석한 sessions 모으기 → classNote에서 자세 추출
  // poseHistory: { [poseName]: { lastDate, memberLastDate: {memberId: date}, count } }
  const recommendations = useMemo(() => {
    if (!fixedMembers.length) return { rare: [], notDone: [] };
    const today = toYMD(new Date());
    const memberIds = new Set(fixedMembers.map(m => m.id));

    // 1) 전체 classLog에서 자세 → 마지막 등장 날짜
    const poseGlobalLast = {}; // pose → date
    const poseCount = {}; // pose → 등장 횟수
    Object.entries(classLog).forEach(([d, entries]) => {
      if (d > today) return;
      entries.forEach(e => {
        tokenize(e.content || '').forEach(t => {
          if (!poseGlobalLast[t] || d > poseGlobalLast[t]) poseGlobalLast[t] = d;
          poseCount[t] = (poseCount[t] || 0) + 1;
        });
      });
    });

    // 2) 우리 고정 회원들이 참여한 sessions에서만 자세 → 회원별 마지막 날짜
    const poseMemberLast = {}; // pose → date (회원들 중 가장 최근)
    Object.entries(sessions || {}).forEach(([key, sess]) => {
      if (!sess || !sess.classNote) return;
      const [d] = key.split('_');
      if (d > today) return;
      const participated = (sess.participants || []).some(p =>
        memberIds.has(p.memberId) && !p.cancelled
        && p.status !== 'cancelled_advance' && p.status !== 'cancelled_sameday' && p.status !== 'cancelled_by_teacher'
      );
      if (!participated) return;
      tokenize(sess.classNote).forEach(t => {
        if (!poseMemberLast[t] || d > poseMemberLast[t]) poseMemberLast[t] = d;
      });
    });

    // 3) 추천: 전체 자세 중 우리 회원들이 최근 8주 안에 안 한 것 (오래된 순)
    const eightWeeksAgo = (() => {
      const d = new Date();
      d.setDate(d.getDate() - 56);
      return toYMD(d);
    })();
    const rare = []; // 우리 회원들이 8주+ 안 한 자세
    Object.keys(poseGlobalLast).forEach(pose => {
      const memberLast = poseMemberLast[pose];
      // 우리 회원들 중 마지막으로 한 게 없거나 8주 전이면 추천
      if (!memberLast || memberLast < eightWeeksAgo) {
        rare.push({
          pose,
          memberLast: memberLast || null,
          globalLast: poseGlobalLast[pose],
          count: poseCount[pose] || 0,
        });
      }
    });
    // 오래된 순 (마지막으로 한 날짜가 오래된 것부터)
    rare.sort((a, b) => {
      const aDate = a.memberLast || '0000-00-00';
      const bDate = b.memberLast || '0000-00-00';
      return aDate.localeCompare(bDate);
    });

    // 우리 회원이 아예 안 한 자세
    const notDone = rare.filter(r => !r.memberLast).slice(0, 5);
    // 8주+ 오래된 자세
    const longTime = rare.filter(r => r.memberLast).slice(0, 5);

    return { rare: longTime, notDone };
  }, [fixedMembers, classLog, sessions]);

  const [selected, setSelected] = useState([]); // 선택한 자세
  const togglePose = (pose) => {
    setSelected(s => s.includes(pose) ? s.filter(x => x !== pose) : [...s, pose]);
  };

  const handlePick = () => {
    if (!selected.length) return;
    const content = selected.join(', ');
    onPick(time, content);
  };

  // 주차/요일 표시
  const weekday = ['일','월','화','수','목','금','토'][dow];

  return (
    <Modal open={true} onClose={onClose} title={`${fmtKR(dateObj)} (${weekday}) · 수업 추천`}>
      <div className="space-y-3">
        {/* 시간 선택 */}
        {groupTimes.length > 0 ? (
          <div>
            <div className="text-[11px] mb-1.5" style={{ color: theme.inkMute }}>시간대</div>
            <div className="flex gap-1.5">
              {groupTimes.map(t => (
                <button key={t} onClick={() => setTime(t)}
                  className="flex-1 py-1.5 rounded-lg text-[13px] font-medium active:scale-95"
                  style={{
                    backgroundColor: t === time ? theme.accent : theme.cardAlt,
                    color: t === time ? '#FFF' : theme.ink,
                    border: `1px solid ${t === time ? theme.accent : theme.line}`,
                  }}>
                  {t}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="text-[12px] py-2 px-3 rounded-lg" style={{ backgroundColor: theme.cardAlt, color: theme.inkMute }}>
            소그룹 요일(화/목)이 아니라 추천 정보가 적어요. 직접 입력하세요.
          </div>
        )}

        {/* 고정 회원 */}
        {time && (
          <div>
            <div className="text-[11px] mb-1.5" style={{ color: theme.inkMute }}>
              이 시간 고정 회원 {fixedMembers.length > 0 && `(${fixedMembers.length}명)`}
            </div>
            {fixedMembers.length === 0 ? (
              <div className="text-[12px] py-2 px-3 rounded-lg" style={{ backgroundColor: theme.cardAlt, color: theme.inkMute }}>
                {dow !== 2 && dow !== 4 ? '소그룹 요일이 아닙니다' : '이 시간에 고정된 활성 회원이 없어요'}
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {fixedMembers.map(m => (
                  <span key={m.id} className="px-2 py-0.5 rounded-md text-[11px] font-medium"
                    style={{ backgroundColor: theme.accent, color: '#FFF' }}>
                    {m.name}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 추천 자세 */}
        {time && fixedMembers.length > 0 && (
          <div className="rounded-xl p-3" style={{ background: 'linear-gradient(135deg, #FFF8ED 0%, #F5EBC8 100%)', border: '1px solid #D4B574' }}>
            <div className="flex items-center gap-1 mb-2">
              <Sparkles size={14} style={{ color: '#8B6F2E' }} />
              <span className="text-[12px] font-semibold" style={{ color: '#8B6F2E' }}>
                오래 안 한 동작 추천
              </span>
            </div>

            {recommendations.rare.length === 0 && recommendations.notDone.length === 0 ? (
              <div className="text-[11px]" style={{ color: '#8B6F2E' }}>
                수업 기록이 부족해 추천할 데이터가 없어요.
              </div>
            ) : (
              <>
                {recommendations.rare.length > 0 && (
                  <div className="mb-2">
                    <div className="text-[10px] mb-1" style={{ color: '#8B6F2E' }}>최근 8주+ 안 함 (오래된 순)</div>
                    <div className="flex flex-wrap gap-1.5">
                      {recommendations.rare.map(r => (
                        <button key={r.pose} onClick={() => togglePose(r.pose)}
                          className="px-2 py-1 rounded-full text-[11px] font-medium active:scale-95"
                          style={{
                            backgroundColor: selected.includes(r.pose) ? '#C9A961' : '#FFF',
                            color: selected.includes(r.pose) ? '#FFF' : '#8B6F2E',
                            border: '1px solid #C9A961',
                          }}>
                          {r.pose}
                          <span className="ml-1 opacity-60 text-[9px]">·{r.memberLast?.slice(5).replace('-','/')}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {recommendations.notDone.length > 0 && (
                  <div>
                    <div className="text-[10px] mb-1" style={{ color: '#8B6F2E' }}>이 회원들 한 적 없음</div>
                    <div className="flex flex-wrap gap-1.5">
                      {recommendations.notDone.map(r => (
                        <button key={r.pose} onClick={() => togglePose(r.pose)}
                          className="px-2 py-1 rounded-full text-[11px] font-medium active:scale-95"
                          style={{
                            backgroundColor: selected.includes(r.pose) ? '#C9A961' : '#FFF',
                            color: selected.includes(r.pose) ? '#FFF' : '#8B6F2E',
                            border: '1px solid #C9A961',
                          }}>
                          {r.pose}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* 선택된 시퀀스 */}
        {selected.length > 0 && (
          <div className="rounded-lg p-2.5" style={{ backgroundColor: theme.accentSoft, border: `1px solid ${theme.accent}33` }}>
            <div className="text-[11px] mb-1" style={{ color: theme.accent }}>선택한 시퀀스</div>
            <div className="text-[13px]" style={{ color: theme.ink }}>{selected.join(', ')}</div>
          </div>
        )}

        {/* 액션 버튼 */}
        <div className="flex gap-2 pt-1">
          <button onClick={onEditDirect}
            className="px-3 py-2 rounded-lg text-[13px] font-medium active:scale-95"
            style={{ backgroundColor: theme.cardAlt, color: theme.ink, border: `1px solid ${theme.line}` }}>
            직접 입력
          </button>
          <button onClick={handlePick} disabled={!selected.length || !time}
            className="flex-1 py-2 rounded-lg text-[13px] font-medium active:scale-95"
            style={{
              backgroundColor: selected.length && time ? theme.accent : theme.cardAlt,
              color: selected.length && time ? '#FFF' : theme.inkMute,
              opacity: selected.length && time ? 1 : 0.6,
            }}>
            이 시퀀스로 수업 만들기
          </button>
        </div>
      </div>
    </Modal>
  );
}

function DayLogEditor({ date, entries, sessions, onClose, onSave, groupSlots = [] }) {
  // 그날 일정에 있는 시간 + 이미 기록된 시간 모아서 옵션 만들기
  const dayTimes = useMemo(() => {
    const set = new Set();
    // sessions에서 그날 시간
    Object.keys(sessions || {}).forEach(k => {
      if (k.startsWith(date + '_')) {
        const t = k.split('_')[1];
        if (t) set.add(t);
      }
    });
    // 이미 기록된 시간도 포함 (옛 기록 수정 가능하게)
    (entries || []).forEach(e => { if (e.time) set.add(e.time); });
    // 그래도 비어있으면 TIME_PRESETS 전체로 폴백
    if (set.size === 0) return TIME_PRESETS;
    return [...set].sort();
  }, [date, sessions, entries]);

  const [list, setList] = useState(entries);
  const [time, setTime] = useState(dayTimes[0] || '11:00');
  const [content, setContent] = useState('');

  const add = () => {
    if (!content.trim()) return;
    const next = [...list, { id: uid(), time, content: content.trim() }]
      .sort((a, b) => (a.time || '').localeCompare(b.time || ''));
    setList(next);
    setContent('');
  };

  // Sort list by time whenever rendering
  const sortedList = [...list].sort((a, b) => (a.time || '').localeCompare(b.time || ''));

  // Get participants for a given time slot from sessions
  const getParticipants = (t) => {
    const key = `${date}_${t}`;
    return sessions?.[key]?.participants || [];
  };

  return (
    <Modal open={true} onClose={onClose} title={fmtKR(fromYMD(date))}>
      <div className="space-y-3">
        <div className="space-y-1.5">
          {sortedList.map((e) => {
            const parts = getParticipants(e.time);
            const active = parts.filter(p => !p.cancelled);
            const cancelled = parts.filter(p => p.cancelled);
            const isCancelledEntry = /캔슬|노쇼|취소/.test(e.content || '') || !e.content;
            return (
              <div key={e.id} className="p-2.5 rounded-lg"
                style={{
                  backgroundColor: isCancelledEntry ? theme.cardAlt : theme.accentSoft,
                  border: `1px solid ${isCancelledEntry ? theme.line : theme.accent + '33'}`,
                }}>
                <div className="flex items-start gap-2">
                  <div className="text-[12px] font-bold tabular-nums min-w-[46px]"
                    style={{ color: isCancelledEntry ? theme.inkMute : theme.accent, fontFamily: theme.serif, fontSize: 14 }}>
                    {e.time}
                  </div>
                  <div className="flex-1 text-sm whitespace-pre-wrap"
                    style={{
                      color: isCancelledEntry ? theme.inkMute : theme.ink,
                      textDecoration: isCancelledEntry && e.content ? 'line-through' : 'none',
                    }}>
                    {e.content || <span style={{ fontStyle: 'italic' }}>(미기록)</span>}
                  </div>
                  <button onClick={() => setList(list.filter(x => x.id !== e.id))} className="p-1" style={{ color: theme.danger }}>
                    <X size={14} />
                  </button>
                </div>
                {(active.length > 0 || cancelled.length > 0) && (
                  <div className="mt-1.5 pl-[54px] text-[11px]" style={{ color: theme.inkSoft }}>
                    {active.map((p, i) => (
                      <span key={p.memberId || `t-${i}-${p.memberName}`}>
                        {i > 0 && ', '}
                        <span style={{ color: theme.ink, fontWeight: p.isTrial ? 400 : 500 }}>{p.memberName}</span>
                        {p.sessionNumber && p.totalSessions && (
                          <span style={{ color: theme.inkMute }}> ({p.sessionNumber}/{p.totalSessions})</span>
                        )}
                        {p.isTrial && <span style={{ color: theme.accent2 }}>·체험</span>}
                        {p.classType === '개인' && <span style={{ color: theme.accent }}>·개인</span>}
                      </span>
                    ))}
                    {cancelled.map((p, i) => (
                      <span key={`c-${p.memberId || p.memberName || i}`} style={{ color: p.cancelled === 'charged' ? theme.danger : theme.inkMute, textDecoration: 'line-through' }}>
                        {(active.length > 0 || i > 0) && ', '}
                        {p.memberName}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          {!list.length && <div className="text-xs py-3 text-center rounded-lg" style={{ color: theme.inkMute, backgroundColor: theme.cardAlt }}>아직 기록이 없어요</div>}
        </div>

        <div className="pt-3 border-t space-y-2" style={{ borderColor: theme.line }}>
          <Field label="시간">
            <Select value={time} onChange={(e) => setTime(e.target.value)}
              options={TIME_PRESETS.map(t => ({ value: t, label: t }))} />
          </Field>
          <Field label="수업 내용">
            <TextArea value={content} onChange={(e) => setContent(e.target.value)}
              placeholder="예: 바시스타아사나&#10;다누라아사나 다리 들기" style={{ minHeight: 70 }} />
          </Field>
          <Button icon={Plus} onClick={add} className="w-full">기록 추가</Button>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>취소</Button>
          <Button icon={Check} onClick={() => onSave(list)}>저장</Button>
        </div>
      </div>
    </Modal>
  );
}

/* =========================================================
   Trials View — separate tab for trial members
   ========================================================= */
function TrialsView({ trials, setTrials, members, setMembers, sessions, setSessions, groupSlots = [], toast, onSendSMS }) {
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null);
  const [bulkImporting, setBulkImporting] = useState(false);
  const [textImporting, setTextImporting] = useState(false);
  const [filterTime, setFilterTime] = useState('confirmed'); // confirmed(예약확정) | all(전체)
  const [filterReg, setFilterReg] = useState('all'); // all | converted | not_converted
  const [search, setSearch] = useState('');

  const saveTrials = async (list) => {
    setTrials(list);
    await saveKey(K.trials, list);
  };

  const addManyTrials = async (newList) => {
    const existing = trials.map(t => `${t.name}|${t.phone}`);
    const filtered = newList.filter(t => !existing.includes(`${t.name}|${t.phone}`));
    const withIds = filtered.map(t => ({
      id: uid(), ...t,
      createdAt: toYMD(new Date()),
      status: t.status || '예약확정',
    }));
    const next = [...withIds, ...trials];
    await saveTrials(next);
    
    // 일정에도 자동 등록
    if (sessions && setSessions) {
      const sessionsCopy = { ...sessions };
      withIds.forEach(t => {
        if (!t.date || !t.time) return;
        const key = `${t.date}_${t.time}`;
        const existingSess = sessionsCopy[key] || { date: t.date, time: t.time, participants: [] };
        // 중복 체크
        if (!existingSess.participants.some(p => p.memberName === t.name && p.isTrial)) {
          existingSess.participants = [...existingSess.participants, {
            memberName: t.name,
            isTrial: true,
            status: 'reserved',
          }];
        }
        sessionsCopy[key] = existingSess;
      });
      setSessions(sessionsCopy);
      await saveKey(K.sessions, sessionsCopy);
    }
    
    setBulkImporting(false);
    setTextImporting(false);
    toast(`${withIds.length}명 추가 + 일정 등록 완료 (중복 ${newList.length - filtered.length}명 제외)`);
  };

  const create = async (data) => {
    const t = { id: uid(), ...data, createdAt: toYMD(new Date()), status: data.status || '예약확정' };
    const next = [t, ...trials];
    await saveTrials(next);
    
    // 일정에 자동 등록
    if (sessions && setSessions && t.date && t.time) {
      const key = `${t.date}_${t.time}`;
      const existingSess = sessions[key] || { date: t.date, time: t.time, participants: [] };
      const alreadyIn = existingSess.participants?.some(p => p.memberName === t.name && p.isTrial);
      if (!alreadyIn) {
        const newSess = {
          ...existingSess,
          participants: [...(existingSess.participants || []), {
            memberName: t.name,
            isTrial: true,
            status: 'reserved',
          }],
        };
        const newSessions = { ...sessions, [key]: newSess };
        setSessions(newSessions);
        await saveKey(K.sessions, newSessions);
      }
    }
    
    setAdding(false);
    toast('체험자 등록됨 (일정 등록 완료)');
    if (data.sendSMS && data.phone && data.date && data.time) {
      onSendSMS({ phone: data.phone, name: data.name, template: SMS_TEMPLATES.trial(t) });
    }
  };

  const update = async (id, data) => {
    const oldTrial = trials.find(t => t.id === id);
    await saveTrials(trials.map(t => t.id === id ? { ...t, ...data } : t));
    
    // 시간/날짜 변경 시 일정도 업데이트
    if (sessions && setSessions && oldTrial && (oldTrial.date !== data.date || oldTrial.time !== data.time)) {
      const sessionsCopy = { ...sessions };
      // 옛 슬롯에서 제거
      if (oldTrial.date && oldTrial.time) {
        const oldKey = `${oldTrial.date}_${oldTrial.time}`;
        if (sessionsCopy[oldKey]) {
          sessionsCopy[oldKey] = {
            ...sessionsCopy[oldKey],
            participants: (sessionsCopy[oldKey].participants || []).filter(p => 
              !(p.memberName === oldTrial.name && p.isTrial)
            ),
          };
        }
      }
      // 새 슬롯에 추가
      if (data.date && data.time) {
        const newKey = `${data.date}_${data.time}`;
        const existingSess = sessionsCopy[newKey] || { date: data.date, time: data.time, participants: [] };
        const alreadyIn = existingSess.participants?.some(p => p.memberName === data.name && p.isTrial);
        if (!alreadyIn) {
          sessionsCopy[newKey] = {
            ...existingSess,
            participants: [...(existingSess.participants || []), {
              memberName: data.name,
              isTrial: true,
              status: 'reserved',
            }],
          };
        }
      }
      setSessions(sessionsCopy);
      await saveKey(K.sessions, sessionsCopy);
    }
    
    setEditing(null);
    toast('수정됨');
  };

  const del = async (id) => {
    if (!confirm('이 체험자를 삭제할까요?')) return;
    const trial = trials.find(t => t.id === id);
    await saveTrials(trials.filter(t => t.id !== id));
    
    // 일정에서도 제거
    if (sessions && setSessions && trial?.date && trial?.time) {
      const key = `${trial.date}_${trial.time}`;
      if (sessions[key]) {
        const newSess = {
          ...sessions[key],
          participants: (sessions[key].participants || []).filter(p => 
            !(p.memberName === trial.name && p.isTrial)
          ),
        };
        const newSessions = { ...sessions, [key]: newSess };
        setSessions(newSessions);
        await saveKey(K.sessions, newSessions);
      }
    }
    
    setEditing(null);
  };

  // 체험 이력을 메모 텍스트로 만드는 헬퍼
  const buildTrialHistoryNote = (trial) => {
    const parts = [];
    // 1) 체험 날짜·시간
    if (trial.date && trial.time) {
      parts.push(`${trial.date} ${fmtTime24(trial.time)} 체험`);
    } else if (trial.date) {
      parts.push(`${trial.date} 체험`);
    }
    // 2) 유입 경로
    if (trial.source) parts.push(`유입: ${trial.source}`);
    // 3) 입금 여부
    if (trial.paid === true) parts.push('체험비 입금완료');
    else if (trial.paid === false) parts.push('체험비 미입금');
    // 4) 요가 경험
    if (trial.experience) parts.push(`요가 경험: ${trial.experience}`);
    // 5) 통증·불편
    if (trial.painPoints) parts.push(`통증: ${trial.painPoints}`);
    // 6) 기존 메모
    if (trial.memo) parts.push(`체험 메모: ${trial.memo}`);
    return parts.join(' · ');
  };
  
  const convertToMember = async (trial) => {
    if (!confirm(`${trial.name}님을 정식 회원으로 전환할까요?`)) return;
    const trialHistoryNote = buildTrialHistoryNote(trial);
    const baseNotes = trial.painPoints || '';
    // 5월 이벤트 대상 체크
    const isMayBonus = isMayEventTrial(trial.date);
    const eventNote = isMayBonus ? '🌿 5월 이벤트 대상 (수강권 등록 시 +1회 보너스 적용)' : '';
    // notes에 통증 + 체험 이력 + 이벤트 알림
    const fullNotes = [baseNotes, trialHistoryNote, eventNote].filter(Boolean).join('\n\n');
    const m = {
      id: uid(), name: trial.name, phone: trial.phone,
      yogaExperience: trial.experience,
      notes: fullNotes,
      keyPoint: trial.painPoints,
      passes: [], memoTimeline: [], progressLog: [],
      fixedSlots: [], createdAt: toYMD(new Date()),
      fromTrial: trial.id,
      mayEventBonus: isMayBonus, // 수강권 등록 시 자동 +1회
    };
    setMembers(prev => {
      const next = [...prev, m];
      saveKey(K.members, next);
      return next;
    });
    await saveTrials(trials.map(t => t.id === trial.id ? { ...t, status: '회원전환', convertedAt: toYMD(new Date()), convertedToMemberId: m.id } : t));
    setEditing(null);
    toast(isMayBonus ? '회원 전환됨 · 🌿 5월 이벤트 대상' : '정식 회원으로 전환됨');
  };

  const statusTone = (s) => {
    if (s === '회원전환') return 'success';   // 초록
    if (s === '수업완료') return 'neutral';   // 회색
    if (s === '예약확정') return 'warn';      // 노랑
    if (s === '보류') return 'peach';         // 살구색
    if (s === '취소' || s === '미참석') return 'danger';        // 빨강
    return 'neutral';
  };

  const todayStr = toYMD(new Date());
  const convertedCount = trials.filter(t => t.status === '회원전환').length;
  const notConvertedCount = trials.filter(t => t.status !== '회원전환').length;
  
  // 시간 필터 카운트
  const confirmedCount = trials.filter(t => t.status === '예약확정').length;
  
  const filteredTrials = trials
    .filter(t => {
      // 시간 필터: 예약확정 / 전체
      const timeOk = filterTime === 'all' ? true 
        : filterTime === 'confirmed' ? t.status === '예약확정'
        : filterTime === 'completed' ? t.status === '수업완료'
        : filterTime === 'hold' ? t.status === '보류'
        : filterTime === 'cancelled' ? (t.status === '취소' || t.status === '미참석')
        : true;
      // 등록 필터
      const regOk = filterReg === 'all' ? true :
        filterReg === 'converted' ? t.status === '회원전환' :
        t.status !== '회원전환';
      const q = search.trim();
      const searchOk = !q || (t.name || '').includes(q) || (t.phone || '').replace(/-/g, '').includes(q.replace(/-/g, ''));
      return timeOk && regOk && searchOk;
    })
    .sort((a, b) => {
      const aUpcoming = a.status === '예약확정';
      const bUpcoming = b.status === '예약확정';
      // 예약확정 먼저
      if (aUpcoming && !bUpcoming) return -1;
      if (!aUpcoming && bUpcoming) return 1;
      // 예약확정끼리: 날짜 오름차순 (가까운 날짜 위)
      if (aUpcoming && bUpcoming) return (a.date || '').localeCompare(b.date || '');
      // 나머지: 날짜 내림차순 (최근 날짜 위)
      return (b.date || '').localeCompare(a.date || '');
    });

  return (
    <div className="px-3 pb-28 pt-2">
      {/* 검색창 */}
      <div className="relative mb-3">
        <input
          value={search} onChange={e => setSearch(e.target.value)}
          placeholder="이름 또는 전화번호 검색"
          className="w-full px-4 py-2 rounded-2xl text-[13px] pr-8"
          style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}`, color: theme.ink, outline: 'none' }}
        />
        {search && (
          <button onClick={() => setSearch('')}
            className="absolute right-2 top-1/2 -translate-y-1/2"
            style={{ color: theme.inkMute }}>
            <X size={14} />
          </button>
        )}
      </div>
      <div className="flex items-center gap-1.5 mb-3">
        {/* 시간 필터 - 유효(기본)/완료/전체 */}
        <select
          value={filterTime}
          onChange={e => setFilterTime(e.target.value)}
          className="px-2 py-1.5 rounded-lg text-[12px] shrink-0"
          style={{
            backgroundColor: theme.accent,
            color: theme.card,
            border: `1px solid ${theme.accent}`,
            fontWeight: 600,
            outline: 'none', appearance: 'none',
            paddingRight: 22,
            backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23ffffff' stroke-width='2.5'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
            backgroundRepeat: 'no-repeat',
            backgroundPosition: 'right 5px center',
          }}>
          <option value="confirmed">예약확정</option>
          <option value="completed">수업완료</option>
          <option value="hold">보류</option>
          <option value="cancelled">취소</option>
          <option value="all">전체</option>
        </select>

        {/* 등록 필터 - 전체/등록/미등록 */}
        <select
          value={filterReg}
          onChange={e => setFilterReg(e.target.value)}
          className="px-2 py-1.5 rounded-lg text-[12px] shrink-0"
          style={{
            backgroundColor: filterReg !== 'all' ? theme.accent : theme.card,
            color: filterReg !== 'all' ? theme.card : theme.inkSoft,
            border: `1px solid ${filterReg !== 'all' ? theme.accent : theme.line}`,
            fontWeight: filterReg !== 'all' ? 600 : 500,
            outline: 'none', appearance: 'none',
            paddingRight: 22,
            backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='${filterReg !== 'all' ? '%23ffffff' : '%238A9088'}' stroke-width='2'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
            backgroundRepeat: 'no-repeat',
            backgroundPosition: 'right 5px center',
          }}>
          <option value="all">전환 결과</option>
          <option value="converted">등록</option>
          <option value="not_converted">미등록</option>
        </select>

        <div className="flex-1" />
        <Button icon={FileText} variant="soft" size="sm" onClick={() => setTextImporting(true)}>텍스트</Button>
        <Button icon={Plus} onClick={() => setAdding(true)}>추가</Button>
      </div>

      {/* 카운트 표시 */}
      <div className="text-[12px] mb-3 px-1" style={{ color: theme.inkSoft }}>
        {filterTime === 'confirmed' && <span>예약확정 <strong style={{ color: theme.ink }}>{confirmedCount}명</strong></span>}
        {filterTime === 'completed' && <span>수업완료 <strong style={{ color: theme.ink }}>{trials.filter(t => t.status === '수업완료').length}명</strong></span>}
        {filterTime === 'hold' && <span>보류 <strong style={{ color: theme.ink }}>{trials.filter(t => t.status === '보류').length}명</strong></span>}
        {filterTime === 'cancelled' && <span>취소 <strong style={{ color: theme.danger }}>{trials.filter(t => t.status === '취소' || t.status === '미참석').length}명</strong></span>}
        {filterTime === 'all' && <span>전체 <strong style={{ color: theme.ink }}>{trials.length}명</strong></span>}
        {trials.length > 0 && (
          <span className="ml-2">· 전환률 <strong style={{ color: theme.accent }}>
            {Math.round(convertedCount / trials.length * 100)}%
          </strong></span>
        )}
      </div>

      {filteredTrials.length === 0 ? (
        <EmptyState icon={UserPlus} title={trials.length === 0 ? '아직 체험자가 없어요' : '해당 체험자가 없어요'} hint={trials.length === 0 ? '체험 예약을 여기서 관리하세요' : null} />
      ) : (
        <div className="space-y-2">
          {filteredTrials.map(t => (
            <div key={t.id} onClick={() => setEditing(t)}
              className="rounded-2xl p-3.5 cursor-pointer active:scale-[0.99]"
              style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}` }}>
              {/* 이름+칩 왼쪽 · 날짜/시간 오른쪽 — v3 스타일 */}
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <div className="font-bold text-[15px]" style={{ color: theme.ink }}>{t.name}</div>
                  <Chip tone={statusTone(t.status)} size="sm">{t.status}</Chip>
                </div>
                {t.date && (
                  <div className="text-[13px] font-semibold ml-3 shrink-0"
                    style={{ color: theme.inkSoft, fontFamily: theme.serif, fontSize: 15 }}>
                    {fmtKRShort(t.date)}{t.time && ` ${fmtTime24(t.time)}`}
                  </div>
                )}
              </div>
              {/* 부가정보 */}
              <div className="text-[11px] mt-1" style={{ color: theme.inkMute }}>
                {[t.source, t.paid === true ? '입금완' : t.paid === false ? '미입금' : null, t.experience].filter(Boolean).join(' · ')}
              </div>
              {/* 메모/불편사항 */}
              {(t.painPoints || t.memo) && (
                <div className="text-[11px] mt-1 leading-relaxed" style={{ color: theme.inkSoft }}>
                  {[t.painPoints, t.memo].filter(Boolean).join(' · ')}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {adding && <TrialEditor onClose={() => setAdding(false)} onSave={create} groupSlots={groupSlots} />}
      {textImporting && (
        <TrialTextImport
          onClose={() => setTextImporting(false)}
          onSave={addManyTrials}
          toast={toast}
        />
      )}
      {editing && (
        <TrialDetail
          trial={editing}
          onClose={() => setEditing(null)}
          onUpdate={update}
          onDelete={() => del(editing.id)}
          onConvert={() => convertToMember(editing)}
          onSendSMS={onSendSMS}
          groupSlots={groupSlots}
        />
      )}
    </div>
  );
}

function TrialTextImport({ onClose, onSave, toast }) {
  const [text, setText] = useState('');
  const [parsed, setParsed] = useState(null);

  const parseText = (raw) => {
    // 공통 헤더에서 날짜/시간 추출 (예: "4/28 11:00 체험")
    let commonDate = '';
    let commonTime = '';
    const headerMatch = raw.match(/(\d{1,2})\s*[\/\.\-]\s*(\d{1,2})[^\n]*?(\d{1,2})\s*[:시]\s*(\d{0,2})/);
    if (headerMatch) {
      const [, m, d, h, min] = headerMatch;
      commonDate = `2026-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
      commonTime = `${String(h).padStart(2,'0')}:${(min || '00').padStart(2,'0')}`;
    }

    const phoneRegex = /(\d{3}[\-\s]?\d{3,4}[\-\s]?\d{4})/g;
    const phones = [...raw.matchAll(phoneRegex)];
    if (phones.length === 0) return [];

    const trials = [];
    for (let i = 0; i < phones.length; i++) {
      const phoneMatch = phones[i];
      const phoneIdx = phoneMatch.index;
      const phone = phoneMatch[1].replace(/\s/g, '-').replace(/(\d{3})-?(\d{3,4})-?(\d{4})/, '$1-$2-$3');
      const startIdx = i === 0 ? 0 : phones[i-1].index + phones[i-1][0].length;
      const beforePhone = raw.slice(startIdx, phoneIdx);
      const endIdx = i + 1 < phones.length ? phones[i+1].index : raw.length;
      const afterPhone = raw.slice(phoneMatch.index + phoneMatch[0].length, endIdx);

      // 이름 + 괄호 정보
      const nameLine = beforePhone.split('\n').reverse().find(l => /[가-힣]{2,4}/.test(l)) || '';
      const nameMatch = nameLine.match(/([가-힣]{2,4})\s*(?:\(([^)]+)\))?/);
      const name = nameMatch ? nameMatch[1] : '';
      const parenInfo = nameMatch?.[2] || '';

      let source = '';
      let paid = null;
      const memoParts = [];
      if (parenInfo) {
        const tokens = parenInfo.split(/[\/,·]/).map(s => s.trim()).filter(Boolean);
        for (const tk of tokens) {
          if (/인스타/.test(tk)) source = '인스타';
          else if (/카채널|카카오|카톡채널/.test(tk)) source = '카카오채널';
          else if (/당근/.test(tk)) source = '당근';
          else if (/지인|소개/.test(tk)) source = '지인소개';
          else if (/입완|입금완료|완료/.test(tk)) paid = true;
          else if (/미입금|입금전|미수/.test(tk)) paid = false;
          else memoParts.push(tk);
        }
      }

      const lines = afterPhone.split('\n').map(l => l.trim()).filter(Boolean);
      let painPoints = [];
      let experience = '';
      for (const line of lines) {
        if (/요가\s*경험|요가\s*해본|운동\s*경험/.test(line)) {
          if (/없|무|안\s*해|처음/.test(line)) experience = '없음';
          else if (/유|있|함|많/.test(line)) experience = '있음';
          else experience = line;
        } else if (line === '유' || line === '무') {
          experience = line === '유' ? '있음' : '없음';
        } else if (line.length > 0 && line.length < 100) {
          painPoints.push(line);
        }
      }

      if (name) {
        trials.push({
          name, phone,
          date: commonDate, time: commonTime,
          experience,
          painPoints: painPoints.join(', '),
          source,
          paid,
          memo: memoParts.join(', '),
          status: '예약확정',
        });
      }
    }
    return trials;
  };

  const analyze = () => {
    if (!text.trim()) { toast('텍스트를 입력해주세요'); return; }
    const result = parseText(text);
    if (result.length === 0) {
      toast('전화번호를 찾을 수 없어요. 형식을 확인해주세요');
      return;
    }
    setParsed(result);
  };

  const save = () => {
    if (!parsed?.length) return;
    onSave(parsed);
  };

  const removeParsed = (idx) => setParsed(parsed.filter((_, i) => i !== idx));
  const updateParsed = (idx, field, value) => {
    setParsed(parsed.map((p, i) => i === idx ? { ...p, [field]: value } : p));
  };

  return (
    <Modal open={true} onClose={onClose} title="체험자 텍스트로 일괄 추가" maxWidth="max-w-lg">
      <div className="space-y-3">
        {!parsed && (
          <>
            <div className="text-[12px]" style={{ color: theme.inkSoft, lineHeight: 1.6 }}>
              카톡/문자 메모 그대로 붙여넣으세요.<br/>
              날짜·시간은 맨 위에 한 번만 적으면 모든 사람에게 적용돼요.
            </div>
            <TextArea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={'4/28 11:00 체험\n장다연(인스타/미입금)\n010-3573-0912\n발목 삐었음\n요가 경험 없음'}
              rows={12}
              style={{ fontFamily: 'monospace', fontSize: 11, lineHeight: 1.5 }}
            />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={onClose}>취소</Button>
              <Button icon={Sparkles} onClick={analyze} disabled={!text.trim()}>
                분석
              </Button>
            </div>
          </>
        )}
        {parsed && (
          <>
            <div className="text-[12px] mb-2" style={{ color: theme.inkSoft }}>
              <strong>{parsed.length}명</strong> 추출됨. 잘못된 부분은 수정 가능.
            </div>
            <div className="space-y-2 max-h-[400px] overflow-y-auto">
              {parsed.map((t, i) => (
                <div key={i} className="rounded-xl p-3" style={{ backgroundColor: theme.cardAlt, border: `1px solid ${theme.line}` }}>
                  <div className="flex justify-between items-start mb-2 gap-2">
                    <input
                      value={t.name || ''}
                      onChange={(e) => updateParsed(i, 'name', e.target.value)}
                      className="font-bold text-sm bg-transparent border-b flex-1"
                      style={{ borderColor: theme.line, color: theme.ink, padding: '2px 0' }}
                    />
                    <button onClick={() => removeParsed(i)} className="text-[11px] flex-shrink-0" style={{ color: theme.danger }}>제거</button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <div style={{ color: theme.inkMute }}>전화번호</div>
                      <input value={t.phone || ''} onChange={(e) => updateParsed(i, 'phone', e.target.value)}
                        className="w-full bg-transparent" style={{ color: theme.ink }} />
                    </div>
                    <div>
                      <div style={{ color: theme.inkMute }}>날짜 / 시간</div>
                      <div style={{ color: theme.accent }}>{t.date} {t.time}</div>
                    </div>
                    <div>
                      <div style={{ color: theme.inkMute }}>경험</div>
                      <div style={{ color: theme.ink }}>{t.experience || '-'}</div>
                    </div>
                    <div>
                      <div style={{ color: theme.inkMute }}>경로</div>
                      <div style={{ color: theme.ink }}>{t.source || '-'}</div>
                    </div>
                  </div>
                  {t.painPoints && (
                    <div className="text-[11px] mt-2 p-2 rounded" style={{ backgroundColor: theme.warnBg, color: '#5E4520' }}>
                      ⚠ {t.painPoints}
                    </div>
                  )}
                  {(t.memo || t.paid !== null) && (
                    <div className="text-[10px] mt-1" style={{ color: theme.inkMute }}>
                      {t.paid === true && '입금완료'}
                      {t.paid === false && '미입금'}
                      {t.memo && (t.paid !== null ? ' · ' : '') + t.memo}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setParsed(null)}>다시 입력</Button>
              <Button icon={Check} onClick={save}>{parsed.length}명 저장 + 일정 등록</Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}


function TrialBulkImport({ onClose, onSave, toast }) {
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [parsed, setParsed] = useState(null); // array of trials
  const fileRef = useRef();

  const handleFiles = async (files) => {
    const arr = [...images];
    for (const f of files) {
      try {
        // 이미지 자동 압축 (1568px, JPEG 85%) - fetch 에러 방지
        const { data, media_type } = await fileToCompressedBase64(f);
        arr.push({ name: f.name, data, media_type });
      } catch (e) {
        console.error('이미지 처리 실패:', f.name, e);
        if (toast) toast(`이미지 처리 실패: ${f.name}`);
      }
    }
    setImages(arr);
  };

  const analyze = async () => {
    if (images.length === 0) { toast('사진을 올려주세요'); return; }
    setLoading(true);
    try {
      const system = `당신은 한국 요가원 체험자 메모를 JSON으로 정리하는 어시스턴트입니다. 캡처 이미지에서 체험자들을 읽어내세요.

각 체험자당 아래 필드로 추출:
- name (이름, 필수)
- phone (전화번호, 010-xxxx-xxxx 형식으로 정규화)
- date (체험 날짜, YYYY-MM-DD 형식. 연도는 2026)
- time (체험 시간, HH:MM 형식. 19:20, 20:50 등)
- experience (요가 경험, 있음/없음/구체 내용)
- painPoints (불편한 부위나 몸 상태 메모)
- paid (입금 완료 여부: true | false | null)
- status: "예약확정" | "수업완료" | "미전환" | "취소"
- source: 방문 경로 (카채널, 인스타, 당근, 지인소개 등 있으면)
- memo: 그 외 메모

반드시 JSON만 출력:
{"trials": [{...}, {...}]}

코드펜스 금지, 설명 금지.`;

      const content = images.map(img => ({
        type: 'image',
        source: { type: 'base64', media_type: img.media_type, data: img.data },
      }));
      content.push({ type: 'text', text: '체험자 메모를 JSON으로 정리해주세요.' });

      const resp = await callClaude([{ role: 'user', content }], system);
      const result = tryParseJSON(resp);
      if (result?.trials?.length) {
        setParsed(result.trials);
      } else {
        toast('읽을 수 없었어요. 다른 사진을 시도해주세요');
      }
    } catch (e) {
      toast('분석 실패: ' + (e.message || ''));
    } finally {
      setLoading(false);
    }
  };

  const save = () => {
    if (!parsed?.length) return;
    onSave(parsed);
  };

  const removeParsed = (idx) => {
    setParsed(parsed.filter((_, i) => i !== idx));
  };

  const updateParsed = (idx, field, value) => {
    setParsed(parsed.map((p, i) => i === idx ? { ...p, [field]: value } : p));
  };

  return (
    <Modal open={true} onClose={onClose} title="체험자 사진으로 일괄 추가" maxWidth="max-w-lg">
      <div className="space-y-3">
        {!parsed && (
          <>
            <div className="text-[12px]" style={{ color: theme.inkSoft }}>
              체험자 메모 캡처를 올리면 AI가 자동으로 정리해드려요. 여러 장 한 번에 가능합니다.
            </div>
            <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => handleFiles(e.target.files)} />
            <button onClick={() => fileRef.current?.click()}
              className="w-full py-8 rounded-2xl flex flex-col items-center gap-1.5 border-2 border-dashed"
              style={{ borderColor: theme.line, color: theme.inkSoft, backgroundColor: theme.cardAlt }}>
              <Upload size={24} />
              <div className="text-sm font-medium">사진 올리기</div>
              <div className="text-[11px]" style={{ color: theme.inkMute }}>여러 장 가능 · 메모 캡처</div>
            </button>
            {images.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {images.map((img, i) => (
                  <div key={`${i}-${(img.data || '').slice(0, 16)}`} className="relative">
                    <img src={`data:${img.media_type};base64,${img.data}`} className="w-16 h-16 object-cover rounded-lg" alt="" />
                    <button onClick={() => setImages(images.filter((_, j) => j !== i))}
                      className="absolute -top-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center"
                      style={{ backgroundColor: theme.danger, color: 'white' }}>
                      <X size={10} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <button onClick={analyze} disabled={loading || !images.length}
              className="w-full py-2.5 rounded-lg text-sm font-medium flex items-center justify-center gap-1.5 disabled:opacity-60"
              style={{ backgroundColor: theme.accent, color: '#FFF' }}>
              {loading ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
              {loading ? 'AI가 읽는 중...' : 'AI로 정리하기'}
            </button>
          </>
        )}

        {parsed && (
          <>
            <div className="text-[12px] font-medium" style={{ color: theme.inkSoft }}>
              {parsed.length}명 찾았어요. 확인하고 저장해주세요.
            </div>
            <div className="space-y-2 max-h-[50vh] overflow-y-auto">
              {parsed.map((t, i) => (
                <div key={i} className="rounded-2xl p-3" style={{ backgroundColor: theme.cardAlt, border: `1px solid ${theme.lineLight}` }}>
                  <div className="flex justify-between items-start mb-1.5">
                    <input value={t.name || ''} onChange={(e) => updateParsed(i, 'name', e.target.value)}
                      className="font-bold text-sm bg-transparent border-b"
                      style={{ color: theme.ink, borderColor: theme.line }} />
                    <button onClick={() => removeParsed(i)} style={{ color: theme.danger }}>
                      <X size={14} />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1 text-[11px]">
                    <input value={t.phone || ''} onChange={(e) => updateParsed(i, 'phone', e.target.value)}
                      placeholder="전화번호"
                      className="px-1.5 py-1 rounded"
                      style={{ backgroundColor: theme.card, color: theme.ink, border: `1px solid ${theme.lineLight}` }} />
                    <input value={t.date || ''} onChange={(e) => updateParsed(i, 'date', e.target.value)}
                      placeholder="날짜"
                      className="px-1.5 py-1 rounded"
                      style={{ backgroundColor: theme.card, color: theme.ink, border: `1px solid ${theme.lineLight}` }} />
                    <input value={t.time || ''} onChange={(e) => updateParsed(i, 'time', e.target.value)}
                      placeholder="시간"
                      className="px-1.5 py-1 rounded"
                      style={{ backgroundColor: theme.card, color: theme.ink, border: `1px solid ${theme.lineLight}` }} />
                    <input value={t.status || '예약확정'} onChange={(e) => updateParsed(i, 'status', e.target.value)}
                      placeholder="상태"
                      className="px-1.5 py-1 rounded"
                      style={{ backgroundColor: theme.card, color: theme.ink, border: `1px solid ${theme.lineLight}` }} />
                  </div>
                  {t.experience && (
                    <div className="text-[11px] mt-1" style={{ color: theme.inkSoft }}>
                      경험: {t.experience}
                    </div>
                  )}
                  {t.painPoints && (
                    <div className="text-[11px] mt-0.5" style={{ color: theme.accent2 }}>
                      불편: {t.painPoints}
                    </div>
                  )}
                  {t.source && (
                    <div className="text-[10px] mt-0.5" style={{ color: theme.inkMute }}>
                      경로: {t.source} {t.paid === true && '· 입금 완'}{t.paid === false && '· 미입금'}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="ghost" onClick={() => setParsed(null)}>다시 읽기</Button>
              <Button icon={Check} onClick={save}>
                {parsed.length}명 저장
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

function TrialEditor({ trial, onClose, onSave, groupSlots = [] }) {
  // ⚠️ 시간 목록은 현재 소그룹 시간(groupSlots) 기준
  //   예전엔 새 체험자 기본값이 '11:00'으로 고정 → 목록에 11:00이 없으면 화면엔 첫 시간(10:00)이 보이는데
  //   실제 저장값은 11:00으로 남는 버그. 같은 시간을 다시 골라도 변경으로 안 잡혀서 수정이 안 됐음
  const slotList = groupSlots.length > 0 ? groupSlots : ['10:00', '19:20', '20:50'];
  const [data, setData] = useState(trial || {
    name: '', phone: '', experience: '', painPoints: '',
    date: toYMD(new Date()), time: slotList[0], status: '예약확정',
    sendSMS: true,
  });
  // 저장된 시간이 목록에 없으면(예전 시간대 등) 그대로 보이게 옵션에 추가 — 화면과 저장값이 항상 같도록
  const timeOptions = (data.time && !slotList.includes(data.time) ? [data.time, ...slotList] : slotList)
    .map(t => ({ value: t, label: slotList.includes(t) ? t : `${t} (현재 시간대 아님)` }));
  return (
    <Modal open={true} onClose={onClose} title={trial ? '체험자 수정' : '체험자 추가'}>
      <div className="space-y-3">
        <Field label="이름 *">
          <Input value={data.name} onChange={(e) => setData({ ...data, name: e.target.value })} placeholder="홍길동" />
        </Field>
        <Field label="연락처">
          <Input value={data.phone} onChange={(e) => setData({ ...data, phone: e.target.value })} placeholder="010-0000-0000" />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="체험 날짜">
            <Input type="date" value={data.date} onChange={(e) => setData({ ...data, date: e.target.value })} />
          </Field>
          <Field label="시간">
            <Select value={data.time} onChange={(e) => setData({ ...data, time: e.target.value })}
              options={timeOptions} />
          </Field>
        </div>
        <Field label="요가·운동 경험">
          <Input value={data.experience} onChange={(e) => setData({ ...data, experience: e.target.value })} placeholder="예: 필라테스 1년, 첫 요가" />
        </Field>
        <Field label="몸의 불편한 부분">
          <TextArea value={data.painPoints} onChange={(e) => setData({ ...data, painPoints: e.target.value })}
            placeholder="예: 허리 통증, 거북목, 어깨 뭉침" style={{ minHeight: 60 }} />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="유입 경로">
            <Select value={data.source || ''} onChange={(e) => setData({ ...data, source: e.target.value })}
              options={[
                { value: '', label: '선택' },
                { value: '인스타', label: '인스타' },
                { value: '카카오채널', label: '카카오채널' },
                { value: '당근', label: '당근' },
                { value: '지인소개', label: '지인소개' },
                { value: 'open class', label: 'open class' },
                { value: '전화/문자', label: '전화/문자' },
              ]} />
          </Field>
          <Field label="입금 여부">
            <Select value={data.paid === true ? 'paid' : data.paid === false ? 'unpaid' : ''}
              onChange={(e) => {
                const v = e.target.value;
                setData({ ...data, paid: v === 'paid' ? true : v === 'unpaid' ? false : null });
              }}
              options={[
                { value: '', label: '선택' },
                { value: 'paid', label: '입금완료' },
                { value: 'unpaid', label: '미입금' },
              ]} />
          </Field>
        </div>
        <Field label="메모">
          <TextArea value={data.memo || ''} onChange={(e) => setData({ ...data, memo: e.target.value })}
            placeholder="기타 메모" style={{ minHeight: 50 }} />
        </Field>
        <Field label="상태">
          <Select value={data.status} onChange={(e) => setData({ ...data, status: e.target.value })}
            options={[
              { value: '문의', label: '문의' },
              { value: '예약확정', label: '예약확정' },
              { value: '수업완료', label: '수업완료' },
              { value: '취소', label: '취소' },
              { value: '회원전환', label: '회원전환' },
              { value: '미전환', label: '미전환' },
            ]} />
        </Field>
        {!trial && data.phone && data.date && data.time && data.status === '예약확정' && (
          <label className="flex items-center gap-2 text-sm" style={{ color: theme.ink }}>
            <input type="checkbox" checked={!!data.sendSMS} onChange={(e) => setData({ ...data, sendSMS: e.target.checked })} />
            <span>저장 후 체험 예약 안내 문자 바로 보내기</span>
          </label>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>취소</Button>
          <Button icon={Check} onClick={() => data.name && onSave(data)} disabled={!data.name}>저장</Button>
        </div>
      </div>
    </Modal>
  );
}

function TrialDetail({ trial, onClose, onUpdate, onDelete, onConvert, onSendSMS, groupSlots = [] }) {
  const [editing, setEditing] = useState(false);
  return (
    <Modal open={true} onClose={onClose} title={trial.name} maxWidth="max-w-md">
      <div className="space-y-3">
        <div className="flex flex-wrap gap-1">
          <Chip tone={
            trial.status === '회원전환' ? 'success' :
            trial.status === '취소' || trial.status === '미참석' ? 'danger' :
            'warn'
          } size="sm">{trial.status}</Chip>
          {trial.date && <Chip tone="accent" size="sm">{trial.date} {fmtTime24(trial.time)}</Chip>}
        </div>
        <div className="space-y-2 text-sm">
          <InfoRow label="연락처" value={trial.phone} />
          <InfoRow label="경험" value={trial.experience} />
          <InfoRow label="불편 부위" value={trial.painPoints} multiline />
          <InfoRow label="등록일" value={trial.createdAt} />
          {trial.convertedAt && <InfoRow label="전환일" value={trial.convertedAt} />}
        </div>

        {trial.phone && trial.date && trial.status === '예약확정' && (
          <button onClick={() => onSendSMS({
              phone: trial.phone, name: trial.name,
              template: SMS_TEMPLATES.trial(trial),
            })}
            className="w-full py-2.5 rounded-lg text-sm font-medium flex items-center justify-center gap-1.5"
            style={{ backgroundColor: theme.accent, color: '#FFF' }}>
            <MessageSquare size={14} /> 체험 예약 안내 문자
          </button>
        )}

        {trial.status !== '회원전환' && (
          <button onClick={onConvert}
            className="w-full py-2.5 rounded-lg text-sm font-medium flex items-center justify-center gap-1.5"
            style={{ backgroundColor: theme.accent2, color: '#FFF' }}>
            <UserPlus size={14} /> 정식 회원으로 전환
          </button>
        )}
        
        {/* 보류 버튼 (수업완료 또는 예약확정에서 표시) */}
        {(trial.status === '수업완료' || trial.status === '예약확정') && (
          <button 
            onClick={async () => {
              await onUpdate(trial.id, { ...trial, status: '보류' });
            }}
            className="w-full py-2.5 rounded-lg text-sm font-medium flex items-center justify-center gap-1.5"
            style={{ backgroundColor: 'transparent', color: theme.warn, border: `1px solid ${theme.warn}` }}>
            ⏸ 보류로 표시
          </button>
        )}
        {/* 보류 상태면 되돌리기 버튼 */}
        {trial.status === '보류' && (
          <button 
            onClick={async () => {
              await onUpdate(trial.id, { ...trial, status: '수업완료' });
            }}
            className="w-full py-2.5 rounded-lg text-sm font-medium flex items-center justify-center gap-1.5"
            style={{ backgroundColor: 'transparent', color: theme.accent, border: `1px solid ${theme.accent}` }}>
            ↺ 보류 해제 (수업완료로 되돌리기)
          </button>
        )}
        
        {/* 취소 버튼 (수업완료/예약확정/보류에서 표시) */}
        {(trial.status === '수업완료' || trial.status === '예약확정' || trial.status === '보류') && (
          <button 
            onClick={async () => {
              if (!confirm('취소로 처리할까요?')) return;
              await onUpdate(trial.id, { ...trial, status: '취소' });
            }}
            className="w-full py-2.5 rounded-lg text-sm font-medium flex items-center justify-center gap-1.5"
            style={{ backgroundColor: 'transparent', color: theme.danger, border: `1px solid ${theme.danger}` }}>
            <X size={14} /> 취소
          </button>
        )}

        <div className="flex justify-between pt-2 border-t" style={{ borderColor: theme.line }}>
          <Button variant="danger" size="sm" icon={Trash2} onClick={onDelete}>삭제</Button>
          <Button variant="soft" size="sm" icon={Edit3} onClick={() => setEditing(true)}>수정</Button>
        </div>

        {editing && (
          <TrialEditor trial={trial} onClose={() => setEditing(false)}
            groupSlots={groupSlots}
            onSave={async (d) => { await onUpdate(trial.id, d); setEditing(false); }} />
        )}
      </div>
    </Modal>
  );
}

/* =========================================================
   AI Analysis View
   ========================================================= */
function AnalysisView({ members, setMembers, toast }) {
  const [memberId, setMemberId] = useState('');
  const [inputMode, setInputMode] = useState('text');
  const [text, setText] = useState('');
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [newMemberName, setNewMemberName] = useState('');
  const fileRef = useRef();

  const saveMembers = async (list) => { setMembers(list); await saveKey(K.members, list); };

  const handleFiles = async (files) => {
    const arr = [...images];
    for (const f of files) {
      try {
        // 이미지 자동 압축 (1568px, JPEG 85%) - fetch 에러 방지
        const { data, media_type } = await fileToCompressedBase64(f);
        arr.push({ name: f.name, data, media_type });
      } catch (e) {
        console.error('이미지 처리 실패:', f.name, e);
        if (toast) toast(`이미지 처리 실패: ${f.name}`);
      }
    }
    setImages(arr);
  };

  const analyze = async () => {
    if (!text.trim() && images.length === 0) { toast('사진이나 메모를 입력해 주세요'); return; }
    setLoading(true); setResult(null);
    try {
      const system = `당신은 한국의 요가 강사를 돕는 해부학 & 움직임 분석 어시스턴트입니다. 강사가 올린 회원 관찰 기록 또는 설문 응답을 읽고, 반드시 아래 JSON 형식으로만 답하세요. 한국어로 작성하세요.

{
  "summary": "2~3문장의 전체 요약",
  "keyPoint": "현재 몸의 핵심 포인트 한 줄",
  "observations": ["해부학적 관찰 포인트들 (정렬, 가동범위, 코어, 호흡 등)"],
  "recommendations": ["수업에서 포함하면 좋을 동작/시퀀스 제안"],
  "cautions": ["주의해야 할 점 또는 피할 동작"]
}

응답은 JSON 오브젝트 하나만 출력하고, 설명이나 코드펜스는 넣지 마세요.`;

      const content = [];
      if (text.trim()) content.push({ type: 'text', text: `회원 관찰 메모:\n${text.trim()}` });
      images.forEach(img => {
        content.push({ type: 'image', source: { type: 'base64', media_type: img.media_type, data: img.data } });
      });
      if (!text.trim()) content.push({ type: 'text', text: '위 이미지를 분석해 주세요.' });

      const resp = await callClaude([{ role: 'user', content }], system);
      const parsed = tryParseJSON(resp);
      setResult(parsed || { summary: resp, keyPoint: '', observations: [], recommendations: [], cautions: [] });
    } catch (e) {
      toast('분석 실패: ' + (e.message || ''));
    } finally {
      setLoading(false);
    }
  };

  const saveToMember = async () => {
    if (!result) return;
    let targetId = memberId;
    let list = [...members];
    if (!targetId && newMemberName.trim()) {
      const m = { id: uid(), name: newMemberName.trim(), passes: [], memoTimeline: [], progressLog: [], fixedSlots: [], createdAt: toYMD(new Date()) };
      list = [...list, m];
      targetId = m.id;
    }
    if (!targetId) { toast('회원을 선택하거나 새 이름을 입력해 주세요'); return; }
    list = list.map(m => m.id === targetId
      ? {
        ...m,
        keyPoint: result.keyPoint || m.keyPoint,
        assessment: {
          ...result, rawInput: text,
          sourceImages: images.length > 0 ? images : undefined,
          updatedAt: toYMD(new Date()),
        },
      }
      : m);
    await saveMembers(list);
    toast('회원 분석이 저장되었어요');
    setResult(null); setText(''); setImages([]);
    setMemberId(targetId); setNewMemberName('');
  };

  return (
    <div className="px-3 pb-28 pt-2 space-y-4">
      <div className="rounded-2xl p-4" style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}` }}>
        <div className="flex items-center gap-2 mb-1">
          <Leaf size={16} style={{ color: theme.accent }} />
          <div className="font-bold" style={{ color: theme.ink }}>AI 회원 분석</div>
        </div>
        <div className="text-[12px]" style={{ color: theme.inkSoft }}>
          상태 기록지 사진, 특징 메모, 녹음 받아쓴 내용을 올리면 해부학적 관찰 · 수업 방향 · 주의점으로 정리해 드려요.
        </div>
      </div>

      <div className="rounded-2xl p-4 space-y-2" style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}` }}>
        <div className="text-[11px] font-medium" style={{ color: theme.inkSoft }}>저장할 회원</div>
        <Select value={memberId} onChange={(e) => setMemberId(e.target.value)} placeholder="기존 회원 선택"
          options={members.map(m => ({ value: m.id, label: m.name + (m.assessment ? ' · 분석 있음' : '') }))} />
        {!memberId && (
          <>
            <div className="text-[10px] text-center" style={{ color: theme.inkMute }}>— 또는 —</div>
            <Input value={newMemberName} onChange={(e) => setNewMemberName(e.target.value)} placeholder="새 회원 이름" />
          </>
        )}
      </div>

      <div className="rounded-2xl p-4 space-y-3" style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}` }}>
        <div className="flex gap-1">
          {[
            { id: 'text', label: '메모', icon: FileText },
            { id: 'image', label: '사진', icon: Camera },
          ].map(t => {
            const on = inputMode === t.id;
            const Icon = t.icon;
            return (
              <button key={t.id} onClick={() => setInputMode(t.id)}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-md text-[12px]"
                style={{
                  backgroundColor: on ? theme.accent : 'transparent',
                  color: on ? theme.card : theme.inkSoft,
                  border: `1px solid ${theme.line}`,
                }}>
                <Icon size={13} /> {t.label}
              </button>
            );
          })}
        </div>

        {inputMode === 'text' ? (
          <TextArea value={text} onChange={(e) => setText(e.target.value)}
            placeholder="관찰 내용 또는 녹음한 메모를 입력하세요&#10;예: 40대 여성, 사무직, 거북목 경향, 어깨 말림, 골반 전방경사 약간, 햄스트링 타이트함..."
            style={{ minHeight: 140 }} />
        ) : (
          <div>
            <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => handleFiles(e.target.files)} />
            <button onClick={() => fileRef.current?.click()}
              className="w-full py-8 rounded-2xl flex flex-col items-center gap-1.5 border-2 border-dashed"
              style={{ borderColor: theme.line, color: theme.inkSoft, backgroundColor: theme.cardAlt2 }}>
              <Upload size={24} />
              <div className="text-sm font-medium">사진 업로드</div>
              <div className="text-[11px]" style={{ color: theme.inkMute }}>상태 기록지, 메모, 사진 모두 가능</div>
            </button>
            {images.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {images.map((img, i) => (
                  <div key={`${i}-${(img.data || '').slice(0, 16)}`} className="relative">
                    <img src={`data:${img.media_type};base64,${img.data}`} className="w-16 h-16 object-cover rounded-lg" alt="" />
                    <button onClick={() => setImages(images.filter((_, j) => j !== i))}
                      className="absolute -top-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center"
                      style={{ backgroundColor: theme.danger, color: 'white' }}>
                      <X size={10} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <TextArea value={text} onChange={(e) => setText(e.target.value)}
              placeholder="이미지와 함께 추가 메모 (선택)" className="mt-2" style={{ minHeight: 60 }} />
          </div>
        )}

        <button onClick={analyze} disabled={loading}
          className="w-full flex items-center justify-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg transition-all active:scale-95 disabled:opacity-60"
          style={{ backgroundColor: theme.accent, color: theme.card }}>
          {loading ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
          {loading ? '분석 중...' : '분석하기'}
        </button>
      </div>

      {result && (
        <div className="rounded-2xl p-4 space-y-3" style={{ backgroundColor: theme.card, border: `1px solid ${theme.accent}` }}>
          <div className="flex items-center gap-2">
            <Sparkles size={14} style={{ color: theme.accent }} />
            <div className="font-bold text-sm" style={{ color: theme.ink }}>분석 결과</div>
          </div>

          {result.keyPoint && (
            <div className="p-3 rounded-2xl" style={{ backgroundColor: theme.highlight }}>
              <div className="text-[10px] font-semibold mb-1" style={{ color: theme.accent2 }}>핵심 포인트</div>
              <div className="text-sm" style={{ color: theme.ink }}>{result.keyPoint}</div>
            </div>
          )}

          {result.summary && (
            <div>
              <div className="text-[11px] font-semibold mb-1" style={{ color: theme.inkSoft }}>요약</div>
              <div className="text-[13px] whitespace-pre-wrap" style={{ color: theme.ink }}>{result.summary}</div>
            </div>
          )}

          {result.observations?.length > 0 && <Section title="해부학적 관찰" items={result.observations} color={theme.accent} />}
          {result.recommendations?.length > 0 && <Section title="수업에 넣으면 좋을 동작" items={result.recommendations} color={theme.accent2} bullet="▸" />}
          {result.cautions?.length > 0 && <Section title="주의할 점" items={result.cautions} color={theme.danger} bullet="⚠" />}

          <div className="flex gap-2 justify-end pt-1">
            <Button variant="ghost" onClick={() => setResult(null)}>버리기</Button>
            <Button icon={Check} onClick={saveToMember}>회원에 저장</Button>
          </div>
        </div>
      )}
    </div>
  );
}

/* =========================================================
   Stats View — revenue + trial conversion
   ========================================================= */
// === 재무 대시보드 카드 ===
function FinanceCard({ targetMonth, revenue, netRevenue }) {
  // 월별 비상금 데이터: { monthly: { "2026-05": { saved: 530000 } }, transactions: [...] }
  const [emergencyData, setEmergencyData] = useState({ monthly: {}, transactions: [] });
  const [showAdd, setShowAdd] = useState(false);
  const [addType, setAddType] = useState('in');
  const [addAmount, setAddAmount] = useState('');
  const [addNote, setAddNote] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  
  // 월 운영비 목표 (월세 45 + 관리비 15 + 통신/용품 등 20 = 80만원)
  const MONTHLY_TARGET = 800000;
  
  // localStorage 불러오기 + 옛 데이터 마이그레이션
  useEffect(() => {
    const saved = localStorage.getItem('sosun_emergency_data_v2');
    if (saved) {
      try { setEmergencyData(JSON.parse(saved)); return; } catch {}
    }
    // 기존 sosun_emergency_fund → 이번 달 데이터로
    const oldFund = Number(localStorage.getItem('sosun_emergency_fund') || 0);
    if (oldFund > 0) {
      const ym = toYMD(new Date()).slice(0, 7);
      const migrated = {
        monthly: { [ym]: { saved: oldFund } },
        transactions: [{
          id: uid(), ym, type: 'in', amount: oldFund,
          note: '기존 비상금 이전', date: toYMD(new Date()),
        }],
      };
      setEmergencyData(migrated);
      localStorage.setItem('sosun_emergency_data_v2', JSON.stringify(migrated));
    }
  }, []);
  
  const saveData = (data) => {
    setEmergencyData(data);
    localStorage.setItem('sosun_emergency_data_v2', JSON.stringify(data));
  };
  
  // 입금/지출 추가
  const addTransaction = () => {
    const amount = Number(String(addAmount).replace(/,/g, '')) || 0;
    if (amount <= 0) return;
    const ym = toYMD(new Date()).slice(0, 7);
    const newTx = {
      id: uid(), ym, type: addType,
      amount: addType === 'out' ? -amount : amount,
      note: addNote.trim() || (addType === 'in' ? '입금' : '지출'),
      date: toYMD(new Date()),
    };
    const newMonthly = { ...emergencyData.monthly };
    const cur = newMonthly[ym]?.saved || 0;
    newMonthly[ym] = { saved: Math.max(0, cur + newTx.amount) };
    saveData({
      monthly: newMonthly,
      transactions: [newTx, ...(emergencyData.transactions || [])],
    });
    setAddAmount(''); setAddNote(''); setShowAdd(false);
  };
  
  // 거래 삭제
  const deleteTransaction = (txId) => {
    if (!confirm('이 거래를 삭제할까요?')) return;
    const tx = emergencyData.transactions.find(t => t.id === txId);
    if (!tx) return;
    const newMonthly = { ...emergencyData.monthly };
    const cur = newMonthly[tx.ym]?.saved || 0;
    newMonthly[tx.ym] = { saved: Math.max(0, cur - tx.amount) };
    saveData({
      monthly: newMonthly,
      transactions: emergencyData.transactions.filter(t => t.id !== txId),
    });
  };
  
  const todayYM = toYMD(new Date()).slice(0, 7);
  const thisMonth = emergencyData.monthly[todayYM] || { saved: 0 };
  const thisMonthSaved = thisMonth.saved;
  const thisMonthPct = Math.min(100, Math.round(thisMonthSaved / MONTHLY_TARGET * 100));
  const thisMonthRemaining = Math.max(0, MONTHLY_TARGET - thisMonthSaved);
  const thisMonthDone = thisMonthSaved >= MONTHLY_TARGET;
  const totalSaved = Object.values(emergencyData.monthly).reduce((sum, m) => sum + (m.saved || 0), 0);
  const pastMonths = Object.entries(emergencyData.monthly)
    .filter(([ym]) => ym !== todayYM)
    .sort((a, b) => b[0].localeCompare(a[0]));
  const formatYM = (ym) => `${parseInt(ym.split('-')[1])}월`;
  
  const monthlyAlerts = getMonthlyAlerts(targetMonth);
  
  // 세금 저축 추천 (간이과세자: 부가세 1.8% + 종소세 약 3% = 5%)
  const taxRecommended = Math.round(revenue * 0.05);
  
  return (
    <div className="rounded-2xl p-3.5 mb-3" 
      style={{ 
        background: 'linear-gradient(135deg, #FAF7EE 0%, #F5EBC8 100%)',
        border: '1px solid #D4B574',
      }}>
      {/* 헤더 */}
      <div className="flex items-center gap-1.5 mb-3">
        <span style={{ fontSize: 16 }}>💼</span>
        <span className="font-bold text-[14px]" style={{ color: '#2D2A26', fontFamily: theme.serif }}>
          {targetMonth.getMonth() + 1}월의 사업 체크
        </span>
      </div>
      
      {/* 알림 박스들 */}
      <div className="space-y-2 mb-3">
        {monthlyAlerts.map((a, i) => (
          <div key={i} className="rounded-xl p-2.5 flex gap-2.5"
            style={{
              backgroundColor: a.urgent ? 'rgba(184,84,80,0.08)' : 'white',
              border: a.urgent ? '1px solid rgba(184,84,80,0.3)' : '1px solid rgba(212,181,116,0.4)',
            }}>
            <div className="flex-shrink-0 rounded-lg flex items-center justify-center"
              style={{
                width: 30, height: 30,
                backgroundColor: a.urgent ? 'rgba(184,84,80,0.15)' : '#FFE8C9',
                fontSize: 14,
              }}>
              {a.icon}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[12px] font-bold" style={{ color: '#2D2A26' }}>
                {a.title}
                {a.dDay && <span className="ml-1 text-[10px]" style={{ color: a.urgent ? '#B85450' : '#C26B4A' }}>· {a.dDay}</span>}
              </div>
              {a.desc && <div className="text-[10.5px] mt-0.5" style={{ color: '#6B7568' }}>{a.desc}</div>}
              <div className="text-[10px] mt-0.5 font-semibold" style={{ color: a.urgent ? '#B85450' : '#8A6418' }}>
                ⏰ {a.deadline}
              </div>
            </div>
          </div>
        ))}
      </div>
      
      {/* 매출 기반 추천 */}
      {revenue > 0 && (
        <div className="rounded-xl p-3 mb-3" style={{ backgroundColor: 'rgba(255,255,255,0.5)' }}>
          <div className="text-[10px] font-bold mb-2" style={{ color: '#6B5410', letterSpacing: '0.05em' }}>
            💰 이번 달 매출 기반 추천
          </div>
          <div className="space-y-1.5 text-[11.5px]">
            <div className="flex justify-between items-baseline pb-1.5" style={{ borderBottom: '1px dashed rgba(212,181,116,0.3)' }}>
              <span style={{ color: '#6B7568' }}>이번 달 매출</span>
              <span className="font-semibold tabular-nums" style={{ color: '#2D2A26' }}>{revenue.toLocaleString()}원</span>
            </div>
            <div className="flex justify-between items-baseline pb-1.5" style={{ borderBottom: '1px dashed rgba(212,181,116,0.3)' }}>
              <span style={{ color: '#6B7568' }}>세금용 저축 (매출 5%)</span>
              <span className="font-semibold tabular-nums" style={{ color: '#B85450' }}>{taxRecommended.toLocaleString()}원</span>
            </div>
            <div className="flex justify-between items-baseline">
              <span style={{ color: '#6B7568' }}>실수령 (수수료 차감 후)</span>
              <span className="font-semibold tabular-nums" style={{ color: '#5C8A5C' }}>{netRevenue.toLocaleString()}원</span>
            </div>
          </div>
        </div>
      )}
      
      {/* 비상금 - 이번 달 게이지 + 누적 */}
      <div className="rounded-xl p-3.5" style={{ backgroundColor: 'rgba(255,255,255,0.5)' }}>
        {/* 이번 달 헤더 */}
        <div className="flex items-baseline justify-between mb-2.5">
          <div>
            <div className="text-[10px] font-bold" style={{ color: '#6B5410', letterSpacing: '0.05em', marginBottom: 2 }}>
              🏦 이번 달 운영비
            </div>
            <div style={{ fontFamily: theme.serif, fontSize: 20, fontWeight: 500, color: '#2D2A26', letterSpacing: '-0.01em' }}>
              <span className="tabular-nums">{thisMonthSaved.toLocaleString()}</span>
              <span style={{ fontSize: 13, color: '#8B7960', marginLeft: 4 }}>/ {MONTHLY_TARGET.toLocaleString()}원</span>
            </div>
          </div>
          <div className="text-right">
            <div style={{ fontFamily: theme.serif, fontStyle: 'italic', fontSize: 11, color: '#8B7960' }}>
              {thisMonthDone ? '이번 달 ✓' : `${thisMonthPct}% 달성`}
            </div>
            {!thisMonthDone && thisMonthRemaining > 0 && (
              <div className="text-[10px] tabular-nums mt-0.5" style={{ color: '#C26B4A' }}>
                {thisMonthRemaining.toLocaleString()}원 남음
              </div>
            )}
          </div>
        </div>
        
        {/* 게이지 */}
        <div className="rounded-full overflow-hidden mb-3" style={{ height: 9, backgroundColor: '#EBE9DD' }}>
          <div className="h-full rounded-full transition-all" style={{
            width: `${thisMonthPct}%`,
            background: thisMonthDone 
              ? 'linear-gradient(90deg, #5C8A5C 0%, #7BA67B 100%)'
              : 'linear-gradient(90deg, #D4B574 0%, #C9A961 100%)',
          }} />
        </div>
        
        {/* 입금/지출/이력 버튼 */}
        <div className="flex gap-1.5">
          <button onClick={() => { setAddType('in'); setShowAdd(true); setAddAmount(''); setAddNote(''); }}
            className="flex-1 rounded-lg py-2 text-[12px] font-bold"
            style={{ backgroundColor: '#2D2A26', color: '#FAFAF7' }}>
            + 입금
          </button>
          <button onClick={() => { setAddType('out'); setShowAdd(true); setAddAmount(''); setAddNote(''); }}
            className="flex-1 rounded-lg py-2 text-[12px] font-semibold"
            style={{ backgroundColor: 'transparent', color: '#5E4520', border: '1px solid #D4B574' }}>
            – 지출
          </button>
          <button onClick={() => setShowHistory(true)}
            className="rounded-lg px-3 py-2 text-[14px]"
            style={{ backgroundColor: 'transparent', color: '#5E4520', border: '1px solid #D4B574' }}
            title="이력 보기">
            ⋯
          </button>
        </div>
        
        {/* 입금/지출 폼 */}
        {showAdd && (
          <div className="rounded-lg p-2.5 mt-2.5" style={{ backgroundColor: 'white', border: '1px solid #D4B574' }}>
            <div className="text-[11px] font-bold mb-2" style={{ color: '#5E4520' }}>
              {addType === 'in' ? '+ 입금' : '– 지출'}
            </div>
            <input type="number" value={addAmount} onChange={(e) => setAddAmount(e.target.value)}
              placeholder="금액 (원)"
              className="w-full rounded-lg px-2 py-1.5 text-[13px] mb-2 tabular-nums"
              style={{ border: '1px solid #D4B574' }}
              autoFocus />
            <input type="text" value={addNote} onChange={(e) => setAddNote(e.target.value)}
              placeholder={addType === 'in' ? '메모 (예: 5월 매출에서 적립)' : '메모 (예: 매트 구매)'}
              className="w-full rounded-lg px-2 py-1.5 text-[12px] mb-2"
              style={{ border: '1px solid #D4B574' }} />
            <div className="flex gap-1.5">
              <button onClick={addTransaction}
                className="flex-1 rounded-lg py-1.5 text-[11px] font-bold"
                style={{ backgroundColor: '#2D2A26', color: '#FAFAF7' }}>저장</button>
              <button onClick={() => { setShowAdd(false); setAddAmount(''); setAddNote(''); }}
                className="flex-1 rounded-lg py-1.5 text-[11px]"
                style={{ color: '#5E4520', border: '1px solid #D4B574', background: 'transparent' }}>취소</button>
            </div>
          </div>
        )}
        
        {/* 지난 달들 */}
        {pastMonths.length > 0 && (
          <div className="pt-3 mt-3" style={{ borderTop: '1px dashed #D4B574' }}>
            <div className="text-[10px] font-bold mb-1.5" style={{ color: '#8A6418', letterSpacing: '0.05em' }}>
              지난 달
            </div>
            <div className="space-y-1">
              {pastMonths.slice(0, 3).map(([ym, data]) => {
                const done = data.saved >= MONTHLY_TARGET;
                return (
                  <div key={ym} className="flex items-center gap-2 text-[11px]" 
                    style={{ color: done ? '#5C8A5C' : '#8B7960' }}>
                    <span className="tabular-nums" style={{ width: 28, color: '#8B8579' }}>{formatYM(ym)}</span>
                    <span className="flex-1" style={{ fontWeight: done ? 600 : 400 }}>
                      {done ? '✓ 채움' : '미달'}
                    </span>
                    <span className="tabular-nums">{data.saved.toLocaleString()}원</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        
        {/* 누적 총액 */}
        {totalSaved > 0 && (
          <div className="rounded-lg p-2.5 mt-3 flex items-center justify-between"
            style={{ backgroundColor: '#FFF8ED', border: '1px dashed #D4B574' }}>
            <div className="text-[10.5px] font-semibold" style={{ color: '#8A6418' }}>
              지금까지 모은 총액
            </div>
            <div className="tabular-nums" style={{ fontFamily: theme.serif, fontSize: 16, fontWeight: 600, color: '#5E4520' }}>
              {totalSaved.toLocaleString()}원
            </div>
          </div>
        )}
        
        {totalSaved === 0 && (
          <div className="text-[10.5px] mt-3 italic text-center" style={{ color: '#8A6418' }}>
            💡 첫 입금부터 시작해보세요
          </div>
        )}
      </div>
      
      {/* 거래 이력 모달 */}
      {showHistory && (
        <Modal open={true} onClose={() => setShowHistory(false)} title="입출금 이력" maxWidth="max-w-md">
          {(!emergencyData.transactions || emergencyData.transactions.length === 0) ? (
            <div className="text-center py-8 text-[12px]" style={{ color: theme.inkMute }}>
              아직 거래 이력이 없어요
            </div>
          ) : (
            <div className="space-y-1.5">
              {emergencyData.transactions.map(tx => (
                <div key={tx.id} className="flex items-center gap-2.5 p-2.5 rounded-lg"
                  style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}` }}>
                  <div style={{ 
                    fontSize: 14, fontWeight: 700,
                    color: tx.amount >= 0 ? '#5C8A5C' : '#C26B4A',
                  }}>
                    {tx.amount >= 0 ? '+' : '–'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[12px] font-medium" style={{ color: theme.ink }}>
                      {tx.note}
                    </div>
                    <div className="text-[10px]" style={{ color: theme.inkMute, fontFamily: theme.serif, fontStyle: 'italic' }}>
                      {tx.date}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="tabular-nums text-[12px] font-semibold" 
                      style={{ color: tx.amount >= 0 ? '#5C8A5C' : '#C26B4A' }}>
                      {Math.abs(tx.amount).toLocaleString()}원
                    </div>
                  </div>
                  <button onClick={() => deleteTransaction(tx.id)}
                    className="text-[14px] px-1.5 py-0.5 rounded"
                    style={{ color: theme.inkMute }}>
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
          <Button onClick={() => setShowHistory(false)} variant="ghost" className="w-full mt-3">닫기</Button>
        </Modal>
      )}
    </div>
  );
}

// === 재무 대시보드 헬퍼 ===
// 월별 사업 일정 알림 (간이과세자 기준)
function getMonthlyAlerts(targetMonth) {
  const month = targetMonth.getMonth() + 1; // 1-12
  const year = targetMonth.getFullYear();
  const today = new Date();
  const alerts = [];
  
  // 사업자 개업일 (사장님 정보)
  const OPEN_YEAR = 2026;
  const OPEN_MONTH = 3;
  const OPEN_DAY = 17;
  // 첫 종소세 신고 연도 (개업한 다음 해 5월)
  const FIRST_TAX_YEAR = OPEN_YEAR + 1;
  
  // 매달 공통: 월세, 4대보험
  alerts.push({
    icon: '🏠',
    title: '월세·관리비',
    desc: '월세 450,000원 · 관리비 약 80,000원',
    deadline: `매월 22일 결제`,
    day: 22,
    urgent: false,
  });
  
  alerts.push({
    icon: '💊',
    title: '건강보험·국민연금',
    desc: '지역가입자 자동납부 (소득 적으면 감면 신청 가능)',
    deadline: '매월 10일 자동납부',
    day: 10,
    urgent: false,
  });
  
  // 5월 종소세 - 첫 신고 연도부터 표시
  if (month === 5 && year >= FIRST_TAX_YEAR) {
    alerts.unshift({
      icon: '📋',
      title: '종합소득세 신고',
      desc: '전년도 사업 소득 신고 + 납부',
      deadline: '5월 31일까지 · 홈택스 또는 세무사',
      day: 31,
      urgent: true,
    });
  }
  
  // 1월 부가세 신고 (간이과세자)
  if (month === 1 && year > OPEN_YEAR) {
    alerts.unshift({
      icon: '📊',
      title: '부가가치세 신고 (간이과세자)',
      desc: '전년도 1년치 매출 신고 (연 4,800만원 미만은 면제)',
      deadline: '1월 25일까지 · 홈택스',
      day: 25,
      urgent: true,
    });
  }
  
  // 11/12월: 다음 신고 준비
  if (month === 12) {
    alerts.push({
      icon: '📅',
      title: '연말 정리',
      desc: '내년 1월 부가세 신고 대비 영수증 정리',
      deadline: '여유있게 미리 준비',
      day: 31,
      urgent: false,
    });
  }
  
  // 항상 표시되는 추천 사항 (urgent 아님)
  alerts.push({
    icon: '💰',
    title: '노란우산공제 추천',
    desc: '매월 적립 → 소득공제 + 퇴직금. 소상공인진흥공단에서 가입',
    deadline: '신생 사업자 강추',
    day: 0,
    urgent: false,
    note: true,
  });
  
  // D-day 계산
  const isCurrentMonth = today.getFullYear() === targetMonth.getFullYear() && 
                        today.getMonth() === targetMonth.getMonth();
  if (isCurrentMonth) {
    alerts.forEach(a => {
      if (a.day === 0) return; // 0 = 상시
      const dDay = a.day - today.getDate();
      if (dDay >= 0 && dDay <= 30) {
        a.dDay = dDay === 0 ? 'D-day' : `D-${dDay}`;
      }
    });
  }
  
  return alerts;
}

/* =========================================================
   🤝 관리 탭 — 오늘 챙길 회원 / 회원 단계 / 다녀간 회원
   연락 기록은 settings.careLog 에 저장:
   { [key]: { count, lastContact: 'YYYY-MM-DD', snoozeUntil: 'YYYY-MM-DD', consent: bool } }
   key = 'm:<memberId>' (회원) / 't:<체험자 이름_날짜>' (체험자)
   ========================================================= */
const CARE_RISK_DAYS = 14;      // 이 일수 넘게 수업 없으면 이탈 위험
const CARE_CAUTION_DAYS = 8;    // 이 일수 넘게 수업 없으면 주의
const CARE_GOLDEN_LEFT = 3;     // 남은 회차 이하면 재등록 시기
const CARE_GOLDEN_DAYS = 14;    // 만료까지 남은 일수 이하면 재등록 시기
const CARE_TODAY_MAX = 5;       // 오늘 챙길 회원 최대 인원
const CARE_RECONTACT_DAYS = 14; // 연락 후 다시 띄우기까지 최소 일수
const RET_STEPS = [0, 30, 90];  // 재등록 안 한 회원: 끝난 직후 · 1개월 · 3개월
const TRIAL_STEPS = [1, 7, 30]; // 체험만 한 분: 다음 날 · 1주 · 1개월

function careDaysBetween(a, b) {
  return Math.round((fromYMD(b).getTime() - fromYMD(a).getTime()) / 86400000);
}
function careWon(n) {
  if (!n) return '0원';
  return n >= 10000 ? `${Math.round(n / 10000).toLocaleString()}만원` : `${n.toLocaleString()}원`;
}
function careFirstName(name) {
  const n = (name || '').trim();
  return n.length >= 3 ? n.slice(1) : n;
}

function buildCareData(members, sessions, trials, closedDays, careLog) {
  const today = toYMD(new Date());
  const yesterday = toYMD(addDays(new Date(), -1));
  const log = careLog || {};
  const active = [];
  const ended = [];
  (members || []).forEach(m => {
    if (m.deleted || m.archived) return;
    const passes = (m.passes || []).filter(p => !p.archived);
    const allDates = [...new Set(passes.flatMap(p => p.sessionDates || []))].filter(d => d <= today).sort();
    const last = allDates[allDates.length - 1] || null;
    const recent60 = allDates.filter(d => careDaysBetween(d, today) <= 60).length;
    const prev60 = allDates.filter(d => { const x = careDaysBetween(d, today); return x > 60 && x <= 120; }).length;
    let noShow = 0, sameDay = 0;
    Object.entries(sessions || {}).forEach(([k, s]) => {
      const d = k.slice(0, 10);
      if (d > today || careDaysBetween(d, today) > 60) return;
      const part = (s?.participants || []).find(x => x.memberId === m.id);
      if (!part) return;
      if (part.status === 'no_show') noShow++;
      if (part.status === 'cancelled_sameday') sameDay++;
    });
    const groupPasses = passes.filter(p => p.category !== 'trial');
    const live = groupPasses.filter(p => p.startDate && p.expiryDate && p.expiryDate >= today
      && (p.sessionDates || []).length < (p.totalSessions || 0))
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
    const pass = live[0] || null;
    const base = { m, last, recent60, prev60, noShow, sameDay, passCount: groupPasses.length,
      daysSince: last ? careDaysBetween(last, today) : null, log: log[`m:${m.id}`] || {} };
    if (pass) {
      const left = (pass.totalSessions || 0) - (pass.sessionDates || []).length;
      const dLeft = careDaysBetween(today, pass.expiryDate);
      const started = pass.startDate <= today;
      const since = base.daysSince === null ? (started ? careDaysBetween(pass.startDate, today) : 0) : base.daysSince;
      let rhythm = null;
      try {
        rhythm = rhythmStatus(pass, closedDays, getCancelledDatesForPass(sessions, m.id, pass.id), m.fixedSlots, getGroupAttendDates(sessions, m.id));
      } catch (e) { rhythm = null; }
      let stage = 'stable';
      if (started && since >= CARE_RISK_DAYS) stage = 'risk';
      else if (left <= CARE_GOLDEN_LEFT || dLeft <= CARE_GOLDEN_DAYS) stage = 'golden';
      else if (started && since >= CARE_CAUTION_DAYS) stage = 'caution';
      else if (base.passCount <= 1) stage = 'first';
      active.push({ ...base, pass, left, dLeft, since, stage, rhythm, prepaid: left * passUnitPrice(pass) });
    } else {
      const lastPass = [...groupPasses].sort((a, b) => (b.expiryDate || '').localeCompare(a.expiryDate || ''))[0];
      if (!lastPass) return;
      const endDate = [last, lastPass.expiryDate].filter(Boolean).filter(d => d <= today).sort().pop() || last;
      if (!endDate || careDaysBetween(endDate, today) > 365) return;
      ended.push({ ...base, lastPass, endDate, endedDays: careDaysBetween(endDate, today) });
    }
  });

  // 체험만 하고 등록 안 한 분
  const memberPhones = new Set((members || []).map(m => (m.phone || '').replace(/\D/g, '')).filter(Boolean));
  const trialOnly = (trials || []).filter(t => t && t.date && t.date < today && t.status !== '회원전환' && t.status !== '취소'
      && !memberPhones.has((t.phone || '').replace(/\D/g, '')) && careDaysBetween(t.date, today) <= 365)
    .map(t => ({ t, key: `t:${t.name}_${t.date}`, daysSince: careDaysBetween(t.date, today), log: log[`t:${t.name}_${t.date}`] || {} }));

  const snoozed = (lg) => (lg.snoozeUntil && lg.snoozeUntil > today) || (lg.lastContact && careDaysBetween(lg.lastContact, today) < CARE_RECONTACT_DAYS);

  // 오늘 챙길 회원
  const today_ = [];
  active.forEach(a => {
    if (snoozed(a.log)) return;
    const rh = a.rhythm;
    const rhMiss = rh && rh.expired && (rh.missedDays || []).some(d => careDaysBetween(d, today) <= 3);
    // 리듬 수련 결석이 최근 3일 안에 생겼고 아직 메꿈이 안 된 경우만 (이미 메꿈된 결석은 연락 불필요)
    if (a.stage === 'risk') today_.push({ kind: 'risk', a, order: 0 - a.since / 100 });
    else if (rhMiss) today_.push({ kind: 'rhythm', a, order: 1 });
    else if (a.stage === 'golden') today_.push({ kind: 'golden', a, order: 2 + a.left / 100 });
  });
  today_.sort((x, y) => x.order - y.order);

  const dueStep = (days, count, steps) => count < steps.length && days >= steps[count];
  const retDue = ended.filter(e => !snoozed(e.log) && dueStep(e.endedDays, e.log.count || 0, RET_STEPS));
  const trialDue = trialOnly.filter(t => !snoozed(t.log) && dueStep(t.daysSince, t.log.count || 0, TRIAL_STEPS));
  const resting = [...ended.filter(e => (e.log.count || 0) >= RET_STEPS.length), ...trialOnly.filter(t => (t.log.count || 0) >= TRIAL_STEPS.length)];

  return { today, yesterday, active, ended, trialOnly, todayList: today_.slice(0, CARE_TODAY_MAX), todayTotal: today_.length, retDue, trialDue, resting };
}

function careDraft(kind, x) {
  const hi = (nm) => `${careFirstName(nm)}님, 소선요가예요.\n`;
  if (kind === 'risk') {
    const a = x;
    return hi(a.m.name) + `한동안 못 뵈어서 안부 여쭤요. 요즘 컨디션은 괜찮으세요? 시간대가 안 맞으시면 편한 요일·시간 말씀해 주세요. 남은 ${a.left}회는 ${a.pass.expiryDate.slice(5).replace('-', '/')}까지 쓰실 수 있어요.`;
  }
  if (kind === 'golden') {
    const a = x;
    return hi(a.m.name) + `꾸준히 나와 주셔서 몸이 많이 달라지셨을 것 같아요. 남은 ${a.left}회 이후에도 이어가실 수 있게 다음 수강권 같이 정해볼까요? 수업 끝나고 잠깐 이야기 나눠요.`;
  }
  if (kind === 'rhythm') {
    const a = x;
    const left = a.rhythm && a.rhythm.remaining ? ` 리듬 수련 완주까지 ${a.rhythm.remaining}회 남으셨는데,` : '';
    return hi(a.m.name) + `지난 수업에서 못 뵈어서 연락드려요.${left} 이번 주 월요일 소그룹에 오시면 메꿈으로 인정돼요. 자리 잡아드릴까요?`;
  }
  if (kind === 'ended') {
    const e = x;
    const step = e.log.count || 0;
    if (step === 0) return hi(e.m.name) + `그동안 함께 수련해 주셔서 감사했어요. 다시 이어가고 싶으실 때 언제든 편하게 연락 주세요. 편한 시간 말씀해 주시면 자리 맞춰드릴게요.`;
    return hi(e.m.name) + `요즘 잘 지내고 계시죠? 날이 바뀌면 몸도 다시 뻐근해지기 쉬운데, 생각나시면 언제든 수업 한 번 오세요. 반갑게 맞을게요.`;
  }
  const t = x.t;
  const step = x.log.count || 0;
  const pain = (t.painPoints || '').trim();
  if (step === 0) return hi(t.name) + `체험 와주셔서 감사했어요.${pain ? ` ${pain.split(/[·,]/)[0]}은 좀 어떠세요?` : ''} 처음엔 몸이 뻐근하실 수 있는데 자연스러운 거예요. 궁금한 점 있으시면 편하게 물어봐 주세요.`;
  return hi(t.name) + `지난번 체험 때 생각이 나서 안부 여쭤요.${pain ? ` ${pain.split(/[·,]/)[0]}은 요즘 괜찮으세요?` : ''} 언제든 편하실 때 다시 오시면 반갑게 맞을게요.`;
}

function ManageView({ members, sessions, trials, closedDays = [], careLog = {}, setCareLog, toast, onSendSMS }) {
  const [view, setView] = useState('today');
  const [openStage, setOpenStage] = useState('golden');
  const [retTab, setRetTab] = useState('ended');
  const [sheet, setSheet] = useState(null); // { kind, key, name, phone, tag, why, rows, msg }

  const data = useMemo(() => buildCareData(members, sessions, trials, closedDays, careLog),
    [members, sessions, trials, closedDays, careLog]);

  const writeLog = async (key, patch, msg) => {
    const next = { ...(careLog || {}), [key]: { ...((careLog || {})[key] || {}), ...patch } };
    setCareLog(next);
    await saveKey(K.careLog, next);
    if (msg) toast && toast(msg);
  };

  const TAG = {
    risk: { label: '이탈 위험', bg: '#B85450', fg: '#FFF' },
    golden: { label: '재등록 시기', bg: '#F2D99A', fg: '#4A3A10' },
    rhythm: { label: '리듬 수련', bg: '#DCE7DC', fg: theme.accent },
    ended: { label: '재등록 안 함', bg: theme.cardAlt2, fg: theme.inkSoft },
    trial: { label: '체험만 함', bg: theme.cardAlt2, fg: theme.inkSoft },
  };
  const Tag = ({ k }) => (
    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded" style={{ backgroundColor: TAG[k].bg, color: TAG[k].fg }}>{TAG[k].label}</span>
  );

  const openMember = (kind, a) => {
    const rows = kind === 'ended'
      ? [['끝난 수강권', `${a.lastPass.type || ''} · ${a.endDate.slice(5).replace('-', '/')} 종료`], ['등록 횟수', `${a.passCount}번`], ['마지막 수업', a.last ? `${a.last.slice(5).replace('-', '/')} (${a.daysSince}일 전)` : '-'], ['연락', `${a.log.count || 0} / ${RET_STEPS.length}회`]]
      : [['최근 60일 수업', `${a.recent60}회 (그 전 ${a.prev60}회)`], ['마지막 수업', a.last ? `${a.last.slice(5).replace('-', '/')} (${a.daysSince}일 전)` : '아직 없음'], ['남은 회차 · 만료', `${a.left}회 · ${a.pass.expiryDate.slice(5).replace('-', '/')} (D-${a.dLeft})`], ['노쇼 · 당일취소', `${a.noShow}회 · ${a.sameDay}회`], ['걸린 선수금', careWon(a.prepaid)]];
    if (kind === 'rhythm' && a.rhythm) rows.unshift(['리듬 수련', a.rhythm.message || '']);
    const why = kind === 'risk' ? `${a.since}일째 수업이 없어요. 바쁜 건지, 몸이 불편한 건지, 시간대가 안 맞는 건지에 따라 연락 방법이 달라져요.`
      : kind === 'golden' ? `남은 회차 ${a.left}회, 만료 D-${a.dLeft}예요. ${a.passCount <= 1 ? '첫 수강권이라 재등록 안내를 놓치면 가장 많이 떠나는 구간이에요.' : '다음 수강권을 미리 이야기하기 좋은 때예요.'}`
      : kind === 'rhythm' ? '리듬 수련 중에 결석이 생겼어요. 이번 주 월요일 소그룹에 오시면 메꿈으로 인정돼요.'
      : `수강권이 끝난 지 ${a.endedDays}일 됐어요.`;
    setSheet({ kind, key: `m:${a.m.id}`, name: a.m.name, phone: a.m.phone, why, rows, msg: careDraft(kind, a), consent: !!a.log.consent });
  };
  const openTrial = (x) => {
    const t = x.t;
    setSheet({ kind: 'trial', key: x.key, name: t.name, phone: t.phone, consent: !!x.log.consent,
      why: `체험한 지 ${x.daysSince}일 됐어요.${t.painPoints ? ` 체험 때 ${t.painPoints}을(를) 말씀하셨어요.` : ''}`,
      rows: [['체험일', `${t.date.slice(5).replace('-', '/')} ${t.time || ''}`], ['유입', t.source || '-'], ['경험', t.experience || '-'], ['불편 부위', t.painPoints || '-'], ['연락', `${x.log.count || 0} / ${TRIAL_STEPS.length}회`]],
      msg: careDraft('trial', x) });
  };

  const segBtn = (k, label) => (
    <button key={k} role="tab" aria-selected={view === k} onClick={() => setView(k)}
      className="h-9 rounded-lg text-[12.5px]"
      style={view === k ? { backgroundColor: theme.card, color: theme.ink, fontWeight: 700 } : { backgroundColor: 'transparent', color: theme.inkSoft }}>
      {label}
    </button>
  );

  const Card = ({ children, onClick }) => (
    <button onClick={onClick} className="w-full text-left rounded-2xl p-3.5 space-y-2"
      style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}` }}>{children}</button>
  );

  const stageDefs = [
    { k: 'first', label: '첫 수강권', desc: '첫 등록 · 이탈이 가장 많은 구간', dot: theme.cardAlt2, fg: theme.ink, n: '1' },
    { k: 'stable', label: '안정', desc: '두 번째 이상 · 꾸준히 출석', dot: '#DCE7DC', fg: theme.accent, n: '2' },
    { k: 'caution', label: '주의', desc: `${CARE_CAUTION_DAYS}일 넘게 수업 없음`, dot: '#EFE6D2', fg: '#5E5030', n: '3' },
    { k: 'golden', label: '재등록 골든타임', desc: `남은 ${CARE_GOLDEN_LEFT}회 이하 · 만료 ${CARE_GOLDEN_DAYS}일 이내`, dot: '#F2D99A', fg: '#4A3A10', n: '4' },
    { k: 'risk', label: '이탈 위험', desc: `${CARE_RISK_DAYS}일 넘게 수업 없음`, dot: '#F3DAD5', fg: '#B85450', n: '!' },
  ];
  const totalPrepaid = data.active.reduce((s, a) => s + a.prepaid, 0);
  const atRisk = data.active.filter(a => a.stage === 'risk' || a.stage === 'golden').reduce((s, a) => s + a.prepaid, 0);

  return (
    <div className="px-4 pt-4 pb-24 space-y-3">
      <div role="tablist" aria-label="관리 보기" className="grid grid-cols-3 gap-1 p-1 rounded-xl" style={{ backgroundColor: theme.cardAlt2 }}>
        {segBtn('today', '오늘 챙길')}
        {segBtn('stages', '회원 단계')}
        {segBtn('returning', '다녀간 회원')}
      </div>

      {view === 'today' && (
        <>
          <div className="rounded-2xl p-4 space-y-1.5" style={{ backgroundColor: theme.accent, color: '#FFF' }}>
            <div className="text-[12px]" style={{ opacity: 0.85 }}>오늘 아침 · 회원 챙기기</div>
            <div className="text-[22px] font-bold" style={{ fontFamily: theme.serif }}>오늘 연락할 회원 {data.todayList.length}명</div>
            <div className="text-[11.5px]" style={{ opacity: 0.85 }}>
              이탈 위험 {data.active.filter(a => a.stage === 'risk').length}명 · 재등록 시기 {data.active.filter(a => a.stage === 'golden').length}명 · 걸린 선수금 {careWon(atRisk)}
            </div>
          </div>
          {data.todayList.length === 0 ? (
            <div className="text-center py-10 text-[13px] leading-relaxed" style={{ color: theme.inkSoft }}>
              오늘 챙길 회원이 없어요.<br />연락한 회원은 {CARE_RECONTACT_DAYS}일 동안 다시 뜨지 않아요.
            </div>
          ) : data.todayList.map(({ kind, a }) => (
            <Card key={a.m.id} onClick={() => openMember(kind, a)}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5"><Tag k={kind} /><b className="text-[14px]" style={{ color: theme.ink }}>{a.m.name}</b></div>
                <span className="text-[11px]" style={{ color: theme.inkSoft }}>
                  {kind === 'golden' ? `만료 D-${a.dLeft}` : kind === 'rhythm' && a.rhythm ? `도전 ${a.rhythm.attendedDays} / ${a.rhythm.requiredDays}회` : `선수금 ${careWon(a.prepaid)}`}
                </span>
              </div>
              <div className="text-[14px] font-bold" style={{ color: theme.ink }}>
                {kind === 'risk' ? `${a.since}일째 수업 없음` : kind === 'golden' ? `남은 ${a.left}회 · 다음 수강권 상담할 때` : '결석 · 월요일반으로 메꿈 가능'}
              </div>
              <div className="grid grid-cols-4 gap-1 rounded-xl py-2 text-center" style={{ backgroundColor: theme.bg }}>
                {[['최근 60일', `${a.recent60}회`], ['마지막 수업', a.last ? `${a.daysSince}일 전` : '-'], ['남은 회차', `${a.left}회`], ['당일취소', `${a.sameDay}회`]].map(([k, v]) => (
                  <div key={k}><div className="text-[10px]" style={{ color: theme.inkSoft }}>{k}</div><b className="text-[13px]" style={{ color: theme.ink }}>{v}</b></div>
                ))}
              </div>
            </Card>
          ))}
          {data.todayTotal > data.todayList.length && (
            <div className="text-[11px] text-center" style={{ color: theme.inkSoft }}>그 밖에 {data.todayTotal - data.todayList.length}명은 내일 이어서 보여드려요</div>
          )}
        </>
      )}

      {view === 'stages' && (
        <>
          <div className="rounded-2xl p-4 grid grid-cols-2 gap-2" style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}` }}>
            <div><div className="text-[11px]" style={{ color: theme.inkSoft }}>미사용 선수금</div><b className="text-[18px]" style={{ color: theme.accent }}>{totalPrepaid.toLocaleString()}원</b></div>
            <div><div className="text-[11px]" style={{ color: theme.inkSoft }}>위험·재등록에 걸린 돈</div><b className="text-[18px]" style={{ color: '#B85450' }}>{atRisk.toLocaleString()}원</b></div>
            <div className="col-span-2 text-[10.5px]" style={{ color: theme.inkSoft }}>관리 중인 회원 {data.active.length}명 · 남은 회차 × 회당 단가로 계산</div>
          </div>
          {stageDefs.map(st => {
            const people = data.active.filter(a => a.stage === st.k);
            const money = people.reduce((s, a) => s + a.prepaid, 0);
            const open = openStage === st.k;
            return (
              <div key={st.k} className="rounded-2xl overflow-hidden" style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}` }}>
                <button onClick={() => setOpenStage(open ? null : st.k)} aria-expanded={open} className="w-full flex items-center gap-3 px-3.5 py-3 text-left">
                  <span className="w-7 h-7 rounded-full flex items-center justify-center text-[12px] font-bold flex-none" style={{ backgroundColor: st.dot, color: st.fg }}>{st.n}</span>
                  <span className="flex-1"><b className="block text-[14px]" style={{ color: theme.ink }}>{st.label}</b><span className="text-[11px]" style={{ color: theme.inkSoft }}>{st.desc}</span></span>
                  <span className="text-right"><b className="block text-[15px]" style={{ color: theme.ink }}>{people.length}명</b><span className="text-[10.5px]" style={{ color: theme.inkSoft }}>{careWon(money)}</span></span>
                </button>
                {open && (
                  <div className="px-3.5 pb-3 space-y-1.5">
                    {people.length === 0 ? <div className="text-[11.5px] py-1" style={{ color: theme.inkSoft }}>해당 회원이 없어요</div>
                      : people.sort((x, y) => (y.since || 0) - (x.since || 0)).map(a => (
                        <button key={a.m.id} onClick={() => openMember(st.k === 'risk' ? 'risk' : 'golden', a)}
                          className="w-full flex justify-between rounded-lg px-3 py-2 text-[12px]" style={{ backgroundColor: theme.bg, color: theme.ink }}>
                          <b>{a.m.name}</b>
                          <span style={{ color: theme.inkSoft }}>{st.k === 'risk' || st.k === 'caution' ? `${a.since}일째 수업 없음` : `남은 ${a.left}회 · D-${a.dLeft}`}</span>
                        </button>
                      ))}
                  </div>
                )}
              </div>
            );
          })}
        </>
      )}

      {view === 'returning' && (
        <>
          <div className="grid grid-cols-2 gap-1.5">
            {[['ended', `재등록 안 함 · ${data.retDue.length}`], ['trial', `체험만 함 · ${data.trialDue.length}`]].map(([k, label]) => (
              <button key={k} onClick={() => setRetTab(k)} className="h-10 rounded-lg text-[12.5px]"
                style={retTab === k ? { backgroundColor: theme.accent, color: '#FFF', fontWeight: 700 } : { backgroundColor: theme.card, color: theme.inkSoft, border: `1px solid ${theme.line}` }}>
                {label}
              </button>
            ))}
          </div>
          <div className="text-[11px] px-1" style={{ color: theme.inkSoft }}>
            {retTab === 'ended' ? '끝난 직후 · 1개월 · 3개월에 연락할 차례로 떠요. 3번 연락하면 쉬어요.' : '체험 다음 날 · 1주 · 1개월에 연락할 차례로 떠요. 3번 연락하면 쉬어요.'}
          </div>
          {(retTab === 'ended' ? data.retDue : data.trialDue).length === 0 && (
            <div className="text-center py-8 text-[13px]" style={{ color: theme.inkSoft }}>지금 연락할 차례인 분이 없어요</div>
          )}
          {retTab === 'ended' && data.retDue.map(e => (
            <Card key={e.m.id} onClick={() => openMember('ended', e)}>
              <div className="flex items-center justify-between"><b className="text-[14px]" style={{ color: theme.ink }}>{e.m.name}</b>
                <span className="text-[10.5px] font-bold px-1.5 py-0.5 rounded" style={e.log.consent ? { backgroundColor: '#DCE7DC', color: theme.accent } : { backgroundColor: '#F2E4BF', color: '#6B5320' }}>{e.log.consent ? '소식 수신 동의' : '동의 없음 · 안부만'}</span></div>
              <div className="text-[12.5px]" style={{ color: theme.inkSoft }}>{e.lastPass.type || '수강권'} 끝난 지 {e.endedDays}일 · 총 {e.passCount}번 등록</div>
              <div className="flex justify-between text-[11px]" style={{ color: theme.inkMute }}><span>{e.log.lastContact ? `마지막 연락 ${e.log.lastContact.slice(5).replace('-', '/')}` : '아직 연락 안 함'}</span><span>연락 {e.log.count || 0} / {RET_STEPS.length}회</span></div>
            </Card>
          ))}
          {retTab === 'trial' && data.trialDue.map(x => (
            <Card key={x.key} onClick={() => openTrial(x)}>
              <div className="flex items-center justify-between"><b className="text-[14px]" style={{ color: theme.ink }}>{x.t.name}</b>
                <span className="text-[10.5px] font-bold px-1.5 py-0.5 rounded" style={x.log.consent ? { backgroundColor: '#DCE7DC', color: theme.accent } : { backgroundColor: '#F2E4BF', color: '#6B5320' }}>{x.log.consent ? '소식 수신 동의' : '동의 없음 · 안부만'}</span></div>
              <div className="text-[12.5px]" style={{ color: theme.inkSoft }}>체험 {x.daysSince}일 전{x.t.painPoints ? ` · ${x.t.painPoints}` : ''}{x.t.source ? ` · ${x.t.source}` : ''}</div>
              <div className="flex justify-between text-[11px]" style={{ color: theme.inkMute }}><span>{x.log.lastContact ? `마지막 연락 ${x.log.lastContact.slice(5).replace('-', '/')}` : '아직 연락 안 함'}</span><span>연락 {x.log.count || 0} / {TRIAL_STEPS.length}회</span></div>
            </Card>
          ))}
          {data.resting.length > 0 && (
            <div className="rounded-xl px-3.5 py-2.5 text-[12px]" style={{ backgroundColor: theme.cardAlt, color: theme.inkSoft }}>
              쉬는 중 {data.resting.length}명 · 3번 연락에 답이 없어 목록에서 쉬고 있어요
            </div>
          )}
        </>
      )}

      {sheet && (
        <div className="fixed inset-0 z-50 flex items-end" style={{ backgroundColor: 'rgba(40,42,36,0.55)' }} onClick={() => setSheet(null)}>
          <div className="w-full max-w-md mx-auto rounded-t-3xl p-4 pb-6 space-y-3 overflow-y-auto" style={{ backgroundColor: theme.bg, maxHeight: '92vh' }} onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div className="space-y-1"><Tag k={sheet.kind} /><div className="text-[20px] font-bold" style={{ fontFamily: theme.serif, color: theme.ink }}>{sheet.name}</div></div>
              <button aria-label="닫기" onClick={() => setSheet(null)} className="w-11 h-11 flex items-center justify-center" style={{ color: theme.inkSoft }}><X size={18} /></button>
            </div>
            <div className="text-[13px] leading-relaxed" style={{ color: theme.inkSoft }}>{sheet.why}</div>
            <div className="rounded-xl px-3.5" style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}` }}>
              {sheet.rows.map(([k, v], i) => (
                <div key={k} className="flex justify-between py-2 text-[12.5px]" style={{ borderTop: i ? `1px solid ${theme.lineLight || theme.line}` : 'none' }}>
                  <span style={{ color: theme.inkSoft }}>{k}</span><b style={{ color: theme.ink }}>{v}</b>
                </div>
              ))}
            </div>
            {(sheet.kind === 'ended' || sheet.kind === 'trial') && (
              <label className="flex items-center gap-2 text-[12px]" style={{ color: theme.ink }}>
                <input type="checkbox" checked={sheet.consent} onChange={async (e) => {
                  const v = e.target.checked;
                  setSheet({ ...sheet, consent: v });
                  await writeLog(sheet.key, { consent: v });
                }} />
                소식·이벤트 문자 수신 동의 받음 <span style={{ color: theme.inkMute }}>(할인 안내는 동의한 분께만, 앞에 (광고) 표시)</span>
              </label>
            )}
            <div className="space-y-1.5">
              <label htmlFor="care-msg" className="text-[13px] font-bold" style={{ color: theme.ink }}>보낼 문구 <span className="text-[11px] font-normal" style={{ color: theme.inkSoft }}>· 고쳐 쓸 수 있어요</span></label>
              <textarea id="care-msg" value={sheet.msg} onChange={e => setSheet({ ...sheet, msg: e.target.value })} rows={6}
                className="w-full px-3 py-2.5 rounded-xl text-[13px] leading-relaxed" style={{ border: `1px solid ${theme.line}`, backgroundColor: theme.card, resize: 'none' }} />
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <button onClick={async () => { try { await navigator.clipboard.writeText(sheet.msg); toast && toast('✓ 문구를 복사했어요'); } catch (e) { toast && toast('복사가 안 돼요. 길게 눌러 복사해 주세요'); } }}
                className="h-11 rounded-xl text-[12.5px] font-bold" style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}`, color: theme.ink }}>문구 복사</button>
              <button onClick={() => sheet.phone && onSendSMS && onSendSMS({ phone: sheet.phone, name: sheet.name, template: sheet.msg })} disabled={!sheet.phone}
                className="h-11 rounded-xl text-[12.5px] font-bold" style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}`, color: theme.ink, opacity: sheet.phone ? 1 : 0.4 }}>문자 보내기</button>
              <a href={sheet.phone ? `tel:${sheet.phone.replace(/\D/g, '')}` : undefined}
                className="h-11 rounded-xl text-[12.5px] font-bold flex items-center justify-center" style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}`, color: theme.ink, opacity: sheet.phone ? 1 : 0.4 }}>전화 걸기</a>
            </div>
            <button onClick={async () => {
              const cur = (careLog || {})[sheet.key] || {};
              const key = sheet.key;
              setSheet(null);
              await writeLog(key, { count: (cur.count || 0) + 1, lastContact: toYMD(new Date()), snoozeUntil: null }, '✓ 연락 완료로 표시했어요');
            }} className="w-full h-12 rounded-xl text-[14px] font-bold" style={{ backgroundColor: theme.accent, color: '#FFF' }}>연락했어요</button>
            <button onClick={async () => {
              const key = sheet.key;
              setSheet(null);
              await writeLog(key, { snoozeUntil: toYMD(addDays(new Date(), 3)) }, '3일 뒤에 다시 보여드릴게요');
            }} className="w-full h-10 text-[12.5px]" style={{ color: theme.inkSoft }}>3일 뒤에 다시 보기</button>
          </div>
        </div>
      )}
    </div>
  );
}

function StatsView({ members, trials, sessions, closedDays = [], feeRates, setMembers, setSessions, toast }) {
  const now = new Date();
  const [monthOffset, setMonthOffset] = useState(0);

  const targetMonth = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const targetYM = `${targetMonth.getFullYear()}-${pad(targetMonth.getMonth() + 1)}`;

  const stats = useMemo(() => {
    let revenue = 0, count = 0, refundTotal = 0;
    let netRevenue = 0;  // 카드 수수료 차감 후 실수령
    let totalFee = 0;    // 카드 수수료 합계
    const byCat = { group: 0, private: 0, trial: 0, other: 0 };
    const byMethod = { 카드: 0, 지역화폐: 0, 계좌이체: 0, 현금: 0, 기타: 0 };
    const payments = []; // 이번달 결제 목록
    
    // 결제수단별 수수료율 (설정에서 변경 가능)
    // 카드사별 실측치: 현대 2.27%, 우리/국민 2.30%, 신한 2.15%, 경기지역화폐 1.51%
    const DEFAULT_FR = { 카드: 0.005, 신한카드: 0.005, 체크카드: 0.0025, 지역화폐: 0.005, 계좌이체: 0, 현금: 0 };
    const MEASURED_FR = {
      현대카드: 0.0227,
      우리카드: 0.0230,
      국민카드: 0.0230,
      신한카드: 0.0215,
      삼성카드: 0.0215, // 미실측, 신한카드 유사 추정
      하나카드: 0.0215,
      롯데카드: 0.0215,
      bc카드:   0.0215,
      농협카드: 0.0215,
      카드:     0.0215, // 기타 카드
      체크카드: 0.0150, // 체크 추정
      지역화폐: 0.0151, // 경기지역화폐 실측
      경기지역화폐: 0.0151,
      계좌이체: 0,
      현금: 0,
    };
    const savedFR = feeRates || {};
    // savedFR에 커스텀 설정이 있으면 우선, 없으면 실측치, 그것도 없으면 기본값
    const FEE_RATE = { ...MEASURED_FR, ...savedFR };
    
    members.forEach(m => {
      (m.passes || []).forEach(p => {
        if (p.paymentDate && p.paymentDate.startsWith(targetYM) && p.price > 0) {
          revenue += p.price; count++;
          const cat = p.category || 'other';
          byCat[cat] = (byCat[cat] || 0) + p.price;
          
          // 카드사명 기반 수수료율 결정
          const method = p.paymentMethod || '';
          const methodLow = method.toLowerCase();
          let feeRate = 0;
          const cardNames = ['현대카드','우리카드','국민카드','신한카드','삼성카드','하나카드','롯데카드','bc카드','농협카드'];
          const matchedCard = cardNames.find(c => method.includes(c.replace('카드','')) || methodLow.includes(c));
          
          if (method.includes('지역화폐') || method.includes('지역화')) {
            feeRate = FEE_RATE.지역화폐 || FEE_RATE.경기지역화폐 || 0.0151;
            byMethod.지역화폐 += p.price;
          } else if (matchedCard) {
            feeRate = FEE_RATE[matchedCard] || FEE_RATE.카드 || 0.0215;
            byMethod.카드 += p.price;
          } else if (method.includes('카드')) {
            feeRate = FEE_RATE.카드 || 0.0215;
            byMethod.카드 += p.price;
          } else if (method.includes('계좌') || method.includes('이체')) {
            byMethod.계좌이체 += p.price;
          } else if (method.includes('현금')) {
            byMethod.현금 += p.price;
          } else {
            byMethod.기타 += p.price;
          }
          const fee = Math.round(p.price * feeRate);
          totalFee += fee;
          netRevenue += (p.price - fee);

          // 이번달 결제 목록 수집
          payments.push({
            name: m.name,
            type: p.type || '',
            date: p.paymentDate,
            price: p.price,
            method: method || '미입력',
            rhythmBonus: p.rhythmBonus || 0,
            reviewBonus: p.reviewEventBonus || 0,
            mayBonus: p.mayEventBonus || 0,
          });
        }
      });
      (m.refunds || []).forEach(r => {
        if (r.date?.startsWith(targetYM)) refundTotal += r.amount;
      });
    });

    const monthTrials = trials.filter(t => (t.date || t.createdAt || '').startsWith(targetYM));
    const converted = monthTrials.filter(t => t.status === '회원전환').length;
    const conversionRate = monthTrials.length > 0 ? Math.round(converted / monthTrials.length * 100) : 0;
    
    // 체험 수익: 미전환 + 입금완료 = 체험비
    const trialPaidCount = monthTrials.filter(t => 
      t.status !== '회원전환' && t.paid === true
    ).length;
    const trialRevenue = trialPaidCount * TRIAL_FEE;
    revenue += trialRevenue;
    netRevenue += trialRevenue; // 체험비는 보통 계좌이체라 수수료 X
    byCat.trial = (byCat.trial || 0) + trialRevenue;
    count += trialPaidCount;

    return { 
      revenue, count, refundTotal, 
      net: revenue - refundTotal, 
      netRevenue: netRevenue - refundTotal,
      totalFee,
      byCat, byMethod,
      payments: payments.sort((a,b) => a.date.localeCompare(b.date)),
      trialTotal: monthTrials.length, converted, conversionRate, trialRevenue 
    };
  }, [members, trials, targetYM]);

  // 수업 통계
  const classStats = useMemo(() => {
    if (!sessions) return { total: 0, group: 0, private: 0, weekAvg: 0, weeks: 0, byTime: [] };
    let total = 0, group = 0, privateClass = 0;
    const todayStr = toYMD(new Date());
    
    const byTimeMap = {};
    const memberMap = {};
    members.forEach(m => { memberMap[m.id] = m; });
    
    // 체험자 매칭용
    const trialByName = {};
    (trials || []).forEach(t => {
      if (t.name) trialByName[t.name] = t;
    });
    
    Object.entries(sessions).forEach(([key, s]) => {
      if (!s?.date?.startsWith(targetYM)) return;
      if (s.date > todayStr) return;
      
      const charged = statsChargedParts(s);
      if (charged.length === 0) return;
      total++;
      const hasPrivate = s.participants?.some(p => p.classType === '개인');
      if (hasPrivate) privateClass++;
      else group++;
      
      const time = s.time || '기타';
      if (!byTimeMap[time]) byTimeMap[time] = { count: 0, revenue: 0, attendees: 0, group: 0, private: 0 };
      byTimeMap[time].count++;
      if (hasPrivate) byTimeMap[time].private++;
      else byTimeMap[time].group++;
      
      // 그 수업의 수익: 회원 회당 단가 + (체험자 미전환&입금완료만 1만원)
      charged.forEach(p => {
        if (p.isTrial) {
          const trial = trialByName[p.memberName];
          if (trial?.status === '회원전환') return; // 무료 체험
          if (trial?.paid === true) {
            byTimeMap[time].revenue += TRIAL_FEE;
            byTimeMap[time].attendees++;
          }
          return;
        }
        const member = memberMap[p.memberId];
        if (!member) return;
        const pass = (member.passes || []).find(x => x.id === p.passId);
        const perSession = passUnitPrice(pass);
        if (!perSession) return;
        byTimeMap[time].revenue += perSession;
        byTimeMap[time].attendees++;
      });
    });
    
    const byTime = Object.entries(byTimeMap)
      .map(([time, v]) => ({
        time,
        count: v.count,
        revenue: v.revenue,
        attendees: v.attendees,
        avgPerClass: v.count > 0 ? Math.round(v.revenue / v.count) : 0,
        avgAttendees: v.count > 0 ? (v.attendees / v.count).toFixed(1) : 0,
        group: v.group, private: v.private,
      }))
      .sort((a, b) => a.time.localeCompare(b.time));
    
    const monthStart = new Date(targetMonth);
    const monthEnd = new Date(targetMonth.getFullYear(), targetMonth.getMonth() + 1, 0);
    const isCurrentMonth = monthOffset === 0;
    const lastDay = isCurrentMonth ? new Date() : monthEnd;
    const daysElapsed = Math.ceil((lastDay - monthStart) / (1000*60*60*24)) + 1;
    const weeks = Math.max(1, Math.ceil(daysElapsed / 7));
    const weekAvg = (total / weeks).toFixed(1);
    
    return { total, group, private: privateClass, weekAvg, weeks, byTime };
  }, [sessions, members, trials, targetYM, monthOffset, targetMonth]);
  
  // 출석률 통계
  const attendanceStats = useMemo(() => {
    if (!sessions) return { total: 0, attend: 0, cancel: 0, noShow: 0, attendRate: 0 };
    let attend = 0, cancel = 0, noShow = 0;
    const todayStr = toYMD(new Date());
    Object.values(sessions).forEach(s => {
      if (!s?.date?.startsWith(targetYM)) return;
      if (s.date > todayStr) return; // 미래 제외
      (s.participants || []).forEach(p => {
        if (p.isTrial) return; // 체험자 제외 (회원만)
        // status 또는 cancelled 필드 보고 분류
        if (p.status === 'no_show' || p.cancelled === 'no_show') {
          noShow++;
        } else if (p.status === 'cancelled_advance' || p.status === 'cancelled_sameday' || p.status === 'cancelled_by_teacher' || p.cancelled) {
          cancel++;
        } else if (p.status === 'reserved') {
          // 미래 예약 — 제외
        } else {
          attend++; // 출석 (default)
        }
      });
    });
    const total = attend + cancel + noShow;
    const attendRate = total > 0 ? Math.round(attend / total * 100) : 0;
    const cancelRate = total > 0 ? Math.round(cancel / total * 100) : 0;
    const noShowRate = total > 0 ? Math.round(noShow / total * 100) : 0;
    return { total, attend, cancel, noShow, attendRate, cancelRate, noShowRate };
  }, [sessions, targetYM]);

  const activeMembers = members.filter(m => activePass(m)).length;
  
  const [expanded, setExpanded] = useState(null);
  
  // 수익 인사이트
  const revenueInsight = useMemo(() => {
    // 전월 수익
    const prevMonth = new Date(targetMonth.getFullYear(), targetMonth.getMonth() - 1, 1);
    const prevYM = `${prevMonth.getFullYear()}-${pad(prevMonth.getMonth() + 1)}`;
    let prevRevenue = 0;
    members.forEach(m => {
      (m.passes || []).forEach(p => {
        if (p.paymentDate?.startsWith(prevYM) && p.price > 0) prevRevenue += p.price;
      });
    });
    const prevTrials = trials.filter(t => (t.date || t.createdAt || '').startsWith(prevYM) && t.status !== '회원전환' && t.paid === true);
    prevRevenue += prevTrials.length * TRIAL_FEE;
    
    const prevMonthDelta = prevRevenue > 0 ? Math.round(((stats.revenue - prevRevenue) / prevRevenue) * 100) : null;
    const avgPerMember = activeMembers > 0 ? Math.round(stats.revenue / activeMembers / 1000) * 1000 : 0;
    
    // 시작예정 수강권 (다음달 예상)
    const nextMonth = new Date(targetMonth.getFullYear(), targetMonth.getMonth() + 1, 1);
    const nextYM = `${nextMonth.getFullYear()}-${pad(nextMonth.getMonth() + 1)}`;
    let expectedNextMonth = 0;
    let expectedCount = 0;
    members.forEach(m => {
      (m.passes || []).forEach(p => {
        if (p.startDate?.startsWith(nextYM) && p.price > 0 && !p.archived) {
          expectedNextMonth += p.price;
          expectedCount++;
        }
      });
    });
    
    const trialPaidCount = trials.filter(t => 
      (t.date || t.createdAt || '').startsWith(targetYM) && t.status !== '회원전환' && t.paid === true
    ).length;
    
    return {
      prevMonthDelta,
      prevMonthRevenue: prevRevenue,
      prevMonthLabel: `${prevMonth.getMonth() + 1}월`,
      avgPerMember,
      expectedNextMonth,
      expectedCount,
      trialPaidCount,
    };
  }, [members, trials, targetYM, targetMonth, stats.revenue, activeMembers]);
  
  // 회원 인사이트
  const memberInsight = useMemo(() => {
    const todayStr = toYMD(new Date());
    
    // 재등록률: 만료 회원 중 새 수강권 등록한 비율
    let expiredCount = 0, reEnrolledCount = 0;
    members.forEach(m => {
      const passes = m.passes || [];
      const expiredPasses = passes.filter(p => p.expiryDate && p.expiryDate < todayStr && !p.archived);
      if (expiredPasses.length === 0) return;
      expiredCount++;
      // 만료 후 새 수강권이 있으면 재등록
      const lastExpiry = expiredPasses.reduce((max, p) => p.expiryDate > max ? p.expiryDate : max, '');
      const hasNewer = passes.some(p => p.startDate >= lastExpiry && p.startDate <= todayStr && !p.archived && !expiredPasses.includes(p));
      if (hasNewer || activePass(m)) reEnrolledCount++;
    });
    const reEnrollRate = expiredCount > 0 ? Math.round((reEnrolledCount / expiredCount) * 100) : 0;
    
    // 회원별 출석률 + 도전중
    const memberAtt = {};
    Object.values(sessions || {}).forEach(s => {
      if (s.date >= todayStr) return; // 오늘 포함 미래는 카운트 X
      (s.participants || []).forEach(p => {
        if (!p.memberId || p.isTrial) return;
        // status가 명시적이지 않으면 옛 데이터 → sessionNumber 있으면 출석으로 본다
        const status = p.status;
        const isReserved = status === 'reserved' || status === '예약확정';
        if (isReserved) return; // 예약만 잡힌 건 카운트 X
        
        const isCancelledOrNoShow = p.cancelled 
          || status === 'cancelled_advance' 
          || status === 'cancelled_sameday' 
          || status === 'no_show';
        const isAttended = !isCancelledOrNoShow && (p.sessionNumber || status === 'attended' || status === '출석');
        
        // 진짜 결과가 나온 것만 (출석/취소/노쇼) total 카운트
        if (!isAttended && !isCancelledOrNoShow) return;
        
        if (!memberAtt[p.memberId]) memberAtt[p.memberId] = { attend: 0, total: 0, lastDate: '' };
        memberAtt[p.memberId].total++;
        if (isAttended) {
          memberAtt[p.memberId].attend++;
          if (s.date > memberAtt[p.memberId].lastDate) memberAtt[p.memberId].lastDate = s.date;
        }
      });
    });
    
    const consistent = [];
    const needAttention = [];
    let challengingCount = 0;
    
    members.forEach(m => {
      const pass = activePass(m);
      if (!pass) return;
      const att = memberAtt[m.id] || { attend: 0, total: 0, lastDate: '' };
      const attRate = att.total > 0 ? Math.round((att.attend / att.total) * 100) : 0;
      const rs = rhythmStatus(pass, closedDays, getCancelledDatesForPass(sessions, m.id, pass.id), m.fixedSlots, getGroupAttendDates(sessions, m.id));
      
      if (rs?.challenging) challengingCount++;
      
      // 꾸준한 회원: 출석률 80%+ 또는 리듬 도전중/대상자
      // 단, 실제 출석 1회 이상이어야 함
      if (rs?.achieved) {
        consistent.push({ id: m.id, name: m.name, badge: '🏆', note: rs.message || '대상자' });
      } else if (rs?.challenging && att.attend >= 1) {
        consistent.push({ id: m.id, name: m.name, badge: '🌿', note: `출석 ${pass.usedSessions}/${pass.totalSessions}회` });
      } else if (attRate >= 80 && att.total >= 3 && att.attend >= 3) {
        consistent.push({ id: m.id, name: m.name, badge: '', note: `출석 ${pass.usedSessions}/${pass.totalSessions}회 · ${attRate}%` });
      }
      
      // 관심 필요: 만료 임박 (D-7 이내) 또는 2주+ 미참석
      const ps = passStatus(pass);
      if (ps && !ps.notStarted && ps.daysLeft !== undefined && ps.daysLeft <= 7 && ps.daysLeft >= 0) {
        needAttention.push({ id: m.id, name: m.name, note: `만료 임박 D-${ps.daysLeft} · 마지막 ${att.lastDate || '없음'}` });
      } else if (att.lastDate) {
        const daysAgo = Math.floor((new Date(todayStr) - new Date(att.lastDate)) / (1000*60*60*24));
        if (daysAgo >= 14) {
          needAttention.push({ id: m.id, name: m.name, note: `${daysAgo}일 미방문 · 마지막 ${att.lastDate}` });
        }
      }
    });
    
    // 정렬 + 상위 N개만
    consistent.sort((a, b) => (b.badge === '🏆' ? 1 : 0) - (a.badge === '🏆' ? 1 : 0));
    
    return {
      reEnrollRate,
      expiredCount,
      reEnrolledCount,
      consistent: consistent.slice(0, 5),
      needAttention: needAttention.slice(0, 5),
      challengingCount,
    };
  }, [members, sessions]);
  
  // 신규 유입 경로
  const sourceStats = useMemo(() => {
    const monthTrials = trials.filter(t => (t.date || t.createdAt || '').startsWith(targetYM));
    const sources = {};
    monthTrials.forEach(t => {
      const src = t.source || '기타';
      if (!sources[src]) sources[src] = { source: src, count: 0, converted: 0, icon: '·' };
      sources[src].count++;
      if (t.status === '회원전환') sources[src].converted++;
    });
    // 아이콘 매핑
    const iconMap = {
      '인스타': '📷',
      '인스타그램': '📷',
      '카카오채널': '💬',
      '카카오 채널': '💬',
      '카채널': '💬',
      '당근': '🥕',
      '지인소개': '🤝',
      '지인 소개': '🤝',
      '소개': '🤝',
    };
    return Object.values(sources).map(s => ({
      ...s,
      icon: iconMap[s.source] || '·',
      rate: s.count > 0 ? Math.round((s.converted / s.count) * 100) : 0,
    })).sort((a, b) => b.count - a.count);
  }, [trials, targetYM]);
  
  // 인기 시간대
  const timeSlotStats = useMemo(() => {
    if (!sessions) return [];
    const todayStr = toYMD(new Date());
    const memberMap = {};
    members.forEach(m => { memberMap[m.id] = m; });
    
    // 체험자 매칭용 - 이름으로 trials 찾기
    const trialByName = {};
    (trials || []).forEach(t => {
      if (t.name) trialByName[t.name] = t;
    });
    
    const slots = {};
    Object.values(sessions).forEach(s => {
      if (!s?.date?.startsWith(targetYM) || s.date > todayStr) return;
      const attendees = statsChargedParts(s);
      if (attendees.length === 0) return;
      if (!slots[s.time]) slots[s.time] = { time: s.time, count: 0, totalPpl: 0, totalRevenue: 0 };
      slots[s.time].count++;
      slots[s.time].totalPpl += attendees.length;
      // 수업당 수익:
      // - 회원: 회당 단가
      // - 체험자(미전환 + 입금완료): 1만원
      // - 체험자(회원전환): 0원 (무료 체험)
      attendees.forEach(p => {
        if (p.isTrial) {
          // 체험자 - trials에서 매칭
          const trial = trialByName[p.memberName];
          if (trial?.status === '회원전환') {
            // 회원 전환 → 무료 체험
            return;
          }
          if (trial?.paid === true) {
            // 미전환 + 입금완료 → 체험비
            slots[s.time].totalRevenue += TRIAL_FEE;
          }
          return;
        }
        const member = memberMap[p.memberId];
        if (!member) return;
        const pass = (member.passes || []).find(x => x.id === p.passId);
        const perSession = passUnitPrice(pass);
        if (!perSession) return;
        slots[s.time].totalRevenue += perSession;
      });
    });
    return Object.values(slots).map(s => ({
      ...s,
      avgPpl: s.count > 0 ? Math.round(s.totalPpl / s.count * 10) / 10 : 0,
      avgRevenue: s.count > 0 ? Math.round(s.totalRevenue / s.count) : 0,
    })).sort((a, b) => b.count - a.count);
  }, [sessions, members, trials, targetYM]);

  // 일별(날짜별) 수익 집계 — 캘린더 상세용. timeSlotStats와 같은 계산이지만 시간대가 아니라 날짜로 그룹핑
  const dailyStats = useMemo(() => {
    if (!sessions) return {};
    const todayStr = toYMD(new Date());
    const memberMap = {};
    members.forEach(m => { memberMap[m.id] = m; });
    const trialByName = {};
    (trials || []).forEach(t => { if (t.name) trialByName[t.name] = t; });

    const days = {}; // { '2026-08-04': { count, totalRevenue, sessions: [{time, count:1, ppl, revenue}] } }
    // ⭐ 폐강 처리된(date+time) 슬롯은 실제로 수업이 안 열린 거라 매출 계산에서 제외
    const closedSlotSet = new Set(
      (closedDays || []).filter(c => c?.date && c?.time).map(c => `${c.date}_${c.time}`)
    );
    Object.values(sessions).forEach(s => {
      if (!s?.date?.startsWith(targetYM) || s.date > todayStr) return;
      if (s.time && closedSlotSet.has(`${s.date}_${s.time}`)) return;
      const attendees = statsChargedParts(s);
      if (attendees.length === 0) return;
      let sessionRevenue = 0;
      const people = []; // 검수용: 회원별 수강권·단가
      const sessKey = `${s.date}_${s.time}`;
      attendees.forEach(p => {
        if (p.isTrial) {
          const trial = trialByName[p.memberName];
          let amt = 0;
          if (trial?.status !== '회원전환' && trial?.paid === true) amt = TRIAL_FEE;
          sessionRevenue += amt;
          people.push({ name: p.memberName || '체험', passType: trial?.status === '회원전환' ? '체험 (회원전환·무료)' : (trial?.paid ? '체험비' : '체험 (미입금)'), amount: amt });
          return;
        }
        const member = memberMap[p.memberId];
        const name = p.memberName || member?.name || '(이름 없음)';
        if (!member) { people.push({ name, passType: '회원 정보 없음', amount: 0 }); return; }
        const pass = (member.passes || []).find(x => x.id === p.passId);
        if (!pass || !pass.totalSessions) { people.push({ name, passType: '수강권 연결 안 됨 (차감 없음)', amount: 0, noPass: true }); return; }
        const perSession = passUnitPrice(pass);
        // 수업 종류 vs 차감된 수강권 종류가 다르면 표시
        const partCat = (s.category === 'private' || p.classType === '개인') ? 'private' : 'group';
        const mismatch = (pass.category === 'group' || pass.category === 'private') && pass.category !== partCat;
        sessionRevenue += perSession || 0;
        const chargeNote = p.status === 'no_show' ? ' · 노쇼(차감)' : p.status === 'cancelled_sameday' ? ' · 당일취소(차감)' : '';
        people.push({ name, passType: (pass.type || '') + chargeNote, amount: perSession || 0, mismatch, partCat, sessKey, memberId: member.id });
      });
      if (!days[s.date]) days[s.date] = { date: s.date, count: 0, totalRevenue: 0, sessions: [] };
      days[s.date].count += 1;
      days[s.date].totalRevenue += sessionRevenue;
      days[s.date].sessions.push({
        time: s.time,
        classType: s.classType || (attendees.some(p => p.classType === '개인') ? '개인' : '소그룹'),
        ppl: attendees.length,
        revenue: sessionRevenue,
        people,
      });
    });
    Object.values(days).forEach(d => d.sessions.sort((a, b) => a.time.localeCompare(b.time)));
    return days;
  }, [sessions, members, trials, targetYM]);
  const [dailyCalendarOpen, setDailyCalendarOpen] = useState(false);

  // 🔧 잘못된 수강권으로 차감된 기록 바로잡기
  //   (예: 소그룹 수업인데 개인레슨권에서 차감) → 맞는 종류 수강권으로 옮기거나, 없으면 차감 취소
  const fixMismatch = async (sessKey, memberId) => {
    if (!setMembers || !setSessions) return;
    const sess = sessions[sessKey];
    if (!sess) return;
    const date = sess.date || sessKey.slice(0, 10);
    const member = members.find(m => m.id === memberId);
    const part = (sess.participants || []).find(x => x.memberId === memberId);
    if (!member || !part) return;
    const oldPass = (member.passes || []).find(x => x.id === part.passId);
    const partCat = (sess.category === 'private' || part.classType === '개인') ? 'private' : 'group';
    const candidates = (member.passes || []).filter(pp =>
      pp.id !== oldPass?.id && !pp.archived && pp.category === partCat
      && pp.startDate && pp.expiryDate && pp.startDate <= date && pp.expiryDate >= date
    ).sort((a, b) => a.startDate.localeCompare(b.startDate));
    const hasRoom = pp => (pp.sessionDates || []).length < (pp.totalSessions || 0);
    const target = candidates.find(hasRoom) || candidates[0] || null;
    const catKr = partCat === 'private' ? '개인레슨' : '소그룹';
    const msg = target
      ? `${member.name}님 ${date} ${sess.time} 수업을\n「${oldPass?.type || '수강권'}」에서 빼고\n「${target.type}」으로 옮길까요?\n\n(${oldPass?.type || '기존 수강권'} 회차 1회 복구, ${target.type} 1회 차감)`
      : `${member.name}님은 ${date}에 쓸 수 있는 ${catKr} 수강권이 없어요.\n「${oldPass?.type || '수강권'}」 차감만 취소할까요?\n(출석 기록은 남고, 매출에서 빠져요)`;
    if (!confirm(msg)) return;

    const nextMembers = members.map(m => {
      if (m.id !== memberId) return m;
      return {
        ...m,
        passes: (m.passes || []).map(pp => {
          if (oldPass && pp.id === oldPass.id) {
            const dates = [...(pp.sessionDates || [])];
            const idx = dates.lastIndexOf(date);
            if (idx < 0) return pp;
            dates.splice(idx, 1);
            return { ...pp, sessionDates: dates, usedSessions: Math.max(0, (pp.usedSessions || 0) - 1) };
          }
          if (target && pp.id === target.id) {
            const dates = [...(pp.sessionDates || [])];
            if (dates.includes(date)) return pp;
            dates.push(date); dates.sort();
            return { ...pp, sessionDates: dates, usedSessions: Math.min(pp.totalSessions || 0, (pp.usedSessions || 0) + 1) };
          }
          return pp;
        }),
      };
    });
    const targetAfter = target && nextMembers.find(m => m.id === memberId).passes.find(pp => pp.id === target.id);
    const nextSessions = {
      ...sessions,
      [sessKey]: {
        ...sess,
        participants: sess.participants.map(x => {
          if (x.memberId !== memberId) return x;
          if (!target) { const { passId, sessionNumber, totalSessions, ...rest } = x; return rest; }
          const sorted = [...(targetAfter.sessionDates || [])].sort();
          return { ...x, passId: target.id, totalSessions: target.totalSessions, sessionNumber: sorted.indexOf(date) + 1 };
        }),
      },
    };
    setMembers(nextMembers);
    setSessions(nextSessions);
    await saveKey(K.members, nextMembers);
    await saveKey(K.sessions, nextSessions);
    toast && toast(target ? `${member.name}님 차감을 ${target.type}으로 옮겼어요` : `${member.name}님 차감을 취소했어요`);
  };
  const mismatchCount = Object.values(dailyStats).reduce((n, d) => n + d.sessions.reduce((k, x) => k + (x.people || []).filter(p => p.mismatch).length, 0), 0);

  return (
    <div className="px-3 pb-28 pt-2 space-y-3">
      {/* Month nav */}
      <div className="flex items-center justify-between">
        <button onClick={() => setMonthOffset(monthOffset - 1)} className="p-1.5 rounded-lg" style={{ color: theme.ink, backgroundColor: theme.cardAlt }}>
          <ChevronLeft size={16} />
        </button>
        <div className="text-center">
          <div className="text-[11px]" style={{ color: theme.inkMute, fontFamily: theme.serif, fontStyle: 'italic' }}>{targetMonth.getFullYear()}</div>
          <div className="font-bold text-lg" style={{ color: theme.ink }}>{targetMonth.getMonth() + 1}월 통계</div>
        </div>
        <button onClick={() => setMonthOffset(Math.min(0, monthOffset + 1))} disabled={monthOffset >= 0}
          className="p-1.5 rounded-lg disabled:opacity-30" style={{ color: theme.ink, backgroundColor: theme.cardAlt }}>
          <ChevronRight size={16} />
        </button>
      </div>

      {/* 🎁 이번달 보너스 수혜자 */}
      {(() => {
        const bonusMembers = [];
        members.forEach(m => {
          (m.passes || []).forEach(p => {
            if (!p.paymentDate?.startsWith(targetYM)) return;
            const items = [];
            if (p.rhythmBonus > 0) items.push(`리듬 완주 +${p.rhythmBonus}회`);
            if (p.mayEventBonus > 0) items.push(`5월 이벤트 +${p.mayEventBonus}회`);
            if (p.reviewEventBonus > 0) items.push(`리뷰 이벤트 +${p.reviewEventBonus}회`);
            if (items.length > 0) bonusMembers.push({ name: m.name, type: p.type, items });
          });
        });
        return (
          <div className="rounded-2xl p-3" style={{ backgroundColor: '#F5EBC8', border: '1px solid #C9A961' }}>
            <div className="text-[12px] font-bold mb-2" style={{ color: '#6B5410' }}>
              🎁 이번달 보너스 수혜자 ({bonusMembers.length}명)
            </div>
            {bonusMembers.length === 0 ? (
              <div className="text-[11px]" style={{ color: '#9A7A40' }}>
                이번달 수강권 수정에서 보너스를 소급 적용하면 여기 표시돼요
              </div>
            ) : (
              <div className="space-y-1.5">
                {bonusMembers.map((b, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <div className="text-[12px] font-medium" style={{ color: '#3A2A06' }}>
                      {b.name}
                      <span className="ml-1 text-[10px] font-normal" style={{ color: '#8B6F30' }}>{b.type}</span>
                    </div>
                    <div className="flex gap-1 flex-wrap justify-end">
                      {b.items.map((item, j) => (
                        <span key={j} className="text-[10px] px-1.5 py-0.5 rounded" style={{ backgroundColor: '#FFF8E8', color: '#7A5C00' }}>
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })()}

      {/* 1. 💰 수익 */}
      <ExpandCard
        label="💰 이번 달 수익"
        isOpen={expanded === 'revenue'}
        onToggle={() => setExpanded(expanded === 'revenue' ? null : 'revenue')}
        main={
          <>
            <div className="flex items-baseline gap-2">
              <div className="text-3xl font-bold tabular-nums" style={{ color: theme.accent, fontFamily: theme.serif }}>
                {stats.net.toLocaleString()}
              </div>
              <div className="text-sm" style={{ color: theme.inkMute }}>원</div>
              <span className="ml-auto text-[10px] px-2 py-0.5 rounded-full" 
                style={{ backgroundColor: theme.cardAlt2, color: theme.inkMute }}>
                결제 기준
              </span>
            </div>
            <div className="text-[11px] mt-1" style={{ color: theme.inkMute }}>
              매출 {stats.revenue.toLocaleString()}원
              {stats.refundTotal > 0 && <span style={{ color: theme.accent2 }}> · 환불 -{stats.refundTotal.toLocaleString()}원</span>}
              <span> · 결제 {stats.count}건</span>
            </div>
            {stats.totalFee > 0 && (
              <div className="mt-2 pt-2 flex items-baseline gap-2" 
                style={{ borderTop: `1px dashed ${theme.line}` }}>
                <div className="text-[10px]" style={{ color: theme.inkMute }}>실수령</div>
                <div className="text-[18px] font-bold tabular-nums" style={{ color: theme.ink, fontFamily: theme.serif }}>
                  {stats.netRevenue.toLocaleString()}
                </div>
                <div className="text-[10px]" style={{ color: theme.inkMute }}>원</div>
                <div className="ml-auto text-[10px]" style={{ color: theme.accent2 }}>
                  카드 수수료 -{stats.totalFee.toLocaleString()}원
                </div>
              </div>
            )}
            <div className="flex gap-3 mt-3 text-[11px]" style={{ color: theme.inkSoft }}>
              <span>소그룹 <strong style={{ color: theme.ink }}>{Math.round(stats.byCat.group / 10000)}만</strong></span>
              <span>개인 <strong style={{ color: theme.ink }}>{Math.round(stats.byCat.private / 10000)}만</strong></span>
              <span>체험 <strong style={{ color: theme.ink }}>{Math.round((stats.byCat.trial + stats.byCat.other + (stats.trialRevenue || 0)) / 10000)}만</strong></span>
            </div>
          </>
        }
        expand={
          <>
            <div className="text-[11px] font-bold mb-2" style={{ color: theme.accent, textTransform: 'uppercase', letterSpacing: '0.05em' }}>수익 인사이트</div>
            
            {/* 결제수단별 매출 분포 */}
            <div className="mb-3 p-2 rounded-lg" style={{ backgroundColor: theme.cardAlt2 }}>
              <div className="text-[10px] mb-2" style={{ color: theme.inkMute }}>결제수단별 매출</div>
              {/* 바 그래프 */}
              {stats.revenue > 0 && (
                <div className="flex rounded-full overflow-hidden mb-2" style={{ height: 8, backgroundColor: theme.lineLight }}>
                  {[
                    { key: '카드', color: '#3A5CC9' },
                    { key: '지역화폐', color: '#C9A961' },
                    { key: '계좌이체', color: '#4A7A5C' },
                    { key: '현금', color: '#7A9A8C' },
                    { key: '기타', color: '#B0ADA6' },
                  ].filter(m => stats.byMethod[m.key] > 0).map((m, i, arr) => (
                    <div key={m.key} style={{ width: `${(stats.byMethod[m.key]/stats.revenue*100).toFixed(1)}%`, backgroundColor: m.color, borderRadius: i===0?'4px 0 0 4px':i===arr.length-1?'0 4px 4px 0':'0' }} />
                  ))}
                </div>
              )}
              <div className="space-y-1 text-[11px]">
                {stats.byMethod.카드 > 0 && (
                  <div className="flex justify-between items-center">
                    <span className="flex items-center gap-1.5"><span style={{width:8,height:8,borderRadius:'50%',backgroundColor:'#3A5CC9',display:'inline-block'}}/>💳 카드 (수수료 2.15%)</span>
                    <span><strong style={{ color: theme.ink }}>{stats.byMethod.카드.toLocaleString()}원</strong></span>
                  </div>
                )}
                {stats.byMethod.지역화폐 > 0 && (
                  <div className="flex justify-between items-center">
                    <span className="flex items-center gap-1.5"><span style={{width:8,height:8,borderRadius:'50%',backgroundColor:'#C9A961',display:'inline-block'}}/>🪙 지역화폐 (수수료 0.5%)</span>
                    <span><strong style={{ color: theme.ink }}>{stats.byMethod.지역화폐.toLocaleString()}원</strong></span>
                  </div>
                )}
                {stats.byMethod.계좌이체 > 0 && (
                  <div className="flex justify-between items-center">
                    <span className="flex items-center gap-1.5"><span style={{width:8,height:8,borderRadius:'50%',backgroundColor:'#4A7A5C',display:'inline-block'}}/>🏦 계좌이체 (수수료 X)</span>
                    <span><strong style={{ color: theme.ink }}>{stats.byMethod.계좌이체.toLocaleString()}원</strong></span>
                  </div>
                )}
                {stats.byMethod.현금 > 0 && (
                  <div className="flex justify-between items-center">
                    <span className="flex items-center gap-1.5"><span style={{width:8,height:8,borderRadius:'50%',backgroundColor:'#7A9A8C',display:'inline-block'}}/>💵 현금 (수수료 X)</span>
                    <span><strong style={{ color: theme.ink }}>{stats.byMethod.현금.toLocaleString()}원</strong></span>
                  </div>
                )}
                {stats.byMethod.기타 > 0 && (
                  <div className="flex justify-between items-center">
                    <span className="flex items-center gap-1.5"><span style={{width:8,height:8,borderRadius:'50%',backgroundColor:'#B0ADA6',display:'inline-block'}}/>· 기타 / 미입력</span>
                    <span><strong style={{ color: theme.ink }}>{stats.byMethod.기타.toLocaleString()}원</strong></span>
                  </div>
                )}
              </div>
            </div>

            {/* 이번달 결제 내역 */}
            {stats.payments.length > 0 && (
              <div className="mb-3">
                <div className="text-[10px] font-bold mb-2" style={{ color: theme.inkMute }}>📋 이번달 결제 내역</div>
                <div className="space-y-1.5">
                  {stats.payments.map((pay, i) => {
                    const method = pay.method || '';
                    const isCard = method.includes('카드');
                    const isLocal = method.includes('지역화폐');
                    const isCash = method.includes('현금');
                    const isTransfer = method.includes('계좌') || method.includes('이체');
                    const tagBg = isCard ? '#E8EDF8' : isLocal ? '#F5EBC8' : isCash ? '#E8F4E8' : isTransfer ? '#E8F4EE' : theme.cardAlt2;
                    const tagColor = isCard ? '#3A5CC9' : isLocal ? '#7A5C00' : isCash ? '#2C6E2C' : isTransfer ? '#1A5C3A' : theme.inkMute;
                    const tagLabel = isCard ? '💳 카드' : isLocal ? '🪙 지역화폐' : isCash ? '💵 현금' : isTransfer ? '🏦 이체' : '미입력';
                    const bonuses = [];
                    if (pay.rhythmBonus) bonuses.push(`리듬+${pay.rhythmBonus}`);
                    if (pay.reviewBonus) bonuses.push(`리뷰+${pay.reviewBonus}`);
                    if (pay.mayBonus) bonuses.push(`5월+${pay.mayBonus}`);
                    return (
                      <div key={i} className="flex items-center justify-between rounded-lg px-3 py-2"
                        style={{ backgroundColor: theme.card, border: `1px solid ${theme.lineLight}` }}>
                        <div>
                          <div className="text-[12px] font-bold" style={{ color: theme.ink }}>
                            {pay.name}
                            {bonuses.length > 0 && <span className="ml-1 text-[9px] font-normal" style={{ color: '#7A5C00' }}>{bonuses.join(' ')}</span>}
                          </div>
                          <div className="text-[10px] mt-0.5" style={{ color: theme.inkMute }}>
                            {pay.date} · {pay.type}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-[12px] font-bold" style={{ color: theme.ink }}>{pay.price.toLocaleString()}원</div>
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ backgroundColor: tagBg, color: tagColor }}>{tagLabel}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
            
            {revenueInsight.prevMonthDelta !== null && (
              <InsightRow label="전월 대비"
                value={
                  <span>
                    <strong style={{ color: revenueInsight.prevMonthDelta >= 0 ? theme.accent : theme.danger }}>
                      {revenueInsight.prevMonthDelta >= 0 ? '+' : ''}{revenueInsight.prevMonthDelta}%
                    </strong>
                    <span style={{ color: theme.inkMute, fontSize: 10 }}> ({revenueInsight.prevMonthLabel} {revenueInsight.prevMonthRevenue.toLocaleString()}원)</span>
                  </span>
                }
              />
            )}
            <InsightRow label="회원당 평균 객단가" value={<strong>{revenueInsight.avgPerMember.toLocaleString()}원</strong>} />
            <InsightRow label="체험 수익" value={<strong>{(stats.trialRevenue || 0).toLocaleString()}원</strong>} sub={`미전환 입금 ${revenueInsight.trialPaidCount}명 × 3만원`} />
            {revenueInsight.expectedNextMonth > 0 && (
              <InsightRow label="예상 다음달 수익" value={<strong>{revenueInsight.expectedNextMonth.toLocaleString()}원</strong>} sub={`시작예정 ${revenueInsight.expectedCount}건`} />
            )}
          </>
        }
      />

      {/* 💼 사업 체크 (재무 대시보드) */}
      <FinanceCard 
        targetMonth={targetMonth}
        revenue={stats.revenue}
        netRevenue={stats.netRevenue}
      />

      {/* 2. 👥 회원 */}
      <ExpandCard
        label="👥 회원"
        isOpen={expanded === 'members'}
        onToggle={() => setExpanded(expanded === 'members' ? null : 'members')}
        main={
          <>
            <div className="flex items-baseline gap-2">
              <div className="text-3xl font-bold tabular-nums" style={{ color: theme.accent, fontFamily: theme.serif }}>
                {activeMembers}
              </div>
              <div className="text-sm" style={{ color: theme.inkMute }}>명 활성</div>
              <div className="ml-auto text-[12px]" style={{ color: theme.inkMute }}>
                전체 <strong style={{ color: theme.ink }}>{members.length}명</strong>
              </div>
            </div>
            <div className="text-[11px] mt-1" style={{ color: theme.inkMute }}>
              재등록률 <strong style={{ color: theme.accent }}>{memberInsight.reEnrollRate}%</strong>
              {memberInsight.challengingCount > 0 && <span> · 도전중 {memberInsight.challengingCount}명</span>}
            </div>
          </>
        }
        expand={
          <>
            <div className="text-[11px] font-bold mb-2" style={{ color: theme.accent, textTransform: 'uppercase', letterSpacing: '0.05em' }}>재등록률</div>
            <div className="flex items-baseline gap-2">
              <div className="text-2xl font-bold tabular-nums" style={{ color: theme.accent, fontFamily: theme.serif }}>
                {memberInsight.reEnrollRate}%
              </div>
              <div className="text-[11px] ml-auto" style={{ color: theme.inkMute }}>
                만료 {memberInsight.expiredCount}명 중 {memberInsight.reEnrolledCount}명 재등록
              </div>
            </div>
            <div className="h-1.5 rounded-full overflow-hidden mt-2 mb-4" style={{ backgroundColor: theme.cardAlt }}>
              <div style={{ width: `${memberInsight.reEnrollRate}%`, height: '100%', backgroundColor: theme.accent }} />
            </div>
            
            {memberInsight.consistent.length > 0 && (
              <>
                <div className="text-[11px] font-bold mb-1 mt-3" style={{ color: theme.accent, textTransform: 'uppercase', letterSpacing: '0.05em' }}>🌿 꾸준한 회원</div>
                <div className="text-[10px] mb-2" style={{ color: theme.inkMute }}>출석률 80% 이상 또는 리듬 도전중</div>
                {memberInsight.consistent.map(m => (
                  <InsightRow key={m.id} label={(m.badge ? m.badge + ' ' : '') + m.name} value={<span style={{ fontSize: 11 }}>{m.note}</span>} />
                ))}
              </>
            )}
            
            {memberInsight.needAttention.length > 0 && (
              <>
                <div className="text-[11px] font-bold mb-1 mt-3" style={{ color: theme.accent2, textTransform: 'uppercase', letterSpacing: '0.05em' }}>⚠ 관심이 필요한 회원</div>
                <div className="text-[10px] mb-2" style={{ color: theme.inkMute }}>2주 이상 미참석 또는 만료 임박</div>
                {memberInsight.needAttention.map(m => (
                  <InsightRow key={m.id} label={m.name} value={<span style={{ fontSize: 11 }}>{m.note}</span>} />
                ))}
              </>
            )}
          </>
        }
      />

      {/* 3. ✨ 체험 → 회원 전환 */}
      <ExpandCard
        label="✨ 체험 → 회원 전환"
        isOpen={expanded === 'conversion'}
        onToggle={() => setExpanded(expanded === 'conversion' ? null : 'conversion')}
        main={
          <>
            <div className="flex items-baseline gap-2">
              <div className="text-3xl font-bold tabular-nums" style={{ color: theme.accent2, fontFamily: theme.serif }}>
                {stats.conversionRate}
              </div>
              <div className="text-sm" style={{ color: theme.inkMute }}>%</div>
              <div className="ml-auto text-[12px]" style={{ color: theme.inkMute }}>
                체험 <strong style={{ color: theme.accent2 }}>{stats.trialTotal}명</strong> 중 <strong style={{ color: theme.accent2 }}>{stats.converted}명</strong>
              </div>
            </div>
          </>
        }
        expand={
          <>
            <div className="text-[11px] font-bold mb-2" style={{ color: theme.accent, textTransform: 'uppercase', letterSpacing: '0.05em' }}>신규 유입 경로</div>
            {sourceStats.length === 0 ? (
              <div className="text-[12px] py-2" style={{ color: theme.inkMute }}>이번 달 체험자가 없어요</div>
            ) : sourceStats.map(s => (
              <div key={s.source} className="mb-2">
                <div className="flex justify-between text-[11px] mb-1">
                  <span>{s.icon} {s.source}</span>
                  <span style={{ color: theme.inkMute }}>
                    <strong style={{ color: theme.ink }}>{s.count}명</strong> · 전환 {s.converted}명 ({s.rate}%)
                  </span>
                </div>
                <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: theme.cardAlt }}>
                  <div style={{ width: `${(s.count / Math.max(...sourceStats.map(x => x.count))) * 100}%`, height: '100%', backgroundColor: theme.accent }} />
                </div>
              </div>
            ))}
          </>
        }
      />

      {/* 4. 📅 수업 */}
      <ExpandCard
        label="📅 이번 달 수업"
        isOpen={expanded === 'classes'}
        onToggle={() => setExpanded(expanded === 'classes' ? null : 'classes')}
        main={
          <>
            <div className="flex items-baseline gap-2">
              <div className="text-3xl font-bold tabular-nums" style={{ color: theme.accent, fontFamily: theme.serif }}>
                {classStats.total}
              </div>
              <div className="text-sm" style={{ color: theme.inkMute }}>회</div>
              <div className="ml-auto text-[12px]" style={{ color: theme.inkMute }}>
                주 평균 <strong style={{ color: theme.accent }}>{classStats.weekAvg}회</strong>
              </div>
            </div>
            <div className="text-[11px] mt-1" style={{ color: theme.inkMute }}>
              출석률 <strong style={{ color: theme.accent }}>{attendanceStats.attendRate}%</strong>
              <span> · 소그룹 {classStats.group}회 · 개인 {classStats.private}회</span>
            </div>
          </>
        }
        expand={
          <>
            <div className="text-[11px] font-bold mb-2" style={{ color: theme.accent, textTransform: 'uppercase', letterSpacing: '0.05em' }}>출석률</div>
            <div className="flex items-baseline gap-2">
              <div className="text-2xl font-bold tabular-nums" style={{ color: theme.accent, fontFamily: theme.serif }}>
                {attendanceStats.attendRate}%
              </div>
              <div className="text-[11px] ml-auto" style={{ color: theme.inkMute }}>
                총 예약 <strong style={{ color: theme.ink }}>{attendanceStats.total}건</strong>
              </div>
            </div>
            <div className="h-2 rounded-full overflow-hidden mt-2 flex" style={{ backgroundColor: theme.cardAlt }}>
              <div style={{ width: `${attendanceStats.attendRate}%`, backgroundColor: theme.accent }} />
              <div style={{ width: `${attendanceStats.cancelRate}%`, backgroundColor: theme.warn }} />
              <div style={{ width: `${attendanceStats.noShowRate}%`, backgroundColor: theme.danger }} />
            </div>
            <div className="flex gap-3 mt-2 text-[10px] flex-wrap mb-3" style={{ color: theme.inkSoft }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: theme.accent }} />
                출석 {attendanceStats.attend}
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: theme.warn }} />
                취소 {attendanceStats.cancel}
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: theme.danger }} />
                노쇼 {attendanceStats.noShow}
              </span>
            </div>
            
            {timeSlotStats.length > 0 && (
              <>
                <div className="text-[11px] font-bold mb-2 mt-3" style={{ color: theme.accent, textTransform: 'uppercase', letterSpacing: '0.05em' }}>시간대별 수업 · 수익</div>
                {timeSlotStats.map(t => (
                  <div key={t.time} className="mb-2.5">
                    <div className="flex justify-between text-[11px] mb-1 flex-wrap gap-1">
                      <span style={{ fontWeight: 600 }}>{t.time}</span>
                      <span style={{ color: theme.inkMute }}>
                        <strong style={{ color: theme.ink }}>{t.count}회</strong>
                        {t.avgPpl > 0 && <span> · 평균 {t.avgPpl}명</span>}
                        {t.avgRevenue > 0 && <span style={{ color: theme.accent }}> · 회당 {t.avgRevenue.toLocaleString()}원</span>}
                      </span>
                    </div>
                    <div className="flex justify-between items-center mb-1">
                      <div className="h-1.5 rounded-full overflow-hidden flex-1" style={{ backgroundColor: theme.cardAlt }}>
                        <div style={{ width: `${(t.count / timeSlotStats[0].count) * 100}%`, height: '100%', backgroundColor: theme.accent }} />
                      </div>
                      {t.totalRevenue > 0 && (
                        <span className="ml-2 text-[11px] font-bold tabular-nums" style={{ color: theme.accent, fontFamily: theme.serif }}>
                          {t.totalRevenue.toLocaleString()}원
                        </span>
                      )}
                    </div>
                  </div>
                ))}
                {/* 총 합계 */}
                {(() => {
                  const totalCount = timeSlotStats.reduce((s, t) => s + t.count, 0);
                  const totalRev = timeSlotStats.reduce((s, t) => s + (t.totalRevenue || 0), 0);
                  if (totalRev > 0) {
                    return (
                      <>
                        <div className="mt-3 pt-3 flex justify-between items-baseline" 
                          style={{ borderTop: `1px solid ${theme.line}` }}>
                          <div>
                            <div className="text-[11px]" style={{ color: theme.inkMute }}>이번 달 진행된 수업료 합계</div>
                            <div className="text-[10px] mt-0.5" style={{ color: theme.inkSoft }}>
                              ({totalCount}회 진행 · 결제 시점 X, 실제 수업 발생 기준)
                            </div>
                          </div>
                          <div className="text-xl font-bold tabular-nums" style={{ color: theme.accent, fontFamily: theme.serif }}>
                            {totalRev.toLocaleString()}원
                          </div>
                        </div>
                        {mismatchCount > 0 && (
                          <div className="mt-3 px-3 py-2 rounded-xl text-[11.5px] font-semibold"
                            style={{ backgroundColor: 'rgba(184,84,80,0.10)', color: '#B85450' }}>
                            ⚠ 잘못된 수강권으로 차감된 출석 {mismatchCount}건 — 아래 일별 수익에서 빨간 줄 확인 후 '바로잡기'
                          </div>
                        )}
                        <button 
                          onClick={(e) => { e.stopPropagation(); setDailyCalendarOpen(true); }}
                          className="w-full mt-3 py-2.5 rounded-xl text-[12px] font-bold flex items-center justify-center gap-1.5"
                          style={{ backgroundColor: theme.accentSoft, color: theme.accent }}
                        >
                          📅 일별로 보기 ›
                        </button>
                      </>
                    );
                  }
                  return null;
                })()}
              </>
            )}
          </>
        }
      />
      
      {dailyCalendarOpen && (
        <DailyRevenueCalendarModal
          targetMonth={targetMonth}
          dailyStats={dailyStats}
          onFix={fixMismatch}
          onClose={() => setDailyCalendarOpen(false)}
        />
      )}
    </div>
  );
}

function ExpandCard({ label, main, expand, isOpen, onToggle }) {
  return (
    <div className="rounded-2xl overflow-hidden" style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}` }}>
      <div onClick={onToggle} className="p-4 cursor-pointer">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-semibold" style={{ color: theme.accent }}>{label}</span>
          <span style={{ color: theme.inkMute, fontSize: 10, transition: 'transform 0.2s', transform: isOpen ? 'rotate(180deg)' : 'rotate(0)', display: 'inline-block' }}>▼</span>
        </div>
        {main}
      </div>
      {isOpen && (
        <div className="p-4" style={{ borderTop: `1px solid ${theme.cardAlt}`, backgroundColor: theme.cardAlt2 || theme.cardAlt }}>
          {expand}
        </div>
      )}
    </div>
  );
}

function InsightRow({ label, value, sub }) {
  return (
    <div className="flex justify-between items-center py-1.5 text-[12px]" style={{ borderBottom: `1px solid ${theme.cardAlt}` }}>
      <span style={{ color: theme.ink, fontWeight: 500 }}>{label}</span>
      <span style={{ color: theme.inkMute, textAlign: 'right' }}>
        {value}
        {sub && <div style={{ fontSize: 10, color: theme.inkMute, marginTop: 2 }}>{sub}</div>}
      </span>
    </div>
  );
}


/* =========================================================
   Settings Modal — Backup & Restore
   ========================================================= */
const K_LAST_BACKUP = 'sosun:lastBackup:v7';

/* 소그룹 시간 관리 컴포넌트 */
function GroupSlotsManager({ groupSlots, setGroupSlots, toast }) {
  const [editingIdx, setEditingIdx] = useState(null);
  const [editValue, setEditValue] = useState('');
  const [adding, setAdding] = useState(false);
  const [newValue, setNewValue] = useState('11:00');

  const validTime = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);

  const startEdit = (idx) => {
    setEditingIdx(idx);
    setEditValue(groupSlots[idx]);
  };

  const saveEdit = async () => {
    if (!validTime(editValue)) {
      alert('올바른 시간 형식이 아니에요 (예: 11:00)');
      return;
    }
    if (groupSlots.includes(editValue) && groupSlots[editingIdx] !== editValue) {
      alert('이미 있는 시간이에요.');
      return;
    }
    const next = [...groupSlots];
    next[editingIdx] = editValue;
    next.sort();
    setGroupSlots(next);
    await saveKey(K.groupSlots, next);
    setEditingIdx(null);
    toast?.('시간이 변경되었어요');
  };

  const cancelEdit = () => {
    setEditingIdx(null);
    setEditValue('');
  };

  const removeSlot = async (idx) => {
    if (!confirm(`${groupSlots[idx]} 슬롯을 삭제할까요?\n(이미 등록된 수업은 그대로 유지됩니다)`)) return;
    const next = groupSlots.filter((_, i) => i !== idx);
    setGroupSlots(next);
    await saveKey(K.groupSlots, next);
    toast?.('슬롯이 삭제되었어요');
  };

  const addSlot = async () => {
    if (!validTime(newValue)) {
      alert('올바른 시간 형식이 아니에요 (예: 11:00)');
      return;
    }
    if (groupSlots.includes(newValue)) {
      alert('이미 있는 시간이에요.');
      return;
    }
    const next = [...groupSlots, newValue].sort();
    setGroupSlots(next);
    await saveKey(K.groupSlots, next);
    setAdding(false);
    setNewValue('11:00');
    toast?.('새 슬롯이 추가되었어요');
  };

  return (
    <div className="rounded-2xl p-3" style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}` }}>
      <div className="font-bold text-sm mb-1" style={{ color: theme.ink }}>소그룹 시간 관리</div>
      <div className="text-[10.5px] mb-3" style={{ color: theme.inkMute, lineHeight: 1.5 }}>
        ⚠ 시간을 변경해도 기존 등록된 수업은 그대로 유지돼요.<br />
        새로 등록하는 수업부터 변경된 시간이 적용돼요.
      </div>

      <div className="space-y-2">
        {groupSlots.map((time, idx) => (
          <div key={time} className="flex items-center gap-2 p-2 rounded-lg"
            style={{ backgroundColor: theme.cardAlt2 }}>
            {editingIdx === idx ? (
              <>
                <input type="time" value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  className="px-2 py-1 rounded text-sm font-medium"
                  style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}`, fontFamily: theme.serif }} />
                <button onClick={saveEdit}
                  className="px-3 py-1 rounded text-[11px] font-semibold"
                  style={{ backgroundColor: theme.accent, color: '#FFF' }}>
                  저장
                </button>
                <button onClick={cancelEdit}
                  className="px-3 py-1 rounded text-[11px]"
                  style={{ backgroundColor: 'transparent', color: theme.inkMute, border: `1px solid ${theme.line}` }}>
                  취소
                </button>
              </>
            ) : (
              <>
                <div className="flex-1" style={{
                  fontFamily: theme.serif, fontSize: 18, fontWeight: 600, color: theme.accent,
                }}>
                  {time}
                </div>
                <button onClick={() => startEdit(idx)}
                  className="px-3 py-1 rounded text-[11px]"
                  style={{ backgroundColor: 'transparent', color: theme.inkSoft, border: `1px solid ${theme.line}` }}>
                  수정
                </button>
                <button onClick={() => removeSlot(idx)}
                  className="px-3 py-1 rounded text-[11px]"
                  style={{ backgroundColor: 'transparent', color: theme.danger, border: `1px solid ${theme.danger}44` }}>
                  삭제
                </button>
              </>
            )}
          </div>
        ))}

        {adding ? (
          <div className="flex items-center gap-2 p-2 rounded-lg"
            style={{ backgroundColor: theme.cardAlt2, border: `1px dashed ${theme.accent}` }}>
            <input type="time" value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
              className="px-2 py-1 rounded text-sm font-medium"
              style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}`, fontFamily: theme.serif }} />
            <button onClick={addSlot}
              className="px-3 py-1 rounded text-[11px] font-semibold"
              style={{ backgroundColor: theme.accent, color: '#FFF' }}>
              추가
            </button>
            <button onClick={() => { setAdding(false); setNewValue('11:00'); }}
              className="px-3 py-1 rounded text-[11px]"
              style={{ backgroundColor: 'transparent', color: theme.inkMute, border: `1px solid ${theme.line}` }}>
              취소
            </button>
          </div>
        ) : (
          <button onClick={() => setAdding(true)}
            className="w-full py-2 rounded-lg text-[12px] font-medium"
            style={{
              backgroundColor: theme.accentSoft,
              color: theme.accent,
              border: `1px dashed ${theme.accent}`,
            }}>
            + 새 소그룹 시간 추가
          </button>
        )}
      </div>
    </div>
  );
}

function SettingsModal({ open, onClose, members, sessions, classLog, trials, setMembers, setSessions, setClassLog, setTrials, groupSlots, setGroupSlots, feeRates, setFeeRates, closedDays = [], setClosedDays, toast }) {
  const [showPastClosed, setShowPastClosed] = useState(false);
  const [noticeEdit, setNoticeEdit] = useState(null); // { idx, draft }
  const fileRef = useRef();
  const [importMode, setImportMode] = useState(null); // null | 'overwrite' | 'merge'
  const [pendingImport, setPendingImport] = useState(null);

  const [lastBackup, setLastBackup] = useState(null);
  useEffect(() => {
    (async () => {
      const v = await loadKey(K_LAST_BACKUP, null);
      setLastBackup(v);
    })();
  }, [open]);

  const exportAll = async () => {
    const data = {
      app: '소선요가',
      version: 3,
      exportedAt: new Date().toISOString(),
      members, sessions, classLog, trials,
    };
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStr = toYMD(new Date());
    a.href = url;
    a.download = `소선요가_백업_${dateStr}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    const now = new Date().toISOString();
    await saveKey(K_LAST_BACKUP, now);
    setLastBackup(now);
    toast('백업 파일을 다운로드했어요');
  };

  const handleFile = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const text = await f.text();
      const data = JSON.parse(text);
      if (!data.app || !data.members) {
        toast('올바른 백업 파일이 아니에요');
        return;
      }
      setPendingImport(data);
      setImportMode('ask');
    } catch (err) {
      toast('파일을 읽을 수 없어요');
    }
  };

  const confirmImport = async (mode) => {
    const data = pendingImport;
    if (!data) return;
    if (mode === 'overwrite') {
      setMembers(data.members || []);
      setSessions(data.sessions || {});
      setClassLog(data.classLog || {});
      setTrials(data.trials || []);
      await saveKey(K.members, data.members || []);
      await saveKey(K.sessions, data.sessions || {});
      await saveKey(K.classlog, data.classLog || {});
      await saveKey(K.trials, data.trials || []);
      toast('복원 완료 (덮어쓰기)');
    } else {
      // Merge: replace by id if exists, add if new
      const mergeById = (current, incoming) => {
        const map = new Map(current.map(x => [x.id, x]));
        (incoming || []).forEach(x => map.set(x.id, x));
        return Array.from(map.values());
      };
      const nextMembers = mergeById(members, data.members);
      const nextTrials = mergeById(trials, data.trials);
      const nextSessions = { ...sessions, ...(data.sessions || {}) };
      const nextClassLog = { ...classLog, ...(data.classLog || {}) };
      setMembers(nextMembers);
      setSessions(nextSessions);
      setClassLog(nextClassLog);
      setTrials(nextTrials);
      await saveKey(K.members, nextMembers);
      await saveKey(K.sessions, nextSessions);
      await saveKey(K.classlog, nextClassLog);
      await saveKey(K.trials, nextTrials);
      toast('복원 완료 (합치기)');
    }
    setPendingImport(null);
    setImportMode(null);
    onClose();
  };

  const daysSinceBackup = lastBackup
    ? Math.floor((Date.now() - new Date(lastBackup).getTime()) / 86400000)
    : null;

  return (
    <Modal open={open} onClose={onClose} title="설정" maxWidth="max-w-md">
      <div className="space-y-4">
        {/* 🗓 휴강·폐강 목록 + 공지 설정 — 일정 화면에 안 보이는 기록까지 확인·삭제, 회원앱 공지 여부·대상·문구 편집 */}
        {(() => {
          const todayStr = toYMD(new Date());
          const DOW = ['일', '월', '화', '수', '목', '금', '토'];
          const list = (closedDays || [])
            .map((c, idx) => ({ ...c, idx }))
            .filter(c => c.date && (showPastClosed || c.date >= todayStr))
            .sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
          const pastCount = (closedDays || []).filter(c => c.date && c.date < todayStr).length;
          const saveList = async (next, msg) => {
            setClosedDays && setClosedDays(next);
            await saveKey(K.closedDays, next);
            toast && toast(msg);
          };
          const remove = async (c) => {
            const label = `${c.date}${c.time ? ' ' + c.time + ' 수업 폐강' : ' 하루 휴강'}`;
            if (!confirm(`${label} 기록을 지울까요?\n회원앱 공지와 일정에서도 사라져요.`)) return;
            await saveList((closedDays || []).filter((_, i) => i !== c.idx), '✓ 삭제했어요');
          };
          const pick = (on) => ({
            backgroundColor: on ? theme.accent : theme.card, color: on ? '#FFF' : theme.ink,
            border: `1px solid ${on ? theme.accent : theme.line}`,
          });
          const noticeLine = (c) => {
            const n = resolveClosureNotice(c);
            if (!n.on) return '공지 안 함';
            const ways = [n.banner ? '홈 배너' : '', n.popup ? '알림창' : ''].filter(Boolean).join(' + ') || '방식 미선택';
            const post = n.postFrom ? ` · ${Number(n.postFrom.slice(5, 7))}/${Number(n.postFrom.slice(8, 10))}부터 게시` : '';
            return `공지 중 · ${n.who === 'all' ? '전체 회원' : (c.time ? `${c.time} 수업 회원` : '그날 수업 회원')} · ${ways}${post}`;
          };

          // ── 공지 편집 화면 ──
          if (noticeEdit) {
            const c = (closedDays || [])[noticeEdit.idx];
            if (!c) { setTimeout(() => setNoticeEdit(null), 0); return null; }
            const d = noticeEdit.draft;
            const set = (x) => setNoticeEdit({ ...noticeEdit, draft: { ...d, ...x } });
            const dow = DOW[fromYMD(c.date).getDay()];
            const body = (d.msg || '').split('\n').slice(1).join(' ') || d.msg || '';
            return (
              <div className="rounded-2xl p-3 space-y-3" style={{ backgroundColor: theme.cardAlt }}>
                <div className="flex items-center gap-2">
                  <button onClick={() => setNoticeEdit(null)} aria-label="뒤로" className="w-9 h-9 flex items-center justify-center rounded-full" style={{ color: theme.ink }}>
                    <ChevronLeft size={18} />
                  </button>
                  <div>
                    <div className="text-sm font-bold" style={{ color: theme.ink }}>{c.date.slice(5).replace('-', '/')} ({dow})</div>
                    <div className="text-[11px]" style={{ color: theme.inkSoft }}>{c.time ? `${c.time} 수업만 폐강` : '하루 휴강'}</div>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <div className="text-[12px] font-bold" style={{ color: theme.ink }}>회원앱에 공지할까요?</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button onClick={() => set({ on: true })} className="h-10 rounded-lg text-[12px] font-semibold" style={pick(d.on)}>공지해요</button>
                    <button onClick={() => set({ on: false })} className="h-10 rounded-lg text-[12px] font-semibold" style={pick(!d.on)}>공지 안 해요</button>
                  </div>
                </div>
                {d.on && (
                  <>
                    <div className="space-y-1.5">
                      <div className="text-[12px] font-bold" style={{ color: theme.ink }}>누구에게</div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button onClick={() => set({ who: 'all' })} className="h-10 rounded-lg text-[12px] font-semibold" style={pick(d.who === 'all')}>전체 회원</button>
                        <button onClick={() => set({ who: 'class' })} className="h-10 rounded-lg text-[12px] font-semibold" style={pick(d.who === 'class')}>{c.time ? `${c.time} 수업 회원만` : '그날 수업 회원만'}</button>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <div className="text-[12px] font-bold" style={{ color: theme.ink }}>어떻게 (여러 개 선택 가능)</div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button onClick={() => set({ banner: !d.banner })} className="h-10 rounded-lg text-[12px] font-semibold" style={pick(d.banner)}>홈 상단 배너</button>
                        <button onClick={() => set({ popup: !d.popup })} className="h-10 rounded-lg text-[12px] font-semibold" style={pick(d.popup)}>앱 열 때 알림창</button>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-baseline justify-between">
                        <label htmlFor="notice-headline" className="text-[12px] font-bold" style={{ color: theme.ink }}>배너 제목</label>
                        <button onClick={() => { const b = defaultClosureNotice(c); set({ headline: b.headline, msg: b.msg }); }}
                          className="text-[11px] underline" style={{ color: theme.accent }}>처음 문구로 되돌리기</button>
                      </div>
                      <input id="notice-headline" value={d.headline} onChange={e => set({ headline: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg text-[13px]" style={{ border: `1px solid ${theme.line}`, backgroundColor: theme.card }} />
                      <label htmlFor="notice-msg" className="block text-[12px] font-bold pt-1" style={{ color: theme.ink }}>안내 문구</label>
                      <textarea id="notice-msg" value={d.msg} onChange={e => set({ msg: e.target.value })} rows={5}
                        className="w-full px-3 py-2 rounded-lg text-[13px] leading-relaxed" style={{ border: `1px solid ${theme.line}`, backgroundColor: theme.card, resize: 'none' }} />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="notice-post" className="text-[12px] font-bold" style={{ color: theme.ink }}>게시 시작일</label>
                      <input id="notice-post" type="date" value={d.postFrom || defaultPostFrom(c.date)} max={c.date} onChange={e => set({ postFrom: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg text-[13px]" style={{ border: `1px solid ${theme.line}`, backgroundColor: theme.card }} />
                      <div className="text-[10.5px]" style={{ color: theme.inkSoft }}>이날부터 휴강일까지 회원앱 홈에 떠요</div>
                    </div>
                    <div className="space-y-1">
                      <div className="text-[11px]" style={{ color: theme.inkSoft }}>회원앱 미리보기</div>
                      <div className="rounded-xl px-3 py-2.5" style={{ backgroundColor: '#F3E8C8', border: '1px solid #C9A961' }}>
                        <div className="text-[12.5px] font-bold" style={{ color: '#4A3A0F' }}>{d.headline}</div>
                        <div className="text-[11.5px] mt-0.5" style={{ color: '#6B5218' }}>{body.length > 46 ? body.slice(0, 46) + '…' : body}</div>
                      </div>
                    </div>
                  </>
                )}
                <button onClick={async () => {
                  const next = (closedDays || []).map((x, i) => i === noticeEdit.idx ? { ...x, notice: { ...d } } : x);
                  setNoticeEdit(null);
                  await saveList(next, d.on ? '✓ 공지를 저장했어요' : '✓ 공지 없이 저장했어요');
                }} className="w-full h-11 rounded-xl text-[13px] font-bold" style={{ backgroundColor: theme.accent, color: '#FFF' }}>저장</button>
              </div>
            );
          }

          return (
            <div className="rounded-2xl p-3" style={{ backgroundColor: theme.cardAlt }}>
              <div className="font-bold text-sm mb-1" style={{ color: theme.ink }}>🗓 휴강·폐강 목록</div>
              <div className="text-[10px] mb-2" style={{ color: theme.inkMute }}>
                항목을 누르면 회원앱에 공지할지, 누구에게, 어떤 문구로 할지 정할 수 있어요.
              </div>
              {list.length === 0 ? (
                <div className="text-[11px] py-2" style={{ color: theme.inkMute }}>앞으로 예정된 휴강·폐강이 없어요</div>
              ) : (
                <div className="space-y-1.5">
                  {list.map(c => {
                    const dow = DOW[fromYMD(c.date).getDay()];
                    const shown = !c.time || (groupSlots || []).includes(c.time);
                    const n = resolveClosureNotice(c);
                    return (
                      <div key={`${c.date}_${c.time || 'all'}_${c.idx}`} className="flex items-center gap-2 px-3 py-2 rounded-xl"
                        style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}`, opacity: c.date < todayStr ? 0.6 : 1 }}>
                        <button onClick={() => setNoticeEdit({ idx: c.idx, draft: resolveClosureNotice(c) })}
                          className="flex-1 min-w-0 text-left">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[12px] font-semibold" style={{ color: theme.ink }}>{c.date.slice(5).replace('-', '/')} ({dow})</span>
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded"
                              style={c.time ? { backgroundColor: theme.cardAlt2, color: theme.inkSoft } : { backgroundColor: theme.accent, color: '#FFF' }}>
                              {c.time ? `${c.time} 수업만 폐강` : '하루 휴강'}
                            </span>
                          </div>
                          <div className="text-[10.5px] mt-0.5" style={{ color: n.on ? theme.accent : theme.inkMute, fontWeight: n.on ? 700 : 400 }}>{noticeLine(c)}</div>
                          {(c.reason || !shown) && (
                            <div className="text-[10px] mt-0.5" style={{ color: shown ? theme.inkMute : '#B85450' }}>
                              {c.reason || ''}{c.reason && !shown ? ' · ' : ''}{!shown ? '지금 시간표에 없는 시간 · 일정에 안 보여요' : ''}
                            </div>
                          )}
                        </button>
                        <button onClick={() => remove(c)} aria-label="삭제"
                          className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold"
                          style={{ backgroundColor: theme.cardAlt2, color: '#B85450' }}>
                          삭제
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
              {pastCount > 0 && (
                <button onClick={() => setShowPastClosed(v => !v)} className="mt-2 text-[10.5px] underline" style={{ color: theme.inkMute }}>
                  {showPastClosed ? '지난 기록 숨기기' : `지난 기록 ${pastCount}개 보기`}
                </button>
              )}
            </div>
          );
        })()}

        {/* 💳 수수료율 설정 */}
        <div className="rounded-2xl p-3" style={{ backgroundColor: theme.cardAlt }}>
          <div className="font-bold text-sm mb-1" style={{ color: theme.ink }}>💳 결제 수수료율 설정</div>
          <div className="text-[10px] mb-3" style={{ color: theme.inkMute }}>
            영세 가맹점(연 매출 3억↓): 카드 0.5% · 체크 0.25%<br/>
            중소 가맹점(3억~5억): 카드 1.1% · 체크 0.85%<br/>
            일반·신규 가맹점: 카드 최대 2.3% (나중에 환급됨)
          </div>
          {/* 빠른 선택 */}
          <div className="flex gap-1.5 mb-3">
            {[
              { label: '영세 (3억↓)', card: 0.005, local: 0.005, check: 0.0025 },
              { label: '중소 (3~5억)', card: 0.011, local: 0.005, check: 0.0085 },
              { label: '일반·신규', card: 0.0215, local: 0.005, check: 0.015 },
            ].map(preset => {
              const isActive = Math.abs((feeRates?.카드 || 0) - preset.card) < 0.0001;
              return (
                <button key={preset.label}
                  onClick={async () => {
                    const next = { ...feeRates, 카드: preset.card, 신한카드: preset.card, 체크카드: preset.check, 지역화폐: preset.local };
                    setFeeRates(next);
                    await saveKey(K.feeRates, next);
                    toast(`✓ ${preset.label} 수수료율 적용`);
                  }}
                  className="flex-1 py-1.5 rounded-lg text-[10px] font-medium"
                  style={{ backgroundColor: isActive ? theme.accent : theme.cardAlt2, color: isActive ? '#FFF' : theme.ink }}>
                  {preset.label}
                </button>
              );
            })}
          </div>
          {/* 직접 입력 */}
          <div className="space-y-1.5">
            {[
              { key: '카드', label: '💳 신용카드 수수료율' },
              { key: '체크카드', label: '💳 체크카드 수수료율' },
              { key: '지역화폐', label: '🪙 지역화폐 수수료율' },
            ].map(({ key, label }) => (
              <div key={key} className="flex items-center gap-2">
                <span className="text-[11px] flex-1" style={{ color: theme.inkSoft }}>{label}</span>
                <div className="flex items-center gap-1">
                  <input
                    type="number" step="0.01" min="0" max="10"
                    value={((feeRates?.[key] || 0) * 100).toFixed(2)}
                    onChange={async (e) => {
                      const next = { ...feeRates, [key]: parseFloat(e.target.value) / 100 || 0 };
                      if (key === '카드') next['신한카드'] = next['카드'];
                      setFeeRates(next);
                      await saveKey(K.feeRates, next);
                    }}
                    className="w-16 px-2 py-1 rounded text-[11px] text-right"
                    style={{ border: `1px solid ${theme.lineLight}`, backgroundColor: theme.card }}
                  />
                  <span className="text-[11px]" style={{ color: theme.inkMute }}>%</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Backup section */}
        <div className="rounded-2xl p-3" style={{ backgroundColor: theme.cardAlt }}>
          <div className="font-bold text-sm mb-2" style={{ color: theme.ink }}>데이터 백업</div>
          <div className="text-[11px] mb-2" style={{ color: theme.inkMute }}>
            {lastBackup
              ? `마지막 백업: ${new Date(lastBackup).toLocaleDateString('ko-KR')} (${daysSinceBackup}일 전)`
              : '아직 백업한 적이 없어요'}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={exportAll}
              className="py-2 rounded-lg text-sm font-medium flex items-center justify-center gap-1.5"
              style={{ backgroundColor: theme.accent, color: '#FFF' }}>
              <Download size={14} /> 내보내기
            </button>
            <input ref={fileRef} type="file" accept=".json" className="hidden" onChange={handleFile} />
            <button onClick={() => fileRef.current?.click()}
              className="py-2 rounded-lg text-sm font-medium flex items-center justify-center gap-1.5"
              style={{ backgroundColor: theme.card, color: theme.ink, border: `1px solid ${theme.line}` }}>
              <Upload size={14} /> 불러오기
            </button>
          </div>
          <div className="text-[10px] mt-2" style={{ color: theme.inkMute }}>
            주 1회 정도 백업 추천. 파일을 안전한 곳(이메일·클라우드)에 보관하세요.
          </div>
        </div>

        {/* Stats */}
        <div className="rounded-2xl p-3" style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}` }}>
          <div className="font-bold text-sm mb-2" style={{ color: theme.ink }}>현재 저장된 데이터</div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[12px]" style={{ color: theme.inkSoft }}>
            <div>회원: <span className="font-bold" style={{ color: theme.ink }}>{members.length}명</span></div>
            <div>체험자: <span className="font-bold" style={{ color: theme.ink }}>{trials.length}명</span></div>
            <div>수업 일정: <span className="font-bold" style={{ color: theme.ink }}>{Object.keys(sessions).length}개</span></div>
            <div>수업 기록: <span className="font-bold" style={{ color: theme.ink }}>{Object.keys(classLog).length}일</span></div>
          </div>
        </div>

        {/* 🔧 임시 진단/복구 도구 */}
        <div className="rounded-2xl p-3" style={{ backgroundColor: '#FFF4E6', border: `1px solid #F5C46B` }}>
          <div className="font-bold text-sm mb-2" style={{ color: '#8B5A1F' }}>🔧 데이터 진단 & 복구</div>
          <div className="text-[11px] mb-3" style={{ color: '#8B5A1F' }}>
            화면 데이터가 이상하면 먼저 [진단]으로 localStorage 백업 확인. 데이터가 있으면 [localStorage → 화면 복구]로 복구하세요.
          </div>
          {/* 수강권 자동 복구 */}
          <button
            onClick={async () => {
              if (!confirm('수강권 데이터를 자동으로 복구합니다.\n\n• 패스 초과 사용분 → 다음 패스로 이동 (passId 포함)\n• 미래 날짜 출석 → 예약 확정으로 복구\n\n계속할까요?')) return;
              const todayStr = toYMD(new Date());
              let newSessions = { ...sessions };
              let totalChanges = 0;

              for (const m of members) {
                const passes = [...(m.passes || [])].sort((a, b) =>
                  (a.startDate||'').localeCompare(b.startDate||''));
                
                let overflow = []; // { date, fromPassId }
                let memberChanged = false;
                
                const fixedPasses = passes.map(p => {
                  // 이전 패스 overflow 날짜 + 기존 sessionDates 합치기
                  const incomingDates = overflow.map(o => o.date);
                  const incomingFromPassId = overflow.length > 0 ? overflow[0].fromPassId : null;
                  let sd = [...new Set([...(p.sessionDates || []), ...incomingDates])].sort();
                  overflow = [];
                  const total = p.totalSessions || 0;

                  // 넘어온 날짜의 세션 참여자 passId를 현재 패스로 변경
                  if (incomingDates.length > 0 && incomingFromPassId) {
                    Object.keys(newSessions).forEach(key => {
                      const dateStr = key.split('_')[0];
                      if (!incomingDates.includes(dateStr)) return;
                      const sess = newSessions[key];
                      const newParts = (sess.participants || []).map(pp => {
                        if (pp.memberId === m.id && pp.passId === incomingFromPassId) {
                          return { ...pp, passId: p.id };
                        }
                        return pp;
                      });
                      if (JSON.stringify(newParts) !== JSON.stringify(sess.participants)) {
                        newSessions[key] = { ...sess, participants: newParts };
                        totalChanges++;
                      }
                    });
                    memberChanged = true;
                  }

                  // 미래 날짜 sessionDates에서 제거
                  const futureDates = sd.filter(d => d > todayStr);
                  if (futureDates.length > 0) {
                    sd = sd.filter(d => d <= todayStr);
                    memberChanged = true;
                    totalChanges += futureDates.length;
                  }

                  // totalSessions 초과분 → 다음 패스로 overflow
                  if (total > 0 && sd.length > total) {
                    const excess = sd.slice(total);
                    overflow = excess.map(d => ({ date: d, fromPassId: p.id }));
                    sd = sd.slice(0, total);
                    memberChanged = true;
                    totalChanges++;
                  }

                  return { ...p, sessionDates: sd, usedSessions: sd.length };
                });

                if (memberChanged) {
                  const updated = { ...m, passes: fixedPasses };
                  await new Promise(resolve => {
                    setMembers(prev => {
                      const next = prev.map(x => x.id === m.id ? updated : x);
                      saveKey(K.members, next).then(resolve);
                      return next;
                    });
                  });
                }
              }

              // 미래 attended 세션 → reserved
              Object.keys(newSessions).forEach(key => {
                const date = key.split('_')[0];
                if (date <= todayStr) return;
                const sess = newSessions[key];
                const newParts = (sess.participants || []).map(p =>
                  p.status === 'attended' ? { ...p, status: 'reserved' } : p
                );
                if (newParts.some((p, i) => p.status !== sess.participants[i]?.status)) {
                  newSessions[key] = { ...sess, participants: newParts };
                  totalChanges++;
                }
              });

              setSessions(newSessions);
              await saveKey(K.sessions, newSessions);

              if (totalChanges === 0) { toast('수정할 데이터가 없어요'); return; }
              toast(`✓ 복구 완료 (${totalChanges}건 수정). 새로고침해주세요.`);
            }}
            className="w-full py-2 rounded-lg text-sm font-medium mb-2"
            style={{ backgroundColor: '#4A7A5C', color: '#FFF' }}>
            🔄 수강권 자동 복구 (초과분 이동 + passId 수정)
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => {
                const keys = ['sosun:members:v8', 'sosun:sessions:v8', 'sosun:classlog:v8', 'sosun:trials:v8'];
                const report = keys.map(key => {
                  const v = localStorage.getItem(key);
                  if (!v) return `${key}: 없음`;
                  try {
                    const parsed = JSON.parse(v);
                    if (Array.isArray(parsed)) return `${key.split(':')[1]}: ${parsed.length}개`;
                    if (typeof parsed === 'object') return `${key.split(':')[1]}: ${Object.keys(parsed).length}개`;
                    return `${key.split(':')[1]}: 있음`;
                  } catch { return `${key}: 손상`; }
                }).join('\n');
                alert('localStorage 백업 상태:\n\n' + report);
              }}
              className="py-2 rounded-lg text-sm font-medium"
              style={{ backgroundColor: '#FFF', color: '#8B5A1F', border: '1px solid #F5C46B' }}>
              📋 진단
            </button>
            <button
              onClick={async () => {
                if (!confirm('localStorage 백업 데이터를 화면과 Supabase로 복원합니다. 진행할까요?')) return;
                try {
                  const lm = localStorage.getItem('sosun:members:v8');
                  const ls = localStorage.getItem('sosun:sessions:v8');
                  const lc = localStorage.getItem('sosun:classlog:v8');
                  const lt = localStorage.getItem('sosun:trials:v8');
                  if (!lm && !ls && !lc && !lt) {
                    alert('localStorage에 백업이 없어요.');
                    return;
                  }
                  const m = lm ? JSON.parse(lm) : [];
                  const s = ls ? JSON.parse(ls) : {};
                  const c = lc ? JSON.parse(lc) : {};
                  const t = lt ? JSON.parse(lt) : [];
                  setMembers(m); setSessions(s); setClassLog(c); setTrials(t);
                  await saveKey(K.members, m);
                  await saveKey(K.sessions, s);
                  await saveKey(K.classlog, c);
                  await saveKey(K.trials, t);
                  alert(`복구 완료!\n회원 ${m.length}명, 일정 ${Object.keys(s).length}개, 수업기록 ${Object.keys(c).length}일, 체험자 ${t.length}명`);
                  toast?.('localStorage 데이터 복구 완료');
                } catch (e) {
                  alert('복구 실패: ' + e.message);
                  console.error(e);
                }
              }}
              className="py-2 rounded-lg text-sm font-medium"
              style={{ backgroundColor: '#C26B4A', color: '#FFF' }}>
              💾 복구
            </button>
          </div>
        </div>

        <div className="text-[10px] text-center" style={{ color: theme.inkMute }}>
          소선요가 · So-Seon · v3

        <button onClick={() => { sbSignOut(); window.location.reload(); }}
          className="w-full py-2 rounded-lg text-[12px] mt-2"
          style={{ color: theme.danger, border: `1px solid ${theme.danger}44` }}>
          로그아웃
        </button>
        </div>

        {importMode === 'ask' && pendingImport && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4"
            style={{ backgroundColor: '#1F2A22CC' }}
            onClick={() => { setImportMode(null); setPendingImport(null); }}>
            <div onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl p-4 shadow-2xl"
              style={{ backgroundColor: theme.card }}>
              <div className="font-bold mb-2" style={{ color: theme.ink }}>복원 방식 선택</div>
              <div className="text-[12px] mb-3" style={{ color: theme.inkSoft }}>
                파일에 회원 {pendingImport.members?.length || 0}명, 체험자 {pendingImport.trials?.length || 0}명이 있어요.
              </div>
              <div className="space-y-2">
                <button onClick={() => confirmImport('overwrite')}
                  className="w-full py-2.5 rounded-lg text-sm font-medium"
                  style={{ backgroundColor: theme.danger, color: '#FFF' }}>
                  덮어쓰기 (현재 데이터 삭제)
                </button>
                <button onClick={() => confirmImport('merge')}
                  className="w-full py-2.5 rounded-lg text-sm font-medium"
                  style={{ backgroundColor: theme.accent, color: '#FFF' }}>
                  합치기 (같은 ID면 파일 내용으로 교체)
                </button>
                <button onClick={() => { setImportMode(null); setPendingImport(null); }}
                  className="w-full py-2 rounded-lg text-sm"
                  style={{ color: theme.inkSoft }}>
                  취소
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

/* =========================================================
   Main App
   ========================================================= */
export default function App() {
  const [tab, setTab] = useState('home');
  const [pendingOpenId, setPendingOpenId] = useState(null);
  const goto = (nextTab, opts) => {
    setTab(nextTab);
    if (opts?.openId) setPendingOpenId(opts.openId);
  };
  const [members, setMembers] = useState([]);
  const [sessions, setSessions] = useState({});
  const [classLog, setClassLog] = useState({});
  const [trials, setTrials] = useState([]);
  const [dashDismiss, setDashDismiss] = useState({});
  const [toastMsg, setToastMsg] = useState('');
  const [smsDialog, setSmsDialog] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [smsConfirmed, setSmsConfirmed] = useState({});
  const [groupSlots, setGroupSlots] = useState(DEFAULT_GROUP_SLOTS);
  // 수수료율 설정 (카드사별 실측치 기본값)
  const DEFAULT_FEE_RATES = { 카드: 0.0215, 신한카드: 0.0215, 체크카드: 0.015, 지역화폐: 0.0151, 계좌이체: 0, 현금: 0 };
  const [feeRates, setFeeRates] = useState(DEFAULT_FEE_RATES);
  const [closedDays, setClosedDays] = useState([]); // [{date: 'YYYY-MM-DD', reason: '...'}]
  const [careLog, setCareLog] = useState({}); // 관리 탭 연락 기록
  const [ready, setReady] = useState(false);
  const [authed, setAuthed] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const toast = (m) => setToastMsg(m);
  const onSendSMS = (payload) => setSmsDialog(payload);

  // 💾 저장 실패 감지 → 화면 위 경고 띠
  const [saveFailed, setSaveFailed] = useState(false);
  const [retrying, setRetrying] = useState(false);
  useEffect(() => {
    const onFail = () => setSaveFailed(true);
    const onOk = () => setSaveFailed(false);
    window.addEventListener('sosun-save-failed', onFail);
    window.addEventListener('sosun-save-ok', onOk);
    return () => {
      window.removeEventListener('sosun-save-failed', onFail);
      window.removeEventListener('sosun-save-ok', onOk);
    };
  }, []);
  // 🔐 로그인 유지: 40분마다 + 앱으로 돌아올 때 토큰 미리 갱신
  useEffect(() => {
    if (!authed) return;
    const refresh = () => { sbEnsureFreshToken(); };
    const iv = setInterval(refresh, 40 * 60 * 1000);
    const onVis = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(iv); document.removeEventListener('visibilitychange', onVis); };
  }, [authed]);
  
  // 🔙 탭 전환 시 스택에 push (뒤로가기 시 이전 탭으로 돌아감)
  // - 탭이 바뀔 때마다 이전 탭으로 돌아갈 수 있는 close 등록
  // - 모달은 자체적으로 push/remove하므로 자동으로 우선 처리됨
  const prevTabRef = useRef('home');
  useEffect(() => {
    if (!authed) return;
    sosunBackStack.init();
    const prev = prevTabRef.current;
    if (tab !== prev) {
      // 이전 탭으로 돌아가는 close 등록
      const id = sosunBackStack.push(() => {
        setTab(prev);
      });
      prevTabRef.current = tab;
      return () => sosunBackStack.remove(id);
    }
  }, [tab, authed]);
  
  // 새로고침 - Supabase에서 모든 데이터 다시 가져오기
  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await loadAll();
      toast('✓ 새로고침 완료');
    } catch (e) {
      console.error('refresh 실패', e);
      toast('⚠️ 새로고침 실패');
    } finally {
      setRefreshing(false);
    }
  };

  // 가벼운 자동 출석 처리 — 현재 sessions state 기준으로 시간 지난 reserved → attended
  // (loadAll 전체를 다시 안 돌리고 sessions만 빠르게 갱신)
  const autoMarkAttendance = async () => {
    try {
      const now = new Date();
      const todayYMD = toYMD(now);
      let sessionsChanged = false;
      let membersChanged = false;
      const updatedSessions = { ...sessions };
      // 회원 데이터도 같이 갱신 (패스 차감)
      const memberMap = new Map((members || []).map(m => [m.id, m]));
      // 이번 실행에서 새로 차감해야 할 항목 모음: memberId → [{passId, date}]
      const pendingCharges = new Map();

      Object.keys(updatedSessions).forEach(key => {
        const s = updatedSessions[key];
        if (!s?.date || !s?.time || !s?.participants) return;
        try {
          const sessionEnd = fromYMDHM(s.date, s.time);
          sessionEnd.setHours(sessionEnd.getHours() + 1);
          if (now <= sessionEnd) return;
          let partsChanged = false;
          const newParts = s.participants.map(p => {
            if (p.cancelled) return p;
            if (p.status !== 'reserved') return p;
            if (p.isTrial) return p;
            if (!p.memberId) return p;

            // passId 있으면 기존대로 attended만
            if (p.passId) {
              partsChanged = true;
              return { ...p, status: 'attended' };
            }

            // passId 없음 → 회원의 활성 패스 중 회수 남은 거 자동 매칭
            const member = memberMap.get(p.memberId);
            if (!member?.passes?.length) return p;
            const valid = member.passes.filter(pp =>
              !pp.archived && pp.startDate && pp.expiryDate
              && pp.startDate <= s.date && pp.expiryDate >= s.date
            );
            const hasRoom = pp => (pp.sessionDates || []).length < (pp.totalSessions || 0);
            // 수업 종류에 맞는 수강권으로만 차감 (소그룹 ↔ 개인 섞이지 않게)
            const cat = (s.category === 'private' || p.classType === '개인') ? 'private' : 'group';
            const sameCat = valid.filter(pp => pp.category === cat || (cat === 'group' && !pp.category));
            const matched = sameCat.find(pp => hasRoom(pp)) || sameCat[0];
            if (!matched) {
              // 매칭 패스 없으면 attended만 박고 차감은 안 함
              partsChanged = true;
              return { ...p, status: 'attended' };
            }

            // 차감 예약 (members 한 번에 업데이트)
            if (!pendingCharges.has(p.memberId)) pendingCharges.set(p.memberId, []);
            pendingCharges.get(p.memberId).push({ passId: matched.id, date: s.date });

            partsChanged = true;
            return { ...p, status: 'attended', passId: matched.id };
          });
          if (partsChanged) {
            updatedSessions[key] = { ...s, participants: newParts };
            sessionsChanged = true;
          }
        } catch (e) { /* skip */ }
      });

      // 패스 차감 적용
      let updatedMembers = members;
      if (pendingCharges.size > 0) {
        updatedMembers = members.map(m => {
          const charges = pendingCharges.get(m.id);
          if (!charges?.length) return m;
          const newPasses = (m.passes || []).map(pp => {
            const my = charges.filter(c => c.passId === pp.id);
            if (!my.length) return pp;
            const existing = new Set(pp.sessionDates || []);
            const toAdd = my.filter(c => !existing.has(c.date)).map(c => c.date);
            if (!toAdd.length) return pp;
            const newDates = [...(pp.sessionDates || []), ...toAdd].sort();
            return {
              ...pp,
              sessionDates: newDates,
              usedSessions: Math.min(pp.totalSessions || 0, (pp.usedSessions || 0) + toAdd.length),
            };
          });
          return { ...m, passes: newPasses };
        });
        membersChanged = true;
      }

      if (sessionsChanged) {
        setSessions(updatedSessions);
        await saveKey(K.sessions, updatedSessions);
      }
      if (membersChanged) {
        setMembers(updatedMembers);
        await saveKey(K.members, updatedMembers);
      }
      if (sessionsChanged || membersChanged) {
        console.log('[auto] 자동 출석 + 차감 처리', { sessionsChanged, membersChanged });
      }
    } catch (e) {
      console.warn('autoMarkAttendance 실패', e);
    }
  };

  // 1분마다 + 앱 포커스 복귀 시 자동 출석 처리
  useEffect(() => {
    if (!authed) return;
    const interval = setInterval(() => { autoMarkAttendance(); }, 60000); // 1분
    const onVisible = () => { if (document.visibilityState === 'visible') autoMarkAttendance(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [authed, sessions, members]);

  const loadAll = async () => {
    // 먼저 4개 핵심 데이터 로드 (loadKey가 자동 마이그레이션 처리)
    const [m, s, c, t, dd] = await Promise.all([
      loadKey(K.members, null),
      loadKey(K.sessions, null),
      loadKey(K.classlog, null),
      loadKey(K.trials, null),
      loadKey(K.dashDismiss, {}),
    ]);
    
    const seeded = await loadKey(K.seeded, false);
    
    // 데이터 결정: 로드된 게 있으면 그것 사용, 없으면 SEED
    let finalM, finalS, finalC, finalT;
    if (m !== null || s !== null || c !== null || t !== null) {
      // 어딘가에 데이터가 있음 (Supabase 또는 localStorage 마이그레이션됨)
      finalM = m || [];
      finalS = s || {};
      finalC = c || {};
      finalT = t || [];
      // seeded 플래그가 안 켜져있으면 켜주기
      if (!seeded) await saveKey(K.seeded, true);
    } else if (!seeded) {
      // 정말 빈 상태 - SEED로 초기화
      finalM = SEED_MEMBERS;
      finalS = buildSeedSessions();
      finalC = SEED_CLASSLOG;
      finalT = SEED_TRIALS.map(tr => ({ id: uid(), ...tr, createdAt: tr.date || toYMD(new Date()) }));
      await saveKey(K.members, finalM);
      await saveKey(K.sessions, finalS);
      await saveKey(K.classlog, finalC);
      await saveKey(K.trials, finalT);
      await saveKey(K.seeded, true);
    } else {
      // seeded는 true인데 데이터가 없음 (이상한 상태) - 빈 상태로
      finalM = []; finalS = {}; finalC = {}; finalT = [];
    }
    
    const sc = await loadKey(K.smsConfirmed, {});
    const gs = await loadKey(K.groupSlots, DEFAULT_GROUP_SLOTS);
    const cd = await loadKey(K.closedDays, []);
    const cl = await loadKey(K.careLog, {});
    const fr = await loadKey(K.feeRates, null);
    if (fr) setFeeRates(fr);
    
    // 마이그레이션: 미래 날짜 sessions의 차감을 되돌리고 status를 'reserved'로 설정
    const migrationFlag = await loadKey({ lkey: 'sosun:migration:reserved-fix:v1', table: 'settings', id: 'migration_reserved_fix_v1' }, false);
    let migratedM = finalM;
    let migratedS = finalS;
    if (!migrationFlag) {
      const todayStr = toYMD(new Date());
      const adjustments = {}; // { memberId|passId: 되돌릴 회수 }
      const sessionsCopy = { ...finalS };
      
      Object.keys(sessionsCopy).forEach(key => {
        const sess = sessionsCopy[key];
        if (!sess || !sess.participants) return;
        if (sess.date <= todayStr) return; // 과거/오늘은 건드리지 않음
        
        // 미래 날짜 - 참석자들 status를 reserved로 (없으면)
        const newParts = sess.participants.map(p => {
          if (p.status) return p; // 이미 status 있으면 패스
          if (p.cancelled) return p; // 취소 처리된 것도 패스
          // 차감된 회원 (memberId + passId 있음) → 차감 되돌림
          if (p.memberId && p.passId) {
            const k = `${p.memberId}|${p.passId}`;
            adjustments[k] = (adjustments[k] || 0) + 1;
          }
          return { ...p, status: 'reserved' };
        });
        sessionsCopy[key] = { ...sess, participants: newParts };
      });
      
      // 회원 데이터 보정
      if (Object.keys(adjustments).length > 0) {
        migratedM = finalM.map(m => ({
          ...m,
          passes: (m.passes || []).map(p => {
            const k = `${m.id}|${p.id}`;
            if (!(k in adjustments)) return p;
            const newUsed = Math.max(0, p.usedSessions - adjustments[k]);
            // 미래 날짜는 sessionDates에서 제거
            const sessionDates = (p.sessionDates || []).filter(d => d <= toYMD(new Date()));
            return { ...p, usedSessions: newUsed, sessionDates };
          }),
        }));
        migratedS = sessionsCopy;
        await saveKey(K.members, migratedM);
        await saveKey(K.sessions, migratedS);
        console.log('[migration] 미래 예약 차감 보정 완료', adjustments);
      }
      await saveKey({ lkey: 'sosun:migration:reserved-fix:v1', table: 'settings', id: 'migration_reserved_fix_v1' }, true);
    }
    
    // 마이그레이션 v2: 체험자 일정 자동 등록 (이미 등록됐지만 sessions에 없는 체험자)
    const trialsMigFlag = await loadKey({ lkey: 'sosun:migration:trials-to-sessions:v1', table: 'settings', id: 'migration_trials_to_sessions_v1' }, false);
    if (!trialsMigFlag) {
      const sessionsCopy2 = { ...migratedS };
      let added = 0;
      finalT.forEach(t => {
        if (!t.date || !t.time) return;
        if (t.status === '회원전환') return; // 회원 전환된 건 별도
        const key = `${t.date}_${t.time}`;
        const sess = sessionsCopy2[key] || { date: t.date, time: t.time, participants: [] };
        const already = sess.participants?.some(p => p.memberName === t.name && p.isTrial);
        if (already) return;
        sess.participants = [...(sess.participants || []), {
          memberName: t.name,
          isTrial: true,
          status: 'reserved',
        }];
        sessionsCopy2[key] = sess;
        added++;
      });
      if (added > 0) {
        migratedS = sessionsCopy2;
        await saveKey(K.sessions, migratedS);
        console.log('[migration] 체험자 일정 등록', added, '명');
      }
      await saveKey({ lkey: 'sosun:migration:trials-to-sessions:v1', table: 'settings', id: 'migration_trials_to_sessions_v1' }, true);
    }
    
    // 마이그레이션 v3: 수강권 사용 회수 sessions와 동기화
    // v3로 올림 - 시간 기준 자동 차감 판정 도입 후 데이터 재보정
    const passSyncFlag = await loadKey({ lkey: 'sosun:migration:pass-sync:v3', table: 'settings', id: 'migration_pass_sync_v3' }, false);
    if (!passSyncFlag) {
      // 회원별 / 수강권별로 sessions에서 차감 대상 회수 카운트
      // (isPartCharged 헬퍼 사용 — saveSession과 완전히 동일한 판정)
      const usageMap = {}; // { 'memberId|passId': { count, dates: [] } }
      Object.values(migratedS).forEach(s => {
        const sessionDT = { date: s.date, time: s.time };
        (s.participants || []).forEach(p => {
          if (!p.memberId || !p.passId) return;
          if (p.isTrial) return;
          if (!isPartCharged(p, sessionDT)) return;
          const key = `${p.memberId}|${p.passId}`;
          if (!usageMap[key]) usageMap[key] = { count: 0, dates: [] };
          usageMap[key].count++;
          usageMap[key].dates.push(s.date);
        });
      });
      
      // 회원별로 수강권 업데이트
      let updated = 0;
      const newMembers = migratedM.map(m => {
        if (!m.passes || m.passes.length === 0) return m;
        const newPasses = m.passes.map(p => {
          const key = `${m.id}|${p.id}`;
          const usage = usageMap[key] || { count: 0, dates: [] };
          const sortedNew = [...usage.dates].sort();
          const sortedOld = [...(p.sessionDates || [])].sort();
          // 회수와 날짜 둘 다 일치하면 skip
          if (usage.count === p.usedSessions && JSON.stringify(sortedNew) === JSON.stringify(sortedOld)) return p;
          updated++;
          return {
            ...p,
            usedSessions: usage.count,
            sessionDates: sortedNew,
          };
        });
        return { ...m, passes: newPasses };
      });
      
      if (updated > 0) {
        migratedM = newMembers;
        await saveKey(K.members, migratedM);
        console.log('[migration] 수강권 동기화', updated, '건');
      }
      await saveKey({ lkey: 'sosun:migration:pass-sync:v3', table: 'settings', id: 'migration_pass_sync_v3' }, true);
    }
    
    // 마이그레이션 v2: 기존 sessions의 메모/수업기록 → 회원별 progressLog 일괄 동기화
    // (자동 동기화는 새 입력부터 적용되니, 옛 데이터는 한 번만 일괄 처리)
    const progressSyncFlag = await loadKey({ lkey: 'sosun:migration:progress-sync:v2', table: 'settings', id: 'migration_progress_sync_v2' }, false);
    if (!progressSyncFlag) {
      let progressUpdated = 0;
      const newProgressMembers = migratedM.map(m => {
        const log = [...(m.progressLog || [])];
        let memberChanged = false;
        // 이 회원이 참여한 모든 sessions
        Object.values(migratedS).forEach(s => {
          if (!s?.date || !s?.time || !s.participants) return;
          const part = s.participants.find(p => p.memberId === m.id);
          if (!part) return;
          if (part.isTrial) return;
          
          const note = (s.note || '').trim();
          const classNote = (s.classNote || '').trim();
          if (!note && !classNote) return;
          
          // 자동 생성 ID
          const entryId = `auto_${s.date}_${s.time}_${m.id}`;
          const existingIdx = log.findIndex(e => e.id === entryId);
          
          const sn = part.sessionNumber;
          const pass = (m.passes || []).find(p => p.id === part.passId);
          const isPrivate = pass?.category === 'private';
          const classType = isPrivate 
            ? `개인레슨${sn ? ` ${sn}회차` : ''}`
            : `소그룹${sn ? ` ${sn}회차` : ''}`;
          
          const entry = {
            id: entryId,
            date: s.date,
            classType,
            afterChange: classNote,
            memo: note,
            bodyState: existingIdx >= 0 ? (log[existingIdx].bodyState || '') : '',
            autoGenerated: true,
          };
          
          if (existingIdx >= 0) {
            // 이미 있는 자동 엔트리는 빈 필드만 채우고 기존 내용 보존
            const old = log[existingIdx];
            log[existingIdx] = {
              ...old,
              afterChange: old.afterChange || entry.afterChange,
              memo: old.memo || entry.memo,
              classType: old.classType || entry.classType,
            };
          } else {
            log.push(entry);
          }
          memberChanged = true;
        });
        
        if (memberChanged) {
          progressUpdated++;
          // 날짜순 정렬 (최신 위)
          log.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
          return { ...m, progressLog: log };
        }
        return m;
      });
      
      if (progressUpdated > 0) {
        migratedM = newProgressMembers;
        await saveKey(K.members, migratedM);
        console.log('[migration] 경과 동기화 v2', progressUpdated, '명');
      }
      await saveKey({ lkey: 'sosun:migration:progress-sync:v2', table: 'settings', id: 'migration_progress_sync_v2' }, true);
    }
    
    // 마이그레이션 v3: classLog (수업기록 탭의 옛 기록) → sessions의 classNote + 회원 progressLog 일괄 동기화
    // 사장님이 수업기록 탭에 입력한 옛 내용을 일정 카드와 회원 경과에 일괄 반영
    const classLogSyncFlag = await loadKey({ lkey: 'sosun:migration:classlog-sync:v1', table: 'settings', id: 'migration_classlog_sync_v1' }, false);
    if (!classLogSyncFlag) {
      const cl = finalC || {};
      let sessionsTouched = false;
      const newSess = { ...migratedS };
      // classLog → sessions의 classNote (일정 카드에 표시되도록)
      Object.entries(cl).forEach(([dateStr, entries]) => {
        if (!Array.isArray(entries)) return;
        entries.forEach(e => {
          if (!e.time || !e.content) return;
          const sessKey = `${dateStr}_${e.time}`;
          const sess = newSess[sessKey];
          if (!sess) return;
          if (!sess.classNote || sess.classNote.trim() === '') {
            newSess[sessKey] = { ...sess, classNote: e.content };
            sessionsTouched = true;
          }
        });
      });
      
      if (sessionsTouched) {
        migratedS = newSess;
        await saveKey(K.sessions, migratedS);
      }
      
      // sessions의 classNote → 회원 progressLog의 afterChange (경과 탭에 반영)
      let progressTouched = 0;
      const updatedM = migratedM.map(m => {
        if (!m.passes || m.passes.length === 0) return m;
        const log = [...(m.progressLog || [])];
        let memberChanged = false;
        Object.values(migratedS).forEach(s => {
          if (!s?.date || !s?.time || !s.participants) return;
          const part = s.participants.find(p => p.memberId === m.id);
          if (!part) return;
          if (part.isTrial) return;
          const classNote = (s.classNote || '').trim();
          const note = (s.note || '').trim();
          if (!classNote && !note) return;
          
          const entryId = `auto_${s.date}_${s.time}_${m.id}`;
          const existingIdx = log.findIndex(e => e.id === entryId);
          
          const sn = part.sessionNumber;
          const pass = (m.passes || []).find(p => p.id === part.passId);
          const isPrivate = pass?.category === 'private';
          const classType = isPrivate 
            ? `개인레슨${sn ? ` ${sn}회차` : ''}`
            : `소그룹${sn ? ` ${sn}회차` : ''}`;
          
          if (existingIdx >= 0) {
            const old = log[existingIdx];
            // 비어있는 필드만 채움 (기존 사용자 입력 보존)
            const newAfter = old.afterChange || classNote;
            const newMemo = old.memo || note;
            if (newAfter !== old.afterChange || newMemo !== old.memo) {
              log[existingIdx] = { ...old, afterChange: newAfter, memo: newMemo, classType: old.classType || classType };
              memberChanged = true;
            }
          } else {
            log.push({
              id: entryId,
              date: s.date,
              classType,
              afterChange: classNote,
              memo: note,
              bodyState: '',
              autoGenerated: true,
            });
            memberChanged = true;
          }
        });
        if (memberChanged) {
          progressTouched++;
          log.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
          return { ...m, progressLog: log };
        }
        return m;
      });
      
      if (progressTouched > 0) {
        migratedM = updatedM;
        await saveKey(K.members, migratedM);
        console.log('[migration] classLog 일괄 동기화', progressTouched, '명');
      }
      await saveKey({ lkey: 'sosun:migration:classlog-sync:v1', table: 'settings', id: 'migration_classlog_sync_v1' }, true);
    }
    
    // 마이그레이션: 체험 → 회원 전환된 회원의 메모에 체험 이력 자동 추가
    // (한아름님처럼 옛 데이터 정리 - 메모가 비어있거나 짧으면 체험 이력 추가)
    const trialHistoryFlag = await loadKey({ lkey: 'sosun:migration:trial-history:v1', table: 'settings', id: 'migration_trial_history_v1' }, false);
    if (!trialHistoryFlag) {
      const buildTrialHistoryNote = (trial) => {
        const parts = [];
        if (trial.date && trial.time) parts.push(`${trial.date} ${fmtTime24(trial.time)} 체험`);
        else if (trial.date) parts.push(`${trial.date} 체험`);
        if (trial.source) parts.push(`유입: ${trial.source}`);
        if (trial.paid === true) parts.push('체험비 입금완료');
        else if (trial.paid === false) parts.push('체험비 미입금');
        if (trial.experience) parts.push(`요가 경험: ${trial.experience}`);
        if (trial.painPoints) parts.push(`통증: ${trial.painPoints}`);
        if (trial.memo) parts.push(`체험 메모: ${trial.memo}`);
        return parts.join(' · ');
      };
      
      let trialHistoryUpdated = 0;
      const newMembersWithHistory = migratedM.map(m => {
        // 이 회원이 체험 → 전환된 케이스인지 찾기
        const trial = (finalT || []).find(t => 
          t.status === '회원전환' && t.convertedToMemberId === m.id
        );
        if (!trial) return m;
        
        const trialNote = buildTrialHistoryNote(trial);
        if (!trialNote) return m;
        
        const currentNotes = (m.notes || '').trim();
        // 이미 체험 정보가 들어있으면 스킵 (중복 방지)
        if (currentNotes.includes('체험') && currentNotes.includes('유입') === false) {
          // 옛 형식의 짧은 메모만 있으면 → 체험 이력 추가
        }
        if (currentNotes.includes(trialNote)) return m; // 이미 동일 내용 있으면 스킵
        if (currentNotes.includes('유입:') && currentNotes.includes('요가 경험:')) return m; // 이미 풍부하면 스킵
        
        // 메모 합치기 (기존 메모 + 체험 이력)
        const newNotes = currentNotes 
          ? `${currentNotes}\n\n${trialNote}`
          : trialNote;
        trialHistoryUpdated++;
        return { ...m, notes: newNotes };
      });
      
      if (trialHistoryUpdated > 0) {
        migratedM = newMembersWithHistory;
        await saveKey(K.members, migratedM);
        console.log('[migration] 체험 이력 메모 추가', trialHistoryUpdated, '명');
      }
      await saveKey({ lkey: 'sosun:migration:trial-history:v1', table: 'settings', id: 'migration_trial_history_v1' }, true);
    }
    
    // 매번 실행: 체험 시간 + 1시간 지났는데 '예약확정' 상태면 '수업완료'로 자동 변경
    // 단, sessions에 같은 회원/날짜로 등록된 슬롯이 있으면 그 슬롯의 시간을 우선 사용 (trial의 time이 잘못 박혔을 수 있음)
    const now = new Date();
    let trialsChanged = false;
    const updatedTrials = finalT.map(t => {
      if (t.status !== '예약확정') return t;
      if (!t.date || !t.time) return t;
      try {
        // sessions에서 이 체험 회원의 실제 슬롯 찾기 (이름 + 날짜 기준)
        let actualTime = t.time;
        Object.entries(migratedS).forEach(([key, sess]) => {
          if (!key.startsWith(t.date + '_')) return;
          const found = (sess?.participants || []).some(p => 
            p.isTrial && p.memberName === t.name
          );
          if (found) {
            actualTime = key.split('_')[1] || t.time;
          }
        });
        const trialEnd = fromYMDHM(t.date, actualTime);
        trialEnd.setHours(trialEnd.getHours() + 1);
        if (now > trialEnd) {
          trialsChanged = true;
          return { ...t, status: '수업완료' };
        }
      } catch (e) { console.warn('체험 자동완료 처리 실패', t?.id, e); }
      return t;
    });
    let migT = finalT;
    if (trialsChanged) {
      migT = updatedTrials;
      await saveKey(K.trials, migT);
      console.log('[auto] 체험 자동 수업완료 처리');
    }
    
    // 취소 체험자 sessions 동기화
    let trialSessionsSynced = false;
    const syncedSessions = { ...migratedS };
    Object.keys(syncedSessions).forEach(key => {
      const s = syncedSessions[key];
      if (!s?.participants) return;
      const newParts = s.participants.map(p => {
        if (!p.isTrial) return p;
        const matchedTrial = migT.find(t => 
          t.name === p.memberName && t.date === s.date && t.time === s.time
        );
        if (!matchedTrial) return p;
        // 취소면 cancelled, 아니면 그대로
        if ((matchedTrial.status === '취소' || matchedTrial.status === '미참석') && !p.cancelled) {
          trialSessionsSynced = true;
          return { ...p, cancelled: 'cancelled' };
        }
        if (matchedTrial.status !== '취소' && matchedTrial.status !== '미참석' && p.cancelled) {
          trialSessionsSynced = true;
          const { cancelled, ...rest } = p;
          return rest;
        }
        return p;
      });
      syncedSessions[key] = { ...s, participants: newParts };
    });
    if (trialSessionsSynced) {
      migratedS = syncedSessions;
      await saveKey(K.sessions, migratedS);
    }
    
    // 마이그레이션 v4: 김은화 스타터→개인레슨5 전환 시 출석 이력 옮기기
    const kuhMigFlag = await loadKey({ lkey: 'sosun:migration:kuh-pass-merge:v2', table: 'settings', id: 'migration_kuh_pass_merge_v2' }, false);
    if (!kuhMigFlag) {
      const kuhSessions = { ...migratedS };
      let changed = false;
      Object.keys(kuhSessions).forEach(key => {
        const s = kuhSessions[key];
        if (!s?.participants) return;
        const newParts = s.participants.map(p => {
          if (p.memberId === 'm_kimunhwa' && p.passId === 'p_kuh_starter') {
            changed = true;
            return { ...p, passId: 'p_kuh_private5', totalSessions: 5 };
          }
          return p;
        });
        if (changed) kuhSessions[key] = { ...s, participants: newParts };
      });
      if (changed) {
        migratedS = kuhSessions;
        await saveKey(K.sessions, migratedS);
        console.log('[migration] 김은화 수강권 통합 v2');
      }
      
      // 김은화 수강권 직접 보정 (4/5회로)
      const newMembers = migratedM.map(m => {
        if (m.id !== 'm_kimunhwa') return m;
        const newPasses = (m.passes || []).map(p => {
          if (p.id !== 'p_kuh_private5') return p;
          return {
            ...p,
            usedSessions: 4,
            sessionDates: ['2026-04-02', '2026-04-07', '2026-04-21', '2026-04-28'],
          };
        });
        return { ...m, passes: newPasses };
      });
      migratedM = newMembers;
      await saveKey(K.members, migratedM);
      
      await saveKey({ lkey: 'sosun:migration:kuh-pass-merge:v2', table: 'settings', id: 'migration_kuh_pass_merge_v2' }, true);
    }
    
    // 매번 실행: 회원 수업 시간 + 1시간 지났는데 'reserved' 상태면 자동 출석 처리
    let sessionsChanged = false;
    const updatedSessions = { ...migratedS };
    Object.keys(updatedSessions).forEach(key => {
      const s = updatedSessions[key];
      if (!s?.date || !s?.time || !s?.participants) return;
      try {
        const sessionEnd = fromYMDHM(s.date, s.time);
        sessionEnd.setHours(sessionEnd.getHours() + 1);
        if (now <= sessionEnd) return; // 아직 안 지남
        
        // status가 'reserved'인 참석자 → 출석으로 변경
        let participantsChanged = false;
        const newParts = s.participants.map(p => {
          if (p.cancelled) return p;
          if (p.status !== 'reserved') return p;
          if (p.isTrial) return p; // 체험자는 별도 처리
          if (!p.memberId || !p.passId) return p;
          
          // 다음 sn 계산: 같은 passId의 sn 최대값 + 1
          // (마이그레이션이 처리하므로 그냥 status만 변경)
          participantsChanged = true;
          return { ...p, status: 'attended', sessionNumber: p.sessionNumber || null };
        });
        if (participantsChanged) {
          updatedSessions[key] = { ...s, participants: newParts };
          sessionsChanged = true;
        }
      } catch (e) { console.warn('수업 자동출석 처리 실패', key, e); }
    });
    
    let migS = migratedS;
    if (sessionsChanged) {
      migS = updatedSessions;
      await saveKey(K.sessions, migS);
      console.log('[auto] 자동 출석 처리');
    }
    
    // === 매번 실행: 수강권 회수+날짜 일관성 검증 (M5) ===
    // saveSession이 정확하면 변화 없음. 어쩌다 꼬인 데이터 자동 보정.
    {
      const usageMap = {};
      Object.values(migS).forEach(s => {
        if (!s?.date) return;
        const sDT = { date: s.date, time: s.time };
        (s.participants || []).forEach(p => {
          if (!p.memberId || !p.passId || p.isTrial) return;
          if (!isPartCharged(p, sDT)) return;
          const k = `${p.memberId}|${p.passId}`;
          if (!usageMap[k]) usageMap[k] = { count: 0, dates: [] };
          usageMap[k].count++;
          usageMap[k].dates.push(s.date);
        });
      });
      
      // sn 부여 (출석 순서대로)
      Object.keys(usageMap).forEach(k => {
        usageMap[k].dates.sort();
        let sn = 1;
        Object.values(migS).forEach(s => {
          const sDT2 = { date: s.date, time: s.time };
          (s.participants || []).forEach(p => {
            if (`${p.memberId}|${p.passId}` !== k) return;
            if (p.isTrial) return;
            if (!isPartCharged(p, sDT2)) return;
            if (!p.sessionNumber) p.sessionNumber = sn;
            sn = Math.max(sn, p.sessionNumber) + 1;
          });
        });
      });
      
      let drift = 0;
      const verified = migratedM.map(m => {
        if (!m.passes || m.passes.length === 0) return m;
        const newPasses = m.passes.map(p => {
          const key = `${m.id}|${p.id}`;
          const usage = usageMap[key] || { count: 0, dates: [] };
          const sortedNew = [...usage.dates].sort();
          const sortedOld = [...(p.sessionDates || [])].sort();
          if (usage.count === p.usedSessions && JSON.stringify(sortedNew) === JSON.stringify(sortedOld)) return p;
          drift++;
          return { ...p, usedSessions: usage.count, sessionDates: sortedNew };
        });
        return { ...m, passes: newPasses };
      });
      if (drift > 0) {
        migratedM = verified;
        await saveKey(K.members, migratedM);
        console.log(`[auto] 회수 일관성 보정 ${drift}건`);
      }
    }
    
    // === 월요일 19:30 수업 자동 생성 (7/20~연말) ===
    {
      const MON_SESSIONS = [
        '2026-07-20','2026-07-27','2026-08-03','2026-08-10','2026-08-17','2026-08-24','2026-08-31',
        '2026-09-07','2026-09-14','2026-09-21','2026-09-28','2026-10-05','2026-10-12','2026-10-19',
        '2026-10-26','2026-11-02','2026-11-09','2026-11-16','2026-11-23','2026-11-30',
        '2026-12-07','2026-12-14','2026-12-21','2026-12-28',
      ];
      let sessAdded = false;
      MON_SESSIONS.forEach(date => {
        const key = `${date}_19:30`;
        if (!migS[key]) {
          migS = { ...migS, [key]: { date, time: '19:30', category: 'group', participants: [] } };
          sessAdded = true;
        }
      });
      if (sessAdded) await saveKey(K.sessions, migS);
    }

    setMembers(migratedM); setSessions(migS); setClassLog(finalC); setTrials(migT);
    setDashDismiss(dd); setSmsConfirmed(sc);
    setGroupSlots(Array.isArray(gs) && gs.length ? gs : DEFAULT_GROUP_SLOTS);
    setClosedDays(Array.isArray(cd) ? cd : []);
    setCareLog(cl && typeof cl === 'object' ? cl : {});
    setReady(true);
  };

  // 앱 시작 시 세션 복원
  useEffect(() => {
    (async () => {
      try {
        const restored = await sbRestoreSession();
        if (restored) {
          setAuthed(true);
          await loadAll();
        }
        setReady(true);
      } catch (e) {
        console.error('App init error:', e);
        setReady(true);
      }
    })();
  }, []);

  const handleLogin = async () => {
    if (!email || !password) { setLoginError('이메일과 비밀번호를 입력해주세요'); return; }
    setLoginLoading(true);
    setLoginError('');
    const ok = await sbSignIn(email, password);
    if (ok) {
      setAuthed(true);
      await loadAll();
    } else {
      setLoginError('이메일 또는 비밀번호가 올바르지 않아요');
    }
    setLoginLoading(false);
  };

  // 로그인 화면
  if (!authed) {
    return (
      <div className="min-h-screen flex items-center justify-center px-6"
        style={{ backgroundColor: theme.bg }}>
        <div className="w-full max-w-sm">
          <div className="text-center mb-8">
            <div style={{
              fontFamily: theme.serif,
              fontSize: 36, color: theme.ink, letterSpacing: '-0.02em',
            }}>소선요가</div>
            <div className="text-[13px] mt-1" style={{ color: theme.inkMute }}>강사 전용</div>
          </div>
          <div className="space-y-3">
            <input
              type="email" placeholder="이메일" value={email}
              onChange={e => setEmail(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleLogin()}
              className="w-full px-4 py-3 rounded-2xl text-[14px]"
              style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}`, color: theme.ink, outline: 'none' }}
            />
            <input
              type="password" placeholder="비밀번호" value={password}
              onChange={e => setPassword(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleLogin()}
              className="w-full px-4 py-3 rounded-2xl text-[14px]"
              style={{ backgroundColor: theme.card, border: `1px solid ${theme.line}`, color: theme.ink, outline: 'none' }}
            />
            {loginError && (
              <div className="text-[12px] text-center" style={{ color: theme.danger }}>{loginError}</div>
            )}
            <button onClick={handleLogin} disabled={loginLoading}
              className="w-full py-3 rounded-2xl text-[15px] font-bold disabled:opacity-60"
              style={{ backgroundColor: theme.accent, color: '#fff' }}>
              {loginLoading ? '로그인 중...' : '로그인'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: theme.bg }}>
        <div className="text-center">
          <Loader2 size={28} className="animate-spin mx-auto mb-2" style={{ color: theme.accent }} />
          <div className="text-[13px]" style={{ color: theme.inkMute }}>불러오는 중...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ backgroundColor: theme.bg, fontFamily: theme.sans, color: theme.ink }}>
      <style>{`
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { scrollbar-width: none; }
        input[type="date"], input[type="time"] { color: ${theme.ink}; }
        select option { background: ${theme.card}; color: ${theme.ink}; }
        @keyframes sosun-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
      <Header tab={tab} setTab={setTab} onOpenSettings={() => setSettingsOpen(true)} onRefresh={handleRefresh} refreshing={refreshing} />
      {tab === 'home' && (
        <HomeView members={members} setMembers={setMembers} sessions={sessions} setSessions={setSessions} trials={trials}
          classLog={classLog}
          dashDismiss={dashDismiss} setDashDismiss={setDashDismiss}
          smsConfirmed={smsConfirmed}
          closedDays={closedDays}
          groupSlots={groupSlots}
          toast={toast} onSendSMS={onSendSMS} goto={goto}
          onOpenSettings={() => setSettingsOpen(true)} />
      )}
      {tab === 'schedule' && (
        <ScheduleView members={members} setMembers={setMembers}
          sessions={sessions} setSessions={setSessions}
          classLog={classLog} setClassLog={setClassLog}
          groupSlots={groupSlots} setGroupSlots={setGroupSlots}
          trials={trials} setTrials={setTrials}
          closedDays={closedDays} setClosedDays={setClosedDays} toast={toast} goto={goto}
          onSendSMS={onSendSMS} />
      )}
      {tab === 'members' && (
        <MembersView members={members} setMembers={setMembers}
          sessions={sessions} setSessions={setSessions} groupSlots={groupSlots}
          closedDays={closedDays} toast={toast} onSendSMS={onSendSMS}
          pendingOpenId={pendingOpenId} onConsumeOpenId={() => setPendingOpenId(null)} />
      )}
      {tab === 'trials' && (
        <TrialsView trials={trials} setTrials={setTrials}
          members={members} setMembers={setMembers}
          sessions={sessions} setSessions={setSessions}
          groupSlots={groupSlots}
          toast={toast} onSendSMS={onSendSMS} />
      )}
      {tab === 'manage' && (
        <ManageView members={members} sessions={sessions} trials={trials} closedDays={closedDays}
          careLog={careLog} setCareLog={setCareLog} toast={toast} onSendSMS={onSendSMS} />
      )}
      {tab === 'classlog' && (
        <ClassLogView classLog={classLog} setClassLog={setClassLog} sessions={sessions} setSessions={setSessions} members={members} groupSlots={groupSlots} toast={toast} />
      )}
      {tab === 'stats' && (
        <StatsView members={members} trials={trials} sessions={sessions} closedDays={closedDays} feeRates={feeRates} setMembers={setMembers} setSessions={setSessions} toast={toast} />
      )}
      <Toast msg={toastMsg} onDone={() => setToastMsg('')} />
      {saveFailed && (
        <div style={{
          position: 'fixed', left: 12, right: 12, top: 'calc(env(safe-area-inset-top, 0px) + 8px)', zIndex: 9999,
          background: '#B85450', color: '#FFF', borderRadius: 14, padding: '10px 14px',
          display: 'flex', alignItems: 'center', gap: 10, boxShadow: '0 6px 20px rgba(0,0,0,0.2)',
        }}>
          <div style={{ flex: 1, fontSize: 13, lineHeight: 1.4 }}>
            <b>⚠ 서버 저장 실패</b><br />
            <span style={{ fontSize: 11.5, opacity: 0.9 }}>방금 바꾼 내용이 아직 저장되지 않았어요. 앱을 닫지 말고 '다시 저장'을 눌러주세요.</span>
          </div>
          <button disabled={retrying} onClick={async () => {
            setRetrying(true);
            const ok = await retryPendingSaves();
            setRetrying(false);
            toast(ok ? '✓ 저장 완료' : '⚠ 아직 실패 — 인터넷 확인 후 다시 로그인해 주세요');
          }} style={{ background: '#FFF', color: '#B85450', border: 'none', borderRadius: 10, padding: '8px 12px', fontWeight: 700, fontSize: 13, whiteSpace: 'nowrap' }}>
            {retrying ? '저장 중…' : '다시 저장'}
          </button>
        </div>
      )}
      {settingsOpen && (
        <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)}
          members={members} sessions={sessions} classLog={classLog} trials={trials}
          setMembers={setMembers} setSessions={setSessions} setClassLog={setClassLog} setTrials={setTrials}
          groupSlots={groupSlots} setGroupSlots={setGroupSlots}
          feeRates={feeRates} setFeeRates={setFeeRates}
          closedDays={closedDays} setClosedDays={setClosedDays}
          toast={toast} />
      )}
      {smsDialog && (
        <SMSDialog open={!!smsDialog} onClose={() => setSmsDialog(null)}
          phone={smsDialog.phone} name={smsDialog.name} template={smsDialog.template}
          onConfirmed={async () => {
            if (smsDialog.alertId) {
              const now = Date.now();
              const next = { ...smsConfirmed, [smsDialog.alertId]: now };
              setSmsConfirmed(next);
              await saveKey(K.smsConfirmed, next);
              toast('문자 발송 기록됨');
            }
            setSmsDialog(null);
          }} />
      )}
    </div>
  );
}


// ───────── 수강권 수정 모달 ─────────
// ───────── 환불 계산기 모달 ─────────
const NORMAL_PRICE_PER_SESSION = 30000; // 정상가 1회 3만원

function RefundModal({ pass, member, onClose, onConfirm }) {
  const used = (pass.sessionDates || []).length;
  const price = pass.price || 0;
  // 지역화폐 포함 모든 결제수단에 10% 수수료 적용
  const method = pass.paymentMethod || '';
  const noCancelFee = method.includes('영수증X') || method.includes('계좌이체') || method.includes('이체') || (method.includes('현금') && !method.includes('영수증'));
  const hasReceiptFee = !noCancelFee; // 카드, 지역화폐, 현금영수증O 모두 수수료 적용

  const [customUsed, setCustomUsed] = useState(used);
  const [note, setNote] = useState('');
  const [manualAmount, setManualAmount] = useState(''); // 직접 입력 금액

  const calc = (u) => {
    const usedCost = u * NORMAL_PRICE_PER_SESSION;
    const cancelFee = Math.round(price * 0.10);
    const receiptFee = hasReceiptFee ? Math.round(price * 0.10) : 0;
    const recommended = Math.max(0, price - usedCost - cancelFee - receiptFee);
    return { usedCost, cancelFee, receiptFee, recommended };
  };

  const r = calc(customUsed);
  const finalAmount = manualAmount !== '' ? parseInt(manualAmount.replace(/,/g, '')) || 0 : r.recommended;

  return (
    <Modal open={true} onClose={onClose} title="💸 환불 계산기">
      <div className="space-y-3">
        {/* 패스 정보 */}
        <div className="rounded-xl p-3" style={{ backgroundColor: theme.cardAlt2 }}>
          <div className="text-[12px] font-bold" style={{ color: theme.ink }}>{pass.type}</div>
          <div className="text-[11px] mt-0.5" style={{ color: theme.inkMute }}>
            결제 {price.toLocaleString()}원 · {method || '결제수단 미입력'}
          </div>
        </div>

        {/* 사용 회수 조정 */}
        <div>
          <label className="text-[11px] font-medium" style={{ color: theme.inkSoft }}>
            사용 회수 (정상가 {NORMAL_PRICE_PER_SESSION.toLocaleString()}원/회 적용)
          </label>
          <div className="flex items-center gap-3 mt-1.5">
            <button onClick={() => setCustomUsed(Math.max(0, customUsed - 1))}
              className="w-9 h-9 rounded-full text-lg font-bold"
              style={{ backgroundColor: theme.cardAlt2, color: theme.ink }}>−</button>
            <div className="text-center flex-1">
              <span className="text-2xl font-bold" style={{ color: theme.ink }}>{customUsed}</span>
              <span className="text-sm" style={{ color: theme.inkMute }}>회</span>
              {customUsed !== used && (
                <div className="text-[10px]" style={{ color: theme.warn }}>실제 {used}회 · 수동 조정 중</div>
              )}
            </div>
            <button onClick={() => setCustomUsed(Math.min(pass.totalSessions || 99, customUsed + 1))}
              className="w-9 h-9 rounded-full text-lg font-bold"
              style={{ backgroundColor: theme.cardAlt2, color: theme.ink }}>+</button>
          </div>
        </div>

        {/* 계산 내역 */}
        <div className="rounded-xl p-3 space-y-2" style={{ backgroundColor: theme.highlight }}>
          <div className="flex justify-between text-[12px]">
            <span style={{ color: theme.inkSoft }}>결제 금액</span>
            <span>{price.toLocaleString()}원</span>
          </div>
          <div className="flex justify-between text-[12px]">
            <span style={{ color: theme.inkSoft }}>정상가 이용금액 ({customUsed}회 × {NORMAL_PRICE_PER_SESSION.toLocaleString()}원)</span>
            <span style={{ color: theme.danger }}>−{r.usedCost.toLocaleString()}원</span>
          </div>
          <div className="flex justify-between text-[12px]">
            <span style={{ color: theme.inkSoft }}>위약금 (결제금액 × 10%)</span>
            <span style={{ color: theme.danger }}>−{r.cancelFee.toLocaleString()}원</span>
          </div>
          {hasReceiptFee && (
            <div className="flex justify-between text-[12px]">
              <span style={{ color: theme.inkSoft }}>
                {method.includes('카드') ? '카드 수수료' : method.includes('지역화폐') ? '지역화폐 수수료' : '수수료'} (결제금액 × 10%)
              </span>
              <span style={{ color: theme.danger }}>−{r.receiptFee.toLocaleString()}원</span>
            </div>
          )}
          <div className="flex justify-between pt-2 items-center" style={{ borderTop: `2px solid ${theme.line}` }}>
            <span className="text-[12px]" style={{ color: theme.inkMute }}>추천 환불 금액</span>
            <span className="text-[15px] font-bold" style={{ color: '#4A7A5C' }}>
              {r.recommended.toLocaleString()}원
            </span>
          </div>
        </div>

        {/* 직접 금액 설정 */}
        <div>
          <label className="text-[11px] font-medium" style={{ color: theme.inkSoft }}>
            실제 환불 금액 <span style={{ color: theme.inkMute }}>(추천금액과 다를 경우 직접 입력)</span>
          </label>
          <div className="flex items-center gap-2 mt-1.5">
            <input
              type="text"
              value={manualAmount}
              onChange={e => setManualAmount(e.target.value.replace(/[^0-9]/g, ''))}
              placeholder={r.recommended.toLocaleString()}
              className="flex-1 px-3 py-2 rounded-lg text-sm text-right"
              style={{ border: `1px solid ${manualAmount ? theme.accent : theme.lineLight}`, backgroundColor: theme.card }}
            />
            <span className="text-sm" style={{ color: theme.inkMute }}>원</span>
            {manualAmount && (
              <button onClick={() => setManualAmount('')}
                className="text-[11px] px-2 py-1 rounded"
                style={{ color: theme.inkMute, backgroundColor: theme.cardAlt2 }}>초기화</button>
            )}
          </div>
          {manualAmount && (
            <div className="text-[10px] mt-1" style={{ color: theme.warn }}>
              추천({r.recommended.toLocaleString()}원)과 다른 금액으로 처리돼요
            </div>
          )}
        </div>

        {/* 최종 환불 금액 강조 */}
        <div className="rounded-xl p-3 text-center" style={{ backgroundColor: '#F0F7F3', border: '2px solid #4A7A5C' }}>
          <div className="text-[11px]" style={{ color: '#4A7A5C' }}>최종 환불 금액</div>
          <div className="text-[28px] font-bold" style={{ color: '#2C5A3E' }}>{finalAmount.toLocaleString()}원</div>
        </div>

        {/* 메모 */}
        <input type="text" value={note} onChange={e => setNote(e.target.value)}
          placeholder="사유 / 메모 (선택)"
          className="w-full px-3 py-2 rounded-lg text-[12px]"
          style={{ border: `1px solid ${theme.lineLight}`, backgroundColor: theme.card }} />

        <div className="flex gap-2">
          <Button variant="outline" onClick={onClose} className="flex-1">취소</Button>
          <Button onClick={() => onConfirm(finalAmount, note)} className="flex-1"
            style={{ backgroundColor: theme.danger, color: '#FFF' }}>
            환불 처리 ({finalAmount.toLocaleString()}원)
          </Button>
        </div>
      </div>
    </Modal>
  );
}
function PassEditModal({ pass, onClose, onSave }) {
  const [type, setType] = useState(pass.type || '');
  const [price, setPrice] = useState(pass.price || 0);
  const [totalSessions, setTotalSessions] = useState(pass.totalSessions || 0);
  const [startDate, setStartDate] = useState(pass.startDate || '');
  const [expiryDate, setExpiryDate] = useState(pass.expiryDate || '');
  const [paymentDate, setPaymentDate] = useState(pass.paymentDate || '');
  const [note, setNote] = useState(pass.note || '');
  const [paymentMethod, setPaymentMethod] = useState(pass.paymentMethod || '');
  const [rhythmBonus, setRhythmBonus] = useState(pass.rhythmBonus || 0);
  const [reviewEventBonus, setReviewEventBonus] = useState(pass.reviewEventBonus || 0);
  const [mayEventBonus, setMayEventBonus] = useState(pass.mayEventBonus || 0);
  const [privSlots, setPrivSlots] = useState(Array.isArray(pass.fixedSlots) ? pass.fixedSlots : []);

  const handleSave = () => {
    const usedCount = (pass.sessionDates || []).length;
    if (totalSessions < usedCount) {
      if (!confirm(`총 회수(${totalSessions})가 이미 사용한 회수(${usedCount})보다 적어요. 그대로 저장할까요?`)) return;
    }
    const pricePerSession = totalSessions > 0 ? Math.round(price / totalSessions) : 0;
    const bonusFields = {};
    if (Number(rhythmBonus) > 0) bonusFields.rhythmBonus = Number(rhythmBonus);
    if (Number(reviewEventBonus) > 0) bonusFields.reviewEventBonus = Number(reviewEventBonus);
    if (Number(mayEventBonus) > 0) bonusFields.mayEventBonus = Number(mayEventBonus);
    onSave({
      type, price: Number(price) || 0,
      totalSessions: Number(totalSessions) || 0,
      pricePerSession,
      startDate, expiryDate, paymentDate,
      note, paymentMethod,
      ...bonusFields,
      ...(pass.category === 'private' ? { fixedSlots: privSlots } : {}),
    });
  };

  return (
    <Modal open={true} onClose={onClose} title="수강권 수정">
      <div className="space-y-2.5">
        <div>
          <label className="text-[11px]" style={{ color: theme.inkMute }}>수강권 이름</label>
          <input type="text" value={type} onChange={e => setType(e.target.value)}
            className="w-full px-3 py-2 rounded-lg text-sm"
            style={{ border: `1px solid ${theme.lineLight}`, backgroundColor: theme.card }} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[11px]" style={{ color: theme.inkMute }}>가격(원)</label>
            <input type="number" value={price} onChange={e => setPrice(e.target.value)}
              className="w-full px-3 py-2 rounded-lg text-sm"
              style={{ border: `1px solid ${theme.lineLight}`, backgroundColor: theme.card }} />
          </div>
          <div>
            <label className="text-[11px]" style={{ color: theme.inkMute }}>총 회수</label>
            <input type="number" value={totalSessions} onChange={e => setTotalSessions(e.target.value)}
              className="w-full px-3 py-2 rounded-lg text-sm"
              style={{ border: `1px solid ${theme.lineLight}`, backgroundColor: theme.card }} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[11px]" style={{ color: theme.inkMute }}>시작일</label>
            <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg text-sm"
              style={{ border: `1px solid ${theme.lineLight}`, backgroundColor: theme.card }} />
          </div>
          <div>
            <label className="text-[11px]" style={{ color: theme.inkMute }}>만료일</label>
            <input type="date" value={expiryDate} onChange={e => setExpiryDate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg text-sm"
              style={{ border: `1px solid ${theme.lineLight}`, backgroundColor: theme.card }} />
          </div>
        </div>
        <div>
          <label className="text-[11px]" style={{ color: theme.inkMute }}>결제일</label>
          <input type="date" value={paymentDate} onChange={e => setPaymentDate(e.target.value)}
            className="w-full px-3 py-2 rounded-lg text-sm"
            style={{ border: `1px solid ${theme.lineLight}`, backgroundColor: theme.card }} />
        </div>
        <div>
          <label className="text-[11px]" style={{ color: theme.inkMute }}>결제수단</label>
          <div className="flex flex-wrap gap-1.5 mt-1 mb-2">
            {['카드', '지역화폐', '계좌이체', '현금(영수증O)', '현금(영수증X)'].map(opt => (
              <button key={opt} type="button"
                onClick={() => setPaymentMethod(opt)}
                className="px-2.5 py-1 rounded-full text-[11px] font-medium"
                style={{
                  backgroundColor: paymentMethod === opt ? theme.accent : theme.cardAlt2,
                  color: paymentMethod === opt ? '#FFF' : theme.ink,
                  border: `1px solid ${paymentMethod === opt ? theme.accent : theme.line}`,
                }}>
                {opt}
              </button>
            ))}
          </div>
          <input type="text" value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)}
            placeholder="예: 현대카드 일시불, 지역화폐 분할..."
            className="w-full px-3 py-2 rounded-lg text-sm"
            style={{ border: `1px solid ${theme.lineLight}`, backgroundColor: theme.card }} />
        </div>
        <div>
          <label className="text-[11px]" style={{ color: theme.inkMute }}>메모</label>
          <textarea value={note} onChange={e => setNote(e.target.value)} rows={2}
            className="w-full px-3 py-2 rounded-lg text-sm"
            style={{ border: `1px solid ${theme.lineLight}`, backgroundColor: theme.card }} />
        </div>
        {pass.category === 'private' && (
          <PrivateSlotPicker value={privSlots} onChange={setPrivSlots} />
        )}
        {/* 보너스 소급 적용 */}
        <div className="rounded-xl p-3 space-y-2" style={{ backgroundColor: '#F5EBC8', border: '1px solid #C9A961' }}>
          <div className="text-[11px] font-bold" style={{ color: '#6B5410' }}>🎁 보너스 소급 적용 (선택)</div>
          {[
            { label: '리듬 완주 보너스', val: rhythmBonus, set: setRhythmBonus },
            { label: '리뷰 이벤트 보너스', val: reviewEventBonus, set: setReviewEventBonus },
            { label: '5월 이벤트 보너스', val: mayEventBonus, set: setMayEventBonus },
          ].map(({ label, val, set }) => (
            <div key={label} className="flex items-center justify-between">
              <span className="text-[11px]" style={{ color: '#7A5C00' }}>{label}</span>
              <div className="flex items-center gap-2">
                <button onClick={() => set(Math.max(0, Number(val) - 1))}
                  className="w-7 h-7 rounded-full text-sm font-bold flex items-center justify-center"
                  style={{ backgroundColor: '#FFF8E8', color: '#7A5C00' }}>−</button>
                <span className="text-[13px] font-bold w-5 text-center" style={{ color: '#3A2A06' }}>+{val}</span>
                <button onClick={() => set(Number(val) + 1)}
                  className="w-7 h-7 rounded-full text-sm font-bold flex items-center justify-center"
                  style={{ backgroundColor: '#FFF8E8', color: '#7A5C00' }}>+</button>
              </div>
            </div>
          ))}
        </div>
        <div className="flex gap-2 pt-2">
          <Button variant="outline" onClick={onClose} className="flex-1">취소</Button>
          <Button onClick={handleSave} className="flex-1">저장</Button>
        </div>
      </div>
    </Modal>
  );
}

// ───────── 수강이력 수정 모달 ─────────
// ───────── 리듬 수련 달력 모달 ─────────
function HoldDateModal({ onClose, onConfirm }) {
  const [startDate, setStartDate] = useState(toYMD(new Date()));
  const [days, setDays] = useState(7);
  const endDate = toYMD(addDays(fromYMD(startDate), Number(days) || 0));

  return (
    <Modal open={true} onClose={onClose} title="홀딩 설정">
      <div className="space-y-3">
        <Field label="홀딩 시작일">
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full px-3 py-2 rounded-lg text-[13px]"
            style={{ border: `1px solid ${theme.line}`, backgroundColor: theme.card, color: theme.ink }}
          />
          <div className="text-[10px] mt-1" style={{ color: theme.inkMute }}>
            오늘 이전 날짜도 지정 가능해요 (이미 지난 날부터 소급 적용)
          </div>
        </Field>
        <Field label="홀딩 일수">
          <input
            type="number"
            min={1}
            value={days}
            onChange={(e) => setDays(e.target.value)}
            className="w-full px-3 py-2 rounded-lg text-[13px]"
            style={{ border: `1px solid ${theme.line}`, backgroundColor: theme.card, color: theme.ink }}
          />
        </Field>
        <div className="rounded-xl p-3 text-[12px]" style={{ backgroundColor: theme.cardAlt2, color: theme.inkSoft }}>
          <strong style={{ color: theme.ink }}>{startDate}</strong> ~ <strong style={{ color: theme.ink }}>{endDate}</strong> 홀딩 처리돼요.<br />
          만료일이 {days}일만큼 늘어나고, 이 기간 안에 이미 잡혀있던 수업 일정에서도 자동으로 빠져요.
        </div>
        <Button onClick={() => onConfirm(startDate, Number(days) || 0)}>홀딩 적용</Button>
      </div>
    </Modal>
  );
}

function RhythmCalendarModal({ rhythm, passType, onClose }) {
  const slots = rhythm?.slots || [];
  const weekKey = (ymd) => {
    const d = fromYMD(ymd);
    const diffToMon = (d.getDay() + 6) % 7;
    return toYMD(addDays(d, -diffToMon));
  };
  const hasMakeup = slots.some(s => s.status === 'makeup');
  const weekMap = {};
  slots.forEach(s => {
    const k = weekKey(s.date);
    if (!weekMap[k]) weekMap[k] = { 월: null, 화: null, 목: null };
    // 한 주에 메꿈이 여러 개면 화/목 슬롯을 밀어내지 않도록 월 칸에만 담음(메꿈은 항상 dow 월 가정)
    if (s.status === 'makeup') weekMap[k]['월'] = s;
    else weekMap[k][s.dow] = s;
  });
  const weekKeys = Object.keys(weekMap).sort();
  const mmdd = (ymd) => { const [, m, d] = ymd.split('-'); return `${Number(m)}/${Number(d)}`; };
  const GREEN = '#4A7A5C', RED = theme.accent2, FUTURE = '#E2E0D4', EXTRA = '#A8C8B4', AMBER = theme.warn || '#B8863E';
  const COL = { attended: GREEN, missed: RED, missed_covered: AMBER, future: FUTURE, exempt: theme.bg, hold: '#EEF1F6', extra: EXTRA, makeup: GREEN };

  const Cell = ({ slot }) => {
    if (!slot) return <div style={{ flex: 1 }} />;
    const { status, date } = slot;
    const isExempt = status === 'exempt' || status === 'hold';
    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
        <div style={{
          width: 52, height: 52, borderRadius: 14, background: COL[status],
          border: isExempt ? `1.5px solid ${theme.line}` : status === 'makeup' ? `2px solid ${GREEN}` : 'none',
          display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative',
        }}>
          {(status === 'attended' || status === 'extra' || status === 'makeup') && (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="10" stroke="#FFF" strokeWidth="2" />
              <path d="M8 12.5l2.5 2.5L16 9" stroke="#FFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
          {status === 'missed' && (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path d="M7 7l10 10M17 7L7 17" stroke="#FFF" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          )}
          {status === 'missed_covered' && (
            <span style={{ fontSize: 9, fontWeight: 700, color: '#FFF', textAlign: 'center', lineHeight: 1.1 }}>메꿈<br/>완료</span>
          )}
          {status === 'exempt' && <span style={{ fontSize: 9, color: theme.inkMute }}>휴원</span>}
          {status === 'hold' && <span style={{ fontSize: 9, fontWeight: 700, color: '#5B6B85' }}>홀딩</span>}
        </div>
        <span style={{ fontSize: 10, color: theme.inkMute }}>{mmdd(date)}</span>
      </div>
    );
  };
  const Legend = ({ color, label, border }) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
      <div style={{ width: 12, height: 12, borderRadius: 999, background: color, border: border ? `1.5px solid ${theme.line}` : 'none' }} />
      <span style={{ fontSize: 10, color: theme.inkMute }}>{label}</span>
    </div>
  );

  return (
    <Modal open={true} onClose={onClose} title="리듬 수련 출석 현황">
      <div className="space-y-3">
        {passType && <div className="text-[12px]" style={{ color: theme.inkMute }}>{passType}</div>}
        <div className="rounded-xl p-3" style={{ backgroundColor: rhythm.achieved ? '#DCEAD9' : ((rhythm.expired || rhythm.completed) ? theme.cardAlt2 : theme.goldBg || '#F5EBC8') }}>
          <div className="text-[13px] font-bold" style={{ color: theme.ink }}>
            {rhythm.achieved ? '🏆 리듬 수련 완주' : rhythm.expired ? '리듬 수련 대상 제외' : rhythm.completed ? '리듬 수련 미달' : '🌿 리듬 수련 도전 중'}
          </div>
          <div className="text-[11px] mt-1" style={{ color: theme.inkSoft }}>
            {rhythm.message} {rhythm.bonus ? `· 보상 +${rhythm.bonus}회` : ''}
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <Legend color={GREEN} label="출석" />
          <Legend color={RED} label="결석" />
          {hasMakeup && <Legend color={AMBER} label="메꿈 완료(월요일 등)" />}
          <Legend color={FUTURE} label="예정" />
          <Legend color={EXTRA} label="도전 이후" />
          {(rhythm.slots || []).some(x => x.status === 'hold') && <Legend color="#EEF1F6" label="홀딩" border />}
          <Legend color={theme.bg} label="휴원" border />
        </div>
        <div>
          <div className="flex mb-1.5" style={{ paddingLeft: 28 }}>
            {hasMakeup && <div style={{ flex: 1, textAlign: 'center', fontSize: 12, fontWeight: 700, color: theme.ink }}>월</div>}
            <div style={{ flex: 1, textAlign: 'center', fontSize: 12, fontWeight: 700, color: theme.ink }}>화</div>
            <div style={{ flex: 1, textAlign: 'center', fontSize: 12, fontWeight: 700, color: theme.ink }}>목</div>
          </div>
          {weekKeys.map((wk, i) => {
            const isExtraWeek = weekMap[wk]['화']?.status === 'extra' || weekMap[wk]['목']?.status === 'extra';
            const prevIsNotExtra = i > 0 && weekMap[weekKeys[i-1]]['화']?.status !== 'extra' && weekMap[weekKeys[i-1]]['목']?.status !== 'extra';
            const showDivider = isExtraWeek && prevIsNotExtra;
            return (
              <React.Fragment key={wk}>
                {showDivider && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, marginTop: 2 }}>
                    <div style={{ flex: 1, height: 1, backgroundColor: theme.line }} />
                    <span style={{ fontSize: 9, color: theme.inkMute, whiteSpace: 'nowrap' }}>도전 기간 이후</span>
                    <div style={{ flex: 1, height: 1, backgroundColor: theme.line }} />
                  </div>
                )}
                <div style={{ display: 'flex', alignItems: 'flex-start', marginBottom: 10 }}>
                  <div style={{ width: 28, fontSize: 10, color: theme.inkMute, paddingTop: 18 }}>{i + 1}주</div>
                  {hasMakeup && <Cell slot={weekMap[wk]['월']} />}
                  <Cell slot={weekMap[wk]['화']} />
                  <Cell slot={weekMap[wk]['목']} />
                </div>
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}


function DailyRevenueCalendarModal({ targetMonth, dailyStats, onClose, onFix }) {
  const year = targetMonth.getFullYear();
  const month = targetMonth.getMonth(); // 0-indexed
  const firstDow = new Date(year, month, 1).getDay(); // 0=일
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayStr = toYMD(new Date());
  const mm = pad(month + 1);

  const cells = [];
  for (let i = 0; i < firstDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const [selected, setSelected] = useState(() => {
    // 기본: 데이터 있는 날 중 가장 최근 날짜
    const withData = Object.keys(dailyStats).sort();
    return withData.length > 0 ? withData[withData.length - 1] : null;
  });

  const fmtRev = (n) => n.toLocaleString();
  const selDay = selected ? dailyStats[selected] : null;
  const totalMonthRev = Object.values(dailyStats).reduce((s, d) => s + d.totalRevenue, 0);
  const totalMonthCount = Object.values(dailyStats).reduce((s, d) => s + d.count, 0);
  const avgPerSession = totalMonthCount > 0 ? Math.round(totalMonthRev / totalMonthCount) : 0;

  return (
    <Modal open={true} onClose={onClose} title={`${year}년 ${month + 1}월 · 일별 수익`}>
      <div className="space-y-3">
        <div className="rounded-2xl p-4" style={{ background: `linear-gradient(135deg, ${theme.accent} 0%, #1F3A2E 100%)`, color: '#fff' }}>
          <div className="text-[11px]" style={{ opacity: 0.75 }}>이번 달 진행 수업료 합계</div>
          <div className="text-[26px] font-bold" style={{ fontFamily: theme.serif }}>{fmtRev(totalMonthRev)}원</div>
          <div className="flex gap-4 mt-3 pt-2.5" style={{ borderTop: '1px solid rgba(255,255,255,0.15)' }}>
            <div>
              <div className="text-[14px] font-bold">{totalMonthCount}회</div>
              <div className="text-[10px]" style={{ opacity: 0.75 }}>진행된 수업</div>
            </div>
            <div>
              <div className="text-[14px] font-bold">{fmtRev(avgPerSession)}원</div>
              <div className="text-[10px]" style={{ opacity: 0.75 }}>평균 회당</div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1">
          {['일', '월', '화', '수', '목', '금', '토'].map(d => (
            <div key={d} className="text-center text-[10.5px] font-bold" style={{ color: theme.inkMute }}>{d}</div>
          ))}
          {cells.map((d, i) => {
            if (d === null) return <div key={`e${i}`} />;
            const ymd = `${year}-${mm}-${pad(d)}`;
            const info = dailyStats[ymd];
            const isFuture = ymd > todayStr;
            const isToday = ymd === todayStr;
            const isSelected = selected === ymd;
            return (
              <div
                key={ymd}
                onClick={() => info && setSelected(ymd)}
                style={{
                  aspectRatio: '1/1.05',
                  borderRadius: 10,
                  padding: '4px 3px',
                  display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
                  cursor: info ? 'pointer' : 'default',
                  backgroundColor: isSelected ? theme.accent : info ? theme.accentSoft : 'transparent',
                  outline: isToday ? `1.5px solid ${theme.accent2}` : 'none',
                  outlineOffset: -1.5,
                  opacity: isFuture ? 0.35 : 1,
                }}
              >
                <span style={{ fontSize: 11, fontWeight: 700, color: isSelected ? '#FFF' : info ? theme.ink : theme.inkMute }}>{d}</span>
                {info && (
                  <>
                    <span style={{
                      fontSize: 8, fontWeight: 700, borderRadius: 5, padding: '1px 3px', alignSelf: 'flex-start',
                      backgroundColor: isSelected ? 'rgba(255,255,255,0.25)' : theme.accent, color: '#fff',
                    }}>{info.count}회</span>
                    <span style={{ fontSize: 7.5, fontWeight: 700, color: isSelected ? '#FFF' : theme.accent, letterSpacing: '-0.2px' }}>
                      {fmtRev(info.totalRevenue)}
                    </span>
                  </>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex gap-3 text-[10.5px]" style={{ color: theme.inkMute }}>
          <span className="flex items-center gap-1">
            <span style={{ width: 8, height: 8, borderRadius: 999, backgroundColor: theme.accentSoft, border: `1px solid ${theme.accent}` }} />
            수업 있음
          </span>
          <span className="flex items-center gap-1">
            <span style={{ width: 8, height: 8, borderRadius: 999, backgroundColor: theme.accent }} />
            선택됨
          </span>
          <span className="flex items-center gap-1">
            <span style={{ width: 8, height: 8, borderRadius: 999, border: `1.5px solid ${theme.accent2}` }} />
            오늘
          </span>
        </div>

        {selDay ? (
          <div className="rounded-2xl p-3.5" style={{ backgroundColor: theme.cardAlt2 }}>
            <div className="flex justify-between items-baseline">
              <div className="font-bold" style={{ fontFamily: theme.serif, fontSize: 17 }}>
                {Number(selected.split('-')[1])}월 {Number(selected.split('-')[2])}일 ({WEEK_KR[fromYMD(selected).getDay()]})
              </div>
              <div className="font-bold" style={{ color: theme.accent2, fontFamily: theme.serif, fontSize: 17 }}>
                {fmtRev(selDay.totalRevenue)}원
              </div>
            </div>
            <div className="text-[11px] mb-2" style={{ color: theme.inkMute }}>
              소그룹·개인 {selDay.count}회 · 참여 인원 {selDay.sessions.reduce((s, x) => s + x.ppl, 0)}명
            </div>
            {selDay.sessions.map((s, i) => (
              <div key={i} className="py-2" style={{ borderTop: i > 0 ? `1px solid ${theme.lineLight}` : 'none' }}>
                <div className="flex items-center justify-between">
                  <div className="text-[12.5px] font-bold" style={{ width: 52, flexShrink: 0 }}>{fmtTime24(s.time)}</div>
                  <div className="text-[11px] flex-1" style={{ color: theme.inkSoft }}>
                    {s.classType} · {s.ppl}명
                    {(s.people || []).some(p => p.mismatch) && <span style={{ color: '#B85450', fontWeight: 700 }}> · ⚠ 확인 필요</span>}
                  </div>
                  <div className="text-[12.5px] font-bold" style={{ color: theme.accent }}>{fmtRev(s.revenue)}원</div>
                </div>
                {/* 회원별 내역 (검수용) */}
                <div className="mt-1 ml-[52px] space-y-0.5">
                  {(s.people || []).map((p, j) => (
                    <div key={j} className="flex items-center gap-2 text-[10.5px]"
                      style={{ color: p.mismatch ? '#B85450' : theme.inkMute }}>
                      <span className="font-semibold" style={{ color: p.mismatch ? '#B85450' : theme.inkSoft, minWidth: 40 }}>{p.name}</span>
                      <span className="flex-1 truncate">
                        {p.passType}
                        {p.mismatch && ` — ${p.partCat === 'group' ? '소그룹 수업인데 개인레슨권' : '개인레슨인데 소그룹권'}에서 차감됨`}
                      </span>
                      <span className="tabular-nums">{fmtRev(p.amount)}</span>
                      {p.mismatch && onFix && (
                        <button onClick={() => onFix(p.sessKey, p.memberId)}
                          className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                          style={{ backgroundColor: '#B85450', color: '#FFF' }}>
                          바로잡기
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
            <div className="flex justify-between mt-2 pt-2.5 font-bold text-[13px]" style={{ borderTop: `1.5px solid ${theme.line}` }}>
              <span>이 날 합계</span>
              <span style={{ color: theme.accent2, fontFamily: theme.serif, fontSize: 17 }}>{fmtRev(selDay.totalRevenue)}원</span>
            </div>
          </div>
        ) : (
          <div className="text-center text-[12px] py-6" style={{ color: theme.inkMute }}>이번 달 진행된 수업이 없어요</div>
        )}
      </div>
    </Modal>
  );
}


function BookingHistoryModal({ onClose }) {
  const [loading, setLoading] = useState(true);
  const [bookings, setBookings] = useState([]);
  const [filter, setFilter] = useState('all'); // all | approved | rejected | lateCancel
  const [search, setSearch] = useState('');

  useEffect(() => {
    (async () => {
      const items = await sb.getAllBookings();
      const processed = (items || []).filter(b =>
        ['approved', 'rejected', 'cancel_approved', 'cancel_rejected'].includes(b.status)
      );
      setBookings(processed);
      setLoading(false);
    })();
  }, []);

  const isLateCancel = (b) => b.status === 'cancel_approved' && (b.note || '').includes('5시간 이내');

  const filtered = bookings.filter(b => {
    if (search && !(b.member_name || '').includes(search)) return false;
    if (filter === 'approved') return b.status === 'approved' || (b.status === 'cancel_approved' && !isLateCancel(b));
    if (filter === 'rejected') return b.status === 'rejected' || b.status === 'cancel_rejected';
    if (filter === 'lateCancel') return isLateCancel(b);
    return true;
  });

  // 날짜별(요청 처리된 날 = responded_at 기준) 그룹핑
  const groups = {};
  filtered.forEach(b => {
    const day = (b.responded_at || b.created_at || '').slice(0, 10);
    if (!groups[day]) groups[day] = [];
    groups[day].push(b);
  });
  const dayKeys = Object.keys(groups).sort((a, b) => b.localeCompare(a));

  const badgeInfo = (b) => {
    if (isLateCancel(b)) return { label: '⚠️ 당일취소 승인(차감)', bg: theme.warnBg, color: theme.warn };
    if (b.status === 'approved') return { label: '예약 승인', bg: theme.successBg, color: theme.success };
    if (b.status === 'cancel_approved') return { label: '취소 승인', bg: theme.successBg, color: theme.success };
    if (b.status === 'rejected') return { label: '예약 거절', bg: theme.dangerBg, color: theme.danger };
    if (b.status === 'cancel_rejected') return { label: '취소 거절', bg: theme.dangerBg, color: theme.danger };
    return { label: b.status, bg: theme.cardAlt, color: theme.inkMute };
  };

  const fmtDay = (ymd) => {
    if (!ymd) return '';
    const d = fromYMD(ymd);
    const today = toYMD(new Date());
    if (ymd === today) return `오늘 · ${d.getMonth() + 1}월 ${d.getDate()}일`;
    return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEK_KR[d.getDay()]})`;
  };
  const fmtDateTime = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };
  const leadTime = (b) => {
    if (!b.created_at || !b.responded_at) return '';
    const ms = new Date(b.responded_at) - new Date(b.created_at);
    const min = Math.round(ms / 60000);
    if (min < 60) return `${min}분 후`;
    return `${Math.floor(min / 60)}시간 ${min % 60}분 후`;
  };

  return (
    <Modal open={true} onClose={onClose} title="요청 히스토리">
      <div className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'all', label: '전체' },
            { id: 'approved', label: '승인됨' },
            { id: 'rejected', label: '거절됨' },
            { id: 'lateCancel', label: '당일취소(차감)' },
          ].map(f => (
            <button key={f.id} onClick={() => setFilter(f.id)}
              className="px-3 py-1.5 rounded-full text-[11px] font-bold"
              style={{
                backgroundColor: filter === f.id ? theme.accent : theme.cardAlt,
                color: filter === f.id ? '#fff' : theme.inkMute,
              }}>
              {f.label}
            </button>
          ))}
        </div>
        <div className="rounded-xl px-3 py-2 flex items-center gap-2" style={{ backgroundColor: theme.cardAlt }}>
          <Search size={14} color={theme.inkMute} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="회원 이름으로 검색"
            className="bg-transparent outline-none text-[12.5px] flex-1"
            style={{ color: theme.ink }}
          />
        </div>

        {loading ? (
          <div className="text-center py-8 text-[12px]" style={{ color: theme.inkMute }}>불러오는 중...</div>
        ) : dayKeys.length === 0 ? (
          <div className="text-center py-8 text-[12px]" style={{ color: theme.inkMute }}>처리된 요청이 없어요</div>
        ) : (
          dayKeys.map(day => (
            <div key={day}>
              <div className="text-[11px] font-bold mb-1.5 px-0.5" style={{ color: theme.inkMute }}>{fmtDay(day)}</div>
              {groups[day].map(b => {
                const badge = badgeInfo(b);
                return (
                  <div key={b.id} className="rounded-xl px-3 py-2.5 mb-1.5" style={{ backgroundColor: theme.cardAlt2 }}>
                    <div className="flex items-center justify-between mb-0.5">
                      <span className="text-[13px] font-bold">{b.member_name}</span>
                      <span className="text-[9.5px] font-bold px-2 py-0.5 rounded-full" style={{ backgroundColor: badge.bg, color: badge.color }}>
                        {badge.label}
                      </span>
                    </div>
                    <div className="text-[11px]" style={{ color: theme.inkSoft }}>
                      {b.date} {fmtTime24(b.time)} · {b.class_type || '소그룹'}
                    </div>
                    <div className="text-[10px] mt-0.5" style={{ color: theme.inkMute }}>
                      요청 {fmtDateTime(b.created_at)} → 처리 {fmtDateTime(b.responded_at)} ({leadTime(b)})
                      {b.note && !isLateCancel(b) ? ` · ${b.note}` : ''}
                    </div>
                  </div>
                );
              })}
            </div>
          ))
        )}
      </div>
    </Modal>
  );
}


function HistoryEditModal({ record, onClose, onSave, onDelete }) {
  const [date, setDate] = useState(record.date || '');
  const [time, setTime] = useState(record.time || '11:00');
  const [status, setStatus] = useState(record.status || (record.cancelled ? 'cancelled_sameday' : 'attended'));

  const statusOptions = [
    { value: 'attended', label: '출석' },
    { value: 'reserved', label: '예약 확정' },
    { value: 'cancelled_advance', label: '예약 취소 (사전, 차감 X)' },
    { value: 'cancelled_sameday', label: '당일 취소 (차감)' },
    { value: 'no_show', label: '노쇼' },
  ];

  return (
    <Modal open={true} onClose={onClose} title="수강이력 수정">
      <div className="space-y-2.5">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[11px]" style={{ color: theme.inkMute }}>날짜</label>
            <input type="date" value={date} onChange={e => setDate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg text-sm"
              style={{ border: `1px solid ${theme.lineLight}`, backgroundColor: theme.card }} />
          </div>
          <div>
            <label className="text-[11px]" style={{ color: theme.inkMute }}>시간</label>
            <select value={time} onChange={e => setTime(e.target.value)}
              className="w-full px-3 py-2 rounded-lg text-sm"
              style={{ border: `1px solid ${theme.lineLight}`, backgroundColor: theme.card }}>
              {(groupSlots.length > 0 ? groupSlots : TIME_PRESETS).map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label className="text-[11px]" style={{ color: theme.inkMute }}>상태</label>
          <select value={status} onChange={e => setStatus(e.target.value)}
            className="w-full px-3 py-2 rounded-lg text-sm"
            style={{ border: `1px solid ${theme.lineLight}`, backgroundColor: theme.card }}>
            {statusOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        <div className="rounded-lg p-2 text-[10.5px]" style={{ backgroundColor: theme.cardAlt2, color: theme.inkMute }}>
          💡 상태를 출석↔취소로 바꾸면 수강권 차감(횟수)도 자동으로 맞춰져요.
        </div>
        <div className="flex gap-2 pt-2">
          <Button variant="outline" onClick={() => { if(confirm('이 수강이력을 삭제할까요?')) onDelete(); }} className="flex-1" style={{ color: theme.danger }}>삭제</Button>
          <Button variant="outline" onClick={onClose} className="flex-1">취소</Button>
          <Button onClick={() => onSave({ date, time, status })} className="flex-1">저장</Button>
        </div>
      </div>
    </Modal>
  );
}
