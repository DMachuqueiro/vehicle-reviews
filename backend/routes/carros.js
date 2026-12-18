import express from 'express'
import { ObjectId } from 'mongodb'
import db, { withTransaction } from '../db/config.js'
import { aggregatePage, batch, HttpError, listDocuments, objectId, positiveInteger } from '../lib/http.js'
import { carDocument, exactText, numericRange } from '../lib/validation.js'

const router = express.Router()
const collection = db.collection('carros')

function ratings() {
  return [
    { $lookup: { from: 'reviews', localField: '_id', foreignField: 'carroId', as: 'reviews' } },
    { $set: {
      averageScore: { $avg: '$reviews.score' },
      ratingsCount: { $size: '$reviews' },
      fiveStarCount: { $size: { $filter: { input: '$reviews', as: 'review', cond: { $eq: ['$$review.score', 5] } } } }
    } }
  ]
}

async function byYear(request, response, yearValue) {
  if (!/^\d{4}$/.test(yearValue) || Number(yearValue) < 1) throw new HttpError(400, 'Ano inválido; usar quatro algarismos.')
  const start = new Date(0)
  start.setUTCFullYear(Number(yearValue), 0, 1)
  const end = new Date(start)
  end.setUTCFullYear(Number(yearValue) + 1)
  response.json(await aggregatePage(collection, request.query, [
    ...ratings(), { $match: { 'reviews.data': { $gte: start, $lt: end } } },
    { $unset: 'reviews' }, { $sort: { id: 1, _id: 1 } }
  ]))
}

router.get('/', async (request, response) => {
  response.json(await listDocuments(collection, request.query, {}, { id: 1, _id: 1 }))
})

router.post('/', async (request, response) => {
  const documents = batch(request.body).map(body => ({ _id: new ObjectId(), ...carDocument(body) }))
  await withTransaction(session => collection.insertMany(documents, { session }))
  response.status(201).json({ data: Array.isArray(request.body) ? documents : documents[0] })
})

router.get('/top/:limit', async (request, response) => {
  const top = positiveInteger(request.params.limit, 'limit da rota')
  response.json(await aggregatePage(collection, request.query, [
    ...ratings(), { $match: { ratingsCount: { $gt: 0 } } }, { $unset: 'reviews' },
    { $sort: { averageScore: -1, ratingsCount: -1, _id: 1 } }, { $limit: top }
  ]))
})

router.get('/ratings/:order', async (request, response) => {
  if (!['asc', 'desc'].includes(request.params.order)) throw new HttpError(400, 'order deve ser asc ou desc.')
  response.json(await aggregatePage(collection, request.query, [
    ...ratings(), { $unset: 'reviews' },
    { $sort: { ratingsCount: request.params.order === 'asc' ? 1 : -1, _id: 1 } }
  ]))
})

router.get('/star', async (request, response) => {
  response.json(await aggregatePage(collection, request.query, [
    ...ratings(), { $match: { fiveStarCount: { $gt: 0 } } }, { $unset: 'reviews' },
    { $sort: { fiveStarCount: -1, averageScore: -1, _id: 1 } }
  ]))
})

router.get('/year/:year', (request, response) => byYear(request, response, request.params.year))

router.get('/marca/:marca', async (request, response) => {
  response.json(await listDocuments(collection, request.query, { marca: exactText(request.params.marca, 'marca') }, { id: 1, _id: 1 }))
})

router.get('/combustivel/:combustivel', async (request, response) => {
  response.json(await listDocuments(collection, request.query, { combustivel: exactText(request.params.combustivel, 'combustivel') }, { id: 1, _id: 1 }))
})

router.get('/preco', async (request, response) => {
  response.json(await listDocuments(collection, request.query, { preco_eur: numericRange(request.query) }, { preco_eur: 1, _id: 1 }))
})

router.get('/estatisticas', async (request, response) => {
  response.json(await aggregatePage(collection, request.query, [
    { $group: { _id: '$marca', totalCarros: { $sum: 1 }, precoMedio: { $avg: '$preco_eur' }, precoMinimo: { $min: '$preco_eur' }, precoMaximo: { $max: '$preco_eur' } } },
    { $project: { _id: 0, marca: '$_id', totalCarros: 1, precoMedio: 1, precoMinimo: 1, precoMaximo: 1 } },
    { $sort: { marca: 1 } }
  ]))
})

router.get('/:id', async (request, response) => {
  if (/^\d{4}$/.test(request.params.id)) return byYear(request, response, request.params.id)
  const _id = objectId(request.params.id)
  const [car] = await collection.aggregate([{ $match: { _id } }, ...ratings(), { $unset: 'reviews' }]).toArray()
  if (!car) throw new HttpError(404, 'Carro não encontrado.')
  response.json(car)
})

router.put('/:id', async (request, response) => {
  const _id = objectId(request.params.id)
  const fields = carDocument(request.body)
  const car = await collection.findOneAndUpdate({ _id }, { $set: fields }, { returnDocument: 'after' })
  if (!car) throw new HttpError(404, 'Carro não encontrado.')
  response.json(car)
})

router.delete('/:id', async (request, response) => {
  const _id = objectId(request.params.id)
  await withTransaction(async session => {
    const result = await collection.deleteOne({ _id }, { session })
    if (!result.deletedCount) throw new HttpError(404, 'Carro não encontrado.')
    await db.collection('reviews').deleteMany({ carroId: _id }, { session })
  })
  response.status(204).end()
})

export default router
