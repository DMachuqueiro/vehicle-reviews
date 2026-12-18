import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Users from './Users';

const originalFetch = global.fetch;

function renderUsers() {
  return render(<MemoryRouter><Users /></MemoryRouter>);
}

function pageResponse(data, page = 1, total = data.length) {
  return {
    ok: true,
    json: async () => ({
      data,
      pagination: { page, limit: 10, total, totalPages: Math.ceil(total / 10) },
    }),
  };
}

beforeEach(() => {
  global.fetch = jest.fn();
});

afterEach(() => {
  global.fetch = originalFetch;
});

test('apresenta os nomes e emails devolvidos pela API', async () => {
  global.fetch.mockResolvedValue(pageResponse([
    { _id: 'ana', nome: 'Ana Exemplo', email: 'ana@example.com' },
  ]));

  renderUsers();

  expect(screen.getByRole('status')).toHaveTextContent('A carregar');
  expect(await screen.findByText('Ana Exemplo')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Ana Exemplo' })).toHaveAttribute('href', '/user/ana');
  expect(screen.getByText('ana@example.com')).toBeInTheDocument();
  expect(screen.getByText('1 utilizador registado')).toBeInTheDocument();
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  expect(global.fetch).toHaveBeenCalledWith('/users?page=1&limit=10', expect.any(Object));
});

test('explica quando a base ainda não tem utilizadores', async () => {
  global.fetch.mockResolvedValue(pageResponse([]));

  renderUsers();

  expect(await screen.findByText('Ainda não existem utilizadores registados.')).toBeInTheDocument();
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
});

test('volta a consultar a API quando a página é reaberta após uma falha', async () => {
  global.fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));
  global.fetch.mockResolvedValueOnce(pageResponse([
    { _id: 'rui', nome: 'Rui Exemplo', email: 'rui@example.com' },
  ]));

  const { unmount } = renderUsers();
  expect(await screen.findByText(/Atualiza a página para tentar novamente/)).toBeInTheDocument();
  unmount();
  renderUsers();

  expect(await screen.findByText('Rui Exemplo')).toBeInTheDocument();
  expect(screen.queryByText(/Não foi possível carregar/)).not.toBeInTheDocument();
});

test('apresenta um erro quando o servidor devolve um estado HTTP sem sucesso', async () => {
  global.fetch.mockResolvedValue({ ok: false, status: 500 });

  renderUsers();

  expect(await screen.findByText(/Não foi possível carregar os utilizadores/)).toBeInTheDocument();
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
});

test('navega para a página seguinte e regressa com o botão Anterior', async () => {
  global.fetch.mockResolvedValueOnce(pageResponse([
    { _id: 'primeiro', nome: 'Primeiro utilizador', email: 'primeiro@example.com' },
  ], 1, 11));
  global.fetch.mockResolvedValueOnce(pageResponse([
    { _id: 'ultimo', nome: 'Último utilizador', email: 'ultimo@example.com' },
  ], 2, 11));
  global.fetch.mockResolvedValueOnce(pageResponse([
    { _id: 'primeiro', nome: 'Primeiro utilizador', email: 'primeiro@example.com' },
  ], 1, 11));

  renderUsers();

  expect(await screen.findByText('Primeiro utilizador')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Anterior' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Seguinte' }));

  expect(await screen.findByText('Último utilizador')).toBeInTheDocument();
  expect(screen.getByText('Página 2 de 2')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Seguinte' })).toBeDisabled();
  expect(global.fetch).toHaveBeenLastCalledWith('/users?page=2&limit=10', expect.any(Object));

  fireEvent.click(screen.getByRole('button', { name: 'Anterior' }));

  expect(await screen.findByText('Primeiro utilizador')).toBeInTheDocument();
  expect(screen.getByText('Página 1 de 2')).toBeInTheDocument();
});

test('cancela o pedido quando se sai da página', async () => {
  global.fetch.mockImplementation(() => new Promise(() => {}));

  const { unmount } = renderUsers();
  await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1));
  const signal = global.fetch.mock.calls[0][1].signal;

  unmount();

  expect(signal.aborted).toBe(true);
});
