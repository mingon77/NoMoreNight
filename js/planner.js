/* ==========================================================
   planner.js — 역산 계산 알고리즘 + Planner 화면
   (storage.js를 먼저 불러와야 함)
   ========================================================== */

/* ==========================================================
   1. 계산 알고리즘 (화면과 분리된 순수 함수)
   ========================================================== */

/**
 * 공부 가능일 목록을 만든다.
 * - 기간: start(오늘) 포함 ~ 시험 전날
 * - 복습일 옵션이 켜져 있으면 시험 전날은 제외(복습 전용)
 * - 제외 요일(0=일 ~ 6=토)은 제외
 */
function getStudyDays(start, examDate, excludeDays, reviewDay) {
  const days = [];
  const eve = addDays(examDate, -1);
  // 'YYYY-MM-DD' 문자열은 사전순 비교가 곧 날짜 비교
  for (let d = start; d < examDate; d = addDays(d, 1)) {
    if (reviewDay && d === eve) continue;
    if (excludeDays.includes(weekdayOf(d))) continue;
    days.push(d);
  }
  return days;
}

/**
 * total을 n일에 나눈다. 나머지는 앞쪽 날짜부터 1씩 더 배정.
 * 예) distribute(23, 5) → [5, 5, 5, 4, 4]
 */
function distribute(total, n) {
  const base = Math.floor(total / n);
  const remainder = total % n;
  return Array.from({ length: n }, (_, i) => base + (i < remainder ? 1 : 0));
}

/** 입력값 검사. 문제가 있으면 화면에 보여줄 메시지를, 없으면 null을 돌려준다. */
function validateInput(input, start) {
  if (!input.name) return '과목명을 입력해 주세요.';
  if (!input.examDate) return '시험일을 선택해 주세요.';
  if (!Number.isInteger(input.total) || input.total < 1) {
    return '분량은 1 이상의 정수로 입력해 주세요 ㅜㅜ';
  }
  if (input.examDate <= start) {
    return '공부 가능한 날이 없습니다 ㅜㅜ 시험일을 다시 확인해 주세요.';
  }
  if (getStudyDays(start, input.examDate, input.excludeDays, input.reviewDay).length === 0) {
    return '공부 가능한 날이 없습니다 ㅜㅜ 제외 요일을 줄이거나 복습일을 꺼 주세요.';
  }
  return null;
}

/** 일별 계획(plan)을 만든다. item = { date, units: [번호...], done } 또는 { date, review: true, done } */
function buildPlan(input, start) {
  const days = getStudyDays(start, input.examDate, input.excludeDays, input.reviewDay);
  const amounts = distribute(input.total, days.length);
  const plan = [];
  let next = 1;

  days.forEach((date, i) => {
    const amount = amounts[i];
    if (amount === 0) return; // 분량이 공부일보다 적으면 뒤쪽 날짜는 비워 둔다
    const units = Array.from({ length: amount }, (_, k) => next + k);
    plan.push({ date, units, done: false });
    next += amount;
  });

  if (input.reviewDay) {
    plan.push({ date: addDays(input.examDate, -1), review: true, done: false });
  }
  return plan;
}

/**
 * 밀린 분량 재분배: 체크하지 않은 분량을 모아 오늘부터 남은 공부일에 다시 나눈다.
 * 이미 체크한 항목과 복습일은 그대로 둔다.
 */
function recalculate(subject, start) {
  const kept = subject.plan.filter(item => item.done && !item.review);
  const review = subject.plan.find(item => item.review);
  const pending = subject.plan
    .filter(item => !item.done && !item.review)
    .flatMap(item => item.units)
    .sort((a, b) => a - b);

  if (pending.length === 0) return { plan: subject.plan };

  const days = getStudyDays(start, subject.examDate, subject.excludeDays, subject.reviewDay);
  if (days.length === 0) {
    return { error: `'${subject.name}': 남은 공부 가능일이 없어 다시 나눌 수 없어요 ㅜㅜ` };
  }

  const amounts = distribute(pending.length, days.length);
  const fresh = [];
  let cursor = 0;
  days.forEach((date, i) => {
    if (amounts[i] === 0) return;
    fresh.push({ date, units: pending.slice(cursor, cursor + amounts[i]), done: false });
    cursor += amounts[i];
  });

  const plan = [...kept, ...fresh, ...(review ? [review] : [])];
  plan.sort((a, b) => a.date.localeCompare(b.date) || (a.review ? 1 : 0) - (b.review ? 1 : 0));
  return { plan };
}

/* ==========================================================
   2. Planner 화면
   ========================================================== */

if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('subjectForm')) initPlanner();
  });
}

