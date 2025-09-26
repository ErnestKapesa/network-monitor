## Network Monitor (MVP)

Lightweight web app to measure connectivity, latency, and throughput. Frontend is React + TypeScript + Vite; backend is a tiny Express server for ping and upload sinks. No data leaves your browser except the test traffic you generate to your chosen endpoints.

### Features
- Connectivity status, periodic RTT ping
- Download and upload speed tests (configurable duration and concurrency)
- Clock-style speedometer and digital readouts
- Local history and settings persisted in the browser

### Getting Started
1. Install deps and run both servers:
   - Backend: `npm run dev` (in repo root) → http://localhost:5174
   - Frontend: `cd client && npm run dev` → http://localhost:5173
2. Open the frontend URL and run tests.

### Settings
- Duration (seconds)
- Concurrency (parallel requests)
- Download URL (e.g., `/vite.svg` or your CDN asset)
- Upload URL (default `/upload` on the local server)

### Privacy
- History and settings are stored in `localStorage` only.
- The app does not collect or transmit personal data.
- Throughput tests send/receive random or static bytes purely for measurement.

### Limitations
- Browser scheduling and caching can affect measurements.
- Upload accuracy benefits from a local or close server.
- For more precise results, test multiple times and consider larger payloads.

### Tech
- React + TypeScript + Vite
- Tailwind CSS (v4) utilities
- Express (ping and upload endpoints)


