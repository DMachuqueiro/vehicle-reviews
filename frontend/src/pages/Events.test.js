import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import Events from './Events';
import Event from './Event';

const originalFetch = global.fetch;
const cars = Array.from({ length: 30 }, (_, index) => ({
  _id: (index + 1).toString(16).padStart(24, '0'),
  id: index + 1,
  marca: 'Toyota',
  modelo: index === 0 ? 'Corolla' : `Modelo ${index + 1}`,
  ano: 2022,
  combustivel: 'Híbrido',
  potencia_cv: 122,
  cor: 'Branco',
  preco_eur: 29500,
  caixa_velocidades: 'Automática',
  averageScore: 4,
}));

function pageResponse(page = 1, data = cars.slice((page - 1) * 10, page * 10), total = cars.length) {
  return {
    ok: true,
    json: async () => ({ data, pagination: { page, limit: 10, total, totalPages: Math.ceil(total / 10) } }),
  };
}

function renderCars() {
  return render(<MemoryRouter><Events /></MemoryRouter>);
}

beforeEach(() => {
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ data: [], pagination: { totalPages: 0 } }) });
});

afterEach(() => {
  global.fetch = originalFetch;
});

test('apresenta dez cartões com os dados e usa o ObjectId para abrir o detalhe', async () => {
  global.fetch.mockResolvedValue(pageResponse());

  renderCars();

  expect(screen.getByRole('status')).toHaveTextContent('A carregar carros');
  expect(await screen.findByRole('heading', { name: 'Toyota Corolla' })).toBeInTheDocument();
  expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(10);
  expect(screen.getAllByText(/Ano: 2022/)).toHaveLength(10);
  expect(screen.getAllByText(/Preço: 29 500,00 €/)).toHaveLength(10);
  expect(screen.getByText('30 carros registados')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Ver Toyota Corolla' })).toHaveAttribute('href', `/events/${cars[0]._id}`);
  expect(global.fetch).toHaveBeenCalledWith('/carros?page=1&limit=10', expect.any(Object));
});

test('explica quando não existem carros', async () => {
  global.fetch.mockResolvedValue(pageResponse(1, [], 0));

  renderCars();

  expect(await screen.findByText('Ainda não existem carros registados.')).toBeInTheDocument();
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
});

test('apresenta uma mensagem quando o servidor devolve um erro', async () => {
  global.fetch.mockResolvedValue({ ok: false, status: 500 });

  renderCars();

  expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar os carros.');
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});

test('apresenta uma mensagem quando a ligação falha', async () => {
  global.fetch.mockRejectedValue(new TypeError('Failed to fetch'));

  renderCars();

  expect(await screen.findByRole('alert')).toHaveTextContent('Atualiza a página para tentar novamente.');
});

test('percorre as três páginas sem ultrapassar os limites', async () => {
  global.fetch.mockResolvedValueOnce(pageResponse(1));
  global.fetch.mockResolvedValueOnce(pageResponse(2));
  global.fetch.mockResolvedValueOnce(pageResponse(3));
  global.fetch.mockResolvedValueOnce(pageResponse(2));

  renderCars();

  expect(await screen.findByText('Página 1 de 3')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Anterior' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Seguinte' }));

  expect(await screen.findByText('Página 2 de 3')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Toyota Modelo 11' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Toyota Corolla' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Seguinte' }));

  expect(await screen.findByText('Página 3 de 3')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Toyota Modelo 30' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Seguinte' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Anterior' }));

  expect(await screen.findByText('Página 2 de 3')).toBeInTheDocument();
  expect(global.fetch).toHaveBeenLastCalledWith('/carros?page=2&limit=10', expect.any(Object));
});

test('o botão do cartão abre a página de detalhe do carro', async () => {
  global.fetch.mockResolvedValueOnce(pageResponse());
  global.fetch.mockResolvedValueOnce({ ok: true, status: 200, json: async () => cars[0] });

  render(
    <MemoryRouter initialEntries={['/events']}>
      <Routes>
        <Route path="/events" element={<Events />} />
        <Route path="/events/:id" element={<Event />} />
      </Routes>
    </MemoryRouter>
  );

  fireEvent.click(await screen.findByRole('link', { name: 'Ver Toyota Corolla' }));

  expect(await screen.findByRole('heading', { level: 1, name: 'Toyota Corolla' })).toBeInTheDocument();
  expect(screen.getByText('4/5')).toBeInTheDocument();
  expect(global.fetch).toHaveBeenCalledWith(`/carros/${cars[0]._id}`, expect.any(Object));
  expect(await screen.findByText('Cria um utilizador na página Utilizadores para poderes avaliar.')).toBeInTheDocument();
});

test('cancela o pedido quando se sai da listagem', () => {
  global.fetch.mockImplementation(() => new Promise(() => {}));

  const { unmount } = renderCars();
  const signal = global.fetch.mock.calls[0][1].signal;

  unmount();

  expect(signal.aborted).toBe(true);
});
