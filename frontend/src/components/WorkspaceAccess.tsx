import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { setWorkspaceToken } from '../services/api';
import { DEMO_NOTICE, isDemo } from '../config';

export function WorkspaceAccess({ onDone }: { onDone: () => void }) {
  const [token, setToken] = useState('');
  const client = useQueryClient();
  const apply = (value: string) => {
    setWorkspaceToken(value);
    setToken('');
    // Remove confidential cached responses when changing access credentials.
    client.clear();
    onDone();
  };
  const submit = (event: FormEvent) => { event.preventDefault(); apply(token); };
  if (isDemo) return <p className="form">{DEMO_NOTICE} Do not enter tokens or provider keys on this site.</p>;
  return <form className="form" onSubmit={submit}>
    <p className="form-note">Enter the workspace access token configured as PULSE_ADMIN_TOKEN on the server. This is not a provider API key. It stays in this tab's memory only; re-enter it after a reload. Use HTTPS for any remote access.</p>
    <label className="field"><span>Workspace token</span><input type="password" autoComplete="off" required value={token} onChange={event => setToken(event.target.value)} /></label>
    <div className="modal-actions">
      <button type="button" className="button secondary" onClick={() => apply('')}>Clear access</button>
      <button type="submit" className="button primary" disabled={!token.trim()}>Apply access</button>
    </div>
  </form>;
}
