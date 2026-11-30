/**
 * Validación accesible post-interacción siguiendo modern-web-guidance (validate-input-after-interaction).
 * - Sincroniza aria-invalid y aria-describedby con :user-invalid.
 * - Anuncia errores mediante una sola región aria-live="polite".
 * - Incluye fallback con WeakMap si el navegador no soporta :user-invalid.
 */

type FormControl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const dirtyState = new WeakMap<FormControl, { hasInteracted: boolean; hasBlurred: boolean }>();
const flagged = new WeakSet<FormControl>();
const announced = new WeakSet<FormControl>();

let announcerEl: HTMLElement | null = null;
let announceTimer: ReturnType<typeof setTimeout> | undefined;
let announcedField: FormControl | null = null;

function getAnnouncer(): HTMLElement {
  if (!announcerEl) {
    announcerEl = document.createElement('div');
    announcerEl.setAttribute('aria-live', 'polite');
    announcerEl.className = 'visually-hidden';
    document.body.appendChild(announcerEl);
  }
  return announcerEl;
}

function linkErrorDescribedBy(el: FormControl, shown: boolean): void {
  const errorId = el.dataset.error;
  if (!errorId) return;
  const ids = (el.getAttribute('aria-describedby') || '')
    .split(/\s+/)
    .filter((id) => id && id !== errorId);
  if (shown) ids.push(errorId);
  if (ids.length > 0) {
    el.setAttribute('aria-describedby', ids.join(' '));
  } else {
    el.removeAttribute('aria-describedby');
  }
}

function announceError(el: FormControl): void {
  const errorId = el.dataset.error;
  if (!errorId) return;
  const errorNode = document.getElementById(errorId);
  if (!errorNode) return;
  const labelText = el.labels?.[0]?.textContent?.trim() ?? '';
  const errorText = errorNode.textContent?.trim() ?? '';
  if (!errorText) return;

  const announcer = getAnnouncer();
  clearTimeout(announceTimer);
  announcer.textContent = '';
  announcedField = el;
  announceTimer = setTimeout(() => {
    announcer.textContent = labelText ? `${labelText}: ${errorText}` : errorText;
  }, 400);
}

function isControlUserInvalid(el: FormControl, supportsUserInvalid: boolean): boolean {
  if (supportsUserInvalid) {
    return el.matches(':user-invalid');
  }
  return el.classList.contains('user-invalid-fallback');
}

export function setFieldError(el: FormControl, message: string | null): void {
  const errorId = el.dataset.error;
  const errorNode = errorId ? document.getElementById(errorId) : null;

  if (message) {
    el.setCustomValidity(message);
    el.classList.add('user-invalid-fallback');
    el.setAttribute('aria-invalid', 'true');
    if (errorNode) {
      errorNode.textContent = message;
    }
    linkErrorDescribedBy(el, true);
  } else {
    el.setCustomValidity('');
    el.classList.remove('user-invalid-fallback');
    el.setAttribute('aria-invalid', 'false');
    linkErrorDescribedBy(el, false);
  }
}

export function initAccessibleValidation(root: HTMLElement): void {
  const supportsUserInvalid =
    typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    CSS.supports('selector(:user-invalid)');

  const syncAria = (el: FormControl, announce = false) => {
    const invalid = isControlUserInvalid(el, supportsUserInvalid);
    if (invalid) {
      if (announce && !announced.has(el)) {
        announceError(el);
        announced.add(el);
      }
      el.setAttribute('aria-invalid', 'true');
      linkErrorDescribedBy(el, true);
      flagged.add(el);
    } else if (flagged.has(el) || el.getAttribute('aria-invalid') !== 'true') {
      el.setAttribute('aria-invalid', 'false');
      linkErrorDescribedBy(el, false);
      flagged.delete(el);
      announced.delete(el);
      if (announcedField === el && announcerEl) {
        clearTimeout(announceTimer);
        announcerEl.textContent = '';
      }
    }
  };

  const updateFallbackState = (el: FormControl) => {
    const valid = el.validity.valid;
    el.classList.toggle('user-invalid-fallback', !valid);
    el.classList.toggle('user-valid-fallback', valid);
    syncAria(el, !valid);
  };

  root.querySelectorAll<FormControl>('input, select, textarea').forEach((el) => {
    if (!el.hasAttribute('aria-invalid')) {
      el.setAttribute('aria-invalid', 'false');
    }
    syncAria(el, false);
  });

  root.addEventListener(
    'blur',
    (event) => {
      const target = event.target as HTMLElement;
      if (!target.matches?.('input, select, textarea')) return;
      const control = target as FormControl;

      if (!supportsUserInvalid) {
        const state = dirtyState.get(control) ?? { hasInteracted: false, hasBlurred: false };
        state.hasBlurred = true;
        dirtyState.set(control, state);
        if (state.hasInteracted) updateFallbackState(control);
      } else {
        syncAria(control, true);
      }
    },
    true,
  );

  root.addEventListener('input', (event) => {
    const target = event.target as HTMLElement;
    if (!target.matches?.('input, select, textarea')) return;
    const control = target as FormControl;
    control.setCustomValidity('');

    if (!supportsUserInvalid) {
      const state = dirtyState.get(control) ?? { hasInteracted: false, hasBlurred: false };
      state.hasInteracted = true;
      dirtyState.set(control, state);
      if (state.hasBlurred) updateFallbackState(control);
    } else {
      syncAria(control, false);
    }
  });

  root.addEventListener(
    'change',
    (event) => {
      const target = event.target as HTMLElement;
      if (!target.matches?.('input, select, textarea')) return;
      const control = target as FormControl;
      if (!supportsUserInvalid) {
        const state = dirtyState.get(control) ?? { hasInteracted: false, hasBlurred: false };
        state.hasInteracted = true;
        state.hasBlurred = true;
        dirtyState.set(control, state);
        updateFallbackState(control);
      } else {
        syncAria(control, true);
      }
    },
    true,
  );

  root.addEventListener(
    'invalid',
    (event) => {
      const target = event.target as HTMLElement;
      if (!target.matches?.('input, select, textarea')) return;
      const control = target as FormControl;
      announced.add(control);
      if (!supportsUserInvalid) {
        dirtyState.set(control, { hasInteracted: true, hasBlurred: true });
        updateFallbackState(control);
      } else {
        syncAria(control, false);
      }
    },
    true,
  );
}
