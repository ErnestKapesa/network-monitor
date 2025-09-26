export type TestMode = 'download' | 'upload'

export type AppSettings = {
  durationSec: number
  concurrency: number
  downloadUrl: string
  uploadUrl: string
}

export type TestRun = {
  id: string
  timestamp: number
  downloadMbpsAvg: number
  uploadMbpsAvg: number
  latencyMsAvg: number | null
  config: AppSettings
}

export type WorkerStartMessage = {
  type: 'start'
  mode: TestMode
  durationSec: number
  concurrency: number
  url: string
}

export type WorkerProgressMessage = {
  type: 'progress'
  mbps: number
}

export type WorkerDoneMessage = {
  type: 'done'
  averageMbps: number
}

export type WorkerMessage = WorkerProgressMessage | WorkerDoneMessage

