/* ==========================================================
   storage.js — 모든 페이지가 함께 쓰는 공통 코드
   1) localStorage 저장/불러오기
   2) 날짜 유틸 ('YYYY-MM-DD' 문자열을 로컬 시간 기준으로 다룸)
   3) 진행률 · D-Day 계산
   ========================================================== */

const STORAGE_KEY = 'nmn-subjects';
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const SUBJECT_COLORS = ['#4C6FFF', '#F5A623', '#2BB673', '#E5484D', '#8E6CEF', '#14A3B8'];

/* ---------- 1. localStorage ---------- */
function loadSubjects() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(data) ? data : [];
  } catch (e) {
    return []; // 저장된 값이 깨져 있으면 빈 목록으로 시작
  }
}

function saveSubjects(subjects) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(subjects));
}

/* ---------- 2. 날짜 유틸 ---------- */
// new Date('2026-12-03')은 UTC 기준이라 한국에서 하루가 밀릴 수 있어서,
// 연·월·일을 직접 잘라 로컬 시간 Date를 만든다.
const pad = n => String(n).padStart(2, '0');

function toDateStr(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function parseDate(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function todayStr() {
  return toDateStr(new Date());
}

function addDays(s, n) {
  const d = parseDate(s);
  d.setDate(d.getDate() + n);
  return toDateStr(d);
}

// to - from (일 단위)
function diffDays(from, to) {
  return Math.round((parseDate(to) - parseDate(from)) / 86400000);
}

function weekdayOf(s) {
  return parseDate(s).getDay();
}

function formatDate(s) {
  const d = parseDate(s);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAYS[d.getDay()]})`;
}

function formatShort(s) {
  const d = parseDate(s);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

/* ---------- 3. 표시 · 진행률 ---------- */
function unitSuffix(unit) {
  return unit === '페이지' ? '쪽' : '강';
}

// [1,2,3,7,8] → "1–3, 7–8강"
function formatUnits(units, unit) {
  const parts = [];
  let start = units[0];
  let prev = units[0];
  for (let i = 1; i <= units.length; i++) {
    const u = units[i];
    if (u === prev + 1) { prev = u; continue; }
    parts.push(start === prev ? `${start}` : `${start}–${prev}`);
    start = prev = u;
  }
  return parts.join(', ') + unitSuffix(unit);
}

function subjectProgress(subject) {
  const done = subject.plan
    .filter(item => item.done && !item.review)
    .reduce((sum, item) => sum + item.units.length, 0);
  const pct = subject.total ? Math.round((done / subject.total) * 100) : 0;
  return { done, total: subject.total, pct };
}

function overallProgress(subjects) {
  let done = 0;
  let total = 0;
  subjects.forEach(s => {
    const p = subjectProgress(s);
    done += p.done;
    total += p.total;
  });
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
}

// D-Day 라벨과 긴급도(urgent: D-3 이하, soon: D-7 이하, safe, over: 시험 종료)
function dDayInfo(examDate, today = todayStr()) {
  const n = diffDays(today, examDate);
  if (n < 0) return { n, label: '시험 종료', level: 'over' };
  if (n === 0) return { n, label: 'D-Day', level: 'urgent' };
  return { n, label: `D-${n}`, level: n <= 3 ? 'urgent' : n <= 7 ? 'soon' : 'safe' };
}

// 오늘 이전 날짜에 체크하지 못한 분량이 있는지
function hasMissed(subject, today = todayStr()) {
  return subject.plan.some(item => !item.done && !item.review && item.date < today);
}

// 사용자 입력(과목명)을 HTML에 넣기 전에 이스케이프
function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}
