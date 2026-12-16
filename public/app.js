// public/app.js

// 연도 목록: holidays.js에 적힌 연도를 그대로 사용 (오름차순)
const YEARS = Object.keys(HOLIDAYS).map(Number).sort((a, b) => a - b);

// 처음 열 때 보여 줄 연도: 올해가 목록에 있으면 올해, 없으면 목록의 마지막 연도
function getDefaultYear() {
    const thisYear = new Date().getFullYear();
    return YEARS.includes(thisYear) ? thisYear : YEARS[YEARS.length - 1];
}

// 기본 팔레트 색 (index.html의 버튼과 동일)
const DEFAULT_TASK_COLOR = '#FFADAD';

// State Management
const state = {
    currentYear: getDefaultYear(),
    selectedDate: null,
    tasks: [], // 전체 데이터 캐싱
    reviews: [], // 리뷰 데이터 캐싱
    collapsedProductMonths: new Set(), // 접어 둔 '제품 체험단' 영역 (예: '2026-12'), 새로 접속하면 모두 펼침
    currentTaskEditId: null
};

// DOM Elements
const calendarContainer = document.getElementById('calendar-container');
const taskListContainer = document.getElementById('task-list');
const modal = document.getElementById('task-modal');
const taskForm = document.getElementById('task-form');
const yearButtonsContainer = document.getElementById('year-buttons');

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    initYearButtons();
    initModal();
    initResizer();
    document.getElementById('upcoming-close').addEventListener('click', closeUpcomingPopup);
    // 첫 화면을 그린 뒤 앞으로 7일 일정 팝업 표시
    // - 사이트에 처음 들어왔을 때만 표시 (리뷰 화면에서 돌아오거나 새로고침할 때는 뜨지 않음)
    // - 브라우저 탭을 닫았다가 다시 열면 다시 표시
    switchYear(state.currentYear).then(() => {
        if (!hasSeenUpcomingPopup()) {
            markUpcomingPopupSeen();
            showUpcomingPopup();
        }
    });
});

// 이번 탭에서 7일 일정 팝업을 이미 띄웠는지 기억 (sessionStorage: 탭을 닫으면 지워짐)
const UPCOMING_SEEN_KEY = 'upcomingPopupSeen';

function hasSeenUpcomingPopup() {
    try {
        return sessionStorage.getItem(UPCOMING_SEEN_KEY) === '1';
    } catch (e) {
        return false; // 저장소를 못 쓰는 환경이면 예전처럼 매번 표시
    }
}

function markUpcomingPopupSeen() {
    try {
        sessionStorage.setItem(UPCOMING_SEEN_KEY, '1');
    } catch (e) { /* 무시 */ }
}

// --- Year Toggle Logic  ---
const ACTIVE_YEAR_CLASS = "px-4 py-1.5 rounded-md bg-sage text-white font-medium transition";
const INACTIVE_YEAR_CLASS = "px-4 py-1.5 rounded-md text-muted font-medium hover:bg-line/60 hover:text-ink transition";

function initYearButtons() {
    yearButtonsContainer.innerHTML = '';
    YEARS.forEach(year => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.year = year;
        btn.innerText = `${year}년`;
        btn.className = INACTIVE_YEAR_CLASS;
        btn.addEventListener('click', () => switchYear(year));
        yearButtonsContainer.appendChild(btn);
    });
}

function highlightYearButton(year) {
    Array.from(yearButtonsContainer.children).forEach(btn => {
        btn.className = Number(btn.dataset.year) === year ? ACTIVE_YEAR_CLASS : INACTIVE_YEAR_CLASS;
    });
}

async function switchYear(year) {
    state.currentYear = year;
    highlightYearButton(year);

    document.getElementById('calendar-title').innerText = `${year}년 캘린더`;
    state.selectedDate = null;
    document.getElementById('selected-date-display').innerText = "날짜를 선택하세요";
    taskListContainer.innerHTML = '<div class="text-center text-muted mt-10">날짜를 선택해주세요.</div>';

    await loadYearData(year);
    scrollToCurrentMonth(year);

    // 올해 캘린더면 오른쪽 목록에 오늘 일정을 바로 표시
    const today = new Date();
    if (year === today.getFullYear()) {
        updateList(toDateStr(today));
    }
}

