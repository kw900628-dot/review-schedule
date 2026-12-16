// public/review.js
const state = {
    reviews: [],
    filterChannel: null,
    filterStatus: 'unreviewed',
    sortOrder: null,
    sortField: null
};

document.addEventListener('DOMContentLoaded', () => {
    loadReviews();
    setupForm();
    setupFilter();
    setupSorting();
    document.getElementById('btn-export-excel').addEventListener('click', exportReviewsToExcel);
});

// --- 엑셀 다운로드 (백업용) ---
// 엑셀 파일을 만드는 라이브러리(SheetJS)는 버튼을 누를 때만 불러옵니다.
const SHEETJS_URL = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js';

function loadSheetJS() {
    if (window.XLSX) return Promise.resolve();
    return new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = SHEETJS_URL;
        s.onload = () => resolve();
        s.onerror = () => reject(new Error('엑셀 라이브러리를 불러오지 못했습니다.'));
        document.head.appendChild(s);
    });
}

async function exportReviewsToExcel() {
    const btn = document.getElementById('btn-export-excel');
    const label = btn.innerText;
    btn.disabled = true;
    btn.innerText = '내보내는 중…';

    try {
        // 화면 필터와 상관없이 서버에서 전체 목록을 새로 받아옴
        const [res] = await Promise.all([fetch('/api/reviews'), loadSheetJS()]);
        if (!res.ok) throw new Error('리뷰 목록을 불러오지 못했습니다.');
        const reviews = await res.json();

        const pad = n => String(n).padStart(2, '0');
        const fmtVisit = v => v ? v.replace('T', ' ') : '';
        const fmtCreated = sec => {
            if (!sec) return '';
            const d = new Date(Number(sec) * 1000);
            return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
        };

        // 오래된 순(번호순)으로 정렬
        const rows = reviews
            .slice()
            .sort((a, b) => a.id - b.id)
            .map(r => ({
                '번호': r.id,
                '채널': r.channel || '',
                '체험명': r.experience_name || '',
                '제공 내역': r.provided_item || '',
                '방문시 주의': r.caution || '',
                '방문예정일': fmtVisit(r.visit_date),
                '등록기한': r.deadline || '',
                '제품': r.is_product ? '제품' : '',
                '완료': r.is_reviewed ? '완료' : '미완료',
                '색상': r.color_hex || '',
                '입력일시': fmtCreated(r.created_at)
            }));

        // 화면 표와 같은 이름·순서 (앞에 번호, 뒤에 색상·입력일시 추가)
        const headers = ['번호', '채널', '체험명', '제공 내역', '방문시 주의', '방문예정일', '등록기한', '제품', '완료', '색상', '입력일시'];
        const sheet = XLSX.utils.json_to_sheet(rows, { header: headers });
        sheet['!cols'] = [6, 12, 40, 30, 30, 18, 12, 8, 8, 10, 18].map(w => ({ wch: w })); // 열 너비
        sheet['!autofilter'] = { ref: sheet['!ref'] || 'A1:K1' }; // 머리글에 필터 버튼

        const book = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(book, sheet, '리뷰 목록');

        const t = new Date();
        const fileName = `리뷰목록_${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}.xlsx`;
        XLSX.writeFile(book, fileName);
    } catch (err) {
        console.error('Excel export error:', err);
        alert(`엑셀 다운로드에 실패했습니다.\n${err.message}`);
    } finally {
        btn.disabled = false;
        btn.innerText = label;
    }
}

async function loadReviews() {
    try {
        const res = await fetch('/api/reviews');
        if (!res.ok) throw new Error("Server Error");
        state.reviews = await res.json();
        renderTable();
        updateFilterOptions();
    } catch (e) {
        console.error("Load failed", e);
    }
}

