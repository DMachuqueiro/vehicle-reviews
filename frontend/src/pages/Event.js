import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import Alert from 'react-bootstrap/Alert';
import ReviewForm from '../components/ReviewForm';

export default function Event() {
  const { id } = useParams();
  const [car, setCar] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    async function loadCar() {
      setLoading(true);
      setError('');
      setCar(null);

      try {
        // Nesta página, o identificador é um ObjectId, não um ano.
        if (!/^[a-f0-9]{24}$/i.test(id)) {
          setError('Identificador de carro inválido.');
          return;
        }

        const response = await fetch(`/carros/${id}`, {
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });

        if (controller.signal.aborted) return;

        if (response.status === 404) {
          setError('Carro não encontrado.');
          return;
        }

        if (response.status === 400) {
          setError('Identificador de carro inválido.');
          return;
        }

        if (!response.ok) {
          throw new Error('Pedido de carro sem sucesso.');
        }

        const result = await response.json();

        if (!controller.signal.aborted) {
          setCar(result);
        }
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError('Não foi possível carregar o carro. Atualiza a página para tentar novamente.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadCar();

    return () => controller.abort();
  }, [id]);

  return (
    <main className="container pt-5 pb-5" aria-labelledby="car-title" aria-busy={loading}>
      <h1 id="car-title" className="h2 mb-4">{car ? `${car.marca} ${car.modelo}` : 'Carro'}</h1>

      {loading && <p role="status">A carregar carro...</p>}

      {!loading && error && <Alert variant="danger">{error}</Alert>}

      {!loading && !error && car && (
        <>
          <dl className="row">
            <dt className="col-sm-3">ID do carro</dt>
            <dd className="col-sm-9">{car.id}</dd>
            <dt className="col-sm-3">Ano</dt>
            <dd className="col-sm-9">{car.ano}</dd>
            <dt className="col-sm-3">Combustível</dt>
            <dd className="col-sm-9">{car.combustivel}</dd>
            <dt className="col-sm-3">Potência</dt>
            <dd className="col-sm-9">{car.potencia_cv} cv</dd>
            <dt className="col-sm-3">Cor</dt>
            <dd className="col-sm-9">{car.cor}</dd>
            <dt className="col-sm-3">Preço</dt>
            <dd className="col-sm-9">{car.preco_eur.toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' })}</dd>
            <dt className="col-sm-3">Caixa de velocidades</dt>
            <dd className="col-sm-9">{car.caixa_velocidades}</dd>
          </dl>
          <p>
            <strong>Avaliação média: </strong>
            {car.averageScore === null ? 'Sem avaliações' : `${car.averageScore.toLocaleString('pt-PT', { maximumFractionDigits: 2 })}/5`}
          </p>
          <ReviewForm key={car._id} carId={car._id} onReviewed={setCar} />
        </>
      )}
    </main>
  );
}
