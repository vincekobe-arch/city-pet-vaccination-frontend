import React, { useState, useRef } from 'react';
import { Container, Form, Row, Col } from 'react-bootstrap';
import { useNavigate, useLocation } from 'react-router-dom';
import api from '../../services/api';
import { getUser, setAuth, getToken } from '../../utils/auth';

const EditProfile = ({ darkMode }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const user = getUser();

  const [formData, setFormData] = useState({
    first_name: user?.first_name || '',
    middle_name: user?.middle_name || '',
    last_name: user?.last_name || '',
    phone: user?.phone || '',
    secondary_email: user?.secondary_email || '',
    current_password: '',
    new_password: '',
    confirm_password: '',
  });

  const [loading, setLoading] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
const [resetCredential, setResetCredential] = useState(null);
const [copiedResetField, setCopiedResetField] = useState('');  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [passwordErrors, setPasswordErrors] = useState([]);
  const [fieldErrors, setFieldErrors] = useState({});
const [showPasswords, setShowPasswords] = useState({ current: false, new: false, confirm: false });
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const initialFormRef = useRef({
    first_name: user?.first_name || '',
    middle_name: user?.middle_name || '',
    last_name: user?.last_name || '',
    phone: user?.phone || '',
    secondary_email: user?.secondary_email || '',
  });
  const [secondaryEmailChecking, setSecondaryEmailChecking] = useState(false);
  const [secondaryEmailOk, setSecondaryEmailOk] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [newEmailError, setNewEmailError] = useState('');
  const [newEmailChecking, setNewEmailChecking] = useState(false);
  const [newEmailOk, setNewEmailOk] = useState(false);
  const [showEmailVerify, setShowEmailVerify] = useState(false);
  const [emailVerifyCode, setEmailVerifyCode] = useState('');
  const [emailVerifyLoading, setEmailVerifyLoading] = useState(false);
  const [emailVerifyError, setEmailVerifyError] = useState('');
  const [emailResendCooldown, setEmailResendCooldown] = useState(0);
  const [emailCodeExpiry, setEmailCodeExpiry] = useState(0);
  const [emailVerifySuccess, setEmailVerifySuccess] = useState('');

  // Verification required before saving name/phone/password changes (pet owners only)
  const [showProfileVerify, setShowProfileVerify] = useState(false);
  const [profileVerifyCode, setProfileVerifyCode] = useState('');
  const [profileVerifyLoading, setProfileVerifyLoading] = useState(false);
  const [profileVerifyError, setProfileVerifyError] = useState('');
  const [profileResendCooldown, setProfileResendCooldown] = useState(0);
  const [profileCodeExpiry, setProfileCodeExpiry] = useState(0);
  const pendingPayloadRef = useRef(null);
  const pendingChangingPasswordRef = useRef(false);

  const isClinic = user?.role === 'private_clinic';
  const isAdmin = user?.role === 'barangay_official';
  const isSuperAdmin = user?.role === 'super_admin';
  const isOwner = user?.role === 'pet_owner';

  const verificationStatus = user?.verification_status;
  const nameLocked = isOwner && verificationStatus === 'fully_verified';

  const profileFieldsDisabled = isAdmin || isClinic || isSuperAdmin;
  const canEditProfile = !isClinic && !isAdmin && !isSuperAdmin;

  const lockedHint =
    isAdmin || isClinic || isSuperAdmin
      ? 'Profile details for this account are managed by the City Veterinary Office.'
      : nameLocked
      ? "Your account is fully verified, so your name can't be changed. Contact the City Veterinary Office if it needs to be corrected."
      : null;

  const from = location.state?.from || (
    isSuperAdmin ? '/super-admin/dashboard' :
    isAdmin ? '/admin/dashboard' :
    isOwner ? '/community/dashboard' :
    '/clinic/dashboard'
  );

  const roleLabel = isClinic ? 'Private Clinic' : isSuperAdmin ? 'Super Admin' : isAdmin ? (user?.office_role || 'City Vet Admin') : 'Pet Owner';
  const displayName = isClinic
    ? (user?.clinic_name || user?.first_name || 'Clinic')
    : `${user?.first_name || ''} ${user?.last_name || ''}`.trim() || 'User';
  const initials = isClinic
    ? (displayName.split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('') || 'C').toUpperCase()
    : `${(user?.first_name || '?')[0]}${(user?.last_name || '')[0] || ''}`.toUpperCase();

  const VERIF = {
    not_verified:   { label: 'Not verified',   color: '#dc3545', icon: 'fa-times-circle' },
    pending:        { label: 'Pending review', color: '#fd7e14', icon: 'fa-hourglass-half' },
    semi_verified:  { label: 'Semi verified',  color: '#0d6efd', icon: 'fa-shield-alt' },
    fully_verified: { label: 'Fully verified', color: '#198754', icon: 'fa-check-circle' },
  };
  const verif = isOwner ? (VERIF[verificationStatus] || VERIF.not_verified) : null;

  const validatePassword = (pwd) => {
    const errors = [];
    if (pwd.length < 8) errors.push('length');
    if (!/[A-Z]/.test(pwd)) errors.push('uppercase');
    if (!/[a-z]/.test(pwd)) errors.push('lowercase');
    if (!/\d/.test(pwd)) errors.push('number');
    setPasswordErrors(errors);
    return errors;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    setError('');
    if (fieldErrors[name]) setFieldErrors(prev => ({ ...prev, [name]: '' }));

    if (name === 'new_password') {
      validatePassword(value);
      if (formData.confirm_password) {
        setFieldErrors(prev => ({ ...prev, confirm_password: value !== formData.confirm_password ? 'Passwords do not match' : '' }));
      }
    }
    if (name === 'confirm_password') {
      setFieldErrors(prev => ({ ...prev, confirm_password: value !== formData.new_password ? 'Passwords do not match' : '' }));
    }
    if (name === 'phone') {
      setFieldErrors(prev => ({ ...prev, phone: value && !/^09\d{9}$/.test(value) ? 'Phone must be 11 digits starting with 09' : '' }));
    }

    if (name === 'secondary_email') {
      setSecondaryEmailOk(false);
      const val = value.toLowerCase().trim();
      if (!val) { setFieldErrors(prev => ({ ...prev, secondary_email: '' })); return; }
      if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(val)) {
        setFieldErrors(prev => ({ ...prev, secondary_email: 'Invalid email format' })); return;
      }
      if (!val.split('@')[1]?.endsWith('.com')) {
        setFieldErrors(prev => ({ ...prev, secondary_email: 'Email domain must end with .com' })); return;
      }
      if (val === (user?.email || '').toLowerCase()) {
        setFieldErrors(prev => ({ ...prev, secondary_email: 'Must be different from your primary email' })); return;
      }
      setFieldErrors(prev => ({ ...prev, secondary_email: '' }));
      setSecondaryEmailChecking(true);
      clearTimeout(window._secEmailTimer);
      window._secEmailTimer = setTimeout(async () => {
        try {
          const res = await api.post('/auth/check-secondary-email', { email: val, user_id: user?.id });
          if (res.data.exists) {
            setFieldErrors(prev => ({ ...prev, secondary_email: 'This email is already in use' }));
            setSecondaryEmailOk(false);
          } else {
            setSecondaryEmailOk(true);
          }
        } catch { setSecondaryEmailOk(true); }
        finally { setSecondaryEmailChecking(false); }
      }, 500);
    }

    if (['first_name', 'middle_name', 'last_name'].includes(name)) {
      if (value && !/^[a-zA-Z.\s-]*$/.test(value)) {
        setFieldErrors(prev => ({ ...prev, [name]: 'Only letters, dots, spaces, and hyphens allowed' }));
      } else if (value && value.startsWith(' ')) {
        setFieldErrors(prev => ({ ...prev, [name]: 'Cannot start with a space' }));
      } else if (value && value.startsWith('-')) {
        setFieldErrors(prev => ({ ...prev, [name]: 'Cannot start with a hyphen' }));
      } else if (value && /\s{2,}/.test(value)) {
        setFieldErrors(prev => ({ ...prev, [name]: 'Cannot contain multiple consecutive spaces' }));
      } else if (value && /--/.test(value)) {
        setFieldErrors(prev => ({ ...prev, [name]: 'Cannot contain consecutive hyphens' }));
      } else {
        setFieldErrors(prev => ({ ...prev, [name]: '' }));
      }
    }
  };

  const handleNameBlur = (name) => (e) => {
    const v = e.target.value;
    if (v.endsWith('-')) setFieldErrors(prev => ({ ...prev, [name]: 'Cannot end with a hyphen' }));
    else if (v.endsWith(' ')) setFieldErrors(prev => ({ ...prev, [name]: 'Cannot end with a space' }));
  };

  const blockDigits = (e) => { if (/[0-9]/.test(e.key)) e.preventDefault(); };

  const toggleShow = (field) => setShowPasswords(prev => ({ ...prev, [field]: !prev[field] }));

  const startEmailExpiry = () => {
    setEmailCodeExpiry(120);
    const iv = setInterval(() => {
      setEmailCodeExpiry(prev => { if (prev <= 1) { clearInterval(iv); return 0; } return prev - 1; });
    }, 1000);
  };

  const formatExpiry = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const validateNewEmail = (val) => {
    if (!val) { setNewEmailError(''); setNewEmailOk(false); return; }
    const lower = val.toLowerCase().trim();
    if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(lower)) {
      setNewEmailError('Invalid email format'); setNewEmailOk(false); return;
    }
    if (!lower.split('@')[1]?.endsWith('.com')) {
      setNewEmailError('Email domain must end with .com'); setNewEmailOk(false); return;
    }
    if (lower === (user?.email || '').toLowerCase()) {
      setNewEmailError('New email must be different from your current email'); setNewEmailOk(false); return;
    }
    setNewEmailError('checking');
    setNewEmailChecking(true);
    clearTimeout(window._newEmailTimer);
    window._newEmailTimer = setTimeout(async () => {
      try {
        const res = await api.post('/auth/check-secondary-email', { email: lower, user_id: user?.id });
        if (res.data.exists) {
          setNewEmailError('This email is already in use'); setNewEmailOk(false);
        } else {
          setNewEmailError(''); setNewEmailOk(true);
        }
      } catch { setNewEmailError(''); setNewEmailOk(true); }
      finally { setNewEmailChecking(false); }
    }, 500);
  };

  const handleSendEmailVerification = async () => {
    if (!newEmailOk || newEmailChecking) return;
    setEmailVerifyLoading(true);
    setEmailVerifyError('');
    try {
      await api.post('/verification/send', { email: newEmail.toLowerCase().trim(), name: formData.first_name });
      setShowEmailVerify(true);
      setEmailVerifyCode('');
      startEmailExpiry();
    } catch (err) {
      setNewEmailError(err.response?.data?.error || 'Failed to send verification code.');
    } finally { setEmailVerifyLoading(false); }
  };

  const handleVerifyAndChangeEmail = async () => {
    if (emailVerifyCode.length !== 6 || emailCodeExpiry === 0) return;
    setEmailVerifyLoading(true);
    setEmailVerifyError('');
    try {
      await api.post('/verification/verify', { email: newEmail.toLowerCase().trim(), code: emailVerifyCode });
      // Email verified — now update the account
      await api.put(`/owners/${user.id}`, { email: newEmail.toLowerCase().trim() });
      const token = getToken();
      if (token) {
        setAuth(token, { ...user, email: newEmail.toLowerCase().trim() });
      }
      setShowEmailVerify(false);
      setNewEmail('');
      setNewEmailOk(false);
      setNewEmailError('');
      setEmailVerifyCode('');
      showToast('Email address updated successfully.');
    } catch (err) {
      setEmailVerifyError(err.response?.data?.error || err.response?.data?.message || 'Invalid or expired code.');
    } finally { setEmailVerifyLoading(false); }
  };

  const handleResendEmailCode = async () => {
    if (emailResendCooldown > 0) return;
    setEmailVerifyLoading(true);
    setEmailVerifyError('');
    try {
      await api.post('/verification/send', { email: newEmail.toLowerCase().trim(), name: formData.first_name });
      setEmailVerifyCode('');
      startEmailExpiry();
      setEmailVerifySuccess('A new code was sent to your new email.');
      setTimeout(() => setEmailVerifySuccess(''), 4000);
      setEmailResendCooldown(60);
      const iv = setInterval(() => {
        setEmailResendCooldown(prev => { if (prev <= 1) { clearInterval(iv); return 0; } return prev - 1; });
      }, 1000);
    } catch (err) {
      setEmailVerifyError(err.response?.data?.error || 'Failed to resend code.');
    } finally { setEmailVerifyLoading(false); }
  };

  const toastTimer = useRef(null);
  const showToast = (msg) => {
    setSuccess(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setSuccess(''), 4000);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;

    if (canEditProfile) {
      if (!formData.first_name.trim()) { setFieldErrors(p => ({ ...p, first_name: 'First name is required' })); return; }
      if (!formData.last_name.trim()) { setFieldErrors(p => ({ ...p, last_name: 'Last name is required' })); return; }
      if (formData.phone && !/^09\d{9}$/.test(formData.phone)) { setFieldErrors(p => ({ ...p, phone: 'Phone must be 11 digits starting with 09' })); return; }
      if (['first_name', 'middle_name', 'last_name', 'phone'].some(k => fieldErrors[k])) { setError('Please fix the highlighted fields.'); return; }
    }

    const changingPassword = !!(formData.new_password || formData.current_password);
    if (changingPassword) {
      if (!formData.current_password) { setFieldErrors(p => ({ ...p, current_password: 'Current password is required' })); return; }
      if (!formData.new_password) { setFieldErrors(p => ({ ...p, new_password: 'New password is required' })); return; }
      const errs = validatePassword(formData.new_password);
      if (errs.length > 0) { setError('New password does not meet the requirements.'); return; }
      if (formData.new_password !== formData.confirm_password) { setFieldErrors(p => ({ ...p, confirm_password: 'Passwords do not match' })); return; }
    }

    if (!canEditProfile && !changingPassword) {
      setError('Fill in the password fields to save changes.');
      return;
    }

    const payload = {};
    if (canEditProfile) {
      if (!nameLocked) {
        payload.first_name  = formData.first_name;
        payload.middle_name = formData.middle_name;
        payload.last_name   = formData.last_name;
      }
      payload.phone         = formData.phone;
    }
    // Always include secondary_email regardless of verification status
    payload.secondary_email = formData.secondary_email.trim().toLowerCase() || null;
    if (changingPassword) {
      payload.current_password = formData.current_password;
      payload.password         = formData.new_password;
    }

    // Pet owners must confirm with an emailed code whenever they change anything
    // besides their backup email — a backup-email-only save still goes through instantly.
    const base = initialFormRef.current;
    const nonEmailChanged =
      formData.first_name !== base.first_name ||
      formData.middle_name !== base.middle_name ||
      formData.last_name !== base.last_name ||
      formData.phone !== base.phone;
    const needsOtp = isOwner && (nonEmailChanged || changingPassword);

    if (needsOtp) {
      setLoading(true);
      setError('');
      try {
        await api.post('/verification/send', { email: user.email, name: formData.first_name });
        pendingPayloadRef.current = payload;
        pendingChangingPasswordRef.current = changingPassword;
        setProfileVerifyCode('');
        setProfileVerifyError('');
        setShowProfileVerify(true);
        startProfileExpiry();
      } catch (err) {
        setError(err.response?.data?.error || 'Failed to send verification code.');
      } finally {
        setLoading(false);
      }
      return;
    }

    await performSave(payload, changingPassword);
  };

  const performSave = async (payload, changingPassword) => {
    setLoading(true);
    setError('');
    try {
      let endpoint;
      if (isClinic) endpoint = '/clinics/change-password';
      else if (isAdmin || isSuperAdmin) endpoint = '/officials/change-password';
      else endpoint = `/owners/${user.id}`;

      await api.put(endpoint, payload);

      // Keep the saved login data in sync so the header and navbar show the new name right away
      if (canEditProfile) {
        const token = getToken();
        if (token) {
          setAuth(token, {
            ...user,
            first_name: formData.first_name.trim(),
            middle_name: formData.middle_name.trim(),
            last_name: formData.last_name.trim(),
            phone: formData.phone,
            secondary_email: formData.secondary_email.trim().toLowerCase() || null,
          });
        }
      }

      showToast(changingPassword ? 'Your changes and new password were saved.' : 'Your profile changes were saved.');
      setFormData(prev => ({ ...prev, current_password: '', new_password: '', confirm_password: '' }));
      setPasswordErrors([]);
      setShowPasswords({ current: false, new: false, confirm: false });
      if (canEditProfile) {
        initialFormRef.current = {
          first_name: formData.first_name,
          middle_name: formData.middle_name,
          last_name: formData.last_name,
          phone: formData.phone,
          secondary_email: formData.secondary_email.trim().toLowerCase() || '',
        };
      } else {
        initialFormRef.current = { ...initialFormRef.current, secondary_email: formData.secondary_email.trim().toLowerCase() || '' };
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Update failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const startProfileExpiry = () => {
    setProfileCodeExpiry(120);
    const iv = setInterval(() => {
      setProfileCodeExpiry(prev => { if (prev <= 1) { clearInterval(iv); return 0; } return prev - 1; });
    }, 1000);
  };

  const handleVerifyProfileChanges = async () => {
    if (profileVerifyCode.length !== 6 || profileCodeExpiry === 0 || profileVerifyLoading) return;
    setProfileVerifyLoading(true);
    setProfileVerifyError('');
    try {
      await api.post('/verification/verify', { email: user.email, code: profileVerifyCode });
      setShowProfileVerify(false);
      setProfileVerifyCode('');
      await performSave(pendingPayloadRef.current, pendingChangingPasswordRef.current);
      pendingPayloadRef.current = null;
    } catch (err) {
      setProfileVerifyError(err.response?.data?.error || err.response?.data?.message || 'Invalid or expired code.');
    } finally {
      setProfileVerifyLoading(false);
    }
  };

  const handleResendProfileCode = async () => {
    if (profileResendCooldown > 0) return;
    setProfileVerifyLoading(true);
    setProfileVerifyError('');
    try {
      await api.post('/verification/send', { email: user.email, name: formData.first_name });
      setProfileVerifyCode('');
      startProfileExpiry();
      setProfileResendCooldown(60);
      const iv = setInterval(() => {
        setProfileResendCooldown(prev => { if (prev <= 1) { clearInterval(iv); return 0; } return prev - 1; });
      }, 1000);
    } catch (err) {
      setProfileVerifyError(err.response?.data?.error || 'Failed to resend code.');
    } finally {
      setProfileVerifyLoading(false);
    }
  };

  const handleResetDefault = async () => {
    setResetting(true);
    setError('');
    try {
      const res = await api.put('/officials/reset-password');
      const newPw = res.data?.password || '';
      setConfirmReset(false);
      setResetCredential({ password: newPw });
    } catch (err) {
      setError(err.response?.data?.error || 'Reset failed. Please try again.');
    } finally {
      setResetting(false);
    }
  };

  // NEW — add this block
const copyResetField = async (text, field) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.cssText = 'position:fixed;opacity:0';
        document.body.appendChild(ta);
        ta.focus(); ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedResetField(field);
      setTimeout(() => setCopiedResetField(''), 1500);
    } catch { /* ignore */ }
  };

  const hasUnsavedChanges = () => {
    const base = initialFormRef.current;
    if (canEditProfile) {
      if (formData.first_name !== base.first_name) return true;
      if (formData.middle_name !== base.middle_name) return true;
      if (formData.last_name !== base.last_name) return true;
      if (formData.phone !== base.phone) return true;
    }
    if (formData.secondary_email !== base.secondary_email) return true;
    if (formData.current_password || formData.new_password || formData.confirm_password) return true;
    return false;
  };

  const doNavigateBack = () => {
    const el = document.getElementById('edit-profile-page');
    if (el) {
      el.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
      el.style.opacity = '0';
      el.style.transform = 'translateX(24px)';
      setTimeout(() => navigate(from), 250);
    } else {
      navigate(from);
    }
  };

  const handleBack = () => {
    if (hasUnsavedChanges()) { setShowDiscardConfirm(true); return; }
    doNavigateBack();
  };

  // Password strength
  const pw = formData.new_password;
  const reqs = [
    { key: 'length', label: 'At least 8 characters', pass: pw.length >= 8 },
    { key: 'uppercase', label: 'One uppercase letter', pass: /[A-Z]/.test(pw) },
    { key: 'lowercase', label: 'One lowercase letter', pass: /[a-z]/.test(pw) },
    { key: 'number', label: 'One number', pass: /\d/.test(pw) },
  ];
  const passed = reqs.filter(r => r.pass).length;
  const strength = !pw ? null
    : passed <= 1 ? { label: 'Weak', color: '#dc3545' }
    : passed < 4 ? { label: 'Medium', color: '#e0a800' }
    : { label: 'Strong', color: '#198754' };

  const phoneValid = formData.phone && /^09\d{9}$/.test(formData.phone);
  const confirmMatches = formData.confirm_password && formData.confirm_password === formData.new_password;

  const fieldClass = (name, extra = '') => `ep-input${fieldErrors[name] ? ' err' : ''}${extra}`;

  const FieldError = ({ msg }) => msg
    ? <div className="ep-field-msg err"><i className="fas fa-exclamation-circle" />{msg}</div>
    : null;

  const PasswordInput = (field, name, placeholder, extraClass = '') => (
    <div className="ep-pw">
      <input
        className={fieldClass(name, extraClass)}
        type={showPasswords[field] ? 'text' : 'password'}
        name={name}
        value={formData[name]}
        onChange={handleChange}
        placeholder={placeholder}
        disabled={loading}
        maxLength={64}
        autoComplete={name === 'current_password' ? 'current-password' : 'new-password'}
      />
      <button type="button" className="ep-eye" onClick={() => toggleShow(field)} tabIndex={-1} aria-label={showPasswords[field] ? 'Hide password' : 'Show password'}>
        <i className={`fas fa-eye${showPasswords[field] ? '-slash' : ''}`} />
      </button>
    </div>
  );

  const styles = `
    .ep-page {
      ${darkMode ? `
      --ep-bg: #0d0d0d; --ep-panel: #141414; --ep-line: #262626; --ep-text: #f0f0f0; --ep-muted: #9a9a9a; --ep-faint: #6b6b6b;
      --ep-input: #1a1a1a; --ep-disabled: #171717; --ep-soft: #1e1e1e;` : `
      --ep-bg: #ffffff; --ep-panel: #ffffff; --ep-line: #e9ecef; --ep-text: #1f2328; --ep-muted: #6b7280; --ep-faint: #9ca3af;
      --ep-input: #ffffff; --ep-disabled: #f6f7f9; --ep-soft: #f3f4f6;`}
      min-height: 100vh; background: var(--ep-bg); padding-top: 64px;
      animation: epSlide 0.4s cubic-bezier(0.4,0,0.2,1);
    }
    @keyframes epSlide { from { opacity: 0; transform: translateX(24px); } to { opacity: 1; transform: translateX(0); } }
    @keyframes epIn { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
    @keyframes epToast { from { opacity: 0; transform: translate(-50%, -12px); } to { opacity: 1; transform: translate(-50%, 0); } }
    @keyframes epDots { 0%, 60%, 100% { transform: translateY(0); opacity: 0.5; } 30% { transform: translateY(-4px); opacity: 1; } }

    .ep-wrap { max-width: 760px; padding-top: 1.5rem; padding-bottom: 3rem; }
    .ep-wrap { zoom: 0.75; }
    @media (min-width: 1600px) { .ep-wrap { zoom: 0.9; } }
    @media (min-width: 1920px) { .ep-wrap { zoom: 1; } }
    @media (max-width: 768px) { .ep-wrap { zoom: 1; } }
    .ep-anim { animation: epIn 0.45s ease-out backwards; animation-delay: var(--d, 0s); }

    .ep-back { display: inline-flex; align-items: center; gap: 0.45rem; border: none; background: none; padding: 0.3rem 0.5rem 0.3rem 0; color: var(--ep-muted); font-size: 0.86rem; font-weight: 600; margin-bottom: 0.75rem; transition: color 0.15s ease; }
    .ep-back:hover { color: var(--ep-text); }
    .ep-back i { font-size: 0.78rem; transition: transform 0.15s ease; }
    .ep-back:hover i { transform: translateX(-3px); }
    .ep-title { font-weight: 700; color: var(--ep-text); font-size: 1.75rem; margin: 0; }
    .ep-sub { color: var(--ep-muted); font-size: 0.93rem; margin: 0.15rem 0 1.5rem; }

    .ep-panel { background: var(--ep-panel); border: 1px solid var(--ep-line); border-radius: 14px; box-shadow: 0 1px 3px rgba(16,24,40,0.04); margin-bottom: 1rem; }
    .ep-panel-head { display: flex; align-items: center; gap: 0.75rem; padding: 1rem 1.25rem; border-bottom: 1px solid var(--ep-line); }
    .ep-head-ic { width: 36px; height: 36px; border-radius: 10px; background: color-mix(in srgb, var(--c) 14%, transparent); color: var(--c); display: flex; align-items: center; justify-content: center; font-size: 0.88rem; flex-shrink: 0; }
    .ep-panel-title { font-weight: 700; color: var(--ep-text); font-size: 0.98rem; }
    .ep-panel-sub { font-size: 0.8rem; color: var(--ep-muted); }
    .ep-panel-body { padding: 1.15rem 1.25rem 1.25rem; }

    .ep-profile { display: flex; align-items: center; gap: 1rem; padding: 1.25rem; }
    .ep-avatar { width: 60px; height: 60px; border-radius: 50%; background: var(--av-bg); color: var(--av-fg); display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 1.15rem; flex-shrink: 0; }
    .ep-name { font-weight: 700; font-size: 1.15rem; color: var(--ep-text); line-height: 1.25; }
    .ep-email { font-size: 0.85rem; color: var(--ep-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ep-chips { display: flex; flex-wrap: wrap; gap: 0.35rem; margin-top: 0.4rem; }
    .ep-chip { display: inline-flex; align-items: center; gap: 0.35rem; font-size: 0.72rem; font-weight: 700; padding: 0.2rem 0.6rem; border-radius: 999px; white-space: nowrap; color: var(--c); background: color-mix(in srgb, var(--c) 13%, transparent); }
    .ep-chip i { font-size: 0.66rem; }

    .ep-note { display: flex; gap: 0.6rem; align-items: flex-start; padding: 0.7rem 0.85rem; border-radius: 10px; font-size: 0.84rem; line-height: 1.45; margin-bottom: 1rem; }
    .ep-note i { margin-top: 3px; }
    .ep-note.info { background: var(--ep-soft); color: var(--ep-muted); }
    .ep-note.info i { color: var(--ep-faint); }
    .ep-note.lock { background: rgba(255,193,7,0.12); color: ${darkMode ? '#ffd24d' : '#8a6500'}; }
    .ep-note.error { background: rgba(220,53,69,0.08); color: #dc3545; border: 1px solid rgba(220,53,69,0.2); }

    .ep-label { display: block; font-size: 0.8rem; font-weight: 600; color: var(--ep-text); margin-bottom: 0.35rem; }
    .ep-label .req { color: #dc3545; margin-left: 2px; }
    .ep-label .opt { color: var(--ep-faint); font-weight: 500; margin-left: 4px; }
    .ep-input { width: 100%; height: 42px; border: 1px solid ${darkMode ? '#2f2f2f' : '#dfe2e6'}; border-radius: 10px; background: var(--ep-input); padding: 0 0.85rem; font-size: 0.9rem; color: var(--ep-text); outline: none; transition: border-color 0.15s ease, box-shadow 0.15s ease; }
    .ep-input::placeholder { color: var(--ep-faint); }
    .ep-input:focus { border-color: #e0a800; box-shadow: 0 0 0 3px rgba(255,193,7,0.2); }
    .ep-input.err, .ep-input.err:focus { border-color: #dc3545; box-shadow: 0 0 0 3px rgba(220,53,69,0.12); }
    .ep-input.ok { border-color: #198754; }
    .ep-input:disabled, .ep-input[readonly] { background: var(--ep-disabled); color: var(--ep-muted); cursor: not-allowed; }
    .ep-input[readonly]:focus { border-color: ${darkMode ? '#2f2f2f' : '#dfe2e6'}; box-shadow: none; }
    .ep-field { margin-bottom: 1rem; }
    .ep-field-msg { display: flex; align-items: center; gap: 0.35rem; font-size: 0.77rem; margin-top: 0.3rem; color: var(--ep-faint); }
    .ep-field-msg.err { color: #dc3545; }
    .ep-field-msg.ok { color: #198754; }
    .ep-pw { position: relative; }
    .ep-pw .ep-input { padding-right: 2.6rem; }
    .ep-eye { position: absolute; right: 4px; top: 50%; transform: translateY(-50%); width: 34px; height: 34px; border: none; border-radius: 8px; background: transparent; color: var(--ep-faint); }
    .ep-eye:hover { background: var(--ep-soft); color: var(--ep-text); }

    .ep-reqs { border: 1px solid var(--ep-line); border-radius: 10px; padding: 0.8rem 0.9rem; margin-bottom: 0.25rem; }
    .ep-reqs-head { display: flex; align-items: center; justify-content: space-between; font-size: 0.78rem; font-weight: 700; color: var(--ep-muted); margin-bottom: 0.5rem; }
    .ep-bar { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; margin-bottom: 0.65rem; }
    .ep-bar span { height: 4px; border-radius: 2px; background: var(--ep-soft); transition: background 0.25s ease; }
    .ep-req-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0.3rem 1rem; }
    .ep-req { display: flex; align-items: center; gap: 0.45rem; font-size: 0.8rem; color: var(--ep-faint); transition: color 0.2s ease; }
    .ep-req.pass { color: #198754; }
    .ep-req i { font-size: 0.75rem; width: 14px; text-align: center; }

    .ep-actions { display: flex; justify-content: flex-end; gap: 0.5rem; margin-top: 0.25rem; margin-bottom: 1.5rem; }
    .ep-btn { display: inline-flex; align-items: center; justify-content: center; gap: 0.45rem; height: 42px; padding: 0 1.15rem; border-radius: 10px; border: 1px solid transparent; font-weight: 600; font-size: 0.9rem; white-space: nowrap; transition: background 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease; }
    .ep-btn.primary { background: #ffc107; color: #1f2328; min-width: 150px; }
    .ep-btn.primary:hover:not(:disabled) { background: #f0b400; box-shadow: 0 6px 16px rgba(255,193,7,0.35); transform: translateY(-1px); }
    .ep-btn.ghost { background: var(--ep-panel); border-color: var(--ep-line); color: var(--ep-text); }
    .ep-btn.ghost:hover:not(:disabled) { background: var(--ep-soft); }
    .ep-btn.danger { background: transparent; border-color: rgba(220,53,69,0.35); color: #dc3545; }
    .ep-btn.danger:hover:not(:disabled) { background: rgba(220,53,69,0.08); }
    .ep-btn.danger-solid { background: #dc3545; color: #fff; }
    .ep-btn.danger-solid:hover:not(:disabled) { background: #bb2d3b; }
    .ep-btn:disabled { opacity: 0.6; cursor: not-allowed; }
    .ep-dots { display: inline-flex; gap: 5px; }
    .ep-dots span { width: 6px; height: 6px; border-radius: 50%; background: currentColor; animation: epDots 1.2s ease-in-out infinite; }
    .ep-dots span:nth-child(2) { animation-delay: 0.15s; }
    .ep-dots span:nth-child(3) { animation-delay: 0.3s; }

    .ep-danger { border-color: rgba(220,53,69,0.3); }
    .ep-danger-row { display: flex; align-items: center; justify-content: space-between; gap: 1rem; flex-wrap: wrap; }
    .ep-danger-text { font-size: 0.85rem; color: var(--ep-muted); max-width: 440px; }
    .ep-danger-text strong { color: var(--ep-text); }
    .ep-confirm { margin-top: 0.9rem; padding: 0.85rem 0.95rem; border-radius: 10px; background: rgba(220,53,69,0.07); border: 1px solid rgba(220,53,69,0.2); display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; flex-wrap: wrap; font-size: 0.85rem; color: #dc3545; font-weight: 600; }

    .ep-toast { position: fixed; top: 84px; left: 50%; transform: translateX(-50%); z-index: 99999; min-width: 320px; max-width: 480px; display: flex; align-items: center; gap: 0.75rem; padding: 0.85rem 1rem; background: #fff; border: 1px solid #e9ecef; border-left: 4px solid #198754; border-radius: 12px; box-shadow: 0 16px 40px rgba(16,24,40,0.16); animation: epToast 0.35s ease-out; }
    .ep-toast .ic { width: 34px; height: 34px; border-radius: 50%; background: rgba(25,135,84,0.12); color: #198754; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .ep-toast .t { font-weight: 700; color: #1f2328; font-size: 0.92rem; }
    .ep-toast .d { color: #6b7280; font-size: 0.84rem; }
    .ep-toast-close { border: none; background: transparent; color: #9ca3af; width: 28px; height: 28px; border-radius: 7px; }
    .ep-toast-close:hover { background: #f3f4f6; color: #1f2328; }

    .ep-back:focus-visible, .ep-btn:focus-visible, .ep-eye:focus-visible, .ep-toast-close:focus-visible { outline: 2px solid #e0a800; outline-offset: 2px; }

    @media (max-width: 768px) {
      .ep-wrap { padding: 1rem 1rem 6rem; }
      .ep-title { font-size: 1.4rem; }
      .ep-sub { font-size: 0.85rem; margin-bottom: 1rem; }
      .ep-panel-head, .ep-panel-body, .ep-profile { padding-left: 1rem; padding-right: 1rem; }
      .ep-avatar { width: 50px; height: 50px; font-size: 1rem; }
      .ep-req-grid { grid-template-columns: 1fr; }
      .ep-actions { flex-direction: column-reverse; }
      .ep-actions .ep-btn { width: 100%; }
      .ep-toast { min-width: 0; width: calc(100% - 2rem); top: 76px; }
    }
    @media (prefers-reduced-motion: reduce) {
      .ep-page, .ep-anim, .ep-toast, .ep-dots span { animation: none !important; }
    }
  `;

  return (
    <div id="edit-profile-page" className="ep-page">
      <style>{styles}</style>

      {success && (
        <div className="ep-toast" role="status" aria-live="polite">
          <div className="ic"><i className="fas fa-check" /></div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="t">Success</div>
            <div className="d">{success}</div>
          </div>
          <button type="button" className="ep-toast-close" onClick={() => setSuccess('')} aria-label="Dismiss">
            <i className="fas fa-times" />
          </button>
        </div>
      )}

      <Container className="ep-wrap">
        <button type="button" className="ep-back ep-anim" onClick={handleBack}>
          <i className="fas fa-arrow-left" />Back
        </button>

        <div className="ep-anim" style={{ '--d': '0.04s' }}>
          <h2 className="ep-title">Account settings</h2>
          <p className="ep-sub">
            {canEditProfile ? 'Update your personal details and password.' : 'View your account details and change your password.'}
          </p>
        </div>

        {/* Profile summary */}
        <div className="ep-panel ep-anim" style={{ '--d': '0.08s' }}>
          <div className="ep-profile">
            <div className="ep-avatar" style={
              isClinic ? { '--av-bg': 'rgba(34,197,94,0.12)', '--av-fg': darkMode ? '#4ade80' : '#15803d' }
              : isSuperAdmin ? { '--av-bg': 'rgba(239,68,68,0.12)', '--av-fg': darkMode ? '#f87171' : '#b91c1c' }
              : { '--av-bg': 'rgba(255,193,7,0.18)', '--av-fg': darkMode ? '#ffd24d' : '#8a6700' }
            }>{initials}</div>
            <div style={{ minWidth: 0 }}>
              <div className="ep-name">{displayName}</div>
              <div className="ep-email">{user?.email || '—'}</div>
              <div className="ep-chips">
                <span className="ep-chip" style={{ '--c': darkMode ? '#ffd24d' : '#b88a00' }}>
                  <i className={`fas ${isClinic ? 'fa-hospital' : isSuperAdmin ? 'fa-crown' : isAdmin ? 'fa-user-shield' : 'fa-user'}`} />{roleLabel}
                </span>
                {verif && (
                  <span className="ep-chip" style={{ '--c': verif.color }}>
                    <i className={`fas ${verif.icon}`} />{verif.label}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {error && (
          <div className="ep-note error ep-anim" role="alert">
            <i className="fas fa-exclamation-circle" />
            <span style={{ flex: 1 }}>{error}</span>
            <button type="button" className="ep-eye" style={{ position: 'static', transform: 'none', width: 24, height: 24, color: '#dc3545' }} onClick={() => setError('')} aria-label="Dismiss error">
              <i className="fas fa-times" />
            </button>
          </div>
        )}

        <Form onSubmit={handleSubmit} noValidate>

          {/* Profile information — community, admin (read only) */}
          {!isClinic && !isSuperAdmin && (
            <div className="ep-panel ep-anim" style={{ '--d': '0.12s' }}>
              <div className="ep-panel-head">
                <div className="ep-head-ic" style={{ '--c': '#e0a800' }}><i className="fas fa-address-card" /></div>
                <div>
                  <div className="ep-panel-title">Profile information</div>
                  <div className="ep-panel-sub">Your name and contact number.</div>
                </div>
              </div>
              <div className="ep-panel-body">
                {lockedHint && (
                  <div className="ep-note lock"><i className="fas fa-lock" /><span>{lockedHint}</span></div>
                )}

                <div className="ep-field">
                  <label className="ep-label" htmlFor="ep-email">Email</label>
                  <input id="ep-email" className="ep-input" type="email" value={user?.email || ''} readOnly />
                  {isOwner ? (
                    <div className="ep-field-msg"><i className="fas fa-info-circle" />To change your email, use the field below</div>
                  ) : (
                    <div className="ep-field-msg"><i className="fas fa-lock" />Email can't be changed</div>
                  )}
                </div>

                {isOwner && (
                  <div className="ep-field">
                    <label className="ep-label">New email address<span className="opt">(optional)</span></label>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <div style={{ position: 'relative', flex: 1 }}>
                        <input
                          className={`ep-input${newEmailError && newEmailError !== 'checking' ? ' err' : newEmailOk ? ' ok' : ''}`}
                          type="email"
                          value={newEmail}
                          onChange={e => { setNewEmail(e.target.value); validateNewEmail(e.target.value); }}
                          placeholder="newemail@gmail.com"
                          disabled={emailVerifyLoading}
                          maxLength={150}
                        />
                        {newEmailChecking && (
                          <span style={{ position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#e0a800', fontSize: '0.8rem' }}>
                            <i className="fas fa-circle-notch fa-spin" />
                          </span>
                        )}
                        {!newEmailChecking && newEmail && (
                          <span style={{ position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)', fontSize: '0.85rem' }}>
                            {newEmailOk
                              ? <i className="fas fa-check-circle" style={{ color: '#198754' }} />
                              : newEmailError && newEmailError !== 'checking' ? <i className="fas fa-times-circle" style={{ color: '#dc3545' }} /> : null}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        className="ep-btn primary"
                        style={{ minWidth: 'auto', padding: '0 1rem', whiteSpace: 'nowrap' }}
                        disabled={!newEmailOk || newEmailChecking || emailVerifyLoading}
                        onClick={handleSendEmailVerification}
                      >
                        {emailVerifyLoading ? <span className="ep-dots"><span /><span /><span /></span> : <><i className="fas fa-envelope" />Verify</>}
                      </button>
                    </div>
                    {newEmailError && newEmailError !== 'checking'
                      ? <div className="ep-field-msg err"><i className="fas fa-exclamation-circle" />{newEmailError}</div>
                      : newEmailOk
                      ? <div className="ep-field-msg ok"><i className="fas fa-check-circle" />Email available — click Verify to send a code</div>
                      : <div className="ep-field-msg"><i className="fas fa-info-circle" />Enter a new email and verify it to update your address</div>}
                  </div>
                )}

                <Row className="g-3 mb-3">
                  <Col xs={12} md={4}>
                    <label className="ep-label" htmlFor="ep-first">First name{canEditProfile && <span className="req">*</span>}</label>
                    <input id="ep-first" className={fieldClass('first_name')} type="text" name="first_name" value={formData.first_name}
                      onChange={handleChange} onKeyDown={blockDigits} onBlur={handleNameBlur('first_name')}
onPaste={(e) => { const t = e.clipboardData.getData('text'); if (/[0-9]/.test(t)) e.preventDefault(); }}
placeholder="First name" disabled={loading || profileFieldsDisabled || nameLocked} maxLength={30} />
                    <FieldError msg={fieldErrors.first_name} />
                  </Col>
                  <Col xs={12} md={4}>
                    <label className="ep-label" htmlFor="ep-middle">Middle name{canEditProfile && <span className="opt">(optional)</span>}</label>
                    <input id="ep-middle" className={fieldClass('middle_name')} type="text" name="middle_name" value={formData.middle_name}
                      onChange={handleChange} onKeyDown={blockDigits} onBlur={handleNameBlur('middle_name')}
onPaste={(e) => { const t = e.clipboardData.getData('text'); if (/[0-9]/.test(t)) e.preventDefault(); }}
placeholder={profileFieldsDisabled || nameLocked ? '—' : 'Middle name'} disabled={loading || profileFieldsDisabled || nameLocked} maxLength={30} />
                    <FieldError msg={fieldErrors.middle_name} />
                  </Col>
                  <Col xs={12} md={4}>
                    <label className="ep-label" htmlFor="ep-last">Last name{canEditProfile && <span className="req">*</span>}</label>
                    <input id="ep-last" className={fieldClass('last_name')} type="text" name="last_name" value={formData.last_name}
                      onChange={handleChange} onKeyDown={blockDigits} onBlur={handleNameBlur('last_name')}
onPaste={(e) => { const t = e.clipboardData.getData('text'); if (/[0-9]/.test(t)) e.preventDefault(); }}
placeholder="Last name" disabled={loading || profileFieldsDisabled || nameLocked} maxLength={30} />
                    <FieldError msg={fieldErrors.last_name} />
                  </Col>
                </Row>

                <Row className="g-3 mb-0">
                  <Col xs={12} md={6}>
                    <label className="ep-label" htmlFor="ep-phone">Phone number</label>
                    <input id="ep-phone" className={fieldClass('phone', phoneValid && !profileFieldsDisabled ? ' ok' : '')} type="tel" name="phone" value={formData.phone}
                      onChange={handleChange} placeholder="09123456789" disabled={loading || profileFieldsDisabled} maxLength={11} inputMode="numeric"
                      onKeyDown={(e) => { if (!/[0-9]/.test(e.key) && !['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.key) && !e.ctrlKey && !e.metaKey) e.preventDefault(); }}
onPaste={(e) => { const t = e.clipboardData.getData('text'); if (/\D/.test(t)) e.preventDefault(); }} />
                    {fieldErrors.phone
                      ? <FieldError msg={fieldErrors.phone} />
                      : canEditProfile && <div className="ep-field-msg">11 digits, starting with 09</div>}
                  </Col>
                  {isOwner && (
                    <Col xs={12} md={6}>
                      <label className="ep-label" htmlFor="ep-secondary-email">
                        Backup email<span className="opt">(optional)</span>
                      </label>
                      <div style={{ position: 'relative' }}>
                        <input
                          id="ep-secondary-email"
                          className={fieldClass('secondary_email',
                            formData.secondary_email && !fieldErrors.secondary_email && secondaryEmailOk ? ' ok' : ''
                          )}
                          type="email"
                          name="secondary_email"
                          value={formData.secondary_email}
                          onChange={handleChange}
                          placeholder="backup@gmail.com"
                          disabled={loading}
                          maxLength={150}
                        />
                        {secondaryEmailChecking && (
                          <span style={{ position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#e0a800', fontSize: '0.8rem' }}>
                            <i className="fas fa-circle-notch fa-spin" />
                          </span>
                        )}
                        {!secondaryEmailChecking && formData.secondary_email && (
                          <span style={{ position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)', fontSize: '0.85rem' }}>
                            {secondaryEmailOk
                              ? <i className="fas fa-check-circle" style={{ color: '#198754' }} />
                              : fieldErrors.secondary_email ? <i className="fas fa-times-circle" style={{ color: '#dc3545' }} /> : null}
                          </span>
                        )}
                      </div>
                      {fieldErrors.secondary_email
                        ? <FieldError msg={fieldErrors.secondary_email} />
                        : secondaryEmailOk
                          ? <div className="ep-field-msg ok"><i className="fas fa-check-circle" />Looks good!</div>
                          : <div className="ep-field-msg"><i className="fas fa-info-circle" />Used for account recovery only</div>}
                    </Col>
                  )}
                </Row>
              </div>
            </div>
          )}

          {/* Account — clinic */}
          {isClinic && (
            <div className="ep-panel ep-anim" style={{ '--d': '0.12s' }}>
              <div className="ep-panel-head">
                <div className="ep-head-ic" style={{ '--c': '#0d6efd' }}><i className="fas fa-hospital" /></div>
                <div>
                  <div className="ep-panel-title">Clinic account</div>
                  <div className="ep-panel-sub">The email you use to sign in.</div>
                </div>
              </div>
              <div className="ep-panel-body">
                <label className="ep-label" htmlFor="ep-email">Email</label>
                <input id="ep-email" className="ep-input" type="email" value={user?.email || ''} readOnly />
                <div className="ep-field-msg"><i className="fas fa-lock" />Email can't be changed</div>
              </div>
            </div>
          )}

          {/* Password */}
          <div className="ep-panel ep-anim" style={{ '--d': '0.16s' }}>
            <div className="ep-panel-head">
              <div className="ep-head-ic" style={{ '--c': '#198754' }}><i className="fas fa-key" /></div>
              <div>
                <div className="ep-panel-title">Change password</div>
                <div className="ep-panel-sub">
                  {canEditProfile ? "Leave these empty if you don't want to change your password." : 'Enter your current password, then choose a new one.'}
                </div>
              </div>
            </div>
            <div className="ep-panel-body">
              <div className="ep-field" style={{ maxWidth: 340 }}>
                <label className="ep-label">Current password</label>
                {PasswordInput('current', 'current_password', 'Enter current password')}
                <FieldError msg={fieldErrors.current_password} />
              </div>

              <Row className="g-3 mb-3">
                <Col xs={12} md={6}>
                  <label className="ep-label">New password</label>
                  {PasswordInput('new', 'new_password', 'New password')}
                  <FieldError msg={fieldErrors.new_password} />
                </Col>
                <Col xs={12} md={6}>
                  <label className="ep-label">Confirm new password</label>
                  {PasswordInput('confirm', 'confirm_password', 'Repeat new password', confirmMatches ? ' ok' : '')}
                  {fieldErrors.confirm_password
                    ? <FieldError msg={fieldErrors.confirm_password} />
                    : confirmMatches && <div className="ep-field-msg ok"><i className="fas fa-check-circle" />Passwords match</div>}
                </Col>
              </Row>

              {pw && (
                <div className="ep-reqs">
                  <div className="ep-reqs-head">
                    <span>Password strength</span>
                    <span style={{ color: strength.color }}>{strength.label}</span>
                  </div>
                  <div className="ep-bar">
                    {[0, 1, 2, 3].map(i => <span key={i} style={i < passed ? { background: strength.color } : undefined} />)}
                  </div>
                  <div className="ep-req-grid">
                    {reqs.map(r => (
                      <div key={r.key} className={`ep-req${r.pass ? ' pass' : ''}`}>
                        <i className={`fas ${r.pass ? 'fa-check-circle' : 'fa-circle'}`} style={r.pass ? undefined : { fontSize: '0.45rem' }} />{r.label}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="ep-actions ep-anim" style={{ '--d': '0.2s' }}>
            <button type="button" className="ep-btn ghost" onClick={handleBack} disabled={loading}>Cancel</button>
            <button type="submit" className="ep-btn primary" disabled={loading || resetting}>
              {loading
                ? <span className="ep-dots" aria-label="Saving"><span /><span /><span /></span>
                : <><i className="fas fa-check" />Save changes</>}
            </button>
          </div>
        </Form>

        {/* Super admin — reset to default */}
        {isSuperAdmin && (
          <div className="ep-panel ep-danger ep-anim" style={{ '--d': '0.24s' }}>
            <div className="ep-panel-head" style={{ borderColor: 'rgba(220,53,69,0.18)' }}>
              <div className="ep-head-ic" style={{ '--c': '#dc3545' }}><i className="fas fa-exclamation-triangle" /></div>
              <div>
                <div className="ep-panel-title">Reset to default password</div>
                <div className="ep-panel-sub">Only use this if you're locked out.</div>
              </div>
            </div>
            <div className="ep-panel-body">
              <div className="ep-danger-row">
                <div className="ep-danger-text">
                  Your password will be reset to a secure random password. Save it somewhere safe — you won't see it again.                </div>
                {!confirmReset && (
                  <button type="button" className="ep-btn danger" onClick={() => setConfirmReset(true)} disabled={loading || resetting}>
                    <i className="fas fa-undo" />Reset password
                  </button>
                )}
              </div>
              
            </div>
          </div>
        )}
      </Container>
{resetCredential && (
  <div style={{
    position: 'fixed', inset: 0, zIndex: 1070,
    background: 'rgba(0,0,0,0.45)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  }}>
    <div style={{
      zoom: 0.75,
      background: darkMode ? '#141414' : '#fff', borderRadius: '20px', padding: '2rem',
      maxWidth: '460px', width: 'calc(100% - 2rem)',
      boxShadow: '0 24px 60px rgba(0,0,0,0.2)',
      textAlign: 'center', animation: 'epIn 0.3s ease-out',
    }}>
      <div style={{
        width: '58px', height: '58px', borderRadius: '16px',
        background: 'rgba(25,135,84,0.12)', margin: '0 auto 1rem',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: '1.5rem', color: '#198754',
      }}>
        <i className="fas fa-check-circle" />
      </div>
      <h5 style={{ fontWeight: '700', color: darkMode ? '#f0f0f0' : '#1a1a1a', marginBottom: '0.4rem' }}>Password reset successfully</h5>
      <p style={{ fontSize: '0.88rem', color: darkMode ? '#9a9a9a' : '#6b7280', lineHeight: 1.55, marginBottom: '1.25rem' }}>
        Your new password is shown below. Copy it now — it won't be shown again.
      </p>

      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.6rem',
        padding: '0.65rem 0.85rem', border: `1.5px solid ${darkMode ? '#2f2f2f' : '#e5e7eb'}`,
        borderRadius: '10px', background: darkMode ? '#1a1a1a' : '#fafbfc',
        marginBottom: '1.5rem', textAlign: 'left',
      }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#9ca3af', marginBottom: '0.2rem' }}>New password</div>
          <div style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', fontSize: '1rem', fontWeight: 600, color: darkMode ? '#f0f0f0' : '#1f2328', wordBreak: 'break-all' }}>
            {resetCredential.password}
          </div>
        </div>
        <button
          type="button"
          onClick={() => copyResetField(resetCredential.password, 'pw')}
          style={{
            flexShrink: 0, border: 'none', borderRadius: '8px', padding: '0.4rem 0.7rem',
            background: copiedResetField === 'pw' ? '#198754' : (darkMode ? '#262626' : '#f3f4f6'),
            color: copiedResetField === 'pw' ? '#fff' : (darkMode ? '#f0f0f0' : '#1f2328'),
            fontSize: '0.78rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.35rem',
            transition: 'background 0.15s ease, color 0.15s ease', cursor: 'pointer',
          }}
        >
          <i className={`fas ${copiedResetField === 'pw' ? 'fa-check' : 'fa-copy'}`} />
          {copiedResetField === 'pw' ? 'Copied' : 'Copy'}
        </button>
      </div>

      <button
        onClick={() => { setResetCredential(null); setCopiedResetField(''); }}
        style={{
          width: '100%', height: '44px', borderRadius: '12px',
          border: 'none', background: '#ffc107',
          color: '#1f2328', fontWeight: '700', fontSize: '0.9rem',
          cursor: 'pointer',
        }}>
        Done
      </button>
    </div>
  </div>
)}
{confirmReset && (
  <div style={{
    position: 'fixed', inset: 0, zIndex: 1070,
    background: 'rgba(0,0,0,0.45)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  }}>
    <div style={{
      zoom: 0.75,
      background: darkMode ? '#141414' : '#fff', borderRadius: '20px', padding: '2rem',
      maxWidth: '400px', width: 'calc(100% - 2rem)',
      boxShadow: '0 24px 60px rgba(0,0,0,0.2)',
      textAlign: 'center', animation: 'epIn 0.3s ease-out',
    }}>
      <div style={{
        width: '60px', height: '60px', borderRadius: '16px',
        background: 'rgba(239,68,68,0.12)', margin: '0 auto 1rem',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: '1.5rem', color: '#dc3545',
      }}>
        <i className="fas fa-undo" />
      </div>
      <h5 style={{ fontWeight: '700', color: darkMode ? '#f0f0f0' : '#1a1a1a', marginBottom: '0.4rem' }}>Reset your password?</h5>
      <p style={{ fontSize: '0.88rem', color: darkMode ? '#9a9a9a' : '#6b7280', lineHeight: 1.55, marginBottom: '1.5rem' }}>
        Your current password will stop working. A new random password will be generated — save it somewhere safe.
      </p>
      <div style={{ display: 'flex', gap: '0.65rem' }}>
        <button
          onClick={() => setConfirmReset(false)}
          disabled={resetting}
          style={{
            flex: 1, height: '44px', borderRadius: '12px',
            border: `1.5px solid ${darkMode ? '#2f2f2f' : '#e5e7eb'}`, background: darkMode ? '#1a1a1a' : '#fff',
            color: darkMode ? '#f0f0f0' : '#1a1a1a', fontWeight: '600', fontSize: '0.9rem',
            cursor: 'pointer', opacity: resetting ? 0.6 : 1,
          }}>
          Cancel
        </button>
        <button
          onClick={handleResetDefault}
          disabled={resetting}
          style={{
            flex: 1, height: '44px', borderRadius: '12px',
            border: 'none', background: '#dc3545',
            color: '#fff', fontWeight: '700', fontSize: '0.9rem',
            cursor: 'pointer', opacity: resetting ? 0.6 : 1,
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.45rem',
          }}>
          {resetting
            ? <span className="ep-dots"><span /><span /><span /></span>
            : <><i className="fas fa-undo" />Yes, reset</>}
        </button>
      </div>
    </div>
  </div>
)}

      {showDiscardConfirm && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 1070,
          background: 'rgba(0,0,0,0.45)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <div style={{
            zoom: 0.75,
            background: darkMode ? '#141414' : '#fff', borderRadius: '20px', padding: '2rem',
            maxWidth: '400px', width: 'calc(100% - 2rem)',
            boxShadow: '0 24px 60px rgba(0,0,0,0.2)',
            textAlign: 'center', animation: 'epIn 0.3s ease-out',
          }}>
            <div style={{
              width: '60px', height: '60px', borderRadius: '16px',
              background: 'rgba(239,68,68,0.12)', margin: '0 auto 1rem',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '1.5rem', color: '#ef4444',
            }}>
              <i className="fas fa-exclamation-triangle" />
            </div>
            <h5 style={{ fontWeight: '700', color: darkMode ? '#f0f0f0' : '#1a1a1a', marginBottom: '0.4rem' }}>Discard your changes?</h5>
            <p style={{ fontSize: '0.88rem', color: darkMode ? '#9a9a9a' : '#6b7280', lineHeight: 1.55, marginBottom: '1.5rem' }}>
              You have unsaved changes. If you leave now, everything you entered will be lost.
            </p>
            <div style={{ display: 'flex', gap: '0.65rem' }}>
              <button
                onClick={() => setShowDiscardConfirm(false)}
                style={{
                  flex: 1, height: '44px', borderRadius: '12px',
                  border: `1.5px solid ${darkMode ? '#2f2f2f' : '#e5e7eb'}`, background: darkMode ? '#1a1a1a' : '#fff',
                  color: darkMode ? '#f0f0f0' : '#1a1a1a', fontWeight: '600', fontSize: '0.9rem',
                  cursor: 'pointer',
                }}>
                Keep editing
              </button>
              <button
                onClick={() => { setShowDiscardConfirm(false); doNavigateBack(); }}
                style={{
                  flex: 1, height: '44px', borderRadius: '12px',
                  border: 'none', background: '#ef4444',
                  color: '#fff', fontWeight: '700', fontSize: '0.9rem',
                  cursor: 'pointer',
                }}>
                Discard
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Email verification modal */}
      {showEmailVerify && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1070, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ zoom: 0.75, background: darkMode ? '#141414' : '#fff', borderRadius: '20px', padding: '2rem', maxWidth: '420px', width: 'calc(100% - 2rem)', boxShadow: '0 24px 60px rgba(0,0,0,0.2)', textAlign: 'center', animation: 'epIn 0.3s ease-out' }}>
            <div style={{ width: '58px', height: '58px', borderRadius: '16px', background: 'rgba(255,193,7,0.14)', margin: '0 auto 1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.5rem', color: '#e0a800' }}>
              <i className="fas fa-envelope-open-text" />
            </div>
            <h5 style={{ fontWeight: '700', color: darkMode ? '#f0f0f0' : '#1a1a1a', marginBottom: '0.4rem' }}>Verify your new email</h5>
            <p style={{ fontSize: '0.88rem', color: darkMode ? '#9a9a9a' : '#6b7280', lineHeight: 1.55, marginBottom: '0.5rem' }}>
              We sent a 6-digit code to
            </p>
            <p style={{ fontWeight: '700', color: '#e0a800', marginBottom: '1.25rem', fontSize: '0.95rem' }}>{newEmail}</p>

            {emailVerifyError && (
              <div style={{ background: 'rgba(220,53,69,0.08)', border: '1px solid rgba(220,53,69,0.25)', borderRadius: '10px', padding: '0.65rem 0.9rem', marginBottom: '1rem', fontSize: '0.85rem', color: '#dc3545', display: 'flex', gap: '0.5rem', alignItems: 'center', textAlign: 'left' }}>
                <i className="fas fa-exclamation-circle" />{emailVerifyError}
              </div>
            )}
            {emailVerifySuccess && (
              <div style={{ background: 'rgba(25,135,84,0.08)', border: '1px solid rgba(25,135,84,0.25)', borderRadius: '10px', padding: '0.65rem 0.9rem', marginBottom: '1rem', fontSize: '0.85rem', color: '#198754', display: 'flex', gap: '0.5rem', alignItems: 'center', textAlign: 'left' }}>
                <i className="fas fa-check-circle" />{emailVerifySuccess}
              </div>
            )}

            {/* OTP boxes */}
            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
              {[0,1,2,3,4,5].map(i => (
                <input
                  key={i}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={emailVerifyCode[i] || ''}
                  disabled={emailVerifyLoading}
                  onChange={e => {
                    const digit = e.target.value.replace(/\D/g, '').slice(-1);
                    const arr = emailVerifyCode.split('');
                    arr[i] = digit || '';
                    const next = arr.join('').slice(0, 6);
                    setEmailVerifyCode(next);
                    if (digit && i < 5) document.getElementById(`ep-otp-${i+1}`)?.focus();
                  }}
                  onKeyDown={e => {
                    if (e.key === 'Backspace' && !emailVerifyCode[i] && i > 0) {
                      document.getElementById(`ep-otp-${i-1}`)?.focus();
                      const arr = emailVerifyCode.split('');
                      arr[i-1] = '';
                      setEmailVerifyCode(arr.join(''));
                      e.preventDefault();
                    }
                  }}
                  onPaste={e => {
                    e.preventDefault();
                    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
                    if (pasted) { setEmailVerifyCode(pasted); document.getElementById(`ep-otp-${Math.min(pasted.length, 5)}`)?.focus(); }
                  }}
                  id={`ep-otp-${i}`}
                  style={{
                    width: '44px', height: '52px', borderRadius: '12px',
                    border: emailVerifyCode[i] ? '2.5px solid #e0a800' : `2.5px dashed ${darkMode ? '#444' : '#d1d5db'}`,
                    fontSize: '1.5rem', fontWeight: 'bold', textAlign: 'center',
                    background: darkMode ? '#1a1a1a' : 'rgba(255,193,7,0.04)',
                    color: darkMode ? '#f0f0f0' : '#1a1a1a', outline: 'none',
                  }}
                />
              ))}
            </div>

            <div style={{ marginBottom: '1.25rem', fontSize: '0.84rem' }}>
              {emailCodeExpiry > 0 ? (
                <span style={{ color: emailCodeExpiry <= 30 ? '#dc3545' : (darkMode ? '#9a9a9a' : '#6b7280'), fontWeight: emailCodeExpiry <= 30 ? '700' : '400' }}>
                  <i className="fas fa-clock me-1" />Code expires in <strong>{formatExpiry(emailCodeExpiry)}</strong>
                </span>
              ) : (
                <span style={{ color: '#dc3545', fontWeight: '700' }}>
                  <i className="fas fa-times-circle me-1" />Code expired — please resend
                </span>
              )}
            </div>

            <button
              type="button"
              className="ep-btn primary"
              style={{ width: '100%', marginBottom: '0.65rem' }}
              disabled={emailVerifyLoading || emailVerifyCode.length !== 6 || emailCodeExpiry === 0}
              onClick={handleVerifyAndChangeEmail}
            >
              {emailVerifyLoading ? <span className="ep-dots"><span /><span /><span /></span> : <><i className="fas fa-check" />Confirm & Update Email</>}
            </button>

            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                type="button"
                className="ep-btn ghost"
                style={{ flex: 1 }}
                disabled={emailVerifyLoading || emailResendCooldown > 0}
                onClick={handleResendEmailCode}
              >
                {emailResendCooldown > 0 ? `Resend in ${emailResendCooldown}s` : <><i className="fas fa-redo" />Resend</>}
              </button>
              <button
                type="button"
                className="ep-btn ghost"
                style={{ flex: 1 }}
                disabled={emailVerifyLoading}
                onClick={() => { setShowEmailVerify(false); setEmailVerifyCode(''); setEmailVerifyError(''); }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Profile-changes verification modal (pet owners only) */}
      {showProfileVerify && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1070, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ zoom: 0.75, background: darkMode ? '#141414' : '#fff', borderRadius: '20px', padding: '2rem', maxWidth: '420px', width: 'calc(100% - 2rem)', boxShadow: '0 24px 60px rgba(0,0,0,0.2)', textAlign: 'center', animation: 'epIn 0.3s ease-out' }}>
            <div style={{ width: '58px', height: '58px', borderRadius: '16px', background: 'rgba(255,193,7,0.14)', margin: '0 auto 1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.5rem', color: '#e0a800' }}>
              <i className="fas fa-shield-alt" />
            </div>
            <h5 style={{ fontWeight: '700', color: darkMode ? '#f0f0f0' : '#1a1a1a', marginBottom: '0.4rem' }}>Confirm these changes</h5>
            <p style={{ fontSize: '0.88rem', color: darkMode ? '#9a9a9a' : '#6b7280', lineHeight: 1.55, marginBottom: '0.5rem' }}>
              We sent a 6-digit code to
            </p>
            <p style={{ fontWeight: '700', color: '#e0a800', marginBottom: '1.25rem', fontSize: '0.95rem' }}>{user?.email}</p>

            {profileVerifyError && (
              <div style={{ background: 'rgba(220,53,69,0.08)', border: '1px solid rgba(220,53,69,0.25)', borderRadius: '10px', padding: '0.65rem 0.9rem', marginBottom: '1rem', fontSize: '0.85rem', color: '#dc3545', display: 'flex', gap: '0.5rem', alignItems: 'center', textAlign: 'left' }}>
                <i className="fas fa-exclamation-circle" />{profileVerifyError}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
              {[0,1,2,3,4,5].map(i => (
                <input
                  key={i}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={profileVerifyCode[i] || ''}
                  disabled={profileVerifyLoading}
                  onChange={e => {
                    const digit = e.target.value.replace(/\D/g, '').slice(-1);
                    const arr = profileVerifyCode.split('');
                    arr[i] = digit || '';
                    const next = arr.join('').slice(0, 6);
                    setProfileVerifyCode(next);
                    if (digit && i < 5) document.getElementById(`ep-potp-${i+1}`)?.focus();
                  }}
                  onKeyDown={e => {
                    if (e.key === 'Backspace' && !profileVerifyCode[i] && i > 0) {
                      document.getElementById(`ep-potp-${i-1}`)?.focus();
                      const arr = profileVerifyCode.split('');
                      arr[i-1] = '';
                      setProfileVerifyCode(arr.join(''));
                      e.preventDefault();
                    }
                  }}
                  onPaste={e => {
                    e.preventDefault();
                    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
                    if (pasted) { setProfileVerifyCode(pasted); document.getElementById(`ep-potp-${Math.min(pasted.length, 5)}`)?.focus(); }
                  }}
                  id={`ep-potp-${i}`}
                  style={{
                    width: '44px', height: '52px', borderRadius: '12px',
                    border: profileVerifyCode[i] ? '2.5px solid #e0a800' : `2.5px dashed ${darkMode ? '#444' : '#d1d5db'}`,
                    fontSize: '1.5rem', fontWeight: 'bold', textAlign: 'center',
                    background: darkMode ? '#1a1a1a' : 'rgba(255,193,7,0.04)',
                    color: darkMode ? '#f0f0f0' : '#1a1a1a', outline: 'none',
                  }}
                />
              ))}
            </div>

            <div style={{ marginBottom: '1.25rem', fontSize: '0.84rem' }}>
              {profileCodeExpiry > 0 ? (
                <span style={{ color: profileCodeExpiry <= 30 ? '#dc3545' : (darkMode ? '#9a9a9a' : '#6b7280'), fontWeight: profileCodeExpiry <= 30 ? '700' : '400' }}>
                  <i className="fas fa-clock me-1" />Code expires in <strong>{formatExpiry(profileCodeExpiry)}</strong>
                </span>
              ) : (
                <span style={{ color: '#dc3545', fontWeight: '700' }}>
                  <i className="fas fa-times-circle me-1" />Code expired — please resend
                </span>
              )}
            </div>

            <button
              type="button"
              className="ep-btn primary"
              style={{ width: '100%', marginBottom: '0.65rem' }}
              disabled={profileVerifyLoading || profileVerifyCode.length !== 6 || profileCodeExpiry === 0}
              onClick={handleVerifyProfileChanges}
            >
              {profileVerifyLoading ? <span className="ep-dots"><span /><span /><span /></span> : <><i className="fas fa-check" />Confirm & Save Changes</>}
            </button>

            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                type="button"
                className="ep-btn ghost"
                style={{ flex: 1 }}
                disabled={profileVerifyLoading || profileResendCooldown > 0}
                onClick={handleResendProfileCode}
              >
                {profileResendCooldown > 0 ? `Resend in ${profileResendCooldown}s` : <><i className="fas fa-redo" />Resend</>}
              </button>
              <button
                type="button"
                className="ep-btn ghost"
                style={{ flex: 1 }}
                disabled={profileVerifyLoading}
                onClick={() => { setShowProfileVerify(false); setProfileVerifyCode(''); setProfileVerifyError(''); pendingPayloadRef.current = null; }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EditProfile;