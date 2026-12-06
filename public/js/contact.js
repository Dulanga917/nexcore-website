/**
 * Contact form → Firestore `messages` collection
 * Spam protection: honeypot field + client-side rate limiting.
 * App Check is optional (see firebase-config.js).
 */
import {
  db,
  // APP_CHECK_SITE_KEY — enable App Check in firebase-config.js when keys exist
} from './firebase-config.js';
import {
  collection,
  addDoc,
  serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

const RATE_LIMIT_MS = 60 * 1000; // 1 submission per minute per browser
const RATE_LIMIT_KEY = 'nexcore_contact_last_submit';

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
    /* ignore quota / private mode */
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

export async function handleContactSubmit(event) {
  event.preventDefault();
  const form = event.currentTarget || getFormEl();
  if (!form) return;

  const btn = form.querySelector('.submit-btn');
  setStatus('', '');

  // Honeypot: silently "succeed" for bots without writing to Firestore
  if (honeypotFilled(form)) {
    form.reset();
    setStatus('Message sent. We will get back to you soon.', 'success');
    return;
  }

  if (isRateLimited()) {
    setStatus('Please wait a minute before sending another message.', 'error');
    return;
  }

  const fields = readFields(form);

  // Minimal checks for Section 1; fuller UX validation lands in Section 2
  if (!fields.firstName || !fields.lastName || !fields.email || !fields.service || fields.brief.length < 20) {
    setStatus('Please fill required fields (project brief needs at least 20 characters).', 'error');
    return;
  }

  const previousLabel = btn ? btn.textContent : '';
  if (btn) {
    btn.disabled = true;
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
    setStatus('Message sent. We will get back to you within 24 hours.', 'success');
  } catch (err) {
    console.error('Contact submit failed:', err);
    setStatus('Could not send message. Please try again or email hello@nexcore.io.', 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = previousLabel || 'Send Message →';
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const form = getFormEl();
  if (form) {
    form.addEventListener('submit', handleContactSubmit);
  }
});
