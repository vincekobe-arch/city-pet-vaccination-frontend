import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Form, Button, Alert, Spinner } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { setAuth } from '../../utils/auth';

const API_BASE_URL = window.location.hostname === 'localhost'
  ? 'http://localhost/city-pet-vaccination-api'
  : 'https://api.petunity-muntinlupacity.com';

const STORAGE_KEY = 'petunity_register_draft';
const loadDraft = () => {
  try { return JSON.parse(sessionStorage.getItem(STORAGE_KEY)) || null; }
  catch { return null; }
};

const Register = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);

  const [formData, setFormData] = useState(() => {
    const d = loadDraft();
    if (d?.step === 2 && d?.formData) return d.formData;
    return {
      username: '',
      email: '',
      password: '',
      confirmPassword: '',
      first_name: '',
      middle_name: '',
      last_name: '',
      suffix: '',
      birthdate: '',
      gender: '',
      genderOther: '',
      phone: '',
    };
  });

  const [verificationCode, setVerificationCode]   = useState('');
    const [showExitConfirm, setShowExitConfirm]     = useState(false);
  const [agreed, setAgreed]                       = useState(false);
  const [showTerms, setShowTerms]                 = useState(false);
  const [loading, setLoading]                     = useState(false);
  const [error, setError]                         = useState('');
  const [success, setSuccess]                     = useState('');
  const otpRefs = React.useRef([]);
  const [passwordErrors, setPasswordErrors]       = useState([]);
  const [resendCooldown, setResendCooldown]       = useState(0);
  const [codeExpiry, setCodeExpiry]               = useState(0);
  const [showPassword, setShowPassword]           = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [usernameError, setUsernameError]         = useState('');
  const [usernameChecking, setUsernameChecking]   = useState(false);
  const [emailError, setEmailError]               = useState('');
  const [emailChecking, setEmailChecking]         = useState(false);
  const [fieldErrors, setFieldErrors]             = useState({});
  const [focusedField, setFocusedField]           = useState(null);
  const [mousePosition, setMousePosition]         = useState({ x: 0, y: 0 });
  const [secondaryEmail, setSecondaryEmail]       = useState('');
  const [secondaryEmailError, setSecondaryEmailError] = useState('');
  const [secondaryEmailChecking, setSecondaryEmailChecking] = useState(false);
  const [secondarySaving, setSecondarySaving]     = useState(false);
  const [registeredToken, setRegisteredToken]     = useState('');
const [registeredUser, setRegisteredUser]       = useState(null);

const fieldRefs = React.useRef({});
const pendingNavRef = React.useRef('/');

