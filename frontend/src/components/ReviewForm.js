import { useEffect, useState } from 'react';
import Alert from 'react-bootstrap/Alert';
import Button from 'react-bootstrap/Button';
import Form from 'react-bootstrap/Form';

export default function ReviewForm({ carId, onReviewed }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [usersError, setUsersError] = useState('');
  const [userId, setUserId] = useState('');
  const [score, setScore] = useState('');
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    async function loadUsers() {
      setLoading(true);
      setUsersError('');

      try {
        const allUsers = [];
        let page = 1;
        let totalPages = 1;

        // A API devolve no máximo 20 utilizadores por pedido.
        do {
          const response = await fetch(`/users?page=${page}&limit=20`, {
            headers: { Accept: 'application/json' },
            signal: controller.signal,
          });
          if (!response.ok) throw new Error('Pedido de utilizadores sem sucesso.');

          const result = await response.json();
          allUsers.push(...result.data);
          totalPages = result.pagination.totalPages;
          page += 1;
        } while (page <= totalPages);

        if (!controller.signal.aborted) setUsers(allUsers);
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setUsersError('Não foi possível carregar os utilizadores para avaliar. Atualiza a página.');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadUsers();
    return () => controller.abort();
  }, [carId]);

  async function submitReview(event) {
    event.preventDefault();
    if (saving || !userId || !score) return;

    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const body = { score: Number(score) };
      if (comment.trim()) body.comentario = comment.trim();

      const response = await fetch(`/users/${userId}/review/${carId}`, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const result = await response.json();

      if (!response.ok) {
        setError(result.error || 'Não foi possível enviar a avaliação. Tenta novamente.');
        return;
      }

      setSuccess('Avaliação enviada.');
      setScore('');
      setComment('');

      try {
        const updatedCar = await fetch(`/carros/${carId}`, { headers: { Accept: 'application/json' } });
        if (!updatedCar.ok) throw new Error('Não foi possível atualizar a média.');
        onReviewed(await updatedCar.json());
      } catch (refreshError) {
        // A avaliação já foi guardada, mesmo que a consulta seguinte falhe.
        setSuccess('Avaliação enviada. Atualiza a página para ver a média atualizada.');
      }
    } catch (requestError) {
      setError('Não foi possível enviar a avaliação. Tenta novamente.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mt-4" aria-labelledby="review-title">
      <h2 id="review-title" className="h4">Avaliar carro</h2>
      {loading && <p role="status">A carregar utilizadores para a avaliação...</p>}
      {!loading && usersError && <Alert variant="danger">{usersError}</Alert>}
      {!loading && !usersError && users.length === 0 && (
        <p>Cria um utilizador na página Utilizadores para poderes avaliar.</p>
      )}
      {!loading && !usersError && users.length > 0 && (
        <Form onSubmit={submitReview} aria-label="Avaliar carro">
          <Form.Group controlId="review-user" className="mb-3">
            <Form.Label>Utilizador</Form.Label>
            <Form.Select value={userId} onChange={event => setUserId(event.target.value)} required disabled={saving}>
              <option value="">Selecionar utilizador</option>
              {users.map(user => <option key={user._id} value={user._id}>{user.nome} ({user.email})</option>)}
            </Form.Select>
          </Form.Group>
          <Form.Group controlId="review-score" className="mb-3">
            <Form.Label>Nota</Form.Label>
            <Form.Select value={score} onChange={event => setScore(event.target.value)} required disabled={saving}>
              <option value="">Selecionar nota</option>
              {[1, 2, 3, 4, 5].map(value => <option key={value} value={value}>{value}</option>)}
            </Form.Select>
          </Form.Group>
          <Form.Group controlId="review-comment" className="mb-3">
            <Form.Label>Comentário (opcional)</Form.Label>
            <Form.Control as="textarea" rows={2} value={comment} onChange={event => setComment(event.target.value)} maxLength={2000} disabled={saving} />
          </Form.Group>
          {error && <Alert variant="danger">{error}</Alert>}
          {success && <Alert variant="success" role="status">{success}</Alert>}
          <Button type="submit" disabled={saving || !userId || !score}>
            {saving ? 'A enviar...' : 'Enviar avaliação'}
          </Button>
        </Form>
      )}
    </section>
  );
}
