// ============================================================
// api.js — helper compartido por todas las páginas
// Cambia API_BASE si tu backend corre en otra URL/puerto.
// ============================================================
const API_BASE = '/api';

const Sesion = {
  guardar(token, usuario) {
    localStorage.setItem('cv_token', token);
    localStorage.setItem('cv_usuario', JSON.stringify(usuario));
  },
  token() { return localStorage.getItem('cv_token'); },
  usuario() {
    const raw = localStorage.getItem('cv_usuario');
    return raw ? JSON.parse(raw) : null;
  },
  cerrar() {
    localStorage.removeItem('cv_token');
    localStorage.removeItem('cv_usuario');
    window.location.href = 'login.html';
  },
  estaLogueado() { return !!this.token(); },
  requiereRol(rolesPermitidos) {
    const u = this.usuario();
    if (!u || !rolesPermitidos.includes(u.rol)) {
      window.location.href = 'login.html';
      return null;
    }
    return u;
  },
};

// Escapa caracteres HTML para prevenir XSS al renderizar datos con innerHTML
function esc(valor) {
  return String(valor ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));
}

async function apiFetch(path, { method = 'GET', body = null, auth = false } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth) {
    const t = Sesion.token();
    if (t) headers['Authorization'] = `Bearer ${t}`;
  }
  const resp = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  let data = null;
  try { data = await resp.json(); } catch (e) { /* respuesta vacía */ }

  if (!resp.ok) {
    const msg = (data && data.error) ? data.error : `Error ${resp.status}`;
    const err = new Error(msg);
    err.status = resp.status;
    err.data = data;
    throw err;
  }
  return data;
}

// Pinta el nav según si hay sesión activa o no (usado en páginas públicas)
function pintarNavPublico() {
  const cont = document.getElementById('nav-actions');
  if (!cont) return;
  const u = Sesion.usuario();
  if (u) {
    const destino = u.rol === 'administrador' ? 'panel-admin.html'
                  : u.rol === 'director_tecnico' ? 'panel-director.html'
                  : 'panel-jugador.html';
    cont.innerHTML = `<a class="btn btn-ghost btn-sm" href="${destino}">Mi panel</a>`;
  } else {
    cont.innerHTML = `<a class="btn btn-primary btn-sm" href="login.html">Iniciar sesión</a>`;
  }
}

document.addEventListener('DOMContentLoaded', pintarNavPublico);

// ============================================================
// Animaciones compartidas
// ============================================================

// Navegación entre pestañas con animación de entrada en cada cambio
function configurarTabs() {
  document.querySelectorAll('.tab-link').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      document.querySelectorAll('.tab-link').forEach((l) => l.classList.remove('active'));
      document.querySelectorAll('.tab-view').forEach((v) => {
        v.style.display = 'none';
        v.classList.remove('tab-enter');
      });
      link.classList.add('active');
      const vista = document.getElementById(`tab-${link.dataset.tab}`);
      if (!vista) return;
      vista.style.display = 'block';
      void vista.offsetWidth;
      vista.classList.add('tab-enter');
    });
  });
}

// Onda (ripple) al hacer clic en cualquier botón
document.addEventListener('click', (e) => {
  const boton = e.target.closest('.btn');
  if (!boton || boton.disabled) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const rect = boton.getBoundingClientRect();
  const tamano = Math.max(rect.width, rect.height);
  const onda = document.createElement('span');
  onda.className = 'btn-ripple';
  onda.style.width = `${tamano}px`;
  onda.style.height = `${tamano}px`;
  onda.style.left = `${e.clientX - rect.left - tamano / 2}px`;
  onda.style.top = `${e.clientY - rect.top - tamano / 2}px`;
  boton.appendChild(onda);
  setTimeout(() => onda.remove(), 650);
});

// Aparición suave de secciones y tarjetas al hacer scroll
function prepararReveal() {
  document.documentElement.classList.add('js-reveal');
  const elementos = Array.from(document.querySelectorAll([
    '.block > .wrap',
    '.card',
    '.news-card',
    '.schedule-card',
    '.result-card',
    '.score-row',
    '.horario-row',
    '.metrica',
    '.gallery-grid .ph',
    '.auth-card',
    '.stat',
    '.carousel-card'
  ].join(',')));

  if (!('IntersectionObserver' in window)) {
    elementos.forEach((el) => { el.classList.add('reveal-target','in-view'); });
    return;
  }

  const observer = new IntersectionObserver((entradas) => {
    entradas.forEach((entrada) => {
      if (entrada.isIntersecting) {
        entrada.target.classList.add('in-view');
        observer.unobserve(entrada.target);
      }
    });
  }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });

  const visibles = new Set();
  elementos.forEach((el) => {
    if (el.dataset.revealPreparado) return;
    el.dataset.revealPreparado = '1';
    el.classList.add('reveal-target');
    const rect = el.getBoundingClientRect();
    const visible = rect.top < window.innerHeight * 0.96 && rect.bottom > 0;
    if (visible) {
      el.classList.add('in-view');
    } else {
      const idx = visibles.size;
      el.style.setProperty('--reveal-delay', Math.min((idx % 10) * 45, 280) + 'ms');
      visibles.add(el);
      observer.observe(el);
    }
  });
}

