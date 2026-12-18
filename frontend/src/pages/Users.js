import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Alert from 'react-bootstrap/Alert';
import Button from 'react-bootstrap/Button';
import Table from 'react-bootstrap/Table';

const PAGE_SIZE = 10;

export default function Users() {
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 0 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    async function loadUsers() {
      setLoading(true);
      setError('');

      try {
        const response = await fetch(`/users?page=${page}&limit=${PAGE_SIZE}`, {
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error('Pedido de utilizadores sem sucesso.');
        }

        const result = await response.json();

        if (!controller.signal.aborted) {
          // A API devolve a lista em data e a contagem em pagination.
          setUsers(result.data);
          setPagination(result.pagination);
        }
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError('Não foi possível carregar os utilizadores. Atualiza a página para tentar novamente.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadUsers();

    // O pedido é cancelado ao sair da página ou iniciar outra consulta.
    return () => controller.abort();
  }, [page]);

  return (
    <main className="container pt-5 pb-5" aria-labelledby="users-title" aria-busy={loading}>
      <h1 id="users-title" className="h2 mb-4">Utilizadores</h1>
      <Button as={Link} to="/users/new" role="link" className="mb-4">Criar Utilizadores</Button>

      {loading && <p role="status">A carregar utilizadores...</p>}

      {!loading && error && (
        <Alert variant="danger">{error}</Alert>
      )}

      {!loading && !error && users.length === 0 && (
        <Alert variant="info">Ainda não existem utilizadores registados.</Alert>
      )}

      {!loading && !error && users.length > 0 && (
        <>
          <p className="text-muted">
            {pagination.total} {pagination.total === 1 ? 'utilizador registado' : 'utilizadores registados'}
          </p>
          <Table striped hover responsive>
            <caption className="visually-hidden">Lista de utilizadores</caption>
            <thead>
              <tr>
                <th scope="col">Nome</th>
                <th scope="col">Email</th>
              </tr>
            </thead>
            <tbody>
              {users.map(user => (
                <tr key={user._id}>
                  <td><Link to={`/user/${user._id}`}>{user.nome}</Link></td>
                  <td className="text-break">{user.email}</td>
                </tr>
              ))}
            </tbody>
          </Table>

          {pagination.totalPages > 1 && (
            <nav className="d-flex flex-wrap align-items-center gap-3 mt-4" aria-label="Paginação de utilizadores">
              <Button variant="outline-secondary" disabled={page === 1} onClick={() => setPage(current => current - 1)}>
                Anterior
              </Button>
              <span aria-live="polite">Página {page} de {pagination.totalPages}</span>
              <Button variant="outline-secondary" disabled={page >= pagination.totalPages} onClick={() => setPage(current => current + 1)}>
                Seguinte
              </Button>
            </nav>
          )}
        </>
      )}
    </main>
  );
}
