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
        try {
            button.setPointerCapture(event.pointerId);
        } catch (_error) {
            // Window-level release listeners still clear the held input.
        }
        window.ninjaArcadeHold(button.dataset.hold, true);
    });
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
});

const attackButton = document.querySelector('[data-action="attack"]');
if (attackButton) {
    let attackPointerId = null;
    let attackInterval = null;

    const stopAttack = (event) => {
        if (event && event.pointerId !== attackPointerId) return;
        attackPointerId = null;
        if (attackInterval !== null) {
            window.clearInterval(attackInterval);
            attackInterval = null;
        }
    };

    attackButton.addEventListener('pointerdown', (event) => {
        if (attackPointerId !== null) return;
        if (event.cancelable) event.preventDefault();
        attackPointerId = event.pointerId;
        try {
            attackButton.setPointerCapture(event.pointerId);
        } catch (_error) {
            // Window-level listeners still stop the repeated attack.
        }
        window.ninjaArcadeTap('attack');
        attackInterval = window.setInterval(() => window.ninjaArcadeTap('attack'), 90);
    });
    attackButton.addEventListener('pointerup', stopAttack);
    attackButton.addEventListener('pointercancel', stopAttack);
    attackButton.addEventListener('lostpointercapture', stopAttack);
    window.addEventListener('pointerup', stopAttack);
    window.addEventListener('pointercancel', stopAttack);
    window.addEventListener('blur', () => stopAttack());
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) stopAttack();
    });
}

const joystick = document.querySelector('[data-joystick]');
if (joystick) {
    const joystickThumb = joystick.querySelector('[data-joystick-thumb]');
    const joystickBase = joystick.querySelector('[data-joystick-base]') || joystick;
    const deadzone = 0.12;
    let activePointerId = null;
    let lastClientX = 0;
    let lastClientY = 0;

    const sendMovement = (x, y) => {
        if (typeof window.ninjaArcadeMove === 'function') {
            window.ninjaArcadeMove(x, y);
        }
    };

    const updateJoystick = (clientX, clientY) => {
        if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return;
        lastClientX = clientX;
        lastClientY = clientY;

        const bounds = joystickBase.getBoundingClientRect();
        const maxTravel = Math.min(bounds.width, bounds.height) * 0.3;
        if (!Number.isFinite(maxTravel) || maxTravel <= 0) {
            joystickThumb.style.transform = '';
            sendMovement(0, 0);
            return;
        }

        let dx = clientX - (bounds.left + bounds.width / 2);
        let dy = clientY - (bounds.top + bounds.height / 2);
        const distance = Math.hypot(dx, dy);
        if (distance > maxTravel) {
            const scale = maxTravel / distance;
            dx *= scale;
            dy *= scale;
        }

        joystickThumb.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
        const x = dx / maxTravel;
        const y = dy / maxTravel;
        if (Math.hypot(x, y) <= deadzone) {
            sendMovement(0, 0);
        } else {
            sendMovement(
                Math.max(-1, Math.min(1, x)),
                Math.max(-1, Math.min(1, y))
            );
        }
    };

    const resetJoystick = () => {
        if (activePointerId === null) return;
        const pointerId = activePointerId;
        activePointerId = null;
        joystickThumb.style.transform = '';
        sendMovement(0, 0);
        try {
            if (joystick.hasPointerCapture(pointerId)) {
                joystick.releasePointerCapture(pointerId);
            }
        } catch (_error) {
            // Pointer capture may already have been released by the browser.
        }
    };

    const finishPointer = (event) => {
        if (event.pointerId === activePointerId) resetJoystick();
    };

    const movePointer = (event) => {
        if (event.pointerId !== activePointerId) return;
        if (event.cancelable) event.preventDefault();
        updateJoystick(event.clientX, event.clientY);
    };

    joystick.addEventListener('pointerdown', (event) => {
        const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
        if ((!['touch', 'pen'].includes(event.pointerType) && !coarsePointer) ||
            activePointerId !== null) return;
        if (!Number.isFinite(event.clientX) || !Number.isFinite(event.clientY)) return;
        if (event.cancelable) event.preventDefault();

        activePointerId = event.pointerId;
        try {
            joystick.setPointerCapture(event.pointerId);
        } catch (_error) {
            // Window-level fallback listeners keep the drag and release tracked.
        }
        updateJoystick(event.clientX, event.clientY);
    });
    joystick.addEventListener('pointermove', movePointer, { passive: false });
    joystick.addEventListener('pointerup', finishPointer);
    joystick.addEventListener('pointercancel', finishPointer);
    joystick.addEventListener('lostpointercapture', finishPointer);

    window.addEventListener('pointermove', (event) => {
        if (!joystick.contains(event.target)) movePointer(event);
    }, { passive: false });
    window.addEventListener('pointerup', finishPointer);
    window.addEventListener('pointercancel', finishPointer);
    window.addEventListener('blur', resetJoystick);
    window.addEventListener('pagehide', resetJoystick);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) resetJoystick();
    });

    const refreshJoystick = () => {
        if (activePointerId !== null) updateJoystick(lastClientX, lastClientY);
    };
    window.addEventListener('resize', refreshJoystick);
    window.addEventListener('orientationchange', resetJoystick);
}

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