prepararReveal();
window.refrescarAnimaciones = prepararReveal;

function configurarCabecera() {
  if (document.body.classList.contains('panel-page')) return;
  const header = document.querySelector('.site-header');
  if (!header) return;

  const actualizar = () => {
    header.classList.toggle('is-scrolled', window.scrollY > 6);
  };

  actualizar();
  window.addEventListener('scroll', actualizar, { passive: true });
}

function crearBarraProgreso() {
  const barra = document.createElement('div');
  barra.className = 'scroll-progress';
  barra.setAttribute('aria-hidden', 'true');
  document.body.appendChild(barra);

  const actualizar = () => {
    const alto = document.documentElement.scrollHeight - window.innerHeight;
    const avance = alto > 0 ? Math.min(window.scrollY / alto, 1) : 0;
    barra.style.transform = `scaleX(${avance})`;
  };

  actualizar();
  window.addEventListener('scroll', actualizar, { passive: true });
  window.addEventListener('resize', actualizar);
}

function crearBotonSubir() {
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'to-top';
  boton.setAttribute('aria-label', 'Volver arriba');
  boton.title = 'Volver arriba';
  boton.innerHTML = '<span class="ball"></span>';

  boton.addEventListener('click', () => {
    const reducir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reducir ? 'auto' : 'smooth' });
  });

  document.body.appendChild(boton);

  const actualizar = () => {
    boton.classList.toggle('visible', window.scrollY > 420);
  };

  actualizar();
  window.addEventListener('scroll', actualizar, { passive: true });
}

function activarBrilloTarjetas() {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  document.addEventListener('pointermove', (e) => {
    if (!(e.target instanceof Element)) return;
    const tarjeta = e.target.closest('.card, .metrica, .score-row, .gallery-grid .ph, .auth-card');
    if (!tarjeta) return;

    const rect = tarjeta.getBoundingClientRect();
    tarjeta.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    tarjeta.style.setProperty('--my', `${e.clientY - rect.top}px`);

    if (!tarjeta.matches('.card, .metrica, .gallery-grid .ph, .auth-card')) return;
    const rx = ((e.clientY - rect.top) / rect.height - 0.5) * -7;
    const ry = ((e.clientX - rect.left) / rect.width - 0.5) * 9;
    tarjeta.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
    tarjeta.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
  }, { passive: true });

  document.addEventListener('pointerout', (e) => {
    if (!(e.target instanceof Element)) return;
    const tarjeta = e.target.closest('.card, .metrica, .gallery-grid .ph, .auth-card');
    if (!tarjeta) return;
    if (e.relatedTarget instanceof Node && tarjeta.contains(e.relatedTarget)) return;
    tarjeta.style.removeProperty('--rx');
    tarjeta.style.removeProperty('--ry');
  }, { passive: true });
}

function activarParallaxHero() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const hero = document.querySelector('.hero');
  const bola = document.querySelector('.hero-ball');
  if (!hero || !bola) return;

  const actualizar = () => {
    const avance = Math.min(window.scrollY, hero.offsetHeight);
    bola.style.setProperty('--parallax', `${avance * 0.14}px`);
  };

  actualizar();
  window.addEventListener('scroll', actualizar, { passive: true });
}

function iniciarRefinamientoVisual() {
  configurarCabecera();
  crearBarraProgreso();
  crearBotonSubir();
  activarBrilloTarjetas();
  activarParallaxHero();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', iniciarRefinamientoVisual);
} else {
  iniciarRefinamientoVisual();
}

