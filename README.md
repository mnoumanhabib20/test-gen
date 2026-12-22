<p align="center"><img src="assets/hero.svg" alt="Clarity Test: textbook pages in, exam papers out" width="100%"></p>

# Clarity Test

An AI exam generator that runs in the browser. Upload textbook photos, PDFs or notes, choose the paper format, then export it and keep it in your Google Drive.

## Demo

<p align="center"><img src="assets/demo.svg" alt="Animated walkthrough: sign in, upload, analysis, setup, preview, save to Drive" width="100%"></p>

## Model

<p align="center"><img src="assets/model.svg" alt="Flow: sign in and upload, AI analysis, test setup, question generation, preview, export to Google Drive" width="100%"></p>

## Features

- Reads PDFs, images and text notes
- MCQs, short and long questions with your own marks and length limits
- English, Urdu and Bilingual / Roman Urdu
- Editable preview with per-question regenerate and delete
- PDF, Word and Excel export with an optional answer key
- Saved tests in Google Drive (`AI_Test_Generator_Tests`)
- API keys synced to your account, with model fallback
- Glass-style dashboard, no build step and no backend server

## Built with

HTML, CSS, JavaScript (ES modules), Firebase Auth, Cloud Firestore, Google Drive API, Gemini API, jsPDF, docx and SheetJS.

## Structure

```
index.html          Screens and layout
styles.css          Glass theme
js/config.js        Firebase and Google settings
js/auth-drive.js    Sign-in, settings sync, Drive
js/ai-analyzer.js   AI requests and fallback
js/exporters.js     PDF, Word, Excel
js/app.js           Interface logic
```

## Setup

1. Clone this repository.
2. In Firebase, add a Web app and enable Google and Email/Password sign-in.
3. Create a Firestore database and publish these rules:
   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /users/{uid} {
         allow read, write: if request.auth != null && request.auth.uid == uid;
       }
     }
   }
   ```
4. In Google Cloud, enable the Drive API and add your local address to the OAuth client's JavaScript origins.
5. Put your Firebase config and Client ID in `js/config.js`.
6. Run `npx serve`, or use VS Code Live Server.
7. Sign in and add your Gemini API key under **Settings**.

## Notes

- Check AI-generated questions and answers before giving a paper to students.
- PDF pages are images (so Urdu renders correctly), so their text is not searchable.
- A custom OpenAI-compatible API accepts images and text, not PDFs.
- Never commit a Gemini or other secret API key.

## Author

**M. Nouman Habib**
