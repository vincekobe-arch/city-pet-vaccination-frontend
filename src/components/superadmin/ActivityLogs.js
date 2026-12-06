import React, { useState, useEffect, useMemo } from 'react';
import { Modal } from 'react-bootstrap';
import { activityLogAPI, handleAPIError } from '../../services/api';
import { todayPH } from '../../utils/serverTime';

const ROLE_LABELS = {
  barangay_official: 'Admin',
  private_clinic: 'Private Clinic',
  super_admin: 'Super Admin',
  pet_owner: 'Community',
};

const TYPE_OPTIONS = [
  { value: 'vaccination',    label: 'Vaccination' },
  { value: 'deworming',      label: 'Deworming' },
  { value: 'sterilization',  label: 'Sterilization' },
  { value: 'microchip',      label: 'Microchip' },
  { value: 'seminar',        label: 'Seminar' },
  { value: 'other',          label: 'Other Events' },
  { value: 'pet_registered', label: 'Pet Registered' },
  { value: 'pet_updated',    label: 'Pet Updated' },
  { value: 'report_submitted', label: 'Reports' },
  { value: 'login',            label: 'Login' },
  { value: 'account_locked',   label: 'Account Locked' },
  { value: 'account_created',  label: 'Account Created' },
  { value: 'account_updated',  label: 'Account Updated' },
  { value: 'account_deactivated', label: 'Account Deactivated' },
  { value: 'account_restored',    label: 'Account Restored' },
  { value: 'password_reset',      label: 'Password Reset' },
  { value: 'password_changed',    label: 'Password Changed' },
];

const TYPE_META = {
  vaccination:   { color: '#e0a800', icon: 'fa-syringe' },
  deworming:     { color: '#0d6efd', icon: 'fa-pills' },
  seminar:       { color: '#0aa2c0', icon: 'fa-graduation-cap' },
  sterilization: { color: '#198754', icon: 'fa-cut' },
  microchip:     { color: '#d63384', icon: 'fa-microchip' },
  other:         { color: '#6f42c1', icon: 'fa-calendar-check' },
  walk_in:       { color: '#fd7e14', icon: 'fa-walking' },
  system:        { color: '#6b7280', icon: 'fa-cog' },
  // system log types
  login:               { color: '#0d6efd', icon: 'fa-sign-in-alt' },
  account_locked:      { color: '#dc3545', icon: 'fa-lock' },
  account_created:     { color: '#198754', icon: 'fa-user-plus' },
  account_updated:     { color: '#6b7280', icon: 'fa-user-edit' },
  account_deactivated: { color: '#dc3545', icon: 'fa-user-slash' },
  account_restored:    { color: '#198754', icon: 'fa-user-check' },
  password_reset:      { color: '#e0a800', icon: 'fa-key' },
  password_changed:    { color: '#0d6efd', icon: 'fa-key' },
  lost_pet_added:      { color: '#6f42c1', icon: 'fa-paw' },
  lost_pet_found:      { color: '#198754', icon: 'fa-home' },
  lost_pet_reopened:   { color: '#dc3545', icon: 'fa-search' },
  lost_pet_removed:    { color: '#dc3545', icon: 'fa-trash-alt' },
  walk_in_updated:     { color: '#fd7e14', icon: 'fa-edit' },
  walk_in_deleted:     { color: '#dc3545', icon: 'fa-trash-alt' },
  pet_registered:      { color: '#20c997', icon: 'fa-paw' },
  pet_updated:         { color: '#20c997', icon: 'fa-edit' },
  event_registration:  { color: '#0aa2c0', icon: 'fa-calendar-plus' },
  report_submitted:    { color: '#dc3545', icon: 'fa-flag' },

};

const CATEGORY_TAGS = {
  record:    { label: 'Record',    bg: 'rgba(255,193,7,0.16)',   fg: '#8a6700' },
  event:     { label: 'Event',     bg: 'rgba(13,110,253,0.1)',   fg: '#0d6efd' },
  system:    { label: 'System',    bg: 'rgba(107,114,128,0.12)', fg: '#4b5563' },
  community: { label: 'Community', bg: 'rgba(13,162,192,0.12)',  fg: '#0a7a91' },
  report:    { label: 'Report',    bg: 'rgba(220,53,69,0.1)',    fg: '#dc3545' },
};

// One key per person who performed an action (used by the export modal)
const userKey = (log) => `${log.performed_by_role || ''}|${log.performed_by_username || log.performed_by_name || ''}`;

const STATUS_COLORS = {
  active: '#198754',
  scheduled: '#198754',
  ongoing: '#0d6efd',
  completed: '#6b7280',
  archived: '#dc3545',
  cancelled: '#dc3545',
  success: '#198754',
  locked: '#dc3545',
};

const PAGE_SIZE = 10;
const EMPTY_FILTERS = { search: '', role: '', category: '', type: '', dateFrom: '', dateTo: '' };

// "2026-11-10 07:04:07" -> Date (Safari-safe)
const toDate = (value) => (value ? new Date(String(value).replace(' ', 'T')) : null);

