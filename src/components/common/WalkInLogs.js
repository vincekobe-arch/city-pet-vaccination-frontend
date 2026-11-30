import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Container, Modal, Form, Row, Col, InputGroup } from 'react-bootstrap';
import api from '../../services/api';
import { getUser } from '../../utils/auth';

// Walk-in Logs — shared by Admin (City Vet Muntinlupa) and Private Clinics.
// Records community members who visit in person: name, time and reason.

const REASONS = {
  vaccination:      { label: 'Vaccination',               icon: 'fa-syringe',              color: '#e0a800' },
  deworming:        { label: 'Deworming',                 icon: 'fa-pills',                color: '#6f42c1' },
  sterilization:    { label: 'Sterilization',             icon: 'fa-cut',                  color: '#28a745' },
  microchip:        { label: 'Microchip',                 icon: 'fa-microchip',            color: '#4361ee' },
  consultation:     { label: 'Consultation / Check-up',   icon: 'fa-stethoscope',          color: '#0dcaf0' },
  pet_registration: { label: 'Pet registration',          icon: 'fa-paw',                  color: '#fd7e14' },
  vet_card:         { label: 'Vet card / certificate',    icon: 'fa-id-card',              color: '#20c997' },
  animal_bite:      { label: 'Animal bite / rabies concern', icon: 'fa-exclamation-triangle', color: '#dc3545' },
  report_follow_up: { label: 'Report follow-up',          icon: 'fa-flag',                 color: '#d63384' },
  inquiry:          { label: 'Inquiry',                   icon: 'fa-question-circle',      color: '#6c757d' },
  other:            { label: 'Other',                     icon: 'fa-ellipsis-h',           color: '#495057' },
};

const ITEMS_PER_PAGE = 10;
// Custom visit times must be within office hours
const OPEN_TIME = '08:00';
const CLOSE_TIME = '17:00';

const EMPTY_FORM = { visitor_name: '', contact_number: '', reason: '', reason_details: '', now: true, visit_date: '', visit_time: '' };

const addDays = (ymd, n) => {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
};
const fmtDay = (ymd) => {
  if (!ymd) return '';
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
};
const fmtTime = (dt) => {
  if (!dt) return '';
  const [, t] = dt.split(' ');
  const [h, mi] = (t || '00:00').split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  return `${((h + 11) % 12) + 1}:${String(mi).padStart(2, '0')} ${ampm}`;
};
const fmtPhone = (p) => (p ? `+63 ${p.slice(0, 3)} ${p.slice(3, 6)} ${p.slice(6)}` : '');
const phoneLocal = (v) => {
  let d = String(v || '').replace(/\D/g, '');
  if (d.startsWith('63')) d = d.slice(2);
  if (d.startsWith('0')) d = d.slice(1);
  return d.slice(0, 10);
};

