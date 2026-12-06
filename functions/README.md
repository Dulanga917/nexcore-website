# Contact email notifications

Scaffold for emailing the owner when a new Firestore `messages/{id}` document is created.

## Option A — Cloud Function + Nodemailer (committed scaffold)

Function: `notifyNewMessage` in `index.js`.

### Secrets required (never commit values)

| Secret      | Example              | Purpose                          |
|-------------|----------------------|----------------------------------|
| `SMTP_HOST` | `smtp.gmail.com`     | SMTP server                      |
| `SMTP_PORT` | `465`                | SMTP port (`465` = TLS)          |
| `SMTP_USER` | `you@gmail.com`      | SMTP username                    |
| `SMTP_PASS` | app password         | SMTP password                    |
| `MAIL_FROM` | `hello@nexcore.io`   | From header                      |
| `MAIL_TO`   | owner inbox          | Where lead notifications go      |

```bash
# From repo root (requires Firebase CLI + project access)
firebase functions:secrets:set SMTP_HOST
firebase functions:secrets:set SMTP_PORT
firebase functions:secrets:set SMTP_USER
firebase functions:secrets:set SMTP_PASS
firebase functions:secrets:set MAIL_FROM
firebase functions:secrets:set MAIL_TO

cd functions && npm install
firebase deploy --only functions
```

Also enable **Blaze** billing for Cloud Functions, and ensure Auth + Firestore are enabled.

## Option B — Trigger Email extension (no custom SMTP code)

1. Install [Trigger Email from Firestore](https://extensions.dev/extensions/firebase/firestore-send-email) on the project.
2. Configure SMTP in the extension UI (same host/user/pass/from as above).
3. Either:
   - Point the extension at collection `mail`, and add a small function that mirrors new `messages` docs into `mail` documents with `to` / `message` fields, **or**
   - Change the client to also write a `mail` doc (less ideal — prefer server-side).

Document the extension collection name + SMTP in the Firebase console; nothing secret belongs in git.

## Local note

`npm install` inside `functions/` is required before deploy. `node_modules/` is gitignored.
