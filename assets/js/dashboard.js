(() => {
    const B = BOARDING;

    const board = document.querySelector('#reminder-board');
    const listView = document.querySelector('#reminder-list-view');
    const viewToggleBoard = document.querySelector('#view-toggle-board');
    const viewToggleList = document.querySelector('#view-toggle-list');
    const searchInput = document.querySelector('#board-search');
    const dateFilter = document.querySelector('#board-filter-date');
    const remainingFilter = document.querySelector('#board-filter-remaining');
    const statusFilter = document.querySelector('#board-filter-status');
    const clearBtn = document.querySelector('#board-clear-filters');

    const detailsPanel = document.querySelector('#board-details-panel');
    const boardLayout = document.querySelector('#board-layout');
    const detailsTitle = document.querySelector('#board-details-title');
    const detailsCountdown = document.querySelector('#board-details-countdown');
    const detailsFields = document.querySelector('#board-details-fields');
    const detailsDescription = document.querySelector('#board-details-description');
    const detailsDeleteBtn = document.querySelector('#board-details-delete');
    const detailsEditBtn = document.querySelector('#board-details-edit');

    const VIEW_KEY = 'boarding:reminder-view';

    // id -> { reminder, el }
    const notes = new Map();
    let reminders = [];
    let highestZ = 0;
    let activeReminder = null;
    let searchTimer = null;
    let currentView = sessionStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'board';

    const STATUS_LABEL = {
        critical: 'Crucial',
        high: 'High',
        medium: 'Mid',
        low: 'Low',
        none: 'No Urgency'
    };

    /*
     * TIME / STATUS HELPERS
     */

    function dueDate(r) {
        return new Date((r.due_at || '').replace(' ', 'T'));
    }

    function formatRemaining(r) {
        const diff = dueDate(r).getTime() - Date.now();

        if (diff <= 0) {
            return { text: 'EXPIRED', expired: true };
        }

        const days = Math.floor(diff / 86400000);
        const hours = Math.floor(diff / 3600000) % 24;
        const minutes = Math.floor(diff / 60000) % 60;

        let text;

        if (days > 0) {
            text = `${days}d ${String(hours).padStart(2, '0')}h`;
        } else if (hours > 0) {
            text = `${hours}h ${String(minutes).padStart(2, '0')}m`;
        } else {
            text = `${Math.max(minutes, 0)}m`;
        }

        return { text, expired: false };
    }

    function remainingBucket(r) {
        const diff = dueDate(r).getTime() - Date.now();
        if (diff <= 0) return 'overdue';
        const hours = diff / 3600000;
        if (hours < 1) return 'lt1';
        if (hours < 6) return '1to6';
        if (hours < 24) return '6to24';
        if (hours < 72) return '1to3d';
        return '3plus';
    }

    function dateBucket(r) {
        const due = dueDate(r);
        const now = new Date();
        const startOf = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
        const diffDays = Math.round((startOf(due) - startOf(now)) / 86400000);

        const buckets = [];
        if (due.getTime() < now.getTime()) buckets.push('overdue');
        if (diffDays === 0) buckets.push('today');
        if (diffDays === 1) buckets.push('tomorrow');
        if (diffDays >= 0 && diffDays <= 6) buckets.push('week');

        return buckets;
    }

    const PIN_COLORS = ['#e63946', '#2f6fed', '#2f9e44', '#f2b705', '#7048e8'];
    const NOTE_COLOR_CLASSES = ['color-1', 'color-2', 'color-3', 'color-4', 'color-5'];
    const PRESET_NOTE_COLORS = ['#f6dd5c', '#ffa2b6', '#8fd6f6', '#b3f0c0', '#d9c3f7'];

    function closeAllColorPickers() {
        document.querySelectorAll('.sticky-color-picker').forEach(p => { p.hidden = true; });
    }

    document.addEventListener('click', e => {
        if (!e.target.closest('.sticky-color-trigger') && !e.target.closest('.sticky-color-picker')) {
            closeAllColorPickers();
        }
    });

    function colorClass(id) {
        let hash = 0;
        for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
        return `color-${(hash % 5) + 1}`;
    }

    function pinColor(id) {
        let hash = 0;
        for (let i = 0; i < id.length; i++) hash = (hash * 17 + id.charCodeAt(i) + 7) >>> 0;
        return PIN_COLORS[hash % PIN_COLORS.length];
    }

    const CATEGORY_ICONS = [
        [/health|medical|doctor/i, '🏥'],
        [/fitness|gym|workout|exercise/i, '🏋'],
        [/travel|vacation|trip|flight/i, '✈️'],
        [/shop|grocery|groceries/i, '🛒'],
        [/work|project|office|meeting/i, '💻'],
        [/call|phone|family/i, '📞'],
        [/study|read|book|school|course/i, '📖'],
        [/report|document|paper/i, '📄'],
        [/home|house|chore/i, '🏠'],
        [/finance|money|bill|budget/i, '💰']
    ];

    function categoryIcon(name) {
        if (!name) return '📌';
        const match = CATEGORY_ICONS.find(([pattern]) => pattern.test(name));
        return match ? match[1] : '📝';
    }

    function fallbackPosition(index) {
        const columns = 5;
        const col = index % columns;
        const row = Math.floor(index / columns) % 4;
        return {
            x: 40 + (col * 260) + ((row % 2) * 40),
            y: 40 + (row * 220)
        };
    }

    /*
     * BUILD A STICKY NOTE
     */

    function buildNote(r, index) {
        const fallback = fallbackPosition(index);
        const x = r.position_x ?? fallback.x;
        const y = r.position_y ?? fallback.y;
        const z = r.z_index || (index + 1);

        highestZ = Math.max(highestZ, z);

        const note = document.createElement('article');
        const fallbackColorClass = colorClass(r.id);
        note.className = ['sticky-note', r.background_color ? '' : fallbackColorClass, Number(r.is_completed) ? 'completed' : ''].filter(Boolean).join(' ');
        if (r.background_color) note.style.background = r.background_color;
        note.style.left = `${x}px`;
        note.style.top = `${y}px`;
        note.style.zIndex = String(z);
        note.style.setProperty('--pin-color', pinColor(r.id));
        note.dataset.id = r.id;

        const icon = document.createElement('span');
        icon.className = 'sticky-icon';
        icon.textContent = categoryIcon(r.category_name);
        if (r.category_name) icon.title = r.category_name;
        note.append(icon);

        const toggle = document.createElement('input');
        toggle.type = 'checkbox';
        toggle.className = 'sticky-complete';
        toggle.checked = !!Number(r.is_completed);
        toggle.setAttribute('aria-label', 'Mark reminder complete');
        toggle.addEventListener('pointerdown', e => e.stopPropagation());
        toggle.addEventListener('click', e => e.stopPropagation());
        toggle.addEventListener('change', async () => {
            try {
                await B.api('reminders/complete.php', { method: 'POST', body: { id: r.id, complete: toggle.checked } });
                r.is_completed = toggle.checked ? 1 : 0;
                note.classList.toggle('completed', toggle.checked);
            } catch (error) {
                console.error('Unable to update reminder:', error);
                toggle.checked = !toggle.checked;
            }
        });
        note.append(toggle);

        attachColorPicker(note, r, fallbackColorClass);

        const h = document.createElement('h3');
        h.textContent = r.title;
        note.append(h);

        const countdown = document.createElement('div');
        countdown.className = 'sticky-countdown';
        note.append(countdown);

        const status = document.createElement('span');
        status.className = `sticky-status ${r.priority}`;
        status.textContent = STATUS_LABEL[r.priority] || r.priority;
        note.append(status);

        if ((r.tags || []).length) {
            const tags = document.createElement('div');
            tags.className = 'sticky-tags';
            r.tags.forEach(t => {
                const tag = document.createElement('span');
                tag.textContent = `#${t.name}`;
                tags.append(tag);
            });
            note.append(tags);
        }

        if (r.description) {
            const desc = document.createElement('p');
            desc.className = 'sticky-desc';
            desc.textContent = r.description;
            note.append(desc);
        }

        if (r.location_name) {
            const loc = document.createElement('button');
            loc.type = 'button';
            loc.className = 'sticky-location';
            loc.textContent = `📍 ${r.location_name}`;
            loc.title = 'Open in Google Maps';
            loc.addEventListener('pointerdown', e => e.stopPropagation());
            loc.addEventListener('click', e => {
                e.stopPropagation();
                B.openMapFor(r.location_name);
            });
            note.append(loc);
        }

        attachDrag(note, r);
        updateCountdown(note, r);

        return note;
    }

    /**
     * Small popover on each sticky note letting the user pick its color.
     * Persisted via reminders/color.php into the (previously unused)
     * reminders.background_color column. Clearing it falls back to the
     * automatic per-reminder color used everywhere else.
     */
    function attachColorPicker(note, r, fallbackColorClass) {
        const trigger = document.createElement('button');
        trigger.type = 'button';
        trigger.className = 'sticky-color-trigger';
        trigger.setAttribute('aria-label', 'Change note color');
        trigger.addEventListener('pointerdown', e => e.stopPropagation());
        trigger.addEventListener('click', e => {
            e.stopPropagation();
            const wasOpen = !picker.hidden;
            closeAllColorPickers();
            picker.hidden = wasOpen;
            if (!picker.hidden) {
                highestZ += 1;
                note.style.zIndex = String(highestZ);
            }
        });
        note.append(trigger);

        const picker = document.createElement('div');
        picker.className = 'sticky-color-picker';
        picker.hidden = true;
        picker.addEventListener('pointerdown', e => e.stopPropagation());
        picker.addEventListener('click', e => e.stopPropagation());

        const applyColor = async hex => {
            picker.querySelectorAll('.swatch').forEach(s => s.classList.remove('selected'));

            if (hex) {
                NOTE_COLOR_CLASSES.forEach(c => note.classList.remove(c));
                note.style.background = hex;
            } else {
                note.style.background = '';
                note.classList.add(fallbackColorClass);
            }

            r.background_color = hex;
            picker.hidden = true;

            try {
                await B.api('reminders/color.php', { method: 'POST', body: { id: r.id, color: hex || '' } });
            } catch (error) {
                console.error('Unable to save note color:', error);
            }
        };

        PRESET_NOTE_COLORS.forEach(hex => {
            const swatch = document.createElement('button');
            swatch.type = 'button';
            swatch.className = 'swatch';
            swatch.style.background = hex;
            if (r.background_color === hex) swatch.classList.add('selected');
            swatch.setAttribute('aria-label', `Set note color ${hex}`);
            swatch.addEventListener('click', () => applyColor(hex));
            picker.append(swatch);
        });

        const customInput = document.createElement('input');
        customInput.type = 'color';
        customInput.className = 'swatch swatch-custom';
        customInput.value = r.background_color && /^#[0-9a-fA-F]{6}$/.test(r.background_color) ? r.background_color : '#f6dd5c';
        customInput.setAttribute('aria-label', 'Choose a custom note color');
        customInput.addEventListener('input', () => applyColor(customInput.value));
        picker.append(customInput);

        const resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.className = 'swatch-reset';
        resetBtn.textContent = '↺';
        resetBtn.title = 'Reset to default color';
        resetBtn.addEventListener('click', () => applyColor(null));
        picker.append(resetBtn);

        note.append(picker);
    }

    function updateCountdown(note, r) {
        const countdown = note.querySelector('.sticky-countdown');
        if (!countdown) return;

        if (Number(r.is_completed)) {
            countdown.textContent = 'COMPLETED';
            countdown.classList.remove('expired');
            countdown.classList.add('completed-label');
            return;
        }

        const { text, expired } = formatRemaining(r);
        countdown.textContent = text;
        countdown.classList.toggle('expired', expired);
    }

    /*
     * DRAG vs CLICK
     */

    function attachDrag(note, r) {
        const THRESHOLD = 6;
        let pointerId = null;
        let dragging = false;
        let startX = 0;
        let startY = 0;
        let origX = 0;
        let origY = 0;

        note.addEventListener('pointerdown', e => {
            if (e.pointerType === 'mouse' && e.button !== 0) return;

            pointerId = e.pointerId;
            dragging = false;
            startX = e.clientX;
            startY = e.clientY;
            origX = parseFloat(note.style.left) || 0;
            origY = parseFloat(note.style.top) || 0;

            note.setPointerCapture(pointerId);
        });

        note.addEventListener('pointermove', e => {
            if (pointerId === null || e.pointerId !== pointerId) return;

            const dx = e.clientX - startX;
            const dy = e.clientY - startY;

            if (!dragging && Math.hypot(dx, dy) > THRESHOLD) {
                dragging = true;
                highestZ += 1;
                note.style.zIndex = String(highestZ);
                note.classList.add('dragging');
            }

            if (dragging) {
                note.style.left = `${origX + dx}px`;
                note.style.top = `${origY + dy}px`;
            }
        });

        const finish = async e => {
            if (pointerId === null || e.pointerId !== pointerId) return;

            try { note.releasePointerCapture(pointerId); } catch { /* already released */ }

            const wasDragging = dragging;
            pointerId = null;
            dragging = false;
            note.classList.remove('dragging');

            if (wasDragging) {
                const x = Math.round(parseFloat(note.style.left) || 0);
                const y = Math.round(parseFloat(note.style.top) || 0);
                const z = highestZ;

                r.position_x = x;
                r.position_y = y;
                r.z_index = z;

                try {
                    await B.api('reminders/position.php', { method: 'POST', body: { id: r.id, x, y, z } });
                } catch (error) {
                    console.error('Unable to save position:', error);
                }
            } else {
                openDetails(r);
            }
        };

        note.addEventListener('pointerup', finish);
        note.addEventListener('pointercancel', finish);
    }

    /*
     * DETAILS MODAL
     */

    function fieldRow(label, value) {
        const dt = document.createElement('dt');
        dt.textContent = label;
        const dd = document.createElement('dd');
        dd.textContent = value;
        return [dt, dd];
    }

    function openDetails(r) {
        activeReminder = r;

        detailsTitle.textContent = r.title;

        const { text, expired } = formatRemaining(r);
        detailsCountdown.textContent = Number(r.is_completed) ? 'Completed' : (expired ? 'Expired' : `${text} remaining`);
        detailsCountdown.classList.toggle('expired', expired && !Number(r.is_completed));

        detailsFields.replaceChildren();
        detailsFields.append(...fieldRow('Due', B.formatDate(r.due_at)));
        detailsFields.append(...fieldRow('Status', STATUS_LABEL[r.priority] || r.priority));
        detailsFields.append(...fieldRow('Category', r.category_name || 'None'));
        detailsFields.append(...fieldRow('Tags', (r.tags || []).map(t => t.name).join(', ') || 'None'));

        if (r.location_name) {
            const dt = document.createElement('dt');
            dt.textContent = 'Location';
            const dd = document.createElement('dd');
            const link = document.createElement('button');
            link.type = 'button';
            link.className = 'link-button';
            link.textContent = `📍 ${r.location_name}`;
            link.addEventListener('click', () => B.openMapFor(r.location_name));
            dd.append(link);
            detailsFields.append(dt, dd);
        }

        detailsDescription.textContent = r.description || 'No description provided.';

        detailsPanel.hidden = false;
        boardLayout?.classList.add('has-details');
    }

    function closeDetails() {
        detailsPanel.hidden = true;
        boardLayout?.classList.remove('has-details');
    }

    document.querySelectorAll('[data-close-details]').forEach(btn => {
        btn.addEventListener('click', closeDetails);
    });

    detailsEditBtn.addEventListener('click', () => {
        closeDetails();
        if (activeReminder) B.openReminder(activeReminder);
    });

    detailsDeleteBtn.addEventListener('click', async () => {
        if (!activeReminder) return;
        if (!confirm(`Delete "${activeReminder.title}"?`)) return;

        try {
            await B.api('reminders/delete.php', { method: 'POST', body: { id: activeReminder.id } });
            closeDetails();
            B.toast('Reminder deleted.');
            load();
        } catch (error) {
            console.error('Unable to delete reminder:', error);
        }
    });

    /*
     * FILTERS (client-side; never touch saved x/y/z)
     */

    function matchesSearch(r, q) {
        if (!q) return true;
        const haystack = [
            r.title,
            r.description,
            r.category_name,
            ...(r.tags || []).map(t => t.name)
        ].filter(Boolean).join(' ').toLowerCase();
        return haystack.includes(q);
    }

    function matchesFilters(r) {
        const q = (searchInput.value || '').trim().toLowerCase();
        const dateValue = dateFilter.value;
        const remainingValue = remainingFilter.value;
        const statusValue = statusFilter.value;

        return (
            matchesSearch(r, q) &&
            (dateValue === 'all' || dateBucket(r).includes(dateValue)) &&
            (remainingValue === 'all' || remainingBucket(r) === remainingValue) &&
            (statusValue === 'all' || r.priority === statusValue)
        );
    }

    function renderListView() {
        const visible = reminders.filter(matchesFilters);

        listView.replaceChildren();

        if (!visible.length) {
            const empty = document.createElement('div');
            empty.className = 'empty';
            empty.textContent = reminders.length === 0
                ? 'No reminders yet. Create your first reminder.'
                : 'No reminders match these filters.';
            listView.append(empty);
            return;
        }

        visible.forEach(r => listView.append(B.renderReminder(r)));
    }

    function applyFilters() {
        let visibleCount = 0;

        notes.forEach(({ el, reminder }) => {
            const visible = matchesFilters(reminder);
            el.classList.toggle('hidden-by-filter', !visible);
            if (visible) visibleCount++;
        });

        const empty = board.querySelector('.empty');
        if (empty) {
            if (notes.size === 0) {
                empty.textContent = 'No reminders yet. Create your first reminder.';
                empty.hidden = false;
            } else if (visibleCount === 0) {
                empty.textContent = 'No reminders match these filters.';
                empty.hidden = false;
            } else {
                empty.hidden = true;
            }
        }

        if (currentView === 'list') renderListView();
    }

    /*
     * BOARD / LIST TOGGLE
     */

    function setView(view) {
        currentView = view === 'list' ? 'list' : 'board';
        sessionStorage.setItem(VIEW_KEY, currentView);

        board.hidden = currentView !== 'board';
        listView.hidden = currentView !== 'list';
        closeDetails();

        viewToggleBoard.classList.toggle('active', currentView === 'board');
        viewToggleBoard.setAttribute('aria-pressed', String(currentView === 'board'));
        viewToggleBoard.textContent = currentView === 'board' ? '● Board' : 'Board';

        viewToggleList.classList.toggle('active', currentView === 'list');
        viewToggleList.setAttribute('aria-pressed', String(currentView === 'list'));
        viewToggleList.textContent = currentView === 'list' ? '● List' : 'List';

        if (currentView === 'list') renderListView();
    }

    viewToggleBoard.addEventListener('click', () => setView('board'));
    viewToggleList.addEventListener('click', () => setView('list'));

    [searchInput].forEach(el => el.addEventListener('input', () => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(applyFilters, 250);
    }));

    [dateFilter, remainingFilter, statusFilter].forEach(el => el.addEventListener('change', applyFilters));

    clearBtn.addEventListener('click', () => {
        searchInput.value = '';
        dateFilter.value = 'all';
        remainingFilter.value = 'all';
        statusFilter.value = 'all';
        applyFilters();
    });

    document.querySelector('[data-filter="today"]')?.addEventListener('click', () => {
        dateFilter.value = 'today';
        applyFilters();
    });

    /*
     * LOAD / RENDER
     */

    async function load() {
        const rows = await B.api('reminders/list.php?sort=due_at&dir=asc');

        reminders = rows;
        notes.clear();
        board.replaceChildren();

        const empty = document.createElement('div');
        empty.className = 'empty';
        empty.hidden = rows.length > 0;
        empty.textContent = 'No reminders yet. Create your first reminder.';
        board.append(empty);

        rows.forEach((r, index) => {
            const el = buildNote(r, index);
            notes.set(r.id, { reminder: r, el });
            board.append(el);
        });

        applyFilters();
    }

    B.refreshReminders = load;
    B.nextZ = () => ++highestZ;

    setInterval(() => {
        notes.forEach(({ el, reminder }) => updateCountdown(el, reminder));
        applyFilters();
    }, 1000);

    setView(currentView);
    load();

    /*
     * BOARD HEIGHT (fills the available space; user can still resize)
     *
     * By default the board stretches to fill whatever room is left below
     * it in the viewport, recalculated whenever the window resizes, so it
     * never runs out of room and never leaves a big empty gap either. If
     * the user drags the resize handle in the bottom-right corner
     * themselves, that explicit choice is remembered per-browser and
     * takes over from the automatic fit.
     */
    const BOARD_HEIGHT_KEY = 'boarding:board-height';
    const BOARD_MIN_HEIGHT = 500;

    function fitBoardToViewport() {
        if (localStorage.getItem(BOARD_HEIGHT_KEY)) return; // user has their own explicit height

        const top = board.getBoundingClientRect().top;
        const available = window.innerHeight - top - 24;
        board.style.height = `${Math.max(BOARD_MIN_HEIGHT, Math.round(available))}px`;
    }

    const savedHeight = parseInt(localStorage.getItem(BOARD_HEIGHT_KEY), 10);

    if (savedHeight > 0) {
        board.style.height = `${savedHeight}px`;
    } else {
        fitBoardToViewport();
    }

    let fitTimer = null;
    window.addEventListener('resize', () => {
        clearTimeout(fitTimer);
        fitTimer = setTimeout(fitBoardToViewport, 150);
    });

    // Only treat a drag that starts on the resize handle itself (the
    // bottom-right ~20px corner) as the user setting an explicit height —
    // this is what fitBoardToViewport() checks before auto-sizing, so it
    // must not fire for ordinary board interaction (panning, clicking a
    // note, etc.).
    let resizingByUser = false;

    board.addEventListener('pointerdown', e => {
        const rect = board.getBoundingClientRect();
        resizingByUser = (rect.right - e.clientX) < 20 && (rect.bottom - e.clientY) < 20;
    });

    window.addEventListener('pointerup', () => {
        if (!resizingByUser) return;
        resizingByUser = false;
        const height = Math.round(board.getBoundingClientRect().height);
        if (height > 0) localStorage.setItem(BOARD_HEIGHT_KEY, String(height));
    });

    /*
     * RIGHT-CLICK CONTEXT MENU (create a new reminder on the board)
     */
    let boardContextMenu = null;

    function closeContextMenu() {
        boardContextMenu?.remove();
        boardContextMenu = null;
    }

    document.addEventListener('click', closeContextMenu);
    document.addEventListener('scroll', closeContextMenu, true);
    window.addEventListener('resize', closeContextMenu);

    board.addEventListener('contextmenu', e => {
        // Sticky notes keep the browser's default menu for now; this menu
        // is only for empty board space.
        if (e.target.closest('.sticky-note')) return;

        e.preventDefault();
        closeContextMenu();

        const rect = board.getBoundingClientRect();
        const x = Math.round(e.clientX - rect.left + board.scrollLeft);
        const y = Math.round(e.clientY - rect.top + board.scrollTop);

        boardContextMenu = document.createElement('div');
        boardContextMenu.className = 'board-context-menu';
        boardContextMenu.style.left = `${x}px`;
        boardContextMenu.style.top = `${y}px`;

        const createItem = document.createElement('button');
        createItem.type = 'button';
        createItem.textContent = '➕ Create new reminder';
        createItem.addEventListener('click', ev => {
            ev.stopPropagation();
            closeContextMenu();
            if (B.openReminderAt) B.openReminderAt(x, y);
            else B.openReminder();
        });

        boardContextMenu.append(createItem);
        board.append(boardContextMenu);

        // Keep the menu on-screen if it was opened near the board's edge.
        const menuRect = boardContextMenu.getBoundingClientRect();
        if (menuRect.right > rect.right) boardContextMenu.style.left = `${x - menuRect.width}px`;
        if (menuRect.bottom > rect.bottom) boardContextMenu.style.top = `${y - menuRect.height}px`;
    });
})();