function initPlanner() {
  let subjects = loadSubjects();
  let editingId = null;
  let filter = 'all';

  const form = document.getElementById('subjectForm');
  const els = {
    name: document.getElementById('nameInput'),
    exam: document.getElementById('examInput'),
    total: document.getElementById('totalInput'),
    unit: document.getElementById('unitInput'),
    review: document.getElementById('reviewInput'),
    error: document.getElementById('formError'),
    submit: document.getElementById('submitBtn'),
    cancel: document.getElementById('cancelBtn'),
    formTitle: document.getElementById('formTitle'),
    subjectList: document.getElementById('subjectList'),
    checklist: document.getElementById('checklist'),
    filter: document.getElementById('filterSelect'),
    hideDone: document.getElementById('hideDoneInput'),
    banner: document.getElementById('missedBanner'),
    recalcAll: document.getElementById('recalcAllBtn'),
    bar: document.getElementById('overallBar'),
    barText: document.getElementById('overallText')
  };

  els.exam.min = addDays(todayStr(), 1);

  /* ----- 폼 ----- */
  function readForm() {
    return {
      name: els.name.value.trim(),
      examDate: els.exam.value,
      total: els.total.value === '' ? NaN : Number(els.total.value),
      unit: els.unit.value,
      excludeDays: [...form.querySelectorAll('input[name="exclude"]:checked')].map(c => Number(c.value)),
      reviewDay: els.review.checked
    };
  }

  function showError(msg) {
    els.error.textContent = msg;
    els.error.hidden = !msg;
  }

  function resetForm() {
    form.reset();
    editingId = null;
    els.formTitle.textContent = '과목 추가';
    els.submit.textContent = '계획 만들기';
    els.cancel.hidden = true;
    showError('');
  }

  function startEdit(subject) {
    editingId = subject.id;
    els.name.value = subject.name;
    els.exam.value = subject.examDate;
    els.total.value = subject.total;
    els.unit.value = subject.unit;
    els.review.checked = subject.reviewDay;
    form.querySelectorAll('input[name="exclude"]').forEach(c => {
      c.checked = subject.excludeDays.includes(Number(c.value));
    });
    els.formTitle.textContent = `'${subject.name}' 수정`;
    els.submit.textContent = '수정 저장';
    els.cancel.hidden = false;
    showError('');
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  form.addEventListener('submit', e => {
    e.preventDefault();
    const today = todayStr();
    const input = readForm();
    const error = validateInput(input, today);
    if (error) { showError(error); return; }

    if (editingId) {
      const idx = subjects.findIndex(s => s.id === editingId);
      const old = subjects[idx];
      if (old.plan.some(item => item.done) &&
          !confirm('수정하면 이 과목의 체크 기록이 초기화돼요. 계속할까요?')) return;
      subjects[idx] = { ...old, ...input, plan: buildPlan(input, today) };
    } else {
      subjects.push({
        id: 's' + Date.now(),
        color: SUBJECT_COLORS[subjects.length % SUBJECT_COLORS.length],
        createdAt: Date.now(),
        ...input,
        plan: buildPlan(input, today)
      });
    }
    saveSubjects(subjects);
    resetForm();
    render();
  });

  els.cancel.addEventListener('click', resetForm);

  /* ----- 과목 목록: 수정 / 삭제 / 재계산 ----- */
  els.subjectList.addEventListener('click', e => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const subject = subjects.find(s => s.id === btn.dataset.id);
    if (!subject) return;

    if (btn.dataset.action === 'edit') startEdit(subject);

    if (btn.dataset.action === 'delete') {
      if (!confirm(`'${subject.name}' 과목을 삭제할까요? 계획과 체크 기록이 함께 사라져요.`)) return;
      subjects = subjects.filter(s => s.id !== subject.id);
      if (filter === subject.id) filter = 'all';
      if (editingId === subject.id) resetForm();
      saveSubjects(subjects);
      render();
    }

    if (btn.dataset.action === 'recalc') {
      const result = recalculate(subject, todayStr());
      if (result.error) { alert(result.error); return; }
      subject.plan = result.plan;
      saveSubjects(subjects);
      render();
    }
  });

  els.recalcAll.addEventListener('click', () => {
    const today = todayStr();
    const errors = [];
    subjects.filter(s => hasMissed(s, today)).forEach(s => {
      const result = recalculate(s, today);
      if (result.error) errors.push(result.error);
      else s.plan = result.plan;
    });
    saveSubjects(subjects);
    render();
    if (errors.length) alert(errors.join('\n'));
  });

  /* ----- 체크리스트 ----- */
  els.checklist.addEventListener('change', e => {
    const box = e.target;
    if (box.type !== 'checkbox') return;
    const subject = subjects.find(s => s.id === box.dataset.id);
    subject.plan[Number(box.dataset.idx)].done = box.checked;
    saveSubjects(subjects);
    render(); // 달성률 실시간 반영
  });

  els.filter.addEventListener('change', () => {
    filter = els.filter.value;
    renderChecklist();
  });
  els.hideDone.addEventListener('change', renderChecklist);

  /* ----- 렌더링 ----- */
  function render() {
    renderProgress();
    renderSubjectList();
    renderFilter();
    renderBanner();
    renderChecklist();
  }

  function renderProgress() {
    const p = overallProgress(subjects);
    els.bar.style.width = p.pct + '%';
    els.barText.textContent = subjects.length ? `${p.pct}%` : '0%';
  }

  function sortedByExam() {
    return [...subjects].sort((a, b) => a.examDate.localeCompare(b.examDate));
  }

  function renderSubjectList() {
    if (!subjects.length) {
      els.subjectList.innerHTML = '<p class="muted">등록된 과목이 없어요.</p>';
      return;
    }
    const today = todayStr();
    els.subjectList.innerHTML = sortedByExam().map(s => {
      const d = dDayInfo(s.examDate, today);
      const p = subjectProgress(s);
      return `
        <li class="subject-item">
          <span class="dot" style="background:${s.color}"></span>
          <div class="subject-info">
            <strong>${escapeHtml(s.name)}</strong>
            <span class="muted">${formatShort(s.examDate)} 시험 · ${p.pct}% 완료</span>
          </div>
          <span class="badge badge-${d.level}">${d.label}</span>
          <div class="subject-actions">
            ${hasMissed(s, today) ? `<button class="btn-mini btn-accent" data-action="recalc" data-id="${s.id}">재계산</button>` : ''}
            <button class="btn-mini" data-action="edit" data-id="${s.id}">수정</button>
            <button class="btn-mini btn-danger" data-action="delete" data-id="${s.id}">삭제</button>
          </div>
        </li>`;
    }).join('');
  }

  function renderFilter() {
    if (filter !== 'all' && !subjects.some(s => s.id === filter)) filter = 'all';
    els.filter.innerHTML = '<option value="all">전체 과목</option>' +
      sortedByExam().map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('');
    els.filter.value = filter;
  }

  function renderBanner() {
    els.banner.hidden = !subjects.some(s => hasMissed(s));
  }

  function renderChecklist() {
    const today = todayStr();
    const entries = [];
    subjects
      .filter(s => filter === 'all' || s.id === filter)
      .forEach(s => s.plan.forEach((item, idx) => entries.push({ s, item, idx })));

    if (!entries.length) {
      els.checklist.innerHTML = `
        <div class="empty">
          <p class="empty-title">아직 등록된 과목이 없어요</p>
          <p class="muted">왼쪽 폼에 시험일과 분량을 입력하면 오늘부터의 일별 계획이 만들어져요.</p>
        </div>`;
      return;
    }

    // 날짜별로 묶기
    const groups = new Map();
    entries
      .sort((a, b) => a.item.date.localeCompare(b.item.date) || a.s.examDate.localeCompare(b.s.examDate))
      .forEach(e => {
        if (!groups.has(e.item.date)) groups.set(e.item.date, []);
        groups.get(e.item.date).push(e);
      });

    let html = '';
    groups.forEach((list, date) => {
      const isToday = date === today;
      const isPast = date < today;
      const doneCount = list.filter(e => e.item.done).length;
      if (els.hideDone.checked && isPast && doneCount === list.length) return;

      html += `
        <section class="day-card${isToday ? ' is-today' : ''}${isPast ? ' is-past' : ''}">
          <header class="day-head">
            <h3>${formatDate(date)}</h3>
            ${isToday ? '<span class="tag tag-today">오늘</span>' : ''}
            <span class="day-count">${doneCount} / ${list.length}</span>
          </header>
          <ul class="task-list">
            ${list.map(({ s, item, idx }) => {
              const missed = isPast && !item.done && !item.review;
              const text = item.review ? '시험 전날 복습' : formatUnits(item.units, s.unit);
              return `
                <li class="task${item.done ? ' is-done' : ''}">
                  <label>
                    <input type="checkbox" data-id="${s.id}" data-idx="${idx}" ${item.done ? 'checked' : ''}>
                    <span class="dot" style="background:${s.color}"></span>
                    <span class="task-subject">${escapeHtml(s.name)}</span>
                    <span class="task-text">${text}</span>
                    ${item.review ? '<span class="tag tag-review">복습</span>' : ''}
                    ${missed ? '<span class="tag tag-missed">밀림</span>' : ''}
                  </label>
                </li>`;
            }).join('')}
          </ul>
        </section>`;
    });

    els.checklist.innerHTML = html ||
      '<div class="empty"><p class="empty-title">지난 날짜는 모두 완료했어요 👏</p></div>';
  }

  render();
}
