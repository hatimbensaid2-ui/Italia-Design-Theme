/* ============================================================
   ITALIA DESIGN — THEME JS
   ============================================================ */

'use strict';

/* ---- Header heights + scroll state ---- */
(function () {
  const siteTop = document.querySelector('.site-top');
  const header = document.querySelector('.site-header');
  if (!siteTop || !header) return;

  const root = document.documentElement;
  const announcement = document.querySelector('.announcement-bar');
  const measure = () => {
    root.style.setProperty('--site-top-h', siteTop.offsetHeight + 'px');
    root.style.setProperty('--header-h', header.offsetHeight + 'px');
    root.style.setProperty('--announcement-h', (announcement ? announcement.offsetHeight : 0) + 'px');
  };
  measure();
  window.addEventListener('resize', measure, { passive: true });
  window.addEventListener('load', measure);

  const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 10);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
})();

/* ---- Mobile Menu ---- */
(function () {
  const btn = document.querySelector('.mobile-menu-btn');
  const menu = document.querySelector('.mobile-menu');
  const overlay = document.querySelector('.mobile-menu-overlay');
  const closeBtn = document.querySelector('.mobile-menu-close');
  if (!btn || !menu) return;

  function openMenu() {
    menu.classList.add('open');
    overlay && overlay.classList.add('open');
    document.body.style.overflow = 'hidden';
  }
  function closeMenu() {
    menu.classList.remove('open');
    overlay && overlay.classList.remove('open');
    document.body.style.overflow = '';
  }

  btn.addEventListener('click', openMenu);
  closeBtn && closeBtn.addEventListener('click', closeMenu);
  overlay && overlay.addEventListener('click', closeMenu);

  // Collapsible sub-menus — expand only when the parent is tapped
  menu.querySelectorAll('.mobile-menu-toggle').forEach(function (toggle) {
    toggle.addEventListener('click', function () {
      var item = toggle.closest('.mobile-menu-item--has-sub');
      var isOpen = item.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });
  });
})();

