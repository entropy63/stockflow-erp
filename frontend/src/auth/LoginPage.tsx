import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { ApiError } from '../lib/api';
import { Button } from '../components/ui';
import { Field, Input } from '../components/form';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('admin@stockflow.dev');
  const [password, setPassword] = useState('Password123!');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await login(email, password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Login failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-screen">
      <form className="login-card" onSubmit={onSubmit}>
        <div className="login-card__brand">
          <span className="sidebar__brand-mark">◆</span>
          StockFlow
        </div>
        <div className="login-card__subtitle">Sign in to your workspace</div>

        {error && <div className="alert alert--danger">{error}</div>}

        <Field label="Email">
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="username"
            required
          />
        </Field>
        <Field label="Password">
          <Input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </Field>

        <Button type="submit" variant="primary" disabled={busy} style={{ width: '100%' }}>
          {busy ? 'Signing in…' : 'Sign in'}
        </Button>

        <div className="login-hint">
          <strong>Demo accounts</strong> (password <code>Password123!</code>):
          <br />
          admin · manager · purchasing · warehouse · sales · viewer
          <br />
          e.g. <code>manager@stockflow.dev</code>
        </div>
      </form>
    </div>
  );
}
