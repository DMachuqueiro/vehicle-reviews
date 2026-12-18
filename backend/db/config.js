import { MongoClient } from 'mongodb'

const connectionString =
  process.env.MONGODB_URI ?? 'mongodb://localhost:27020'

export const client = new MongoClient(connectionString, {
  serverSelectionTimeoutMS: 5000
})

const db = client.db(process.env.MONGODB_DB ?? 'project')

export async function connectToDatabase() {
  try {
    await client.connect()
    await db.command({ ping: 1 })
    return db
  } catch (error) {
    await client.close()
    throw error
  }
}

export async function closeDatabase() {
  await client.close()
}

export async function withTransaction(operation) {
  return client.withSession(session => session.withTransaction(() => operation(session)))
}

export default db
