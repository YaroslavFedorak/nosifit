// Admin analytics page. All text is set with textContent / SVG attributes
// (no innerHTML), and the data endpoint returns aggregates only.

interface Point { date: string; value: number }
interface Feature {
    key: string; label: string; records: number; users: number;
    records_per_user: number | null; previous_records: number | null;
    trend: "growing" | "declining" | "stable" | null; reach: number | null;
    series: Point[];
}
interface RetentionDay { cohort: number; retained: number; rate: number | null }
interface Tracked {
    available: boolean; tracking_since: string | null;
    covers_whole_period?: boolean;
    dau?: number; wau?: number; mau?: number;
    active_users_in_period?: number; new?: number;
    returning?: number; unknown?: number; avg_active_days_per_user?: number | null;
    active_users_by_source?: Record<string, number>;
    active_series?: Point[];
    retention?: {
        day1: RetentionDay; day7: RetentionDay; day30: RetentionDay;
        returned: { cohort: number; returned: number; rate: number | null };
    };
}
interface Analytics {
    range: string; start: string; end: string; granularity: "day" | "week";
    users: {
        total: number; new_in_period: number; premium: number;
        with_telegram: number; registrations: Point[];
    };
    features: { users_with_any_record: number; items: Feature[] };
    tracked: Tracked;
    funnel: {
        since: string | null;
        steps: { step: string; label: string; count: number }[];
        registered: number; activated: number;
    };
    ops: {
        alerts_enabled: boolean; alert_chats: number;
        last_backup: { finished_at: string; size_bytes: number; tables: number } | null;
    };
}

const SVG_NS = "http://www.w3.org/2000/svg";
const YELLOW = "#ffd43b";
const VIOLET = "#9b5de5";