/* ---- Cart Drawer ---- */
window.CartDrawer = (function () {
  const drawer = document.querySelector('.cart-drawer');
  const overlay = document.querySelector('.cart-drawer__overlay');
  const closeBtn = drawer && drawer.querySelector('.cart-drawer__close');
  const bodyEl = drawer && drawer.querySelector('.cart-drawer__body');
  const countEl = drawer && drawer.querySelector('.cart-drawer__count');
  const subtotalEl = drawer && drawer.querySelector('.cart-subtotal__value');

  const cartTriggers = document.querySelectorAll('[data-cart-open]');
  cartTriggers.forEach(t => t.addEventListener('click', open));

  function open() {
    if (!drawer) return;
    drawer.classList.add('open');
    overlay && overlay.classList.add('open');
    document.body.style.overflow = 'hidden';
    refresh();
  }

  function close() {
    if (!drawer) return;
    drawer.classList.remove('open');
    overlay && overlay.classList.remove('open');
    document.body.style.overflow = '';
  }

  closeBtn && closeBtn.addEventListener('click', close);
  overlay && overlay.addEventListener('click', close);

  async function refresh() {
    try {
      const res = await fetch('/cart.js');
      const cart = await res.json();
      renderCart(cart);
    } catch (e) { console.error('Cart refresh failed', e); }
  }

  function renderCart(cart) {
    if (!drawer) return;
    updateCountBadge(cart.item_count);
    if (countEl) countEl.textContent = `(${cart.item_count})`;
    if (subtotalEl) subtotalEl.textContent = formatMoney(cart.total_price);

    if (!bodyEl) return;

    if (cart.item_count === 0) {
      bodyEl.innerHTML = `
        <div class="cart-drawer__empty">
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 7H4l1-7zM10 14a2 2 0 104 0"/></svg>
          <p>Votre panier est vide</p>
          <button class="btn btn--outline btn--small" onclick="CartDrawer.close()">Continuer mes achats</button>
        </div>`;
      return;
    }

    bodyEl.innerHTML = cart.items.map(item => `
      <div class="cart-item" data-key="${item.key}">
        <a href="${item.url}" class="cart-item__image">
          <img src="${item.image}" alt="${item.product_title}" loading="lazy">
        </a>
        <div class="cart-item__info">
          <div class="cart-item__top">
            <a href="${item.url}" class="cart-item__title">${item.product_title}</a>
            <span class="cart-item__price">${formatMoney(item.final_line_price)}</span>
          </div>
          ${item.variant_title ? `<div class="cart-item__variant">${item.variant_title}</div>` : ''}
          <div class="cart-item__row">
            <div class="cart-item__qty">
              <button class="cart-item__qty-btn" data-action="decrease" data-key="${item.key}" data-qty="${item.quantity - 1}">−</button>
              <input class="cart-item__qty-input" type="number" min="0" value="${item.quantity}" data-key="${item.key}" readonly>
              <button class="cart-item__qty-btn" data-action="increase" data-key="${item.key}" data-qty="${item.quantity + 1}">+</button>
            </div>
            <button class="cart-item__remove" data-key="${item.key}" data-qty="0" aria-label="Retirer">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" d="M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3"/></svg>
              <span>Retirer</span>
            </button>
          </div>
        </div>
      </div>`).join('');

    bodyEl.querySelectorAll('[data-key]').forEach(el => {
      const key = el.dataset.key;
      const qty = parseInt(el.dataset.qty ?? -1);
      if (qty >= 0) {
        el.addEventListener('click', async () => {
          await updateItem(key, qty);
        });
      }
    });
  }

  async function updateItem(key, quantity) {
    try {
      const res = await fetch('/cart/change.js', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ id: key, quantity })
      });
      const cart = await res.json();
      renderCart(cart);
    } catch (e) { console.error('Cart update failed', e); }
  }

  async function addItem(variantId, quantity = 1, properties = {}) {
    try {
      const res = await fetch('/cart/add.js', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ id: variantId, quantity, properties })
      });
      if (!res.ok) throw new Error('Add to cart failed');
      await refresh();
      open();
      Toast.show('Article ajouté au panier !', 'success');
    } catch (e) {
      Toast.show('Erreur lors de l\'ajout au panier', 'error');
    }
  }

  function updateCountBadge(count) {
    document.querySelectorAll('.cart-count').forEach(el => {
      el.textContent = count;
      el.style.display = count > 0 ? 'flex' : 'none';
    });
  }

  function formatMoney(cents) {
    return (cents / 100).toLocaleString('fr-MA', { style: 'currency', currency: 'MAD', minimumFractionDigits: 2 });
  }

  return { open, close, refresh, addItem };
})();

/* ---- Search Overlay ---- */
(function () {
  const overlay = document.querySelector('.search-overlay');
  const closeBtn = overlay && overlay.querySelector('.search-overlay__close');
  const triggers = document.querySelectorAll('[data-search-open]');
  const input = overlay && overlay.querySelector('.search-overlay__input');

  triggers.forEach(t => t.addEventListener('click', () => {
    if (!overlay) return;
    overlay.classList.add('open');
    document.body.style.overflow = 'hidden';
    input && setTimeout(() => input.focus(), 100);
  }));

  function close() {
    if (!overlay) return;
    overlay.classList.remove('open');
    document.body.style.overflow = '';
  }

  closeBtn && closeBtn.addEventListener('click', close);
  overlay && overlay.addEventListener('click', e => {
    if (e.target === overlay) close();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') close();
  });
})();