const formatDate = (value) => {
  const d = toDate(value);
  return d && !isNaN(d) ? d.toLocaleDateString('en-US', { timeZone: 'Asia/Manila', year: 'numeric', month: 'short', day: 'numeric' }) : '';
};

const formatTime = (value) => {
  const d = toDate(value);
  return d && !isNaN(d) ? d.toLocaleTimeString('en-US', { timeZone: 'Asia/Manila', hour: 'numeric', minute: '2-digit' }) : '';
};

// Shows time only when the underlying value actually carries one
// (health-record dates like vaccination_date are DATE-only in the DB,
// so they stay date-only here rather than showing a fake midnight time).
const formatActivityWhen = (value) => {
  if (!value) return '';
  const d = toDate(value);
  if (!d || isNaN(d)) return '';
  const carriesTime = String(value).length > 10;
  return carriesTime
    ? d.toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
    : d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
};

// "08:30:00" -> "8:30 AM"
const formatClock = (value) => {
  if (!value) return '';
  const [h, m] = String(value).split(':');
  const hour = parseInt(h, 10);
  return `${hour % 12 || 12}:${m} ${hour >= 12 ? 'PM' : 'AM'}`;
};

const capitalize = (value) => (value ? String(value).charAt(0).toUpperCase() + String(value).slice(1) : '');

const getBaseType = (log) => (log.activity_type || '').replace('_event', '');

const initialsOf = (name) =>
  (name || '?').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