// 올해 캘린더면 이번 달 위치로, 다른 연도면 1월(맨 위)로 이동합니다.
// (연도를 바꿀 때와 처음 접속할 때만 실행 — 일정 저장 후에는 보던 위치 유지)
function scrollToCurrentMonth(year) {
    const area = document.getElementById('calendar-area');
    const today = new Date();
    let top = 0;

    if (year === today.getFullYear()) {
        const monthDiv = document.getElementById(`month-${today.getMonth()}`);
        if (monthDiv) {
            top = monthDiv.getBoundingClientRect().top - area.getBoundingClientRect().top + area.scrollTop - 16;
        }
    }
    // 'instant': 처음 열 때 1월부터 쭉 스크롤되는 모습 없이 바로 이동
    area.scrollTo({ top: Math.max(0, top), behavior: 'instant' });
}

// --- Color Helpers ---
// 고른 색 하나로 일정 칩의 세 가지 색을 자동으로 만듭니다.
//   bg  : 아주 연한 바탕   text: 같은 계열의 진한 글자   bar: 왼쪽 색 막대
// 어떤 색을 고르든 글자가 잘 읽히도록 밝기를 정해 둔 값으로 맞춥니다.
function chipColors(hex) {
    const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '');
    if (!m) return { bg: '#F3F1EA', text: '#2F3B2F', bar: '#7A7468' };
    const [r, g, b] = [m[1], m[2], m[3]].map(v => parseInt(v, 16) / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const l = (max + min) / 2;
    let h = 0, sat = 0;
    if (max !== min) {
        const d = max - min;
        sat = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
        else if (max === g) h = (b - r) / d + 2;
        else h = (r - g) / d + 4;
        h *= 60;
    }
    const S = Math.round(sat * 100);
    const L = Math.round(l * 100);
    const H = Math.round(h);
    return {
        bg: `hsl(${H}, ${Math.min(S, 70)}%, 94%)`,
        text: `hsl(${H}, ${Math.min(S, 55)}%, 24%)`,
        bar: `hsl(${H}, ${Math.min(S, 70)}%, ${Math.min(Math.max(L, 45), 62)}%)`,
    };
}

// 요소에 칩 색을 입힙니다. (barWidth: 왼쪽 색 막대 두께, px)
function applyChipStyle(el, hex, barWidth = 3) {
    const c = chipColors(hex);
    el.style.backgroundColor = c.bg;
    el.style.color = c.text;
    el.style.borderLeft = `${barWidth}px solid ${c.bar}`;
}

function sameColor(a, b) {
    return (a || '').toLowerCase() === (b || '').toLowerCase();
}

// --- Data Fetching ---
async function loadYearData(year) {
    try {
        const [taskRes, reviewRes] = await Promise.all([
            fetch(`/api/tasks?year=${year}`),
            fetch('/api/reviews')
        ]);

        if (!taskRes.ok) throw new Error('Failed to fetch tasks');
        state.tasks = await taskRes.json();

        // 리뷰 데이터는 년도 필터가 API에 없다면 전체를 가져와서 클라이언트에서 필터링하거나 그냥 둡니다.
        // 여기서는 간단히 전체를 가져옵니다.
        if (reviewRes.ok) {
            state.reviews = await reviewRes.json();
        }

        renderCalendar(year);
    } catch (error) {
        console.error("Error loading data:", error);
        alert("데이터를 불러오는데 실패했습니다.");
    }
}

