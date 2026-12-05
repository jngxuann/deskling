# Deskling

**Good company. Better workdays.**

Deskling is a friendly desk companion that helps students and desk workers build more comfortable everyday work habits. Meet Clover, a little rabbit that brings posture awareness, personalised workspace guidance and optional voice interaction into one experience.

[Try Deskling](https://deskling-348878582920.asia-southeast1.run.app/try) · [Homepage](https://deskling-348878582920.asia-southeast1.run.app/)

Built for **JustBuildLah with Gemini 4**.

## The problem

People spend hours studying or working at desks. Generic ergonomic advice often overlooks limited space, fixed furniture and tight budgets. Even when people know what to change, it can be difficult to remember during a busy day.

Deskling combines a friendly companion with practical guidance tailored to the user's actual workspace, rather than asking them to redesign their entire desk.

## Features

- **Clover, your desk companion:** a friendly mascot that makes workspace wellness feel approachable.
- **Posture awareness:** browser-based camera tracking using MediaPipe, designed to keep posture processing on the user's device.
- **Personalised desk advice:** submit a workspace photo and constraints to receive a prioritised, actionable suggestion through Gemini.
- **Constraint-aware recommendations:** account for limitations such as existing equipment, available space and budget.
- **Voice interaction:** Gemini Live integration for optional conversations, subject to model availability and server configuration.

The Windows desktop pet and a richer daily wellness routine are part of the product direction. Desktop installer availability should be checked on the download page.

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

## Privacy and responsible use

- Camera and microphone access require user permission.
- Posture tracking is designed to run locally in the browser.
- Workspace photos submitted for advice are processed by the backend and sent to Gemini for analysis.
- Optional voice interaction uses Gemini Live when enabled.
- Deskling provides general workspace comfort guidance, not medical diagnosis or treatment.

## Future direction

- A roaming Windows desktop pet with taskbar companionship.
- Configurable posture, hydration and movement reminders.
- Morning priorities and evening reflections.
- Visual annotations and before-and-after workspace comparisons.

## Team

Built by a two-person team for JustBuildLah with Gemini 4, combining companion experience, ergonomic guidance and cloud deployment.

---

*A little company makes all the difference.*port.

In Cloud Run, deploy the built image or use a source deployment that builds the Dockerfile. Configure `GEMINI_API_KEY` as a Secret Manager reference and set `GEMINI_MODEL` to the project’s enabled Gemini 4 model. Add `WINDOWS_INSTALLER_URL` when the installer is ready. Use Cloud Run’s HTTPS service URL for the browser trial. For a public demo, configure service access to allow the intended audience to reach both the site and the same-origin API. [Cloud Run container contract](https://docs.cloud.google.com/run/docs/container-contract)

Before the demo, open `/try` and `/download` directly on the service URL. Verify camera permission, calibration, nudging, camera stop, a successful Gemini photo request, and the intended download state.