const ActivityLogs = () => {
  const [logs, setLogs] = useState([]);           // current page only
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [categoryCounts, setCategoryCounts] = useState({ record: 0, event: 0, community: 0, system: 0, report: 0 });
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Export modal — needs the FULL filtered set (not just the visible page),
  // so it's fetched separately only when the modal is actually opened.
  const [showExport, setShowExport] = useState(false);
  const [exportAllLogs, setExportAllLogs] = useState([]);
  const [exportLoading, setExportLoading] = useState(false);
  const [exportUsers, setExportUsers] = useState([]);          // selected user keys
  const [userSearch, setUserSearch] = useState('');
  const [exportRange, setExportRange] = useState('today');     // today | range | all
  const [exportFrom, setExportFrom] = useState('');
  const [exportTo, setExportTo] = useState('');
  const [exportCategory, setExportCategory] = useState('');

  // Debounce the free-text search so every keystroke doesn't hit the server
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(filters.search.trim()), 400);
    return () => clearTimeout(t);
  }, [filters.search]);

  // Any filter change jumps back to page 1
  useEffect(() => {
    setPage(1);
  }, [filters.role, filters.category, filters.type, filters.dateFrom, filters.dateTo, debouncedSearch]);

  // Fetches exactly one page from the server — old rows are fully replaced,
  // never accumulated, so memory and render cost stay flat as history grows.
  useEffect(() => {
    loadLogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, filters.role, filters.category, filters.type, filters.dateFrom, filters.dateTo, debouncedSearch]);

  const buildQuery = (pageNum, limit = PAGE_SIZE) => {
    const params = new URLSearchParams();
    params.set('page', pageNum);
    params.set('limit', limit);
    if (filters.role) params.set('role', filters.role);
    if (filters.category) params.set('category', filters.category);
    if (filters.type) params.set('type', filters.type);
    if (filters.dateFrom) params.set('date_from', filters.dateFrom);
    if (filters.dateTo) params.set('date_to', filters.dateTo);
    if (debouncedSearch) params.set('search', debouncedSearch);
    return '?' + params.toString();
  };

  const loadLogs = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await activityLogAPI.getAll(buildQuery(page));
      setLogs(res.data.logs || []);
      setTotal(res.data.total || 0);
      setTotalPages(res.data.total_pages || 1);
      setCategoryCounts(res.data.category_counts || { record: 0, event: 0, community: 0, system: 0 });
    } catch (err) {
      setError(handleAPIError(err).message);
      setLogs([]);
    } finally {
      setLoading(false);
    }
  };

  const setFilter = (field, value) => setFilters((prev) => ({ ...prev, [field]: value }));
  const handleFilter = (field) => (e) => setFilter(field, e.target.value);
  const resetFilters = () => setFilters(EMPTY_FILTERS);
  const hasFilters = Object.values(filters).some(Boolean);

  // Everyone who appears in the export source set
  const people = useMemo(() => {
    const map = new Map();
    exportAllLogs.forEach((log) => {
      const key = userKey(log);
      const cur = map.get(key) || {
        key,
        name: log.performed_by_name || log.performed_by_username || 'Unknown',
        org: log.organization || ROLE_LABELS[log.performed_by_role] || '',
        role: log.performed_by_role,
        count: 0,
      };
      cur.count += 1;
      map.set(key, cur);
    });
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [exportAllLogs]);

  const shownPeople = useMemo(() => {
    const t = userSearch.trim().toLowerCase();
    return t ? people.filter((p) => `${p.name} ${p.org}`.toLowerCase().includes(t)) : people;
  }, [people, userSearch]);

  const exportLogs = useMemo(() => {
    const today = todayPH();
    const chosen = new Set(exportUsers);
    return exportAllLogs.filter((log) => {
      if (!chosen.has(userKey(log))) return false;
      if (exportCategory && log.category !== exportCategory) return false;
      const day = (log.created_at || '').slice(0, 10);
      if (exportRange === 'today') return day === today;
      if (exportRange === 'range') {
        if (exportFrom && day < exportFrom) return false;
        if (exportTo && day > exportTo) return false;
      }
      return true;
    });
  }, [exportAllLogs, exportUsers, exportRange, exportFrom, exportTo, exportCategory]);

  const openExport = async () => {
    setShowExport(true);
    setUserSearch('');
    setExportRange('today');
    setExportFrom(filters.dateFrom || '');
    setExportTo(filters.dateTo || '');
    setExportCategory(filters.category || '');
    setExportLoading(true);
    try {
      // Full filtered-by-date/category set, independent of the main table's
      // current page — the modal's own Date/Category controls re-slice this
      // client-side exactly as before.
      const res = await activityLogAPI.getAll('?limit=all');
      const all = res.data.logs || [];
      setExportAllLogs(all);
      setExportUsers([...new Set(all.map(userKey))]);
    } catch (err) {
      setError(handleAPIError(err).message);
    } finally {
      setExportLoading(false);
    }
  };
  const toggleUser = (key) =>
    setExportUsers((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  const allShownChecked = shownPeople.length > 0 && shownPeople.every((p) => exportUsers.includes(p.key));
  const toggleAllShown = () => {
    const keys = shownPeople.map((p) => p.key);
    setExportUsers((prev) => (allShownChecked ? prev.filter((k) => !keys.includes(k)) : [...new Set([...prev, ...keys])]));
  };
  const rangeInvalid = exportRange === 'range' && (!exportFrom || !exportTo || exportFrom > exportTo);

  const pageLogs = logs; // already just this page, fetched from the server
  const firstShown = total ? (page - 1) * PAGE_SIZE + 1 : 0;
  const lastShown = Math.min(page * PAGE_SIZE, total);

  // Page numbers with gaps, e.g. 1 … 4 5 6 … 12
  const pageNumbers = useMemo(() => {
    const set = new Set([1, totalPages, page - 1, page, page + 1]);
    const list = [...set].filter((n) => n >= 1 && n <= totalPages).sort((a, b) => a - b);
    const out = [];
    list.forEach((n, i) => {
      if (i > 0 && n - list[i - 1] > 1) out.push('gap-' + n);
      out.push(n);
    });
    return out;
  }, [page, totalPages]);

  const exportCSV = (list) => {
        const headers = [
      'Log ID', 'Date Added', 'Time Added', 'Performed By', 'Username', 'Role',
      'Organization / Clinic', 'Clinic Code', 'Office Role', 'Category', 'Action',
      'Item / Event Title', 'Pet Name', 'Registration No.', 'Species', 'Owner',
      'Veterinarian', 'Status',
    ];

    const rows = list.map((log) => [
      log.log_id,
      formatDate(log.created_at),
      formatTime(log.created_at),
      log.performed_by_name,
      log.performed_by_username,
      ROLE_LABELS[log.performed_by_role] || log.performed_by_role,
      log.organization,
      log.clinic_code,
      log.office_role,
      (CATEGORY_TAGS[log.category] || CATEGORY_TAGS.record).label,
      log.details ? `${log.action} — ${log.details}` : log.action,
      log.item_name,
      log.pet_name,
      log.registration_number,
      capitalize(log.species),
      log.owner_name,
      log.veterinarian_name,
      capitalize(log.status),
    ]);
    const escape = (value) => {
      const text = value === null || value === undefined ? '' : String(value);
      return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };

    const csv = [headers, ...rows].map((row) => row.map(escape).join(',')).join('\n');
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const today = todayPH();
    const span = exportRange === 'today' ? today : exportRange === 'range' ? `${exportFrom}_to_${exportTo}` : `all-dates_${today}`;
    link.download = `activity-logs_${span}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const styles = `
    .al-page-wrap { min-height: 100vh; background: #ffffff; padding: 1.5rem; zoom: 0.75; }
    @media (min-width: 1600px) { .al-page-wrap { zoom: 0.9; } }
    @media (min-width: 1920px) { .al-page-wrap { zoom: 1; } }
    @media (max-width: 768px) { .al-page-wrap { zoom: 1; padding: 1rem 0.75rem 5rem; } }
    .al-title { font-weight: 700; color: #1f2328; font-size: 1.75rem; margin: 0; }
    .al-sub { color: #6b7280; font-size: 0.95rem; margin: 0.15rem 0 1.5rem; }
    .al-anim { animation: alIn 0.45s ease-out backwards; animation-delay: var(--d, 0s); }
    @keyframes alIn { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
    .al-panel { background: #fff; border: 1px solid #e9ecef; border-radius: 14px; box-shadow: 0 1px 3px rgba(16,24,40,0.04); overflow: hidden; }

    .al-tools { padding: 0.9rem 1.35rem; border-bottom: 1px solid #eef0f3; background: #fafbfc; display: flex; flex-direction: column; gap: 0.6rem; }
    .al-row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
    .al-search { position: relative; flex: 1 1 260px; }
    .al-search i { position: absolute; left: 0.75rem; top: 50%; transform: translateY(-50%); color: #9ca3af; font-size: 0.8rem; }
    .al-input { width: 100%; height: 36px; border: 1px solid #e5e7eb; border-radius: 9px; background: #fff; padding: 0 0.75rem; font-size: 0.84rem; color: #1f2328; outline: none; transition: border-color 0.15s ease, box-shadow 0.15s ease; }
    .al-search .al-input { padding-left: 2rem; }
    .al-input:focus { border-color: #e0a800; box-shadow: 0 0 0 3px rgba(255,193,7,0.2); }
    select.al-input { width: auto; padding-right: 2rem; cursor: pointer; appearance: none; background-image: url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3e%3cpath fill='none' stroke='%236b7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='m2 5 6 6 6-6'/%3e%3c/svg%3e"); background-repeat: no-repeat; background-position: right 0.65rem center; background-size: 12px; }
    .al-seg { display: inline-flex; padding: 3px; border-radius: 10px; background: #eef0f3; }
    .al-seg button { border: none; background: transparent; padding: 0.3rem 0.75rem; border-radius: 8px; font-size: 0.8rem; font-weight: 600; color: #5b6270; white-space: nowrap; transition: background 0.15s ease, color 0.15s ease, box-shadow 0.15s ease; }
    .al-seg button:hover { color: #1f2328; }
    .al-seg button.on { background: #fff; color: #1f2328; box-shadow: 0 1px 3px rgba(16,24,40,0.12); }
    .al-date { display: inline-flex; align-items: center; gap: 0.4rem; font-size: 0.78rem; color: #6b7280; font-weight: 600; }
    .al-date .al-input { width: 145px; }
    .al-link { border: none; background: none; padding: 0; color: #0d6efd; font-size: 0.8rem; font-weight: 600; }
    .al-link:hover { text-decoration: underline; }
    .al-link:disabled { color: #c4c9d0; text-decoration: none; }

    .al-summary { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; padding: 0.7rem 1.35rem; }
    .al-count { font-size: 0.85rem; color: #1f2328; font-weight: 600; }
    .al-mini { display: inline-flex; align-items: center; gap: 0.35rem; font-size: 0.75rem; color: #6b7280; }
    .al-mini i { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }
    .al-btn { display: inline-flex; align-items: center; gap: 0.45rem; height: 36px; padding: 0 0.95rem; border-radius: 9px; font-size: 0.82rem; font-weight: 600; border: 1px solid transparent; transition: background 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease; white-space: nowrap; }
    .al-btn.primary { background: #1f2328; color: #fff; }
    .al-btn.primary:hover:not(:disabled) { background: #000; transform: translateY(-1px); box-shadow: 0 4px 12px rgba(16,24,40,0.2); }
    .al-btn.ghost { background: #fff; color: #1f2328; border-color: #e5e7eb; }
    .al-btn.ghost:hover:not(:disabled) { background: #f6f7f9; }
    .al-btn:disabled { opacity: 0.45; cursor: not-allowed; }

    .al-table-wrap { padding: 0 1.35rem 0.5rem; overflow-x: auto; }
    .al-table { width: 100%; border-collapse: separate; border-spacing: 0; font-size: 0.82rem; }
    .al-table th { position: sticky; top: 0; background: #fff; z-index: 1; font-size: 0.68rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #9ca3af; padding: 0.55rem 0.6rem; border-bottom: 1px solid #eef0f3; white-space: nowrap; text-align: left; }
    .al-table td { padding: 0.7rem 0.6rem; border-bottom: 1px solid #f3f4f6; vertical-align: middle; color: #1f2328; }
    .al-table tbody tr { animation: alRow 0.35s ease-out backwards; transition: background 0.15s ease; }
    .al-table tbody tr:hover { background: #fafbfc; }
    .al-muted { color: #6b7280; font-size: 0.75rem; }
    .al-strong { font-weight: 600; }
    .al-user { display: flex; align-items: center; gap: 0.6rem; min-width: 0; }
    .al-avatar { width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 0.68rem; font-weight: 800; flex-shrink: 0; }
    .al-ellipsis { max-width: 320px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .al-tag { display: inline-flex; align-items: center; gap: 0.3rem; font-size: 0.68rem; font-weight: 700; padding: 0.15rem 0.5rem; border-radius: 999px; white-space: nowrap; }
    .al-type { width: 30px; height: 30px; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 0.78rem; flex-shrink: 0; }

    .al-skel { height: 44px; border-radius: 8px; margin: 0.5rem 0; background: linear-gradient(90deg, #f3f4f6 25%, #e9ebee 37%, #f3f4f6 63%); background-size: 400% 100%; animation: alShimmer 1.3s ease infinite; }
    .al-empty { text-align: center; padding: 2.5rem 1rem; }
    .al-empty .ic { width: 58px; height: 58px; border-radius: 16px; margin: 0 auto 0.8rem; background: #f3f4f6; color: #9ca3af; display: flex; align-items: center; justify-content: center; font-size: 1.4rem; }

    .al-foot { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; flex-wrap: wrap; padding: 0.75rem 1.35rem; border-top: 1px solid #eef0f3; }
    .al-pages { display: flex; align-items: center; gap: 0.25rem; }
    .al-page { display: inline-flex; align-items: center; justify-content: center; min-width: 32px; height: 32px; padding: 0 0.5rem; border-radius: 8px; border: 1px solid transparent; background: transparent; font-size: 0.8rem; font-weight: 600; color: #4b5563; }
    .al-page:hover:not(:disabled) { background: #f3f4f6; }
    .al-page.on { background: #ffc107; color: #1f2328; }
    .al-page.nav { border-color: #e5e7eb; background: #fff; }
    .al-page:disabled { opacity: 0.4; cursor: not-allowed; }
    .al-gap { color: #9ca3af; padding: 0 0.2rem; font-size: 0.8rem; }

    .al-seg button:focus-visible, .al-btn:focus-visible, .al-page:focus-visible, .al-link:focus-visible { outline: 2px solid #e0a800; outline-offset: 2px; }

    @keyframes alRow { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
    @keyframes alShimmer { 0% { background-position: 100% 50%; } 100% { background-position: 0 50%; } }
    @media (max-width: 768px) {
      .al-date .al-input { width: 130px; }
      .al-hide-sm { display: none; }
    }
    /* fixed columns so long names/details cut off with … instead of pushing Status off screen */
    .al-table { table-layout: fixed; }
    .al-table th.c-date { width: 130px; }
    .al-table th.c-by { width: 38%; }
    .al-table th.c-act { width: 42%; }
    .al-table th.c-status { width: 100px; }
    .al-table td > div, .al-user > div { min-width: 0; }
    .al-ellipsis { max-width: 100%; }
    .al-table td > .d-flex > div:last-child { flex: 1; }
    @media (max-width: 1199px) and (min-width: 769px) {
      .al-hide-lt { display: none; }
      .al-table th.c-by { width: 40%; }
      .al-table th.c-act { width: 42%; }
    }
    @media (max-width: 768px) {
      .al-table { table-layout: auto; }
      .al-table th { width: auto !important; }
      .al-table td .al-ellipsis { max-width: 220px; }
    }
    .al-alert { display: flex; align-items: center; gap: 0.6rem; padding: 0.65rem 0.85rem; border-radius: 10px; font-size: 0.84rem; background: rgba(220,53,69,0.07); border: 1px solid rgba(220,53,69,0.25); color: #842029; }
    .al-alert span { flex: 1; }
    .al-x { border: none; background: transparent; color: inherit; width: 26px; height: 26px; border-radius: 7px; opacity: 0.7; }
    .al-x:hover { opacity: 1; background: rgba(220,53,69,0.1); }
    .al-modal .modal-content { border: none; border-radius: 16px; overflow: hidden; box-shadow: 0 24px 60px rgba(16,24,40,0.2); }
    .al-zoom { zoom: 0.75; }
    @media (min-width: 1600px) { .al-zoom { zoom: 0.9; } }
    @media (min-width: 1920px) { .al-zoom { zoom: 1; } }
    @media (max-width: 768px) { .al-zoom { zoom: 1; } }
    .al-mhead { display: flex; align-items: center; gap: 0.85rem; padding: 1.15rem 1.4rem; border-bottom: 1px solid #eef0f3; background: linear-gradient(180deg, rgba(255,193,7,0.08), #fff); }
    .al-mhead .ic { width: 44px; height: 44px; border-radius: 12px; background: rgba(255,193,7,0.16); color: #b58900; display: flex; align-items: center; justify-content: center; font-size: 1.05rem; flex-shrink: 0; }
    .al-mtitle { font-size: 1.1rem; font-weight: 700; color: #1f2328; margin: 0; }
    .al-mbody { padding: 1.2rem 1.4rem; }
    .al-msec { font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #6b7280; margin: 0 0 0.5rem; display: flex; align-items: center; gap: 0.4rem; }
    .al-msec i { color: #e0a800; }
    .al-users { border: 1px solid #e5e7eb; border-radius: 12px; max-height: 260px; overflow-y: auto; }
    .al-urow { display: flex; align-items: center; gap: 0.65rem; padding: 0.55rem 0.8rem; border-bottom: 1px solid #f3f4f6; cursor: pointer; margin: 0; }
    .al-urow:last-child { border-bottom: none; }
    .al-urow:hover { background: #fafbfc; }
    .al-urow input { width: 16px; height: 16px; accent-color: #e0a800; flex-shrink: 0; cursor: pointer; }
    .al-urow.all { background: #fafbfc; font-weight: 700; position: sticky; top: 0; z-index: 1; }
    .al-ucount { margin-left: auto; font-size: 0.72rem; color: #6b7280; font-weight: 600; white-space: nowrap; }
    .al-mfoot { display: flex; align-items: center; gap: 0.6rem; padding: 0.9rem 1.4rem; border-top: 1px solid #eef0f3; }
    .al-preview { font-size: 0.84rem; color: #4b5563; margin-right: auto; }
    .al-preview strong { color: #1f2328; }
    @media (prefers-reduced-motion: reduce) {
      .al-table tbody tr, .al-skel, .al-anim { animation: none !important; }
    }
  `;

  return (
    <div className="al-page-wrap">
      <style>{styles}</style>

      {/* Header */}
      <div className="al-anim">
        <h2 className="al-title">Activity Logs</h2>
        <p className="al-sub">Records and events added by City Vet admins and private clinics.</p>
      </div>

      <div className="al-panel al-anim" style={{ '--d': '0.08s' }}>
      {/* Filters */}
      <div className="al-tools">
        <div className="al-row">
          <div className="al-search">
            <i className="fas fa-search" />
            <input
              className="al-input"
              placeholder="Search name, clinic, pet, reg. no., event..."
              value={filters.search}
              onChange={handleFilter('search')}
              aria-label="Search logs"
            />
          </div>
          <div className="al-seg" role="group" aria-label="Added by">
            {[['', 'All users'], ['admin', 'Admin'], ['superadmin', 'Super Admin'], ['clinic', 'Clinics'], ['owner', 'Community']].map(([v, l]) => (
              <button key={v || 'all'} type="button" className={filters.role === v ? 'on' : ''} onClick={() => setFilter('role', v)} aria-pressed={filters.role === v}>{l}</button>
            ))}
          </div>
          <div className="al-seg" role="group" aria-label="Category">
            {[['', 'All'], ['record', 'Records'], ['event', 'Events'], ['community', 'Community'], ['report', 'Reports'], ['system', 'System']].map(([v, l]) => (
  <button key={v || 'all'} type="button" className={filters.category === v ? 'on' : ''} onClick={() => setFilter('category', v)} aria-pressed={filters.category === v}>{l}</button>
))}
          </div>
        </div>
        <div className="al-row">
          <select className="al-input" value={filters.type} onChange={handleFilter('type')} aria-label="Type">
            <option value="">All types</option>
            {TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
          <label className="al-date">
            From
            <input type="date" className="al-input" value={filters.dateFrom} max={filters.dateTo || undefined} onChange={handleFilter('dateFrom')} />
          </label>
          <label className="al-date">
            To
            <input type="date" className="al-input" value={filters.dateTo} min={filters.dateFrom || undefined} onChange={handleFilter('dateTo')} />
          </label>
          <button type="button" className="al-link ms-1" onClick={resetFilters} disabled={!hasFilters}>
            <i className="fas fa-undo me-1" />Clear filters
          </button>
        </div>
      </div>

      <div>
        {error && (
          <div style={{ padding: '0.75rem 1.35rem 0' }}>
            <div className="al-alert" role="alert">
              <i className="fas fa-exclamation-circle" />
              <span>{error}</span>
              <button type="button" className="al-link" onClick={loadLogs}>Try again</button>
              <button type="button" className="al-x" onClick={() => setError('')} aria-label="Dismiss"><i className="fas fa-times" /></button>
            </div>
          </div>
        )}

        {/* Summary + export */}
        <div className="al-summary">
          <span className="al-count">
            {loading ? 'Loading...' : `${total} log${total !== 1 ? 's' : ''}`}
          </span>
          {!loading && total > 0 && (
            <>
              <span className="al-mini"><i style={{ background: '#e0a800' }} />{categoryCounts.record} record{categoryCounts.record !== 1 ? 's' : ''}</span>
              <span className="al-mini"><i style={{ background: '#0d6efd' }} />{categoryCounts.event} event{categoryCounts.event !== 1 ? 's' : ''}</span>
              {categoryCounts.community > 0 && <span className="al-mini"><i style={{ background: '#0aa2c0' }} />{categoryCounts.community} community</span>}
              {categoryCounts.report > 0 && <span className="al-mini"><i style={{ background: '#dc3545' }} />{categoryCounts.report} report{categoryCounts.report !== 1 ? 's' : ''}</span>}
              {categoryCounts.system > 0 && <span className="al-mini"><i style={{ background: '#6b7280' }} />{categoryCounts.system} system</span>}
            </>
          )}
          <div className="ms-auto d-flex gap-2">
            <button type="button" className="al-btn primary" onClick={openExport} disabled={loading || total === 0}>
              <i className="fas fa-file-export" />Export CSV
            </button>          </div>
        </div>

        {/* Table */}
        <div className="al-table-wrap">
          {loading ? (
            <div style={{ paddingBottom: '0.5rem' }}>
              {Array.from({ length: 6 }, (_, i) => <div key={i} className="al-skel" style={{ opacity: 1 - i * 0.12 }} />)}
            </div>
           ) : logs.length === 0 ? (
            <div className="al-empty">
              <div className="ic"><i className="fas fa-clipboard-list" /></div>
              <h6 style={{ fontWeight: 700, color: '#1f2328', marginBottom: '0.25rem' }}>No activity logs found</h6>
              <p style={{ fontSize: '0.85rem', color: '#6b7280', marginBottom: hasFilters ? '0.75rem' : 0 }}>
                {hasFilters ? 'Try changing or clearing the filters.' : 'New records and events will show up here.'}
              </p>
              {hasFilters && (
                <button type="button" className="al-btn ghost" onClick={resetFilters}>
                  <i className="fas fa-undo" />Clear filters
                </button>
              )}
            </div>
          ) : (
            <table className="al-table">
              <thead>
                <tr>
                  <th className="c-date">Date added</th>
                  <th className="c-by">Performed by</th>
                  <th className="c-act">Activity</th>
                  <th className="c-status">Status</th>
                </tr>
              </thead>
              <tbody>
                {pageLogs.map((log, i) => {
                  const isEvent = log.category === 'event';
                  const isSystem = log.category === 'system';
                  const meta = isSystem ? (TYPE_META[getBaseType(log)] || TYPE_META.system) : (TYPE_META[getBaseType(log)] || TYPE_META.other);
                  const tag = CATEGORY_TAGS[log.category] || CATEGORY_TAGS.record;
                  const isClinic = log.performed_by_role === 'private_clinic';
                  const statusColor = STATUS_COLORS[log.status] || '#6b7280';
                  const details = isSystem || log.activity_type === 'walk_in'
                    ? log.details
                    : isEvent
                    ? log.location
                    : `${log.pet_name || ''} (${log.registration_number || 'No Reg. No.'})${log.owner_name ? ` · Owner: ${log.owner_name}` : ''}${log.veterinarian_name ? ` · Vet: ${log.veterinarian_name}` : ''}`;

                  return (
                    <tr key={log.log_id} style={{ animationDelay: `${i * 0.03}s` }}>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <div className="al-strong">{formatDate(log.created_at)}</div>
                        <div className="al-muted">{formatTime(log.created_at)}</div>
                      </td>
                      <td>
                        <div className="al-user">
                          <div
                            className="al-avatar"
                            style={isClinic
                              ? { background: 'rgba(34,197,94,0.12)', color: '#15803d' }
                              : { background: 'rgba(255,193,7,0.18)', color: '#8a6700' }}
                          >
                            {initialsOf(log.performed_by_name)}
                          </div>
                          <div style={{ minWidth: 0 }}>
                            <div className="al-strong al-ellipsis" title={log.performed_by_name}>{log.performed_by_name}</div>
                            <div className="al-muted al-ellipsis" title={log.organization}>
                              {log.organization || ROLE_LABELS[log.performed_by_role]}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="d-flex align-items-center gap-2" style={{ minWidth: 0 }}>
                          <div className="al-type" style={{ background: `color-mix(in srgb, ${meta.color} 12%, #fff)`, color: meta.color }}>
                            <i className={`fas ${meta.icon}`} />
                          </div>
                          <div style={{ minWidth: 0 }}>
                            <div className="d-flex align-items-center gap-2" style={{ minWidth: 0 }}>
                              <span className="al-strong al-ellipsis" title={log.item_name}>{log.item_name}</span>
                              <span className="al-tag" style={{ background: tag.bg, color: tag.fg }}>
                                {tag.label}
                              </span>
                            </div>
                            <div className="al-muted al-ellipsis" title={`${log.action}${details ? ` · ${details}` : ''}`}>
                              {log.action}{details ? ` · ${details}` : ''}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td>
                        {log.status && (
                          <span className="al-tag" style={{ background: `color-mix(in srgb, ${statusColor} 12%, #fff)`, color: statusColor }}>
                            <i className="fas fa-circle" style={{ fontSize: '0.4rem' }} />{capitalize(log.status)}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {!loading && total > 0 && (
        <div className="al-foot">
          <span className="al-muted" style={{ fontSize: '0.8rem' }}>
            Showing <strong style={{ color: '#1f2328' }}>{firstShown}–{lastShown}</strong> of {total}
          </span>
          <div className="al-pages">
            <button type="button" className="al-page nav" disabled={page === 1} onClick={() => setPage(page - 1)} aria-label="Previous page">
              <i className="fas fa-chevron-left" style={{ fontSize: '0.7rem' }} />
            </button>
            {pageNumbers.map((n) =>
              typeof n === 'string' ? (
                <span key={n} className="al-gap">…</span>
              ) : (
                <button key={n} type="button" className={`al-page${n === page ? ' on' : ''}`} onClick={() => setPage(n)} aria-current={n === page ? 'page' : undefined}>
                  {n}
                </button>
              )
            )}
            <button type="button" className="al-page nav" disabled={page === totalPages} onClick={() => setPage(page + 1)} aria-label="Next page">
              <i className="fas fa-chevron-right" style={{ fontSize: '0.7rem' }} />
            </button>
          </div>
        </div>
      )}
      </div>

      {/* Export modal */}
      <Modal show={showExport} onHide={() => setShowExport(false)} centered dialogClassName="al-modal" className="al-zoom">
        <div className="al-mhead">
          <div className="ic"><i className="fas fa-file-export" /></div>
          <div className="flex-grow-1" style={{ minWidth: 0 }}>
            <h5 className="al-mtitle">Export activity logs</h5>
            <div className="al-muted">Choose whose logs and which dates to include in the CSV file.</div>
          </div>
          <button type="button" className="al-x" style={{ color: '#6b7280' }} onClick={() => setShowExport(false)} aria-label="Close"><i className="fas fa-times" /></button>
        </div>

        <div className="al-mbody">
          <p className="al-msec"><i className="fas fa-calendar-alt" />Date</p>
          <div className="al-seg mb-2" role="group" aria-label="Date range">
            {[['today', 'Today only'], ['range', 'From – To'], ['all', 'All dates']].map(([v, l]) => (
              <button key={v} type="button" className={exportRange === v ? 'on' : ''} onClick={() => setExportRange(v)} aria-pressed={exportRange === v}>{l}</button>
            ))}
          </div>
          {exportRange === 'range' && (
            <div className="al-row mb-1">
              <label className="al-date">
                From
                <input type="date" className="al-input" value={exportFrom} max={exportTo || todayPH()} onChange={(e) => setExportFrom(e.target.value)} />
              </label>
              <label className="al-date">
                To
                <input type="date" className="al-input" value={exportTo} min={exportFrom || undefined} max={todayPH()} onChange={(e) => setExportTo(e.target.value)} />
              </label>
            </div>
          )}
          {exportRange === 'range' && rangeInvalid && (
            <div className="al-muted mb-1" style={{ color: '#dc3545' }}>Choose both dates, with the start date on or before the end date.</div>
          )}

          <p className="al-msec mt-3"><i className="fas fa-layer-group" />Category</p>
          <div className="al-seg" role="group" aria-label="Export category">
            {[['', 'All'], ['record', 'Records'], ['event', 'Events'], ['community', 'Community'], ['report', 'Reports'], ['system', 'System']].map(([v, l]) => (
  <button key={v || 'all'} type="button" className={exportCategory === v ? 'on' : ''} onClick={() => setExportCategory(v)} aria-pressed={exportCategory === v}>{l}</button>
))}
          </div>

          <p className="al-msec mt-3"><i className="fas fa-users" />Users <span style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 600 }}>({exportUsers.length} of {people.length} selected)</span></p>
          <div className="al-search mb-2">
            <i className="fas fa-search" />
            <input className="al-input" placeholder="Search a user or clinic..." value={userSearch} onChange={(e) => setUserSearch(e.target.value)} aria-label="Search users" />
          </div>
          <div className="al-users">
            {shownPeople.length === 0 ? (
              <div className="al-muted" style={{ padding: '0.9rem', textAlign: 'center' }}>No user matches your search.</div>
            ) : (
              <>
                <label className="al-urow all">
                  <input type="checkbox" checked={allShownChecked} onChange={toggleAllShown} />
                  {userSearch ? 'Select all shown' : 'All users'}
                </label>
                {shownPeople.map((p) => {
                  const isClinic = p.role === 'private_clinic';
                  return (
                    <label key={p.key} className="al-urow">
                      <input type="checkbox" checked={exportUsers.includes(p.key)} onChange={() => toggleUser(p.key)} />
                      <div className="al-avatar" style={isClinic ? { background: 'rgba(34,197,94,0.12)', color: '#15803d' } : { background: 'rgba(255,193,7,0.18)', color: '#8a6700' }}>
                        {initialsOf(p.name)}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div className="al-strong al-ellipsis" style={{ fontSize: '0.84rem' }}>{p.name}</div>
                        <div className="al-muted al-ellipsis">{p.org}</div>
                      </div>
                      <span className="al-ucount">{p.count} log{p.count !== 1 ? 's' : ''}</span>
                    </label>
                  );
                })}
              </>
            )}
          </div>
        </div>

        <div className="al-mfoot">
          <span className="al-preview">
            {exportLoading ? 'Loading all matching logs…' : rangeInvalid ? 'Set the dates first' : <><strong>{exportLogs.length}</strong> log{exportLogs.length !== 1 ? 's' : ''} will be exported</>}
          </span>
          <button type="button" className="al-btn ghost" onClick={() => setShowExport(false)}>Cancel</button>
          <button
            type="button"
            className="al-btn primary"
            disabled={rangeInvalid || exportUsers.length === 0 || exportLogs.length === 0}
            onClick={() => { exportCSV(exportLogs); setShowExport(false); }}
          >
            <i className="fas fa-download" />Export CSV
          </button>
        </div>
      </Modal>
    </div>
  );
};

export default ActivityLogs;