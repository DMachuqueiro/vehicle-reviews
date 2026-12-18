import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Alert from 'react-bootstrap/Alert';
import Button from 'react-bootstrap/Button';
import Table from 'react-bootstrap/Table';

export default function User() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    async function loadUser() {
      setLoading(true);
      setError('');
      setDeleteError('');
      setUser(null);

      try {
        const response = await fetch(`/users/${encodeURIComponent(id)}`, {
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });

        if (controller.signal.aborted) return;

        if (response.status === 404) {
          setError('Utilizador não encontrado.');
          return;
        }

        if (response.status === 400) {
          setError('Identificador de utilizador inválido.');
          return;
        }

        if (!response.ok) {
          throw new Error('Pedido de utilizador sem sucesso.');
        }

        const result = await response.json();

        if (!controller.signal.aborted) {
          setUser(result);
        }
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError('Não foi possível carregar o utilizador. Atualiza a página para tentar novamente.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadUser();

    return () => controller.abort();
  }, [id]);

  async function deleteUser() {
    if (deleting || !window.confirm(`Queres eliminar ${user.nome}? As avaliações deste utilizador também serão eliminadas.`)) {
      return;
    }

    setDeleting(true);
    setDeleteError('');

    try {
      const response = await fetch(`/users/${encodeURIComponent(user._id)}`, {
        method: 'DELETE',
        headers: { Accept: 'application/json' },
      });

      if (response.status === 404) {
        setDeleteError('O utilizador já não existe. Atualiza a página.');
        return;
      }

      if (!response.ok) {
        throw new Error('Eliminação de utilizador sem sucesso.');
      }

      // Uma eliminação bem-sucedida devolve 204, sem corpo JSON.
      navigate('/users', { replace: true });
    } catch (requestError) {
      setDeleteError('Não foi possível eliminar o utilizador. Tenta novamente.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <main className="container pt-5 pb-5" aria-labelledby="user-title" aria-busy={loading || deleting}>
      <h1 id="user-title" className="h2 mb-4">{user ? user.nome : 'Utilizador'}</h1>

      {loading && <p role="status">A carregar utilizador...</p>}

      {!loading && error && <Alert variant="danger">{error}</Alert>}

      {!loading && !error && user && (
        <>
          <p><strong>Email:</strong> {user.email}</p>
          {deleteError && <Alert variant="danger">{deleteError}</Alert>}
          <Button variant="danger" onClick={deleteUser} disabled={deleting}>
            {deleting ? 'A eliminar...' : 'Eliminar utilizador'}
          </Button>
          <h2 className="h4 mt-4">Os 3 carros melhor avaliados</h2>

          {user.top3.length === 0 ? (
            <p>Este utilizador ainda não avaliou carros.</p>
          ) : (
            <Table striped hover responsive>
              <caption className="visually-hidden">Carros melhor avaliados pelo utilizador</caption>
              <thead>
                <tr>
                  <th scope="col">Carro</th>
                  <th scope="col">Avaliação</th>
                </tr>
              </thead>
              <tbody>
                {user.top3.map(review => (
                  <tr key={review._id}>
                    <td>
                      <Link to={`/events/${review.carro._id}`}>{review.carro.marca} {review.carro.modelo}</Link>
                    </td>
                    <td>{review.score}/5</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </>
      )}
    </main>
  );
}