// [보안] XSS 방지를 위해 innerHTML 사용을 중단하고 DOM 생성 방식으로 변경
function renderTable() {
    const tbody = document.getElementById('review-list');
    tbody.innerHTML = ''; // 초기화는 괜찮음

    // Filtering & Sorting (기존 로직 유지)
    let displayData = state.reviews;
    if (state.filterChannel) {
        displayData = displayData.filter(r => r.channel === state.filterChannel);
    }
    if (state.filterStatus === 'reviewed') {
        displayData = displayData.filter(r => r.is_reviewed);
    } else if (state.filterStatus === 'unreviewed') {
        displayData = displayData.filter(r => !r.is_reviewed);
    }

    if (state.sortOrder && state.sortField) {
        displayData.sort((a, b) => {
            let valA = a[state.sortField] || '';
            let valB = b[state.sortField] || '';
            if (valA < valB) return state.sortOrder === 'asc' ? -1 : 1;
            if (valA > valB) return state.sortOrder === 'asc' ? 1 : -1;
            return 0;
        });
    }

    if (displayData.length === 0) {
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 9;
        td.className = "p-10 text-center text-muted";
        td.textContent = "데이터가 없습니다.";
        tr.appendChild(td);
        tbody.appendChild(tr);
        return;
    }

    // [보안] 텍스트 노드를 사용하여 스크립트 실행 방지
    displayData.forEach(r => {
        const tr = document.createElement('tr');
        tr.className = "hover:bg-paper transition";

        // Helper: 안전한 셀 생성 함수
        const createCell = (text, className = "p-4") => {
            const td = document.createElement('td');
            td.className = className;
            td.textContent = text || '-'; // textContent는 HTML 태그를 텍스트로만 렌더링함 (안전)
            return td;
        };

        // 1. Channel
        tr.appendChild(createCell(r.channel));
        // 2. Experience Name
        tr.appendChild(createCell(r.experience_name));
        // 3. Provided Item
        tr.appendChild(createCell(r.provided_item));
        // 4. Caution
        tr.appendChild(createCell(r.caution));

        // 5. Visit Date (줄바꿈 처리를 위해 별도 로직)
        const tdDate = document.createElement('td');
        tdDate.className = "p-4 text-[#B4574F] font-semibold whitespace-nowrap text-center";
        if (r.visit_date) {
            const [datePart, timePart] = r.visit_date.split('T');
            tdDate.textContent = datePart;
            if (timePart) {
                tdDate.appendChild(document.createElement('br'));
                tdDate.appendChild(document.createTextNode(timePart));
            }
        } else {
            tdDate.textContent = '-';
        }
        tr.appendChild(tdDate);

        // 6. Deadline
        const tdDeadline = createCell(r.deadline, "p-4 text-[#4A6A8A] font-semibold whitespace-nowrap text-center");
        tr.appendChild(tdDeadline);

        // 6-1. 제품 체험단 체크박스 (체크하면 캘린더의 달별 '제품 체험단' 영역에 표시)
        const tdProduct = document.createElement('td');
        tdProduct.className = "p-4 text-center";
        const productBox = document.createElement('input');
        productBox.type = "checkbox";
        productBox.className = "w-5 h-5 rounded accent-[#4D7C5A] cursor-pointer";
        productBox.checked = !!r.is_product;
        productBox.title = "제품 체험단";
        productBox.onchange = (e) => toggleProduct(r.id, e.target.checked);
        tdProduct.appendChild(productBox);
        tr.appendChild(tdProduct);

        // 7. Checkbox
        const tdCheck = document.createElement('td');
        tdCheck.className = "p-4 text-center";
        const checkbox = document.createElement('input');
        checkbox.type = "checkbox";
        checkbox.className = "w-5 h-5 rounded accent-[#4D7C5A] cursor-pointer";
        checkbox.checked = !!r.is_reviewed;
        checkbox.onchange = (e) => toggleReview(r.id, e.target.checked);
        tdCheck.appendChild(checkbox);
        tr.appendChild(tdCheck);

        // 8. Actions (Buttons)
        const tdActions = document.createElement('td');
        tdActions.className = "p-4 text-center flex justify-center gap-2";

        const btnEdit = document.createElement('button');
        btnEdit.textContent = "✎";
        btnEdit.className = "text-muted hover:text-sage transition";
        btnEdit.onclick = () => openEditModal(r.id);

        const btnDel = document.createElement('button');
        btnDel.textContent = "🗑";
        btnDel.className = "text-muted hover:text-holiday transition";
        btnDel.onclick = () => deleteReview(r.id);

        tdActions.appendChild(btnEdit);
        tdActions.appendChild(btnDel);
        tr.appendChild(tdActions);

        tbody.appendChild(tr);
    });
}