const scrollToField = (name) => {
  const el = fieldRefs.current[name];
  if (!el) return;
  const zoom = 0.75;
  const rect = el.getBoundingClientRect();
  const scrollY = window.scrollY + rect.top / zoom - 120;
  window.scrollTo({ top: scrollY, behavior: 'smooth' });
  setTimeout(() => el.focus(), 350);
};

  useEffect(() => {
    const handleMouseMove = (e) => setMousePosition({ x: e.clientX, y: e.clientY });
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  // Warn on browser refresh/tab-close when on step 1 with data filled in
  const hasFormData = !!(formData.first_name || formData.last_name || formData.email || formData.username || formData.phone);

  useEffect(() => {
    if (step !== 1 || !hasFormData) return;
    const handler = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [step, hasFormData]);

  // Intercept browser back button on step 1 when form has data
  useEffect(() => {
    if (step !== 1 || !hasFormData) return;
    // Push a dummy state so there's something to pop back from
    window.history.pushState(null, '', window.location.href);
    const handlePopState = (e) => {
      // Push again to prevent actual navigation
      window.history.pushState(null, '', window.location.href);
      pendingNavRef.current = '/';
      setShowExitConfirm(true);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [step, hasFormData]);

    useEffect(() => {
    if (!secondaryEmail) { setSecondaryEmailError(''); return; }
    const val = secondaryEmail.toLowerCase().trim();
    if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(val)) {
      setSecondaryEmailError('Invalid email format'); return;
    }
    if (!val.split('@')[1]?.endsWith('.com')) {
      setSecondaryEmailError('Email domain must end with .com'); return;
    }
    if (val === formData.email.toLowerCase()) {
      setSecondaryEmailError('Secondary email must be different from your primary email'); return;
    }
    setSecondaryEmailChecking(true);
    const t = setTimeout(async () => {
      try {
        const res = await axios.post(`${API_BASE_URL}/auth/check-email.php`, { email: val }, { headers: { 'Content-Type': 'application/json' } });
        setSecondaryEmailError(res.data.exists ? 'This email is already in use' : '');
      } catch { setSecondaryEmailError(''); }
      finally { setSecondaryEmailChecking(false); }
    }, 400);
    return () => clearTimeout(t);
  }, [secondaryEmail, formData.email]);

  // ── Email availability check ──────────────────────────────
  useEffect(() => {
    const checkEmail = async () => {
      const emailLower = formData.email.toLowerCase().trim();
      if (!emailLower) { setEmailError(''); return; }
      if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(emailLower)) { setEmailError('Invalid email format'); return; }
      if (!emailLower.split('@')[1]?.endsWith('.com')) { setEmailError('Email domain must end with .com'); return; }

      setEmailChecking(true);
      try {
        const res = await axios.post(`${API_BASE_URL}/auth/check-email.php`, { email: emailLower }, { headers: { 'Content-Type': 'application/json' } });
        setEmailError(res.data.exists ? 'This email is already registered' : '');
      } catch { setEmailError(''); }
      finally { setEmailChecking(false); }
    };

    if (formData.email) {
      const t = setTimeout(checkEmail, 300);
      return () => clearTimeout(t);
    } else { setEmailError(''); }
  }, [formData.email]);

  // ── Username availability check ───────────────────────────
  useEffect(() => {
    const checkUsername = async () => {
      if (formData.username.length < 8) { setUsernameError(''); return; }
      if (!/^[a-zA-Z0-9_]+$/.test(formData.username)) { setUsernameError('invalid'); return; }

      setUsernameChecking(true);
      try {
        const res = await axios.post(`${API_BASE_URL}/auth/check-username.php`, { username: formData.username }, { headers: { 'Content-Type': 'application/json' } });
        setUsernameError(res.data.exists ? 'taken' : '');
      } catch { }
      finally { setUsernameChecking(false); }
    };

    if (formData.username) {
      const t = setTimeout(checkUsername, 500);
      return () => clearTimeout(t);
    } else { setUsernameError(''); }
  }, [formData.username]);

  const validatePassword = (pwd) => {
    const errors = [];
    if (pwd.length < 8)       errors.push('length');
    if (!/[A-Z]/.test(pwd))   errors.push('uppercase');
    if (!/[a-z]/.test(pwd))   errors.push('lowercase');
    if (!/\d/.test(pwd))      errors.push('number');
    setPasswordErrors(errors);
  };

  // Save progress only when on step 2 (verification code screen)
  useEffect(() => {
    if (step !== 2) return;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
        step: 2,
        formData: { ...formData, password: '', confirmPassword: '' },
        verificationCode,
      }));
    } catch { /* storage unavailable, ignore */ }
  }, [step, formData, verificationCode]);

  // Clear draft when leaving step 2 back to step 1
  useEffect(() => {
    if (step === 1) {
      try { sessionStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
    }
  }, [step]);

  // Re-run password checks for a restored password
  useEffect(() => { validatePassword(formData.password); }, []); // eslint-disable-line

  const handleChange = (e) => {
    const { name, value } = e.target;

    // Names: no "--" and at most 2 hyphens (the extra character is not accepted)
    if (['first_name', 'middle_name', 'last_name'].includes(name) &&
        (value.includes('--') || (value.match(/-/g) || []).length > 2)) return;

    setFormData(prev => ({ ...prev, [name]: value }));
    if (fieldErrors[name] && !['first_name', 'middle_name', 'last_name'].includes(name)) setFieldErrors(prev => ({ ...prev, [name]: '' }));
    if (error) setError('');
    if (success) setSuccess('');

    if (name === 'password') {
      validatePassword(value);
      if (value && /\s/.test(value)) setFieldErrors(prev => ({ ...prev, password: 'Password cannot contain spaces' }));
      else if (fieldErrors.password === 'Password cannot contain spaces') setFieldErrors(prev => ({ ...prev, password: '' }));
      if (formData.confirmPassword) {
        setFieldErrors(prev => ({ ...prev, confirmPassword: value !== formData.confirmPassword ? 'Passwords do not match' : '' }));
      }
    }

    if (name === 'confirmPassword') {
      setFieldErrors(prev => ({ ...prev, confirmPassword: value !== formData.password ? 'Passwords do not match' : '' }));
    }

    if (name === 'phone') {
      let digitsOnly = value.replace(/\D/g, '');
      if (digitsOnly.startsWith('63') && digitsOnly.length > 10) digitsOnly = digitsOnly.slice(2); // pasted +63…
      digitsOnly = digitsOnly.replace(/^0+/, '').slice(0, 10);                                    // drop the leading 0
      setFormData(prev => ({ ...prev, phone: digitsOnly }));
      setFieldErrors(prev => ({ ...prev, phone: digitsOnly && !/^9\d{9}$/.test(digitsOnly) ? 'Invalid input' : '' }));
    }

    if (name === 'birthdate') {
      if (value) {
        const birth = new Date(value);
        const minAge = new Date();
        minAge.setFullYear(minAge.getFullYear() - 18);
        setFieldErrors(prev => ({ ...prev, birthdate: birth > minAge ? 'You must be at least 18 years old to register' : '' }));
      } else {
        setFieldErrors(prev => ({ ...prev, birthdate: '' }));
      }
    }

    if (['first_name', 'middle_name', 'last_name'].includes(name)) {
      if (value && !/^[a-zA-Z.\s-]*$/.test(value)) {
        setFieldErrors(prev => ({ ...prev, [name]: 'Only letters, dots, spaces, and hyphens allowed' }));
      } else if (value && value.startsWith(' ')) {
        setFieldErrors(prev => ({ ...prev, [name]: 'Cannot start with a space' }));
      } else if (value && value.startsWith('-')) {
        setFieldErrors(prev => ({ ...prev, [name]: 'Cannot start with a hyphen' }));
      } else if (value && value.startsWith('.')) {
        setFieldErrors(prev => ({ ...prev, [name]: 'Cannot start with a dot' }));
      } else if (value && /\s{2,}/.test(value)) {
        setFieldErrors(prev => ({ ...prev, [name]: 'Cannot contain multiple consecutive spaces' }));
      } else if (value && /--/.test(value)) {
        setFieldErrors(prev => ({ ...prev, [name]: 'Cannot contain consecutive hyphens' }));
      } else {
        setFieldErrors(prev => ({ ...prev, [name]: '' }));
      }
    }

    if (name === 'suffix') {
      if (value && value.startsWith('.')) {
        setFieldErrors(prev => ({ ...prev, suffix: 'Suffix cannot start with a dot' }));
      } else if (value && !/^[a-zA-Z.]*$/.test(value)) {
        setFieldErrors(prev => ({ ...prev, suffix: 'Only letters and dots allowed' }));
      } else {
        setFieldErrors(prev => ({ ...prev, suffix: '' }));
      }
    }

    if (name === 'genderOther') {
      setFieldErrors(prev => ({ ...prev, genderOther: value.trim() ? '' : 'Please specify your gender' }));
    }
  };

  const isFormValid = () => {
    const filled =
      formData.username.trim() && formData.email.trim() &&
      formData.password.trim() && formData.confirmPassword.trim() &&
      formData.first_name.trim() && formData.last_name.trim() &&
      formData.birthdate.trim() && formData.gender.trim() &&
      formData.phone.trim();

    const noErrors =
      !usernameError && !emailError &&
      passwordErrors.length === 0 &&
      !fieldErrors.confirmPassword && !fieldErrors.phone &&
      !fieldErrors.password && !fieldErrors.first_name &&
      !fieldErrors.middle_name && !fieldErrors.last_name && !fieldErrors.birthdate &&
      !fieldErrors.suffix && !fieldErrors.genderOther &&
      formData.username.length >= 8 &&
      (formData.gender !== 'Other' || formData.genderOther.trim() !== '');

    return filled && formData.password === formData.confirmPassword && noErrors && !usernameChecking && !emailChecking;
  };

  const handleSubmit = async (e) => {
  e.preventDefault();

  // ── Collect all missing / invalid fields in order ──
  const newFieldErrors = { ...fieldErrors };
  const newFieldOrder = [
    'first_name', 'middle_name', 'last_name',
    'birthdate', 'gender', 'genderOther', 'phone',
    'username', 'email', 'password', 'confirmPassword',
  ];
  let firstError = null;

  const markError = (name, msg) => {
    newFieldErrors[name] = msg;
    if (!firstError) firstError = name;
  };

  // Personal info
  if (!formData.first_name.trim())  markError('first_name',  'First name is required');
  if (!formData.last_name.trim())   markError('last_name',   'Last name is required');
  if (fieldErrors.first_name)       markError('first_name',  fieldErrors.first_name);
  if (fieldErrors.middle_name)      markError('middle_name', fieldErrors.middle_name);
  if (fieldErrors.last_name)        markError('last_name',   fieldErrors.last_name);
  if (fieldErrors.suffix)           markError('suffix',      fieldErrors.suffix);

  if (!formData.birthdate.trim())   markError('birthdate', 'Birthdate is required');
  else if (fieldErrors.birthdate)   markError('birthdate', fieldErrors.birthdate);

  if (!formData.gender.trim())      markError('gender', 'Gender is required');
  if (formData.gender === 'Other' && !formData.genderOther.trim())
                                    markError('genderOther', 'Please specify your gender');

  if (!formData.phone.trim())       markError('phone', 'Phone number is required');
  else if (!/^9\d{9}$/.test(formData.phone))
                                    markError('phone', 'Invalid phone number');

  // Account info
  if (!formData.username.trim())    markError('username', 'Username is required');
  else if (formData.username.length < 8)
                                    markError('username', 'Must be at least 8 characters');
  else if (usernameError === 'taken')
                                    markError('username', 'Username is already taken');
  else if (usernameError === 'invalid')
                                    markError('username', 'Only letters, numbers, and underscores');

  const emailLower = formData.email.toLowerCase();
  if (!formData.email.trim())       markError('email', 'Email is required');
  else if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(emailLower) || !emailLower.split('@')[1]?.endsWith('.com'))
                                    markError('email', 'Email domain must end with .com');
  else if (emailError)              markError('email', emailError);

  if (!formData.password.trim())    markError('password', 'Password is required');
  else if (passwordErrors.length > 0)
                                    markError('password', 'Password does not meet requirements');
  else if (fieldErrors.password)    markError('password', fieldErrors.password);

  if (!formData.confirmPassword.trim())
                                    markError('confirmPassword', 'Please confirm your password');
  else if (formData.confirmPassword !== formData.password)
                                    markError('confirmPassword', 'Passwords do not match');

    if (!agreed) markError('terms', 'Please agree to the Terms and Privacy Notice');
  setFieldErrors(newFieldErrors);

  if (firstError) {
    // For suffix, scroll to last_name since they share a row
    scrollToField(firstError === 'suffix' ? 'last_name' : firstError);
    return;
  }

  setEmailError('');
  setLoading(true); setError(''); setSuccess('');

    try {
      const fullLastName = formData.suffix.trim()
        ? `${formData.last_name} ${formData.suffix.trim()}`
        : formData.last_name;
      const resolvedGender = formData.gender === 'Other' ? formData.genderOther.trim() : formData.gender;

      const res = await axios.post(`${API_BASE_URL}/auth/register.php`, {
        username: formData.username, email: formData.email,
        password: formData.password, first_name: formData.first_name,
        middle_name: formData.middle_name, last_name: fullLastName,
        birthdate: formData.birthdate, gender: resolvedGender,
        phone: `+63${formData.phone}`,
      }, { headers: { 'Content-Type': 'application/json' } });

      if (res.data.success && res.data.requires_verification) {
        setSuccess('Verification code sent to your email! Please check your inbox.');
        startExpiryCountdown();
        try { sessionStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
        setStep(2);
      } else { throw new Error('Unexpected response from server'); }
    } catch (err) {
      const msg = err.response?.data?.error || 'Failed to initiate registration';
      setError(msg);
      if (msg.toLowerCase().includes('email already registered')) setEmailError('This email is already registered');
    } finally { setLoading(false); }
  };

  const handleOtpChange = (index, value) => {
  const digit = value.replace(/\D/g, '').slice(-1); // only last digit typed
  const codeArr = verificationCode.split('');
  codeArr[index] = digit || '';
  const newCode = codeArr.join('').slice(0, 6);
  setVerificationCode(newCode);
  if (error) setError('');

  if (digit && index < 5) {
    otpRefs.current[index + 1]?.focus();
  }
};

const handleOtpKeyDown = (index, e) => {
  if (e.key === 'Backspace') {
    if (!verificationCode[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
      const codeArr = verificationCode.split('');
      codeArr[index - 1] = '';
      setVerificationCode(codeArr.join(''));
      e.preventDefault();
    }
  } else if (e.key === 'ArrowLeft' && index > 0) {
    otpRefs.current[index - 1]?.focus();
  } else if (e.key === 'ArrowRight' && index < 5) {
    otpRefs.current[index + 1]?.focus();
  }
};

const handleOtpPaste = (e) => {
  e.preventDefault();
  const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
  if (pasted) {
    setVerificationCode(pasted);
    if (error) setError('');
    const nextIndex = Math.min(pasted.length, 5);
    otpRefs.current[nextIndex]?.focus();
  }
};

  const handleVerification = async (e) => {
    e.preventDefault();
    setLoading(true); setError(''); setSuccess('');

    try {
      const res = await axios.post(`${API_BASE_URL}/auth/verify-email.php`, {
        email: formData.email, verification_code: verificationCode,
        username: formData.username, password: formData.password,
        first_name: formData.first_name, middle_name: formData.middle_name,
        last_name: formData.suffix.trim() ? `${formData.last_name} ${formData.suffix.trim()}` : formData.last_name,
        birthdate: formData.birthdate,
        gender: formData.gender === 'Other' ? formData.genderOther.trim() : formData.gender,
        phone: `+63${formData.phone}`,
      }, { headers: { 'Content-Type': 'application/json' } });

      if (res.data.success) {
        setAuth(res.data.token, res.data.user);
        sessionStorage.removeItem(STORAGE_KEY);
        sessionStorage.setItem('showVerifyPrompt', '1');
        setRegisteredToken(res.data.token);
        setRegisteredUser(res.data.user);
        setStep(3);
      } else { throw new Error(res.data.error || 'Registration failed'); }
    } catch (err) {
      const resData = err.response?.data;

      if (resData?.max_attempts) {
        // Too many wrong attempts — auto resend a new code
        setVerificationCode('');
        setError('');
        setSuccess('');
        setLoading(true);
        try {
          await axios.post(`${API_BASE_URL}/auth/register.php`, {
            username: formData.username, email: formData.email,
            password: formData.password, first_name: formData.first_name,
            middle_name: formData.middle_name, last_name: formData.last_name,
            birthdate: formData.birthdate, gender: formData.gender,
            phone: `+63${formData.phone}`,
          }, { headers: { 'Content-Type': 'application/json' } });

          setSuccess('Too many incorrect attempts. A new verification code has been sent to your email!');
          setResendCooldown(60);
          const iv = setInterval(() => {
            setResendCooldown(prev => { if (prev <= 1) { clearInterval(iv); return 0; } return prev - 1; });
          }, 1000);
          startExpiryCountdown();
          // Refocus first OTP box
          setTimeout(() => otpRefs.current[0]?.focus(), 100);
        } catch (resendErr) {
          setError(resendErr.response?.data?.error || 'Too many attempts. Failed to resend code. Please go back and try again.');
        } finally {
          setLoading(false);
        }
      } else {
        const left = resData?.attempts_left;
        const suffix = typeof left === 'number'
          ? ` (${left} attempt${left === 1 ? '' : 's'} remaining)`
          : '';
        setError((resData?.error || 'Verification failed.') + suffix);
        setVerificationCode('');
        // Refocus first OTP box
        setTimeout(() => otpRefs.current[0]?.focus(), 100);
        setLoading(false);
      }
    }
  };

  const expiryTimerRef = React.useRef(null);
  const startExpiryCountdown = () => {
    clearInterval(expiryTimerRef.current);
    setCodeExpiry(120);
    expiryTimerRef.current = setInterval(() => {
      setCodeExpiry(prev => {
        if (prev <= 1) { clearInterval(expiryTimerRef.current); return 0; }
        return prev - 1;
      });
    }, 1000);
  };

  const formatExpiry = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const handleResendCode = async () => {
    if (resendCooldown > 0) return;
    setLoading(true); setError(''); setSuccess('');

    try {
      await axios.post(`${API_BASE_URL}/auth/register.php`, {
        username: formData.username, email: formData.email,
        password: formData.password, first_name: formData.first_name,
        middle_name: formData.middle_name, last_name: formData.last_name,
        birthdate: formData.birthdate, gender: formData.gender,
        phone: `+63${formData.phone}`,
      }, { headers: { 'Content-Type': 'application/json' } });

      setSuccess('Verification code resent! Please check your email.');
      setResendCooldown(60);
      const iv = setInterval(() => {
        setResendCooldown(prev => { if (prev <= 1) { clearInterval(iv); return 0; } return prev - 1; });
      }, 1000);
      startExpiryCountdown();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to resend code');
    } finally { setLoading(false); }
  };

  const pwStrengthColor = () => {
    if (!formData.password) return '#6b7280';
    if (passwordErrors.length > 2) return '#ef4444';
    if (passwordErrors.length > 0) return '#f59e0b';
    return '#10b981';
  };
  const pwStrengthWidth = () => {
    if (!formData.password) return '0%';
    return `${Math.max(25, 100 - passwordErrors.length * 25)}%`;
  };
  const pwStrengthLabel = () => {
    if (!formData.password) return 'No Password';
    if (passwordErrors.length > 2) return 'Weak Password';
    if (passwordErrors.length > 0) return 'Medium Password';
    return 'Strong Password';
  };

  // ── Shared styles ─────────────────────────────────────────
  const inputStyle = (fieldName, extra = {}) => ({
    paddingLeft: '20px', paddingRight: '20px', height: '52px',
    borderRadius: '14px',
    border: fieldErrors[fieldName]
      ? '2px solid #ef4444'
      : focusedField === fieldName
        ? '2px solid #ffc107'
        : '2px solid rgba(0,0,0,0.1)',
    fontSize: '0.95rem',
    background: '#f8f9fa',
    transition: 'all 0.3s',
    fontWeight: '500',
    color: '#1a1a1a',
    ...extra,
  });

  const labelStyle = {
    fontWeight: '600', color: '#1a1a1a',
    fontSize: '0.875rem', marginBottom: '0.5rem',
    display: 'flex', alignItems: 'center',
  };

  const sharedCard = {
    borderRadius: '24px', background: '#ffffff',
    border: '1px solid rgba(0,0,0,0.08)',
    boxShadow: '0 20px 60px rgba(0,0,0,0.1)',
    animation: 'dropDown 0.8s ease-out',
  };

  const sharedPageBg = {
    background: 'linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%)',
    minHeight: '100vh', position: 'relative', overflow: 'hidden',
  };

  const globalStyles = `
    @keyframes dropDown { 0%{opacity:0;transform:translateY(-40px)} 100%{opacity:1;transform:translateY(0)} }
    @keyframes pulse    { 0%,100%{opacity:0.5} 50%{opacity:1} }
    @keyframes float    { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-8px)} }
    @keyframes waveDots { 0%,60%,100%{transform:translateY(0);opacity:0.5} 30%{transform:translateY(-6px);opacity:1} }
    input::placeholder, textarea::placeholder, select::placeholder { color:rgba(0,0,0,0.3)!important; }
    input:-webkit-autofill,input:-webkit-autofill:focus {
      -webkit-box-shadow:0 0 0 1000px #f8f9fa inset!important;
    }
    input[type="password"]::-ms-reveal,input[type="password"]::-ms-clear { display:none; }
    select option { background:#ffffff!important; color:#1a1a1a!important; }
    .req-item { transition:all 0.3s ease; }
  `;

  // ═══════════════════════════════════════════════════════════
  //  STEP 1 – Registration form
  // ═══════════════════════════════════════════════════════════
  if (step === 1) {
    return (
      <div style={{ ...sharedPageBg, padding: '2.5rem 0' }}>
        <style>{globalStyles}</style>

        {/* Ambient blobs */}
        <div style={{ position:'absolute', width:'500px', height:'500px', background:'#ffc107', borderRadius:'50%', opacity:0.08, filter:'blur(100px)', top:'-250px', right:'-250px', animation:'pulse 4s ease-in-out infinite' }} />
        <div style={{ position:'absolute', width:'400px', height:'400px', background:'#3b82f6', borderRadius:'50%', opacity:0.07, filter:'blur(100px)', bottom:'-200px', left:'-200px', animation:'pulse 4s ease-in-out infinite', animationDelay:'2s' }} />

        {/* Mouse glow */}
        <div style={{ position:'absolute', width:'300px', height:'300px', background:'radial-gradient(circle,rgba(255,193,7,0.12) 0%,transparent 70%)', borderRadius:'50%', pointerEvents:'none', left:mousePosition.x-150, top:mousePosition.y-150, transition:'left 0.3s,top 0.3s', zIndex:1 }} />

        <Container style={{ position:'relative', zIndex:2, zoom:'0.75' }}>
          <Row className="justify-content-center">
            <Col lg={9} xl={8}>

              <Card className="shadow-lg border-0" style={sharedCard}>
                <Card.Body className="p-5">

                  {/* Back */}
                  <Button variant="link" onClick={() => {
                    if (hasFormData) { pendingNavRef.current = '/'; setShowExitConfirm(true); }
                    else { navigate('/'); }
                  }} className="p-0 mb-4 text-decoration-none"
                    style={{ color:'#555', fontSize:'0.9rem', fontWeight:'600', display:'inline-flex', alignItems:'center', transition:'all 0.3s' }}
                    onMouseOver={e => { e.currentTarget.style.color='#ffc107'; e.currentTarget.style.transform='translateX(-4px)'; }}
                    onMouseOut={e  => { e.currentTarget.style.color='#555';    e.currentTarget.style.transform='translateX(0)'; }}>
                    <i className="fas fa-arrow-left me-2" />Back to Home
                  </Button>

                  {/* Header */}
                  <div className="text-center mb-4">
                    <img src="/logo.png" alt="Logo" style={{ width:'72px', height:'72px', objectFit:'contain', marginBottom:'1rem', filter:'drop-shadow(0 0 20px rgba(255,193,7,0.4))', animation:'float 3s ease-in-out infinite' }}
                      onError={e => { e.target.style.display='none'; e.target.nextSibling.style.display='block'; }} />
                    <div style={{ display:'none' }}><i className="fas fa-paw" style={{ fontSize:'3rem', color:'#ffc107', marginBottom:'1rem' }} /></div>
                    <h3 style={{ fontWeight:'800', fontSize:'1.9rem', color:'#1a1a1a', marginBottom:'0.35rem' }}>
                      Create Account
                    </h3>
                    <p style={{ color:'#9ca3af', fontSize:'0.9rem', marginBottom:0 }}>Join PetUnity – it only takes a minute</p>
                  </div>

                  {error && (
                    <Alert variant="danger" dismissible onClose={() => setError('')} className="mb-4"
                      style={{ borderRadius:'14px', border:'2px solid rgba(239,68,68,0.25)', background:'rgba(239,68,68,0.08)', color:'#1a1a1a', animation:'dropDown 0.3s ease-out' }}>
                      <div className="d-flex align-items-start">
                        <i className="fas fa-exclamation-circle me-2 mt-1" style={{ color:'#ef4444' }} />
                        <div>
                          <div style={{ fontWeight:'700', marginBottom:'0.15rem' }}>Registration Error</div>
                          <div style={{ fontSize:'0.875rem', color:'#555' }}>{error}</div>
                        </div>
                      </div>
                    </Alert>
                  )}

                  {success && (
                    <Alert variant="success" className="mb-4"
                      style={{ borderRadius:'14px', border:'2px solid rgba(16,185,129,0.25)', background:'rgba(16,185,129,0.08)', color:'#1a1a1a' }}>
                      <div className="d-flex align-items-start">
                        <i className="fas fa-check-circle me-2 mt-1" style={{ color:'#10b981' }} />
                        <div>
                          <div style={{ fontWeight:'700', marginBottom:'0.15rem' }}>Success</div>
                          <div style={{ fontSize:'0.875rem', color:'#555' }}>{success}</div>
                        </div>
                      </div>
                    </Alert>
                  )}

                  <Form onSubmit={handleSubmit}>

                    {/* ── Section: Personal Info ── */}
                    <SectionHeading icon="fa-address-card" label="Personal Information" />

                    <div style={{ background:'rgba(255,193,7,0.08)', border:'1.5px solid rgba(255,193,7,0.45)', borderRadius:'12px', padding:'0.85rem 1rem', marginBottom:'1.25rem', fontSize:'0.85rem', color:'#6b5300', display:'flex', alignItems:'flex-start', gap:'0.6rem', lineHeight:1.55 }}>
                      <i className="fas fa-exclamation-triangle" style={{ color:'#ffc107', marginTop:'0.2rem', flexShrink:0 }} />
                      <span>
                        <strong style={{ color:'#1a1a1a' }}>Important Reminder:</strong> Your <strong>name</strong> and <strong>birthdate</strong> must be accurate and match your official government-issued ID, as they will be used to verify your account later.
                      </span>
                    </div>

                                        <Row>
                      <Col md={4}>
                        <Form.Group className="mb-3">
                          <Form.Label style={labelStyle}><i className="fas fa-user me-2" style={{ color:'#ffc107', fontSize:'0.8rem' }} />First Name <Req /></Form.Label>
                          <Form.Control type="text" name="first_name" value={formData.first_name} onChange={handleChange}
  ref={el => fieldRefs.current['first_name'] = el}
  onKeyDown={(e) => { if (/[0-9]/.test(e.key)) e.preventDefault(); }} onFocus={() => setFocusedField('first_name')} onBlur={(e) => { setFocusedField(null); const v = e.target.value; if (v.endsWith('-')) setFieldErrors(prev => ({ ...prev, first_name: 'Cannot end with a hyphen' })); else if (v.endsWith(' ')) setFieldErrors(prev => ({ ...prev, first_name: 'Cannot end with a space' })); else if (v.endsWith('.')) setFieldErrors(prev => ({ ...prev, first_name: 'Cannot end with a dot' })); }}
  placeholder="First name" required disabled={loading} maxLength={30}
  style={inputStyle('first_name')} />
                          <FieldError msg={fieldErrors.first_name} />
                        </Form.Group>
                      </Col>
                      <Col md={4}>
                        <Form.Group className="mb-3">
                          <Form.Label style={labelStyle}><i className="fas fa-user me-2" style={{ color:'#ffc107', fontSize:'0.8rem' }} />Middle Name</Form.Label>
                          <Form.Control type="text" name="middle_name" value={formData.middle_name} onChange={handleChange}
  ref={el => fieldRefs.current['middle_name'] = el}
  onKeyDown={(e) => { if (/[0-9]/.test(e.key)) e.preventDefault(); }} onFocus={() => setFocusedField('middle_name')} onBlur={(e) => { setFocusedField(null); const v = e.target.value; if (v.endsWith('-')) setFieldErrors(prev => ({ ...prev, middle_name: 'Cannot end with a hyphen' })); else if (v.endsWith(' ')) setFieldErrors(prev => ({ ...prev, middle_name: 'Cannot end with a space' })); else if (v.endsWith('.')) setFieldErrors(prev => ({ ...prev, middle_name: 'Cannot end with a dot' })); }}
  placeholder="Optional" disabled={loading} maxLength={30}
  style={inputStyle('middle_name')} />
                          <FieldError msg={fieldErrors.middle_name} />
                        </Form.Group>
                      </Col>
                      <Col md={4}>
                        <Form.Group className="mb-3">
                          <Form.Label style={labelStyle}><i className="fas fa-user me-2" style={{ color:'#ffc107', fontSize:'0.8rem' }} />Last Name <Req /></Form.Label>
                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <div style={{ flex: 3 }}>
                              <Form.Control type="text" name="last_name" value={formData.last_name} onChange={handleChange}
  ref={el => fieldRefs.current['last_name'] = el}
  onKeyDown={(e) => { if (/[0-9]/.test(e.key)) e.preventDefault(); }} onFocus={() => setFocusedField('last_name')} onBlur={(e) => { setFocusedField(null); const v = e.target.value; if (v.endsWith('-')) setFieldErrors(prev => ({ ...prev, last_name: 'Cannot end with a hyphen' })); else if (v.endsWith(' ')) setFieldErrors(prev => ({ ...prev, last_name: 'Cannot end with a space' })); else if (v.endsWith('.')) setFieldErrors(prev => ({ ...prev, last_name: 'Cannot end with a dot' })); }}
  placeholder="Last name" required disabled={loading} maxLength={30}
  style={inputStyle('last_name')} />
                            </div>
                            <div style={{ flex: 1 }}>
                              <Form.Control type="text" name="suffix" value={formData.suffix} onChange={handleChange}
                                onFocus={() => setFocusedField('suffix')} onBlur={() => setFocusedField(null)}
                                placeholder="Jr." disabled={loading} maxLength={10}
                                style={inputStyle('suffix')} />
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <div style={{ flex: 3 }}><FieldError msg={fieldErrors.last_name} /></div>
                            <div style={{ flex: 1 }}><FieldError msg={fieldErrors.suffix} /></div>
                          </div>
                        </Form.Group>
                      </Col>
                    </Row>

                    <Row>
                      <Col md={4}>
                        <Form.Group className="mb-3">
                          <Form.Label style={labelStyle}><i className="fas fa-calendar me-2" style={{ color:'#ffc107', fontSize:'0.8rem' }} />Birthdate <Req /></Form.Label>
                          <Form.Control type="date" name="birthdate" value={formData.birthdate} onChange={handleChange}
  ref={el => fieldRefs.current['birthdate'] = el}
  onFocus={() => setFocusedField('birthdate')} onBlur={() => setFocusedField(null)}
  required disabled={loading} max={(() => { const d = new Date(); d.setFullYear(d.getFullYear() - 18); return d.toISOString().split('T')[0]; })()}
  style={{ ...inputStyle('birthdate'), colorScheme:'light' }} />
                          <FieldError msg={fieldErrors.birthdate} />
                        </Form.Group>
                      </Col>
                      <Col md={4}>
                        <Form.Group className="mb-3">
                          <Form.Label style={labelStyle}><i className="fas fa-venus-mars me-2" style={{ color:'#ffc107', fontSize:'0.8rem' }} />Gender <Req /></Form.Label>
                          <Form.Select name="gender" value={formData.gender} onChange={handleChange}
  ref={el => fieldRefs.current['gender'] = el}
  onFocus={() => setFocusedField('gender')} onBlur={() => setFocusedField(null)}
  required disabled={loading} style={inputStyle('gender')}>
                            <option value="">Select Gender</option>
                            <option value="Male">Male</option>
                            <option value="Female">Female</option>
                            <option value="Other">Other</option>
                          </Form.Select>
                          {formData.gender === 'Other' && (
                            <div style={{ marginTop: '0.5rem' }}>
                              <Form.Control
  type="text"
  name="genderOther"
  value={formData.genderOther}
  onChange={handleChange}
  ref={el => fieldRefs.current['genderOther'] = el}
  onFocus={() => setFocusedField('genderOther')}
  onBlur={() => {
    setFocusedField(null);
    if (!formData.genderOther.trim())
      setFieldErrors(prev => ({ ...prev, genderOther: 'Please specify your gender' }));
  }}
  placeholder="Please specify…"
  disabled={loading}
  maxLength={30}
  style={inputStyle('genderOther')}
/>
                              <FieldError msg={fieldErrors.genderOther} />
                            </div>
                          )}
                        </Form.Group>
                      </Col>
                      <Col md={4}>
                        <Form.Group className="mb-0">
                          <Form.Label style={labelStyle}><i className="fas fa-phone me-2" style={{ color:'#ffc107', fontSize:'0.8rem' }} />Phone Number <Req /></Form.Label>
                          <div style={{ display: 'flex' }}>
                            <span style={{
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              padding: '0 14px', height: '52px',
                              borderRadius: '14px 0 0 14px',
                              border: fieldErrors.phone ? '2px solid #ef4444' : focusedField === 'phone' ? '2px solid #ffc107' : '2px solid rgba(0,0,0,0.1)',
                              borderRight: 'none',
                              background: '#eee', color: '#1a1a1a', fontWeight: '600', fontSize: '0.95rem',
                            }}>
                              +63
                            </span>
                            <Form.Control type="tel" name="phone" value={formData.phone} onChange={handleChange}
  ref={el => fieldRefs.current['phone'] = el}
  onFocus={() => setFocusedField('phone')} onBlur={() => setFocusedField(null)}
  onKeyDown={(e) => { if (!/[0-9]/.test(e.key) && !['Backspace','Delete','ArrowLeft','ArrowRight','Tab'].includes(e.key)) e.preventDefault(); }}
  placeholder="9123456789" required disabled={loading} maxLength={13}
                              style={{
                                ...inputStyle('phone'),
                                borderRadius: '0 14px 14px 0',
                                border: fieldErrors.phone
                                  ? '2px solid #ef4444'
                                  : (formData.phone && !fieldErrors.phone && /^9\d{9}$/.test(formData.phone))
                                    ? '2px solid #10b981'
                                    : focusedField === 'phone' ? '2px solid #ffc107' : '2px solid rgba(0,0,0,0.1)',
                                borderLeftWidth: 0,
                              }} />
                          </div>
                          <FieldError msg={fieldErrors.phone} />
                        </Form.Group>
                      </Col>
                    </Row>

                    
                    {/* ── Section: Account Info ── */}
                    <SectionHeading icon="fa-user-circle" label="Account Information" />

                    <Row>
                      {/* Username */}
                      <Col md={6}>
                        <Form.Group className="mb-3">
                          <Form.Label style={labelStyle}><i className="fas fa-user-tag me-2" style={{ color:'#ffc107', fontSize:'0.8rem' }} />Username <Req /></Form.Label>
                          <div style={{ position:'relative' }}>
                            <Form.Control type="text" name="username" value={formData.username} onChange={handleChange}
  ref={el => fieldRefs.current['username'] = el}
  onFocus={() => setFocusedField('username')} onBlur={() => setFocusedField(null)}
  onPaste={(e) => { const t = e.clipboardData.getData('text'); if (/[^a-zA-Z0-9_]/.test(t)) e.preventDefault(); }}
  placeholder="Min. 8 characters" required disabled={loading} maxLength={30}
                              style={{
                                ...inputStyle('username'), paddingRight:'3rem',
                                border: usernameError === 'taken'   ? '2px solid #ef4444'
                                      : usernameError === 'invalid' ? '2px solid #f59e0b'
                                      : (formData.username.length >= 8 && !usernameError && !usernameChecking) ? '2px solid #10b981'
                                      : focusedField === 'username' ? '2px solid #ffc107'
                                      : '2px solid rgba(0,0,0,0.1)',
                              }} />
                            <div style={{ position:'absolute', right:'0.75rem', top:'50%', transform:'translateY(-50%)' }}>
                              {usernameChecking && <Spinner animation="border" style={{ color:'#ffc107', width:'14px', height:'14px', borderWidth:'2px', display:'block' }} />}
                              {!usernameChecking && formData.username.length >= 8 && (
                                usernameError === 'taken'            ? <i className="fas fa-times-circle" style={{ color:'#ef4444' }} /> :
                                usernameError === 'invalid' || usernameError === 'letters_required' ? <i className="fas fa-exclamation-circle" style={{ color:'#f59e0b' }} /> :
                                !usernameError                       ? <i className="fas fa-check-circle" style={{ color:'#10b981' }} /> : null
                              )}
                            </div>
                          </div>
                          {usernameError === 'taken'          && <FieldError msg="Username is already taken" />}
                          {usernameError === 'invalid'        && <FieldError msg="Only letters, numbers, and underscores" color="#f59e0b" />}
                          {usernameError === 'letters_required' && <FieldError msg="Username must contain at least one letter" color="#f59e0b" />}
                          {!usernameError && formData.username.length >= 8 && !usernameChecking && <FieldOk msg="Username is available!" />}
                          {!usernameError && formData.username.length > 0 && formData.username.length < 8 && <FieldError msg="Must be at least 8 characters" />}
                        </Form.Group>
                      </Col>

                      {/* Email */}
                      <Col md={6}>
                        <Form.Group className="mb-3">
                          <Form.Label style={labelStyle}><i className="fas fa-envelope me-2" style={{ color:'#ffc107', fontSize:'0.8rem' }} />Email Address <Req /></Form.Label>
                          <div style={{ position:'relative' }}>
                            <Form.Control type="email" name="email" value={formData.email} onChange={handleChange}
  ref={el => fieldRefs.current['email'] = el}
  onFocus={() => setFocusedField('email')} onBlur={() => setFocusedField(null)}
  placeholder="yourname@gmail.com" required disabled={loading}
                              style={{
                                ...inputStyle('email'), paddingRight:'3rem',
                                border: emailError ? '2px solid #ef4444'
                                    : (formData.email && !emailError && !emailChecking && /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.com$/.test(formData.email.toLowerCase())) ? '2px solid #10b981'
                                      : focusedField === 'email' ? '2px solid #ffc107'
                                      : '2px solid rgba(0,0,0,0.1)',
                              }} />
                            <div style={{ position:'absolute', right:'0.75rem', top:'50%', transform:'translateY(-50%)' }}>
                              {emailChecking && <Spinner animation="border" style={{ color:'#ffc107', width:'14px', height:'14px', borderWidth:'2px', display:'block' }} />}
                              {!emailChecking && formData.email && /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.com$/.test(formData.email.toLowerCase()) && (
                                emailError
                                  ? <i className="fas fa-times-circle" style={{ color:'#ef4444' }} />
                                  : <i className="fas fa-check-circle" style={{ color:'#10b981' }} />
                              )}
                            </div>
                          </div>
                          {emailError                           && <FieldError msg={emailError} />}
                          {!emailError && formData.email && !emailChecking && /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.com$/.test(formData.email.toLowerCase()) && <FieldOk msg="Email is available!" />}
                          
                        </Form.Group>
                      </Col>
                    </Row>

                    <Row>
                      {/* Password */}
                      <Col md={6}>
                        <Form.Group className="mb-3">
                          <Form.Label style={labelStyle}><i className="fas fa-lock me-2" style={{ color:'#ffc107', fontSize:'0.8rem' }} />Password <Req /></Form.Label>
                          <div style={{ position:'relative' }}>
                            <Form.Control
  type={showPassword ? 'text' : 'password'}
  name="password" value={formData.password} onChange={handleChange}
  ref={el => fieldRefs.current['password'] = el}
  onFocus={() => setFocusedField('password')} onBlur={() => setFocusedField(null)}
  placeholder="Create a strong password" required disabled={loading} maxLength={64}
  style={{ ...inputStyle('password'), paddingRight:'3rem' }} />
                            <EyeToggle show={showPassword} onToggle={() => !loading && setShowPassword(p => !p)} disabled={loading} />
                          </div>
                          <FieldError msg={fieldErrors.password} />

                          {/* Requirements */}
                          <div style={{ marginTop:'0.85rem', padding:'0.9rem 1rem', background:'#f8f9fa', borderRadius:'12px', border:'1.5px solid rgba(0,0,0,0.07)' }}>
                            <small style={{ fontWeight:'700', color:'#ffc107', fontSize:'0.8rem', display:'block', marginBottom:'0.6rem' }}>
                              <i className="fas fa-shield-alt me-1" /> Password Requirements
                            </small>
                            {[
                              { key:'length',    label:'At least 8 characters',   pass: formData.password.length >= 8 },
                              { key:'uppercase', label:'One uppercase letter (A-Z)', pass: /[A-Z]/.test(formData.password) },
                              { key:'lowercase', label:'One lowercase letter (a-z)', pass: /[a-z]/.test(formData.password) },
                              { key:'number',    label:'One number (0-9)',           pass: /\d/.test(formData.password) },
                            ].map(r => (
                              <div key={r.key} className="req-item" style={{ display:'flex', alignItems:'center', color: r.pass ? '#10b981' : '#9ca3af', fontSize:'0.82rem', marginBottom:'0.3rem' }}>
                                <i className={`fas fa-${r.pass ? 'check-circle' : 'circle'} me-2`} style={{ fontSize:'0.85rem' }} />
                                {r.label}
                              </div>
                            ))}
                            {/* Strength bar */}
                            <div style={{ marginTop:'0.7rem', height:'5px', borderRadius:'10px', background:'rgba(0,0,0,0.08)', overflow:'hidden' }}>
                              <div style={{ width: pwStrengthWidth(), height:'100%', background: pwStrengthColor(), borderRadius:'10px', transition:'all 0.4s ease' }} />
                            </div>
                            <small style={{ display:'block', marginTop:'0.4rem', color: pwStrengthColor(), fontWeight:'700', fontSize:'0.78rem', textAlign:'center' }}>
                              {pwStrengthLabel()}
                            </small>
                          </div>
                        </Form.Group>
                      </Col>

                      {/* Confirm Password */}
                      <Col md={6}>
                        <Form.Group className="mb-3">
                          <Form.Label style={labelStyle}><i className="fas fa-lock me-2" style={{ color:'#ffc107', fontSize:'0.8rem' }} />Confirm Password <Req /></Form.Label>
                          <div style={{ position:'relative' }}>
                            <Form.Control
  type={showConfirmPassword ? 'text' : 'password'}
  name="confirmPassword" value={formData.confirmPassword} onChange={handleChange}
  ref={el => fieldRefs.current['confirmPassword'] = el}
  onFocus={() => setFocusedField('confirmPassword')} onBlur={() => setFocusedField(null)}
  placeholder="Repeat your password" required disabled={loading} maxLength={64}
                              style={{
                                ...inputStyle('confirmPassword'), paddingRight:'3rem',
                                border: fieldErrors.confirmPassword ? '2px solid #ef4444'
                                      : (formData.confirmPassword && formData.confirmPassword === formData.password) ? '2px solid #10b981'
                                      : focusedField === 'confirmPassword' ? '2px solid #ffc107'
                                      : '2px solid rgba(0,0,0,0.1)',
                              }} />
                            <EyeToggle show={showConfirmPassword} onToggle={() => !loading && setShowConfirmPassword(p => !p)} disabled={loading} />
                          </div>
                          <FieldError msg={fieldErrors.confirmPassword} />
                          {formData.confirmPassword && formData.confirmPassword === formData.password && <FieldOk msg="Passwords match!" />}
                        </Form.Group>
                      </Col>
                    </Row>

                                        <div className="mt-2">
                      <div style={{ display:'flex', alignItems:'flex-start', gap:'0.6rem', fontSize:'0.9rem', color:'#555' }}>
                        <input type="checkbox" id="terms" checked={agreed} disabled={loading}
                          ref={el => fieldRefs.current['terms'] = el}
                          onChange={e => { setAgreed(e.target.checked); setFieldErrors(prev => ({ ...prev, terms: '' })); }}
                          style={{ width:'18px', height:'18px', marginTop:'2px', accentColor:'#ffc107', flexShrink:0 }} />
                        <span>
                          <label htmlFor="terms">I have read and agree to the</label>{' '}
                          <button type="button" onClick={() => setShowTerms(true)}
                            style={{ background:'none', border:'none', padding:0, color:'#b38600', fontWeight:700, textDecoration:'underline' }}>
                            Terms and Privacy Notice
                          </button>, and I consent to the collection and use of my information.
                        </span>
                      </div>
                      <FieldError msg={fieldErrors.terms} />
                    </div>

                    {/* Submit */}
                    <div className="text-center mt-3">
                      <Button type="submit" disabled={loading} size="lg" className="border-0"
                      style={{
                        height:'54px', minWidth:'240px', borderRadius:'16px',
                        background: loading ? '#d1d5db' : 'linear-gradient(135deg,#ffc107 0%,#ffb300 100%)',
                        color:'#000', fontWeight:'700', fontSize:'1rem',
                        boxShadow: loading ? 'none' : '0 8px 24px rgba(255,193,7,0.4)',
                        transition:'all 0.3s',
                      }}
                      onMouseOver={e => { if (!loading) { e.currentTarget.style.transform='translateY(-2px)'; e.currentTarget.style.boxShadow='0 12px 32px rgba(255,193,7,0.6)'; } }}
                      onMouseOut={e  => { e.currentTarget.style.transform='translateY(0)'; e.currentTarget.style.boxShadow='0 8px 24px rgba(255,193,7,0.4)'; }}>
                      {loading
                        ? <WaveDots color="#666" />
                        : <><i className="fas fa-envelope me-2" />Send Verification Code</>}
                    </Button>
                    </div>

                    <hr style={{ margin:'1.75rem 0', opacity:0.12 }} />

                    <div className="text-center">
                      <p style={{ color:'#9ca3af', fontSize:'0.9rem', marginBottom:0 }}>
                        Already have an account?{' '}
                        <button onClick={() => {
                          if (hasFormData) { pendingNavRef.current = '/login'; setShowExitConfirm(true); }
                          else { navigate('/login'); }
                        }} style={{ background:'none', border:'none', padding:0, color:'#ffc107', fontWeight:'700', fontSize:'0.9rem', cursor:'pointer', transition:'all 0.3s' }}
                          onMouseOver={e => { e.currentTarget.style.color='#ffb300'; }}
                          onMouseOut={e  => { e.currentTarget.style.color='#ffc107'; }}>
                          Sign In <i className="fas fa-arrow-right ms-1" />
                        </button>
                      </p>
                    </div>

                  </Form>
                </Card.Body>
              </Card>

              <div className="text-center mt-3">
                <p style={{ color:'#aaa', fontSize:'0.82rem' }}>
                  <i className="fas fa-shield-alt me-2" />Secure and encrypted connection
                </p>
              </div>
            </Col>
          </Row>
        </Container>

                {showTerms && (
          <div style={{ position:'fixed', inset:0, zIndex:99999, background:'rgba(0,0,0,0.45)', display:'flex', alignItems:'center', justifyContent:'center', padding:'1rem' }}>
            <div role="dialog" aria-modal="true" aria-label="Terms and Privacy Notice"
              style={{ background:'#fff', borderRadius:'20px', padding:'1.5rem', maxWidth:'520px', width:'100%', maxHeight:'85vh', display:'flex', flexDirection:'column' }}>
              <h5 style={{ fontWeight:700 }}>Terms and Privacy Notice</h5>
              <div style={{ overflowY:'auto', fontSize:'0.88rem', color:'#4b5563', lineHeight:1.6 }}>
                <p>PetUnity handles your personal data in line with the Data Privacy Act of 2012 (Republic Act No. 10173).</p>
                <p><strong>What we collect:</strong> your name, birthdate, gender, phone number, email and account details, plus information you later submit or upload, such as ID, pet details, photos, reports and locations.</p>
                <p><strong>Why:</strong> to create and verify your account, manage pet vaccination records, act on reports, and contact you.</p>
                <p><strong>Who can see it:</strong> authorized City Veterinary Office personnel. If you post a missing pet, its photo, details, last seen location and your contact number are visible to other community users.</p>
                <p><strong>Your rights:</strong> you may ask to access, correct or delete your data, object to its processing, withdraw consent, or file a complaint with the National Privacy Commission. Contact the City Veterinary Office for requests.</p>
                <p><strong>Your responsibilities:</strong> give accurate information, submit only truthful reports, and keep your password private. False reports or misuse may lead to account suspension.</p>
              </div>
              <div style={{ display:'flex', gap:'0.65rem', marginTop:'1rem' }}>
                <Button variant="light" onClick={() => setShowTerms(false)} style={{ flex:1 }}>Close</Button>
                <Button variant="warning" style={{ flex:1, fontWeight:700 }}
                  onClick={() => { setAgreed(true); setFieldErrors(prev => ({ ...prev, terms: '' })); setShowTerms(false); }}>
                  I agree
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* ── Exit Confirmation Modal (Step 1 → leave page) ── */}
        {showExitConfirm && (
          <div style={{
            position: 'fixed', inset: 0, zIndex: 99999,
            background: 'rgba(0,0,0,0.45)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <div style={{
              background: '#fff', borderRadius: '20px', padding: '2rem',
              maxWidth: '400px', width: 'calc(100% - 2rem)',
              boxShadow: '0 24px 60px rgba(0,0,0,0.2)',
              textAlign: 'center', animation: 'dropDown 0.3s ease-out',
            }}>
              <div style={{
                width: '60px', height: '60px', borderRadius: '16px',
                background: 'rgba(239,68,68,0.12)', margin: '0 auto 1rem',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '1.5rem', color: '#ef4444',
              }}>
                <i className="fas fa-exclamation-triangle" />
              </div>
              <h5 style={{ fontWeight: '700', color: '#1a1a1a', marginBottom: '0.4rem' }}>Leave registration?</h5>
              <p style={{ fontSize: '0.88rem', color: '#6b7280', lineHeight: 1.55, marginBottom: '1.5rem' }}>
                Your progress will be lost if you leave this page.
              </p>
              <div style={{ display: 'flex', gap: '0.65rem' }}>
                <Button
                  variant="link"
                  onClick={() => setShowExitConfirm(false)}
                  style={{
                    flex: 1, height: '44px', borderRadius: '12px',
                    border: '1.5px solid #e5e7eb', background: '#fff',
                    color: '#1a1a1a', fontWeight: '600', fontSize: '0.9rem',
                    textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                  Keep filling
                </Button>
                <Button
                  onClick={() => { setShowExitConfirm(false); navigate(pendingNavRef.current || '/'); }}
                  style={{
                    flex: 1, height: '44px', borderRadius: '12px',
                    border: 'none', background: '#ef4444',
                    color: '#fff', fontWeight: '700', fontSize: '0.9rem',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                  Leave page
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════
  //  STEP 2 – Email verification
  // ═══════════════════════════════════════════════════════════
  if (step === 3) {
    const isSecondaryValid = secondaryEmail && !secondaryEmailError && !secondaryEmailChecking &&
      /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.com$/.test(secondaryEmail.toLowerCase()) &&
      secondaryEmail.toLowerCase() !== formData.email.toLowerCase();

    const handleSecondaryEmailSave = async () => {
      if (!isSecondaryValid || secondarySaving) return;
      setSecondarySaving(true);
      try {
        await axios.put(`${API_BASE_URL}/auth/update-secondary-email.php`,
          { secondary_email: secondaryEmail.toLowerCase().trim() },
          { headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${registeredToken}` } }
        );
        window.location.replace('/community/dashboard');
      } catch (err) {
        setSecondaryEmailError(err.response?.data?.error || 'Failed to save. You can add it later in your profile.');
        setSecondarySaving(false);
      }
    };

    return (
      <div style={{ ...sharedPageBg, display: 'flex', alignItems: 'center', minHeight: '100vh' }}>
        <style>{globalStyles}</style>
        <div style={{ position:'absolute', width:'500px', height:'500px', background:'#ffc107', borderRadius:'50%', opacity:0.08, filter:'blur(100px)', top:'-250px', right:'-250px', animation:'pulse 4s ease-in-out infinite' }} />
        <div style={{ position:'absolute', width:'400px', height:'400px', background:'#3b82f6', borderRadius:'50%', opacity:0.07, filter:'blur(100px)', bottom:'-200px', left:'-200px', animation:'pulse 4s ease-in-out infinite', animationDelay:'2s' }} />
        <div style={{ position:'absolute', width:'300px', height:'300px', background:'radial-gradient(circle,rgba(255,193,7,0.12) 0%,transparent 70%)', borderRadius:'50%', pointerEvents:'none', left:mousePosition.x-150, top:mousePosition.y-150, transition:'left 0.3s,top 0.3s', zIndex:1 }} />
        <Container style={{ position: 'relative', zIndex: 2, zoom: '0.75' }}>
          <Row className="justify-content-center">
            <Col lg={5} md={7}>
              <Card className="shadow-lg border-0" style={sharedCard}>
                <Card.Body className="p-5">
                  <div className="text-center mb-4">
                    <div style={{ width:'64px', height:'64px', borderRadius:'50%', background:'rgba(16,185,129,0.12)', border:'2px solid rgba(16,185,129,0.3)', display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 1rem' }}>
                      <i className="fas fa-check" style={{ color:'#10b981', fontSize:'1.6rem' }} />
                    </div>
                    <h3 style={{ fontWeight:'800', fontSize:'1.75rem', color:'#1a1a1a', marginBottom:'0.4rem' }}>You're registered!</h3>
                    <p style={{ color:'#9ca3af', fontSize:'0.9rem', marginBottom:0 }}>Add a backup email to help recover your account if you ever lose access.</p>
                  </div>

                  {/* Primary email info */}
                  <div style={{ display:'flex', alignItems:'center', gap:'0.6rem', padding:'0.75rem 1rem', borderRadius:'12px', background:'rgba(16,185,129,0.06)', border:'1.5px solid rgba(16,185,129,0.2)', marginBottom:'1.5rem' }}>
                    <i className="fas fa-envelope" style={{ color:'#10b981', fontSize:'1rem' }} />
                    <div>
                      <div style={{ fontSize:'0.72rem', fontWeight:'700', color:'#10b981', textTransform:'uppercase', letterSpacing:'0.05em' }}>Primary email (verified)</div>
                      <div style={{ fontSize:'0.9rem', fontWeight:'600', color:'#1a1a1a' }}>{formData.email}</div>
                    </div>
                  </div>

                  {/* Secondary email input */}
                  <Form.Group className="mb-4">
                    <Form.Label style={labelStyle}>
                      <i className="fas fa-envelope me-2" style={{ color:'#ffc107', fontSize:'0.8rem' }} />
                      Backup Email Address
                      <span style={{ marginLeft:'0.4rem', fontSize:'0.72rem', fontWeight:'600', color:'#9ca3af', textTransform:'none', letterSpacing:0 }}>(optional)</span>
                    </Form.Label>
                    <div style={{ position:'relative' }}>
                      <Form.Control
                        type="email"
                        value={secondaryEmail}
                        onChange={e => { setSecondaryEmail(e.target.value); if (secondaryEmailError) setSecondaryEmailError(''); }}
                        onFocus={() => setFocusedField('secondaryEmail')}
                        onBlur={() => setFocusedField(null)}
                        placeholder="backup@gmail.com"
                        disabled={secondarySaving}
                        style={{
                          ...inputStyle('secondaryEmail'),
                          paddingRight:'3rem',
                          border: secondaryEmailError ? '2px solid #ef4444'
                            : isSecondaryValid ? '2px solid #10b981'
                            : focusedField === 'secondaryEmail' ? '2px solid #ffc107'
                            : '2px solid rgba(0,0,0,0.1)',
                        }}
                      />
                      <div style={{ position:'absolute', right:'0.75rem', top:'50%', transform:'translateY(-50%)' }}>
                        {secondaryEmailChecking && <Spinner animation="border" style={{ color:'#ffc107', width:'14px', height:'14px', borderWidth:'2px', display:'block' }} />}
                        {!secondaryEmailChecking && secondaryEmail && (
                          isSecondaryValid
                            ? <i className="fas fa-check-circle" style={{ color:'#10b981' }} />
                            : secondaryEmailError ? <i className="fas fa-times-circle" style={{ color:'#ef4444' }} /> : null
                        )}
                      </div>
                    </div>
                    {secondaryEmailError && <FieldError msg={secondaryEmailError} />}
                    {isSecondaryValid && <FieldOk msg="Looks good!" />}
                    <small style={{ display:'block', marginTop:'0.5rem', color:'#9ca3af', fontSize:'0.8rem' }}>
                      <i className="fas fa-info-circle me-1" />Used for account recovery only. No OTP needed.
                    </small>
                  </Form.Group>

                  {/* Buttons */}
                  <div style={{ display:'flex', flexDirection:'column', gap:'0.65rem' }}>
                    <Button
                      onClick={handleSecondaryEmailSave}
                      disabled={!isSecondaryValid || secondarySaving}
                      className="w-100 border-0"
                      style={{
                        height:'52px', borderRadius:'14px',
                        background: !isSecondaryValid || secondarySaving ? '#d1d5db' : 'linear-gradient(135deg,#ffc107 0%,#ffb300 100%)',
                        color:'#000', fontWeight:'700', fontSize:'1rem',
                        boxShadow: !isSecondaryValid || secondarySaving ? 'none' : '0 8px 24px rgba(255,193,7,0.4)',
                        transition:'all 0.3s',
                      }}>
                      {secondarySaving ? <WaveDots color="#666" /> : <><i className="fas fa-save me-2" />Save & Go to Dashboard</>}
                    </Button>
                    <Button
                      variant="link"
                      onClick={() => window.location.replace('/community/dashboard')}
                      disabled={secondarySaving}
                      className="w-100 text-decoration-none"
                      style={{ color:'#9ca3af', fontWeight:'600', fontSize:'0.9rem', border:'1.5px solid rgba(0,0,0,0.08)', borderRadius:'14px', height:'48px', transition:'all 0.3s' }}
                      onMouseOver={e => { e.currentTarget.style.borderColor='#ffc107'; e.currentTarget.style.color='#ffc107'; }}
                      onMouseOut={e  => { e.currentTarget.style.borderColor='rgba(0,0,0,0.08)'; e.currentTarget.style.color='#9ca3af'; }}>
                      <i className="fas fa-forward me-2" />Skip for now
                    </Button>
                  </div>
                </Card.Body>
              </Card>

              <div className="text-center mt-3">
                <p style={{ color:'#aaa', fontSize:'0.82rem' }}>
                  <i className="fas fa-info-circle me-1" />You can always add a backup email later in your profile settings.
                </p>
              </div>
            </Col>
          </Row>
        </Container>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════
  //  STEP 2 – Email verification
  // ═══════════════════════════════════════════════════════════
  return (
    <div style={{ ...sharedPageBg, display:'flex', alignItems:'center' }}>
      <style>{globalStyles}</style>

      <div style={{ position:'absolute', width:'500px', height:'500px', background:'#ffc107', borderRadius:'50%', opacity:0.08, filter:'blur(100px)', top:'-250px', right:'-250px', animation:'pulse 4s ease-in-out infinite' }} />
      <div style={{ position:'absolute', width:'400px', height:'400px', background:'#3b82f6', borderRadius:'50%', opacity:0.07, filter:'blur(100px)', bottom:'-200px', left:'-200px', animation:'pulse 4s ease-in-out infinite', animationDelay:'2s' }} />
      <div style={{ position:'absolute', width:'300px', height:'300px', background:'radial-gradient(circle,rgba(255,193,7,0.12) 0%,transparent 70%)', borderRadius:'50%', pointerEvents:'none', left:mousePosition.x-150, top:mousePosition.y-150, transition:'left 0.3s,top 0.3s', zIndex:1 }} />

      <Container style={{ position:'relative', zIndex:2, zoom:'0.75' }}>
        <Row className="justify-content-center">
          <Col lg={5} md={7}>

            <Card className="shadow-lg border-0" style={sharedCard}>
              <Card.Body className="p-5">

                <div className="text-center mb-4">
                  <i className="fas fa-envelope-open-text" style={{ fontSize:'3rem', color:'#ffc107', filter:'drop-shadow(0 0 16px rgba(255,193,7,0.4))', display:'block', marginBottom:'0.75rem' }} />
                  <h3 style={{ fontWeight:'800', fontSize:'1.85rem', color:'#1a1a1a', marginBottom:'0.4rem' }}>Verify Your Email</h3>
                  <p style={{ color:'#9ca3af', fontSize:'0.9rem', marginBottom:'0.25rem' }}>We sent a 6-digit code to</p>
                  <p style={{ color:'#ffc107', fontWeight:'700', fontSize:'1rem', marginBottom:0 }}>{formData.email}</p>
                </div>

                {error && (
                  <Alert variant="danger" dismissible onClose={() => setError('')} className="mb-3"
                    style={{ borderRadius:'14px', border:'2px solid rgba(239,68,68,0.2)', background:'rgba(239,68,68,0.07)', color:'#1a1a1a' }}>
                    <div className="d-flex"><i className="fas fa-exclamation-circle me-2 mt-1" style={{ color:'#ef4444' }} /><div><b>Error</b><div style={{ fontSize:'0.875rem', color:'#555' }}>{error}</div></div></div>
                  </Alert>
                )}
                {success && (
                  <Alert variant="success" className="mb-3"
                    style={{ borderRadius:'14px', border:'2px solid rgba(16,185,129,0.2)', background:'rgba(16,185,129,0.07)', color:'#1a1a1a' }}>
                    <div className="d-flex"><i className="fas fa-check-circle me-2 mt-1" style={{ color:'#10b981' }} /><div><b>Success</b><div style={{ fontSize:'0.875rem', color:'#555' }}>{success}</div></div></div>
                  </Alert>
                )}

                <Form onSubmit={handleVerification}>
                  <Form.Group className="mb-4">
                    <Form.Label className="d-block text-center mb-3" style={{ fontWeight:'600', color:'#1a1a1a', fontSize:'0.95rem' }}>
                      <i className="fas fa-key me-2" style={{ color:'#ffc107' }} />Enter 6-Digit Code
                    </Form.Label>
                    <div
                      onPaste={handleOtpPaste}
                      style={{ display:'flex', justifyContent:'center', gap:'0.6rem' }}
                    >
                      {[0, 1, 2, 3, 4, 5].map((i) => (
                        <input
                          key={i}
                          ref={(el) => (otpRefs.current[i] = el)}
                          type="text"
                          inputMode="numeric"
                          maxLength={1}
                          value={verificationCode[i] || ''}
                          disabled={loading}
                          onChange={(e) => handleOtpChange(i, e.target.value)}
                          onKeyDown={(e) => handleOtpKeyDown(i, e)}
                          style={{
                            width: '50px',
                            height: '58px',
                            borderRadius: '14px',
                            border: verificationCode[i] ? '2.5px solid #ffc107' : '2.5px dashed #d1d5db',
                            fontSize: '1.7rem',
                            fontWeight: 'bold',
                            textAlign: 'center',
                            background: 'rgba(255,193,7,0.04)',
                            color: '#1a1a1a',
                            outline: 'none',
                            transition: 'all 0.3s',
                          }}
                          onFocus={(e) => { e.target.style.border = '2.5px solid #ffc107'; e.target.style.boxShadow = '0 0 0 4px rgba(255,193,7,0.15)'; }}
                          onBlur={(e) => { e.target.style.boxShadow = 'none'; if (!verificationCode[i]) e.target.style.border = '2.5px dashed #d1d5db'; }}
                        />
                      ))}
                    </div>
                    <div className="text-center mt-2">
                      {codeExpiry > 0 ? (
                        <small style={{ color: codeExpiry <= 30 ? '#ef4444' : '#9ca3af', fontSize:'0.85rem', fontWeight: codeExpiry <= 30 ? '700' : '400', transition:'all 0.3s' }}>
                          <i className="fas fa-clock me-1" />
                          Code expires in{' '}
                          <span style={{ fontWeight:'700' }}>{formatExpiry(codeExpiry)}</span>
                        </small>
                      ) : (
                        <small style={{ color:'#ef4444', fontSize:'0.85rem', fontWeight:'700' }}>
                          <i className="fas fa-times-circle me-1" />Code has expired — please request a new one
                        </small>
                      )}
                    </div>
                  </Form.Group>

                  <Button type="submit" disabled={loading || verificationCode.length !== 6 || codeExpiry === 0} className="w-100 border-0 mb-3"
                    style={{
                      height:'52px', borderRadius:'14px',
                      background: loading || verificationCode.length !== 6 || codeExpiry === 0 ? '#d1d5db' : 'linear-gradient(135deg,#ffc107 0%,#ffb300 100%)',
                      color:'#000', fontWeight:'700', fontSize:'1rem',
                      boxShadow: loading || verificationCode.length !== 6 ? 'none' : '0 8px 24px rgba(255,193,7,0.4)',
                      transition:'all 0.3s',
                    }}
                    onMouseOver={e => { if (!loading && verificationCode.length === 6) e.currentTarget.style.transform='translateY(-2px)'; }}
                    onMouseOut={e  => { e.currentTarget.style.transform='translateY(0)'; }}>
                    {loading
                      ? <WaveDots color="#666" />
                      : <><i className="fas fa-check-circle me-2" />Verify & Complete Registration</>}
                  </Button>

                  <hr style={{ opacity:0.1 }} />

                  <div className="text-center mb-2">
                    <p style={{ color:'#9ca3af', fontSize:'0.85rem', marginBottom:'0.75rem' }}>Didn't receive the code?</p>
                    <Button variant="link" onClick={handleResendCode} disabled={loading || resendCooldown > 0}
                      className="text-decoration-none"
                      style={{ color: resendCooldown > 0 ? '#9ca3af' : '#ffc107', fontWeight:'600', fontSize:'0.9rem', border:'none', transition:'all 0.3s' }}>
                      {resendCooldown > 0
                        ? <><i className="fas fa-clock me-1" />Resend in {resendCooldown}s</>
                        : <><i className="fas fa-redo me-1" />Resend Verification Code</>}
                    </Button>
                  </div>

                  <div className="text-center">
                    <Button variant="link" onClick={() => { setShowExitConfirm(true); }}
                      className="text-decoration-none" style={{ color:'#9ca3af', fontSize:'0.85rem', border:'none', transition:'all 0.3s' }}
                      onMouseOver={e => e.currentTarget.style.color='#ffc107'}
                      onMouseOut={e  => e.currentTarget.style.color='#9ca3af'}>
                      <i className="fas fa-arrow-left me-1" />Back to Registration
                    </Button>
                  </div>
                </Form>
              </Card.Body>
            </Card>

            <Card className="mt-3 border-0" style={{ borderRadius:'14px', background:'rgba(255,193,7,0.05)', border:'1px solid rgba(255,193,7,0.15)' }}>
              <Card.Body className="p-3 text-center">
                <small style={{ color:'#9ca3af', fontSize:'0.85rem' }}>
                  <i className="fas fa-info-circle me-1" style={{ color:'#ffc107' }} />Check your spam folder if you don't see the email
                </small>
              </Card.Body>
            </Card>

            <div className="text-center mt-3">
              <p style={{ color:'#aaa', fontSize:'0.82rem' }}><i className="fas fa-shield-alt me-2" />Secure and encrypted connection</p>
            </div>
          </Col>
        </Row>
      </Container>

      {/* ── Exit Confirmation Modal (Step 2 → back to Step 1) ── */}
      {showExitConfirm && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 99999,
          background: 'rgba(0,0,0,0.45)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <div style={{
            background: '#fff', borderRadius: '20px', padding: '2rem',
            maxWidth: '400px', width: 'calc(100% - 2rem)',
            boxShadow: '0 24px 60px rgba(0,0,0,0.2)',
            textAlign: 'center', animation: 'dropDown 0.3s ease-out',
          }}>
            <div style={{
              width: '60px', height: '60px', borderRadius: '16px',
              background: 'rgba(239,68,68,0.12)', margin: '0 auto 1rem',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '1.5rem', color: '#ef4444',
            }}>
              <i className="fas fa-exclamation-triangle" />
            </div>
            <h5 style={{ fontWeight: '700', color: '#1a1a1a', marginBottom: '0.4rem' }}>
              {step === 1 ? 'Leave registration?' : 'Go back to registration?'}
            </h5>
            <p style={{ fontSize: '0.88rem', color: '#6b7280', lineHeight: 1.55, marginBottom: '1.5rem' }}>
              {step === 1
                ? 'Your progress will be lost if you leave this page.'
                : 'Your verification code will be cleared and you\'ll need to request a new one. Your form data will be restored.'}
            </p>
            <div style={{ display: 'flex', gap: '0.65rem' }}>
              <Button
                variant="link"
                onClick={() => setShowExitConfirm(false)}
                style={{
                  flex: 1, height: '44px', borderRadius: '12px',
                  border: '1.5px solid #e5e7eb', background: '#fff',
                  color: '#1a1a1a', fontWeight: '600', fontSize: '0.9rem',
                  textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                {step === 1 ? 'Keep filling' : 'Stay here'}
              </Button>
              <Button
                onClick={() => {
                  setShowExitConfirm(false);
                  if (step === 1) {
                    navigate('/');
                  } else {
                    setVerificationCode('');
                    setError('');
                    setSuccess('');
                    try { sessionStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
                    setStep(1);
                  }
                }}
                style={{
                  flex: 1, height: '44px', borderRadius: '12px',
                  border: 'none', background: '#ef4444',
                  color: '#fff', fontWeight: '700', fontSize: '0.9rem',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                {step === 1 ? 'Leave page' : 'Go back'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ── Small helper components ────────────────────────────────
const WaveDots = ({ color = '#ffffff' }) => (
  <span style={{ display:'inline-flex', alignItems:'center', gap:'6px', height:'1.05rem' }}>
    <span style={{ width:'8px', height:'8px', borderRadius:'50%', background:color, display:'inline-block', animation:'waveDots 1.2s ease-in-out infinite', animationDelay:'0s' }} />
    <span style={{ width:'8px', height:'8px', borderRadius:'50%', background:color, display:'inline-block', animation:'waveDots 1.2s ease-in-out infinite', animationDelay:'0.15s' }} />
    <span style={{ width:'8px', height:'8px', borderRadius:'50%', background:color, display:'inline-block', animation:'waveDots 1.2s ease-in-out infinite', animationDelay:'0.3s' }} />
  </span>
);

const Req = () => <span style={{ color:'#ef4444', marginLeft:'2px' }}>*</span>;

const FieldError = ({ msg, color = '#ef4444' }) =>
  msg ? <small style={{ color, display:'block', marginTop:'0.35rem', fontSize:'0.8rem' }}><i className="fas fa-times-circle me-1" />{msg}</small> : null;

const FieldOk = ({ msg }) =>
  <small style={{ color:'#10b981', display:'block', marginTop:'0.35rem', fontSize:'0.8rem' }}><i className="fas fa-check-circle me-1" />{msg}</small>;

const FieldHint = ({ msg }) =>
  <small style={{ color:'#9ca3af', display:'block', marginTop:'0.35rem', fontSize:'0.8rem' }}><i className="fas fa-info-circle me-1" />{msg}</small>;

const SectionHeading = ({ icon, label }) => (
  <div style={{ display:'flex', alignItems:'center', gap:'0.5rem', marginBottom:'1rem', marginTop:'0.5rem' }}>
    <i className={`fas ${icon}`} style={{ color:'#ffc107', fontSize:'0.95rem' }} />
    <span style={{ fontWeight:'700', fontSize:'0.95rem', color:'#1a1a1a' }}>{label}</span>
    <div style={{ flex:1, height:'1px', background:'rgba(0,0,0,0.08)', marginLeft:'0.5rem' }} />
  </div>
);

const EyeToggle = ({ show, onToggle, disabled }) => (
  <div onClick={onToggle} style={{ position:'absolute', right:'0.75rem', top:'50%', transform:'translateY(-50%)', cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.5 : 1 }}>
    <i className={`fas fa-eye${show ? '-slash' : ''}`} style={{ color:'#9ca3af', fontSize:'1rem', transition:'color 0.3s' }}
      onMouseOver={e => !disabled && (e.target.style.color='#ffc107')}
      onMouseOut={e  => !disabled && (e.target.style.color='#9ca3af')} />
  </div>
);

export default Register;