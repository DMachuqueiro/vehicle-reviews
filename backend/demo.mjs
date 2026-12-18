import { resolve } from 'node:path'
import { once } from 'node:events'
import { startDatabase } from './local-db.mjs'

const stop = await startDatabase(resolve('.demo-db'), 27941)
try {
  const { default: app } = await import('./application.js')
  const { connectToDatabase, closeDatabase } = await import('./db/config.js')
  try {
    await connectToDatabase()
    const server = app.listen(3000, 'localhost')
    await once(server, 'listening')
    console.log('Demo API ready at http://localhost:3000/carros')
    await new Promise(done => {
      process.once('SIGINT', done)
      process.once('SIGTERM', done)
    })
    server.close()
  } finally { await closeDatabase() }
} finally { await stop() }
