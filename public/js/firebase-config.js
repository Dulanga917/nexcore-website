/**
 * NexCore Firebase client config
 *
 * Public web keys below are safe to ship in client code (they identify the
 * Firebase project). Security is enforced by Firestore rules + Auth, not by
 * hiding these values.
 *
 * TODO: Replace placeholder firebaseConfig values with your Firebase Console
 *       Project settings → Your apps → Web app config.
 * TODO: Set ADMIN_EMAILS to your real Google account email(s). Must match
 *       the allow-list in firestore.rules.
 *
 * App Check (reCAPTCHA v3) — optional hardening:
 *   1. Enable App Check in Firebase Console for this web app.
 *   2. Create a reCAPTCHA v3 site key.
 *   3. Set APP_CHECK_SITE_KEY below and uncomment initializeAppCheck().
 */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAuth, GoogleAuthProvider } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
// import { initializeAppCheck, ReCaptchaV3Provider } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app-check.js';

/** Owner Google account email(s) allowed into /admin. Keep in sync with firestore.rules. */
export const ADMIN_EMAILS = [
  // TODO: Replace with your real admin email(s) before go-live
  'YOUR_ADMIN_EMAIL@example.com',
];

/**
 * Firebase web app config (public).
 * Project: nexcore-website-2026 (see .firebaserc)
 */
export const firebaseConfig = {
  // Public web config from the live Firebase Hosting app (safe in client code).
  apiKey: 'AIzaSyBkVsNqzi_hhveeG4RRGpi7IwW_EwzOtew',
  authDomain: 'nexcore-website-2026.firebaseapp.com',
  projectId: 'nexcore-website-2026',
  storageBucket: 'nexcore-website-2026.firebasestorage.app',
  messagingSenderId: '30670352110',
  appId: '1:30670352110:web:a0dc9599febbe28c1c4dff',
};

/**
 * reCAPTCHA v3 site key for Firebase App Check.
 * Leave empty until keys are provisioned — honeypot + client rate limiting still apply.
 */
export const APP_CHECK_SITE_KEY = '';
// export const APP_CHECK_SITE_KEY = 'YOUR_RECAPTCHA_V3_SITE_KEY';

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();

// App Check wiring (ready when APP_CHECK_SITE_KEY is set):
// if (APP_CHECK_SITE_KEY) {
//   initializeAppCheck(app, {
//     provider: new ReCaptchaV3Provider(APP_CHECK_SITE_KEY),
//     isTokenAutoRefreshEnabled: true,
//   });
// }

export function isAdminEmail(email) {
  if (!email) return false;
  const normalized = String(email).trim().toLowerCase();
  return ADMIN_EMAILS.some((allowed) => allowed.toLowerCase() === normalized);
}
