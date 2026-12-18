import { ObjectId } from 'mongodb'

export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export function objectId(value) {
  if (typeof value !== 'string' || !/^[a-f0-9]{24}$/i.test(value)) throw new HttpError(400, 'ObjectId inválido; usar 24 caracteres hexadecimais.')
  return new ObjectId(value)
}

export function positiveInteger(value, name, maximum = Number.MAX_SAFE_INTEGER) {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) throw new HttpError(400, `${name} deve ser um inteiro positivo sem zeros iniciais.`)
  const parsed = Number(value)
  if (!Number.isSafeInteger(parsed) || parsed > maximum) throw new HttpError(400, `${name} está fora do intervalo suportado.`)
  return parsed
}

export function pagination(query) {
  const page = positiveInteger(query.page ?? '1', 'page')
  const limit = positiveInteger(query.limit ?? '20', 'limit', 20)
  const skip = (page - 1) * limit
  if (!Number.isSafeInteger(skip)) throw new HttpError(400, 'Deslocamento demasiado grande.')
  return { page, limit, skip }
}

export function pageResponse(data, total, page, limit) {
  return { data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } }
}

export async function listDocuments(collection, query, filter = {}, sort = { _id: 1 }) {
  const { page, limit, skip } = pagination(query)
  const total = await collection.countDocuments(filter)
  const data = await collection.find(filter).sort(sort).skip(skip).limit(limit).toArray()
  return pageResponse(data, total, page, limit)
}

export async function aggregatePage(collection, query, stages) {
  const { page, limit, skip } = pagination(query)
  const [result] = await collection.aggregate([
    ...stages,
    { $facet: { data: [{ $skip: skip }, { $limit: limit }], count: [{ $count: 'total' }] } }
  ]).toArray()
  return pageResponse(result.data, result.count[0]?.total ?? 0, page, limit)
}

export function batch(body) {
  const documents = Array.isArray(body) ? body : [body]
  if (!documents.length || documents.length > 100) throw new HttpError(400, 'Enviar entre 1 e 100 documentos.')
  return documents
}

export function errorHandler(error, request, response, next) {
  if (response.headersSent) return next(error)
  if (error.code === 11000) return response.status(409).json({ error: 'Já existe uma avaliação deste utilizador para este carro.' })
  if (error.code === 121) return response.status(400).json({ error: 'Documento rejeitado pela validação da base de dados.' })
  if (error.type === 'entity.too.large') return response.status(413).json({ error: 'O pedido excede 1 MB.' })
  if (error instanceof SyntaxError && error.status === 400) return response.status(400).json({ error: 'JSON inválido.' })
  if (error instanceof URIError) return response.status(400).json({ error: 'Codificação inválida no endereço do pedido.' })
  if (error instanceof HttpError) return response.status(error.status).json({ error: error.message })
  console.error('Erro interno:', error)
  return response.status(500).json({ error: 'Não foi possível concluir a operação.' })
}
