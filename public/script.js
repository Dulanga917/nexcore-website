/**
 * NexCore site interactions — year stamp, reveal, mobile nav, active section.
 */
document.querySelectorAll('[data-year]').forEach((el) => {
  el.textContent = String(new Date().getFullYear());
});

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (!reduceMotion) {
  const reveals = document.querySelectorAll('.reveal');
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry, i) => {
      if (entry.isIntersecting) {
        setTimeout(() => entry.target.classList.add('visible'), i * 80);
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1 });
  reveals.forEach((el) => observer.observe(el));
} else {
  document.querySelectorAll('.reveal').forEach((el) => el.classList.add('visible'));
}

const navToggle = document.getElementById('nav-toggle');
const primaryNav = document.getElementById('primary-nav');

function closeNav() {
  if (!navToggle || !primaryNav) return;
  primaryNav.classList.remove('open');
  navToggle.setAttribute('aria-expanded', 'false');
  navToggle.setAttribute('aria-label', 'Open menu');
}

navToggle?.addEventListener('click', () => {
  if (!primaryNav) return;
  const open = primaryNav.classList.toggle('open');
  navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  navToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
});
primaryNav?.querySelectorAll('a').forEach((a) => a.addEventListener('click', closeNav));

/* Must match document order so scroll-spy picks the visible section */
const sectionIds = ['services', 'process', 'work', 'team', 'testimonials', 'faq', 'contact'];
const navAnchors = Array.from(document.querySelectorAll('.nav-links a[href^="#"]'));

function updateActiveNav() {
  if (!navAnchors.length) return;
  const offset = 120;
  let current = '';
  for (const id of sectionIds) {
    const el = document.getElementById(id);
    if (!el) continue;
    if (el.getBoundingClientRect().top - offset <= 0) current = id;
  }
  navAnchors.forEach((a) => {
    a.classList.toggle('active', current !== '' && a.getAttribute('href') === `#${current}`);
  });
}

window.addEventListener('scroll', updateActiveNav, { passive: true });
updateActiveNav();
