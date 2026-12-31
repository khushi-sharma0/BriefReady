# BriefReady

Turns a messy client request into a clear, editable project brief.

**Live site:** https://brief-ready-ruddy.vercel.app  
**Demo video:** https://youtu.be/07cHiUw5d8c

## Problem
Freelancers and small teams often get vague requests by chat or email. Guessing the missing pages, features, content or deadline leads to mismatched expectations.

## Features
- Paste text, record a voice note, or upload a text or audio file (up to 5 MB)
- Points labelled **Confirmed**, **Unclear** or **Missing**, with the client's quotes
- Editable brief, checklist and prioritised client questions
- Translation, copy and PDF download
- Polite reply when a deadline cannot be met
- Google sign-in or guest mode

## Workflow
Add request → Analyse → Review labels → Edit → Send questions → Export

## Tech stack
React, TypeScript, Vite, Express, Google Gemini API, Firebase Authentication, Vercel

## Run locally
1. `npm install`
2. Create `.env` and add `GEMINI_API_KEY=your_key`
3. `npm run dev`

## Privacy and responsible design
- The Gemini key stays on the server.
- Inputs are processed by Google and may be reviewed. Do not enter private information.
- AI output can be wrong. Check the brief before sending it.

## Known limitations
- The hourly AI usage limit is held in server memory and can reset.

## Future scope
- More Indian languages and everyday slang
- Brief updates from client replies
- Brief history and team review

## AI tools used
Google AI Studio, Google Gemini API, Claude (deployment fixes and documentation)

## Team DataDivas
CodePulse India Hackathon, Round 2. **Leader:** Salomi Pereira

| Member | Leads | Supports |
|---|---|---|
| Salomi Pereira | Frontend, design | Voice input, testing, research |
| Khushi Sharma | AI (prompts, labelling, quote checks), research | Backend, documentation |
| Blyth Dsouza | Backend, documentation | AI, design, testing |
