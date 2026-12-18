import app from './application.js'
import { connectToDatabase, closeDatabase } from './db/config.js'

const port = 3000

try {
  await connectToDatabase()
  console.log('MongoDB ligado à base project')

  const server = app.listen(port, 'localhost', () => {
    console.log(`Servidor disponível em http://localhost:${port}`)
  })

  server.on('error', async (error) => {
    console.error('Não foi possível iniciar o servidor HTTP:', error.message)
    await closeDatabase()
    process.exitCode = 1
  })
} catch (error) {
  console.error('Não foi possível ligar ao MongoDB:', error.message)
  process.exitCode = 1
}
