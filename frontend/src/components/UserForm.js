import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Alert from 'react-bootstrap/Alert';
import Button from 'react-bootstrap/Button';
import Form from 'react-bootstrap/Form';

export default function UserForm() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function createUser(event) {
    event.preventDefault();
    if (saving) return;

    setSaving(true);
    setError('');

    try {
      const response = await fetch('/users', {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ nome: name.trim(), email: email.trim() }),
      });
      const result = await response.json();

      if (!response.ok) {
        setError(result.error || 'Não foi possível criar o utilizador. Tenta novamente.');
        return;
      }

      navigate(`/user/${result.data._id}`);
    } catch (requestError) {
      setError('Não foi possível criar o utilizador. Tenta novamente.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Form className="mb-4" onSubmit={createUser} aria-labelledby="create-user-title">
      <h1 id="create-user-title" className="h2 mb-4">Criar utilizador</h1>
      <Form.Group controlId="new-user-name" className="mb-3">
        <Form.Label>Nome</Form.Label>
        <Form.Control value={name} onChange={event => setName(event.target.value)} required maxLength={200} autoComplete="name" disabled={saving} />
      </Form.Group>
      <Form.Group controlId="new-user-email" className="mb-3">
        <Form.Label>Email</Form.Label>
        <Form.Control type="email" value={email} onChange={event => setEmail(event.target.value)} required maxLength={254} autoComplete="email" disabled={saving} />
      </Form.Group>
      {error && <Alert variant="danger">{error}</Alert>}
      <Button type="submit" disabled={saving}>{saving ? 'A criar...' : 'Criar utilizador'}</Button>
    </Form>
  );
}
