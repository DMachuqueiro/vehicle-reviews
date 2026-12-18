import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import CreateUser from '../pages/CreateUser';
import User from '../pages/User';

const originalFetch = global.fetch;
const newUser = { _id: '6b104fbce22e9f24bf955aff', nome: 'Sofia', email: 'sofia@example.com', top3: [] };

function renderForm() {
  return render(
    <MemoryRouter initialEntries={['/users/new']}>
      <Routes>
        <Route path="/users/new" element={<CreateUser />} />
        <Route path="/user/:id" element={<User />} />
      </Routes>
    </MemoryRouter>
  );
}

function fillForm() {
  fireEvent.change(screen.getByLabelText('Nome'), { target: { value: '  Sofia  ' } });
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'sofia@example.com' } });
}

beforeEach(() => { global.fetch = jest.fn(); });
afterEach(() => { global.fetch = originalFetch; });

test('cria o utilizador e abre o seu perfil', async () => {
  global.fetch.mockResolvedValueOnce({ ok: true, status: 201, json: async () => ({ data: newUser }) });
  global.fetch.mockResolvedValueOnce({ ok: true, status: 200, json: async () => newUser });

  renderForm();
  fillForm();
  fireEvent.click(screen.getByRole('button', { name: 'Criar utilizador' }));

  expect(await screen.findByRole('heading', { name: 'Sofia' })).toBeInTheDocument();
  expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({ nome: 'Sofia', email: 'sofia@example.com' });
  expect(global.fetch).toHaveBeenNthCalledWith(1, '/users', expect.objectContaining({ method: 'POST' }));
});

test('apresenta a validação devolvida pela API e mantém os campos para corrigir', async () => {
  global.fetch.mockResolvedValue({ ok: false, status: 400, json: async () => ({ error: 'Email inválido.' }) });

  renderForm();
  fillForm();
  fireEvent.click(screen.getByRole('button', { name: 'Criar utilizador' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Email inválido.');
  expect(screen.getByLabelText('Email')).toHaveValue('sofia@example.com');
  expect(screen.getByRole('button', { name: 'Criar utilizador' })).toBeEnabled();
});

test('apresenta uma mensagem quando a ligação falha', async () => {
  global.fetch.mockRejectedValue(new TypeError('Failed to fetch'));

  renderForm();
  fillForm();
  fireEvent.click(screen.getByRole('button', { name: 'Criar utilizador' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível criar o utilizador.');
  expect(screen.getByLabelText('Nome')).toHaveValue('  Sofia  ');
});

test('desativa o envio enquanto está a criar o utilizador', async () => {
  let finishRequest;
  global.fetch.mockReturnValue(new Promise(resolve => { finishRequest = resolve; }));

  renderForm();
  fillForm();
  fireEvent.click(screen.getByRole('button', { name: 'Criar utilizador' }));
  const button = screen.getByRole('button', { name: 'A criar...' });
  expect(button).toBeDisabled();
  fireEvent.click(button);
  expect(global.fetch).toHaveBeenCalledTimes(1);

  await act(async () => { finishRequest({ ok: false, json: async () => ({ error: 'Pedido rejeitado.' }) }); });
  expect(await screen.findByRole('alert')).toHaveTextContent('Pedido rejeitado.');
});