const WalkInLogs = () => {
  const user = getUser();
  const isClinic = user?.role === 'private_clinic';
  // The City Vet office does not offer deworming, so admins don't get it as a reason
  const reasonEntries = Object.entries(REASONS).filter(([k]) => isClinic || k !== 'deworming');

  const [today, setToday] = useState('');
  const [date, setDate] = useState('');          // '' = today (server decides)
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [search, setSearch] = useState('');
  const [reasonFilter, setReasonFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [openMenu, setOpenMenu] = useState(null);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [toDelete, setToDelete] = useState(null);

  // Export CSV
  const [showExport, setShowExport] = useState(false);
  const [exportAll, setExportAll] = useState([]);        // every log of this logbook
  const [exportLoading, setExportLoading] = useState(false);
  const [exportError, setExportError] = useState('');
  const [exportRange, setExportRange] = useState('today');   // today | range | all
  const [exportFrom, setExportFrom] = useState('');
  const [exportTo, setExportTo] = useState('');
  const [exportReasons, setExportReasons] = useState([]);   // [] = all reasons
  const [exportStaff, setExportStaff] = useState([]);       // [] = everyone (admins only)
  const [deleting, setDeleting] = useState(false);

  const viewDate = date || today;
  const isToday = !date || date === today;
  const isYesterday = !!today && date === addDays(today, -1);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/walk-in-logs', { params: date ? { date } : {} });
      setLogs(res.data.logs || []);
      if (res.data.today) setToday(res.data.today);
      setError('');
    } catch (e) {
      setError(e.response?.data?.message || 'Failed to load the walk-in logs. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => { loadLogs(); }, [loadLogs]);
  useEffect(() => { setCurrentPage(1); }, [date, search, reasonFilter]);
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const qDigits = q.replace(/\D/g, '').replace(/^(63|0)/, '');
    return logs.filter((l) => {
      if (reasonFilter !== 'all' && l.reason !== reasonFilter) return false;
      if (!q) return true;
      return (l.visitor_name || '').toLowerCase().includes(q)
        || (l.reason_details || '').toLowerCase().includes(q)
        || (qDigits && (l.contact_number || '').includes(qDigits));
    });
  }, [logs, search, reasonFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const page = Math.min(currentPage, totalPages);
  const startIdx = (page - 1) * ITEMS_PER_PAGE;
  const pageRows = filtered.slice(startIdx, startIdx + ITEMS_PER_PAGE);
  const pagerNumbers = useMemo(() => {
    const s = Math.max(1, Math.min(page - 2, totalPages - 4));
    return Array.from({ length: Math.min(5, totalPages) }, (_, i) => s + i);
  }, [page, totalPages]);
  const hasFilters = !!search || reasonFilter !== 'all';

  // ---------- modal ----------
  const openAdd = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, visit_date: today, visit_time: '' });
    setFormError('');
    setShowModal(true);
  };
  const openEdit = (log) => {
    const [d, t] = (log.visited_at || '').split(' ');
    setEditing(log);
    setForm({
      visitor_name: log.visitor_name || '',
      contact_number: log.contact_number || '',
      reason: log.reason || '',
      reason_details: log.reason_details || '',
      now: false,
      visit_date: d || today,
      visit_time: (t || '').slice(0, 5),
    });
    setFormError('');
    setShowModal(true);
  };
  const closeModal = () => { if (!saving) setShowModal(false); };
  const setField = (name, value) => setForm((f) => ({ ...f, [name]: value }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.visitor_name.trim()) return setFormError('Please enter the visitor\'s name.');
    if (form.contact_number && form.contact_number.length !== 10) return setFormError('Please enter a complete mobile number (10 digits after +63).');
    if (!form.reason) return setFormError('Please choose the reason for the visit.');
    if (form.reason === 'other' && !form.reason_details.trim()) return setFormError('Please describe the reason for the visit.');
    if (!form.now && (!form.visit_date || !form.visit_time)) return setFormError('Please enter the date and time of the visit.');
    if (!form.now && (form.visit_time < OPEN_TIME || form.visit_time > CLOSE_TIME)) return setFormError('The time of the visit must be between 8:00 AM and 5:00 PM.');

    const payload = {
      visitor_name: form.visitor_name.trim(),
      contact_number: form.contact_number,
      reason: form.reason,
      reason_details: form.reason_details.trim(),
    };
    if (!form.now) { payload.visit_date = form.visit_date; payload.visit_time = form.visit_time; }

    setSaving(true);
    setFormError('');
    try {
      if (editing) {
        await api.put(`/walk-in-logs/${editing.id}`, payload);
        setToast(`Walk-in log of ${payload.visitor_name} updated.`);
      } else {
        const res = await api.post('/walk-in-logs', payload);
        setToast(`${payload.visitor_name} has been logged.`);
        const day = (res.data.log?.visited_at || '').slice(0, 10);
        if (day && day !== viewDate) setDate(day === today ? '' : day);
      }
      setShowModal(false);
      loadLogs();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to save the walk-in log. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await api.delete(`/walk-in-logs/${toDelete.id}`);
      setToast(`Walk-in log of ${toDelete.visitor_name} deleted.`);
      setToDelete(null);
      loadLogs();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete the log. Please try again.');
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const reasonMeta = (key) => REASONS[key] || REASONS.other;

  // ---------- export CSV ----------
  const openExport = async () => {
    setShowExport(true);
    setExportError('');
    setExportRange('today');
    setExportFrom(today ? addDays(today, -6) : '');
    setExportTo(today);
    setExportReasons([]);
    setExportStaff([]);
    setExportLoading(true);
    try {
      const res = await api.get('/walk-in-logs/export');
      setExportAll(res.data.logs || []);
      if (res.data.today) setToday(res.data.today);
    } catch (e) {
      setExportError(e.response?.data?.message || 'Failed to load the logs to export. Please try again.');
    } finally {
      setExportLoading(false);
    }
  };

  const staffList = useMemo(() => {
    const m = new Map();
    exportAll.forEach((l) => {
      const k = String(l.recorded_by);
      if (!m.has(k)) m.set(k, { id: k, name: l.recorded_by_name || 'Unknown', count: 0 });
      m.get(k).count += 1;
    });
    return [...m.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [exportAll]);

  const exportRangeError = exportRange === 'range' && (!exportFrom || !exportTo)
    ? 'Please choose both dates.'
    : exportRange === 'range' && exportFrom > exportTo ? 'The start date must be on or before the end date.' : '';

  const exportLogs = useMemo(() => exportAll.filter((l) => {
    const day = (l.visited_at || '').slice(0, 10);
    if (exportRange === 'today' && day !== today) return false;
    if (exportRange === 'range' && (!exportFrom || !exportTo || day < exportFrom || day > exportTo)) return false;
    if (exportReasons.length && !exportReasons.includes(l.reason)) return false;
    if (exportStaff.length && !exportStaff.includes(String(l.recorded_by))) return false;
    return true;
  }), [exportAll, exportRange, exportFrom, exportTo, exportReasons, exportStaff, today]);

  const toggleIn = (list, setList, v) => setList(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const downloadCSV = () => {
    if (!exportLogs.length || exportRangeError) return;
    const header = ['Date', 'Time', 'Visitor Name', 'Mobile Number', 'Reason', 'Details', 'Recorded By', 'Logged At'];
    const rows = exportLogs.map((l) => [
      (l.visited_at || '').slice(0, 10),
      fmtTime(l.visited_at),
      l.visitor_name,
      l.contact_number ? `+63${l.contact_number}` : '',
      reasonMeta(l.reason).label,
      l.reason_details || '',
      l.recorded_by_name || '',
      l.created_at || '',
    ]);
    const esc = (v) => {
      const t = v === null || v === undefined ? '' : String(v);
      return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
    };
    const csv = '\ufeff' + [header, ...rows].map((r) => r.map(esc).join(',')).join('\r\n');
    const span = exportRange === 'today' ? today : exportRange === 'range' ? `${exportFrom}_to_${exportTo}` : 'all-dates';
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `walk-in-logs_${isClinic ? 'clinic' : 'city-vet'}_${span}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setShowExport(false);
    setToast(`${exportLogs.length} walk-in ${exportLogs.length === 1 ? 'log' : 'logs'} exported.`);
  };

  // ---------- render ----------

  return (
    <>
      <style>{baseStyles + walkInStyles}</style>
      {toast && (
        <div className="rm-toast" role="status">
          <div className="ic"><i className="fas fa-check" /></div>
          <div className="flex-grow-1">
            <div className="t">Success</div>
            <div className="d">{toast}</div>
          </div>
          <button type="button" className="rm-toast-close" onClick={() => setToast('')} aria-label="Close">
            <i className="fas fa-times" />
          </button>
        </div>
      )}

      <Container fluid className="py-4 record-management-page" style={{ backgroundColor: '#ffffff' }}>
        <div className="mb-4 rm-anim">
          <h2 className="rm-title mobile-title">Walk-in Logs</h2>
          <p className="rm-sub">
            Community members who visited {isClinic ? 'the clinic' : 'the City Veterinary Office'} in person.
          </p>
        </div>

        {error && (
          <div role="alert" className="rx-alert danger page">
            <i className="fas fa-exclamation-triangle" /><span>{error}</span>
            <button type="button" onClick={() => setError('')} aria-label="Dismiss"><i className="fas fa-times" /></button>
          </div>
        )}

        <div className="rm-panel rm-anim" style={{ '--d': '0.1s', overflow: 'visible' }}>
          {/* Day filter + add */}
          <div className="rm-toolbar">
            <div className="d-flex align-items-center gap-2 flex-wrap">
              <div className="rm-tabs" role="tablist" aria-label="Day">
                <button type="button" role="tab" aria-selected={isToday} className={`rm-tab${isToday ? ' on' : ''}`} onClick={() => setDate('')}>
                  <i className="fas fa-calendar-day" />Today
                  {isToday && !loading && <span className="count">{logs.length}</span>}
                </button>
                <button type="button" role="tab" aria-selected={isYesterday} className={`rm-tab${isYesterday ? ' on' : ''}`}
                  onClick={() => today && setDate(addDays(today, -1))} disabled={!today}>
                  Yesterday
                  {isYesterday && !loading && <span className="count">{logs.length}</span>}
                </button>
                <label className={`rm-tab wl-date-tab${!isToday && !isYesterday ? ' on' : ''}`}>
                  <input
                    type="date"
                    className="wl-date"
                    value={!isToday && !isYesterday ? date : ''}
                    max={today || undefined}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (!v) return;
                      setDate(v === today ? '' : v);
                    }}
                    aria-label="Pick a date"
                  />
                  {!isToday && !isYesterday && !loading && <span className="count">{logs.length}</span>}
                </label>
              </div>
              {!isToday && (
                <button type="button" className="rm-btn ghost wl-arrow" onClick={() => setDate(addDays(viewDate, -1))} aria-label="Previous day">
                  <i className="fas fa-chevron-left" />
                </button>
              )}
              {!isToday && (
                <button type="button" className="rm-btn ghost wl-arrow" onClick={() => { const n = addDays(viewDate, 1); setDate(n >= today ? '' : n); }} aria-label="Next day">
                  <i className="fas fa-chevron-right" />
                </button>
              )}
            </div>
            <div className="d-flex align-items-center gap-2">
              <button type="button" className="rm-btn ghost wl-export-btn" onClick={openExport} disabled={!today}>
                <i className="fas fa-file-csv" /><span>Export CSV</span>
              </button>
              <button type="button" className="rm-btn primary mobile-add-btn" onClick={openAdd} disabled={!today}>
                <i className="fas fa-plus" /><span>Log walk-in</span>
              </button>
            </div>
          </div>

          <div className="wl-day">
            <i className="fas fa-clock" />
            <span>{viewDate ? fmtDay(viewDate) : 'Loading…'}</span>
          </div>

          {/* Filters */}
          <div className="rm-filters">
            <div className="rm-search">
              <i className="fas fa-search" />
              <input
                className="rm-input"
                placeholder="Search by name, mobile number, or details..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search walk-in logs"
              />
              {search && (
                <button type="button" className="rm-clear" onClick={() => setSearch('')} aria-label="Clear search">
                  <i className="fas fa-times" />
                </button>
              )}
            </div>
            <div className="rm-select">
              <i className="fas fa-tag" />
              <select className="rm-input" value={reasonFilter} onChange={(e) => setReasonFilter(e.target.value)} aria-label="Reason">
                <option value="all">All reasons</option>
                {reasonEntries.map(([k, r]) => <option key={k} value={k}>{r.label}</option>)}
              </select>
            </div>
          </div>

          {/* Table */}
          <div className="mobile-card-body" style={{ padding: '0 1.25rem 0.5rem' }}>
            {loading ? (
              <div style={{ padding: '0.5rem 0 1rem' }}>
                {Array.from({ length: 6 }, (_, i) => (
                  <div key={i} className="d-flex align-items-center gap-3" style={{ padding: '0.85rem 0', borderBottom: '1px solid #f3f4f6', opacity: 1 - i * 0.12 }}>
                    <div className="skeleton" style={{ width: 70, height: 13 }} />
                    <div className="flex-grow-1">
                      <div className="skeleton mb-2" style={{ width: '30%', height: 13 }} />
                      <div className="skeleton" style={{ width: '20%', height: 10 }} />
                    </div>
                    <div className="skeleton" style={{ width: 160, height: 24, borderRadius: 999 }} />
                  </div>
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="rm-empty">
                <div className="ic"><i className="fas fa-door-open" /></div>
                <h6>{hasFilters ? 'No matching walk-ins' : `No walk-ins ${isToday ? 'today' : 'on this day'}`}</h6>
                <p>{hasFilters ? 'Try changing or clearing the filters.' : 'Log a community member when they visit in person.'}</p>
                {hasFilters ? (
                  <button type="button" className="rm-btn ghost" onClick={() => { setSearch(''); setReasonFilter('all'); }}>
                    <i className="fas fa-undo" />Clear filters
                  </button>
                ) : (
                  <button type="button" className="rm-btn primary" onClick={openAdd} disabled={!today}>
                    <i className="fas fa-plus" />Log walk-in
                  </button>
                )}
              </div>
            ) : (
              <div className="table-responsive" style={{ overflow: 'visible' }}>
                <table className="rm-table mobile-table-wrap">
                  <thead>
                    <tr>
                      <th style={{ width: '14%' }}>Time</th>
                      <th style={{ width: '28%' }}>Name</th>
                      <th style={{ width: '36%' }}>Reason</th>
                      <th className="mobile-hide" style={{ width: '16%' }}>Logged by</th>
                      <th style={{ width: '6%' }} aria-label="Actions" />
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.map((log, i) => {
                      const r = reasonMeta(log.reason);
                      const menuOpen = openMenu === log.id;
                      return (
                        <tr key={log.id} className={menuOpen ? 'raised' : ''} style={{ animationDelay: `${i * 0.04}s` }}>
                          <td>
                            <div className="rm-strong">{fmtTime(log.visited_at)}</div>
                          </td>
                          <td>
                            <div className="rm-strong rm-ellipsis" title={log.visitor_name}>{log.visitor_name}</div>
                            <div className="rm-muted rm-ellipsis">{log.contact_number ? fmtPhone(log.contact_number) : 'No mobile number'}</div>
                          </td>
                          <td>
                            <div className="d-flex align-items-center gap-2" style={{ minWidth: 0 }}>
                              <div className="rm-type-ic" style={{ '--c': r.color }}><i className={`fas ${r.icon}`} /></div>
                              <div style={{ minWidth: 0 }}>
                                <div className="rm-strong rm-ellipsis" style={{ color: r.color }}>{r.label}</div>
                                {log.reason_details && <div className="rm-muted rm-ellipsis" title={log.reason_details}>{log.reason_details}</div>}
                              </div>
                            </div>
                          </td>
                          <td className="mobile-hide">
                            <div className="rm-muted rm-ellipsis" title={log.recorded_by_name}>{log.recorded_by_name || '—'}</div>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ position: 'relative', display: 'inline-block' }}>
                              <button type="button" className={`rm-icon-btn${menuOpen ? ' on' : ''}`} onClick={() => setOpenMenu(menuOpen ? null : log.id)}
                                aria-label={`Options for ${log.visitor_name}`} aria-expanded={menuOpen}>
                                <i className="fas fa-ellipsis-v" />
                              </button>
                              {menuOpen && (
                                <>
                                  <div onClick={() => setOpenMenu(null)} style={{ position: 'fixed', inset: 0, zIndex: 1049 }} />
                                  <div className="rm-menu" role="menu">
                                    <button type="button" role="menuitem" className="rm-menu-item" onClick={() => { setOpenMenu(null); openEdit(log); }}>
                                      <i className="fas fa-pen" />Edit log
                                    </button>
                                    <div className="rm-menu-sep" />
                                    <button type="button" role="menuitem" className="rm-menu-item danger" onClick={() => { setOpenMenu(null); setToDelete(log); }}>
                                      <i className="fas fa-trash" />Delete log
                                    </button>
                                  </div>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {filtered.length > ITEMS_PER_PAGE && (
            <div className="rm-foot mobile-pagination">
              <span className="rm-muted page-info" style={{ fontSize: '0.84rem' }}>
                Showing <strong style={{ color: '#1f2328' }}>{startIdx + 1}–{Math.min(startIdx + ITEMS_PER_PAGE, filtered.length)}</strong> of {filtered.length}
              </span>
              <div className="d-flex align-items-center gap-1">
                <button type="button" className="rm-page nav page-btn" onClick={() => setCurrentPage(Math.max(page - 1, 1))} disabled={page === 1} aria-label="Previous page">
                  <i className="fas fa-chevron-left" />
                </button>
                {pagerNumbers.map((n) => (
                  <button key={n} type="button" className={`rm-page page-btn${n === page ? ' on' : ''}`} onClick={() => setCurrentPage(n)} aria-current={n === page ? 'page' : undefined}>{n}</button>
                ))}
                <button type="button" className="rm-page nav page-btn" onClick={() => setCurrentPage(Math.min(page + 1, totalPages))} disabled={page === totalPages} aria-label="Next page">
                  <i className="fas fa-chevron-right" />
                </button>
              </div>
            </div>
          )}
        </div>
      </Container>

      {/* Add / edit */}
      <Modal show={showModal} onHide={closeModal} dialogClassName="rx-modal" className="rx-zoom-modal" centered>
        <Modal.Header closeButton className="rx-head" style={{ '--c': '#e0a800' }}>
          <div className="rx-head-main">
            <div className="rx-head-ic"><i className={`fas ${editing ? 'fa-pen' : 'fa-door-open'}`} /></div>
            <div style={{ minWidth: 0 }}>
              <div className="rx-kicker">{editing ? 'Edit walk-in' : 'New walk-in'}</div>
              <Modal.Title as="h5" className="rx-title">{editing ? `Edit log of ${editing.visitor_name}` : 'Log a walk-in visitor'}</Modal.Title>
              <div className="rx-head-sub">Fields marked <span className="text-danger">*</span> are required.</div>
            </div>
          </div>
        </Modal.Header>
        <Form onSubmit={submit} style={{ display: 'contents' }}>
          <Modal.Body className="rx-body">
            {formError && <div className="rx-alert danger"><i className="fas fa-exclamation-triangle" /><span>{formError}</span></div>}

            <div className="rx-section">
              <div className="rx-section-title"><i className="fas fa-user" />Visitor</div>
              <Row className="g-3">
                <Col md={7}>
                  <Form.Label>Full name <span className="text-danger">*</span></Form.Label>
                  <Form.Control
                    value={form.visitor_name}
                    maxLength={150}
                    onChange={(e) => setField('visitor_name', e.target.value.replace(/[^\p{L} .,'-]/gu, ''))}
                    placeholder="Juan Dela Cruz"
                    disabled={saving}
                    autoFocus
                  />
                </Col>
                <Col md={5}>
                  <Form.Label>Mobile number <span className="wl-opt">optional</span></Form.Label>
                  <InputGroup className="wl-phone">
                    <InputGroup.Text>+63</InputGroup.Text>
                    <Form.Control
                      inputMode="numeric"
                      value={form.contact_number}
                      onChange={(e) => setField('contact_number', phoneLocal(e.target.value))}
                      placeholder="912 345 6789"
                      disabled={saving}
                    />
                  </InputGroup>
                </Col>
              </Row>
            </div>

            <div className="rx-section">
              <div className="rx-section-title"><i className="fas fa-tag" />Reason for visit</div>
              <div className="wl-reasons">
                {reasonEntries.map(([k, r]) => (
                  <button key={k} type="button" className={`wl-reason${form.reason === k ? ' on' : ''}`} style={{ '--c': r.color }}
                    onClick={() => setField('reason', k)} disabled={saving} aria-pressed={form.reason === k}>
                    <i className={`fas ${r.icon}`} /><span>{r.label}</span>
                  </button>
                ))}
              </div>
              <Form.Label className="mt-3">
                Details {form.reason === 'other' ? <span className="text-danger">*</span> : <span className="wl-opt">optional</span>}
              </Form.Label>
              <Form.Control
                as="textarea"
                rows={2}
                maxLength={255}
                value={form.reason_details}
                onChange={(e) => setField('reason_details', e.target.value)}
                placeholder={form.reason === 'other' ? 'Describe the reason for the visit' : 'e.g. pet name, follow-up of report no., etc.'}
                disabled={saving}
              />
            </div>

            <div className="rx-section mb-0">
              <div className="rx-section-title"><i className="fas fa-clock" />Time of visit</div>
              {!editing && (
                <Form.Check
                  type="switch"
                  id="wl-now"
                  label="Visited just now (uses the current Philippine time)"
                  checked={form.now}
                  onChange={(e) => setField('now', e.target.checked)}
                  disabled={saving}
                  className="mb-2"
                />
              )}
              {!form.now && (
                <Row className="g-3">
                  <Col sm={6}>
                    <Form.Label>Date <span className="text-danger">*</span></Form.Label>
                    <Form.Control type="date" value={form.visit_date} max={today || undefined} onChange={(e) => setField('visit_date', e.target.value)} disabled={saving} />
                  </Col>
                  <Col sm={6}>
                    <Form.Label>Time <span className="text-danger">*</span></Form.Label>
                    <Form.Control type="time" value={form.visit_time} min={OPEN_TIME} max={CLOSE_TIME} step={60}
                      isInvalid={!!form.visit_time && (form.visit_time < OPEN_TIME || form.visit_time > CLOSE_TIME)}
                      onChange={(e) => setField('visit_time', e.target.value)} disabled={saving} />
                    <Form.Text className={form.visit_time && (form.visit_time < OPEN_TIME || form.visit_time > CLOSE_TIME) ? 'text-danger' : 'text-muted'}>
                      <i className="fas fa-clock me-1" />Office hours only: 8:00 AM to 5:00 PM
                    </Form.Text>
                  </Col>
                </Row>
              )}
            </div>
          </Modal.Body>
          <Modal.Footer className="rx-foot">
            <button type="button" className="rx-btn ghost" onClick={closeModal} disabled={saving}>Cancel</button>
            <button type="submit" className="rx-btn primary" disabled={saving}>
              {saving ? <><span className="spinner-border spinner-border-sm" />Saving…</> : <><i className="fas fa-save" />{editing ? 'Save changes' : 'Save log'}</>}
            </button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Export CSV */}
      <Modal show={showExport} onHide={() => setShowExport(false)} dialogClassName="rx-modal" className="rx-zoom-modal" centered scrollable>
        <Modal.Header closeButton className="rx-head" style={{ '--c': '#198754' }}>
          <div className="rx-head-main">
            <div className="rx-head-ic"><i className="fas fa-file-csv" /></div>
            <div style={{ minWidth: 0 }}>
              <div className="rx-kicker">Export</div>
              <Modal.Title as="h5" className="rx-title">Export walk-in logs</Modal.Title>
              <div className="rx-head-sub">Choose what to include, then download a CSV file you can open in Excel.</div>
            </div>
          </div>
        </Modal.Header>
        <Modal.Body className="rx-body">
          {exportError && <div className="rx-alert danger"><i className="fas fa-exclamation-triangle" /><span>{exportError}</span></div>}

          <div className="rx-section">
            <div className="rx-section-title"><i className="fas fa-calendar-alt" />Date</div>
            <div className="wl-seg" role="group" aria-label="Date range">
              {[['today', 'Today only'], ['range', 'Date range'], ['all', 'All dates']].map(([v, l]) => (
                <button key={v} type="button" className={exportRange === v ? 'on' : ''} onClick={() => setExportRange(v)} aria-pressed={exportRange === v}>{l}</button>
              ))}
            </div>
            {exportRange === 'range' && (
              <Row className="g-3 mt-1">
                <Col sm={6}>
                  <Form.Label>From</Form.Label>
                  <Form.Control type="date" value={exportFrom} max={exportTo || today || undefined} onChange={(e) => setExportFrom(e.target.value)} />
                </Col>
                <Col sm={6}>
                  <Form.Label>To</Form.Label>
                  <Form.Control type="date" value={exportTo} min={exportFrom || undefined} max={today || undefined} onChange={(e) => setExportTo(e.target.value)} />
                </Col>
              </Row>
            )}
            {exportRangeError && <div className="wl-err"><i className="fas fa-times-circle" />{exportRangeError}</div>}
          </div>

          <div className="rx-section">
            <div className="rx-section-title">
              <i className="fas fa-tag" />Reasons
              <span className="wl-opt">{exportReasons.length ? `${exportReasons.length} selected` : 'all reasons'}</span>
              {exportReasons.length > 0 && <button type="button" className="wl-link" onClick={() => setExportReasons([])}>Clear</button>}
            </div>
            <div className="wl-reasons">
              {reasonEntries.map(([k, r]) => (
                <button key={k} type="button" className={`wl-reason${exportReasons.includes(k) ? ' on' : ''}`} style={{ '--c': r.color }}
                  onClick={() => toggleIn(exportReasons, setExportReasons, k)} aria-pressed={exportReasons.includes(k)}>
                  <i className={`fas ${exportReasons.includes(k) ? 'fa-check-square' : r.icon}`} /><span>{r.label}</span>
                </button>
              ))}
            </div>
          </div>

          {!isClinic && (
            <div className="rx-section">
              <div className="rx-section-title">
                <i className="fas fa-user-shield" />Recorded by
                <span className="wl-opt">{exportStaff.length ? `${exportStaff.length} selected` : 'everyone'}</span>
                {exportStaff.length > 0 && <button type="button" className="wl-link" onClick={() => setExportStaff([])}>Clear</button>}
              </div>
              {exportLoading ? (
                <div className="skeleton" style={{ height: 38 }} />
              ) : staffList.length === 0 ? (
                <div className="wl-muted">No logs recorded yet.</div>
              ) : (
                <div className="wl-staff">
                  {staffList.map((u) => (
                    <label key={u.id} className={`wl-staff-row${exportStaff.includes(u.id) ? ' on' : ''}`}>
                      <input type="checkbox" checked={exportStaff.includes(u.id)} onChange={() => toggleIn(exportStaff, setExportStaff, u.id)} />
                      <span className="n">{u.name}</span>
                      <span className="c">{u.count} {u.count === 1 ? 'log' : 'logs'}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="wl-summary">
            <i className="fas fa-list-ul" />
            {exportLoading ? 'Counting logs…' : (
              <span><strong>{exportLogs.length}</strong> walk-in {exportLogs.length === 1 ? 'log' : 'logs'} will be exported.</span>
            )}
          </div>
        </Modal.Body>
        <Modal.Footer className="rx-foot">
          <button type="button" className="rx-btn ghost" onClick={() => setShowExport(false)}>Cancel</button>
          <button type="button" className="rx-btn solid" style={{ '--c': '#198754' }} onClick={downloadCSV}
            disabled={exportLoading || !!exportError || !!exportRangeError || exportLogs.length === 0}>
            <i className="fas fa-download" />Download CSV
          </button>
        </Modal.Footer>
      </Modal>

      {/* Delete confirmation */}
      <Modal show={!!toDelete} onHide={() => !deleting && setToDelete(null)} dialogClassName="rx-small" className="rx-zoom-modal" centered>
        <Modal.Body className="rx-small-body">
          <div className="rx-small-icon" style={{ '--c': '#dc3545' }}><i className="fas fa-trash" /></div>
          <div className="rx-small-title">Delete this walk-in log?</div>
          <div className="rx-small-text">
            The log of <strong>{toDelete?.visitor_name}</strong> at {fmtTime(toDelete?.visited_at)} will be permanently deleted.
          </div>
        </Modal.Body>
        <Modal.Footer className="rx-foot even">
          <button type="button" className="rx-btn ghost" onClick={() => setToDelete(null)} disabled={deleting}>Cancel</button>
          <button type="button" className="rx-btn solid" style={{ '--c': '#dc3545' }} onClick={confirmDelete} disabled={deleting}>
            {deleting ? <><span className="spinner-border spinner-border-sm" />Deleting…</> : <><i className="fas fa-trash" />Delete</>}
          </button>
        </Modal.Footer>
      </Modal>
    </>
  );
};

const walkInStyles = `
  .rm-btn.ghost { background: #fff; color: #1f2328; border-color: #e5e7eb; }
  .rm-btn.ghost:hover { background: #f6f7f9; }
  .rm-btn:disabled { opacity: 0.55; cursor: not-allowed; }
  .wl-day { display: flex; align-items: center; gap: 0.45rem; padding: 0 1.25rem 0.25rem; font-size: 0.86rem; font-weight: 600; color: #4b5563; }
  .wl-day i { color: #e0a800; font-size: 0.8rem; }
  .wl-date-tab { cursor: pointer; margin: 0; }
  .wl-date { border: none; background: transparent; font: inherit; color: inherit; padding: 0; width: 8.6rem; outline: none; cursor: pointer; }
  .wl-date::-webkit-calendar-picker-indicator { cursor: pointer; opacity: 0.6; }
  .wl-arrow { padding: 0.45rem 0.7rem !important; border-color: #e5e7eb !important; background: #fff; }
  .wl-opt { font-size: 0.72rem; font-weight: 600; color: #9ca3af; margin-left: 0.25rem; text-transform: lowercase; }
  .wl-phone .input-group-text { border-radius: 10px 0 0 10px !important; border: 1.5px solid #e5e7eb !important; border-right: none !important; background: #f8f9fa; font-weight: 700; font-size: 0.88rem; color: #374151; }
  .wl-phone .form-control { border-radius: 0 10px 10px 0 !important; }
  .wl-reasons { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.5rem; }
  .wl-reason { display: flex; align-items: center; gap: 0.5rem; padding: 0.6rem 0.75rem; border: 1.5px solid #e5e7eb; border-radius: 12px; background: #fff; font-size: 0.82rem; font-weight: 600; color: #374151; text-align: left; transition: border-color 0.15s ease, background 0.15s ease; }
  .wl-reason i { color: var(--c); width: 1rem; text-align: center; flex-shrink: 0; }
  .wl-reason span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .wl-reason:hover:not(:disabled) { border-color: color-mix(in srgb, var(--c) 50%, #e5e7eb); }
  .wl-reason.on { border-color: var(--c); background: color-mix(in srgb, var(--c) 9%, #fff); color: #1f2328; }
  @media (max-width: 576px) { .wl-reasons { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  .wl-seg { display: inline-flex; padding: 4px; border-radius: 12px; background: #f3f4f6; gap: 0.2rem; max-width: 100%; overflow-x: auto; }
  .wl-seg button { border: none; background: transparent; padding: 0.45rem 0.95rem; border-radius: 9px; font-size: 0.85rem; font-weight: 600; color: #5b6270; white-space: nowrap; }
  .wl-seg button.on { background: #fff; color: #1f2328; box-shadow: 0 1px 3px rgba(16,24,40,0.12); }
  .wl-err { margin-top: 0.5rem; font-size: 0.8rem; color: #dc3545; display: flex; align-items: center; gap: 0.35rem; }
  .wl-link { margin-left: auto; border: none; background: none; padding: 0; color: #0d6efd; font-size: 0.75rem; font-weight: 600; text-transform: none; letter-spacing: 0; }
  .wl-muted { font-size: 0.85rem; color: #9ca3af; }
  .wl-staff { display: flex; flex-direction: column; gap: 0.4rem; max-height: 210px; overflow-y: auto; }
  .wl-staff-row { display: flex; align-items: center; gap: 0.6rem; padding: 0.55rem 0.75rem; border: 1.5px solid #e5e7eb; border-radius: 10px; cursor: pointer; margin: 0; font-size: 0.86rem; }
  .wl-staff-row.on { border-color: #198754; background: rgba(25,135,84,0.06); }
  .wl-staff-row input { width: 16px; height: 16px; accent-color: #198754; cursor: pointer; }
  .wl-staff-row .n { flex: 1; font-weight: 600; color: #1f2328; }
  .wl-staff-row .c { font-size: 0.76rem; color: #6b7280; }
  .wl-summary { display: flex; align-items: center; gap: 0.55rem; padding: 0.75rem 0.9rem; border-radius: 12px; background: rgba(25,135,84,0.07); border: 1px solid rgba(25,135,84,0.2); color: #146c43; font-size: 0.88rem; }
  @media (max-width: 576px) { .wl-export-btn span { display: none; } }
`;

const baseStyles = `
      @keyframes dropDown {
        0% {
          opacity: 0;
          transform: translateY(-30px);
        }
        100% {
          opacity: 1;
          transform: translateY(0);
        }
      }
      @keyframes float {
        0%, 100% { transform: translateY(0px); }
        50% { transform: translateY(-10px); }
      }
      .skeleton {
        background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
        background-size: 800px 100%;
        animation: shimmer 1.4s ease-in-out infinite;
        border-radius: 8px;
      }
      @keyframes shimmer {
        0%   { background-position: -400px 0; }
        100% { background-position:  400px 0; }
      }
      .record-management-page {
  zoom: 0.75;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}
@media (min-width: 1600px) { .record-management-page { zoom: 0.9; } }
@media (min-width: 1920px) { .record-management-page { zoom: 1; } }

@media (max-width: 768px) {
  .mobile-title { font-size: 1.5rem !important; }
  .mobile-stat-label { font-size: 0.6rem !important; margin-bottom: 0.25rem !important; }
  .mobile-stat-number { font-size: 1.2rem !important; }
  .mobile-stat-description { display: none !important; }
  .mobile-card-padding { padding: 0.5rem 0.3rem !important; }
  .mobile-card-header { padding: 1rem !important; }
  .mobile-card-header h5 { font-size: 0.95rem !important; }
  .mobile-card-body { padding: 1rem !important; }
  .mobile-table-wrap th, .mobile-table-wrap td { font-size: 0.7rem !important; padding: 0.5rem 0.3rem !important; }
  .mobile-table-wrap .mobile-hide { display: none !important; }
  .mobile-pagination { font-size: 0.75rem !important; }
  .mobile-pagination .page-btn { padding: 0.35rem 0.55rem !important; min-width: 32px !important; font-size: 0.75rem !important; }
  .mobile-pagination .page-info { font-size: 0.75rem !important; }
  .mobile-stat-icon { width: 30px !important; height: 30px !important; border-radius: 8px !important; }
  .mobile-stat-icon img { width: 18px !important; height: 18px !important; }
  .mobile-add-btn span { display: inline !important; }
  .record-type-scroll { gap: 0.5rem !important; }
  .record-type-scroll > div { min-width: 120px !important; padding: 0.75rem !important; }
  .record-type-scroll > div div { font-size: 0.8rem !important; }
  .record-type-scroll img { width: 30px !important; height: 30px !important; }
  .record-view-modal .modal-body { padding: 0 !important; }
  .record-view-modal .record-banner { padding: 1.25rem !important; }
  .record-view-modal .record-banner > div { flex-direction: column !important; gap: 0.5rem !important; align-items: flex-start !important; }
  .record-view-modal .record-banner > div > div { text-align: left !important; }
  .record-view-modal .record-body { padding: 1.25rem !important; }
  .record-view-modal .pet-info-card { padding: 1rem 1.25rem !important; margin-bottom: 1rem !important; }
  .record-view-modal .detail-grid { grid-template-columns: 1fr !important; gap: 0.85rem !important; margin-bottom: 1rem !important; }
  .record-view-modal .detail-label { font-size: 0.78rem !important; }
  .record-view-modal .detail-value { font-size: 0.95rem !important; }
  .record-view-modal .microchip-number { font-size: 1rem !important; padding: 0.4rem 0.75rem !important; }
  .record-view-modal .qr-section { padding-top: 1rem !important; margin-top: 0.25rem !important; }
  .record-view-modal .qr-inner { flex-direction: column !important; align-items: center !important; gap: 1rem !important; padding: 1rem !important; }
  .record-view-modal .qr-inner img { width: 160px !important; height: 160px !important; }
  .record-view-modal .qr-text { text-align: center !important; }
}

    /* ---------------- Record Management ---------------- */
    @keyframes rmIn { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
    @keyframes rmRow { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
    @keyframes rmMenu { from { opacity: 0; transform: translateY(-6px) scale(0.98); } to { opacity: 1; transform: translateY(0) scale(1); } }
    @keyframes rmToast { from { opacity: 0; transform: translate(-50%, -12px); } to { opacity: 1; transform: translate(-50%, 0); } }
    @keyframes rmGrow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
    .rm-anim { animation: rmIn 0.45s ease-out backwards; animation-delay: var(--d, 0s); }
    .rm-title { font-weight: 700; color: #1f2328; font-size: 1.85rem; margin: 0; }
    .rm-sub { color: #6b7280; font-size: 0.95rem; margin: 0.15rem 0 0; }

    .rm-btn { display: inline-flex; align-items: center; justify-content: center; gap: 0.45rem; border-radius: 10px; border: 1px solid transparent; font-weight: 600; font-size: 0.86rem; padding: 0.5rem 0.95rem; white-space: nowrap; transition: background 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease; }
    .rm-btn.lg { padding: 0.7rem 1.25rem; font-size: 0.92rem; }
    .rm-btn.primary { background: #ffc107; color: #1f2328; }
    .rm-btn.primary:hover { background: #f0b400; box-shadow: 0 6px 16px rgba(255,193,7,0.35); transform: translateY(-1px); }

    .rm-toast { position: fixed; top: 84px; left: 50%; transform: translateX(-50%); z-index: 99999; min-width: 320px; max-width: 480px; display: flex; align-items: center; gap: 0.75rem; padding: 0.85rem 1rem; background: #fff; border: 1px solid #e9ecef; border-left: 4px solid #198754; border-radius: 12px; box-shadow: 0 16px 40px rgba(16,24,40,0.16); animation: rmToast 0.35s ease-out; }
    .rm-toast .ic { width: 34px; height: 34px; border-radius: 50%; background: rgba(25,135,84,0.12); color: #198754; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .rm-toast .t { font-weight: 700; color: #1f2328; font-size: 0.92rem; }
    .rm-toast .d { color: #6b7280; font-size: 0.84rem; }
    .rm-toast-close { border: none; background: transparent; color: #9ca3af; width: 28px; height: 28px; border-radius: 7px; }
    .rm-toast-close:hover { background: #f3f4f6; color: #1f2328; }

    .rm-panel { background: #fff; border: 1px solid #e9ecef; border-radius: 14px; box-shadow: 0 1px 3px rgba(16,24,40,0.04); overflow: hidden; }
    .rm-panel-head { display: flex; align-items: center; gap: 0.75rem; padding: 0.95rem 1.1rem; border-bottom: 1px solid #eef0f3; }
    .rm-head-ic { width: 36px; height: 36px; border-radius: 10px; background: color-mix(in srgb, var(--c) 12%, #fff); color: var(--c); display: flex; align-items: center; justify-content: center; font-size: 0.9rem; flex-shrink: 0; }
    .rm-panel-title { font-weight: 700; color: #1f2328; font-size: 0.95rem; }
    .rm-panel-sub { font-size: 0.76rem; color: #6b7280; }

    .rm-toolbar { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.75rem; padding: 1rem 1.25rem 0.75rem; }
    .rm-toolbar-title { display: flex; align-items: center; gap: 0.5rem; font-weight: 700; font-size: 1.02rem; color: #1f2328; }
    .rm-count { font-size: 0.75rem; font-weight: 700; padding: 0.1rem 0.55rem; border-radius: 999px; background: #1f2328; color: #fff; }
    .rm-seg { display: inline-flex; padding: 3px; border-radius: 10px; background: #f3f4f6; }
    .rm-seg button { border: none; background: transparent; padding: 0.35rem 0.85rem; border-radius: 8px; font-size: 0.82rem; font-weight: 600; color: #5b6270; transition: background 0.15s ease, color 0.15s ease, box-shadow 0.15s ease; }
    .rm-seg button:hover { color: #1f2328; }
    .rm-seg button.on { background: #fff; color: #1f2328; box-shadow: 0 1px 3px rgba(16,24,40,0.12); }
    .rm-filters { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; padding: 0 1.25rem 1rem; border-bottom: 1px solid #eef0f3; }
    .rm-search, .rm-select { position: relative; }
    .rm-search { flex: 1 1 260px; }
    .rm-search > i, .rm-select > i { position: absolute; left: 0.75rem; top: 50%; transform: translateY(-50%); color: #9ca3af; font-size: 0.78rem; pointer-events: none; }
    .rm-input { width: 100%; height: 38px; border: 1px solid #e5e7eb; border-radius: 10px; background: #fff; padding: 0 0.85rem 0 2.1rem; font-size: 0.86rem; color: #1f2328; outline: none; transition: border-color 0.15s ease, box-shadow 0.15s ease; }
    .rm-input:focus { border-color: #e0a800; box-shadow: 0 0 0 3px rgba(255,193,7,0.2); }
    select.rm-input { width: auto; min-width: 170px; padding-right: 2rem; cursor: pointer; appearance: none; background-image: url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3e%3cpath fill='none' stroke='%236b7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='m2 5 6 6 6-6'/%3e%3c/svg%3e"); background-repeat: no-repeat; background-position: right 0.7rem center; background-size: 12px; }
    .rm-clear { position: absolute; right: 6px; top: 50%; transform: translateY(-50%); width: 26px; height: 26px; border: none; border-radius: 7px; background: transparent; color: #9ca3af; }
    .rm-clear:hover { background: #f3f4f6; color: #1f2328; }
    .rm-link { border: none; background: none; padding: 0 0.25rem; color: #0d6efd; font-size: 0.82rem; font-weight: 600; }
    .rm-link:hover { text-decoration: underline; }

    .rm-table { width: 100%; border-collapse: separate; border-spacing: 0; }
    .rm-table th { font-size: 0.7rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #9ca3af; padding: 0.85rem 0.65rem 0.6rem; border-bottom: 1px solid #eef0f3; white-space: nowrap; text-align: left; }
    .rm-table td { padding: 0.8rem 0.65rem; border-bottom: 1px solid #f3f4f6; vertical-align: middle; font-size: 0.86rem; color: #1f2328; }
    .rm-table tbody tr { animation: rmRow 0.35s ease-out backwards; transition: background 0.15s ease; }
    .rm-table tbody tr:hover { background: #fafbfc; }
    .rm-table tbody tr:last-child td { border-bottom: none; }
    .rm-table tbody tr.raised { position: relative; z-index: 5; }
    .rm-strong { font-weight: 600; color: #1f2328; }
    .rm-muted { font-size: 0.78rem; color: #6b7280; }
    .rm-ellipsis { max-width: 340px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .rm-date { width: 48px; flex-shrink: 0; border-radius: 10px; background: color-mix(in srgb, var(--c) 10%, #fff); text-align: center; padding: 0.35rem 0; line-height: 1.1; }
    .rm-date .m { display: block; font-size: 0.62rem; font-weight: 700; color: var(--c); text-transform: uppercase; letter-spacing: 0.06em; }
    .rm-date .d { display: block; font-size: 1.2rem; font-weight: 800; color: #1f2328; }
    .rm-type-ic { width: 34px; height: 34px; border-radius: 9px; background: color-mix(in srgb, var(--c) 12%, #fff); color: var(--c); display: flex; align-items: center; justify-content: center; font-size: 0.85rem; flex-shrink: 0; }
    .rm-bar { height: 5px; border-radius: 3px; background: #eef0f3; margin-top: 0.35rem; overflow: hidden; max-width: 130px; }
    .rm-bar > div { height: 100%; border-radius: 3px; transform-origin: left; animation: rmGrow 0.9s cubic-bezier(0.22,1,0.36,1) backwards 0.2s; }
    .rm-pill { display: inline-flex; align-items: center; gap: 0.35rem; font-size: 0.74rem; font-weight: 700; padding: 0.22rem 0.65rem; border-radius: 999px; white-space: nowrap; }
    .rm-pill i { font-size: 0.4rem; }

    .rm-icon-btn { width: 34px; height: 34px; border-radius: 9px; border: 1px solid transparent; background: transparent; color: #6b7280; display: inline-flex; align-items: center; justify-content: center; transition: background 0.15s ease, border-color 0.15s ease; }
    .rm-icon-btn:hover, .rm-icon-btn.on { background: #f3f4f6; border-color: #e5e7eb; color: #1f2328; }
    .rm-menu { position: absolute; top: calc(100% + 4px); right: 0; min-width: 200px; background: #fff; border: 1px solid #e9ecef; border-radius: 12px; box-shadow: 0 16px 36px rgba(16,24,40,0.14); padding: 0.35rem; z-index: 1050; animation: rmMenu 0.16s ease-out; transform-origin: top right; text-align: left; }
    .rm-menu-item { display: flex; align-items: center; gap: 0.65rem; width: 100%; padding: 0.55rem 0.7rem; border: none; border-radius: 8px; background: transparent; color: #1f2328; font-size: 0.86rem; font-weight: 500; text-align: left; white-space: nowrap; }
    .rm-menu-item i { width: 16px; text-align: center; color: #6b7280; font-size: 0.82rem; }
    .rm-menu-item:hover { background: #f6f7f9; }
    .rm-menu-item.danger, .rm-menu-item.danger i { color: #dc3545; }
    .rm-menu-item.danger:hover { background: #fff5f5; }
    .rm-menu-sep { height: 1px; background: #f0f1f3; margin: 0.3rem 0.2rem; }

    .rm-empty { text-align: center; padding: 3rem 1rem; }
    .rm-empty .ic { width: 62px; height: 62px; border-radius: 16px; margin: 0 auto 0.9rem; background: rgba(255,193,7,0.14); color: #e0a800; display: flex; align-items: center; justify-content: center; font-size: 1.5rem; }
    .rm-empty h6 { font-weight: 700; color: #1f2328; margin-bottom: 0.25rem; }
    .rm-empty p { color: #6b7280; font-size: 0.88rem; margin-bottom: 1rem; }
    .rm-skel { border-radius: 8px; background: linear-gradient(90deg, #f3f4f6 25%, #e9ebee 37%, #f3f4f6 63%); background-size: 400% 100%; animation: shimmer 1.4s ease-in-out infinite; }

    .rm-foot { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; flex-wrap: wrap; padding: 0.85rem 1.25rem; border-top: 1px solid #eef0f3; }
    .rm-page { display: inline-flex; align-items: center; justify-content: center; min-width: 36px; height: 36px; padding: 0 0.6rem; border-radius: 9px; border: 1px solid transparent; background: transparent; font-size: 0.85rem; font-weight: 600; color: #4b5563; transition: background 0.15s ease; }
    .rm-page:hover:not(:disabled) { background: #f3f4f6; }
    .rm-page.on { background: #ffc107; color: #1f2328; }
    .rm-page.nav { border-color: #e5e7eb; background: #fff; font-size: 0.75rem; }
    .rm-page:disabled { opacity: 0.4; cursor: not-allowed; }

    .rm-btn:focus-visible, .rm-seg button:focus-visible, .rm-icon-btn:focus-visible, .rm-menu-item:focus-visible, .rm-page:focus-visible, .rm-link:focus-visible, .rm-clear:focus-visible { outline: 2px solid #e0a800; outline-offset: 2px; }

    @media (max-width: 768px) {
      .rm-title { font-size: 1.45rem; }
      .rm-sub { font-size: 0.85rem; }
      .rm-filters select.rm-input { min-width: 0; width: 100%; }
      .rm-select { flex: 1 1 140px; }
      .rm-ellipsis { max-width: 160px; }
      .rm-toast { min-width: 0; width: calc(100% - 2rem); top: 76px; }
    }
    @media (prefers-reduced-motion: reduce) {
      .rm-anim, .rm-table tbody tr, .rm-menu, .rm-toast, .rm-bar > div, .rm-skel { animation: none !important; }
    }
    .rm-table { table-layout: fixed; }
    .rm-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; letter-spacing: 0.01em; }
    .rm-toolbar { border-bottom: 1px solid #eef0f3; padding-bottom: 1rem; }
    .rm-filters { border-bottom: 1px solid #eef0f3; padding-top: 1rem; }
    .rm-tabs { display: inline-flex; gap: 0.25rem; padding: 4px; border-radius: 12px; background: #f3f4f6; max-width: 100%; overflow-x: auto; }
    .rm-tab { display: inline-flex; align-items: center; gap: 0.45rem; border: none; background: transparent; padding: 0.45rem 0.85rem; border-radius: 9px; font-size: 0.85rem; font-weight: 600; color: #5b6270; white-space: nowrap; transition: background 0.15s ease, color 0.15s ease, box-shadow 0.15s ease; }
    .rm-tab i { font-size: 0.78rem; }
    .rm-tab .count { font-size: 0.72rem; padding: 0.02rem 0.45rem; border-radius: 999px; background: rgba(0,0,0,0.06); color: #6b7280; }
    .rm-tab:hover { color: #1f2328; }
    .rm-tab.on { background: #fff; color: #1f2328; box-shadow: 0 1px 3px rgba(16,24,40,0.12); }
    .rm-tab.on .count { background: #1f2328; color: #fff; }
    .rm-tab:focus-visible { outline: 2px solid #e0a800; outline-offset: 2px; }
    .rm-seg button.inactive.on { color: #dc3545; }
    .rm-chip { display: inline-flex; align-items: center; gap: 0.35rem; max-width: 100%; font-size: 0.74rem; font-weight: 700; padding: 0.22rem 0.65rem; border-radius: 999px; white-space: nowrap; }
    .rm-chip i { font-size: 0.68rem; }
    .rm-chip.city { background: rgba(255,193,7,0.14); color: #8a6700; }
    .rm-chip.clinic { background: rgba(25,135,84,0.1); color: #198754; }
    .rm-chip.missed { background: rgba(220,53,69,0.1); color: #dc3545; }
    .rm-chip.archived { background: #f3f4f6; color: #6b7280; }
    .rm-menu-item.success, .rm-menu-item.success i { color: #198754; }
    .rm-menu-item.success:hover { background: #f0fdf4; }
    @media (max-width: 768px) {
      .rm-table { table-layout: auto; }
      .rm-table th { width: auto !important; }
      .rm-toolbar .rm-btn span { display: none; }
    }
    /* ---------------- Modals ---------------- */
    .rx-zoom-modal { zoom: 0.75; }
    @media (min-width: 1600px) { .rx-zoom-modal { zoom: 0.9; } }
    @media (min-width: 1920px) { .rx-zoom-modal { zoom: 1; } }
    .rx-backdrop-top { z-index: 1060 !important; }
    .rx-modal { max-width: 720px; }
    .rx-small { max-width: 440px; }
    .rx-small.wide { max-width: 540px; }
    .rx-modal .modal-content, .rx-small .modal-content { border: none; border-radius: 16px; overflow: hidden; box-shadow: 0 24px 60px rgba(16,24,40,0.2); }
    .rx-head { align-items: flex-start !important; padding: 1.25rem 1.5rem !important; border-bottom: 1px solid #eef0f3 !important; background: linear-gradient(180deg, color-mix(in srgb, var(--c, #ffc107) 8%, #fff) 0%, #fff 100%) !important; }
    .rx-head-main { display: flex; gap: 0.9rem; align-items: center; min-width: 0; flex: 1; }
    .rx-head-ic { width: 46px; height: 46px; border-radius: 13px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; font-size: 1.1rem; color: var(--c, #e0a800); background: color-mix(in srgb, var(--c, #ffc107) 14%, #fff); }
    .rx-kicker { font-size: 0.7rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: color-mix(in srgb, var(--c, #e0a800) 80%, #000); }
    .rx-title { font-size: 1.2rem; font-weight: 700; color: #1f2328; margin: 0; line-height: 1.3; }
    .rx-head-sub { font-size: 0.8rem; color: #6b7280; margin-top: 0.15rem; }
    .rx-body { padding: 1.4rem 1.5rem !important; }
    .rx-section { margin-bottom: 1.25rem; }
    .rx-section-title { display: flex; align-items: center; gap: 0.45rem; font-size: 0.78rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #6b7280; margin-bottom: 0.7rem; }
    .rx-section-title > i { color: #e0a800; font-size: 0.8rem; }
    .rx-types { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0.6rem; }
    .rx-type { position: relative; display: flex; flex-direction: column; align-items: center; gap: 0.5rem; padding: 0.9rem 0.5rem; border: 1.5px solid #e5e7eb; border-radius: 14px; background: #fff; transition: all 0.15s ease; }
    .rx-type:hover { border-color: color-mix(in srgb, var(--c) 50%, #fff); }
    .rx-type.on { border-color: var(--c); background: color-mix(in srgb, var(--c) 7%, #fff); box-shadow: 0 0 0 3px color-mix(in srgb, var(--c) 16%, transparent); }
    .rx-type-ic { width: 46px; height: 46px; border-radius: 12px; display: flex; align-items: center; justify-content: center; background: color-mix(in srgb, var(--c) 12%, #fff); color: var(--c); font-size: 1.1rem; }
    .rx-type-ic img { width: 30px; height: 30px; object-fit: contain; }
    .rx-type-label { font-weight: 700; font-size: 0.86rem; color: #374151; }
    .rx-type.on .rx-type-label { color: color-mix(in srgb, var(--c) 80%, #000); }
    .rx-type-check { position: absolute; top: 7px; right: 8px; color: var(--c); font-size: 0.85rem; }

    /* fields inside the modals */
    .rx-zoom-modal .form-label { font-size: 0.84rem !important; font-weight: 600 !important; color: #374151 !important; margin-bottom: 0.35rem; }
    .rx-zoom-modal .form-control, .rx-zoom-modal .form-select { border-radius: 10px !important; border: 1.5px solid #e5e7eb !important; padding: 0.62rem 0.8rem !important; font-size: 0.92rem; box-shadow: none; transition: border-color 0.15s ease, box-shadow 0.15s ease; }
    .rx-zoom-modal .form-control:focus, .rx-zoom-modal .form-select:focus { border-color: #ffc107 !important; box-shadow: 0 0 0 3px rgba(255,193,7,0.18) !important; }
    .rx-zoom-modal .form-control.is-invalid { border-color: #dc3545 !important; }
    .rx-zoom-modal .form-control:disabled, .rx-zoom-modal .form-select:disabled { background-color: #f8f9fa !important; }
    .rx-zoom-modal .input-group > .form-control { border-radius: 0 !important; }
    .rx-zoom-modal .input-group-text { border: 1.5px solid #e5e7eb !important; border-right: none !important; background: #f8f9fa !important; border-radius: 10px 0 0 10px !important; font-size: 0.95rem !important; }
    .rx-zoom-modal .input-group > .btn:last-child { border-radius: 0 10px 10px 0 !important; }
    .rx-zoom-modal .form-text { font-size: 0.76rem; }
    .rx-zoom-modal .alert { border-radius: 10px; font-size: 0.86rem; border-width: 1px; }
    .rx-zoom-modal .form-check-input:checked { background-color: #ffc107; border-color: #ffc107; }

    .rx-alert { display: flex; align-items: flex-start; gap: 0.6rem; padding: 0.75rem 0.9rem; border-radius: 10px; font-size: 0.86rem; margin-bottom: 1rem; }
    .rx-alert i { margin-top: 3px; }
    .rx-alert.danger { background: rgba(220,53,69,0.07); border: 1px solid rgba(220,53,69,0.25); color: #842029; }
    .rx-foot { padding: 0.9rem 1.5rem !important; border-top: 1px solid #eef0f3 !important; display: flex; justify-content: flex-end; align-items: center; gap: 0.6rem; flex-wrap: nowrap !important; }
    .rx-foot > * { margin: 0 !important; }
    .rx-foot.even > * { flex: 1; }
    .rx-btn { display: inline-flex !important; align-items: center; justify-content: center; gap: 0.5rem; border-radius: 10px !important; border: 1px solid transparent !important; font-weight: 700 !important; font-size: 0.9rem !important; padding: 0.65rem 1.2rem !important; white-space: nowrap; transition: background 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease; }
    .rx-btn:disabled { opacity: 0.55; cursor: not-allowed; }
    .rx-btn.primary { background: #ffc107 !important; color: #1f2328 !important; }
    .rx-btn.primary:hover:not(:disabled) { background: #f0b400 !important; box-shadow: 0 6px 16px rgba(255,193,7,0.35); transform: translateY(-1px); }
    .rx-btn.ghost { background: #fff !important; color: #1f2328 !important; border-color: #e5e7eb !important; font-weight: 600 !important; }
    .rx-btn.ghost:hover:not(:disabled) { background: #f6f7f9 !important; }
    .rx-btn.solid { background: var(--c) !important; color: #fff !important; }
    .rx-btn.solid:hover:not(:disabled) { background: color-mix(in srgb, var(--c) 85%, #000) !important; }

    /* view details */
    .rx-pet { display: flex; align-items: center; gap: 0.8rem; padding: 0.85rem 1rem; border: 1px solid #eef0f3; border-radius: 12px; background: #fafbfc; }
    .rx-pet-av { width: 42px; height: 42px; border-radius: 12px; background: rgba(255,193,7,0.16); color: #b88a00; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .rx-pet-name { font-weight: 700; color: #1f2328; font-size: 1rem; }
    .rx-pet-meta { font-size: 0.8rem; color: #6b7280; }
    .rx-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0.55rem; }
    .rx-info { display: flex; gap: 0.65rem; align-items: flex-start; padding: 0.7rem 0.8rem; border: 1px solid #eef0f3; border-radius: 12px; background: #fff; }
    .rx-info.wide { grid-column: 1 / -1; }
    .rx-info-ic { width: 30px; height: 30px; border-radius: 9px; background: #f6f7f9; color: #9ca3af; display: flex; align-items: center; justify-content: center; font-size: 0.78rem; flex-shrink: 0; }
    .rx-info-label { font-size: 0.68rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #9ca3af; }
    .rx-info-value { font-size: 0.92rem; font-weight: 600; color: #1f2328; word-break: break-word; }
    .rx-none { color: #b8bdc6; font-weight: 500; }
    .rx-notes { margin-top: 0.9rem; padding: 0.8rem 0.95rem; border-radius: 12px; background: #fffaeb; border: 1px solid rgba(255,193,7,0.3); }
    .rx-notes p { margin: 0; font-size: 0.88rem; color: #374151; white-space: pre-line; }

    /* small centered modals */
    @keyframes rxPop { 0% { transform: scale(0.7); opacity: 0; } 70% { transform: scale(1.06); opacity: 1; } 100% { transform: scale(1); } }
    .rx-small-body { padding: 1.75rem 1.6rem 1.25rem !important; text-align: center; }
    .rx-small-icon { width: 58px; height: 58px; border-radius: 16px; margin: 0 auto 1rem; display: flex; align-items: center; justify-content: center; font-size: 1.45rem; color: var(--c); background: color-mix(in srgb, var(--c) 13%, #fff); animation: rxPop 0.4s ease-out; }
    .rx-small-title { font-weight: 700; color: #1f2328; margin-bottom: 0.35rem; font-size: 1.15rem; }
    .rx-small-text { font-size: 0.88rem; color: #6b7280; margin-bottom: 1.1rem; line-height: 1.55; }
    .rx-item { display: flex; align-items: center; gap: 0.7rem; text-align: left; padding: 0.7rem 0.85rem; border: 1px solid #eef0f3; border-radius: 12px; background: #fafbfc; }
    .rx-item-av { width: 40px; height: 40px; border-radius: 10px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; color: var(--c); background: color-mix(in srgb, var(--c) 14%, #fff); }
    .rx-item-name { font-weight: 700; color: #1f2328; font-size: 0.94rem; }
    .rx-item-meta { font-size: 0.78rem; color: #6b7280; }
    .rx-item-flag { font-size: 0.76rem; font-weight: 600; color: #c2410c; margin-top: 0.2rem; }
    .rx-note { display: flex; gap: 0.5rem; align-items: flex-start; text-align: left; margin-top: 0.8rem; padding: 0.65rem 0.8rem; border-radius: 10px; font-size: 0.8rem; line-height: 1.5; color: color-mix(in srgb, var(--c) 80%, #000); background: color-mix(in srgb, var(--c) 6%, #fff); border: 1px solid color-mix(in srgb, var(--c) 20%, #fff); }
    .rx-note i { margin-top: 3px; }
    .rx-review { background: #fafbfc; border: 1px solid #eef0f3; border-radius: 12px; padding: 0.9rem 1rem; }

    @media (max-width: 768px) {
      .rx-zoom-modal { zoom: 1; }
      .rx-zoom-modal .modal-dialog { margin: 0.75rem auto; max-width: calc(100% - 1.5rem); display: flex; align-items: center; min-height: calc(100% - 1.5rem); }
      .rx-zoom-modal .modal-dialog-scrollable { height: calc(100% - 1.5rem); }
      .rx-head { padding: 1rem !important; }
      .rx-head-ic { width: 40px; height: 40px; }
      .rx-title { font-size: 1.05rem; }
      .rx-body { padding: 1rem !important; }
      .rx-types { grid-template-columns: repeat(2, 1fr); }
      .rx-zoom-modal .input-group .form-control { font-size: 0.92rem !important; letter-spacing: 0 !important; min-width: 0; }
      .rx-zoom-modal .input-group > .btn { padding: 0 0.75rem !important; font-size: 0.82rem !important; }
      .rx-zoom-modal .input-group-text { padding: 0 0.6rem !important; font-size: 0.85rem !important; }
      .rx-type { flex-direction: row; justify-content: flex-start; padding: 0.6rem 0.7rem; gap: 0.55rem; }
      .rx-type-ic { width: 36px; height: 36px; border-radius: 10px; }
      .rx-type-ic img { width: 22px; height: 22px; }
      .rx-type-label { font-size: 0.82rem; }
      .rx-info { padding: 0.6rem 0.65rem; gap: 0.5rem; }
      .rx-info-ic { display: none; }
      .rx-foot { padding: 0.75rem 1rem !important; }
      .rx-foot > * { flex: 1; }
      .rx-small-body { padding: 1.5rem 1.1rem 1rem !important; }
    }
    @media (max-width: 380px) { .rx-grid { grid-template-columns: 1fr; } }
    @media (prefers-reduced-motion: reduce) { .rx-small-icon { animation: none; } }

    /* Admin extras */
    .rx-types.three { grid-template-columns: repeat(3, 1fr); }
    .rx-pet.found { border-color: rgba(25,135,84,0.3); background: rgba(25,135,84,0.05); }
    .rx-alert.success { background: rgba(25,135,84,0.07); border: 1px solid rgba(25,135,84,0.25); color: #146c43; }
    .rx-alert.page { margin-bottom: 1.25rem; align-items: center; }
    .rx-alert.page span { flex: 1; }
    .rx-alert.page button { border: none; background: transparent; color: inherit; width: 28px; height: 28px; border-radius: 7px; opacity: 0.7; }
    .rx-alert.page button:hover { opacity: 1; background: rgba(0,0,0,0.05); }
    .rx-qr { display: flex; align-items: center; gap: 1.25rem; margin-top: 1.25rem; padding: 1.1rem; border-radius: 14px; border: 1px solid rgba(67,97,238,0.2); background: linear-gradient(135deg, #f5f7ff 0%, #eef1ff 100%); }
    .rx-qr-img { width: 170px; height: 170px; border-radius: 12px; border: 1px solid rgba(67,97,238,0.25); padding: 6px; background: #fff; flex-shrink: 0; }
    .rx-qr-skel { width: 170px; height: 170px; border-radius: 12px; flex-shrink: 0; background: linear-gradient(90deg, #e8ebf7 25%, #dde1f2 50%, #e8ebf7 75%); background-size: 800px 100%; animation: shimmer 1.4s ease-in-out infinite; }
    .rx-qr-text { flex: 1; min-width: 0; }
    .rx-qr-text p { font-size: 0.8rem; color: #6b7280; margin: 0.4rem 0 0.8rem; line-height: 1.5; }
    .rx-qr-none { width: 100%; text-align: center; color: #9ca3af; font-size: 0.85rem; padding: 0.75rem 0; display: flex; align-items: center; justify-content: center; gap: 0.5rem; }
    @media (max-width: 576px) { .rx-qr { flex-direction: column; text-align: center; } }
    `;

export default WalkInLogs;