function el<K extends keyof HTMLElementTagNameMap>(
    tag: K, className?: string, text?: string,
): HTMLElementTagNameMap[K] {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

const fmt = (n: number | null | undefined) =>
    n === null || n === undefined ? "—" : n.toLocaleString("uk-UA");
const pct = (r: number | null) => (r === null ? "—" : `${Math.round(r * 100)}%`);

function stat(value: string, label: string, hint?: string): HTMLElement {
    const box = el("div", "adm-stat");
    box.append(el("div", "adm-stat-value", value), el("div", "adm-stat-label", label));
    if (hint) box.append(el("div", "adm-stat-hint", hint));
    return box;
}

function chart(target: HTMLElement, points: Point[], color: string, granularity: string) {
    target.replaceChildren();
    if (!points.length || points.every((p) => p.value === 0)) {
        target.append(el("p", "adm-empty", "Немає даних за цей період"));
        return;
    }
    const w = 320, h = 140, padL = 28, padB = 18, padT = 8;
    const max = Math.max(...points.map((p) => p.value), 1);
    const bw = (w - padL) / points.length;
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    svg.setAttribute("class", "adm-chart");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", `Графік за ${granularity === "week" ? "тижнями" : "днями"}`);
    const label = (x: number, y: number, text: string, anchor: string) => {
        const t = document.createElementNS(SVG_NS, "text");
        t.setAttribute("x", String(x)); t.setAttribute("y", String(y));
        t.setAttribute("class", "axis"); t.setAttribute("text-anchor", anchor);
        t.textContent = text; svg.append(t);
    };
    label(0, padT + 8, String(max), "start");
    label(0, h - padB, "0", "start");
    points.forEach((p, i) => {
        const bh = ((h - padB - padT) * p.value) / max;
        const rect = document.createElementNS(SVG_NS, "rect");
        rect.setAttribute("x", String(padL + i * bw + 0.5));
        rect.setAttribute("y", String(h - padB - bh));
        rect.setAttribute("width", String(Math.max(bw - 1, 1)));
        rect.setAttribute("height", String(bh));
        rect.setAttribute("fill", color);
        const title = document.createElementNS(SVG_NS, "title");
        title.textContent = `${p.date}: ${p.value}`;
        rect.append(title); svg.append(rect);
    });
    label(padL, h - 4, points[0].date.slice(5), "start");
    label(w, h - 4, points[points.length - 1].date.slice(5), "end");
    target.append(svg);
}

const $ = (id: string) => document.getElementById(id) as HTMLElement;

function render(data: Analytics) {
    $("adm-period").textContent =
        `${data.start} — ${data.end} (UTC), ${data.granularity === "week" ? "по тижнях" : "по днях"}`;

    const u = data.users;
    $("adm-users").replaceChildren(
        stat(fmt(u.total), "Усього користувачів"),
        stat(fmt(u.new_in_period), "Нових за період"),
        stat(fmt(u.premium), "Преміум"),
        stat(fmt(u.with_telegram), "З Telegram"),
    );
    chart($("chart-registrations"), u.registrations, YELLOW, data.granularity);

    const t = data.tracked;
    const badge = $("adm-tracked-badge");
    badge.className = "adm-badge is-exact";
    if (!t.available) {
        badge.textContent = "ще немає даних";
        $("adm-tracked-note").textContent =
            "Трекінг активності щойно ввімкнено: DAU/WAU/MAU та retention з'являться після перших дій користувачів. Історичну активність відновити неможливо.";
        $("adm-tracked").hidden = true;
    } else {
        badge.textContent = `точні, з ${t.tracking_since}`;
        $("adm-tracked-note").textContent =
            "Активний користувач = виконав хоча б одну успішну дію (їжа, вода, вага, тренування, сон, звичка) цього дня. Перегляди сторінок не рахуються." +
            (t.covers_whole_period ? "" : " Період починається раніше за трекінг — показники неповні.");
        $("adm-tracked").hidden = false;
        $("adm-active").replaceChildren(
            stat(fmt(t.dau), "DAU", "активні сьогодні"),
            stat(fmt(t.wau), "WAU", "останні 7 днів"),
            stat(fmt(t.mau), "MAU", "останні 30 днів"),
            stat(fmt(t.avg_active_days_per_user), "Активних днів на користувача", "за період"),
            stat(fmt(t.new), "Нові", "перша дія в цьому періоді"),
            stat(fmt(t.returning), "Поверталися", "були активні раніше"),
            stat(
                fmt(t.unknown),
                "Невідомо",
                "зареєстровані до запуску трекінгу: попередня активність не записана",
            ),
            stat(fmt(t.active_users_by_source?.web ?? 0), "Активні через сайт"),
            stat(fmt(t.active_users_by_source?.telegram ?? 0), "Активні через Telegram"),
        );
        $("adm-active-title").textContent =
            data.granularity === "week" ? "Активні користувачі по тижнях" : "Активні користувачі по днях";
        chart($("chart-active"), t.active_series ?? [], VIOLET, data.granularity);
        const r = t.retention!;
        const cell = (label: string, d: RetentionDay) =>
            stat(pct(d.rate), label, `${d.retained} із ${d.cohort}`);
        $("adm-retention").replaceChildren(
            cell("День 1", r.day1), cell("День 7", r.day7), cell("День 30", r.day30),
            stat(pct(r.returned.rate), "Повернулися хоч раз", `${r.returned.returned} із ${r.returned.cohort}`),
        );
        $("adm-retention-note").textContent =
            "Когорта: користувачі, зареєстровані після запуску трекінгу, чия перша дія припала на період. День N: активні рівно через N днів після першої дії; враховуються лише ті, у кого цей день уже настав. Мала когорта дає нестабільні відсотки.";
    }

    const features = $("adm-features");
    features.replaceChildren();
    for (const f of data.features.items) {
        const card = el("div", "adm-card");
        const head = el("div", "adm-feature-head");
        head.append(el("h3", undefined, f.label), el("strong", undefined, fmt(f.records)));
        const meta = el(
            "p", "adm-feature-meta",
            `${fmt(f.users)} користувачів · ${f.records_per_user ?? "—"} записів на користувача · охоплення ${pct(f.reach)}`,
        );
        if (f.trend === "declining" || f.trend === "growing") {
            const span = el(
                "span", `adm-trend-${f.trend}`,
                f.trend === "declining" ? " ▼ спад" : " ▲ зростання",
            );
            span.title = `Попередній період: ${f.previous_records}`;
            meta.append(span);
        }
        const bar = el("div", "adm-bar");
        const fill = document.createElement("span");
        fill.style.width = `${Math.round((f.reach ?? 0) * 100)}%`;
        bar.append(fill);
        const chartBox = el("div");
        card.append(head, meta, bar, chartBox);
        features.append(card);
        chart(chartBox, f.series, VIOLET, data.granularity);
    }

    renderFunnel(data.funnel);
    renderOps(data.ops);

    const summary = $("adm-summary");
    summary.replaceChildren();
    const items = data.features.items;
    const used = items.filter((f) => f.records > 0).sort((a, b) => b.users - a.users);
    const add = (text: string) => summary.append(el("li", undefined, text));
    add(`Користувачів: ${fmt(u.total)}, нових за період: ${fmt(u.new_in_period)}.`);
    if (used.length) {
        add(`Найбільше охоплення: ${used.slice(0, 3).map((f) => `${f.label} (${fmt(f.users)})`).join(", ")}.`);
    } else {
        add("За період немає записів у жодній функції.");
    }
    const declining = items.filter((f) => f.trend === "declining");
    if (declining.length) add(`Спад проти попереднього періоду: ${declining.map((f) => f.label).join(", ")}.`);
    const low = items.filter((f) => f.records === 0);
    if (low.length) add(`Без записів за період: ${low.map((f) => f.label).join(", ")}.`);
}

function renderFunnel(f: Analytics["funnel"]) {
    $("adm-funnel-badge").textContent = f.since ? `з ${f.since}` : "ще немає даних";
    const rows = [
        ...f.steps.map((s) => ({ label: s.label, count: s.count })),
        { label: "Зареєструвалися", count: f.registered },
        { label: "Зробили хоч одну дію", count: f.activated },
    ];
    const top = Math.max(...rows.map((r) => r.count), 1);
    const list = $("adm-funnel");
    list.replaceChildren();
    rows.forEach((row, i) => {
        const item = el("li", "adm-funnel-row");
        const head = el("div", "adm-feature-head");
        head.append(el("span", undefined, row.label), el("strong", undefined, fmt(row.count)));
        const previous = i > 0 ? rows[i - 1].count : 0;
        if (previous > 0) head.append(el("span", "adm-funnel-share", pct(row.count / previous)));
        const bar = el("div", "adm-bar");
        const fill = document.createElement("span");
        fill.style.width = `${Math.round((row.count / top) * 100)}%`;
        bar.append(fill);
        item.append(head, bar);
        list.append(item);
    });
}

function renderOps(ops: Analytics["ops"]) {
    const list = $("adm-ops");
    list.replaceChildren();
    const add = (text: string) => list.append(el("li", undefined, text));
    const b = ops.last_backup;
    add(b
        ? `Остання копія бази: ${b.finished_at.slice(0, 16).replace("T", " ")} UTC, ${fmt(Math.round(b.size_bytes / 1024))} КБ, ${fmt(b.tables)} таблиць.`
        : "Копій бази ще не записано.");
    add(ops.alerts_enabled
        ? `Сповіщення в Telegram увімкнено, чатів адміністраторів: ${fmt(ops.alert_chats)}.`
        : "Сповіщення вимкнено: на сервері немає TELEGRAM_BOT_TOKEN.");
    if (ops.alerts_enabled && ops.alert_chats === 0) {
        add("Жоден акаунт з ADMIN_EMAILS не прив'язаний до Telegram: сповіщенням нікуди йти.");
    }
}

async function sendTestAlert() {
    const result = $("adm-alert-result");
    result.textContent = "Надсилаю…";
    try {
        const res = await fetch($("adm").dataset.alertUrl ?? "", {
            method: "POST",
            headers: { Accept: "application/json" },
            credentials: "same-origin",
        });
        if (!res.ok) throw new Error(String(res.status));
        const { sent } = (await res.json()) as { sent: number };
        result.textContent = sent ? `Надіслано в ${sent} чат(и).` : "Нікому надіслати: перевірте Telegram і ADMIN_EMAILS.";
    } catch {
        result.textContent = "Не вдалося надіслати.";
    }
}

async function load(range: string) {
    const root = $("adm");
    $("adm-loading").hidden = false;
    $("adm-error").hidden = true;
    $("adm-content").hidden = true;
    try {
        const res = await fetch(`${root.dataset.url}?range=${encodeURIComponent(range)}`, {
            headers: { Accept: "application/json" },
            credentials: "same-origin",
        });
        if (!res.ok) throw new Error(String(res.status));
        render((await res.json()) as Analytics);
        $("adm-content").hidden = false;
    } catch {
        const err = $("adm-error");
        err.textContent = "Не вдалося завантажити аналітику. Спробуйте оновити або увійдіть знову.";
        err.hidden = false;
    } finally {
        $("adm-loading").hidden = true;
    }
}

let current = "30";
document.querySelectorAll<HTMLButtonElement>(".adm-range").forEach((button) => {
    button.addEventListener("click", () => {
        current = button.dataset.range ?? "30";
        document.querySelectorAll(".adm-range").forEach((b) => b.classList.remove("is-active"));
        button.classList.add("is-active");
        void load(current);
    });
});
$("adm-refresh").addEventListener("click", () => void load(current));
$("adm-alert-test").addEventListener("click", () => void sendTestAlert());
void load(current);
