import { ObjectId } from 'mongodb'
import { HttpError } from './http.js'

function document(body, allowed, required) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'Enviar um objeto JSON.')
  if (Object.keys(body).some(field => !allowed.includes(field))) throw new HttpError(400, 'Campos não permitidos.')
  if (required.some(field => !Object.hasOwn(body, field))) throw new HttpError(400, 'Campos obrigatórios: ' + required.join(', ') + '.')
}

function text(value, field, maximum = 200) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maximum) throw new HttpError(400, `${field} deve ser texto não vazio, até ${maximum} caracteres.`)
  return value.trim()
}

export function carDocument(body) {
  const numbers = ['id', 'ano', 'potencia_cv', 'preco_eur']
  const strings = ['marca', 'modelo', 'combustivel', 'cor', 'caixa_velocidades']
  document(body, [...numbers, ...strings], [...numbers, ...strings])
  const result = {}
  for (const field of numbers) {
    const minimum = field === 'preco_eur' ? 0 : 1
    if (!Number.isInteger(body[field]) || body[field] < minimum || body[field] > 2147483647) throw new HttpError(400, `${field} deve ser inteiro entre ${minimum} e 2147483647.`)
    result[field] = body[field]
  }
  for (const field of strings) result[field] = text(body[field], field)
  return result
}

export function userDocument(body) {
  document(body, ['nome', 'email'], ['nome', 'email'])
  const nome = text(body.nome, 'nome')
  const email = text(body.email, 'email', 254).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Email inválido.')
  return { nome, email }
}

export function newUser(body) {
  const fields = userDocument(body)
  const _id = new ObjectId()
  return { _id, ...fields, partitionKey: parseInt(_id.toHexString().slice(-1), 16) % 2 }
}

export function reviewDocument(body) {
  document(body, ['score', 'comentario'], ['score'])
  if (!Number.isInteger(body.score) || body.score < 1 || body.score > 5) throw new HttpError(400, 'score deve ser um inteiro entre 1 e 5.')
  const result = { score: body.score, data: new Date() }
  if (Object.hasOwn(body, 'comentario')) result.comentario = text(body.comentario, 'comentario', 2000)
  return result
}

export function exactText(value, field) {
  const input = text(value, field)
  const escaped = input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp('^' + escaped + '$', 'i')
}

export function numericRange(query) {
  const result = {}
  for (const [name, operator] of [['min', '$gte'], ['max', '$lte']]) {
    const value = query[name]
    if (value !== undefined) {
      if (typeof value !== 'string' || !/^(0|[1-9]\d*)$/.test(value) || !Number.isSafeInteger(Number(value))) throw new HttpError(400, `${name} deve ser inteiro não negativo.`)
      result[operator] = Number(value)
    }
  }
  if (!Object.keys(result).length) throw new HttpError(400, 'Indicar min, max ou ambos.')
  if (result.$gte !== undefined && result.$lte !== undefined && result.$gte > result.$lte) throw new HttpError(400, 'min não pode ser superior a max.')
  return result
}
