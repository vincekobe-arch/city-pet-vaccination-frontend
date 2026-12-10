import React, { useState } from 'react';
import { Modal } from 'react-bootstrap';
import api from '../../services/api';

const btn = { flex: 'none', width: '100%', height: 50, fontSize: '1rem' };

export default function AccountTransferModal({ info, onClose }) {
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const transfer = async () => {
    setBusy(true); setError('');
    try { await api.post('/owners/transfer/confirm'); setDone(true); }
    catch (e) { setError(e.response?.data?.error || 'Transfer failed.'); }
    finally { setBusy(false); }
  };

  return (
    <Modal show centered backdrop="static" keyboard={false} dialogClassName="va-small" style={{ zIndex: 100001 }}>
      <Modal.Body className="va-small-body">
        <h5 className="va-small-title">{done ? 'Transfer complete' : 'You already have an account'}</h5>
        <p className="va-small-text">
          {done
            ? 'Your data is now in this account. You can finish verification.'
            : `Move your pets, reports and registrations from ${info.email || 'your old account'} to this account? The old account will be deactivated.`}
        </p>
        {error && <div className="va-alert danger">{error}</div>}
      </Modal.Body>
      <Modal.Footer className="va-foot flex-column">
        {!done && (
          <button type="button" className="va-btn primary" style={btn} disabled={busy} onClick={transfer}>
            {busy ? 'Transferring…' : 'Yes, transfer my data'}
          </button>
        )}
        <button type="button" className="va-btn ghost" style={btn} disabled={busy} onClick={onClose}>
          {done ? 'Continue' : 'No, keep both accounts'}
        </button>
      </Modal.Footer>
    </Modal>
  );
}