import { Link } from 'react-router-dom';

export default function Home() {
  return (
    <main className="container py-5">
      <h1 className="display-4">Avaliações de carros</h1>
      <p className="lead">Explora o catálogo, consulta as classificações e partilha a tua experiência.</p>
      <p>Para avaliar um carro, cria primeiro um perfil e seleciona-o na página do veículo.</p>
      <Link className="btn btn-primary me-2" to="/events">Explorar catálogo</Link>
      <Link className="btn btn-outline-primary" to="/users/new">Criar perfil</Link>
    </main>
  );
}