/* ---- Toast ---- */
window.Toast = (function () {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  function show(message, type = '') {
    const toast = document.createElement('div');
    toast.className = `toast ${type ? 'toast--' + type : ''}`;
    toast.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" width="18" height="18">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="${type === 'success' ? 'M5 13l4 4L19 7' : type === 'error' ? 'M6 18L18 6M6 6l12 12' : 'M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z'}"/>
      </svg>
      <span>${message}</span>`;
    container.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('show'));
    setTimeout(() => {
      toast.classList.remove('show');
      toast.addEventListener('transitionend', () => toast.remove());
    }, 3500);
  }

  return { show };
})();

/* ---- Add to Cart Form ---- */
document.addEventListener('submit', async function (e) {
  if (!e.target.matches('.product-add-form')) return;
  e.preventDefault();

  const form = e.target;
  const btn = form.querySelector('[type="submit"]');
  const variantId = form.querySelector('[name="id"]')?.value;
  const qty = parseInt(form.querySelector('[name="quantity"]')?.value || '1');

  if (!variantId) return;

  btn.classList.add('loading');
  btn.disabled = true;

  await CartDrawer.addItem(variantId, qty);

  btn.classList.remove('loading');
  btn.disabled = false;
});

/* ---- Quantity Buttons (product page) ---- */
document.addEventListener('click', function (e) {
  if (e.target.matches('.product-qty__btn')) {
    const input = e.target.parentElement.querySelector('.product-qty__input');
    if (!input) return;
    let val = parseInt(input.value) || 1;
    const txt = e.target.textContent.trim();
    if (txt === '+') val = Math.min(val + 1, 99);
    if (txt === '−') val = Math.max(val - 1, 1);
    input.value = val;
  }
});

/* ---- Footer collapsible tabs (mobile only) ---- */
document.addEventListener('click', function (e) {
  const title = e.target.closest('.footer-col--toggle .footer-col__title');
  if (!title) return;
  if (window.matchMedia('(min-width: 681px)').matches) return; // desktop: always open
  title.parentElement.classList.toggle('is-open');
});

/* ---- Accordion ---- */
document.addEventListener('click', function (e) {
  const trigger = e.target.closest('.accordion-trigger');
  if (!trigger) return;
  const isOpen = trigger.classList.contains('open');
  const parent = trigger.closest('.product-accordion') || document.body;
  parent.querySelectorAll('.accordion-trigger').forEach(t => {
    t.classList.remove('open');
    const c = t.nextElementSibling;
    c && c.classList.remove('open');
  });
  if (!isOpen) {
    trigger.classList.add('open');
    const content = trigger.nextElementSibling;
    content && content.classList.add('open');
  }
});

/* ---- Product Gallery (swipe track + thumbnails) ---- */
(function () {
  const track = document.getElementById('product-gallery-track');
  if (!track) return;
  const thumbs = Array.from(track.closest('.product-gallery').querySelectorAll('.product-gallery__thumb'));
  const slides = Array.from(track.querySelectorAll('.product-gallery__slide'));
  const dots = Array.from(document.querySelectorAll('.product-gallery__dot'));
  const counter = document.getElementById('product-gallery-counter');
  const total = slides.length;

  function setActive(index) {
    thumbs.forEach((thumb, i) => thumb.classList.toggle('active', i === index));
    dots.forEach((dot, i) => dot.classList.toggle('active', i === index));
    if (counter && index >= 0) counter.textContent = (index + 1) + ' / ' + total;
  }

  function slideLeft(slide) {
    return slide.offsetLeft - slides[0].offsetLeft;
  }

  function showSlide(index, behavior) {
    const slide = slides[index];
    if (!slide) return;
    track.scrollTo({ left: slideLeft(slide), behavior: behavior || 'smooth' });
    setActive(index);
  }

  thumbs.forEach(thumb => {
    thumb.addEventListener('click', () => showSlide(parseInt(thumb.dataset.index, 10) || 0, 'smooth'));
  });

  // Click a dot → scroll the track to that image
  dots.forEach(dot => {
    dot.addEventListener('click', () => showSlide(parseInt(dot.dataset.index, 10) || 0, 'smooth'));
  });

  // Variant change → jump to that variant's image
  track.addEventListener('variant:image-change', ({ detail: imageId }) => {
    const index = slides.findIndex(slide => slide.dataset.imageId === imageId);
    if (index >= 0) showSlide(index, 'auto');
  });

  let raf;
  track.addEventListener('scroll', () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const scrollLeft = track.scrollLeft;
      const index = slides.reduce((nearest, slide, i) => {
        const distance = Math.abs(slideLeft(slide) - scrollLeft);
        const nearestDistance = Math.abs(slideLeft(slides[nearest]) - scrollLeft);
        return distance < nearestDistance ? i : nearest;
      }, 0);
      setActive(index);
    });
  }, { passive: true });

  setActive(0);
})();

/* ---- Reveal on scroll ---- */
(function () {
  const els = document.querySelectorAll('.reveal');
  if (!els.length) return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1 });
  els.forEach(el => io.observe(el));
})();

/* ---- Variant selector (swatches + dropdowns) ---- */
(function () {
  const options = Array.from(document.querySelectorAll('.product-option'));
  if (!options.length) return;

  // Swatch buttons
  document.querySelectorAll('.variant-swatch').forEach(swatch => {
    swatch.addEventListener('click', () => {
      const group = swatch.closest('.variant-swatches');
      group.querySelectorAll('.variant-swatch').forEach(s => s.classList.remove('active'));
      swatch.classList.add('active');
      const selectedEl = swatch.closest('.product-option')?.querySelector('.product-option__selected');
      if (selectedEl) selectedEl.textContent = swatch.dataset.value;
      updateSelectedVariant(swatch.closest('.product-page'));
    });
  });

  // Dropdown selects
  document.querySelectorAll('.product-select__input').forEach(sel => {
    sel.addEventListener('change', () => {
      const selectedEl = sel.closest('.product-option')?.querySelector('.product-option__selected');
      if (selectedEl) selectedEl.textContent = sel.value;
      updateSelectedVariant(sel.closest('.product-page'));
    });
  });

  function updateSelectedVariant(productPage) {
    if (!productPage) return;
    // Collect one value per option, in DOM (option) order — supports swatches and dropdowns
    const selectedValues = Array.from(productPage.querySelectorAll('.product-option'), opt => {
      const active = opt.querySelector('.variant-swatch.active');
      if (active) return active.dataset.value;
      const sel = opt.querySelector('.product-select__input');
      if (sel) return sel.value;
      return null;
    }).filter(v => v !== null);

    const variants = window.productVariants;
    if (!variants) return;

    const match = variants.find(v => {
      const opts = [v.option1, v.option2, v.option3].filter(Boolean);
      return selectedValues.length === opts.length && selectedValues.every((val, i) => opts[i] === val);
    });

    if (match) {
      const idInput = productPage.querySelector('.product-add-form input[name="id"]');
      if (idInput) idInput.value = match.id;

      // Update every price label (main + sticky bar)
      document.querySelectorAll('.product-info__price').forEach(el => {
        el.textContent = formatMoney(match.price);
      });

      // Update both add-to-cart buttons (main + sticky)
      document.querySelectorAll('.product-add-form [type="submit"], .pdp-sticky-bar__btn').forEach(btn => {
        btn.disabled = !match.available;
        const txt = btn.querySelector('.btn-text');
        if (txt) txt.textContent = match.available ? 'Ajouter au panier' : 'Épuisé';
      });

      // Switch the gallery to this variant's image
      const imageId = match.featured_image?.id;
      if (imageId) {
        productPage.querySelector('.product-gallery__track')?.dispatchEvent(
          new CustomEvent('variant:image-change', { detail: String(imageId) })
        );
      }
    }
  }

  function formatMoney(cents) {
    return (cents / 100).toLocaleString('fr-MA', { style: 'currency', currency: 'MAD', minimumFractionDigits: 2 });
  }
})();
