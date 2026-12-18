import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import Event from './Event';
import User from './User';

const originalFetch = global.fetch;
const car = {
  _id: '6af4b0d82e7226414bb31226',
  id: 1,
  marca: 'Toyota',
  modelo: 'Corolla',
  ano: 2022,
  combustivel: 'Híbrido',
  potencia_cv: 122,
  cor: 'Branco',
  preco_eur: 29500,
  caixa_velocidades: 'Automática',
  averageScore: 4.5,
};

function response(data) {
  return { ok: true, status: 200, json: async () => data };
}

function renderCar(path = `/events/${car._id}`) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/events/:id" element={<Event />} />
        <Route path="/event/:id" element={<Event />} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  global.fetch = jest.fn().mockResolvedValue(response({ data: [], pagination: { totalPages: 0 } }));
});

afterEach(() => {
  global.fetch = originalFetch;
});

test.each(['/events/', '/event/'])('abre o detalhe em %s e apresenta os dados e a média', async prefix => {
  global.fetch.mockResolvedValueOnce(response(car));

  renderCar(`${prefix}${car._id}`);

  expect(screen.getByRole('status')).toHaveTextContent('A carregar carro');
  expect(await screen.findByRole('heading', { name: 'Toyota Corolla' })).toBeInTheDocument();
  for (const value of ['1', '2022', 'Híbrido', '122 cv', 'Branco', '29 500,00 €', 'Automática', '4,5/5']) {
    expect(screen.getByText(value)).toBeInTheDocument();
  }
  expect(global.fetch).toHaveBeenCalledWith(`/carros/${car._id}`, expect.any(Object));
  expect(await screen.findByText('Cria um utilizador na página Utilizadores para poderes avaliar.')).toBeInTheDocument();
});

test('distingue um carro sem avaliações de uma nota zero', async () => {
  global.fetch.mockResolvedValueOnce(response({ ...car, averageScore: null }));

  renderCar();

  expect(await screen.findByText('Sem avaliações')).toBeInTheDocument();
  expect(screen.queryByText('0/5')).not.toBeInTheDocument();
  expect(await screen.findByText('Cria um utilizador na página Utilizadores para poderes avaliar.')).toBeInTheDocument();
});

test('um ano não é tratado como identificador de carro nesta página', async () => {
  renderCar('/events/2026');

  expect(await screen.findByRole('alert')).toHaveTextContent('Identificador de carro inválido.');
  expect(global.fetch).not.toHaveBeenCalled();
});

test.each([
  [404, 'Carro não encontrado.'],
  [400, 'Identificador de carro inválido.'],
  [500, 'Não foi possível carregar o carro.'],
])('explica a resposta HTTP %s', async (status, message) => {
  global.fetch.mockResolvedValue({ ok: false, status });

  renderCar();

  expect(await screen.findByRole('alert')).toHaveTextContent(message);
  expect(screen.queryByText('Preço')).not.toBeInTheDocument();
});

test('apresenta uma mensagem quando a ligação falha', async () => {
  global.fetch.mockRejectedValue(new TypeError('Failed to fetch'));

  renderCar();

  expect(await screen.findByRole('alert')).toHaveTextContent('Atualiza a página para tentar novamente.');
});

test('abre o carro a partir do top 3 de um utilizador', async () => {
  global.fetch.mockResolvedValueOnce(response({
    nome: 'Ana', email: 'ana@example.com',
    top3: [{ _id: 'review', score: 5, carro: car }],
  }));
  global.fetch.mockResolvedValueOnce(response(car));

  render(
    <MemoryRouter initialEntries={['/user/6b104fbce22e9f24bf955a41']}>
      <Routes>
        <Route path="/user/:id" element={<User />} />
        <Route path="/events/:id" element={<Event />} />
      </Routes>
    </MemoryRouter>
  );

  fireEvent.click(await screen.findByRole('link', { name: 'Toyota Corolla' }));

  expect(await screen.findByRole('heading', { name: 'Toyota Corolla' })).toBeInTheDocument();
  expect(screen.getByText('4,5/5')).toBeInTheDocument();
  expect(await screen.findByText('Cria um utilizador na página Utilizadores para poderes avaliar.')).toBeInTheDocument();
});

test('enviar uma avaliação atualiza a média na página do carro', async () => {
  const user = { _id: '6b104fbce22e9f24bf955a42', nome: 'Rui', email: 'rui@example.com' };
  global.fetch.mockResolvedValueOnce(response({ ...car, averageScore: null }));
  global.fetch.mockResolvedValueOnce(response({ data: [user], pagination: { totalPages: 1 } }));
  global.fetch.mockResolvedValueOnce({ ...response({}), status: 201 });
  global.fetch.mockResolvedValueOnce(response({ ...car, averageScore: 5 }));

  renderCar();

  fireEvent.change(await screen.findByLabelText('Utilizador'), { target: { value: user._id } });
  fireEvent.change(screen.getByLabelText('Nota'), { target: { value: '5' } });
  fireEvent.click(screen.getByRole('button', { name: 'Enviar avaliação' }));

  expect(await screen.findByText('5/5')).toBeInTheDocument();
  expect(screen.getByText('Avaliação enviada.')).toBeInTheDocument();
  expect(screen.queryByText('Sem avaliações')).not.toBeInTheDocument();
});
