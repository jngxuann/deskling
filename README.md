# Deskling

Deskling helps students and desk workers build more comfortable work habits. The website offers on-device posture tracking and Gemini desk advice. The Windows app adds a floating taskbar pet, local reminders, optional camera checks, and a progress dashboard.

[Try Deskling](https://deskling-348878582920.asia-southeast1.run.app/try) · [Homepage](https://deskling-348878582920.asia-southeast1.run.app/)

Built for **JustBuildLah with Gemini 4**.

## Windows desktop app

Use Node.js 24 on Windows. Install the root frontend dependencies and the separate Electron dependencies:

```powershell
npm ci
npm --prefix desktop ci
npm --prefix desktop exec -- install-electron
npm run desktop:dev
```

The first desktop build downloads and verifies the official MediaPipe pose and object models. Desktop development runs the renderer on port 5174 and opens Deskling’s main window. On the **Camera** page, select **Start posture camera**, then **Calibrate**. Posture checks keep running locally when you minimize Deskling. The pet sits just above the taskbar and shows a bubble when it has a reminder or posture nudge. Enable walking or change its display under **Pet → Taskbar pet**. The tray menu reopens Deskling, shows or hides the pet, pauses reminders, mutes voice, and quits.

### Build and install

```powershell
npm run desktop:build
npm run desktop:start
npm run desktop:package
```

The final command builds an unsigned x64 NSIS installer at `desktop/release/Deskling-Setup-0.1.2-x64.exe`. Windows may show an unsigned-publisher prompt. The installer bundles the local models and WebAssembly runtime so reminders, vision, and progress can run offline. Desktop packaging uses its own npm package and does not use the web service’s Gemini credentials.

To distribute it, upload that `.exe` as a public GitHub Release asset or to another public download host. Copy the direct HTTPS download link for the `.exe` and set it as `WINDOWS_INSTALLER_URL` in the Cloud Run web service's environment. `/download` shows **Download for Windows** when that URL is configured. Users open the downloaded installer once, then launch Deskling from the Windows Start menu. The npm commands above are for development and packaging.

### Camera checks, voice, and progress

- **Water** looks for a wrist lifting a visible cup or bottle toward the mouth, pausing, then lowering. It reports a sip-like motion and waits for **I drank water** before recording a camera-assisted result. **Log manually** records a self-reported completion.
- **Eyes** estimates when your head turns away after a screen-facing calibration. It counts only reliably away time, pauses when you turn back or tracking is unclear, and offers a separately recorded timed break without a camera.
- Windows voice is opt-in under **Audio**. Deskling uses Microsoft Zira when installed and can use another installed English female voice. Mute from the Camera page or tray to stop playback while keeping the bubble visible.
- Windows settings and progress are saved in Deskling’s local application data. The progress file contains timestamps, estimated tracking durations, and reminder results. **Clear history** removes past records and keeps current reminders pending. Camera frames and audio stay out of the history file.

To link to the separately deployed website, set your teammate’s HTTPS Deskling address in **Settings → Pet**. **Help me adjust my desk** opens the desk-photo tool in your default browser.

## Website

### The problem

People spend hours studying or working at desks. Generic ergonomic advice often overlooks limited space, fixed furniture and tight budgets. Even when people know what to change, it can be difficult to remember during a busy day.

Deskling combines a friendly companion with practical guidance tailored to the user's actual workspace, rather than asking them to redesign their entire desk.

## Features

- **Clover, your desk companion:** a friendly mascot that makes workspace wellness feel approachable.
- **Posture awareness:** browser-based camera tracking using MediaPipe, designed to keep posture processing on the user's device.
- **Personalised desk advice:** submit a workspace photo and constraints to receive a prioritised, actionable suggestion through Gemini.
- **Constraint-aware recommendations:** account for limitations such as existing equipment, available space and budget.
- **Voice interaction:** Gemini Live integration for optional conversations, subject to model availability and server configuration.

Check the [Download page](https://deskling-348878582920.asia-southeast1.run.app/download) for public Windows installer availability.

## How it works

1. Open Deskling and meet Clover.
2. Enable the camera if you want to use posture tracking.
3. Submit a workspace photo and describe any constraints when you need help adjusting your setup.
4. Receive a practical suggestion and try it using the equipment you already have.
5. Return whenever you need another check or a little company.

## Why Deskling?

Unlike a general-purpose chatbot, Deskling brings workspace-specific guidance and local posture awareness together in a companion-oriented interface. Its goal is to make small, realistic improvements part of everyday work rather than a one-off conversation.

## Technology stack

| Technology | Purpose |
| --- | --- |
| React, TypeScript and Vite | Web interface |
| Electron | Windows desktop app |
| MediaPipe Tasks Vision | On-device posture tracking |
| Google Gemini API | Multimodal workspace analysis and personalised suggestions |
| Gemini Live API | Optional voice interaction |
| Node.js and Express | Backend and API endpoints |
| Sharp | Workspace image processing |
| Docker | Container packaging |
| Google Cloud Run | Application hosting |
| Google Cloud Build | Continuous build and deployment |
| Artifact Registry | Container image storage |
| Secret Manager | Server-side API key management |

## Architecture

```mermaid
flowchart LR
    U[User] --> W[React web app]
    W --> P[Local MediaPipe posture tracking]
    P --> W
    W -->|Submitted photo and constraints| E[Express API on Cloud Run]
    E -->|Workspace analysis| G[Gemini API]
    G --> E
    E -->|Personalised advice| W
    E -->|Ephemeral token| W
    W <-->|Optional voice session| L[Gemini Live API]
    S[Secret Manager] --> E
```

## Getting started locally

### Prerequisites

- Node.js 24 or later
- npm
- Git
- A Gemini API key and access to the appropriate Gemini models
- A browser with camera and microphone support

### Installation

```bash
git clone https://github.com/jngxuann/deskling.git
cd deskling
npm ci
```

Create a `.env` file in the repository root using `.env.example` as a template.

```dotenv
GEMINI_API_KEY=your_api_key
GEMINI_MODEL=your_supported_gemini_model_id
GEMINI_LIVE_MODEL=your_supported_live_model_id
WINDOWS_INSTALLER_URL=
PORT=8080
```

Use model IDs available to your Gemini API project. Configure the installer URL only when a working Windows installer is available. Never commit `.env` or expose the API key in frontend code.

Start the development server:

```bash
npm run dev
```

Open the frontend URL printed in your terminal. On Windows PowerShell, use `npm.cmd` instead of `npm` if execution policy prevents npm scripts from running.

### Checks and production build

```bash
npm run check
npm test
npm run build
npm start
```

The production server defaults to port 8080.

## API overview

| Endpoint | Purpose |
| --- | --- |
| `POST /api/desk-advice` | Submit a workspace photo, constraints and optional posture context for personalised advice |
| `POST /api/live/token` | Request a short-lived token for Gemini Live |
| `/api/config` | Retrieve public application configuration |

## Cloud deployment

Deskling is containerised using the root `Dockerfile` and deployed to Google Cloud Run in `asia-southeast1`. Cloud Build builds the image, pushes it to Artifact Registry and updates the Cloud Run service.

The existing deployment trigger tracks `feat/desktop`. The application has also been merged into `main` for the submission. Keep the branches in sync, or deliberately update the trigger if moving production deployment to `main`.

For deployment, configure the Gemini model environment variables and map `GEMINI_API_KEY` to a Secret Manager secret. The Cloud Run runtime service account must have permission to access that secret.

Use the Cloud Run HTTPS URL for the browser trial. For a public demo, make sure the intended audience can reach the site and its same-origin API. Before the demo, open `/try` and `/download` directly on the deployed site and check camera permission, calibration, posture nudges, camera stop, Gemini photo advice, and installer availability.

## Privacy and responsible use

- Camera and microphone access require user permission.
- Posture tracking is designed to run locally in the browser.
- Workspace photos submitted for advice are processed by the backend and sent to Gemini for analysis.
- Optional voice interaction uses Gemini Live when enabled.
- Deskling provides general workspace comfort guidance, not medical diagnosis or treatment.

## Future direction

- Morning priorities and evening reflections.
- Visual annotations and before-and-after workspace comparisons.

## Team

Built by a two-person team for JustBuildLah with Gemini 4, combining companion experience, ergonomic guidance and cloud deployment.

---

*A little company makes all the difference.*
