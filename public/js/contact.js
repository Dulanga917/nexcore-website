/**
 * Contact form → Firestore `messages` collection
 * Validation + loading/success/error UX + honeypot + client rate limiting.
 */
import { db } from './firebase-config.js';
import {
  collection,
  addDoc,
  serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

const RATE_LIMIT_MS = 60 * 1000;
const RATE_LIMIT_KEY = 'nexcore_contact_last_submit';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BRIEF_MIN = 20;
const BRIEF_MAX = 5000;

function getFormEl() {
  return document.getElementById('contact-form');
}

function setStatus(message, type) {
  const el = document.getElementById('contact-status');
  if (!el) return;
  el.textContent = message || '';
  el.dataset.type = type || '';
  el.hidden = !message;
}

function clearFieldErrors(form) {
  form.querySelectorAll('.field-error').forEach((n) => n.remove());
  form.querySelectorAll('[aria-invalid="true"]').forEach((n) => {
    n.removeAttribute('aria-invalid');
  });
}

function showFieldError(input, message) {
  if (!input) return;
  input.setAttribute('aria-invalid', 'true');
  const err = document.createElement('span');
  err.className = 'field-error';
  err.textContent = message;
  err.id = `${input.id || input.name}-error`;
  input.setAttribute('aria-describedby', err.id);
  input.parentElement?.appendChild(err);
}

function isRateLimited() {
  try {
    const last = Number(localStorage.getItem(RATE_LIMIT_KEY) || '0');
    return Date.now() - last < RATE_LIMIT_MS;
  } catch {
    return false;
  }
}

function markSubmitted() {
  try {
    localStorage.setItem(RATE_LIMIT_KEY, String(Date.now()));
  } catch {
    /* ignore */
  }
}

function honeypotFilled(form) {
  const hp = form.querySelector('[name="website"]');
  return hp && String(hp.value || '').trim().length > 0;
}

function readFields(form) {
  const fd = new FormData(form);
  return {
    firstName: String(fd.get('firstName') || '').trim(),
    lastName: String(fd.get('lastName') || '').trim(),
    email: String(fd.get('email') || '').trim(),
    company: String(fd.get('company') || '').trim(),
    service: String(fd.get('service') || '').trim(),
    brief: String(fd.get('brief') || '').trim(),
  };
}

function validate(form, fields) {
  clearFieldErrors(form);
  let ok = true;

  if (!fields.firstName) {
    showFieldError(form.querySelector('[name="firstName"]'), 'First name is required.');
    ok = false;
  }
  if (!fields.lastName) {
    showFieldError(form.querySelector('[name="lastName"]'), 'Last name is required.');
    ok = false;
  }
  if (!fields.email) {
    showFieldError(form.querySelector('[name="email"]'), 'Email is required.');
    ok = false;
  } else if (!EMAIL_RE.test(fields.email) || fields.email.length > 254) {
    showFieldError(form.querySelector('[name="email"]'), 'Enter a valid email address.');
    ok = false;
  }
  if (!fields.service) {
    showFieldError(form.querySelector('[name="service"]'), 'Select a service.');
    ok = false;
  }
  if (!fields.brief) {
    showFieldError(form.querySelector('[name="brief"]'), 'Project brief is required.');
    ok = false;
  } else if (fields.brief.length < BRIEF_MIN) {
    showFieldError(
      form.querySelector('[name="brief"]'),
      `Please add a bit more detail (at least ${BRIEF_MIN} characters).`
    );
    ok = false;
  } else if (fields.brief.length > BRIEF_MAX) {
    showFieldError(form.querySelector('[name="brief"]'), `Keep the brief under ${BRIEF_MAX} characters.`);
    ok = false;
  }

  return ok;
}

export async function handleContactSubmit(event) {
  event.preventDefault();
  const form = event.currentTarget || getFormEl();
  if (!form) return;

  const btn = form.querySelector('.submit-btn');
  setStatus('', '');

  if (honeypotFilled(form)) {
    form.reset();
    clearFieldErrors(form);
    setStatus('Message sent. We will get back to you soon.', 'success');
    return;
  }

  if (isRateLimited()) {
    setStatus('Please wait a minute before sending another message.', 'error');
    return;
  }

  const fields = readFields(form);
  if (!validate(form, fields)) {
    setStatus('Please fix the highlighted fields and try again.', 'error');
    form.querySelector('[aria-invalid="true"]')?.focus();
    return;
  }

  const previousLabel = btn ? btn.textContent : '';
  if (btn) {
    btn.disabled = true;
    btn.setAttribute('aria-busy', 'true');
    btn.textContent = 'Sending…';
  }

  try {
    await addDoc(collection(db, 'messages'), {
      ...fields,
      createdAt: serverTimestamp(),
      read: false,
      userAgent: (navigator.userAgent || '').slice(0, 512),
    });
    markSubmitted();
    form.reset();
    clearFieldErrors(form);
    setStatus('Message sent. We will get back to you within 24 hours.', 'success');
  } catch (err) {
    console.error('Contact submit failed:', err);
    setStatus('Could not send message. Please try again or email hello@nexcore.io.', 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.removeAttribute('aria-busy');
      btn.textContent = previousLabel || 'Send Message →';
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const form = getFormEl();
  if (!form) return;
  form.addEventListener('submit', handleContactSubmit);

  // Clear field error as the user edits
  form.addEventListener('input', (e) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;
    if (!target.matches('input, textarea, select')) return;
    target.removeAttribute('aria-invalid');
    target.parentElement?.querySelector('.field-error')?.remove();
  });
});
