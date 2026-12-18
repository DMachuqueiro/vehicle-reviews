import { act, fireEvent, render, screen } from '@testing-library/react';
import ReviewForm from './ReviewForm';

const originalFetch = global.fetch;
const carId = '6af4b0d82e7226414bb31226';
const user = { _id: '6b104fbce22e9f24bf955a42', nome: 'Rui', email: 'rui@example.com' };

function response(data, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => data };
}

function usersPage(data = [user], totalPages = 1) {
  return response({ data, pagination: { totalPages } });
}

async function selectRating() {
  fireEvent.change(await screen.findByLabelText('Utilizador'), { target: { value: user._id } });
  fireEvent.change(screen.getByLabelText('Nota'), { target: { value: '4' } });
}

beforeEach(() => { global.fetch = jest.fn(); });
afterEach(() => { global.fetch = originalFetch; });

test('envia a nota como número, inclui o comentário e entrega o carro atualizado à página', async () => {
  const onReviewed = jest.fn();
  const updatedCar = { _id: carId, averageScore: 4 };
  global.fetch.mockResolvedValueOnce(usersPage());
  global.fetch.mockResolvedValueOnce(response({}, 201));
  global.fetch.mockResolvedValueOnce(response(updatedCar));

  render(<ReviewForm carId={carId} onReviewed={onReviewed} />);
  await selectRating();
  fireEvent.change(screen.getByLabelText('Comentário (opcional)'), { target: { value: '  Gostei do carro.  ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Enviar avaliação' }));

  expect(await screen.findByText('Avaliação enviada.')).toBeInTheDocument();
  expect(JSON.parse(global.fetch.mock.calls[1][1].body)).toEqual({ score: 4, comentario: 'Gostei do carro.' });
  expect(global.fetch).toHaveBeenNthCalledWith(2, `/users/${user._id}/review/${carId}`, expect.objectContaining({ method: 'POST' }));
  expect(onReviewed).toHaveBeenCalledWith(updatedCar);
  expect(screen.getByLabelText('Comentário (opcional)')).toHaveValue('');
});

test('omite o comentário quando o campo fica vazio', async () => {
  global.fetch.mockResolvedValueOnce(usersPage());
  global.fetch.mockResolvedValueOnce(response({}, 201));
  global.fetch.mockResolvedValueOnce(response({ _id: carId, averageScore: 4 }));

  render(<ReviewForm carId={carId} onReviewed={jest.fn()} />);
  await selectRating();
  fireEvent.click(screen.getByRole('button', { name: 'Enviar avaliação' }));

  expect(await screen.findByText('Avaliação enviada.')).toBeInTheDocument();
  expect(JSON.parse(global.fetch.mock.calls[1][1].body)).toEqual({ score: 4 });
});

test('explica uma avaliação repetida sem anunciar sucesso', async () => {
  const onReviewed = jest.fn();
  global.fetch.mockResolvedValueOnce(usersPage());
  global.fetch.mockResolvedValueOnce(response({ error: 'Já existe uma avaliação deste utilizador para este carro.' }, 409));

  render(<ReviewForm carId={carId} onReviewed={onReviewed} />);
  await selectRating();
  fireEvent.click(screen.getByRole('button', { name: 'Enviar avaliação' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Já existe uma avaliação');
  expect(screen.getByLabelText('Nota')).toHaveValue('4');
  expect(onReviewed).not.toHaveBeenCalled();
  expect(screen.queryByText('Avaliação enviada.')).not.toBeInTheDocument();
});

test('permite escolher utilizadores que estão depois da primeira página da API', async () => {
  const firstPage = Array.from({ length: 20 }, (_, index) => ({ _id: `user${index}`, nome: `Pessoa ${index}`, email: `pessoa${index}@example.com` }));
  global.fetch.mockResolvedValueOnce(usersPage(firstPage, 2));
  global.fetch.mockResolvedValueOnce(usersPage([user], 2));

  render(<ReviewForm carId={carId} onReviewed={jest.fn()} />);

  expect(await screen.findByRole('option', { name: 'Rui (rui@example.com)' })).toBeInTheDocument();
  expect(screen.getAllByRole('option', { name: /Pessoa/ })).toHaveLength(20);
  expect(global.fetch).toHaveBeenNthCalledWith(2, '/users?page=2&limit=20', expect.any(Object));
});

test('explica como proceder quando ainda não existem utilizadores', async () => {
  global.fetch.mockResolvedValueOnce(usersPage([], 0));

  render(<ReviewForm carId={carId} onReviewed={jest.fn()} />);

  expect(await screen.findByText('Cria um utilizador na página Utilizadores para poderes avaliar.')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Enviar avaliação' })).not.toBeInTheDocument();
});

test('explica uma falha ao carregar os utilizadores', async () => {
  global.fetch.mockRejectedValue(new TypeError('Failed to fetch'));

  render(<ReviewForm carId={carId} onReviewed={jest.fn()} />);

  expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar os utilizadores para avaliar.');
});

test('uma falha de ligação ao enviar mantém os dados para tentar novamente', async () => {
  global.fetch.mockResolvedValueOnce(usersPage());
  global.fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));

  render(<ReviewForm carId={carId} onReviewed={jest.fn()} />);
  await selectRating();
  fireEvent.click(screen.getByRole('button', { name: 'Enviar avaliação' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível enviar a avaliação.');
  expect(screen.getByLabelText('Utilizador')).toHaveValue(user._id);
  expect(screen.getByRole('button', { name: 'Enviar avaliação' })).toBeEnabled();
});

test('se a atualização da média falhar, informa que a avaliação já ficou guardada', async () => {
  const onReviewed = jest.fn();
  global.fetch.mockResolvedValueOnce(usersPage());
  global.fetch.mockResolvedValueOnce(response({}, 201));
  global.fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));

  render(<ReviewForm carId={carId} onReviewed={onReviewed} />);
  await selectRating();
  fireEvent.click(screen.getByRole('button', { name: 'Enviar avaliação' }));

  expect(await screen.findByRole('status')).toHaveTextContent('Avaliação enviada. Atualiza a página para ver a média atualizada.');
  expect(onReviewed).not.toHaveBeenCalled();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('impede o envio enquanto falta escolher o utilizador ou a nota', async () => {
  global.fetch.mockResolvedValueOnce(usersPage());

  render(<ReviewForm carId={carId} onReviewed={jest.fn()} />);
  fireEvent.change(await screen.findByLabelText('Utilizador'), { target: { value: user._id } });

  expect(screen.getByRole('button', { name: 'Enviar avaliação' })).toBeDisabled();
  expect(global.fetch).toHaveBeenCalledTimes(1);
});

test('desativa os campos e impede pedidos repetidos durante o envio', async () => {
  let finishRequest;
  global.fetch.mockResolvedValueOnce(usersPage());
  global.fetch.mockReturnValueOnce(new Promise(resolve => { finishRequest = resolve; }));
  global.fetch.mockResolvedValueOnce(response({ _id: carId, averageScore: 4 }));

  render(<ReviewForm carId={carId} onReviewed={jest.fn()} />);
  await selectRating();
  fireEvent.click(screen.getByRole('button', { name: 'Enviar avaliação' }));

  const button = screen.getByRole('button', { name: 'A enviar...' });
  expect(button).toBeDisabled();
  expect(screen.getByLabelText('Utilizador')).toBeDisabled();
  fireEvent.click(button);
  expect(global.fetch).toHaveBeenCalledTimes(2);

  await act(async () => { finishRequest(response({}, 201)); });
  expect(await screen.findByText('Avaliação enviada.')).toBeInTheDocument();
});
