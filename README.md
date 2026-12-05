# Deskling

Deskling is a gentle desk pet for study sessions and workdays. This release includes a website, an on-device webcam posture trial, and a Gemini desk-photo tool. The Windows installer, floating pet, voice controls, scheduled reminders, and progress tracking are part of the desktop milestone.

## Local development

Install Node.js 24 LTS and npm. From the repository in Windows PowerShell:

```powershell
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). Vite serves the site and proxies API and tracker requests to the local Node process on port 8080 by default. Use `.env` or the process environment for configuration. Restart the dev command after editing `.env`.

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Server-only key for the Gemini project. |
| `GEMINI_MODEL` | Exact Gemini 4 model ID available to that project. Use a model that accepts image input and structured text output through the Interactions API. |
| `GEMINI_LIVE_MODEL` | Optional model override for desk chat. Defaults to `gemini-4-live`. |
| `WINDOWS_INSTALLER_URL` | Optional, public HTTPS URL for the installer. Leave empty for the coming-soon state. |
| `PORT` | Runtime HTTP port, default 8080. Cloud Run supplies this automatically. |

The browser trial works with both Gemini variables empty. Desk advice then returns a configuration message after validating the upload. Never prefix the API key with `VITE_`. The top-level `.env` file is ignored by Git and excluded from the Docker build context.

### Browser trial

Choose a pet and position the camera in front of you with a clear view of your head and shoulders. Select **Start camera**, sit comfortably, and select **Calibrate**. Hold the position for about two seconds. Lean forward, sit lower with rounded shoulders, or lean to one side to see the pet’s advice in its speech bubble. It reads sustained posture nudges aloud using browser speech synthesis. Use the speaker button next to its name to mute the voice while keeping the bubble visible. **How’s my posture now?** is optional. Select **Recalibrate** if you move the camera or change seats.

Deskling compares MediaPipe landmarks with your own calibration. Forward lean uses changes in head depth and apparent shoulder width. Slouching uses a drop in head height relative to the shoulders, or upper-body compression. Side leaning uses shoulder tilt and the torso’s shift relative to the hips when visible. Include your waist if you can, and keep the camera in the same position after calibrating. The tracker pauses posture nudges when landmarks are unclear. The browser processes webcam frames locally and downloads the [MediaPipe Pose Landmarker Lite model](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task) from Google on camera start. Camera access requires HTTPS or localhost.

For an optional screen-distance estimate, use a webcam on or beside your screen. Measure the distance from your eyes to the screen, enter it in centimetres, and calibrate while facing the camera. Deskling estimates changes from the apparent distance between your eyes and can nudge when it estimates you are closer than about 50 cm. Head turns, webcam placement, and changes in camera zoom affect the estimate. The entered distance and estimates stay in the browser session. [OSHA monitor viewing-distance guidance](https://www.osha.gov/etools/computer-workstations/components/monitors/)

### Gemini Live desk chat

On **Try Deskling**, choose **Start Gemini Live**. Type a question or choose **Turn mic on**, allow microphone access, and ask out loud. Gemini replies with audio and a transcript. Choose **Turn mic off** to stop sending audio and release the microphone. **Share camera with Gemini** is a separate choice that sends up to one frame per second until you stop sharing or end the session. Both controls start off, and posture tracking processes its own camera feed on your device.

The backend issues short-lived, single-use Gemini tokens using `GEMINI_API_KEY`. The browser uses the token to connect directly to Gemini over a WebSocket. Each session ends after five minutes. Deskling keeps chat history in the page and does not save the conversation, microphone audio, or camera frames. The anonymous token endpoint has a per-instance start limit. For a wider deployment, set project usage controls or put the app behind access control. [Gemini Live ephemeral tokens](https://aistudio.google.com/docs/live-api/ephemeral-tokens)

### Desk photo advice

Choose a still JPEG, PNG, or WebP up to 5 MB and 24 megapixels. The preview is local. **Analyze photo** sends one selected photo, the selected constraints, and an optional current reading to the same-origin API. The server verifies and re-encodes the image, strips embedded metadata, and sends it inline to Gemini with interaction storage disabled. Deskling keeps the upload in request memory and does not use persistent photo storage. The tool works while the webcam is off.

`POST /api/desk-advice` accepts multipart form data with a `photo` file, an optional `constraints` JSON array of the trial’s visible options, and an optional `posture` field of `Near baseline`, `Leaning forward`, `Slouching`, or `Leaning to one side`. A successful response contains `kind` (`adjustment` or `more_context`) and `message`. Errors return JSON with an `error` string. `GET /api/config` exposes the public installer URL only.

## Production build

```powershell
npm run check
npm test
npm run build
npm start
```

Open [http://localhost:8080](http://localhost:8080). Node serves the React build, direct page URLs, tracker runtime, and API on the same origin. The server binds to `0.0.0.0` and respects `PORT`.

## Cloud Run handoff

Build this repository with its Dockerfile. The multi-stage image compiles the frontend and runs the Node server as a non-root user. For a local container run, build for Cloud Run’s Linux amd64 target:

```powershell
docker build --platform linux/amd64 -t deskling .
docker run --rm -p 8080:8080 --env-file .env deskling
```

If you skip the local environment file, omit the `--env-file .env` flag. Open [http://localhost:8080](http://localhost:8080) with the example port.

In Cloud Run, deploy the built image or use a source deployment that builds the Dockerfile. Configure `GEMINI_API_KEY` as a Secret Manager reference and set `GEMINI_MODEL` to the project’s enabled Gemini 4 model. Add `WINDOWS_INSTALLER_URL` when the installer is ready. Use Cloud Run’s HTTPS service URL for the browser trial. For a public demo, configure service access to allow the intended audience to reach both the site and the same-origin API. [Cloud Run container contract](https://docs.cloud.google.com/run/docs/container-contract)

Before the demo, open `/try` and `/download` directly on the service URL. Verify camera permission, calibration, nudging, camera stop, a successful Gemini photo request, and the intended download state.
