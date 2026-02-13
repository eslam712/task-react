# Local Media Downloader (Desktop + Local Web)

Production-oriented local downloader for Windows with a React UI and Node.js local service.

## 1) Full Architecture Diagram

```mermaid
flowchart LR
    UI[React + Vite UI\nTailwind + Zustand] -->|HTTP/JSON| API[Express Local API\nlocalhost:8787]
    API --> Q[DownloadManager Service\nQueue + scheduler + retries]
    Q --> W1[Worker Thread #1]
    Q --> W2[Worker Thread #2]
    Q --> WN[Worker Thread #N]

    W1 --> DS[(Downloads Folder)]
    W2 --> DS
    WN --> DS

    API --> HS[(History Store JSON)]
    API --> PL[Plugin Layer\nDirectURL plugin]
    API --> ZIP[ZIP Export Service]

    subgraph Future SaaS Path
      API --> REST[REST-ready service contracts]
      REST --> AUTH[Auth + multi-user tenant layer]
      REST --> CLOUD[Cloud object storage + workers]
    end
```

### Key architectural traits
- **Unlimited queue depth**: in-memory queue + persisted history.
- **Parallel pipeline**: queue-level concurrency and per-file chunk concurrency.
- **Resumable**: supports range requests and append writes.
- **Plugin-ready**: source detection/metadata isolated in plugin modules.
- **Portable backend contracts**: API-first design so UI can move to cloud/SaaS later.

---

## 2) Folder Structure

```text
.
├── server/
│   ├── index.js                    # Express API and orchestration endpoints
│   ├── download-manager.js         # Queue, scheduler, worker lifecycle
│   ├── plugins/
│   │   └── direct-url.js           # Legal direct URL source plugin
│   ├── storage/
│   │   ├── history-store.js        # Persisted download history
│   │   └── download-history.json   # Runtime-generated history data
│   └── workers/
│       └── download-worker.js      # Multi-connection chunked downloader
├── downloads/                      # Download output (runtime)
├── src/
│   ├── components/
│   │   └── DownloaderDashboard.jsx # Main UI layout
│   ├── store/
│   │   └── downloadStore.js        # Zustand app state/actions
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── vite.config.js
└── package.json
```

---

## 3) Core Engine Highlights

- **Queue system**: `DownloadManager` accepts single or batch URLs and dispatches jobs based on `parallelJobs`.
- **Multi-threaded engine**: each job executes in a **Node Worker Thread**.
- **Chunked downloading**: worker probes `Accept-Ranges`, splits file into N chunks, downloads in parallel, then merges.
- **Retry/failure recovery**: chunk retries with exponential backoff.
- **Resume support**: single-stream fallback appends from existing local bytes using `Range`.
- **Metadata extraction**: `HEAD` request extracts content-type and size.
- **Batch processing**: newline/comma URL input and queue insertion.
- **Batch ZIP export**: select completed items and export as one archive.
- **Memory-safe writes**: streamed reads/writes, no whole-file buffering.

---

## 4) UI Layout

- **Top left panel**
  - URL paste area + drag/drop
  - connections selector
  - queue/metadata actions
- **Main queue section**
  - job cards with statuses
  - per-item progress bar
  - completed-item selection for ZIP
- **Right panel**
  - auto metadata summary (title, type, size, formats)
  - download history timeline
- **UX extras**
  - dark mode toggle
  - real-time polling updates

---

## 5) Build & Run Instructions (Windows-friendly)

### Prereqs
- Node.js 20+
- npm 10+

### Install
```bash
npm install
```

### Run local full stack
```bash
npm run dev
```
- UI: `http://localhost:5173`
- API: `http://localhost:8787`

### Production web build
```bash
npm run build
```

### Run API only
```bash
npm run start:api
```

### Packaging notes for desktop
- Recommended wrapper: **Tauri** or **Electron** for Windows portable `.exe` + optional installer.
- Current architecture already separates UI/API contracts to allow desktop IPC bridging.

---

## Legal Source Policy
This build only targets legal/public media workflows:
- user-owned files
- public-domain assets
- Creative Commons sources
- direct URLs
- API-backed downloadable content with allowed terms

