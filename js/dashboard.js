/* ==========================================================
   dashboard.js — 진행 현황 화면
   전체 달성률 게이지, D-Day 카운트다운, 긴급도순 정렬, 완료 과목 요약
   (storage.js를 먼저 불러와야 함)
   ========================================================== */

document.addEventListener('DOMContentLoaded', () => {
  const subjects = loadSubjects();
  const today = todayStr();

  const els = {
    empty: document.getElementById('emptyState'),
    content: document.getElementById('dashContent'),
    gauge: document.getElementById('gaugeFg'),
    gaugeText: document.getElementById('gaugeText'),
    gaugeSub: document.getElementById('gaugeSub'),
    statSubjects: document.getElementById('statSubjects'),
    statToday: document.getElementById('statToday'),
    statNext: document.getElementById('statNext'),
    statNextSub: document.getElementById('statNextSub'),
    sort: document.getElementById('sortSelect'),
    cards: document.getElementById('subjectCards'),
    done: document.getElementById('doneList')
  };

  if (!subjects.length) {
    els.empty.hidden = false;
    els.content.hidden = true;
    return;
  }

  /* ----- 1. 전체 달성률 게이지 ----- */
  const overall = overallProgress(subjects);
  const r = Number(els.gauge.getAttribute('r'));
  const circumference = 2 * Math.PI * r;
  els.gauge.style.strokeDasharray = circumference;
  els.gauge.style.strokeDashoffset = circumference;
  // 다음 프레임에 값을 넣어 CSS transition으로 차오르게 한다
  requestAnimationFrame(() => {
    els.gauge.style.strokeDashoffset = circumference * (1 - overall.pct / 100);
  });
  els.gaugeText.textContent = `${overall.pct}%`;
  els.gaugeSub.textContent = overall.pct === 100 ? '모든 분량 완료!' : '전체 달성률';

  /* ----- 2. 요약 숫자 ----- */
  els.statSubjects.textContent = `${subjects.length}개`;

  const todayItems = subjects.flatMap(s => s.plan.filter(item => item.date === today));
  const todayDone = todayItems.filter(item => item.done).length;
  els.statToday.textContent = todayItems.length ? `${todayDone} / ${todayItems.length}` : '없음';

  const upcoming = subjects
    .filter(s => dDayInfo(s.examDate, today).n >= 0)
    .sort((a, b) => a.examDate.localeCompare(b.examDate));
  if (upcoming.length) {
    els.statNext.textContent = dDayInfo(upcoming[0].examDate, today).label;
    els.statNextSub.textContent = upcoming[0].name;
  } else {
    els.statNext.textContent = '-';
    els.statNextSub.textContent = '남은 시험 없음';
  }

  /* ----- 3. 과목 카드 (정렬) ----- */
  const isFinished = s => subjectProgress(s).pct === 100 || dDayInfo(s.examDate, today).n < 0;
  const active = subjects.filter(s => !isFinished(s));
  const finished = subjects.filter(isFinished);

  const sorters = {
    dday: (a, b) => a.examDate.localeCompare(b.examDate),
    progress: (a, b) => subjectProgress(a).pct - subjectProgress(b).pct,
    created: (a, b) => a.createdAt - b.createdAt
  };

  function todayText(s) {
    const items = s.plan.filter(item => item.date === today);
    if (!items.length) return '오늘은 이 과목 쉬는 날';
    return items
      .map(item => (item.review ? '복습' : formatUnits(item.units, s.unit)) + (item.done ? ' ✓' : ''))
      .join(', ');
  }

  function renderCards() {
    if (!active.length) {
      els.cards.innerHTML = '<p class="muted">진행 중인 과목이 없어요. 모두 끝냈거나 시험이 지났어요.</p>';
      return;
    }
    const list = [...active].sort(sorters[els.sort.value]);
    els.cards.innerHTML = list.map(s => {
      const d = dDayInfo(s.examDate, today);
      const p = subjectProgress(s);
      return `
        <article class="subject-card level-${d.level}">
          <div class="card-top">
            <span class="dot" style="background:${s.color}"></span>
            <h3>${escapeHtml(s.name)}</h3>
            <span class="badge badge-${d.level}">${d.label}</span>
          </div>
          <p class="muted">${formatDate(s.examDate)} 시험 · 총 ${s.total}${unitSuffix(s.unit)}</p>
          <div class="bar"><span style="width:${p.pct}%;background:${s.color}"></span></div>
          <p class="card-pct"><strong>${p.pct}%</strong> <span class="muted">(${p.done}/${p.total}${unitSuffix(s.unit)})</span></p>
          <p class="card-today"><span>오늘</span>${todayText(s)}</p>
        </article>`;
    }).join('');
  }

  // 정렬 기준은 다음 방문 때도 유지
  const savedSort = localStorage.getItem('nmn-sort');
  els.sort.value = sorters[savedSort] ? savedSort : 'dday';
  els.sort.addEventListener('change', () => {
    localStorage.setItem('nmn-sort', els.sort.value);
    renderCards();
  });
  renderCards();

  /* ----- 4. 완료된 과목 요약 ----- */
  if (!finished.length) {
    els.done.innerHTML = '<li class="muted">아직 완료된 과목이 없어요. 오늘 할 일부터 체크해 보세요!</li>';
  } else {
    els.done.innerHTML = finished.map(s => {
      const p = subjectProgress(s);
      const status = p.pct === 100 ? '모든 분량 완료' : '시험 종료';
      return `
        <li class="done-item">
          <span class="dot" style="background:${s.color}"></span>
          <strong>${escapeHtml(s.name)}</strong>
          <span class="muted">${formatShort(s.examDate)} 시험 · ${status} · ${p.pct}%</span>
        </li>`;
    }).join('');
  }
});
