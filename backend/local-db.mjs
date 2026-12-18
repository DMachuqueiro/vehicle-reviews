import { spawn } from 'node:child_process'
import { mkdir, readFile } from 'node:fs/promises'
import { setTimeout as pause } from 'node:timers/promises'
import { MongoClient } from 'mongodb'

export async function startDatabase(directory, port) {
  await mkdir(directory, { recursive: true })
  const uri = 'mongodb://127.0.0.1:' + port + '/?directConnection=true'
  const child = spawn(process.env.MONGOD || 'mongod', [
    '--dbpath', directory, '--port', String(port), '--bind_ip', '127.0.0.1',
    '--replSet', 'vehicleDemo', '--logpath', directory + '/mongo.log', '--logappend'
  ], { windowsHide: true })
  let failure
  child.on('error', error => { failure = error })
  const closed = new Promise(resolve => child.once('close', resolve))
  let client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 })
  async function stop() {
    if (child.exitCode === null && child.pid) {
      try { await client.db('admin').command({ shutdown: 1, force: true, timeoutSecs: 1 }) }
      catch { /* shutdown closes the socket */ }
      if (await Promise.race([closed, pause(5000, 'timeout', { ref: false })]) === 'timeout') child.kill()
    }
    await client.close()
    await closed
  }
  try {
    for (let i = 0; i < 5; i++) {
      if (failure) throw failure
      if (child.exitCode !== null) throw Error('mongod stopped. Check ' + directory + '/mongo.log')
      try {
        const opts = await client.db('admin').command({ serverStatus: 1 })
        if (opts.pid !== child.pid) throw Error('MongoDB port already in use')
        break
      } catch (error) {
        if (error.name !== 'MongoServerSelectionError' || i === 4) throw error
        await client.close()
        client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 })
        await pause(250)
      }
    }
    const admin = client.db('admin')
    try {
      await admin.command({ replSetInitiate: {
        _id: 'vehicleDemo', members: [{ _id: 0, host: 'localhost:' + port }]
      } })
    } catch (e) { if (e.code !== 23) throw e }
    for (let i = 0; !(await admin.command({ hello: 1 })).isWritablePrimary; i++) {
      if (i === 100) throw Error('No primary elected')
      await pause(250)
    }
    const db = client.db('vehicleDemo')
    await db.collection('reviews').createIndex({ userId: 1, carroId: 1 }, { unique: true })
    await db.collection('users').createIndex({ partitionKey: 1, _id: 1 })
    if (!await db.collection('carros').countDocuments()) {
      const cars = JSON.parse(await readFile(new URL('./carros.json', import.meta.url), 'utf8'))
      await db.collection('carros').insertMany(cars)
    }
    process.env.MONGODB_URI = uri
    process.env.MONGODB_DB = 'vehicleDemo'
    return stop
  } catch (e) {
    if (child.pid && child.exitCode === null) child.kill()
    await client.close()
    throw e
  }
}
