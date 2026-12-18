import express from 'express'
import { ObjectId } from 'mongodb'
import db, { withTransaction } from '../db/config.js'
import { batch, HttpError, listDocuments, objectId } from '../lib/http.js'
import { newUser, reviewDocument, userDocument } from '../lib/validation.js'

const router = express.Router()
const collection = db.collection('users')

router.get('/', async (request, response) => {
  response.json(await listDocuments(collection, request.query))
})

router.post('/', async (request, response) => {
  const documents = batch(request.body).map(newUser)
  await withTransaction(session => collection.insertMany(documents, { session }))
  response.status(201).json({ data: Array.isArray(request.body) ? documents : documents[0] })
})

router.get('/:id', async (request, response) => {
  const _id = objectId(request.params.id)
  const user = await collection.findOne({ _id })
  if (!user) throw new HttpError(404, 'Utilizador não encontrado.')
  const top3 = await db.collection('reviews').aggregate([
    { $match: { userId: _id } }, { $sort: { score: -1, data: -1, _id: 1 } }, { $limit: 3 },
    { $lookup: { from: 'carros', localField: 'carroId', foreignField: '_id', as: 'carro' } },
    { $unwind: '$carro' }, { $project: { score: 1, data: 1, comentario: 1, carro: 1 } }
  ]).toArray()
  response.json({ ...user, top3 })
})

router.put('/:id', async (request, response) => {
  const _id = objectId(request.params.id)
  const fields = userDocument(request.body)
  const existing = await collection.findOne({ _id })
  if (!existing) throw new HttpError(404, 'Utilizador não encontrado.')
  const user = await collection.findOneAndUpdate({ _id, partitionKey: existing.partitionKey }, { $set: fields }, { returnDocument: 'after' })
  if (!user) throw new HttpError(404, 'Utilizador não encontrado.')
  response.json(user)
})

router.delete('/:id', async (request, response) => {
  const _id = objectId(request.params.id)
  await withTransaction(async session => {
    const existing = await collection.findOne({ _id }, { session })
    if (!existing) throw new HttpError(404, 'Utilizador não encontrado.')
    await collection.deleteOne({ _id, partitionKey: existing.partitionKey }, { session })
    await db.collection('reviews').deleteMany({ userId: _id }, { session })
  })
  response.status(204).end()
})

router.post('/:id/review/:dataset_id', async (request, response) => {
  const userId = objectId(request.params.id)
  const carroId = objectId(request.params.dataset_id)
  const review = { _id: new ObjectId(), userId, carroId, ...reviewDocument(request.body) }
  await withTransaction(async session => {
    if (!await collection.findOne({ _id: userId }, { session })) throw new HttpError(404, 'Utilizador não encontrado.')
    if (!await db.collection('carros').findOne({ _id: carroId }, { session })) throw new HttpError(404, 'Carro não encontrado.')
    await db.collection('reviews').insertOne(review, { session })
  })
  response.status(201).json(review)
})

export default router
