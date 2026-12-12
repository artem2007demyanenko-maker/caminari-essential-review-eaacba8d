const composition = document.documentElement;
const desktopPointer = matchMedia('(any-pointer: fine)');

function fitZoomedOutComposition() {
  // Desktop engines can expose a larger layout viewport when the page is zoomed out.
  // Both axes must exceed the browser window. Resize and pinch zoom keep the fluid layout.
  const windowWidth = window.outerWidth;
  const isDesktop = desktopPointer.matches || navigator.maxTouchPoints === 0;
  const isZoomedOut = isDesktop && windowWidth >= 1024 && window.outerHeight > 0
    && window.innerWidth > windowWidth * 1.03 && window.innerHeight > window.outerHeight
    && (window.visualViewport?.scale ?? 1) === 1;
  if (isZoomedOut) {
    composition.style.setProperty('--zoom-out-inline-size', `${windowWidth}px`);
  } else {
    composition.style.removeProperty('--zoom-out-inline-size');
  }
}
fitZoomedOutComposition();
window.addEventListener('resize', fitZoomedOutComposition, { passive: true });

const heroPicture = document.querySelector('.hero-media img');
const heroLinks = document.querySelector('.hero-models');
const modelLinks = [...heroLinks.querySelectorAll('.hero-model')];

// Positions below the hearths in the three original, art-directed crops.
const photoAnchors = {
  desktop: { lanterna: [.377, .884], luna: [.650, .884] },
  tablet: { lanterna: [.313, .886], luna: [.727, .886] },
  mobile: { lanterna: [.244, .880], luna: [.772, .880] },
};

function alignHeroLinks() {
  const { naturalWidth, naturalHeight } = heroPicture;
  if (!naturalWidth || !naturalHeight) return;
  const frame = heroPicture.getBoundingClientRect();
  const overlay = heroLinks.getBoundingClientRect();
  if (!frame.width || !frame.height) return;

  const crop = heroPicture.currentSrc.match(/-(tablet|mobile)-/)?.[1] ?? 'desktop';
  const style = getComputedStyle(heroPicture);
  const coverScale = Math.max(frame.width / naturalWidth, frame.height / naturalHeight);
  const paintedWidth = style.objectFit === 'cover' ? naturalWidth * coverScale : frame.width;
  const paintedHeight = style.objectFit === 'cover' ? naturalHeight * coverScale : frame.height;
  const [positionX, positionY] = style.objectPosition.split(' ').map(value => parseFloat(value) / 100);
  const offsetX = frame.left - overlay.left + (frame.width - paintedWidth) * positionX;
  const offsetY = frame.top - overlay.top + (frame.height - paintedHeight) * positionY;

  for (const link of modelLinks) {
    const [x, y] = photoAnchors[crop][link.hash.slice(1)];
    const { width, height } = link.getBoundingClientRect();
    const halfWidth = width / 2;
    const halfHeight = height / 2;
    const maxY = frame.bottom - overlay.top - halfHeight - 8;
    const linkX = Math.max(halfWidth + 8, Math.min(overlay.width - halfWidth - 8, offsetX + x * paintedWidth));
    const linkY = Math.max(frame.top - overlay.top + halfHeight, Math.min(maxY, offsetY + y * paintedHeight));
    link.style.setProperty('--hero-anchor-x', `${linkX}px`);
    link.style.setProperty('--hero-anchor-y', `${linkY}px`);
  }
  heroLinks.dataset.photoAnchors = crop;
}

let heroFrame = 0;
function scheduleHeroAlignment() {
  cancelAnimationFrame(heroFrame);
  heroFrame = requestAnimationFrame(alignHeroLinks);
}
new ResizeObserver(scheduleHeroAlignment).observe(heroPicture);
heroPicture.addEventListener('load', scheduleHeroAlignment);
document.fonts.ready.then(scheduleHeroAlignment);
scheduleHeroAlignment();

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
if (!reducedMotion.matches && 'IntersectionObserver' in window) {
  const reveal = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      target.dataset.signatureIn = target.matches('.about-image,.gallery-slides') ? 'photo' : 'copy';
      reveal.unobserve(target);
    }
  }, { threshold: .12 });
  for (const chapter of document.querySelectorAll('.about-image,.about-copy,.gallery-slides,.product-copy,.contact-grid')) {
    reveal.observe(chapter);
  }
}
for (const gallery of document.querySelectorAll('[data-gallery]')) {
  const rail = gallery.querySelector('.gallery-slides');
  const slides = [...rail.children];
  const controls = gallery.querySelector('.gallery-controls');
  const count = controls.querySelector('[data-count]');
  const buttons = [...controls.querySelectorAll('[data-move]')];
  if (slides.length < 2) continue;
  let index = 0;
  let isNear = false;
  function loadPhoto(frame) {
    const template = slides[frame]?.querySelector('[data-gallery-picture]');
    if (!template) return;
    const picture = template.content.cloneNode(true);
    picture.querySelector('img').loading = 'eager';
    template.replaceWith(picture);
  }
  function warmNearby() {
    if (!isNear) return;
    loadPhoto(index);
    loadPhoto(index + 1);
  }
  function update() {
    const size = rail.clientWidth;
    if (!size) return;
    const next = Math.min(slides.length - 1, Math.max(0, Math.round(rail.scrollLeft / size)));
    if (next !== index) {
      index = next;
      count.textContent = `${index + 1} / ${slides.length}`;
      warmNearby();
    }
    buttons[0].setAttribute('aria-disabled', String(index === 0));
    buttons[1].setAttribute('aria-disabled', String(index === slides.length - 1));
  }
  function move(to) {
    const next = Math.min(slides.length - 1, Math.max(0, to));
    loadPhoto(next);
    rail.scrollTo({ left: rail.clientWidth * next, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  }
  for (const control of buttons) {
    control.addEventListener('click', () => {
      if (control.getAttribute('aria-disabled') !== 'true') move(index + Number(control.dataset.move));
    });
  }
  rail.addEventListener('scroll', update, { passive: true });
  rail.addEventListener('keydown', (event) => {
    const target = ({ ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: slides.length - 1 })[event.key];
    if (target === undefined) return;
    event.preventDefault();
    move(target);
  });
  new ResizeObserver(() => {
    rail.scrollTo({ left: rail.clientWidth * index, behavior: 'instant' });
    update();
  }).observe(rail);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      isNear = entry.isIntersecting;
      warmNearby();
    }, { rootMargin: '120px' }).observe(rail);
  } else {
    isNear = true;
    warmNearby();
  }
  controls.hidden = false;
  gallery.dataset.enhanced = '';
  update();
}