// ============================================================
// Carruseles (hero + tarjetas)
// ============================================================
function iniciarHeroCarousel() {
  const root = document.getElementById('hero-carousel');
  if (!root || root.dataset.ready) return;
  root.dataset.ready = '1';
  root.classList.add('ready');

  const slides = Array.from(root.querySelectorAll('.hero-slide'));
  const dots = Array.from(root.querySelectorAll('.hero-dot'));
  const prev = root.querySelector('[data-carousel-prev]');
  const next = root.querySelector('[data-carousel-next]');
  const bar = document.getElementById('hero-progress-bar');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let index = 0;
  let timer = null;
  let started = null;
  const duration = 5200;

  function goTo(i, restart) {
    index = (i + slides.length) % slides.length;
    slides.forEach((s, k) => s.classList.toggle('is-active', k === index));
    dots.forEach((d, k) => {
      d.classList.toggle('is-active', k === index);
      d.setAttribute('aria-selected', k === index ? 'true' : 'false');
    });
    if (restart) start();
  }

  function stop() {
    if (timer) { clearInterval(timer); timer = null; }
    if (bar) { bar.style.transition = 'none'; bar.style.width = '0%'; }
  }

  function start() {
    stop();
    if (reduce || slides.length < 2) return;
    if (bar) {
      requestAnimationFrame(() => {
        bar.style.transition = 'none';
        bar.style.width = '0%';
        requestAnimationFrame(() => {
          bar.style.transition = `width ${duration}ms linear`;
          bar.style.width = '100%';
        });
      });
    }
    started = Date.now();
    timer = setInterval(() => goTo(index + 1, true), duration);
  }

  if (prev) prev.addEventListener('click', () => goTo(index - 1, true));
  if (next) next.addEventListener('click', () => goTo(index + 1, true));
  dots.forEach((dot) => dot.addEventListener('click', () => goTo(Number(dot.dataset.slide || 0), true)));

  root.addEventListener('mouseenter', stop);
  root.addEventListener('mouseleave', start);
  root.addEventListener('focusin', stop);
  root.addEventListener('focusout', (e) => { if (!root.contains(e.relatedTarget)) start(); });

  // swipe
  let x0 = null;
  root.addEventListener('pointerdown', (e) => { if (e.target.closest('button,a')) return; x0 = e.clientX; });
  root.addEventListener('pointerup', (e) => {
    if (x0 === null) return;
    const dx = e.clientX - x0;
    if (Math.abs(dx) > 40) goTo(index + (dx < 0 ? 1 : -1), true);
    x0 = null;
  });

  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else start(); });
  goTo(0, true);
}

function iniciarCarruselTarjetas(id) {
  const root = document.getElementById(id);
  if (!root) return;
  const track = root.querySelector('.carousel-track');
  const viewport = root.querySelector('.carousel-viewport');
  const prev = root.querySelector('[data-carousel-prev]');
  const next = root.querySelector('[data-carousel-next]');
  const dotsWrap = root.querySelector('.carousel-dots');
  if (!track || !viewport) return;

  const cards = Array.from(track.children).filter((el) => !el.classList.contains('empty-state'));
  if (cards.length === 0) { if (dotsWrap) dotsWrap.innerHTML = ''; return; }

  let index = 0;
  let timer = null;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function perView() {
    const w = root.clientWidth;
    if (w < 700) return 1.2;
    if (w < 980) return 2;
    return 3;
  }

  function maxIndex() {
    return Math.max(0, Math.ceil(cards.length - perView()));
  }

  function renderDots() {
    if (!dotsWrap) return;
    const total = maxIndex() + 1;
    dotsWrap.innerHTML = '';
    if (total <= 1) return;
    for (let i = 0; i < total; i++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'carousel-dot' + (i === index ? ' is-active' : '');
      b.setAttribute('aria-label', `Ir al grupo ${i + 1}`);
      b.addEventListener('click', () => goTo(i, true));
      dotsWrap.appendChild(b);
    }
  }

  function update() {
    const mobile = root.clientWidth < 700;
    if (mobile) {
      track.style.transform = '';
      if (prev) prev.disabled = true;
      if (next) next.disabled = true;
      return;
    }
    const cardW = cards[0].getBoundingClientRect().width;
    const gap = parseFloat(getComputedStyle(track).gap) || 20;
    const offset = index * (cardW + gap);
    track.style.transform = `translateX(-${offset}px)`;
    if (prev) prev.disabled = index <= 0;
    if (next) next.disabled = index >= maxIndex();
    if (dotsWrap) dotsWrap.querySelectorAll('.carousel-dot').forEach((d, i) => d.classList.toggle('is-active', i === index));
  }

  function goTo(i, restart) {
    index = Math.max(0, Math.min(i, maxIndex()));
    update();
    if (restart) start();
  }

  function stop() { if (timer) { clearInterval(timer); timer = null; } }
  function start() {
    stop();
    if (reduce || maxIndex() < 1 || root.clientWidth < 700) return;
    timer = setInterval(() => {
      goTo(index >= maxIndex() ? 0 : index + 1, false);
    }, 4200);
  }

  if (prev && !prev.dataset.bound) { prev.dataset.bound = '1'; prev.addEventListener('click', () => goTo(index - 1, true)); }
  if (next && !next.dataset.bound) { next.dataset.bound = '1'; next.addEventListener('click', () => goTo(index + 1, true)); }

  root.addEventListener('mouseenter', stop);
  root.addEventListener('mouseleave', start);
  root.addEventListener('focusin', stop);
  root.addEventListener('focusout', (e) => { if (!root.contains(e.relatedTarget)) start(); });

  // Recalc on resize
  let rTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(rTimer);
    rTimer = setTimeout(() => { index = Math.min(index, maxIndex()); renderDots(); update(); start(); }, 120);
  });

  renderDots();
  update();
  start();
  root.dataset.ready = '1';
}

function iniciarCarruseles() {
  iniciarHeroCarousel();
  iniciarCarruselTarjetas('noticias-carousel');
}

window.iniciarCarruseles = iniciarCarruseles;
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', iniciarCarruseles);
} else {
  iniciarCarruseles();
}
