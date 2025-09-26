import type { WorkerStartMessage, WorkerMessage } from './types'

self.onmessage = async (ev: MessageEvent<WorkerStartMessage>) => {
  const msg = ev.data
  if (msg.type !== 'start') return
  const { mode, durationSec, concurrency, url } = msg

  if (mode === 'download') {
    await runDownload(url, durationSec, concurrency)
  } else {
    await runUpload(url, durationSec, concurrency)
  }
}

async function runDownload(url: string, durationSec: number, concurrency: number) {
  const endAt = performance.now() + durationSec * 1000
  let totalBytes = 0

  const task = async () => {
    while (performance.now() < endAt) {
      const res = await fetch(`${url}?cb=${Math.random()}`, { cache: 'no-store' })
      const buf = await res.arrayBuffer()
      totalBytes += buf.byteLength
      const elapsedSec = (durationSec * 1000 - Math.max(0, endAt - performance.now())) / 1000
      if (elapsedSec > 0) {
        const mbps = (totalBytes * 8) / (elapsedSec * 1_000_000)
        postMessage({ type: 'progress', mbps } satisfies WorkerMessage)
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, task))
  const avgMbps = (totalBytes * 8) / (durationSec * 1_000_000)
  postMessage({ type: 'done', averageMbps: avgMbps } satisfies WorkerMessage)
}

async function runUpload(url: string, durationSec: number, concurrency: number) {
  const endAt = performance.now() + durationSec * 1000
  let totalBytes = 0
  const payload = new Uint8Array(256 * 1024).map(() => Math.floor(Math.random() * 256))

  const task = async () => {
    while (performance.now() < endAt) {
      await fetch(url, { method: 'POST', body: payload, cache: 'no-store' })
      totalBytes += payload.byteLength
      const elapsedSec = (durationSec * 1000 - Math.max(0, endAt - performance.now())) / 1000
      if (elapsedSec > 0) {
        const mbps = (totalBytes * 8) / (elapsedSec * 1_000_000)
        postMessage({ type: 'progress', mbps } satisfies WorkerMessage)
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, task))
  const avgMbps = (totalBytes * 8) / (durationSec * 1_000_000)
  postMessage({ type: 'done', averageMbps: avgMbps } satisfies WorkerMessage)
}

export {}