// --- Calendar Rendering ---
// 공휴일 데이터는 holidays.js에서 관리합니다.
function renderCalendar(year) {
    calendarContainer.innerHTML = '';
    const holidays = HOLIDAYS[year] || {};

    for (let month = 0; month < 12; month++) {
        const monthDiv = document.createElement('div');
        monthDiv.id = `month-${month}`; // 이번 달로 스크롤할 때 사용
        monthDiv.className = "bg-white p-4 rounded-xl border border-line break-inside-avoid";

        const monthTitle = document.createElement('h3');
        monthTitle.className = "text-lg font-semibold mb-2 text-ink border-b border-line pb-2";
        monthTitle.innerText = `${year}년 ${month + 1}월`;
        monthDiv.appendChild(monthTitle);

        const table = document.createElement('div');
        table.className = "grid grid-cols-7 gap-1 text-center text-sm";

        const days = ['일', '월', '화', '수', '목', '금', '토'];
        days.forEach(d => {
            const th = document.createElement('div');
            th.className = "font-medium text-xs py-1.5 " + (d === '일' ? 'text-holiday' : 'text-muted');
            th.innerText = d;
            table.appendChild(th);
        });

        const firstDay = new Date(year, month, 1).getDay();
        const lastDate = new Date(year, month + 1, 0).getDate();

        for (let i = 0; i < firstDay; i++) {
            table.appendChild(document.createElement('div'));
        }

        for (let d = 1; d <= lastDate; d++) {
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            const cell = document.createElement('div');

            // [수정 1] 전체 칸 호버 효과(hover:bg-blue-50) 제거
            cell.className = "min-h-[6rem] border border-line/70 rounded-md cursor-pointer flex flex-col items-start justify-start p-1 transition overflow-hidden relative hover:border-sage/50";

            const today = new Date();
            const isToday = today.getFullYear() === year && today.getMonth() === month && today.getDate() === d;
            const holidayName = holidays[dateStr];
            const isSunday = new Date(year, month, d).getDay() === 0;
            const isRedDay = isSunday || holidayName;

            // --- 날짜 헤더 영역 (날짜 + 공휴일 + 버튼) ---
            const dateHeader = document.createElement('div');
            dateHeader.className = "w-full flex justify-between items-start mb-1";

            // 왼쪽: 날짜 숫자
            const dateNum = document.createElement('span');
            dateNum.innerText = d;
            dateNum.className = `text-xs font-semibold ${isToday ? 'bg-sage text-white rounded-full w-5 h-5 flex items-center justify-center' : (isRedDay ? 'text-holiday' : 'text-ink')}`;
            dateHeader.appendChild(dateNum);

            // 오른쪽: 공휴일 텍스트 + [+] 버튼을 담을 컨테이너
            const rightContainer = document.createElement('div');
            rightContainer.className = "flex flex-col items-end gap-0.5";

            // [수정 2] + 버튼 추가
            const plusBtn = document.createElement('button');
            plusBtn.innerText = '+';
            plusBtn.className = "text-line hover:text-sage text-xs font-bold px-1 leading-none";
            plusBtn.onclick = (e) => {
                e.stopPropagation(); // 칸 클릭 이벤트(리스트 갱신) 방지
                openModal(dateStr);  // 모달 열기
            };
            rightContainer.appendChild(plusBtn);

            if (holidayName) {
                const holidayLabel = document.createElement('span');
                holidayLabel.className = "holiday-label text-[10px] text-holiday font-normal truncate max-w-[50px] leading-tight text-right";
                holidayLabel.innerText = holidayName;
                rightContainer.appendChild(holidayLabel);
            }

            dateHeader.appendChild(rightContainer);
            cell.appendChild(dateHeader);

            // --- 데이터 처리 ---
            const dayTasks = state.tasks.filter(t => t.date_str === dateStr).map(t => ({ ...t, type: 'task' }));
            const dayReviews = state.reviews
                .filter(r => !r.is_product && r.visit_date && r.visit_date.startsWith(dateStr)) // 제품 체험단은 날짜 칸에 표시 안 함
                .map(r => {
                    const dt = new Date(r.visit_date);
                    const h = dt.getHours();
                    const m = dt.getMinutes();
                    return {
                        id: r.id,
                        type: 'review',
                        content: r.experience_name,
                        hour: h > 12 ? h - 12 : (h === 0 ? 12 : h),
                        minute: m,
                        ampm: h >= 12 ? 'PM' : 'AM',
                        color_hex: r.color_hex || '#bbf7d0',
                        original_date: r.visit_date
                    };
                });

            const mixedEvents = [...dayTasks, ...dayReviews];
            mixedEvents.sort((a, b) => {
                const timeA = (a.ampm === 'PM' && a.hour !== 12 ? parseInt(a.hour) + 12 : (a.ampm === 'AM' && a.hour === 12 ? 0 : parseInt(a.hour))) * 60 + parseInt(a.minute);
                const timeB = (b.ampm === 'PM' && b.hour !== 12 ? parseInt(b.hour) + 12 : (b.ampm === 'AM' && b.hour === 12 ? 0 : parseInt(b.hour))) * 60 + parseInt(b.minute);
                return timeA - timeB;
            });

            if (mixedEvents.length > 0) {
                const maxDisplay = 3;
                mixedEvents.slice(0, maxDisplay).forEach(e => {
                    const taskItem = document.createElement('div');
                    
                    // [수정 3] 각 할일 리스트 호버 효과 (hover:brightness-90) 추가
                    taskItem.className = "w-full text-left text-[10px] px-1 py-0.5 mb-0.5 rounded-r truncate hover:brightness-95 cursor-pointer transition";
                    applyChipStyle(taskItem, e.color_hex, 3); // 연한 바탕 + 진한 글자 + 왼쪽 색 막대

                    const timeStr = `${e.ampm === 'AM' ? '오전' : '오후'} ${e.hour}:${String(e.minute).padStart(2, '0')}`;
                    taskItem.innerText = `${timeStr} ${e.content}`;
                    taskItem.title = `${timeStr} ${e.content}`;

                    cell.appendChild(taskItem);
                });

                if (mixedEvents.length > maxDisplay) {
                    const more = document.createElement('div');
                    more.className = "text-[10px] text-muted pl-1";
                    more.innerText = `+${mixedEvents.length - maxDisplay}개 더보기`;
                    cell.appendChild(more);
                }
            }

            // [수정 4] 칸 클릭 시 모달 열림 방지, 리스트만 업데이트
            cell.addEventListener('click', () => {
                // openModal(dateStr); // 제거됨
                updateList(dateStr, mixedEvents);
            });

            table.appendChild(cell);
        }

        monthDiv.appendChild(table);
        renderProductArea(monthDiv, year, month); // 달력 아래 '제품 체험단' 영역
        calendarContainer.appendChild(monthDiv);
    }
}

