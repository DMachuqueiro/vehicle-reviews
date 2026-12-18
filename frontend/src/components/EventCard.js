import Button from 'react-bootstrap/Button';
import Card from 'react-bootstrap/Card';
import { Link } from 'react-router-dom';

function EventCard({ _id, marca, modelo, ano, preco_eur }) {
  return (
    <Card className="h-100">
      <Card.Body>
        <Card.Title as="h2" className="h5">{marca} {modelo}</Card.Title>
        <Card.Text>
          Ano: {ano}<br />
          Preço: {preco_eur.toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' })}
        </Card.Text>
        <Button as={Link} to={`/events/${_id}`} role="link" variant="outline-primary" aria-label={`Ver ${marca} ${modelo}`}>
          Ver carro
        </Button>
      </Card.Body>
    </Card>
  );
}

export default EventCard;
