import express from 'express'
import carros from './routes/carros.js'
import users from './routes/users.js'
import { errorHandler } from './lib/http.js'

const app = express()
app.use(express.json({ limit: '1mb' }))
app.get('/', (request, response) => response.send('Backend ADAD a funcionar!'))
app.use('/carros', carros)
app.use('/users', users)
app.use((request, response) => response.status(404).json({ error: 'Rota não encontrada.' }))
app.use(errorHandler)

export default app