// --- Form Handling ---
function setupForm() {
    document.getElementById('review-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const formData = new FormData(e.target);
        const payload = Object.fromEntries(formData.entries());

        if (!payload.channel || !payload.experience_name) {
            alert("채널과 체험명은 필수입니다.");
            return;
        }

        try {
            const res = await fetch('/api/reviews', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (res.ok) {
                e.target.reset();
                loadReviews();
            } else {
                alert("추가 실패: " + (await res.text()));
            }
        } catch (e) { alert("오류 발생"); }
    });

    // Edit Form Submit
    document.getElementById('edit-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('edit-id').value;
        const channel = document.getElementById('edit-channel').value;
        const experience_name = document.getElementById('edit-experience').value;
        const deadline = document.getElementById('edit-deadline').value;
        const caution = document.getElementById('edit-caution').value;
        const provided_item = document.getElementById('edit-provided').value;
        const visit_date = document.getElementById('edit-visit-date').value;
        const is_product = document.getElementById('edit-is-product').checked ? 1 : 0;

        // 캘린더에서 골라 둔 색이 초기화되지 않도록 기존 색을 함께 보냄
        const original = state.reviews.find(r => String(r.id) === String(id));
        const color_hex = original ? original.color_hex : undefined;

        try {
            const res = await fetch('/api/reviews', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id, channel, experience_name, deadline, caution, provided_item, visit_date, color_hex, is_product })
            });

            if (res.ok) {
                closeEditModal();
                loadReviews();
            } else {
                alert("수정 실패");
            }
        } catch (e) {
            console.error(e);
            alert("오류 발생");
        }
    });
}

// --- Action Logic ---
window.toggleReview = async (id, status) => {
    try {
        const idx = state.reviews.findIndex(r => r.id === id);
        if (idx > -1) state.reviews[idx].is_reviewed = status ? 1 : 0;

        await fetch('/api/reviews', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: Number(id), is_reviewed: status ? 1 : 0 })
        });
    } catch (e) {
        console.error("Update failed");
        loadReviews();
    }
};

// 제품 체험단 체크 (표에서 바로 켜고 끔)
window.toggleProduct = async (id, checked) => {
    const idx = state.reviews.findIndex(r => r.id === id);
    const before = idx > -1 ? state.reviews[idx].is_product : 0;
    if (idx > -1) state.reviews[idx].is_product = checked ? 1 : 0;
    try {
        const res = await fetch('/api/reviews', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: Number(id), is_product: checked ? 1 : 0 })
        });
        if (!res.ok) throw new Error(await res.text());
    } catch (e) {
        console.error("Product update failed", e);
        if (idx > -1) state.reviews[idx].is_product = before;
        alert("제품 체크 저장에 실패했습니다.");
        renderTable();
    }
};

window.deleteReview = async (id) => {
    if (!confirm("정말 삭제하시겠습니까?")) return;
    try {
        const res = await fetch(`/api/reviews?id=${id}`, { method: 'DELETE' });
        if (res.ok) loadReviews();
        else alert("삭제 실패");
    } catch (e) {
        console.error(e);
        alert("오류 발생");
    }
};