// --- 제품 체험단 영역 (달마다 달력 아래) ---
// 어느 달에 표시할지: 등록기한이 있으면 그 달, 없으면 리뷰를 입력한 달
function getProductMonthKey(r) {
    if (r.deadline && /^\d{4}-\d{2}/.test(r.deadline)) {
        return r.deadline.slice(0, 7); // 'YYYY-MM'
    }
    if (r.created_at) {
        const d = new Date(Number(r.created_at) * 1000);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    }
    return null;
}

function renderProductArea(monthDiv, year, month) {
    const key = `${year}-${String(month + 1).padStart(2, '0')}`;
    const products = state.reviews
        .filter(r => r.is_product && getProductMonthKey(r) === key)
        .sort((a, b) => {
            // 등록기한 빠른 순 (기한 없는 항목은 뒤로), 같으면 입력한 순
            const da = a.deadline || '9999-99-99';
            const db = b.deadline || '9999-99-99';
            return da === db ? a.id - b.id : da.localeCompare(db);
        });

    if (products.length === 0) return; // 제품이 없는 달은 영역을 아예 숨김

    const collapsed = state.collapsedProductMonths.has(key);

    const area = document.createElement('div');
    area.className = "product-area mt-4 pt-3 border-t border-line";

    const header = document.createElement('div');
    header.className = "flex items-center justify-between";

    const title = document.createElement('div');
    title.className = "flex items-baseline gap-1.5";
    const titleText = document.createElement('span');
    titleText.className = "text-sm font-semibold text-ink";
    titleText.innerText = "제품 체험단";
    const count = document.createElement('span');
    count.className = "text-xs text-muted";
    count.innerText = `${products.length}개`;
    title.append(titleText, count);

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = "product-toggle text-xs text-muted hover:text-ink px-2 py-1 rounded hover:bg-cream transition";

    const list = document.createElement('div');
    list.className = "product-list flex flex-wrap gap-1.5 mt-2";

    products.forEach(r => {
        // 보기 전용 박스: 세이지 초록 바탕 + 흰 글자, 체험명만 표시
        const box = document.createElement('span');
        box.className = "inline-block max-w-full truncate px-2.5 py-1 rounded-md bg-sage text-white text-xs font-medium";
        box.innerText = r.experience_name;
        box.title = r.experience_name; // 길어서 잘린 이름은 마우스를 올리면 전체 표시
        list.appendChild(box);
    });

    const applyState = (isCollapsed) => {
        list.classList.toggle('hidden', isCollapsed);
        toggleBtn.innerText = isCollapsed ? '펼치기 ▼' : '접기 ▲';
        toggleBtn.setAttribute('aria-expanded', String(!isCollapsed));
    };
    applyState(collapsed);

    toggleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const nowCollapsed = !state.collapsedProductMonths.has(key);
        if (nowCollapsed) state.collapsedProductMonths.add(key);
        else state.collapsedProductMonths.delete(key);
        applyState(nowCollapsed);
    });

    header.append(title, toggleBtn);
    area.append(header, list);
    monthDiv.appendChild(area);
}

