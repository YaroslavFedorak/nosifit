/* Landing page behaviour. The page reads fully without it: this only turns on
   the week-budget switch and docks the main action on a phone. */

document.documentElement.classList.remove("no-js");

function initWeekSwitch(root: HTMLElement): void {
    const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-split-to]"));
    for (const button of buttons) {
        button.addEventListener("click", () => {
            root.dataset.split = button.dataset.splitTo;
            for (const other of buttons) {
                other.setAttribute("aria-pressed", String(other === button));
            }
        });
    }
}

// The docked button shows only while neither the hero's buttons nor the
// closing goals are on screen, so the action is never shown twice at once.
function initDock(dock: HTMLElement): void {
    const watched = [document.querySelector("[data-hero-actions]"), document.querySelector("[data-close]")]
        .filter((el): el is Element => el !== null);
    if (!watched.length || !("IntersectionObserver" in window)) {
        return;
    }
    const visible = new Set<Element>();
    const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
            if (entry.isIntersecting) {
                visible.add(entry.target);
            } else {
                visible.delete(entry.target);
            }
        }
        dock.hidden = visible.size > 0;
    });
    for (const el of watched) {
        observer.observe(el);
    }
}

for (const week of document.querySelectorAll<HTMLElement>("[data-week]")) {
    initWeekSwitch(week);
}
const dock = document.querySelector<HTMLElement>("[data-dock]");
if (dock) {
    initDock(dock);
}
