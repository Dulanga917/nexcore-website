/**
 * NexCore Cloud Functions — contact message email notification
 *
 * On each new Firestore `messages/{id}` document, send an email to the site owner.
 *
 * Secrets (set via Firebase / Google Cloud — do NOT commit values):
 *   SMTP_HOST       e.g. smtp.gmail.com
 *   SMTP_PORT       e.g. 465
 *   SMTP_USER       SMTP login
 *   SMTP_PASS       SMTP password / app password
 *   MAIL_FROM       From address (often same as SMTP_USER)
 *   MAIL_TO         Owner inbox that should receive leads
 *
 * Configure with Firebase params / Secret Manager, e.g.:
 *   firebase functions:secrets:set SMTP_PASS
 *   # or for emulator / legacy runtime config — see README.md
 *
 * Alternative (no custom code): install the Firebase "Trigger Email from Firestore"
 * extension and write to a `mail` collection from a thin wrapper function instead.
 * See functions/README.md for both paths.
 */
const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const { defineSecret } = require('firebase-functions/params');
const { initializeApp } = require('firebase-admin/app');
const nodemailer = require('nodemailer');

initializeApp();

const SMTP_HOST = defineSecret('SMTP_HOST');
const SMTP_PORT = defineSecret('SMTP_PORT');
const SMTP_USER = defineSecret('SMTP_USER');
const SMTP_PASS = defineSecret('SMTP_PASS');
const MAIL_FROM = defineSecret('MAIL_FROM');
const MAIL_TO = defineSecret('MAIL_TO');

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

exports.notifyNewMessage = onDocumentCreated(
  {
    document: 'messages/{messageId}',
    region: 'us-central1',
    secrets: [SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM, MAIL_TO],
  },
  async (event) => {
    const data = event.data?.data();
    if (!data) return;

    const host = SMTP_HOST.value();
    const port = Number(SMTP_PORT.value() || '465');
    const user = SMTP_USER.value();
    const pass = SMTP_PASS.value();
    const from = MAIL_FROM.value();
    const to = MAIL_TO.value();

    if (!host || !user || !pass || !from || !to) {
      console.error('SMTP secrets incomplete — skipping email send.');
      return;
    }

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });

    const name = [data.firstName, data.lastName].filter(Boolean).join(' ') || 'Unknown';
    const subject = `[NexCore] New inquiry — ${data.service || 'General'} from ${name}`;

    const text = [
      'New contact form submission',
      '',
      `Name: ${name}`,
      `Email: ${data.email || ''}`,
      `Company: ${data.company || '—'}`,
      `Service: ${data.service || '—'}`,
      '',
      'Brief:',
      data.brief || '',
      '',
      `Message ID: ${event.params.messageId}`,
      'Open /admin to manage messages.',
    ].join('\n');

    const html = `
      <h2>New contact form submission</h2>
      <p><strong>Name:</strong> ${escapeHtml(name)}<br/>
      <strong>Email:</strong> ${escapeHtml(data.email)}<br/>
      <strong>Company:</strong> ${escapeHtml(data.company || '—')}<br/>
      <strong>Service:</strong> ${escapeHtml(data.service || '—')}</p>
      <p><strong>Brief:</strong></p>
      <pre style="white-space:pre-wrap;font-family:sans-serif">${escapeHtml(data.brief || '')}</pre>
      <p style="color:#666;font-size:12px">Message ID: ${escapeHtml(event.params.messageId)} · Manage at /admin</p>
    `;

    await transporter.sendMail({ from, to, replyTo: data.email || from, subject, text, html });
  }
);