// --- Event Helpers ---
// 날짜를 'YYYY-MM-DD' 문자열로 (한국 시간 기준, toISOString은 UTC라 쓰지 않음)
function toDateStr(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// 하루치 일정(할일 + 리뷰 방문일)을 시간순으로 모아 돌려줍니다.
function getEventsForDate(dateStr, tasks = state.tasks) {
    const dayTasks = tasks.filter(t => t.date_str === dateStr).map(t => ({ ...t, type: 'task' }));
    const dayReviews = state.reviews
        .filter(r => !r.is_product && r.visit_date && r.visit_date.startsWith(dateStr)) // 제품 체험단 제외
        .map(r => {
            const dt = new Date(r.visit_date);
            const h = dt.getHours();
            const m = dt.getMinutes();
            return {
                id: r.id,
                type: 'review',
                content: r.experience_name,
                hour: h > 12 ? h - 12 : (h === 0 ? 12 : h),
                minute: m,
                ampm: h >= 12 ? 'PM' : 'AM',
                color_hex: r.color_hex || '#bbf7d0',
                original_date: r.visit_date
            };
        });
    const events = [...dayTasks, ...dayReviews];
    const toMinutes = e => (e.ampm === 'PM' && e.hour !== 12 ? parseInt(e.hour) + 12 : (e.ampm === 'AM' && e.hour === 12 ? 0 : parseInt(e.hour))) * 60 + parseInt(e.minute);
    events.sort((a, b) => toMinutes(a) - toMinutes(b));
    return events;
}

// --- 앞으로 7일 일정 팝업 (접속할 때 한 번) ---
async function showUpcomingPopup() {
    const today = new Date();
    const days = [];
    for (let i = 1; i <= 7; i++) {
        const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
        days.push({ offset: i, date: d, dateStr: toDateStr(d) });
    }

    // 범위에 걸친 연도의 할일 가져오기 (12월 말이면 다음 해 1월까지 포함)
    const years = [...new Set(days.map(d => d.date.getFullYear()))];
    let tasks = [];
    try {
        for (const y of years) {
            if (y === state.currentYear) {
                tasks = tasks.concat(state.tasks);
            } else {
                const res = await fetch(`/api/tasks?year=${y}`);
                if (res.ok) tasks = tasks.concat(await res.json());
            }
        }
    } catch (err) {
        console.error("Upcoming popup load error:", err);
        return; // 팝업은 부가 기능이라 실패해도 조용히 넘어감
    }

    const groups = days
        .map(d => ({ ...d, events: getEventsForDate(d.dateStr, tasks) }))
        .filter(g => g.events.length > 0);

    if (groups.length === 0) return; // 일정이 없으면 팝업을 띄우지 않음

    const week = ['일', '월', '화', '수', '목', '금', '토'];
    const fmt = d => `${d.getMonth() + 1}/${d.getDate()}(${week[d.getDay()]})`;
    document.getElementById('upcoming-range').innerText = `${fmt(days[0].date)} ~ ${fmt(days[6].date)}`;

    const list = document.getElementById('upcoming-list');
    list.innerHTML = '';
    groups.forEach(g => {
        const section = document.createElement('div');

        const header = document.createElement('div');
        header.className = "flex items-center justify-between text-sm font-semibold text-ink mb-1.5";
        const dateLabel = document.createElement('span');
        dateLabel.innerText = `${g.date.getMonth() + 1}월 ${g.date.getDate()}일 (${week[g.date.getDay()]})`;
        const dLabel = document.createElement('span');
        dLabel.className = "text-xs font-medium text-sage";
        dLabel.innerText = g.offset === 1 ? '내일' : `${g.offset}일 후`;
        header.append(dateLabel, dLabel);
        section.appendChild(header);

        g.events.forEach(e => {
            const item = document.createElement('div');
            item.className = "flex items-center gap-2 px-3 py-2 mb-1 rounded-r-md text-sm";
            applyChipStyle(item, e.color_hex, 3);

            const time = document.createElement('span');
            time.className = "text-xs font-bold opacity-80 whitespace-nowrap";
            time.innerText = `${e.ampm === 'AM' ? '오전' : '오후'} ${e.hour}:${String(e.minute).padStart(2, '0')}`;

            const text = document.createElement('span');
            text.className = "flex-1 truncate";
            text.innerText = e.content;
            text.title = e.content;

            item.append(time, text);
            if (e.type === 'review') {
                const tag = document.createElement('span');
                tag.className = "text-[10px] px-1.5 py-0.5 rounded bg-white/70 whitespace-nowrap";
                tag.innerText = '리뷰';
                item.appendChild(tag);
            }
            section.appendChild(item);
        });
        list.appendChild(section);
    });

    const modalEl = document.getElementById('upcoming-modal');
    modalEl.classList.remove('hidden');
    modalEl.classList.add('flex');
    document.getElementById('upcoming-close').focus();
}

function closeUpcomingPopup() {
    const modalEl = document.getElementById('upcoming-modal');
    modalEl.classList.add('hidden');
    modalEl.classList.remove('flex');
}

// --- List Logic ---
function updateList(dateStr, preCalculatedEvents = null) {
    state.selectedDate = dateStr;
    document.getElementById('selected-date-display').innerText = dateStr;

    const events = preCalculatedEvents || getEventsForDate(dateStr);

    taskListContainer.innerHTML = '';

    if (events.length === 0) {
        taskListContainer.innerHTML = '<div class="text-center text-muted mt-10">등록된 일정이 없습니다.</div>';
        return;
    }

    events.forEach(e => {
        const item = document.createElement('div');
        applyChipStyle(item, e.color_hex, 4); // 연한 바탕 + 진한 글자 + 왼쪽 색 막대
        item.className = "p-3 rounded-r-lg flex justify-between items-start group transition hover:brightness-[.97]";

        const contentDiv = document.createElement('div');
        contentDiv.className = "flex-1 mr-2 overflow-hidden";

        const timeSpan = document.createElement('div');
        timeSpan.className = "text-xs font-bold opacity-80 mb-1";
        timeSpan.innerText = `${e.ampm} ${String(e.hour).padStart(2, '0')}:${String(e.minute).padStart(2, '0')}`;

        const textSpan = document.createElement('div');
        textSpan.className = "text-base font-medium truncate";
        textSpan.innerText = e.content;

        contentDiv.appendChild(timeSpan);
        contentDiv.appendChild(textSpan);

        item.appendChild(contentDiv);

        if (e.type === 'task') {
            const actions = document.createElement('div');
            actions.className = "flex gap-2 opacity-0 group-hover:opacity-100 transition";

            const editBtn = document.createElement('button');
            editBtn.innerHTML = '✎';
            editBtn.className = "hover:opacity-60 transition";
            editBtn.onclick = (evt) => { evt.stopPropagation(); openModal(dateStr, e); };

            const delBtn = document.createElement('button');
            delBtn.innerHTML = '🗑';
            delBtn.className = "hover:opacity-60 transition";
            delBtn.onclick = (evt) => { evt.stopPropagation(); deleteTask(e.id); };

            actions.appendChild(editBtn);
            actions.appendChild(delBtn);
            item.appendChild(actions);
        } else {
            // Review item
            const actions = document.createElement('div');
            actions.className = "flex gap-2 opacity-0 group-hover:opacity-100 transition";

            // Edit Review Button
            const editBtn = document.createElement('button');
            editBtn.innerHTML = '✎';
            editBtn.className = "hover:opacity-60 transition";
            editBtn.onclick = (evt) => { evt.stopPropagation(); openModal(dateStr, e, 'review'); };

            const linkBtn = document.createElement('button');
            linkBtn.innerHTML = '🔗';
            linkBtn.title = "리뷰 관리로 이동";
            linkBtn.className = "hover:opacity-60 transition";
            linkBtn.onclick = (evt) => { evt.stopPropagation(); location.href = 'review.html'; };

            actions.appendChild(editBtn);
            actions.appendChild(linkBtn);
            item.appendChild(actions);
        }

        taskListContainer.appendChild(item);
    });
}

// --- Modal & Form Logic [cite: 6, 7, 8] ---
function initModal() {
    // Close modal logic
    document.getElementById('btn-cancel').addEventListener('click', closeModal);

    // Color Palette Selection (기본 팔레트 버튼)
    const palette = document.getElementById('color-palette');
    palette.addEventListener('click', (e) => {
        if (e.target.tagName === 'BUTTON') {
            selectColor(e.target.dataset.color);
        }
    });

    // 직접 고르기 (브라우저 기본 색 선택 창)
    const customInput = document.getElementById('custom-color');
    customInput.addEventListener('input', (e) => selectColor(e.target.value));

    // Form Submit
    taskForm.addEventListener('submit', handleTaskSubmit);
}

// 색을 선택 상태로 만들고, 테두리 표시와 미리보기를 갱신합니다.
function selectColor(color) {
    const palette = document.getElementById('color-palette');
    const customWrap = document.getElementById('custom-color-wrap');
    const customInput = document.getElementById('custom-color');
    const preview = document.getElementById('color-preview');

    document.getElementById('task-color').value = color;

    // 기본 팔레트에 있는 색이면 그 버튼에, 없으면 '직접 고르기'에 테두리 표시
    let matched = false;
    Array.from(palette.querySelectorAll('button')).forEach(btn => {
        const isMatch = sameColor(btn.dataset.color, color);
        btn.classList.toggle('ring-sage', isMatch);
        btn.classList.toggle('ring-offset-2', isMatch);
        if (isMatch) matched = true;
    });
    customWrap.classList.toggle('ring-sage', !matched);
    customWrap.classList.toggle('ring-offset-2', !matched);
    customInput.value = color.toLowerCase();

    applyChipStyle(preview, color, 3);
}

function openModal(dateStr, taskToEdit = null, type = 'task') {
    state.selectedDate = dateStr; // Ensure date is set
    modal.classList.remove('hidden');
    modal.classList.add('flex');

    // Reset or Fill Form
    if (taskToEdit) {
        state.editingType = type; // 'task' or 'review'
        state.currentTaskEditId = taskToEdit.id;
        document.getElementById('modal-title').innerText = type === 'review' ? "리뷰 수정" : "할일 수정";
        document.getElementById('task-content').value = taskToEdit.content;
        document.getElementById('task-ampm').value = taskToEdit.ampm;
        document.getElementById('task-hour').value = taskToEdit.hour;
        document.getElementById('task-minute').value = taskToEdit.minute;
        selectColor(taskToEdit.color_hex || DEFAULT_TASK_COLOR); // 저장된 색 표시 (직접 고른 색 포함)

    } else {
        state.editingType = 'task'; // New is always task
        state.currentTaskEditId = null;
        document.getElementById('modal-title').innerText = "할일 입력";
        taskForm.reset();
        selectColor(DEFAULT_TASK_COLOR); // Default
    }
}

function closeModal() {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
}

async function handleTaskSubmit(e) {
    e.preventDefault();

    const content = document.getElementById('task-content').value;
    const ampm = document.getElementById('task-ampm').value;
    const hour = document.getElementById('task-hour').value;
    const minute = document.getElementById('task-minute').value;
    const color = document.getElementById('task-color').value;

    // Validation
    if (!content.trim()) { alert("내용을 입력해주세요."); return; }
    if (content.length > 150) { alert("150자 이내로 입력해주세요."); return; }
    if (hour === '' || minute === '') { alert("시간과 분을 모두 입력해주세요."); return; }
    const hourNum = Number(hour);
    const minuteNum = Number(minute);
    if (!Number.isInteger(hourNum) || hourNum < 0 || hourNum > 12) { alert("시간은 0~12 사이로 입력해주세요."); return; }
    if (!Number.isInteger(minuteNum) || minuteNum < 0 || minuteNum > 59) { alert("분은 0~59 사이로 입력해주세요."); return; }

    const isReview = state.editingType === 'review';

    if (isReview) {
        // Find original review to keep other fields
        const original = state.reviews.find(r => r.id === state.currentTaskEditId);
        if (!original) { alert("원본 데이터를 찾을 수 없습니다."); return; }

        // Construct visit_date from time inputs
        // Note: state.selectedDate is YYYY-MM-DD
        // We need YYYY-MM-DDTHH:mm
        // Convert 12h to 24h
        let h = hourNum;
        if (ampm === 'PM' && h !== 12) h += 12;
        if (ampm === 'AM' && h === 12) h = 0;

        const visit_date = `${state.selectedDate}T${String(h).padStart(2, '0')}:${String(minuteNum).padStart(2, '0')}`;

        const payload = {
            id: state.currentTaskEditId,
            channel: original.channel,
            experience_name: content, // Update experience name? Or keep original? User said "color modify", but usually expect content edit too. Let's allow it.
            deadline: original.deadline,
            caution: original.caution,
            provided_item: original.provided_item,
            visit_date: visit_date,
            color_hex: color,
            is_reviewed: original.is_reviewed
        };

        try {
            const res = await fetch('/api/reviews', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (res.ok) {
                closeModal();
                await loadYearData(state.currentYear);
                updateList(state.selectedDate);
            } else {
                alert('리뷰 수정 실패');
            }
        } catch (e) { console.error(e); }

    } else {
        // Standard Task Logic
        const payload = {
            date_str: state.selectedDate,
            ampm, hour: hourNum, minute: minuteNum, content, color_hex: color,
            id: state.currentTaskEditId
        };
        const method = state.currentTaskEditId ? 'PUT' : 'POST';

        try {
            const res = await fetch('/api/tasks', {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                closeModal();
                await loadYearData(state.currentYear);
                updateList(state.selectedDate);
            } else {
                alert('저장 실패');
            }
        } catch (err) {
            console.error(err);
        }
    }
}

async function deleteTask(id) {
    if (!confirm("정말 삭제하시겠습니까?")) return;

    try {
        await fetch(`/api/tasks?id=${id}`, { method: 'DELETE' });
        await loadYearData(state.currentYear);
        updateList(state.selectedDate);
    } catch (e) {
        alert("삭제 중 오류가 발생했습니다.");
    }
}

function initResizer() {
    const resizer = document.getElementById('resizer');
    const leftSide = document.getElementById('calendar-area');
    const rightSide = document.getElementById('list-area');
    const container = document.getElementById('main-container');

    // [추가됨 1] 페이지 로드 시 저장된 너비가 있으면 즉시 적용
    const savedWidth = localStorage.getItem('calendarLayoutWidth');
    if (savedWidth) {
        // 저장된 값이 전체 컨테이너보다 크지 않은지 등 안전장치 (선택사항)
        // 여기서는 단순하게 적용합니다.
        leftSide.style.width = savedWidth;
    }

    // 현재 상태를 디폴트(최소 너비)로 설정
    const minLeftWidth = leftSide.getBoundingClientRect().width; // 초기 로딩 시점의 2/3 지점 혹은 저장된 지점

    let x = 0;
    let leftWidth = 0;

    const onMouseDown = (e) => {
        x = e.clientX;
        leftWidth = leftSide.getBoundingClientRect().width;

        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';

        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
    };

    const onMouseMove = (e) => {
        const dx = e.clientX - x;
        const newLeftWidth = leftWidth + dx;
        const containerWidth = container.getBoundingClientRect().width;
        
        // 오른쪽 영역의 최소 너비 (200px)
        const minRightWidth = 200; 

        // 왼쪽 최소 너비 제한 (너무 작아지지 않게) -> 초기 로드 시점 기준이 아니라 절대값(예: 300px)으로 잡는 게 더 안전할 수 있음
        // 여기서는 기존 로직 유지하되, 만약 저장된 값이 있어서 minLeftWidth가 변했다면 
        // "절대적인 최소값(예: 400px)"을 하드코딩하는 것이 UX상 좋습니다.
        if (newLeftWidth < 400) return; 

        // 오른쪽 최대 이동 제한
        if (containerWidth - newLeftWidth < minRightWidth) return;

        leftSide.style.width = `${newLeftWidth}px`;
    };

    const onMouseUp = () => {
        document.body.style.cursor = 'default';
        document.body.style.userSelect = 'auto';

        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);

        // [추가됨 2] 드래그가 끝났을 때 현재 너비를 저장
        localStorage.setItem('calendarLayoutWidth', leftSide.style.width);
    };

    resizer.addEventListener('mousedown', onMouseDown);
}