window.openEditModal = (id) => {
    const review = state.reviews.find(r => r.id === id);
    if (!review) return;

    document.getElementById('edit-id').value = review.id;
    document.getElementById('edit-channel').value = review.channel;
    document.getElementById('edit-experience').value = review.experience_name;
    document.getElementById('edit-deadline').value = review.deadline || '';
    document.getElementById('edit-caution').value = review.caution || '';
    document.getElementById('edit-provided').value = review.provided_item || '';
    document.getElementById('edit-visit-date').value = review.visit_date || '';
    document.getElementById('edit-is-product').checked = !!review.is_product;

    const modal = document.getElementById('edit-modal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
};

window.closeEditModal = () => {
    const modal = document.getElementById('edit-modal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
};

// --- Filter Logic (기존과 동일하지만, 안전하게 Element 사용 권장) ---
function setupFilter() {
    const th = document.querySelector('th.group');
    const popup = document.getElementById('channel-filter');
    const sortAscBtn = document.getElementById('sort-asc');
    const sortDescBtn = document.getElementById('sort-desc');
    const searchInput = document.getElementById('channel-search');

    th.addEventListener('click', (e) => {
        if (e.target.tagName === 'TH' || e.target.innerText.includes('▼')) {
            popup.classList.toggle('hidden');
        }
    });

    document.addEventListener('click', (e) => {
        if (!th.contains(e.target) && !popup.contains(e.target)) {
            popup.classList.add('hidden');
        }
    });

    document.getElementById('reset-filter').addEventListener('click', () => {
        state.filterChannel = null;
        state.sortOrder = null;
        searchInput.value = '';
        renderTable();
        popup.classList.add('hidden');
    });

    sortAscBtn.addEventListener('click', () => {
        state.sortOrder = 'asc';
        state.sortField = 'channel';
        renderTable();
        popup.classList.add('hidden'); // 정렬 후 필터 창 닫기
    });
    sortDescBtn.addEventListener('click', () => {
        state.sortOrder = 'desc';
        state.sortField = 'channel';
        renderTable();
        popup.classList.add('hidden'); // 정렬 후 필터 창 닫기
    });

    searchInput.addEventListener('input', (e) => {
        updateFilterOptions(e.target.value);
    });

    const statusTh = document.getElementById('th-status');
    const statusPopup = document.getElementById('status-filter');

    statusTh.addEventListener('click', () => {
        statusPopup.classList.toggle('hidden');
    });

    document.querySelectorAll('input[name="status-filter"]').forEach(radio => {
        radio.addEventListener('change', (e) => {
            state.filterStatus = e.target.value;
            renderTable();
            statusPopup.classList.add('hidden');
        });
    });

    document.addEventListener('click', (e) => {
        if (!statusTh.contains(e.target) && !statusPopup.contains(e.target)) {
            statusPopup.classList.add('hidden');
        }
    });
}

function setupSorting() {
    const visitTh = document.getElementById('th-visit');
    const visitPopup = document.getElementById('visit-filter');

    visitTh.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        visitPopup.classList.toggle('hidden');
    });

    document.getElementById('sort-visit-asc').addEventListener('click', () => {
        state.sortOrder = 'asc';
        state.sortField = 'visit_date';
        renderTable();
        visitPopup.classList.add('hidden');
    });
    document.getElementById('sort-visit-desc').addEventListener('click', () => {
        state.sortOrder = 'desc';
        state.sortField = 'visit_date';
        renderTable();
        visitPopup.classList.add('hidden');
    });

    const deadlineTh = document.getElementById('th-deadline');
    const deadlinePopup = document.getElementById('deadline-filter');

    deadlineTh.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        deadlinePopup.classList.toggle('hidden');
    });

    document.getElementById('sort-deadline-asc').addEventListener('click', () => {
        state.sortOrder = 'asc';
        state.sortField = 'deadline';
        renderTable();
        deadlinePopup.classList.add('hidden');
    });
    document.getElementById('sort-deadline-desc').addEventListener('click', () => {
        state.sortOrder = 'desc';
        state.sortField = 'deadline';
        renderTable();
        deadlinePopup.classList.add('hidden');
    });

    document.addEventListener('click', (e) => {
        if (!visitTh.contains(e.target) && !visitPopup.contains(e.target)) {
            visitPopup.classList.add('hidden');
        }
        if (!deadlineTh.contains(e.target) && !deadlinePopup.contains(e.target)) {
            deadlinePopup.classList.add('hidden');
        }
    });
}

// [보안] 필터 옵션 렌더링도 textContent 사용
function updateFilterOptions(query = "") {
    const container = document.getElementById('filter-options');
    container.innerHTML = ''; // 초기화

    const channels = [...new Set(state.reviews.map(r => r.channel))].sort();
    const filteredChannels = channels.filter(ch => ch.toLowerCase().includes(query.toLowerCase()));

    filteredChannels.forEach(ch => {
        const div = document.createElement('div');
        div.className = "text-sm p-1 hover:bg-cream cursor-pointer rounded";
        div.textContent = ch; // Safe
        div.onclick = () => {
            state.filterChannel = ch;
            state.sortField = null;
            renderTable();
            document.getElementById('channel-filter').classList.add('hidden');
        };
        container.appendChild(div);
    });

    if (filteredChannels.length === 0) {
        const div = document.createElement('div');
        div.className = "text-xs text-muted p-1";
        div.textContent = "검색 결과 없음";
        container.appendChild(div);
    }
}