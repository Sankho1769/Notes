(() => {
    const B = window.BOARDING;
    const modal = document.querySelector('#reminder-modal');
    const form = document.querySelector('#reminder-form');
    const share = document.querySelector('#share-modal');

    let categories = [];
    let tags = [];

    // Set by a right-click "Create new" on the board so the reminder just
    // created lands where the user clicked, instead of the usual
    // auto-stacked spot. Cleared as soon as it's consumed (or the dialog
    // is opened/closed any other way), so it never leaks into a later,
    // unrelated "+ New reminder" click.
    let pendingBoardPosition = null;

    async function options() {
        try {
            [categories, tags] = await Promise.all([
                B.api('categories/list.php').then(x => x || []),
                B.api('tags/list.php').then(x => x || [])
            ]);

            document
                .querySelectorAll('.category-options, #category-select')
                .forEach(el => {
                    const selected = el.value;

                    el.innerHTML = '<option value="">None</option>';

                    categories.forEach(c => {
                        const o = document.createElement('option');

                        o.value = c.id;
                        o.textContent = c.name;

                        if (c.id === selected) {
                            o.selected = true;
                        }

                        el.append(o);
                    });
                });

            const t = document.querySelector('#tag-select');

            if (t) {
                t.innerHTML = '';

                tags.forEach(x => {
                    const o = document.createElement('option');

                    o.value = x.id;
                    o.textContent = x.name;

                    t.append(o);
                });
            }

        } catch (error) {
            console.error('Unable to load reminder options:', error);
        }
    }

    window.BOARDING.loadOptions = options;

    options();


    function open(r = {}) {

        // Guard against a second invocation (e.g. an impatient extra click
        // while the background fetch below is still in flight) trying to
        // call showModal() on a dialog that is already open, which throws
        // an uncaught InvalidStateError and looks like "the button did
        // nothing".
        if (modal.open) {
            return;
        }

        form.reset();

        const field = name => form.querySelector(`[name="${name}"]`);
        const idField = field('id');
        const titleField = field('title');
        const descriptionField = field('description');
        const dueAtField = field('due_at');
        const priorityField = field('priority');
        const categoryField = field('category_id');
        const notificationField = field('notification_minutes');
        const locationField = field('location_name');
        const tagField = field('tag_ids');

        idField.value = r.id || '';

        document.querySelector(
            '#reminder-modal-title'
        ).textContent = r.id
            ? 'Edit reminder'
            : 'New reminder';

        titleField.value = r.title || '';

        descriptionField.value = r.description || '';

        dueAtField.value = (
            r.due_at ||
            localDateTime(new Date(Date.now() + 3600000))
        )
            .replace(' ', 'T')
            .slice(0, 16);

        priorityField.value = r.priority || 'medium';

        categoryField.value = r.category_id || '';

        notificationField.value =
            r.notification_minutes ?? '';

        if (locationField) locationField.value = r.location_name || '';

        setFormColor(r.background_color || '');

        const applyTagSelection = () => {
            if (tagField) {
                [...tagField.options].forEach(o => {
                    o.selected = (r.tags || [])
                        .some(t => t.id === o.value);
                });
            }
        };

        applyTagSelection();

        // Open the dialog immediately. Categories/tags are optional,
        // "nice to have" data for the two <select> fields above, not a
        // precondition for showing the form, so opening no longer waits
        // on the network.
        modal.showModal();

        // Load categories/tags in the background. Once they arrive, make
        // sure the dropdowns still reflect this reminder's saved
        // category/tags (they couldn't be selected before the <option>
        // elements existed). Bail out if the modal has since moved on to
        // a different reminder (or been closed), so a slow response for
        // an earlier open() can't clobber a newer one.
        const editingId = r.id || '';

        options().then(() => {
            if (idField.value !== editingId) {
                return;
            }

            categoryField.value = r.category_id || '';
            applyTagSelection();
        });
    }

    function localDateTime(date) {
        const pad = value => String(value).padStart(2, '0');
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
            + `T${pad(date.getHours())}:${pad(date.getMinutes())}`;
    }


    /*
     * NOTE COLOR (in the New/Edit Reminder form)
     */

    const formColorInput = document.querySelector('#form-color-input');
    const formColorRow = document.querySelector('#form-color-row');
    const formColorCustom = document.querySelector('#form-color-custom');

    function setFormColor(hex) {
        if (!formColorInput) return;

        formColorInput.value = hex || '';

        formColorRow?.querySelectorAll('.swatch').forEach(s => {
            s.classList.toggle('selected', !!hex && s.dataset.color === hex);
        });

        if (formColorCustom && /^#[0-9a-fA-F]{6}$/.test(hex)) {
            formColorCustom.value = hex;
        }
    }

    formColorRow?.querySelectorAll('.swatch[data-color]').forEach(swatch => {
        swatch.addEventListener('click', () => setFormColor(swatch.dataset.color));
    });

    formColorCustom?.addEventListener('input', () => setFormColor(formColorCustom.value));

    document.querySelector('#form-color-reset')?.addEventListener('click', () => setFormColor(''));


    /*
     * QUICK DATE PRESETS (in the New/Edit Reminder form)
     */

    document.querySelectorAll('[data-quick-date]').forEach(btn => {
        btn.addEventListener('click', () => {
            const dueAtField = form.querySelector('[name="due_at"]');
            if (!dueAtField) return;

            const now = new Date();
            let target;

            switch (btn.dataset.quickDate) {
                case '1h':
                    target = new Date(now.getTime() + 3600000);
                    break;
                case 'tonight':
                    target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 21, 0);
                    if (target <= now) target.setDate(target.getDate() + 1);
                    break;
                case 'tomorrow':
                    target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 9, 0);
                    break;
                case 'nextweek':
                    target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7, 9, 0);
                    break;
                default:
                    return;
            }

            dueAtField.value = localDateTime(target);
        });
    });


    /*
     * LOCATION -> OPEN IN GOOGLE MAPS
     */

    function openMapFor(value) {
        const trimmed = (value || '').trim();
        if (!trimmed) return false;
        window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(trimmed)}`, '_blank', 'noopener');
        return true;
    }

    window.BOARDING.openMapFor = openMapFor;

    document.querySelector('#open-location-map')?.addEventListener('click', () => {
        const locationField = form.querySelector('[name="location_name"]');

        if (!openMapFor(locationField?.value)) {
            B.toast('Add a location first.');
        }
    });


    window.BOARDING.openReminder = open;

    // Opens the "New reminder" dialog and, once saved, drops the new
    // sticky note at board coordinates (x, y) instead of the default
    // auto-stacked position. Used by the board's right-click menu.
    window.BOARDING.openReminderAt = (x, y) => {
        open();
        pendingBoardPosition = { x, y };
    };


    document
        .querySelector('[data-open-reminder]')
        ?.addEventListener('click', () => {
            pendingBoardPosition = null;
            open();
        });


    document
        .querySelectorAll('[data-close-modal]')
        .forEach(x => {
            x.addEventListener('click', () => {
                pendingBoardPosition = null;
                modal.close();
            });
        });


    modal?.addEventListener('click', e => {
        if (e.target === modal) {
            pendingBoardPosition = null;
            modal.close();
        }
    });


    /*
     * CREATE / UPDATE REMINDER
     */

    form?.addEventListener('submit', async e => {

        e.preventDefault();

        const d = Object.fromEntries(
            new FormData(form)
        );

        const tagField = form.querySelector('[name="tag_ids"]');

        if (tagField) {
            d.tag_ids = [
                ...tagField.selectedOptions
            ].map(o => o.value);
        } else {
            d.tag_ids = [];
        }

        const btn = form.querySelector('#reminder-submit');

        if (btn) {
            btn.disabled = true;
            btn.textContent = 'Saving…';
        }

        try {

            const result = await B.api(
                `reminders/${d.id ? 'update' : 'create'}.php`,
                {
                    method: 'POST',
                    body: d
                }
            );

            if (!d.id && pendingBoardPosition && result?.id) {
                try {
                    await B.api('reminders/position.php', {
                        method: 'POST',
                        body: {
                            id: result.id,
                            x: pendingBoardPosition.x,
                            y: pendingBoardPosition.y,
                            z: window.BOARDING.nextZ?.() ?? 0
                        }
                    });
                } catch (error) {
                    console.error('Unable to place new reminder at the clicked spot:', error);
                }
            }

            pendingBoardPosition = null;

            B.toast(
                d.id
                    ? 'Reminder updated.'
                    : 'Reminder created.'
            );

            modal.close();

            window.BOARDING
                .refreshReminders?.();

        } catch (error) {

            console.error(
                'Unable to save reminder:',
                error
            );

            B.toast(
                error.message ||
                'Unable to save reminder.'
            );

        } finally {

            if (btn) {
                btn.disabled = false;
                btn.textContent = 'Save reminder';
            }
        }
    });


    /*
     * CREATE TAG
     */

    document
        .querySelector('#add-tag-btn')
        ?.addEventListener('click', async () => {

            const input = document.querySelector('#new-tag-name');
            const name = (input?.value || '').trim();

            if (!name) {
                input?.focus();
                return;
            }

            const btn = document.querySelector('#add-tag-btn');

            if (btn) {
                btn.disabled = true;
            }

            try {

                const result = await B.api(
                    'tags/save.php',
                    {
                        method: 'POST',
                        body: { name }
                    }
                );

                await options();

                const t = document.querySelector('#tag-select');

                const created = t && [...t.options]
                    .find(o => o.value === result.id);

                if (created) {
                    created.selected = true;
                }

                input.value = '';

                B.toast('Tag created.');

            } catch (error) {

                console.error(
                    'Unable to create tag:',
                    error
                );

            } finally {

                if (btn) {
                    btn.disabled = false;
                }
            }
        });


    document
        .querySelector('#new-tag-name')
        ?.addEventListener('keydown', e => {
            if (e.key === 'Enter') {
                e.preventDefault();
                document.querySelector('#add-tag-btn')?.click();
            }
        });


    /*
     * RENDER REMINDER
     */

    window.BOARDING.renderReminder = (
        r,
        actions = true
    ) => {

        const card = document.createElement(
            'article'
        );

        card.className =
            `reminder-card ${
                r.is_completed == 1
                    ? 'done'
                    : ''
            }`;


        const toggle =
            document.createElement('input');

        toggle.type = 'checkbox';
        toggle.className = 'complete-toggle';

        toggle.checked =
            !!Number(r.is_completed);

        toggle.setAttribute(
            'aria-label',
            'Mark reminder complete'
        );


        toggle.onchange = async () => {

            await B.api(
                'reminders/complete.php',
                {
                    method: 'POST',
                    body: {
                        id: r.id,
                        complete: toggle.checked
                    }
                }
            );

            window.BOARDING
                .refreshReminders?.();
        };


        const content =
            document.createElement('div');

        const h =
            document.createElement('h3');

        h.textContent = r.title;


        const meta =
            document.createElement('div');

        meta.className =
            'reminder-meta';

        meta.textContent =
            B.formatDate(r.due_at);


        if (r.category_name) {

            const x =
                document.createElement('span');

            x.className = 'badge';
            x.textContent = r.category_name;

            meta.append(x);
        }


        (r.tags || []).forEach(t => {

            const x =
                document.createElement('span');

            x.className = 'badge';

            x.textContent =
                '#' + t.name;

            meta.append(x);
        });


        const p =
            document.createElement('span');

        p.className =
            `badge ${r.priority}`;

        p.textContent =
            r.priority;

        meta.append(p);


        content.append(
            h,
            meta
        );

        card.append(
            toggle,
            content
        );


        if (actions) {

            const box =
                document.createElement('div');

            box.className =
                'reminder-actions';


            [
                [
                    'Edit',
                    () => open(r)
                ],

                [
                    'Copy',
                    async () => {

                        await B.api(
                            'reminders/duplicate.php',
                            {
                                method: 'POST',
                                body: {
                                    id: r.id
                                }
                            }
                        );

                        window.BOARDING
                            .refreshReminders?.();
                    }
                ],

                [
                    'Share',
                    () => {

                        share
                            .querySelector(
                                '[name="reminder_id"]'
                            )
                            .value = r.id;

                        share.showModal();
                    }
                ],

                [
                    'Delete',
                    async () => {

                        if (
                            confirm(
                                `Delete “${r.title}”?`
                            )
                        ) {

                            await B.api(
                                'reminders/delete.php',
                                {
                                    method: 'POST',
                                    body: {
                                        id: r.id
                                    }
                                }
                            );

                            window.BOARDING
                                .refreshReminders?.();
                        }
                    }
                ]

            ].forEach(([label, fn]) => {

                const b =
                    document.createElement('button');

                b.className =
                    'icon-btn';

                b.textContent =
                    label;

                b.onclick = fn;

                box.append(b);
            });


            card.append(box);
        }


        return card;
    };


    /*
     * SHARE
     */

    document
        .querySelectorAll('[data-close-share]')
        .forEach(x => {
            x.onclick = () => share.close();
        });


    document
        .querySelector('#share-form')
        ?.addEventListener(
            'submit',
            async e => {

                e.preventDefault();

                const d =
                    Object.fromEntries(
                        new FormData(
                            e.currentTarget
                        )
                    );

                const result =
                    await B.api(
                        'sharing/save.php',
                        {
                            method: 'POST',
                            body: d
                        }
                    );

                if (
                    navigator.clipboard?.writeText
                ) {
                    await navigator.clipboard
                        .writeText(result.url);
                }

                share.close();

                B.toast(
                    'Share link created and copied.'
                );
            }
        );

})();
