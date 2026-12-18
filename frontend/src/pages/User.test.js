import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import User from './User';
import Users from './Users';

const originalFetch = global.fetch;
const exampleUser = { _id: '6b104fbce22e9f24bf955a41', nome: 'Ana Exemplo', email: 'ana@example.com' };

function response(data) {
  return { ok: true, status: 200, json: async () => data };
}

function renderUser(id = exampleUser._id) {
  return render(
    <MemoryRouter initialEntries={[`/user/${id}`]}>
      <Routes>
        <Route path="/user/:id" element={<User />} />
        <Route path="/users" element={<Users />} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  global.fetch = jest.fn();
  jest.spyOn(window, 'confirm').mockReturnValue(false);
});

afterEach(() => {
  global.fetch = originalFetch;
  jest.restoreAllMocks();
});

test('abre o utilizador a partir da lista e apresenta os carros e as notas devolvidos pela API', async () => {
  global.fetch.mockResolvedValueOnce(response({
    data: [exampleUser],
    pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
  }));
  global.fetch.mockResolvedValueOnce(response({
    ...exampleUser,
    top3: [
      { _id: 'review1', score: 5, carro: { _id: 'toyota', marca: 'Toyota', modelo: 'Corolla' } },
      { _id: 'review2', score: 4, carro: { _id: 'kia', marca: 'Kia', modelo: 'Sportage' } },
      { _id: 'review3', score: 3, carro: { _id: 'fiat', marca: 'Fiat', modelo: '500' } },
    ],
  }));

  render(
    <MemoryRouter initialEntries={['/users']}>
      <Routes>
        <Route path="/users" element={<Users />} />
        <Route path="/user/:id" element={<User />} />
      </Routes>
    </MemoryRouter>
  );

  fireEvent.click(await screen.findByRole('link', { name: 'Ana Exemplo' }));

  expect(await screen.findByRole('heading', { name: 'Ana Exemplo' })).toBeInTheDocument();
  expect(screen.getByText('ana@example.com')).toBeInTheDocument();
  expect(screen.getByRole('row', { name: 'Toyota Corolla 5/5' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Toyota Corolla' })).toHaveAttribute('href', '/events/toyota');
  expect(screen.getByRole('row', { name: 'Kia Sportage 4/5' })).toBeInTheDocument();
  expect(screen.getByRole('row', { name: 'Fiat 500 3/5' })).toBeInTheDocument();
  expect(global.fetch).toHaveBeenLastCalledWith(`/users/${exampleUser._id}`, expect.any(Object));
});

test('abre diretamente o endereço de um utilizador sem avaliações', async () => {
  global.fetch.mockResolvedValue(response({ ...exampleUser, top3: [] }));

  renderUser();

  expect(screen.getByRole('status')).toHaveTextContent('A carregar utilizador');
  expect(await screen.findByText('Este utilizador ainda não avaliou carros.')).toBeInTheDocument();
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
});

test.each([
  [404, 'Utilizador não encontrado.'],
  [400, 'Identificador de utilizador inválido.'],
])('explica a resposta HTTP %s sem apresentar um perfil vazio', async (status, message) => {
  global.fetch.mockResolvedValue({ ok: false, status });

  renderUser();

  expect(await screen.findByRole('alert')).toHaveTextContent(message);
  expect(screen.queryByText('Email:')).not.toBeInTheDocument();
});

test('apresenta uma mensagem quando o servidor falha', async () => {
  global.fetch.mockResolvedValue({ ok: false, status: 500 });

  renderUser();

  expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar o utilizador.');
});

test('apresenta uma mensagem quando a ligação falha', async () => {
  global.fetch.mockRejectedValue(new TypeError('Failed to fetch'));

  renderUser();

  expect(await screen.findByRole('alert')).toHaveTextContent('Atualiza a página para tentar novamente.');
});

test('cancelar a confirmação mantém o utilizador sem enviar DELETE', async () => {
  global.fetch.mockResolvedValue(response({ ...exampleUser, top3: [] }));

  renderUser();
  fireEvent.click(await screen.findByRole('button', { name: 'Eliminar utilizador' }));

  expect(window.confirm).toHaveBeenCalledWith(expect.stringContaining('As avaliações deste utilizador também serão eliminadas.'));
  expect(global.fetch).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('heading', { name: exampleUser.nome })).toBeInTheDocument();
});

test('confirmar a eliminação aceita a resposta 204 e regressa à lista', async () => {
  window.confirm.mockReturnValue(true);
  const deletedResponse = { ok: true, status: 204, json: jest.fn() };
  global.fetch.mockResolvedValueOnce(response({ ...exampleUser, top3: [] }));
  global.fetch.mockResolvedValueOnce(deletedResponse);
  global.fetch.mockResolvedValueOnce(response({
    data: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
  }));

  renderUser();
  fireEvent.click(await screen.findByRole('button', { name: 'Eliminar utilizador' }));

  expect(await screen.findByRole('heading', { name: 'Utilizadores' })).toBeInTheDocument();
  expect(await screen.findByText('Ainda não existem utilizadores registados.')).toBeInTheDocument();
  expect(global.fetch).toHaveBeenNthCalledWith(2, `/users/${exampleUser._id}`, expect.objectContaining({ method: 'DELETE' }));
  expect(deletedResponse.json).not.toHaveBeenCalled();
});

test.each([
  [404, 'O utilizador já não existe. Atualiza a página.'],
  [500, 'Não foi possível eliminar o utilizador. Tenta novamente.'],
])('mantém o perfil e explica uma falha HTTP %s ao eliminar', async (status, message) => {
  window.confirm.mockReturnValue(true);
  global.fetch.mockResolvedValueOnce(response({ ...exampleUser, top3: [] }));
  global.fetch.mockResolvedValueOnce({ ok: false, status });

  renderUser();
  fireEvent.click(await screen.findByRole('button', { name: 'Eliminar utilizador' }));

  expect(await screen.findByRole('alert')).toHaveTextContent(message);
  expect(screen.getByRole('heading', { name: exampleUser.nome })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Eliminar utilizador' })).toBeEnabled();
});

test('explica uma falha de ligação ao eliminar', async () => {
  window.confirm.mockReturnValue(true);
  global.fetch.mockResolvedValueOnce(response({ ...exampleUser, top3: [] }));
  global.fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));

  renderUser();
  fireEvent.click(await screen.findByRole('button', { name: 'Eliminar utilizador' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível eliminar o utilizador.');
});

test('impede pedidos repetidos enquanto a eliminação está em curso', async () => {
  window.confirm.mockReturnValue(true);
  let finishDelete;
  const pendingDelete = new Promise(resolve => { finishDelete = resolve; });
  global.fetch.mockResolvedValueOnce(response({ ...exampleUser, top3: [] }));
  global.fetch.mockReturnValueOnce(pendingDelete);
  global.fetch.mockResolvedValueOnce(response({
    data: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
  }));

  renderUser();
  fireEvent.click(await screen.findByRole('button', { name: 'Eliminar utilizador' }));

  const button = screen.getByRole('button', { name: 'A eliminar...' });
  expect(button).toBeDisabled();
  fireEvent.click(button);
  expect(global.fetch).toHaveBeenCalledTimes(2);
  expect(window.confirm).toHaveBeenCalledTimes(1);

  await act(async () => { finishDelete({ ok: true, status: 204 }); });
  expect(await screen.findByRole('heading', { name: 'Utilizadores' })).toBeInTheDocument();
});