const menu = document.querySelector('.site-menu');
menu.addEventListener('click', (event) => {
  const link = event.target.closest('a');
  if (!link) return;
  const section = document.getElementById(link.hash.slice(1));
  if (section) {
    section.tabIndex = -1;
    section.focus({ preventScroll: true });
  }
  menu.open = false;
});
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !menu.open) return;
  menu.open = false;
  menu.querySelector('summary').focus();
});
document.addEventListener('pointerdown', (event) => {
  if (menu.open && !menu.contains(event.target)) menu.open = false;
});

const dialog = document.getElementById('inquiry');
const heading = document.getElementById('inquiry-title');
const close = dialog.querySelector('[data-close]');
const contactStatus = dialog.querySelector('[data-contact-status]');
const alternatives = dialog.querySelector('[data-contact-alternatives]');
const forms = [...dialog.querySelectorAll('[data-contact-form]')];
const endpoint = '/api/essential/contact';
const unavailable = 'Отправка через сайт пока недоступна.';
const errors = {
  invalid: 'Проверьте заполненные поля и отметьте согласие.',
  origin: unavailable,
  unavailable,
  wait: 'Попробуйте отправить ещё раз через секунду.',
  rate_limit: 'Слишком много попыток отправки. Попробуйте позже.',
  duplicate: 'Эта попытка уже обработана. Если вы не видите подтверждения, напишите нам напрямую.',
  delivery_failed: 'Не удалось подтвердить отправку заявки. Попробуйте ещё раз или напишите нам напрямую.',
};
let selectedModel = '';
let current;

for (const link of document.querySelectorAll('[data-model]')) {
  link.addEventListener('click', () => { selectedModel = link.dataset.model; });
}

function announce(message, directContacts = false) {
  contactStatus.textContent = message;
  alternatives.hidden = !directContacts;
}

async function prepare(state, readyMessage = '') {
  state.fields.disabled = true;
  if (!dialog.dataset.consentVersion) {
    announce(unavailable, true);
    return;
  }
  announce('Проверяем, можно ли отправить заявку…');
  try {
    const response = await fetch(endpoint + '/token', {
      credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(5000),
    });
    const data = await response.json();
    if (current !== state) return;
    if (!response.ok || !data.token || data.consentVersion !== dialog.dataset.consentVersion) {
      announce(errors[data.error] ?? unavailable, true);
      return;
    }
    state.token = data.token;
    state.fields.disabled = false;
    announce(readyMessage);
  } catch {
    if (current === state) announce(unavailable, true);
  }
}

for (const trigger of document.querySelectorAll('[data-contact-mode]')) {
  trigger.addEventListener('click', () => {
    if (dialog.open) return;
    const form = forms.find(form => form.dataset.contactForm === trigger.dataset.contactMode);
    for (const option of forms) option.hidden = option !== form;
    form.reset();
    heading.textContent = form.dataset.title;
    current = { form, trigger, fields: form.querySelector('fieldset') };
    dialog.showModal();
    void prepare(current);
  });
  trigger.disabled = false;
}

close.addEventListener('click', () => dialog.close());
dialog.addEventListener('cancel', (event) => {
  if (current?.sending) event.preventDefault();
});
dialog.addEventListener('close', () => {
  if (dialog.open) return;
  current?.form.reset();
  const active = document.activeElement;
  if (!active || active === document.body || dialog.contains(active)) {
    current?.trigger.focus({ preventScroll: true });
  }
  current = undefined;
});

for (const form of forms) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const state = current;
    if (state?.form !== form || !state.token || state.sending) return;
    const fields = Object.fromEntries(new FormData(form));
    fields.consent = fields.consent === 'on';
    const body = JSON.stringify({ ...fields, kind: form.dataset.contactForm, model: selectedModel, token: state.token });
    state.sending = true;
    state.fields.disabled = close.disabled = true;
    announce('Отправляем…');
    try {
      const response = await fetch(endpoint, {
        method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body, signal: AbortSignal.timeout(12000),
      });
      const result = await response.json();
      if (response.status === 201 && result.ok === true) {
        form.reset();
        form.hidden = true;
        state.token = undefined;
        announce('Заявка отправлена.');
      } else if (result.error === 'expired') {
        state.token = undefined;
        await prepare(state, 'Форма обновлена. Нажмите кнопку отправки ещё раз.');
      } else {
        announce(errors[result.error] ?? errors.delivery_failed, true);
      }
    } catch {
      announce(errors.delivery_failed, true);
    } finally {
      state.sending = close.disabled = false;
      state.fields.disabled = !state.token;
    }
  });
}
