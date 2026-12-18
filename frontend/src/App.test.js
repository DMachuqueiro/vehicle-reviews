import { fireEvent, render, screen } from '@testing-library/react';
import App from './App';

const originalFetch = global.fetch;
afterEach(() => { global.fetch = originalFetch; });

test('navega da lista de utilizadores para a página de criação', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ data: [], pagination: { total: 0, totalPages: 0 } }),
  });
  window.history.replaceState({}, '', '/');
  render(<App />);

  expect(screen.getByRole('link', { name: 'Carros' })).toHaveAttribute('href', '/events');
  expect(screen.getByRole('link', { name: 'Utilizadores' })).toHaveAttribute('href', '/users');

  fireEvent.click(screen.getByRole('link', { name: 'Utilizadores' }));
  expect(await screen.findByText('Ainda não existem utilizadores registados.')).toBeInTheDocument();
  expect(screen.queryByLabelText('Nome')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('link', { name: 'Criar Utilizadores' }));

  expect(window.location.pathname).toBe('/users/new');
  expect(screen.getByRole('heading', { level: 1, name: 'Criar utilizador' })).toBeInTheDocument();
  expect(screen.getByLabelText('Nome')).toBeInTheDocument();
  expect(screen.getByLabelText('Email')).toBeInTheDocument();
});
