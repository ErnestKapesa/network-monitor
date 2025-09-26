import express from 'express'
import cors from 'cors'

const app = express()
app.use(cors())
app.use(express.json({ limit: '5mb' }))
app.use(express.urlencoded({ extended: false }))

app.get('/', (_req, res) => {
  res.json({ ok: true, service: 'network-monitor-backend' })
})

app.get('/ping', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  res.status(204).end()
})

app.post('/upload', (req, res) => {
  let bytes = 0
  req.on('data', (chunk) => {
    bytes += (chunk as Buffer).length
  })
  req.on('end', () => {
    res.setHeader('Cache-Control', 'no-store')
    res.status(204).end()
  })
})

const port = process.env.PORT ? Number(process.env.PORT) : 5174
app.listen(port, () => {
  console.log(`[server] listening on http://localhost:${port}`)
})

