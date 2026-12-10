import { useT } from '../i18n';
import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { setWorkspaceToken } from '../services/api';
import { DEMO_NOTICE, isDemo } from '../config';

export function WorkspaceAccess({ onDone }: { onDone: () => void }) { const t = useT();
  const [token, setToken] = useState('');
  const client = useQueryClient();
  const apply = (value: string) => {
    setWorkspaceToken(value);
    setToken('');
    // Cancel stale reads before removing confidential cached responses. Late
    // authentication failures cannot overwrite a newly applied access attempt.
    void client.cancelQueries();
    client.clear();
    onDone();
  };
  const submit = (event: FormEvent) => { event.preventDefault(); apply(token); };
  if (isDemo) return <p className="form">{t(DEMO_NOTICE)} {t("Do not enter tokens or provider keys on this site.")}</p>;
  return <form className="form" onSubmit={submit}>
    <p className="form-note">{t("Enter the workspace access token configured as PULSE_ADMIN_TOKEN on the server. This is not a provider API key. It stays in this tab's memory only; re-enter it after a reload. Use HTTPS for any remote access.")}</p>
    <label className="field"><span>{t("Workspace token")}</span><input data-autofocus type="password" autoComplete="off" required value={token} onChange={event => setToken(event.target.value)} /></label>
    <div className="modal-actions">
      <button type="button" className="button secondary" onClick={() => apply('')}>{t("Clear access")}</button>
      <button type="submit" className="button primary" disabled={!token.trim()}>{t("Apply access")}</button>
    </div>
  </form>;
}
