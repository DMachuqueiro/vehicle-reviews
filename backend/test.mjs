import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { startDatabase } from './local-db.mjs'

test('catalogue, review validation, aggregation and transactional deletion', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'vehicle-test-'))
  const stop = await startDatabase(dir, 27942)
  const { default: app } = await import('./application.js')
  const { closeDatabase } = await import('./db/config.js')
  const server = app.listen(0, '127.0.0.1')
  t.after(async () => {
    server.close()
    await closeDatabase()
    await stop()
  })
  await once(server, 'listening')
  async function request(path, status = 200, body, method = body ? 'POST' : 'GET') {
    const res = await fetch('http://127.0.0.1:' + server.address().port + path, {
      method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    })
    const data = status === 204 ? null : await res.json()
    assert.equal(res.status, status, path + ' ' + JSON.stringify(data))
    return data
  }
  const cars = await request('/carros?limit=10')
  assert.equal(cars.pagination.total, 30)
  assert.equal(cars.data.length, 10)
  await request('/carros?limit=21', 400)
  const car = cars.data[0]._id
  const user = (await request('/users', 201, { nome: 'Demo', email: 'demo@example.invalid' })).data
  const path = '/users/' + user._id + '/review/' + car
  await request(path, 400, { score: 6 })
  await request(path, 201, { score: 5 })
  await request(path, 409, { score: 4 })
  assert.equal((await request('/carros/' + car)).averageScore, 5)
  await request('/users/' + user._id, 204, undefined, 'DELETE')
  assert.equal((await request('/carros/' + car)).ratingsCount, 0)
})
