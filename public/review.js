// public/review.js
const state = {
    reviews: [],
    filterChannel: null,
    filterStatus: 'all', // all, reviewed, unreviewed
    sortOrder: null, // 'asc', 'desc'
    sortField: null // 'channel', 'visit_date', 'deadline'
};

document.addEventListener('DOMContentLoaded', () => {
    loadReviews();
    setupForm();
    setupFilter();
    setupSorting();
});

async function loadReviews() {
    try {
        const res = await fetch('/api/reviews');
        state.reviews = await res.json();
        renderTable();
        updateFilterOptions();
    } catch (e) {
        console.error("Load failed", e);
    }
}

function renderTable() {
    const tbody = document.getElementById('review-list');
    tbody.innerHTML = '';

    // Filtering
    let displayData = state.reviews;
    if (state.filterChannel) {
        displayData = displayData.filter(r => r.channel === state.filterChannel);
    }
    if (state.filterStatus === 'reviewed') {
        displayData = displayData.filter(r => r.is_reviewed);
    } else if (state.filterStatus === 'unreviewed') {
        displayData = displayData.filter(r => !r.is_reviewed);
    }

    // Sorting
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
        tbody.innerHTML = '<tr><td colspan="7" class="p-10 text-center text-gray-400">데이터가 없습니다.</td></tr>';
        return;
    }

    displayData.forEach(r => {
        const tr = document.createElement('tr');
        tr.className = "hover:bg-gray-50 transition";
        tr.innerHTML = `
            <td class="p-4">${r.channel}</td>
            <td class="p-4">${r.experience_name}</td>
            <td class="p-4">${r.provided_item || '-'}</td>
            <td class="p-4">${r.caution || '-'}</td>
            <td class="p-4 text-red-500 font-bold whitespace-nowrap text-center">
                ${r.visit_date ? r.visit_date.replace('T', '<br>') : '-'}
            </td>
            <td class="p-4 text-blue-500 font-bold whitespace-nowrap text-center">
                ${r.deadline || '-'}
            </td>
            <td class="p-4 text-center">
                <input type="checkbox" ${r.is_reviewed ? 'checked' : ''} 
                       onchange="toggleReview(${r.id}, this.checked)"
                       class="w-5 h-5 text-green-500 rounded focus:ring-green-500 cursor-pointer">
            </td>
            <td class="p-4 text-center flex justify-center gap-2">
                <button onclick="openEditModal(${r.id})" class="text-gray-500 hover:text-blue-500 transition">✎</button>
                <button onclick="deleteReview(${r.id})" class="text-gray-500 hover:text-red-500 transition">🗑</button>
            </td>
        `;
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
            }
        } catch (e) { alert("추가 실패"); }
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

        try {
            const res = await fetch('/api/reviews', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id, channel, experience_name, deadline, caution, provided_item, visit_date })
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
            body: JSON.stringify({ id, is_reviewed: status ? 1 : 0 })
        });
    } catch (e) {
        console.error("Update failed");
        loadReviews();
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

    const modal = document.getElementById('edit-modal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
};

window.closeEditModal = () => {
    const modal = document.getElementById('edit-modal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
};

// --- Filter Logic  ---
function setupFilter() {
    const th = document.querySelector('th.group');
    const popup = document.getElementById('channel-filter');
    const sortAscBtn = document.getElementById('sort-asc');
    const sortDescBtn = document.getElementById('sort-desc');
    const searchInput = document.getElementById('channel-search');

    // Toggle popup
    th.addEventListener('click', (e) => {
        if (e.target.tagName === 'TH' || e.target.innerText.includes('▼')) {
            popup.classList.toggle('hidden');
        }
    });

    // Close when clicking outside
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

    // Sorting (Channel)
    sortAscBtn.addEventListener('click', () => {
        state.sortOrder = 'asc';
        state.sortField = 'channel';
        renderTable();
    });
    sortDescBtn.addEventListener('click', () => {
        state.sortOrder = 'desc';
        state.sortField = 'channel';
        renderTable();
    });

    // Search
    searchInput.addEventListener('input', (e) => {
        updateFilterOptions(e.target.value);
    });

    // Status Filter Wiring
    const statusTh = document.getElementById('th-status');
    const statusPopup = document.getElementById('status-filter');

    statusTh.addEventListener('click', (e) => {
        statusPopup.classList.toggle('hidden');
    });

    document.querySelectorAll('input[name="status-filter"]').forEach(radio => {
        radio.addEventListener('change', (e) => {
            state.filterStatus = e.target.value;
            renderTable();
            statusPopup.classList.add('hidden'); // Auto close on select
        });
    });

    // Close status popup when clicking outside (re-using doc listener idea or adding new one)
    document.addEventListener('click', (e) => {
        if (!statusTh.contains(e.target) && !statusPopup.contains(e.target)) {
            statusPopup.classList.add('hidden');
        }
    });
}

function setupSorting() {
    // Visit Date
    const visitTh = document.getElementById('th-visit');
    const visitPopup = document.getElementById('visit-filter');

    visitTh.addEventListener('click', (e) => {
        if (e.target.closest('button')) return; // Don't toggle if clicking button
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

    // Deadline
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

    // Close sorting popups when clicking outside
    document.addEventListener('click', (e) => {
        if (!visitTh.contains(e.target) && !visitPopup.contains(e.target)) {
            visitPopup.classList.add('hidden');
        }
        if (!deadlineTh.contains(e.target) && !deadlinePopup.contains(e.target)) {
            deadlinePopup.classList.add('hidden');
        }
    });
}

function updateFilterOptions(query = "") {
    const container = document.getElementById('filter-options');
    container.innerHTML = '';

    // Unique Channels and Search Filter
    const channels = [...new Set(state.reviews.map(r => r.channel))].sort();

    const filteredChannels = channels.filter(ch => ch.toLowerCase().includes(query.toLowerCase()));

    filteredChannels.forEach(ch => {
        const div = document.createElement('div');
        div.className = "text-sm p-1 hover:bg-gray-100 cursor-pointer rounded";
        div.innerText = ch;
        div.onclick = () => {
            state.filterChannel = ch;
            state.sortField = null; // Clear sort when filtering? Optional. Let's keep sort.
            renderTable();
            document.getElementById('channel-filter').classList.add('hidden');
        };
        container.appendChild(div);
    });

    if (filteredChannels.length === 0) {
        container.innerHTML = '<div class="text-xs text-gray-400 p-1">검색 결과 없음</div>';
    }
}
