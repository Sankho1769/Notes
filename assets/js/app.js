window.BOARDING = {
    base: location.pathname.includes('/public/') ? location.pathname.split('/public/')[0] : '',
    csrf: document.querySelector('meta[name="csrf-token"]')?.content || '',
    api: async (path, opts = {}) => {
        let res;
        try {
            res = await fetch(`${window.BOARDING.base}/api/${path}`, {
                credentials: 'same-origin',
                headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': window.BOARDING.csrf, ...opts.headers },
                ...opts,
                body: opts.body ? JSON.stringify(opts.body) : undefined
            });
            const data = await res.json();
            if (!res.ok || !data.success) throw new Error(data.message || 'Request failed.');
            return data.data;
        } catch (e) {
            window.BOARDING.toast(e.message, 'error');
            throw e;
        }
    },
    toast: (message, type = 'success') => {
        const e = document.createElement('div');
        e.className = `toast ${type}`;
        e.textContent = message;
        document.querySelector('#toasts')?.append(e);
        setTimeout(() => e.remove(), 3800);
    },
    escape: s => String(s ?? ''),
    formatDate: s => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(s.replace(' ', 'T')))
};

document.querySelector('[data-menu]')?.addEventListener('click', () => document.querySelector('.sidebar').classList.toggle('open'));

/*
 * MAIN COUNTDOWN (dashboard "long view" card + Focus mode)
 *
 * Defaults to 16 October 2030, 09:00 Asia/Kolkata, and drives every
 * [data-countdown] widget on the page. The user can override it with
 * their own target date/time (and an optional label) via the small
 * "Edit" control next to the countdown; the override is remembered
 * per-browser and can be cleared to fall back to the fixed default.
 */
(() => {
    const DEFAULT_TARGET = '2030-10-16T09:00:00+05:30';
    const DEFAULT_LABEL = '16 October 2030';
    const STORAGE_KEY = 'boarding:countdown';

    function readOverride() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!parsed || !parsed.target || Number.isNaN(Date.parse(parsed.target))) return null;
            return parsed;
        } catch {
            return null;
        }
    }

    function currentConfig() {
        const override = readOverride();
        return {
            target: override?.target || DEFAULT_TARGET,
            label: override?.label || DEFAULT_LABEL
        };
    }

    function toLocalInputValue(date) {
        const pad = n => String(n).padStart(2, '0');
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
    }

    function tick() {
        const target = Date.parse(currentConfig().target);
        const left = Math.max(0, target - Date.now());
        const values = [
            Math.floor(left / 86400000),
            Math.floor(left / 3600000) % 24,
            Math.floor(left / 60000) % 60,
            Math.floor(left / 1000) % 60
        ];

        document.querySelectorAll('[data-countdown]').forEach(root => {
            root.querySelectorAll('b').forEach((el, i) => {
                el.textContent = String(values[i]).padStart(2, '0');
            });
        });
    }

    function applyLabelAndDetail() {
        const cfg = currentConfig();

        document.querySelectorAll('[data-countdown-label]').forEach(el => {
            el.textContent = cfg.label;
        });

        document.querySelectorAll('[data-countdown-detail]').forEach(el => {
            el.textContent = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(cfg.target));
        });
    }

    function refresh() {
        tick();
        applyLabelAndDetail();
    }

    // The countdown card/section on each page is emitted *after* this
    // script tag in the HTML, so it doesn't exist in the DOM yet when this
    // code first runs. Re-running refresh() on every tick (instead of only
    // once up front) means it self-heals as soon as those elements appear,
    // instead of leaving the label/date stuck on whatever was in the HTML.
    refresh();
    setInterval(refresh, 1000);

    /*
     * Edit dialog wiring — shared markup lives in _modal.php, loaded on
     * every page, so this works the same way on the dashboard and on
     * Focus mode.
     */
    const modal = document.querySelector('#countdown-modal');
    if (!modal) return;

    const form = document.querySelector('#countdown-form');
    const labelField = form.querySelector('[name="label"]');
    const targetField = form.querySelector('[name="target"]');

    // Delegated on document (rather than bound directly to the edit
    // button) for the same reason as above: the button itself doesn't
    // exist in the DOM at the moment this script runs, so a direct
    // querySelectorAll().forEach(...) here would silently find nothing
    // and attach no listener at all.
    document.addEventListener('click', e => {
        if (!e.target.closest('[data-countdown-edit]')) return;
        if (modal.open) return;

        const cfg = currentConfig();
        labelField.value = readOverride()?.label || '';
        targetField.value = toLocalInputValue(new Date(cfg.target));
        modal.showModal();
    });

    document.querySelectorAll('[data-close-countdown]').forEach(btn => {
        btn.addEventListener('click', () => modal.close());
    });

    modal.addEventListener('click', e => {
        if (e.target === modal) modal.close();
    });

    form.addEventListener('submit', e => {
        e.preventDefault();

        if (!targetField.value || Number.isNaN(Date.parse(targetField.value))) {
            window.BOARDING.toast('Pick a valid date and time.', 'error');
            return;
        }

        localStorage.setItem(STORAGE_KEY, JSON.stringify({
            target: targetField.value,
            label: labelField.value.trim()
        }));

        modal.close();
        refresh();
        window.BOARDING.toast('Countdown updated.');
    });

    document.querySelector('#countdown-reset')?.addEventListener('click', () => {
        localStorage.removeItem(STORAGE_KEY);
        modal.close();
        refresh();
        window.BOARDING.toast(`Countdown reset to ${DEFAULT_LABEL}.`);
    });
})();
