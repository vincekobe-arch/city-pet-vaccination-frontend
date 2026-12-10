import React, { useState } from 'react';
import { Modal, Form } from 'react-bootstrap';
import api from '../../services/api';

export default function AccountTransferModal({ info, onClose }) {
  const [step, setStep] = useState('ask'); // ask, code, done
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const post = async (url, body, next) => {
    setBusy(true); setError('');
    try { await api.post(url, body); setStep(next); }
    catch (e) { setError(e.response?.data?.error || 'Something went wrong.'); }
    finally { setBusy(false); }
  };
  const send = (to) => post('/owners/transfer/send-code', { to }, 'code');

  return (
    <Modal show centered backdrop="static" keyboard={false} dialogClassName="va-small" style={{ zIndex: 100001 }}>
      <Modal.Body className="va-small-body">
        <h5 className="va-small-title">
          {step === 'done' ? 'Transfer complete' : 'You already have an account'}
        </h5>
        <p className="va-small-text">
          {step === 'ask' && `Move your pets, reports and registrations from ${info.email} to this account? The old account will be deactivated.`}
          {step === 'code' && 'Enter the 6-digit code we sent to your old account.'}
          {step === 'done' && 'Your data is now in this account. You can finish verification.'}
        </p>
        {step === 'code' && (
          <Form.Control className="text-center" inputMode="numeric" maxLength={6} value={code}
            onChange={e => setCode(e.target.value.replace(/\D/g, ''))} />
        )}
        {error && <div className="va-alert danger mt-2">{error}</div>}
      </Modal.Body>
      <Modal.Footer className="va-foot flex-column">
        {step === 'ask' && <button className="va-btn primary w-100" disabled={busy} onClick={() => send('primary')}>Transfer (send code)</button>}
        {step === 'ask' && info.backup && <button className="va-btn ghost w-100" disabled={busy} onClick={() => send('backup')}>Send to {info.backup}</button>}
        {step === 'code' && <button className="va-btn primary w-100" disabled={busy || code.length !== 6} onClick={() => post('/owners/transfer/confirm', { code }, 'done')}>Confirm transfer</button>}
        <button className="va-btn ghost w-100" disabled={busy} onClick={onClose}>
          {step === 'done' ? 'Continue' : 'No, keep both accounts'}
        </button>
      </Modal.Footer>
    </Modal>
  );
}