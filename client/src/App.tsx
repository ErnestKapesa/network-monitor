import { useEffect, useMemo, useRef, useState } from 'react'
import type { AppSettings, TestRun, TestMode, WorkerMessage, WorkerStartMessage } from './types'

type TestPhase = 'idle' | 'downloading' | 'uploading'

function App() {
  const [phase, setPhase] = useState<TestPhase>('idle')
  const [online, setOnline] = useState<boolean>(navigator.onLine)
  const [latencyMs, setLatencyMs] = useState<number | null>(null)
  const [downloadMbps, setDownloadMbps] = useState<number>(0)
  const [uploadMbps, setUploadMbps] = useState<number>(0)
  const [settings, setSettings] = useState<AppSettings>(() => {
    const raw = localStorage.getItem('settings')
    return raw ? JSON.parse(raw) as AppSettings : {
      durationSec: 5,
      concurrency: 3,
      downloadUrl: '/vite.svg',
      uploadUrl: '/upload',
    }
  })
  const [history, setHistory] = useState<TestRun[]>(() => {
    const raw = localStorage.getItem('history')
    return raw ? JSON.parse(raw) as TestRun[] : []
  })
  const workerRef = useRef<Worker | null>(null)

  useEffect(() => {
    const handleOnline = () => setOnline(true)
    const handleOffline = () => setOnline(false)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    const ping = async () => {
      const start = performance.now()
      try {
        await fetch('/ping', { method: 'GET', cache: 'no-store' })
        if (!cancelled) setLatencyMs(Math.round(performance.now() - start))
      } catch {
        if (!cancelled) setLatencyMs(null)
      }
    }
    ping()
    const id = setInterval(ping, 5000)
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [])

  const speedFormatted = (mbps: number) => mbps.toFixed(1)
  const latencyFormatted = latencyMs == null ? '—' : `${latencyMs} ms`

  const gaugeValue = useMemo(() => {
    const value = phase === 'uploading' ? uploadMbps : downloadMbps
    const capped = Math.min(value, 200)
    return capped / 200
  }, [phase, uploadMbps, downloadMbps])

  const updateSetting = <K extends keyof AppSettings>(key: K, val: AppSettings[K]) => {
    const next = { ...settings, [key]: val }
    setSettings(next)
    localStorage.setItem('settings', JSON.stringify(next))
  }

  const startWorker = (mode: TestMode) => {
    if (!workerRef.current) {
      workerRef.current = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
      workerRef.current.onmessage = (ev: MessageEvent<WorkerMessage>) => {
        if (ev.data.type === 'progress') {
          if (phase === 'downloading') setDownloadMbps(ev.data.mbps)
          if (phase === 'uploading') setUploadMbps(ev.data.mbps)
        } else if (ev.data.type === 'done') {
          const run: TestRun = {
            id: crypto.randomUUID(),
            timestamp: Date.now(),
            downloadMbpsAvg: mode === 'download' ? ev.data.averageMbps : downloadMbps,
            uploadMbpsAvg: mode === 'upload' ? ev.data.averageMbps : uploadMbps,
            latencyMsAvg: latencyMs,
            config: settings,
          }
          const next = [run, ...history].slice(0, 50)
          setHistory(next)
          localStorage.setItem('history', JSON.stringify(next))
          setPhase('idle')
        }
      }
    }

    setDownloadMbps(0)
    setUploadMbps(0)
    setPhase(mode === 'download' ? 'downloading' : 'uploading')
    const payload: WorkerStartMessage = {
      type: 'start',
      mode,
      durationSec: settings.durationSec,
      concurrency: settings.concurrency,
      url: mode === 'download' ? settings.downloadUrl : settings.uploadUrl,
    }
    workerRef.current!.postMessage(payload)
  }

  return (
    <div className="min-h-dvh bg-neutral-950 text-neutral-100 antialiased">
      <div className="mx-auto max-w-5xl px-4 py-8">
        <header className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold">Network Monitor</h1>
          <div className="flex items-center gap-3 text-sm">
            <span className={
              online ? 'inline-flex h-2 w-2 rounded-full bg-emerald-500' : 'inline-flex h-2 w-2 rounded-full bg-red-500'
            } />
            <span>{online ? 'Online' : 'Offline'}</span>
            <span className="opacity-60">RTT: {latencyFormatted}</span>
          </div>
        </header>

        <main className="mt-8 grid gap-6 md:grid-cols-[1fr_320px]">
          <section className="rounded-2xl border border-white/10 p-6 bg-gradient-to-b from-white/5 to-white/[0.03]">
            <Gauge value={gaugeValue} label={phase === 'uploading' ? 'Upload' : 'Download'} />

            <div className="mt-6 grid grid-cols-3 gap-4 text-center">
              <Stat label="Download" value={`${speedFormatted(downloadMbps)} Mbps`} />
              <Stat label="Upload" value={`${speedFormatted(uploadMbps)} Mbps`} />
              <Stat label="Latency" value={latencyFormatted} />
            </div>

            <div className="mt-6">
              <Sparkline data={history.map(h => h.downloadMbpsAvg).slice(0, 30)} />
            </div>

            <div className="mt-8 flex gap-3">
              <button onClick={() => startWorker('download')} disabled={!online || phase !== 'idle'} className="px-4 py-2 rounded-lg bg-emerald-600 disabled:opacity-50">
                Start Download
              </button>
              <button onClick={() => startWorker('upload')} disabled={!online || phase !== 'idle'} className="px-4 py-2 rounded-lg bg-sky-600 disabled:opacity-50">
                Start Upload
              </button>
            </div>
          </section>

          <aside className="rounded-2xl border border-white/10 p-6 bg-white/5">
            <h2 className="text-lg font-medium">Settings</h2>
            <div className="mt-4 space-y-3 text-sm">
              <LabeledInput label="Duration (sec)" type="number" value={settings.durationSec} onChange={(v) => updateSetting('durationSec', Number(v))} />
              <LabeledInput label="Concurrency" type="number" value={settings.concurrency} onChange={(v) => updateSetting('concurrency', Number(v))} />
              <LabeledInput label="Download URL" value={settings.downloadUrl} onChange={(v) => updateSetting('downloadUrl', String(v))} />
              <LabeledInput label="Upload URL" value={settings.uploadUrl} onChange={(v) => updateSetting('uploadUrl', String(v))} />
            </div>
            <h2 className="mt-6 text-lg font-medium">Recent</h2>
            <ul className="mt-2 space-y-2 text-sm max-h-64 overflow-auto">
              {history.length === 0 && <li className="opacity-70">No runs yet.</li>}
              {history.map(h => (
                <li key={h.id} className="flex items-center justify-between rounded-lg border border-white/10 px-3 py-2">
                  <div className="opacity-70">{new Date(h.timestamp).toLocaleTimeString()}</div>
                  <div className="tabular-nums">↓ {h.downloadMbpsAvg.toFixed(1)} / ↑ {h.uploadMbpsAvg.toFixed(1)} Mbps</div>
                </li>
              ))}
            </ul>
          </aside>
        </main>
      </div>
    </div>
  )
}

function Stat(props: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/10 p-4 bg-white/5">
      <div className="text-xs uppercase tracking-wide opacity-60">{props.label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums">{props.value}</div>
    </div>
  )
}

function Gauge({ value, label }: { value: number; label: string }) {
  const radius = 100
  const stroke = 14
  const circumference = Math.PI * radius
  const clamped = Math.max(0, Math.min(1, value))
  const dash = clamped * circumference

  return (
    <div className="flex flex-col items-center">
      <svg width={300} height={160} viewBox="0 0 300 160">
        <defs>
          <linearGradient id="g" x1="0" x2="1">
            <stop offset="0%" stopColor="#22c55e" />
            <stop offset="100%" stopColor="#06b6d4" />
          </linearGradient>
        </defs>
        <g transform="translate(30,20)">
          <path d={`M0 ${radius} A ${radius} ${radius} 0 0 1 ${radius*2} ${radius}`} stroke="rgba(255,255,255,0.1)" strokeWidth={stroke} fill="none" strokeLinecap="round" />
          <path d={`M0 ${radius} A ${radius} ${radius} 0 0 1 ${radius*2} ${radius}`} stroke="url(#g)" strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={`${dash} ${circumference}`} />
          {Array.from({ length: 11 }).map((_, i) => {
            const t = i / 10
            const angle = Math.PI * (1 - t)
            const x = radius + Math.cos(angle) * radius
            const y = radius - Math.sin(angle) * radius
            const x2 = radius + Math.cos(angle) * (radius - 10)
            const y2 = radius - Math.sin(angle) * (radius - 10)
            return <line key={i} x1={x} y1={y} x2={x2} y2={y2} stroke="rgba(255,255,255,0.2)" strokeWidth={2} />
          })}
        </g>
      </svg>
      <div className="-mt-6 text-center">
        <div className="text-sm uppercase tracking-wide opacity-60">{label}</div>
        <div className="text-5xl font-semibold tabular-nums tracking-tight">{Math.round(clamped * 200)} Mbps</div>
      </div>
    </div>
  )
}

function Sparkline({ data }: { data: number[] }) {
  const width = 600
  const height = 60
  const pad = 4
  const n = data.length
  const max = Math.max(1, ...data)
  const pts = data.map((v, i) => {
    const x = pad + (i / Math.max(1, n - 1)) * (width - pad * 2)
    const y = height - pad - (v / max) * (height - pad * 2)
    return `${x},${y}`
  }).join(' ')
  return (
    <div className="rounded-lg border border-white/10 bg-white/5 p-2">
      <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
        <polyline points={pts} fill="none" stroke="#22c55e" strokeWidth="2" />
      </svg>
      <div className="mt-1 text-xs opacity-60">Recent download speeds</div>
    </div>
  )}

function LabeledInput({ label, value, onChange, type = 'text' }: { label: string; value: string | number; type?: string; onChange: (v: string | number) => void }) {
  return (
    <label className="grid gap-1">
      <span className="opacity-70">{label}</span>
      <input
        className="rounded-md border border-white/10 bg-transparent px-2 py-1"
        value={value}
        onChange={(e) => onChange(type === 'number' ? Number(e.target.value) : e.target.value)}
        type={type}
      />
    </label>
  )
}

export default App
