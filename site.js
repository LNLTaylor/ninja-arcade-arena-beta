const menuToggle = document.querySelector('.menu-toggle');
const siteNav = document.querySelector('.site-nav');

menuToggle.addEventListener('click', () => {
    const isOpen = menuToggle.getAttribute('aria-expanded') === 'true';
    menuToggle.setAttribute('aria-expanded', String(!isOpen));
    menuToggle.setAttribute('aria-label', isOpen ? 'Abrir menu' : 'Fechar menu');
    siteNav.classList.toggle('is-open', !isOpen);
});

siteNav.addEventListener('click', (event) => {
    if (!(event.target instanceof Element) || !event.target.closest('a')) return;
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-label', 'Abrir menu');
    siteNav.classList.remove('is-open');
});

document.querySelectorAll('[data-hold]').forEach((button) => {
    const release = () => window.ninjaArcadeHold(button.dataset.hold, false);

    button.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        button.setPointerCapture(event.pointerId);
        window.ninjaArcadeHold(button.dataset.hold, true);
    });
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
});

document.querySelectorAll('[data-touch-tab]').forEach((tab) => {
    tab.addEventListener('click', () => {
        const selectedGroup = tab.dataset.touchTab;
        document.querySelectorAll('[data-touch-tab]').forEach((item) => {
            item.setAttribute('aria-pressed', String(item === tab));
        });
        document.querySelectorAll('[data-touch-group]').forEach((group) => {
            group.hidden = group.dataset.touchGroup !== selectedGroup;
        });
    });
});

document.querySelectorAll('[data-action]').forEach((button) => {
    button.addEventListener('click', () => window.ninjaArcadeTap(button.dataset.action));
});

document.querySelector('#current-year').textContent = new Date().getFullYear();

if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const revealObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
        });
    }, { threshold: 0.12 });

    document.querySelectorAll('.reveal').forEach((element) => revealObserver.observe(element));
} else {
    document.querySelectorAll('.reveal').forEach((element) => element.classList.add('is-visible'));
}
