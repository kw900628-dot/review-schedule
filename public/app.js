// public/app.js

// State Management
const state = {
    currentYear: 2026,
    selectedDate: null,
    tasks: [], // 전체 데이터 캐싱
    reviews: [], // 리뷰 데이터 캐싱
    currentTaskEditId: null
};

// DOM Elements
const calendarContainer = document.getElementById('calendar-container');
const taskListContainer = document.getElementById('task-list');
const modal = document.getElementById('task-modal');
const taskForm = document.getElementById('task-form');
const btn2026 = document.getElementById('btn-2026');
const btn2027 = document.getElementById('btn-2027');

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    initYearButtons();
    initModal();
    loadYearData(state.currentYear);
    initResizer();
});

// --- Year Toggle Logic  ---
function initYearButtons() {
    btn2026.addEventListener('click', () => switchYear(2026));
    btn2027.addEventListener('click', () => switchYear(2027));
}

async function switchYear(year) {
    state.currentYear = year;
    // UI Update
    if (year === 2026) {
        btn2026.classList.replace('bg-blue-400', 'bg-blue-600');
        btn2026.classList.remove('opacity-70');
        btn2027.classList.replace('bg-blue-600', 'bg-blue-400');
        btn2027.classList.add('opacity-70');
    } else {
        btn2027.classList.replace('bg-blue-400', 'bg-blue-600');
        btn2027.classList.remove('opacity-70');
        btn2026.classList.replace('bg-blue-600', 'bg-blue-400');
        btn2026.classList.add('opacity-70');
    }

    document.getElementById('calendar-title').innerText = `${year}년 캘린더`;
    state.selectedDate = null;
    document.getElementById('selected-date-display').innerText = "날짜를 선택하세요";
    taskListContainer.innerHTML = '<div class="text-center text-gray-400 mt-10">날짜를 선택해주세요.</div>';

    await loadYearData(year);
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
// Holiday Data (Hardcoded for 2026, 2027)
const holidays = {
    "2026-01-01": "신정",
    "2026-02-16": "설날 연휴", "2026-02-17": "설날", "2026-02-18": "설날 연휴", "2026-02-19": "대체공휴일",
    "2026-03-01": "삼일절", "2026-03-02": "대체공휴일",
    "2026-05-05": "어린이날", "2026-05-06": "대체공휴일",
    "2026-05-24": "부처님오신날", "2026-05-25": "대체공휴일",
    "2026-06-06": "현충일",
    "2026-08-15": "광복절",
    "2026-09-24": "추석 연휴", "2026-09-25": "추석", "2026-09-26": "추석 연휴",
    "2026-10-03": "개천절", "2026-10-05": "대체공휴일",
    "2026-10-09": "한글날",
    "2026-12-25": "성탄절",
    // 2027 (Brief set for example)
    "2027-01-01": "신정",
    "2027-02-06": "설날 연휴", "2027-02-07": "설날", "2027-02-08": "설날 연휴", "2027-02-09": "대체공휴일",
    "2027-03-01": "삼일절",
    "2027-05-05": "어린이날",
    "2027-05-13": "부처님오신날",
    "2027-06-06": "현충일",
    "2027-08-15": "광복절", "2027-08-16": "대체공휴일",
    "2027-09-14": "추석 연휴", "2027-09-15": "추석", "2027-09-16": "추석 연휴",
    "2027-10-03": "개천절", "2027-10-04": "대체공휴일",
    "2027-10-09": "한글날",
    "2027-12-25": "성탄절"
};

// --- Calendar Rendering ---
// --- Calendar Rendering ---
function renderCalendar(year) {
    calendarContainer.innerHTML = '';

    for (let month = 0; month < 12; month++) {
        const monthDiv = document.createElement('div');
        monthDiv.className = "bg-white p-4 rounded shadow-sm border border-gray-200 break-inside-avoid";

        const monthTitle = document.createElement('h3');
        monthTitle.className = "text-lg font-bold mb-2 text-gray-700 border-b pb-1";
        monthTitle.innerText = `${year}년 ${month + 1}월`;
        monthDiv.appendChild(monthTitle);

        const table = document.createElement('div');
        table.className = "grid grid-cols-7 gap-1 text-center text-sm";

        const days = ['일', '월', '화', '수', '목', '금', '토'];
        days.forEach(d => {
            const th = document.createElement('div');
            th.className = "font-bold text-gray-500 py-1";
            if (d === '일') th.classList.add('text-red-500');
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
            cell.className = "min-h-[6rem] border border-gray-100 rounded cursor-pointer flex flex-col items-start justify-start p-1 transition overflow-hidden relative";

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
            dateNum.className = `text-xs font-semibold ${isToday ? 'bg-blue-500 text-white rounded-full w-5 h-5 flex items-center justify-center' : ''}`;
            if (isRedDay && !isToday) dateNum.classList.add('text-red-500');
            dateHeader.appendChild(dateNum);

            // 오른쪽: 공휴일 텍스트 + [+] 버튼을 담을 컨테이너
            const rightContainer = document.createElement('div');
            rightContainer.className = "flex flex-col items-end gap-0.5";

            // [수정 2] + 버튼 추가
            const plusBtn = document.createElement('button');
            plusBtn.innerText = '+';
            plusBtn.className = "text-gray-300 hover:text-blue-500 text-xs font-bold px-1 leading-none";
            plusBtn.onclick = (e) => {
                e.stopPropagation(); // 칸 클릭 이벤트(리스트 갱신) 방지
                openModal(dateStr);  // 모달 열기
            };
            rightContainer.appendChild(plusBtn);

            if (holidayName) {
                const holidayLabel = document.createElement('span');
                holidayLabel.className = "text-[10px] text-red-500 font-normal truncate max-w-[50px] leading-tight text-right";
                holidayLabel.innerText = holidayName;
                rightContainer.appendChild(holidayLabel);
            }

            dateHeader.appendChild(rightContainer);
            cell.appendChild(dateHeader);

            // --- 데이터 처리 ---
            const dayTasks = state.tasks.filter(t => t.date_str === dateStr).map(t => ({ ...t, type: 'task' }));
            const dayReviews = state.reviews
                .filter(r => r.visit_date && r.visit_date.startsWith(dateStr))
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
                    taskItem.className = "w-full text-left text-[10px] p-0.5 mb-0.5 rounded truncate hover:brightness-90 cursor-pointer transition";
                    
                    taskItem.style.backgroundColor = e.color_hex;
                    taskItem.style.color = "#374151";

                    const timeStr = `${e.ampm === 'AM' ? '오전' : '오후'} ${e.hour}:${String(e.minute).padStart(2, '0')}`;
                    taskItem.innerText = `${timeStr} ${e.content}`;
                    taskItem.title = `${timeStr} ${e.content}`;

                    cell.appendChild(taskItem);
                });

                if (mixedEvents.length > maxDisplay) {
                    const more = document.createElement('div');
                    more.className = "text-[9px] text-gray-400 pl-1";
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
        calendarContainer.appendChild(monthDiv);
    }
}

// --- List Logic ---
function updateList(dateStr, preCalculatedEvents = null) {
    state.selectedDate = dateStr;
    document.getElementById('selected-date-display').innerText = dateStr;

    let events = preCalculatedEvents;
    if (!events) {
        const dayTasks = state.tasks.filter(t => t.date_str === dateStr).map(t => ({ ...t, type: 'task' }));
        const dayReviews = state.reviews
            .filter(r => r.visit_date && r.visit_date.startsWith(dateStr))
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
        events = [...dayTasks, ...dayReviews];
        events.sort((a, b) => {
            const timeA = (a.ampm === 'PM' && a.hour !== 12 ? parseInt(a.hour) + 12 : (a.ampm === 'AM' && a.hour === 12 ? 0 : parseInt(a.hour))) * 60 + parseInt(a.minute);
            const timeB = (b.ampm === 'PM' && b.hour !== 12 ? parseInt(b.hour) + 12 : (b.ampm === 'AM' && b.hour === 12 ? 0 : parseInt(b.hour))) * 60 + parseInt(b.minute);
            return timeA - timeB;
        });
    }

    taskListContainer.innerHTML = '';

    if (events.length === 0) {
        taskListContainer.innerHTML = '<div class="text-center text-gray-400 mt-10">등록된 일정이 없습니다.</div>';
        return;
    }

    events.forEach(e => {
        const item = document.createElement('div');
        item.style.backgroundColor = e.color_hex;
        item.className = "p-3 rounded shadow-sm flex justify-between items-start group transition hover:shadow-md";

        const contentDiv = document.createElement('div');
        contentDiv.className = "flex-1 mr-2 overflow-hidden";

        const timeSpan = document.createElement('div');
        timeSpan.className = "text-xs font-bold text-gray-600 mb-1";
        timeSpan.innerText = `${e.ampm} ${String(e.hour).padStart(2, '0')}:${String(e.minute).padStart(2, '0')}`;

        const textSpan = document.createElement('div');
        textSpan.className = "text-base font-medium text-gray-800 truncate";
        textSpan.innerText = e.content;

        contentDiv.appendChild(timeSpan);
        contentDiv.appendChild(textSpan);

        item.appendChild(contentDiv);

        if (e.type === 'task') {
            const actions = document.createElement('div');
            actions.className = "flex gap-2 opacity-0 group-hover:opacity-100 transition";

            const editBtn = document.createElement('button');
            editBtn.innerHTML = '✎';
            editBtn.className = "text-gray-600 hover:text-blue-600";
            editBtn.onclick = (evt) => { evt.stopPropagation(); openModal(dateStr, e); };

            const delBtn = document.createElement('button');
            delBtn.innerHTML = '🗑';
            delBtn.className = "text-gray-600 hover:text-red-600";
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
            editBtn.className = "text-gray-600 hover:text-green-600";
            editBtn.onclick = (evt) => { evt.stopPropagation(); openModal(dateStr, e, 'review'); };

            const linkBtn = document.createElement('button');
            linkBtn.innerHTML = '🔗';
            linkBtn.title = "리뷰 관리로 이동";
            linkBtn.className = "text-gray-600 hover:text-green-600";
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

    // Color Palette Selection
    const palette = document.getElementById('color-palette');
    const colorInput = document.getElementById('task-color');
    palette.addEventListener('click', (e) => {
        if (e.target.tagName === 'BUTTON') {
            // Remove rings from all
            Array.from(palette.children).forEach(c => c.classList.remove('ring-gray-400', 'ring-offset-2'));
            // Add ring to selected
            e.target.classList.add('ring-gray-400', 'ring-offset-2');
            colorInput.value = e.target.dataset.color;
        }
    });

    // Form Submit
    taskForm.addEventListener('submit', handleTaskSubmit);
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
        document.getElementById('task-color').value = taskToEdit.color_hex || '#FFADAD'; // Fallback

        // Highlight chosen color
        const palette = document.getElementById('color-palette');
        Array.from(palette.children).forEach(c => {
            c.classList.remove('ring-gray-400', 'ring-offset-2');
            if (c.dataset.color === (taskToEdit.color_hex || '#FFADAD')) {
                c.classList.add('ring-gray-400', 'ring-offset-2');
            }
        });

    } else {
        state.editingType = 'task'; // New is always task
        state.currentTaskEditId = null;
        document.getElementById('modal-title').innerText = "할일 입력";
        taskForm.reset();
        document.getElementById('task-color').value = '#FFADAD'; // Default

        // Reset rings
        const palette = document.getElementById('color-palette');
        Array.from(palette.children).forEach(c => c.classList.remove('ring-gray-400', 'ring-offset-2'));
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

    // Validation [cite: 7]
    if (content.length > 150) { alert("150자 이내로 입력해주세요."); return; }
    if (hour < 0 || hour > 12) { alert("시간 형식이 올바르지 않습니다."); return; }
    if (minute < 0 || minute > 60) { alert("분 형식이 올바르지 않습니다."); return; }

    const isReview = state.editingType === 'review';

    if (isReview) {
        // Find original review to keep other fields
        const original = state.reviews.find(r => r.id === state.currentTaskEditId);
        if (!original) { alert("원본 데이터를 찾을 수 없습니다."); return; }

        // Construct visit_date from time inputs
        // Note: state.selectedDate is YYYY-MM-DD
        // We need YYYY-MM-DDTHH:mm
        // Convert 12h to 24h
        let h = parseInt(hour);
        if (ampm === 'PM' && h !== 12) h += 12;
        if (ampm === 'AM' && h === 12) h = 0;

        const visit_date = `${state.selectedDate}T${String(h).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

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
            ampm, hour, minute, content, color_hex: color,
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