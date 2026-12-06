/**
 * Admin panel — Google sign-in, owner-email gate, message inbox.
 * This page is intentionally unlinked from public nav/footer. Visit /admin directly.
 */
import {
  auth,
  db,
  googleProvider,
  isAdminEmail,
  ADMIN_EMAILS,
} from '../js/firebase-config.js';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  doc,
  updateDoc,
  deleteDoc,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

const els = {
  gate: document.getElementById('admin-gate'),
  panel: document.getElementById('admin-panel'),
  signInBtn: document.getElementById('admin-signin'),
  signOutBtn: document.getElementById('admin-signout'),
  gateStatus: document.getElementById('gate-status'),
  userLabel: document.getElementById('admin-user'),
  list: document.getElementById('message-list'),
  empty: document.getElementById('message-empty'),
  search: document.getElementById('message-search'),
  filter: document.getElementById('message-filter'),
};

let messagesCache = [];
let unsubscribeMessages = null;

function setGateStatus(message, type) {
  if (!els.gateStatus) return;
  els.gateStatus.textContent = message || '';
  els.gateStatus.dataset.type = type || '';
}

function showGate() {
  els.gate?.classList.remove('hidden');
  els.panel?.classList.add('hidden');
  els.signOutBtn?.classList.add('hidden');
}

function showPanel(user) {
  els.gate?.classList.add('hidden');
  els.panel?.classList.remove('hidden');
  els.signOutBtn?.classList.remove('hidden');
  if (els.userLabel) {
    els.userLabel.textContent = user.email || '';
  }
}

function formatWhen(createdAt) {
  if (!createdAt) return '—';
  const date = typeof createdAt.toDate === 'function' ? createdAt.toDate() : new Date(createdAt);
  if (Number.isNaN(date.getTime())) return '—';
  // Prefer Asia/Colombo (site owner locale); falls back gracefully if unsupported
  try {
    return new Intl.DateTimeFormat('en-LK', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Colombo',
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}

function matchesFilters(msg) {
  const term = (els.search?.value || '').trim().toLowerCase();
  const filter = els.filter?.value || 'all';

  if (filter === 'unread' && msg.read) return false;
  if (filter === 'read' && !msg.read) return false;

  if (!term) return true;
  const haystack = [
    msg.firstName,
    msg.lastName,
    msg.email,
    msg.company,
    msg.service,
    msg.brief,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return haystack.includes(term);
}

function renderMessages() {
  if (!els.list) return;
  const filtered = messagesCache.filter(matchesFilters);
  els.list.innerHTML = '';

  if (filtered.length === 0) {
    els.empty?.classList.remove('hidden');
    return;
  }
  els.empty?.classList.add('hidden');

  for (const msg of filtered) {
    const li = document.createElement('li');
    li.className = `message-item${msg.read ? '' : ' unread'}`;
    li.dataset.id = msg.id;

    const name = [msg.firstName, msg.lastName].filter(Boolean).join(' ') || 'Unknown';
    const company = msg.company ? ` · ${msg.company}` : '';
    li.innerHTML = `
      <div class="message-meta">
        <span class="from">${escapeHtml(name)}</span>
        <span class="email">${escapeHtml(msg.email || '')}${escapeHtml(company)}</span>
        <span class="service">${escapeHtml(msg.service || '')}</span>
        <span class="when" title="Asia/Colombo">${escapeHtml(formatWhen(msg.createdAt))}</span>
        ${msg.read ? '<span class="service">Read</span>' : '<span class="service">Unread</span>'}
      </div>
      <p class="message-brief">${escapeHtml(msg.brief || '')}</p>
      <div class="message-actions">
        ${msg.read
          ? `<button type="button" class="btn btn-sm btn-ghost" data-action="unread">Mark unread</button>`
          : `<button type="button" class="btn btn-sm" data-action="read">Mark read</button>`}
        <button type="button" class="btn btn-sm btn-danger" data-action="delete">Delete</button>
      </div>
    `;
    els.list.appendChild(li);
  }
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function markRead(id, read = true) {
  await updateDoc(doc(db, 'messages', id), { read: Boolean(read) });
}

async function removeMessage(id) {
  if (!confirm('Delete this message permanently?')) return;
  await deleteDoc(doc(db, 'messages', id));
}

function subscribeMessages() {
  if (unsubscribeMessages) {
    unsubscribeMessages();
    unsubscribeMessages = null;
  }

  const q = query(collection(db, 'messages'), orderBy('createdAt', 'desc'));
  unsubscribeMessages = onSnapshot(
    q,
    (snap) => {
      messagesCache = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      renderMessages();
    },
    (err) => {
      console.error(err);
      setGateStatus('Failed to load messages. Check Firestore rules and admin email allow-list.', 'error');
      showGate();
    }
  );
}

async function handleSignIn() {
  setGateStatus('Opening Google sign-in…', '');
  els.signInBtn.disabled = true;
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const email = result.user?.email;
    if (!isAdminEmail(email)) {
      await signOut(auth);
      setGateStatus(
        `Access denied. ${email || 'This account'} is not in ADMIN_EMAILS. Update firebase-config.js and firestore.rules.`,
        'error'
      );
      return;
    }
    setGateStatus('', '');
  } catch (err) {
    console.error(err);
    setGateStatus(err?.message || 'Sign-in failed.', 'error');
  } finally {
    els.signInBtn.disabled = false;
  }
}

async function handleSignOut() {
  if (unsubscribeMessages) {
    unsubscribeMessages();
    unsubscribeMessages = null;
  }
  messagesCache = [];
  await signOut(auth);
}

els.signInBtn?.addEventListener('click', handleSignIn);
els.signOutBtn?.addEventListener('click', handleSignOut);
els.search?.addEventListener('input', renderMessages);
els.filter?.addEventListener('change', renderMessages);

els.list?.addEventListener('click', async (event) => {
  const btn = event.target.closest('[data-action]');
  if (!btn) return;
  const item = btn.closest('.message-item');
  const id = item?.dataset.id;
  if (!id) return;
  try {
    if (btn.dataset.action === 'read') await markRead(id, true);
    if (btn.dataset.action === 'unread') await markRead(id, false);
    if (btn.dataset.action === 'delete') await removeMessage(id);
  } catch (err) {
    console.error(err);
    alert('Action failed. You may not have admin permission in Firestore rules.');
  }
});

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    showGate();
    setGateStatus('', '');
    return;
  }

  if (!isAdminEmail(user.email)) {
    await signOut(auth);
    showGate();
    setGateStatus('Signed-in account is not an allowed admin email.', 'error');
    return;
  }

  // Soft warning if placeholder config still present
  if (ADMIN_EMAILS.some((e) => e.includes('YOUR_ADMIN_EMAIL'))) {
    setGateStatus(
      'Warning: ADMIN_EMAILS still uses the placeholder. Set your real email in firebase-config.js and firestore.rules.',
      'error'
    );
  }

  showPanel(user);
  subscribeMessages();
});
