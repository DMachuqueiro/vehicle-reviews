import { useEffect, useState } from 'react';
import Alert from 'react-bootstrap/Alert';
import Button from 'react-bootstrap/Button';
import Col from 'react-bootstrap/Col';
import Row from 'react-bootstrap/Row';
import EventCard from '../components/EventCard';

const PAGE_SIZE = 10;

export default function Events() {
  const [cars, setCars] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 0 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    async function loadCars() {
      setLoading(true);
      setError('');

      try {
        const response = await fetch(`/carros?page=${page}&limit=${PAGE_SIZE}`, {
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error('Pedido de carros sem sucesso.');
        }

        const result = await response.json();

        if (!controller.signal.aborted) {
          setCars(result.data);
          setPagination(result.pagination);
        }
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError('Não foi possível carregar os carros. Atualiza a página para tentar novamente.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadCars();

    return () => controller.abort();
  }, [page]);

  return (
    <main className="container pt-5 pb-5" aria-labelledby="cars-title" aria-busy={loading}>
      <h1 id="cars-title" className="h2 mb-4">Carros</h1>

      {loading && <p role="status">A carregar carros...</p>}

      {!loading && error && <Alert variant="danger">{error}</Alert>}

      {!loading && !error && cars.length === 0 && (
        <Alert variant="info">Ainda não existem carros registados.</Alert>
      )}

      {!loading && !error && cars.length > 0 && (
        <>
          <p className="text-muted">
            {pagination.total} {pagination.total === 1 ? 'carro registado' : 'carros registados'}
          </p>
          <Row xs={1} md={2} lg={3} className="g-4">
            {cars.map(car => (
              <Col key={car._id}>
                <EventCard {...car} />
              </Col>
            ))}
          </Row>

          {pagination.totalPages > 1 && (
            <nav className="d-flex flex-wrap align-items-center gap-3 mt-4" aria-label="Paginação de carros">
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
