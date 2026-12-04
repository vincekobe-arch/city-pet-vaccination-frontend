import ReactDOM from 'react-dom';
import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Button, Alert, Spinner, Modal, Form, InputGroup } from 'react-bootstrap';
import { clinicAPI, vaccinationAPI, dewormingAPI, sterilizationAPI, microchipAPI, handleAPIError } from '../../services/api';
import api from '../../services/api';
import { getUser } from '../../utils/auth';
import { useRef } from 'react';
import { todayPH, freshTodayPH } from '../../utils/serverTime';

// Sterilization checks
// - a real sterilization record exists → can't add another
// - owner only marked the pet as neutered when registering → ask before recording
const hasSterilizationRecord = (pet) => Number(pet?.sterilization_count) > 0;
const ownerMarkedSterilized = (pet) =>
  !!pet && !hasSterilizationRecord(pet) && (pet.sterilized === true || String(pet.sterilized) === '1');

const ClinicRecordManagement = () => {
  const [vaccinations, setVaccinations] = useState([]);
  const [dewormings, setDewormings] = useState([]);
  const [sterilizations, setSterilizations] = useState([]);
  const [microchips, setMicrochips] = useState([]);
  const [pets, setPets] = useState([]);
  const [vaccinationTypes, setVaccinationTypes] = useState([]);
  const [dewormingTypes, setDewormingTypes] = useState([]);
 const [inventoryVaccineItems, setInventoryVaccineItems] = useState([]);
  const [inventoryDewormerItems, setInventoryDewormerItems] = useState([]);
  const [selectedInventoryVaccineId, setSelectedInventoryVaccineId] = useState(null);
  const [selectedInventoryDewormerId, setSelectedInventoryDewormerId] = useState(null);
  const [selectedInventoryVaccineLabel, setSelectedInventoryVaccineLabel] = useState('');
  const [selectedInventoryDewormerLabel, setSelectedInventoryDewormerLabel] = useState('');
  const [resolvedVaccinationTypeId, setResolvedVaccinationTypeId] = useState('');
  const [resolvedDewormingTypeId, setResolvedDewormingTypeId] = useState('');
const [vaccineBatches, setVaccineBatches] = useState({});
const [selectedVaccineBatch, setSelectedVaccineBatch] = useState(null);
const [dewormingBatches, setDewormingBatches] = useState({});
const [selectedDewormingBatch, setSelectedDewormingBatch] = useState(null);
const [microchipBatches, setMicrochipBatches] = useState([]);
const [selectedMicrochipBatch, setSelectedMicrochipBatch] = useState(null);
const [loadingBatches, setLoadingBatches] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [showClinicPetSearchModal, setShowClinicPetSearchModal] = useState(false);
const [clinicPetSearchTerm, setClinicPetSearchTerm] = useState('');

 const [showModal, setShowModal] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const [modalMode, setModalMode] = useState('create');
  const [editingRecord, setEditingRecord] = useState(null);
  const [activeTab, setActiveTab] = useState('all');
  const [showViewModal, setShowViewModal] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null);
const [showDropdown, setShowDropdown] = useState(null);
  const dropdownButtonRef = useRef(null);
  const [dropdownPos, setDropdownPos] = useState({ top: 0, left: 0 });
  const ZOOM = 0.75;
    // Floating notification helper (a newer message resets the timer)
  const successTimerRef = useRef(null);
  const showSuccess = (msg, duration = 4000) => {
    clearTimeout(successTimerRef.current);
    setSuccess(msg);
    successTimerRef.current = setTimeout(() => setSuccess(''), duration);
  };

  // Blocks double submits (a ref updates instantly, unlike state)
  const submittingRef = useRef(false);

  const validateDueDate = (date, nextDue, label) => {
    if (!nextDue) return true;
    const d = new Date(date), nd = new Date(nextDue), today = new Date();
    today.setHours(0, 0, 0, 0);
    if (d.getTime() === nd.getTime()) { setError(`${label} date and next due date cannot be the same`); return false; }
    if (nd < today) { setError('Next due date cannot be in the past'); return false; }
    return true;
  };
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [recordToDelete, setRecordToDelete] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [showRestoreModal, setShowRestoreModal] = useState(false);
  const [recordToRestore, setRecordToRestore] = useState(null);
  const [restoreLoading, setRestoreLoading] = useState(false);
  const [restoreDueDate, setRestoreDueDate] = useState('');
  const [restoreReason, setRestoreReason] = useState('');
  const [restoreError, setRestoreError] = useState('');
  const [filterSpecies, setFilterSpecies] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('active'); // 'active' | 'trash'
  const [currentPage, setCurrentPage] = useState(1);

  const [showConfirmRecordModal, setShowConfirmRecordModal] = useState(false);
const [pendingSubmitEvent, setPendingSubmitEvent] = useState(null);
const [showAddRecordDiscardConfirm, setShowAddRecordDiscardConfirm] = useState(false);

  const itemsPerPage = 10;

  const styles = `
    @keyframes dropDown {
      0% { opacity: 0; transform: translateY(-30px); }
      100% { opacity: 1; transform: translateY(0); }
    }
    @keyframes float {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-10px); }
    }
    @keyframes shimmer {
      0%   { background-position: -400px 0; }
      100% { background-position:  400px 0; }
    }
    .clinic-records-page { zoom: 0.75; }
    @media (min-width: 1600px) { .clinic-records-page { zoom: 0.9; } }
    @media (min-width: 1920px) { .clinic-records-page { zoom: 1; } }
    @media (max-width: 768px) {
      .clinic-records-page { zoom: 1; }
      .rec-title { font-size: 1.4rem !important; }
      .rec-stat-number { font-size: 1.4rem !important; }
      .rec-stat-label { font-size: 0.6rem !important; }
      .rec-stat-desc { display: none !important; }
      .rec-stat-icon { width: 36px !important; height: 36px !important; border-radius: 10px !important; }
      .rec-stat-icon img { width: 22px !important; height: 22px !important; }
      .rec-table th { font-size: 0.7rem !important; padding: 0.5rem 0.4rem !important; }
      .rec-table td { font-size: 0.72rem !important; padding: 0.5rem 0.4rem !important; }
      .rec-table .col-hide { display: none !important; }
      .rec-filter-search { font-size: 0.8rem !important; }
      .rec-add-btn { padding: 0.4rem 0.8rem !important; font-size: 0.8rem !important; }
      .rec-card-header h5 { font-size: 0.9rem !important; }
      .rec-card-body { padding: 1rem !important; }
      .rec-type-card { min-width: 140px !important; padding: 1rem !important; }
      .rec-type-card img { width: 36px !important; height: 36px !important; }
      .rec-type-card div { font-size: 0.9rem !important; }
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
    .rm-chip.other { background: #f3f4f6; color: #6b7280; }

    /* ---------------- Responsive: every screen size ---------------- */
    /* Small laptops (992–1199px): keep 4 stat boxes readable */
    @media (min-width: 992px) and (max-width: 1199.98px) {
      .clinic-records-page .rec-stat-number { font-size: 2.2rem !important; }
      .clinic-records-page .rec-stat-icon { width: 46px !important; height: 46px !important; }
      .clinic-records-page .rec-stat-icon img { width: 26px !important; height: 26px !important; }
    }
    /* Tablets & below (< 992px): tabs get their own full-width row */
    @media (max-width: 991.98px) {
      .clinic-records-page .rm-toolbar { flex-wrap: wrap; }
      .clinic-records-page .rm-toolbar .rm-tabs { order: 2; flex: 1 1 100%; min-width: 0; }
      .clinic-records-page .rm-toolbar .rec-add-btn { order: 1; margin-left: auto; }
      .clinic-records-page .rm-toolbar::before { content: 'Records'; order: 0; font-weight: 700; font-size: 1rem; color: #1f2328; align-self: center; }
    }
    /* Phones & small tablets (≤ 768px) */
    @media (max-width: 768px) {
      .clinic-records-page { padding-left: 0.75rem !important; padding-right: 0.75rem !important; }
      .clinic-records-page .mobile-hide { display: none !important; }
      .clinic-records-page .rm-table { table-layout: fixed !important; }
      .clinic-records-page .rm-table th { width: auto !important; }
      .clinic-records-page .rm-table th:nth-child(2) { width: 40% !important; }
      .clinic-records-page .rm-table th:last-child { width: 44px !important; }
      .clinic-records-page .rm-table td, .clinic-records-page .rm-table th { padding-left: 0.4rem !important; padding-right: 0.4rem !important; }
      .clinic-records-page .rm-ellipsis { max-width: 100%; }
      .clinic-records-page .rm-toolbar .rm-btn span { display: inline !important; }
      .clinic-records-page .rm-filters { padding: 0.85rem 1rem !important; }
      .clinic-records-page .rm-filters .rm-search { flex: 1 1 100%; }
      .clinic-records-page .rm-filters .rm-select { flex: 1 1 0; min-width: 0; }
      .clinic-records-page .rm-toolbar { padding: 0.85rem 1rem !important; }
      .clinic-records-page .mobile-card-body { padding: 0 0.6rem 0.4rem !important; }
      .clinic-records-page .rm-foot { justify-content: center; }
      .clinic-records-page .rm-foot > :first-child { width: 100%; text-align: center; }
      .clinic-records-page .rec-stat-desc { display: none !important; }
      .clinic-records-page .card-body { padding: 1rem !important; }
    }
    /* Small phones (≤ 400px) */
    @media (max-width: 400px) {
      .clinic-records-page .rec-stat-number { font-size: 1.5rem !important; }
      .clinic-records-page .rec-stat-label { font-size: 0.58rem !important; }
      .clinic-records-page .rec-stat-icon { width: 32px !important; height: 32px !important; }
      .clinic-records-page .rec-stat-icon img { width: 18px !important; height: 18px !important; }
      .clinic-records-page .card-body { padding: 0.85rem !important; }
      .clinic-records-page .rm-tab { padding: 0.4rem 0.6rem; font-size: 0.8rem; }
      .clinic-records-page .rm-page { min-width: 32px; height: 32px; }
      .clinic-records-page .rm-filters .rm-select { flex: 1 1 100%; }
      .clinic-records-page .rm-filters .rm-seg { width: 100%; }
      .clinic-records-page .rm-filters .rm-seg button { flex: 1; }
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
  `;

  const [formData, setFormData] = useState({
    record_type: '',
    pet_id: '',
    pet_registration_input: '',
    vaccination_type_id: '',
    vaccination_date: new Date().toISOString().split('T')[0],
    vaccination_next_due_date: '',
    deworming_type_id: '',
    deworming_date: new Date().toISOString().split('T')[0],
    deworming_next_due_date: '',
    dosage: '',
    procedure_type: '',
    sterilization_date: new Date().toISOString().split('T')[0],
    microchip_number: '',
    implant_date: new Date().toISOString().split('T')[0],
    implant_site: '',
    microchip_brand: '',
    veterinarian_name: '',
    weight: '',
    notes: ''
  });

  const user = getUser();

  useEffect(() => { loadData(); }, [filterStatus]);
useEffect(() => { setCurrentPage(1); }, [activeTab, filterSpecies, searchTerm, filterStatus]);

  useEffect(() => {
    if (showDropdown === null) return;
    const updatePos = () => {
      if (!dropdownButtonRef.current) return;
      const rect = dropdownButtonRef.current.getBoundingClientRect();
      setDropdownPos({ top: rect.top / ZOOM + (rect.height / ZOOM) / 2, left: (rect.left / ZOOM) - 185 });
    };
    window.addEventListener('scroll', updatePos, true);
    return () => window.removeEventListener('scroll', updatePos, true);
  }, [showDropdown]);
  // Add this new function before the loadData function:
const loadClinicInventory = async () => {
  try {
    const res = await api.get('/clinic/inventory').then(r => r.data);
    const items = res.inventory || [];

    setInventoryVaccineItems(
  items.filter(i => i.item_type === 'vaccination')
);
setInventoryDewormerItems(
  items.filter(i => i.item_type === 'deworming')
);
  } catch (err) {
    console.error('Error loading clinic inventory:', err);
  }
};

  const loadClinicVaccineBatches = async (inventoryItemId) => {
    const { inventoryAPI } = await import('../../services/api');
    setLoadingBatches(true);
    try {
      const res = await inventoryAPI.getClinicRecordBatchAvailability(inventoryItemId);
      setVaccineBatches(prev => ({ ...prev, [inventoryItemId]: res.data.batches || [] }));
    } catch (err) {
      console.error('Failed to load clinic vaccine batches:', err);
    } finally {
      setLoadingBatches(false);
    }
  };

  const loadClinicMicrochipBatches = async () => {
    const { inventoryAPI } = await import('../../services/api');
    setLoadingBatches(true);
    try {
      // Find microchip item in clinic inventory — fetch via clinic inventory API
      const res = await api.get('/clinic/inventory/type/vaccination'); // reuse pattern
      // Actually load microchip type
      const mcRes = await api.get('/clinic/inventory');
      const allItems = mcRes.data.inventory || [];
      const mcItem = allItems.find(i => i.item_type === 'microchip');
      if (!mcItem) { setMicrochipBatches([]); return; }
      const batchRes = await inventoryAPI.getClinicRecordBatchAvailability(mcItem.id);
      setMicrochipBatches(batchRes.data.batches || []);
    } catch (err) {
      console.error('Failed to load clinic microchip batches:', err);
    } finally {
      setLoadingBatches(false);
    }
  };

  // silent = true: refresh in place (after saving, archiving or restoring) so the
  // table doesn't flash to skeletons and the page keeps its scroll position.
  const loadData = async (silent = false) => {
  try {
    if (!silent) setLoading(true);
    const trashParam = filterStatus === 'inactive' ? '?trash=1' : '';
    const [recordsRes, microchipsRes] = await Promise.all([
      clinicAPI.getRecords('?with_inactive=1'),
      microchipAPI.getAll(trashParam)
    ]);
    loadClinicInventory(); // load clinic inventory in background
      const data = recordsRes.data;
      setVaccinations(data.vaccination_records || []);
      setDewormings(data.deworming_records || []);
      setSterilizations(data.sterilization_records || []);
      setMicrochips(microchipsRes.data.microchip_records || []);
      setPets(data.pets || []);
      setVaccinationTypes(data.vaccination_types || []);
      setDewormingTypes(data.deworming_types || []);
    } catch (err) {
      const { message } = handleAPIError(err);
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const emptyForm = {
    record_type: '',
    pet_id: '',
    pet_registration_input: '',
    vaccination_type_id: '',
    vaccination_date: new Date().toISOString().split('T')[0],
    vaccination_next_due_date: '',
    deworming_type_id: '',
    deworming_date: new Date().toISOString().split('T')[0],
    deworming_next_due_date: '',
    dosage: '',
    procedure_type: '',
    sterilization_date: new Date().toISOString().split('T')[0],
    microchip_number: '',
    implant_date: new Date().toISOString().split('T')[0],
    implant_site: '',
    microchip_brand: '',
    veterinarian_name: '',
    weight: '',
    notes: ''
  };

  // Re-check the server time when the form opens, then fix any default
  // dates that were filled in using the device clock
  const refreshFormDates = () => {
    const shownToday = todayPH();
    freshTodayPH().then(today => {
      if (today === shownToday) return;
      setFormData(prev => {
        const fix = (v) => (v === shownToday ? today : v);
        return {
          ...prev,
          vaccination_date:   fix(prev.vaccination_date),
          deworming_date:     fix(prev.deworming_date),
          sterilization_date: fix(prev.sterilization_date),
          implant_date:       fix(prev.implant_date),
        };
      });
    });
  };

  const hasAddRecordFormData = () => {
    if (formData.record_type) return true;
    if (formData.pet_registration_input) return true;
    if (formData.veterinarian_name) return true;
    if (formData.notes) return true;
    if (formData.vaccination_type_id || formData.deworming_type_id) return true;
    if (formData.microchip_number) return true;
    if (selectedVaccineBatch || selectedDewormingBatch || selectedMicrochipBatch) return true;
    return false;
  };

  const handleOpenModal = () => {
    refreshFormDates();
    setModalMode('create');
    setEditingRecord(null);
    setFormData(emptyForm);
    setShowModal(true);
    setError('');
  };

  const handleOpenEditModal = async (record, type) => {
    setModalMode('edit');
    setEditingRecord({ ...record, recordType: type });
    setShowDropdown(null);
    setSelectedVaccineBatch(null);
    setSelectedDewormingBatch(null);

    if (type === 'vaccination') {
      const clinicItemId = record.clinic_item_id || null;
      setFormData({
        ...emptyForm,
        record_type: 'vaccination',
        pet_id: String(record.pet_id),
        pet_registration_input: (record.registration_number || '').replace('PET-', ''),
        vaccination_type_id: String(clinicItemId || record.vaccination_type_id || ''),
        _inventory_vaccine_id: clinicItemId ? String(clinicItemId) : '',
        vaccination_date: record.vaccination_date?.split('T')[0] || '',
        vaccination_next_due_date: record.next_due_date?.split('T')[0] || '',
        veterinarian_name: record.veterinarian_name || '',
        weight: record.weight || '',
        notes: record.notes || ''
      });
      if (clinicItemId) {
        setSelectedInventoryVaccineId(clinicItemId);
        setResolvedVaccinationTypeId(String(clinicItemId));
        setLoadingBatches(true);
        try {
          const { inventoryAPI } = await import('../../services/api');
          const res = await inventoryAPI.getClinicRecordBatchAvailability(clinicItemId);
          const batches = res.data.batches || [];
          setVaccineBatches(prev => ({ ...prev, [clinicItemId]: batches }));
          const defaultBatch = record.clinic_batch_id
            ? batches.find(b => b.id === record.clinic_batch_id)
            : batches.find(b => b.available_qty > 0);
          if (defaultBatch) setSelectedVaccineBatch(defaultBatch.id);
        } catch (err) { console.error('Failed to load vaccine batches for edit:', err); }
        finally { setLoadingBatches(false); }
      }
    } else if (type === 'deworming') {
      const clinicItemId = record.clinic_item_id || null;
      setFormData({
        ...emptyForm,
        record_type: 'deworming',
        pet_id: String(record.pet_id),
        pet_registration_input: (record.registration_number || '').replace('PET-', ''),
        deworming_type_id: String(clinicItemId || record.deworming_type_id || ''),
        _inventory_dewormer_id: clinicItemId ? String(clinicItemId) : '',
        deworming_date: record.deworming_date?.split('T')[0] || '',
        deworming_next_due_date: record.next_due_date?.split('T')[0] || '',
        dosage: record.dosage || '',
        veterinarian_name: record.veterinarian_name || '',
        weight: record.weight || '',
        notes: record.notes || ''
      });
      if (clinicItemId) {
        setSelectedInventoryDewormerId(clinicItemId);
        setResolvedDewormingTypeId(String(clinicItemId));
        setLoadingBatches(true);
        try {
          const { inventoryAPI } = await import('../../services/api');
          const res = await inventoryAPI.getClinicRecordBatchAvailability(clinicItemId);
          const batches = res.data.batches || [];
          setDewormingBatches(prev => ({ ...prev, [clinicItemId]: batches }));
          const defaultBatch = record.clinic_batch_id
            ? batches.find(b => b.id === record.clinic_batch_id)
            : batches.find(b => b.available_qty > 0);
          if (defaultBatch) setSelectedDewormingBatch(defaultBatch.id);
        } catch (err) { console.error('Failed to load dewormer batches for edit:', err); }
        finally { setLoadingBatches(false); }
      }
    } else if (type === 'sterilization') {
      setFormData({
        ...emptyForm,
        record_type: 'sterilization',
        pet_id: String(record.pet_id),
        pet_registration_input: (record.registration_number || '').replace('PET-', ''),
        sterilization_date: record.sterilization_date?.split('T')[0] || '',
        veterinarian_name: record.veterinarian_name || '',
        weight: record.weight || ''
      });
    } else if (type === 'microchip') {
      setFormData({
        ...emptyForm,
        record_type: 'microchip',
        pet_id: String(record.pet_id),
        pet_registration_input: (record.registration_number || '').replace('PET-', ''),
        microchip_number: record.microchip_number || '',
        implant_date: record.implant_date?.split('T')[0] || '',
        implant_site: record.implant_site || '',
        microchip_brand: record.microchip_brand || '',
        veterinarian_name: record.veterinarian_name || '',
        weight: record.weight || '',
        notes: record.notes || ''
      });
    }

    setShowModal(true);
    setError('');
  };

  const handleCloseModal = (force = false) => {
    if (!force && modalMode === 'create' && hasAddRecordFormData()) {
      setShowAddRecordDiscardConfirm(true);
      return;
    }
    setShowModal(false);
    setError('');
    setEditingRecord(null);
    setModalMode('create');
    setSelectedVaccineBatch(null);
    setSelectedDewormingBatch(null);
    setSelectedMicrochipBatch(null);
    setVaccineBatches({});
    setDewormingBatches({});
    setMicrochipBatches([]);
    setSelectedInventoryVaccineId(null);
    setSelectedInventoryDewormerId(null);
    setSelectedInventoryVaccineLabel('');
    setSelectedInventoryDewormerLabel('');
    setResolvedVaccinationTypeId('');
    setResolvedDewormingTypeId('');
  };

  const handleViewRecord = (record, type) => {
    setSelectedRecord({ ...record, recordType: type });
    setShowViewModal(true);
    setShowDropdown(null);
  };

  const handleCloseViewModal = () => { setShowViewModal(false); setSelectedRecord(null); };

  const handleDeleteClick = (record, type) => {
    setRecordToDelete({ ...record, recordType: type });
    setShowDeleteModal(true);
    setShowDropdown(null);
  };

    const handleDeleteConfirm = async () => {
    if (!recordToDelete || deleteLoading) return;
    const target = recordToDelete;
    const permanent = false; // permanent delete removed — records are archived only
    setDeleteLoading(true);
    setShowDeleteModal(false);             // close immediately
    try {
      if (permanent) {
        await api.delete(`/clinics/records/delete/${target.id}/${target.recordType}`);
        showSuccess('Record permanently deleted.');
      } else {
        await api.put(`/clinics/records/trash/${target.id}/${target.recordType}`);
        showSuccess('Record archived. Find it under the "Inactive" filter to restore it.', 6000);
      }
      setRecordToDelete(null);
      loadData(true);
    } catch (err) {
      const { message } = handleAPIError(err);
      setError(message);
    } finally {
      setDeleteLoading(false);
    }
  };
  const handleRegistrationNumberChange = (e) => {
    let value = e.target.value.replace(/[^0-9-]/g, '');
    const digitsOnly = value.replace(/-/g, '').substring(0, 10);
    let formatted = digitsOnly.length <= 6 ? digitsOnly : digitsOnly.substring(0, 6) + '-' + digitsOnly.substring(6);

    setFormData(prev => ({ ...prev, pet_registration_input: formatted }));

    const fullRegistrationNumber = 'PET-' + formatted;

    if (formatted.length >= 7) {
      const matchingPet = pets.find(p =>
        (p.registration_number || '').trim().toUpperCase() === fullRegistrationNumber.trim().toUpperCase()
      );

      if (matchingPet) {
        if (formData.record_type === 'sterilization' && hasSterilizationRecord(matchingPet)) {
          setError(
            <div>
              <strong>Sterilization already recorded</strong><br />
              <small>This pet was sterilized on {new Date(matchingPet.sterilization_date).toLocaleDateString()}
                {matchingPet.sterilized_by && <> by {matchingPet.sterilized_by}</>}
              </small>
            </div>
          );
          setFormData(prev => ({ ...prev, pet_id: '', weight: '', procedure_type: '' }));
          return;
        }
        const currentPet = pets.find(p => p.id === parseInt(formData.pet_id));
const speciesChanged = currentPet && currentPet.species !== matchingPet.species;

setFormData(prev => ({
  ...prev,
  pet_id: matchingPet.id.toString(),
  weight: matchingPet.weight || '',
  procedure_type: formData.record_type === 'sterilization'
    ? (matchingPet.gender === 'female' ? 'spay' : 'neuter')
    : prev.procedure_type,
  ...(speciesChanged && {
    vaccination_type_id: '',
    _inventory_vaccine_id: '',
    deworming_type_id: '',
    _inventory_dewormer_id: '',
  })
}));

if (speciesChanged) {
  setSelectedVaccineBatch(null);
  setSelectedDewormingBatch(null);
  setVaccineBatches({});
  setDewormingBatches({});
  setResolvedVaccinationTypeId('');
  setResolvedDewormingTypeId('');
  setSelectedInventoryVaccineId(null);
  setSelectedInventoryDewormerId(null);
}

setError('');
      } else {
        setFormData(prev => ({ ...prev, pet_id: '', weight: '', procedure_type: formData.record_type === 'sterilization' ? '' : prev.procedure_type }));
      }
    } else {
      setFormData(prev => ({ ...prev, pet_id: '', weight: '' }));
    }
  };

  const handleChange = async (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
    if (error) setError('');
    if (success) setSuccess('');

    if (name === 'vaccination_type_id' && value) {
      setSelectedVaccineBatch(null);
      const matchingItem = inventoryVaccineItems.find(i => String(i.id) === String(value));
      if (matchingItem) {
        setSelectedInventoryVaccineId(matchingItem.id);
        setResolvedVaccinationTypeId(String(matchingItem.id));
        setFormData(prev => ({
          ...prev,
          vaccination_type_id: String(value),
          _inventory_vaccine_id: String(matchingItem.id),
        }));
        const { inventoryAPI } = await import('../../services/api');
        setLoadingBatches(true);
        try {
          const res = await inventoryAPI.getClinicRecordBatchAvailability(matchingItem.id);
          setVaccineBatches(prev => ({ ...prev, [matchingItem.id]: res.data.batches || [] }));
        } catch (err) {
          console.error('Failed to load batches:', err);
        } finally {
          setLoadingBatches(false);
        }
        return;
      }
    }

    if (name === 'deworming_type_id' && value) {
      const matchingItem = inventoryDewormerItems.find(i => String(i.id) === String(value));
      if (matchingItem) {
        setSelectedInventoryDewormerId(matchingItem.id);
        setSelectedDewormingBatch(null);
        setResolvedDewormingTypeId(String(matchingItem.id));
        setFormData(prev => ({
          ...prev,
          deworming_type_id: String(value),
          _inventory_dewormer_id: String(matchingItem.id),
        }));
        const { inventoryAPI } = await import('../../services/api');
        setLoadingBatches(true);
        try {
          const res = await inventoryAPI.getClinicRecordBatchAvailability(matchingItem.id);
          setDewormingBatches(prev => ({ ...prev, [matchingItem.id]: res.data.batches || [] }));
        } catch (err) {
          console.error('Failed to load dewormer batches:', err);
        } finally {
          setLoadingBatches(false);
        }
        return;
      }
    }
  };

  const handleRecordTypeSelect = async (type) => {
    setFormData(prev => ({ ...prev, record_type: type }));
    setSelectedVaccineBatch(null);
    setSelectedMicrochipBatch(null);
    if (type === 'microchip') {
      setLoadingBatches(true);
      try {
        const mcRes = await api.get('/clinic/inventory');
        const allItems = mcRes.data.inventory || [];
        const mcItem = allItems.find(i => i.item_type === 'microchip');
        if (mcItem) {
          const { inventoryAPI } = await import('../../services/api');
          const batchRes = await inventoryAPI.getClinicRecordBatchAvailability(mcItem.id);
          setMicrochipBatches(batchRes.data.batches || []);
        }
      } catch (err) {
        console.error('Failed to load microchip batches:', err);
      } finally {
        setLoadingBatches(false);
      }
    }
  };

  const getSelectedPet = () => pets.find(p => p.id === parseInt(formData.pet_id));

  const getFilteredTypes = () => {
    const selectedPet = getSelectedPet();
    if (!selectedPet) return [];
    if (formData.record_type === 'vaccination') {
      return inventoryVaccineItems.filter(item =>
        !item.species || item.species === 'all' || item.species === 'both' ||
        item.species === selectedPet.species
      );
    } else if (formData.record_type === 'deworming') {
      return inventoryDewormerItems.filter(item =>
        !item.species || item.species === 'all' || item.species === 'both' ||
        item.species === selectedPet.species
      );
    }
    return [];
  };

    const handleSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current) return;     // block double submit
    setError('');

    const isEdit = modalMode === 'edit' && editingRecord;
    const type = isEdit ? editingRecord.recordType : formData.record_type;

    // ── Validation (modal stays open) ──
    if (!isEdit && !formData.pet_id) {
      setError('Pet registration number not found. Please enter a valid registration number.');
      return;
    }
    if (!isEdit) {
      const w = parseFloat(formData.weight);
      if (!formData.weight || isNaN(w) || w <= 0 || w > 200) {
        setError('Please enter the pet\'s weight (0.01–200 kg).');
        return;
      }
    }
    if (type === 'vaccination' && !validateDueDate(formData.vaccination_date, formData.vaccination_next_due_date, 'Vaccination')) return;
    if (type === 'deworming' && !validateDueDate(formData.deworming_date, formData.deworming_next_due_date, 'Deworming')) return;

    let procedureType = '';
    if (!isEdit && type === 'sterilization') {
      const selectedPet = getSelectedPet();
      procedureType = selectedPet ? (selectedPet.gender === 'female' ? 'spay' : 'neuter') : '';
      if (!procedureType) { setError('Please select a valid pet first.'); return; }
      if (!isEdit && hasSterilizationRecord(selectedPet)) { setError('This pet already has a sterilization record.'); return; }
    }

    // ── Lock + close modal immediately ──
    submittingRef.current = true;
    setFormLoading(true);
    setShowModal(false);

    try {
      const { inventoryAPI } = await import('../../services/api');
      let message = '';

      if (isEdit) {
        let payload = {};
        if (type === 'vaccination') {
          payload = { clinic_item_id: resolvedVaccinationTypeId || null, clinic_batch_id: selectedVaccineBatch || null, vaccination_date: formData.vaccination_date, next_due_date: formData.vaccination_next_due_date || null, veterinarian_name: formData.veterinarian_name || null, weight: formData.weight ? parseFloat(formData.weight) : null, notes: formData.notes || null };
          if (selectedVaccineBatch) {
            try { await inventoryAPI.deductClinicBatchStock(selectedVaccineBatch, { quantity: 1 }); }
            catch (err) { console.error('Failed to deduct clinic vaccine batch on edit:', err); }
          }
        } else if (type === 'deworming') {
          payload = { clinic_item_id: resolvedDewormingTypeId || null, batch_id: selectedDewormingBatch || null, deworming_date: formData.deworming_date, next_due_date: formData.deworming_next_due_date || null, dosage: formData.dosage || null, veterinarian_name: formData.veterinarian_name || null, weight: formData.weight ? parseFloat(formData.weight) : null, notes: formData.notes || null };
          if (selectedDewormingBatch) {
            try { await inventoryAPI.deductClinicBatchStock(selectedDewormingBatch, { quantity: 1 }); }
            catch (err) { console.error('Failed to deduct clinic dewormer batch on edit:', err); }
          }
        } else if (type === 'sterilization') {
          payload = { sterilization_date: formData.sterilization_date, veterinarian_name: formData.veterinarian_name || null, weight: formData.weight ? parseFloat(formData.weight) : null };
        } else if (type === 'microchip') {
          payload = { implant_date: formData.implant_date, implant_site: formData.implant_site || null, microchip_brand: formData.microchip_brand || null, veterinarian_name: formData.veterinarian_name || null, weight: formData.weight ? parseFloat(formData.weight) : null, notes: formData.notes || null };
        }
        await (type === 'microchip' ? microchipAPI.update(editingRecord.id, payload) : clinicAPI.updateRecord(editingRecord.id, type, payload));
        message = 'Record updated successfully!';
      } else if (type === 'vaccination') {
        const response = await vaccinationAPI.create({
          pet_id: parseInt(formData.pet_id),
          vaccination_type_id: null,
          clinic_item_id: resolvedVaccinationTypeId || null,
          clinic_batch_id: selectedVaccineBatch || null,
          vaccination_date: formData.vaccination_date,
          next_due_date: formData.vaccination_next_due_date || null,
          veterinarian_name: formData.veterinarian_name || null,
          weight: formData.weight ? parseFloat(formData.weight) : null,
          notes: formData.notes || null,
          administered_by: user.id
        });
        if (selectedVaccineBatch) {
          try { await inventoryAPI.deductClinicBatchStock(selectedVaccineBatch, { quantity: 1 }); }
          catch (err) { console.error('Failed to deduct clinic vaccine batch:', err); }
        }
        message = response.data.message || 'Vaccination record added successfully!';
      } else if (type === 'deworming') {
        const response = await dewormingAPI.create({
          pet_id: parseInt(formData.pet_id),
          deworming_type_id: null,
          clinic_item_id: resolvedDewormingTypeId || null,
          batch_id: selectedDewormingBatch || null,
          deworming_date: formData.deworming_date,
          next_due_date: formData.deworming_next_due_date || null,
          veterinarian_name: formData.veterinarian_name || null,
          weight: formData.weight ? parseFloat(formData.weight) : null,
          dosage: formData.dosage || null,
          notes: formData.notes || null,
          administered_by: user.id
        });
        message = response.data.message || 'Deworming record added successfully!';
      } else if (type === 'sterilization') {
        const response = await sterilizationAPI.create({
          pet_id: parseInt(formData.pet_id),
          procedure_type: procedureType,
          sterilization_date: formData.sterilization_date,
          veterinarian_name: formData.veterinarian_name || null,
          weight: formData.weight ? parseFloat(formData.weight) : null,
          administered_by: user.id
        });
        message = response.data.message || 'Sterilization record added successfully!';
      } else if (type === 'microchip') {
        const response = await microchipAPI.create({
          pet_id: parseInt(formData.pet_id),
          microchip_number: formData.microchip_number,
          implant_date: formData.implant_date,
          implant_site: formData.implant_site || null,
          microchip_brand: formData.microchip_brand || null,
          veterinarian_name: formData.veterinarian_name || null,
          weight: formData.weight ? parseFloat(formData.weight) : null,
          notes: formData.notes || null,
          administered_by: user.id,
          clinic_batch_id: selectedMicrochipBatch || null
        });
        if (selectedMicrochipBatch) {
          try { await inventoryAPI.deductClinicBatchStock(selectedMicrochipBatch, { quantity: 1 }); }
          catch (err) { console.error('Failed to deduct clinic microchip batch:', err); }
        }
        message = response.data.message || 'Microchip record added successfully!';
      }

      showSuccess(message);
      handleCloseModal();                  // reset form state only after success
      loadData(true);
    } catch (err) {
      const { message, data } = handleAPIError(err);
      if (data && data.details) {
        setError(
          <div>
            <strong>{message}</strong><br />
            <small>
              Last record: {new Date(data.details.last_vaccination_date || data.details.last_deworming_date || data.details.sterilization_date).toLocaleDateString()}
              {data.details.next_due_date && (<><br />Next due: {new Date(data.details.next_due_date).toLocaleDateString()} ({data.details.days_until_due} days remaining)</>)}
            </small>
          </div>
        );
      } else {
        setError(message);
      }
      setShowModal(true);                  // reopen with the form data intact
    } finally {
      submittingRef.current = false;
      setFormLoading(false);
    }
  };

  // ── Record status helpers ──
  const isInactive = (r) => (r.record_status ? ['missed', 'archived'].includes(r.record_status) : !!r.deleted_at);

  const getInactiveLabel = (r) => {
    if (!r) return null;
    if (r.record_status === 'missed') {
      return `Missed · was due ${new Date(r.next_due_date).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}`;
    }
    if (r.record_status === 'archived' || r.deleted_at) return 'Archived';
    return null;
  };

  const ordinal = (n) => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };

  const RECORD_TYPE_META = {
    vaccination:   ['fa-syringe',   '#ffc107', 'Vaccination'],
    deworming:     ['fa-pills',     '#17a2b8', 'Deworming'],
    sterilization: ['fa-cut',       '#28a745', 'Sterilization'],
    microchip:     ['fa-microchip', '#4361ee', 'Microchip'],
  };

  // Finds an active record that blocks restoring an archived one
  // (same pet + same vaccine/dewormer + same date)
  const findRestoreConflict = (rec) => {
    if (!rec || !(rec.record_status === 'archived' || rec.deleted_at)) return null;
    const isVac = rec.recordType === 'vaccination';
    if (!isVac && rec.recordType !== 'deworming') return null;
    const list = isVac ? vaccinations : dewormings;
    const dateKey = isVac ? 'vaccination_date' : 'deworming_date';
    const itemKeys = isVac ? ['clinic_item_id', 'inventory_id', 'vaccination_type_id'] : ['clinic_item_id', 'deworming_type_id'];
    const itemKey = itemKeys.find(k => rec[k]);
    const day = (v) => String(v || '').slice(0, 10);
    return list.find(r =>
      r.id !== rec.id &&
      String(r.pet_id) === String(rec.pet_id) &&
      !r.deleted_at && r.record_status !== 'archived' &&
      day(r[dateKey]) === day(rec[dateKey]) &&
      (itemKey ? String(r[itemKey]) === String(rec[itemKey]) : true)
    ) || null;
  };

  // Which session this new record will be (archived records don't count)
  const getSessionNumber = () => {
    if (modalMode !== 'create' || !formData.pet_id) return 1;
    let list = [], itemId = '';
    if (formData.record_type === 'vaccination') { list = vaccinations; itemId = formData.vaccination_type_id; }
    else if (formData.record_type === 'deworming') { list = dewormings; itemId = formData.deworming_type_id; }
    if (!itemId) return 1;
    return list.filter(r =>
      String(r.pet_id) === String(formData.pet_id) &&
      String(r.clinic_item_id) === String(itemId) &&
      r.record_status !== 'archived' && !r.deleted_at
    ).length + 1;
  };

  const getFilteredRecords = (records) => records.filter(record => {
    const petSpecies = record.species || record.pet_species;
    const matchesSpecies = filterSpecies === 'all' || petSpecies === filterSpecies;
    const normalizedSearch = searchTerm.trim().toUpperCase();
    const normalizedRegNum = (record.registration_number || '').trim().toUpperCase();
    const petName = (record.pet_name || '').toLowerCase();
    const vetName = (record.veterinarian_name || '').toLowerCase();
    const searchLower = searchTerm.toLowerCase();

    const isFullRegNumber = normalizedSearch.startsWith('PET-') && normalizedSearch.length >= 8;
    const matchesSearch = searchTerm === ''
      ? true
      : isFullRegNumber
        ? normalizedRegNum === normalizedSearch
        : petName.includes(searchLower) || normalizedRegNum.includes(normalizedSearch) || vetName.includes(searchLower);

    const matchesOwnership = isFullRegNumber && normalizedRegNum === normalizedSearch
      ? true
      : record.is_mine == 1;

    const matchesStatus = filterStatus === 'inactive' ? isInactive(record) : !isInactive(record);

    return matchesSpecies && matchesSearch && matchesOwnership && matchesStatus;
  });

  const filteredVaccinations = getFilteredRecords(vaccinations);
  const filteredDewormings = getFilteredRecords(dewormings);
  const filteredSterilizations = getFilteredRecords(sterilizations);
  const filteredMicrochips = microchips.filter(record => {
    const petSpecies = record.species || record.pet_species;
    const matchesSpecies = filterSpecies === 'all' || petSpecies === filterSpecies;
    const normalizedSearch = searchTerm.trim().toUpperCase();
    const normalizedRegNum = (record.registration_number || '').trim().toUpperCase();
    const petName = (record.pet_name || '').toLowerCase();
    const vetName = (record.veterinarian_name || '').toLowerCase();
    const searchLower = searchTerm.toLowerCase();
    const isFullRegNumber = normalizedSearch.startsWith('PET-') && normalizedSearch.length >= 8;
    const matchesSearch = searchTerm === ''
      ? true
      : isFullRegNumber
        ? normalizedRegNum === normalizedSearch
        : petName.includes(searchLower) || normalizedRegNum.includes(normalizedSearch) || vetName.includes(searchLower);
    const matchesOwnership = searchTerm === '' ? true : (isFullRegNumber && normalizedRegNum === normalizedSearch ? true : record.is_mine == 1);
    const matchesStatus = filterStatus === 'inactive' ? isInactive(record) : !isInactive(record);
    return matchesSpecies && matchesSearch && matchesOwnership && matchesStatus;
  });

  const allRecords = [
    ...filteredVaccinations.map(v => ({ ...v, recordType: 'vaccination', sortDate: new Date(v.vaccination_date) })),
    ...filteredDewormings.map(d => ({ ...d, recordType: 'deworming', sortDate: new Date(d.deworming_date) })),
    ...filteredSterilizations.map(s => ({ ...s, recordType: 'sterilization', sortDate: new Date(s.sterilization_date) })),
    ...filteredMicrochips.map(m => ({ ...m, recordType: 'microchip', sortDate: new Date(m.implant_date) }))
  ].sort((a, b) => b.sortDate - a.sortDate);

  const getCurrentRecords = () => {
    if (activeTab === 'all') return allRecords;
    if (activeTab === 'vaccination') return filteredVaccinations;
    if (activeTab === 'deworming') return filteredDewormings;
    if (activeTab === 'sterilization') return filteredSterilizations;
    if (activeTab === 'microchip') return filteredMicrochips;
    return [];
  };

  const currentRecords = getCurrentRecords();
  const totalPages = Math.ceil(currentRecords.length / itemsPerPage);
  const startIdx = (currentPage - 1) * itemsPerPage;
  const paginatedRecords = currentRecords.slice(startIdx, startIdx + itemsPerPage);


const getRecordTypeLabel = (type) => ({ vaccination: 'Vaccination', deworming: 'Deworming', sterilization: 'Sterilization', microchip: 'Microchip' }[type] || type);

  const handleRestoreClick = (record, type) => {
    setRestoreDueDate(''); setRestoreReason(''); setRestoreError('');
    setRecordToRestore({ ...record, recordType: type });
    setShowRestoreModal(true);
    setShowDropdown(null);
  };

    const handleRestoreConfirm = async () => {
    if (!recordToRestore || restoreLoading) return;
    const target = recordToRestore;
    if (target.record_status === 'missed' && !restoreDueDate) {
      setRestoreError('Please set a new next due date.');
      return;
    }
    setRestoreLoading(true);
    setRestoreError('');
    try {
      await api.put(`/clinics/records/restore/${target.id}/${target.recordType}`, {
        next_due_date: restoreDueDate || null,
        reason: restoreReason || null,
      });
      setShowRestoreModal(false);
      showSuccess('Record restored and active again.');
      setRecordToRestore(null);
      loadData(true);
    } catch (err) {
      const { message } = handleAPIError(err);
      setRestoreError(message);
    } finally {
      setRestoreLoading(false);
    }
  };

  const renderEllipsisButton = (dropdownKey, record, type) => {
    const isMine = record.is_mine == 1;
    return (
      <td style={{ padding: '1rem', verticalAlign: 'middle', textAlign: 'center' }}>
        <button
          ref={showDropdown === dropdownKey ? dropdownButtonRef : null}
          onClick={(e) => {
            if (showDropdown === dropdownKey) { setShowDropdown(null); return; }
            const rect = e.currentTarget.getBoundingClientRect();
            dropdownButtonRef.current = e.currentTarget;
            setDropdownPos({ top: rect.top / ZOOM + (rect.height / ZOOM) / 2, left: (rect.left / ZOOM) - 185 });
            setShowDropdown(dropdownKey);
          }}
          style={{ background: 'transparent', border: 'none', borderRadius: '50%', padding: '0.5rem', cursor: 'pointer', transition: 'all 0.2s' }}
          onMouseOver={(e) => e.currentTarget.style.background = 'rgba(0,0,0,0.05)'}
          onMouseOut={(e) => e.currentTarget.style.background = 'transparent'}
        >
          <img src="/ellipsis.png" alt="Menu" style={{ width: '20px', height: '20px', objectFit: 'contain' }} />
        </button>
      </td>
    );
  };

    const REC_META = {
      vaccination:   { label: 'Vaccination',   color: '#e0a800', icon: 'fa-syringe',   dateKey: 'vaccination_date' },
      deworming:     { label: 'Deworming',     color: '#0d6efd', icon: 'fa-pills',     dateKey: 'deworming_date' },
      sterilization: { label: 'Sterilization', color: '#198754', icon: 'fa-cut',       dateKey: 'sterilization_date' },
      microchip:     { label: 'Microchip',     color: '#d63384', icon: 'fa-microchip', dateKey: 'implant_date' },
    };
    const recDate = (value) => {
      if (!value) return null;
      const d = new Date(String(value).length <= 10 ? `${value}T00:00:00` : String(value).replace(' ', 'T'));
      return isNaN(d) ? null : d;
    };
    const fmtRecDate = (value) => {
      const d = recDate(value);
      return d ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—';
    };
    const recordTabs = [
      { key: 'all',           label: 'All',           count: allRecords.length },
      { key: 'vaccination',   label: 'Vaccination',   count: filteredVaccinations.length },
      { key: 'deworming',     label: 'Deworming',     count: filteredDewormings.length },
      { key: 'sterilization', label: 'Sterilization', count: filteredSterilizations.length },
      { key: 'microchip',     label: 'Microchip',     count: filteredMicrochips.length },
    ];
    const activeTabInfo = recordTabs.find(t => t.key === activeTab) || recordTabs[0];
    const hasRecordFilters = searchTerm || filterSpecies !== 'all';
    const recPagerNumbers = (() => {
      const pages = [];
      let start = Math.max(1, currentPage - 1);
      const end = Math.min(totalPages, start + 2);
      if (end - start < 2) start = Math.max(1, end - 2);
      for (let i = start; i <= end; i++) pages.push(i);
      return pages;
    })();

    const renderRecordRow = (record, i) => {
      const type = record.recordType || activeTab;
      const meta = REC_META[type] || REC_META.vaccination;
      const date = recDate(record[meta.dateKey]);
      const menuKey = `${type}-${record.id}`;
      const menuOpen = showDropdown === menuKey;
      const ownRecord = record.is_mine == 1;
      const nextDue = recDate(record.next_due_date);
      const overdue = nextDue && nextDue < new Date();
      const inactiveLabel = filterStatus === 'inactive' ? getInactiveLabel(record) : null;

      let detail = null;
      if (type === 'vaccination') detail = record.vaccine_name;
      else if (type === 'deworming') detail = `${record.deworming_name || ''}${record.dosage ? ` · ${record.dosage}` : ''}`;
      else if (type === 'sterilization') detail = record.procedure_type;
      else if (type === 'microchip') detail = <span className="rm-mono">{record.microchip_number}</span>;

      return (
        <tr key={menuKey} className={menuOpen ? 'raised' : ''} style={{ animationDelay: `${i * 0.04}s` }}>
          <td className="mobile-hide">
            <div className="rm-strong">{fmtRecDate(record[meta.dateKey])}</div>
            <div className="rm-muted">{date ? date.toLocaleDateString('en-US', { weekday: 'long' }) : ''}</div>
          </td>
          <td>
            <div className="rm-strong rm-ellipsis" title={record.pet_name}>{record.pet_name}</div>
            <div className="rm-muted rm-mono rm-ellipsis">{record.registration_number}</div>
          </td>
          <td>
            <div className="d-flex align-items-center gap-2" style={{ minWidth: 0 }}>
              <div className="rm-type-ic" style={{ '--c': meta.color }}><i className={`fas ${meta.icon}`} /></div>
              <div style={{ minWidth: 0 }}>
                <div className="rm-strong rm-ellipsis">{detail || meta.label}</div>
                <div className="rm-muted rm-ellipsis">
                  <span style={{ color: meta.color, fontWeight: 700 }}>{meta.label}</span>
                  {nextDue && (type === 'vaccination' || type === 'deworming') && (
                    <> · Next due <span style={{ color: overdue ? '#dc3545' : '#198754', fontWeight: 600 }}>{fmtRecDate(record.next_due_date)}</span></>
                  )}
                </div>
              </div>
            </div>
          </td>
          <td className="mobile-hide">
            <span className={`rm-chip ${ownRecord ? 'clinic' : 'other'}`} title={record.recorded_by || 'City Vet Muntinlupa'}>
              <i className={`fas ${ownRecord ? 'fa-hospital' : 'fa-landmark'}`} />
              <span className="rm-ellipsis" style={{ maxWidth: 150 }}>{record.recorded_by || 'City Vet Muntinlupa'}</span>
            </span>
          </td>
          {filterStatus === 'inactive' && (
            <td className="mobile-hide">
              {inactiveLabel && (
                <span className={`rm-chip ${record.record_status === 'missed' ? 'missed' : 'archived'}`}>
                  <i className={`fas ${record.record_status === 'missed' ? 'fa-clock' : 'fa-archive'}`} />{inactiveLabel}
                </span>
              )}
            </td>
          )}
          <td style={{ textAlign: 'right' }}>
            <div style={{ position: 'relative', display: 'inline-block' }}>
              <button
                type="button"
                className={`rm-icon-btn${menuOpen ? ' on' : ''}`}
                onClick={() => setShowDropdown(menuOpen ? null : menuKey)}
                aria-label={`Options for ${record.pet_name}`}
                aria-expanded={menuOpen}
              >
                <i className="fas fa-ellipsis-v" />
              </button>
              {menuOpen && (
                <>
                  <div onClick={() => setShowDropdown(null)} style={{ position: 'fixed', inset: 0, zIndex: 1049 }} />
                  <div className="rm-menu" role="menu">
                    <button type="button" role="menuitem" className="rm-menu-item" onClick={() => { setShowDropdown(null); handleViewRecord(record, type); }}>
                      <i className="fas fa-eye" />View details
                    </button>
                    {ownRecord && filterStatus !== 'inactive' && (
                      <>
                        <button type="button" role="menuitem" className="rm-menu-item" onClick={() => { setShowDropdown(null); handleOpenEditModal(record, type); }}>
                          <i className="fas fa-pen" />Edit record
                        </button>
                        <div className="rm-menu-sep" />
                        <button type="button" role="menuitem" className="rm-menu-item danger" onClick={() => { setShowDropdown(null); handleDeleteClick(record, type); }}>
                          <i className="fas fa-archive" />Archive record
                        </button>
                      </>
                    )}
                    {ownRecord && filterStatus === 'inactive' && (
                      <button type="button" role="menuitem" className="rm-menu-item success" onClick={() => { setShowDropdown(null); handleRestoreClick(record, type); }}>
                        <i className="fas fa-undo" />Restore record
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </td>
        </tr>
      );
    };

    return (
      <>
        <style>{styles}</style>
        {success && (
          <div className="rm-toast" role="status">
            <div className="ic"><i className="fas fa-check" /></div>
            <div className="flex-grow-1">
              <div className="t">Success</div>
              <div className="d">{success}</div>
            </div>
            <button type="button" className="rm-toast-close" onClick={() => setSuccess('')} aria-label="Close">
              <i className="fas fa-times" />
            </button>
          </div>
        )}
        <Container fluid className="py-4 clinic-records-page" style={{ backgroundColor: '#ffffff', minHeight: '100vh' }}>

          {/* Header */}
          <div className="mb-4 rm-anim">
            <h2 className="rm-title">My Clinic Records</h2>
            <p className="rm-sub">Vaccination, deworming, sterilization and microchip records added by your clinic.</p>
          </div>

          {error && (
            <Alert variant="danger" dismissible onClose={() => setError('')} style={{ borderRadius: '12px' }}>
              <i className="fas fa-exclamation-triangle me-2"></i>
              {error}
            </Alert>
          )}
        {/* Stats Cards */}
        <Row className="g-3 mb-4">
          {[
            { label: 'Vaccination', count: vaccinations.filter(r => r.is_mine == 1 && !isInactive(r)).length, icon: '/vaccine.png', faIcon: 'fas fa-syringe', accent: '#ffc107', accentAlpha: 'rgba(255,193,7,0.12)', description: 'Vaccination Records', delay: '0.1s' },
            { label: 'Deworming', count: dewormings.filter(r => r.is_mine == 1 && !isInactive(r)).length, icon: '/deworm.png', faIcon: 'fas fa-pills', accent: '#17a2b8', accentAlpha: 'rgba(23,162,184,0.12)', description: 'Deworming Records', delay: '0.2s' },
            { label: 'Sterilization', count: sterilizations.filter(r => r.is_mine == 1 && !isInactive(r)).length, icon: '/sterilization.png', faIcon: 'fas fa-cut', accent: '#28a745', accentAlpha: 'rgba(40,167,69,0.12)', description: 'Sterilization Records', delay: '0.3s' },
            { label: 'Microchip', count: microchips.filter(r => r.is_mine == 1 && !isInactive(r)).length, icon: '/microchip.png', faIcon: 'fas fa-microchip', accent: '#4361ee', accentAlpha: 'rgba(67,97,238,0.12)', description: 'Microchip Records', delay: '0.4s' },
          ].map(({ label, count, icon, faIcon, accent, accentAlpha, description, delay }, i) => {
            const [displayCount, setDisplayCount] = React.useState(0);
            const [hasAnimated, setHasAnimated] = React.useState(false);
            React.useEffect(() => {
              if (loading || hasAnimated || count === 0) return;
              setHasAnimated(true);
              const steps = 40, duration = 1200;
              const increment = count / steps;
              let step = 0;
              const timer = setInterval(() => {
                step++;
                setDisplayCount(step >= steps ? count : Math.round(increment * step));
                if (step >= steps) clearInterval(timer);
              }, duration / steps);
              return () => clearInterval(timer);
            }, [loading, count]);

            return (
            <Col xs={6} lg={3} key={i} style={{ animation: `dropDown 0.4s ease-out ${delay} backwards` }}>
              <Card
                className="border-0 h-100"
                style={{ borderRadius: '16px', background: '#ffffff', border: '1px solid #f0f0f0', boxShadow: '0 1px 4px rgba(0,0,0,0.06)', transition: 'all 0.25s ease', cursor: 'default', overflow: 'hidden' }}
                onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-4px)'; e.currentTarget.style.boxShadow = `0 8px 24px ${accentAlpha}`; e.currentTarget.style.borderColor = accent; }}
                onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 1px 4px rgba(0,0,0,0.06)'; e.currentTarget.style.borderColor = '#f0f0f0'; }}
              >
                <div style={{ height: '3px', background: accent, borderRadius: '16px 16px 0 0' }} />
                <Card.Body style={{ padding: '1.5rem', background: 'transparent' }}>
                  <div className="d-flex align-items-center justify-content-between">
                    <div>
                      <p className="rec-stat-label" style={{ fontSize: '0.75rem', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#999999', marginBottom: '0.5rem' }}>{label}</p>
                      <h2 className="rec-stat-number" style={{ fontSize: '2.75rem', fontWeight: '700', color: '#111111', lineHeight: 1, marginBottom: '0.75rem', fontVariantNumeric: 'tabular-nums', minWidth: '3ch' }}>
                        {loading ? (
                          <span style={{ display: 'inline-block', width: '3ch', height: '1em', borderRadius: '6px', background: '#f0f0f0', animation: 'shimmer 1.4s ease-in-out infinite', verticalAlign: 'middle' }} />
                        ) : displayCount}
                      </h2>
                      <div className="rec-stat-desc" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: accent }} />
                        <span style={{ fontSize: '0.75rem', color: '#aaaaaa', fontWeight: '500' }}>{description}</span>
                      </div>
                    </div>
                    <div className="rec-stat-icon" style={{ width: '56px', height: '56px', borderRadius: '14px', background: accentAlpha, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <img src={icon} alt={label} style={{ width: '32px', height: '32px', objectFit: 'contain' }} onError={e => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'block'; }} />
                      <i className={faIcon} style={{ fontSize: '1.4rem', color: accent, display: 'none' }} />
                    </div>
                  </div>
                </Card.Body>
              </Card>
            </Col>
            );
          })}
        </Row>

          {/* Records */}
          <div className="rm-panel rm-anim" style={{ '--d': '0.18s', overflow: 'visible' }}>
            {/* Header */}
            <div className="rm-toolbar">
              <div className="rm-tabs" role="tablist">
                {recordTabs.map(t => (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === t.key}
                    className={`rm-tab${activeTab === t.key ? ' on' : ''}`}
                    onClick={() => { setActiveTab(t.key); setShowDropdown(null); }}
                  >
                    {t.key !== 'all' && <i className={`fas ${REC_META[t.key].icon}`} style={{ color: activeTab === t.key ? REC_META[t.key].color : undefined }} />}
                    {t.label}
                    <span className="count">{t.count}</span>
                  </button>
                ))}
              </div>
              <button type="button" className="rm-btn primary rec-add-btn" onClick={handleOpenModal}>
                <i className="fas fa-plus" /><span>Add record</span>
              </button>
            </div>

            {/* Filters */}
            <div className="rm-filters">
              <div className="rm-search">
                <i className="fas fa-search" />
                <input
                  className="rm-input"
                  placeholder="Search by pet name, reg. number, or veterinarian..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  aria-label="Search records"
                />
                {searchTerm && (
                  <button type="button" className="rm-clear" onClick={() => setSearchTerm('')} aria-label="Clear search">
                    <i className="fas fa-times" />
                  </button>
                )}
              </div>
              <div className="rm-select">
                <i className="fas fa-paw" />
                <select className="rm-input" value={filterSpecies} onChange={(e) => setFilterSpecies(e.target.value)} aria-label="Species">
                  <option value="all">All species</option>
                  <option value="dog">Dogs</option>
                  <option value="cat">Cats</option>
                </select>
              </div>
              <div className="rm-seg" role="group" aria-label="Record status">
                {[['active', 'Active'], ['inactive', 'Inactive']].map(([v, l]) => (
                  <button key={v} type="button" className={`${filterStatus === v ? 'on' : ''} ${v}`} onClick={() => { setFilterStatus(v); setCurrentPage(1); setShowDropdown(null); }} aria-pressed={filterStatus === v}>{l}</button>
                ))}
              </div>
            </div>

            {/* Table */}
            <div className="mobile-card-body" style={{ padding: '0 1.25rem 0.5rem' }}>
              {loading ? (
                <div style={{ padding: '0.5rem 0 1rem' }}>
                  {Array.from({ length: 6 }, (_, i) => (
                    <div key={i} className="d-flex align-items-center gap-3" style={{ padding: '0.85rem 0', borderBottom: '1px solid #f3f4f6', opacity: 1 - i * 0.12 }}>
                      <div className="skeleton" style={{ width: 90, height: 13 }} />
                      <div className="flex-grow-1">
                        <div className="skeleton mb-2" style={{ width: '30%', height: 13 }} />
                        <div className="skeleton" style={{ width: '20%', height: 10 }} />
                      </div>
                      <div className="skeleton" style={{ width: 160, height: 24, borderRadius: 999 }} />
                    </div>
                  ))}
                </div>
              ) : currentRecords.length === 0 ? (
                <div className="rm-empty">
                  <div className="ic"><i className={`fas ${filterStatus === 'inactive' ? 'fa-archive' : 'fa-clipboard-list'}`} /></div>
                  <h6>{filterStatus === 'inactive' ? 'No inactive records' : 'No records found'}</h6>
                  <p>{hasRecordFilters ? 'Try changing or clearing the filters.' : filterStatus === 'inactive' ? 'Archived and missed records will show here.' : 'Search a pet by its registration number to add a record.'}</p>
                  {hasRecordFilters ? (
                    <button type="button" className="rm-btn ghost" onClick={() => { setSearchTerm(''); setFilterSpecies('all'); }}>
                      <i className="fas fa-undo" />Clear filters
                    </button>
                  ) : filterStatus !== 'inactive' && (
                    <button type="button" className="rm-btn primary" onClick={handleOpenModal}>
                      <i className="fas fa-plus" />Add record
                    </button>
                  )}
                </div>
              ) : (
                <div className="table-responsive" style={{ overflow: 'visible' }}>
                  <table className="rm-table mobile-table-wrap">
                    <thead>
                      <tr>
                        <th className="mobile-hide" style={{ width: '15%' }}>Date</th>
                        <th style={{ width: '20%' }}>Pet</th>
                        <th style={{ width: filterStatus === 'inactive' ? '27%' : '37%' }}>Record</th>
                        <th className="mobile-hide" style={{ width: '22%' }}>Recorded by</th>
                        {filterStatus === 'inactive' && <th className="mobile-hide" style={{ width: '16%' }}>Status</th>}
                        <th style={{ width: '6%' }} aria-label="Actions" />
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedRecords.map((record, i) => renderRecordRow(record, i))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Pagination */}
            {currentRecords.length > itemsPerPage && (
              <div className="rm-foot mobile-pagination">
                <span className="rm-muted page-info" style={{ fontSize: '0.84rem' }}>
                  Showing <strong style={{ color: '#1f2328' }}>{startIdx + 1}–{Math.min(endIdx, currentRecords.length)}</strong> of {currentRecords.length}
                </span>
                <div className="d-flex align-items-center gap-1">
                  <button type="button" className="rm-page nav page-btn" onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))} disabled={currentPage === 1} aria-label="Previous page">
                    <i className="fas fa-chevron-left" />
                  </button>
                  {recPagerNumbers.map(n => (
                    <button key={n} type="button" className={`rm-page page-btn${n === currentPage ? ' on' : ''}`} onClick={() => setCurrentPage(n)} aria-current={n === currentPage ? 'page' : undefined}>{n}</button>
                  ))}
                  <button type="button" className="rm-page nav page-btn" onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))} disabled={currentPage === totalPages} aria-label="Next page">
                    <i className="fas fa-chevron-right" />
                  </button>
                </div>
              </div>
            )}
          </div>

        {/* Add Record Modal */}
        <Modal show={showModal} onHide={handleCloseModal} dialogClassName="rx-modal" className="rx-zoom-modal" scrollable>
          {(() => {
            const [hIcon, hColor] = RECORD_TYPE_META[formData.record_type] || ['fa-notes-medical', '#e0a800'];
            return (
              <Modal.Header closeButton className="rx-head" style={{ '--c': hColor }}>
                <div className="rx-head-main">
                  <div className="rx-head-ic"><i className={`fas ${modalMode === 'edit' ? 'fa-pen' : hIcon}`} /></div>
                  <div style={{ minWidth: 0 }}>
                    <div className="rx-kicker">{modalMode === 'edit' ? 'Edit record' : 'New record'}</div>
                    <Modal.Title as="h5" className="rx-title">
                      {modalMode === 'edit' ? `Edit ${getRecordTypeLabel(formData.record_type)} record` : (formData.record_type ? `Add ${getRecordTypeLabel(formData.record_type).toLowerCase()} record` : 'Add a record')}
                    </Modal.Title>
                    <div className="rx-head-sub">Fields marked <span className="text-danger">*</span> are required.</div>
                  </div>
                </div>
              </Modal.Header>
            );
          })()}
          <Form onSubmit={handleSubmit} style={{ display: 'contents' }}>
            <Modal.Body className="rx-body">
              {error && <div className="rx-alert danger"><i className="fas fa-exclamation-triangle" /><span>{error}</span></div>}

              {/* Record Type Selection — hidden in edit mode */}
              
              {modalMode !== 'edit' && (
                <div className="rx-section">
                  <div className="rx-section-title"><i className="fas fa-tag" />Record type <span className="text-danger">*</span></div>
                  <div className="rx-types">
                    {[
                      { v: 'vaccination', img: '/vaccine.png' },
                      { v: 'deworming', img: '/deworm.png' },
                      { v: 'sterilization', img: '/sterilization.png' },
                      { v: 'microchip', img: '/microchip.png' },
                    ].map(t => {
                      const [ic, color, label] = RECORD_TYPE_META[t.v];
                      const on = formData.record_type === t.v;
                      return (
                        <button key={t.v} type="button" className={`rx-type${on ? ' on' : ''}`} style={{ '--c': color }}
                          onClick={() => handleRecordTypeSelect(t.v)} aria-pressed={on}>
                          {on && <i className="fas fa-check-circle rx-type-check" />}
                          <span className="rx-type-ic">
                            <img src={t.img} alt="" onError={(e) => { e.currentTarget.style.display = 'none'; e.currentTarget.nextSibling.style.display = 'inline'; }} />
                            <i className={`fas ${ic}`} style={{ display: 'none' }} />
                          </span>
                          <span className="rx-type-label">{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {formData.record_type && (
                <>
                  {/* Pet Registration */}
                  <Row>
                    <Col md={12}>
                      <Form.Group className="mb-3">
                        <Form.Label style={{ fontWeight: '600', color: '#333333' }}>Pet Registration Number <span style={{ color: '#dc3545' }}>*</span></Form.Label>
                        <InputGroup>
                          <InputGroup.Text style={{ fontFamily: 'monospace', fontSize: '1.1rem', fontWeight: 'bold', backgroundColor: '#e9ecef', border: '2px solid #ced4da' }}>PET-</InputGroup.Text>
                          <Form.Control type="text" value={formData.pet_registration_input} onChange={handleRegistrationNumberChange} placeholder="202510-0001" required maxLength={11} readOnly={false} style={{ fontFamily: 'monospace', fontSize: '1.1rem', letterSpacing: '0.5px', border: '2px solid #ced4da', borderLeft: 'none', borderRight: 'none', flex: 1, backgroundColor: '#ffffff' }} />
        {(
  <Button
    type="button"
    onClick={() => setShowClinicPetSearchModal(true)}
            style={{ background: '#4361ee', border: '2px solid #4361ee', color: '#fff', fontWeight: '600', borderRadius: '0 8px 8px 0', padding: '0 1.1rem', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '0.4rem', whiteSpace: 'nowrap' }}
            onMouseOver={e => e.currentTarget.style.background = '#3451d1'}
            onMouseOut={e => e.currentTarget.style.background = '#4361ee'}
          >
            <i className="fas fa-search"></i> Search Pet
          </Button>
        )}
        </InputGroup>
                        <Form.Text className="text-muted">Format: YYYYMM-XXXX (Example: 202510-0001) — or use Search Pet</Form.Text>

        {/* Clinic Pet Search Modal */}
        <Modal show={showClinicPetSearchModal} onHide={() => { setShowClinicPetSearchModal(false); setClinicPetSearchTerm(''); }} centered dialogClassName="rx-small wide" className="rx-zoom-modal" style={{ zIndex: 1065 }}>
          <Modal.Header closeButton className="rx-head" style={{ '--c': '#4361ee' }}>
            <div className="rx-head-main">
              <div className="rx-head-ic"><i className="fas fa-search" /></div>
              <div>
                <Modal.Title as="h5" className="rx-title">Search pet</Modal.Title>
                <div className="rx-head-sub">Find a pet by name, owner, breed or registration no.</div>
              </div>
            </div>
          </Modal.Header>
          <Modal.Body className="rx-body">
            <InputGroup className="mb-3">
              <InputGroup.Text style={{ background: '#f0f4ff', border: '2px solid #4361ee', borderRight: 'none' }}>
                <i className="fas fa-search" style={{ color: '#4361ee' }}></i>
              </InputGroup.Text>
              <Form.Control
                autoFocus
                type="text"
                placeholder="Search by pet name, owner name, or breed..."
                value={clinicPetSearchTerm}
                onChange={e => setClinicPetSearchTerm(e.target.value)}
                style={{ border: '2px solid #4361ee', borderLeft: 'none', fontSize: '0.95rem' }}
              />
              {clinicPetSearchTerm && (
                <Button variant="outline-secondary" onClick={() => setClinicPetSearchTerm('')} style={{ border: '2px solid #4361ee', borderLeft: 'none' }}>
                  <i className="fas fa-times"></i>
                </Button>
              )}
            </InputGroup>
            <div style={{ maxHeight: '340px', overflowY: 'auto' }}>
              {clinicPetSearchTerm.trim() === '' ? (
                <div style={{ textAlign: 'center', padding: '2.5rem 1rem', color: '#bbb' }}>
                  <i className="fas fa-paw" style={{ fontSize: '2.5rem', display: 'block', marginBottom: '0.75rem' }}></i>
                  <div style={{ fontSize: '0.9rem' }}>Start typing to search for a pet</div>
                </div>
              ) : (() => {
                const term = clinicPetSearchTerm.trim().toLowerCase();
                const matches = pets.filter(p =>
                  (p.name && p.name.toLowerCase().includes(term)) ||
                  (p.owner_name && p.owner_name.toLowerCase().includes(term)) ||
                  (p.breed && p.breed.toLowerCase().includes(term)) ||
                  (p.registration_number && p.registration_number.toLowerCase().includes(term))
                );
                if (matches.length === 0) {
                  return (
                    <div style={{ textAlign: 'center', padding: '2rem 1rem', color: '#bbb' }}>
                      <i className="fas fa-search" style={{ fontSize: '2rem', display: 'block', marginBottom: '0.5rem' }}></i>
                      <div style={{ fontSize: '0.88rem' }}>No pets found matching your search</div>
                    </div>
                  );
                }
                return matches.map(p => (
                  <div key={p.id}
                    onClick={() => {
                      const raw = (p.registration_number || '').replace('PET-', '');
                      handleRegistrationNumberChange({ target: { value: raw } });
                      setShowClinicPetSearchModal(false);
                      setClinicPetSearchTerm('');
                    }}
                    style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', padding: '0.85rem 1rem', borderRadius: '10px', border: '1.5px solid #e9ecef', marginBottom: '0.6rem', cursor: 'pointer', background: '#ffffff', transition: 'all 0.18s' }}
                    onMouseOver={e => { e.currentTarget.style.background = '#f0f4ff'; e.currentTarget.style.borderColor = '#4361ee'; }}
                    onMouseOut={e => { e.currentTarget.style.background = '#ffffff'; e.currentTarget.style.borderColor = '#e9ecef'; }}
                  >
                    <div style={{ width: '44px', height: '44px', borderRadius: '10px', background: p.species === 'cat' ? 'rgba(255,193,7,0.15)' : 'rgba(67,97,238,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, overflow: 'hidden' }}>
                      <img
                        src={p.photo_url || (p.species === 'cat' ? '/cat.png' : '/dog.png')}
                        alt={p.species}
                        style={{ width: '36px', height: '36px', objectFit: p.photo_url ? 'cover' : 'contain', borderRadius: p.photo_url ? '8px' : '0' }}
                        onError={e => { e.target.src = p.species === 'cat' ? '/cat.png' : '/dog.png'; }}
                      />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: '700', fontSize: '0.97rem', color: '#222', marginBottom: '0.1rem' }}>
                        {p.name}
                        <span style={{ marginLeft: '0.5rem', fontSize: '0.72rem', fontWeight: '600', padding: '0.1rem 0.5rem', borderRadius: '20px', background: p.species === 'cat' ? 'rgba(255,193,7,0.15)' : 'rgba(67,97,238,0.1)', color: p.species === 'cat' ? '#b8860b' : '#4361ee', textTransform: 'capitalize' }}>{p.species}</span>
                      </div>
                      <div style={{ fontSize: '0.78rem', color: '#888', marginBottom: '0.1rem' }}>
                        <i className="fas fa-user me-1"></i>{p.owner_name || 'Unknown owner'}
                        {p.breed && <> &nbsp;·&nbsp; <i className="fas fa-paw me-1"></i>{p.breed}</>}
                      </div>
                      <div style={{ fontSize: '0.75rem', fontFamily: 'monospace', color: '#4361ee', fontWeight: '600' }}>{p.registration_number}</div>
                    </div>
                    <i className="fas fa-chevron-right" style={{ color: '#ccc', fontSize: '0.8rem' }} />
                  </div>
                ));
              })()}
            </div>
          </Modal.Body>
        </Modal>
                        {formData.pet_registration_input && formData.pet_registration_input.length > 0 && (
  getSelectedPet() ? (
    <Alert variant="success" className="mt-2 mb-0 py-2">
      <i className="fas fa-check-circle me-2"></i>
      <strong>Pet Found:</strong> {getSelectedPet().name}<br />
      <small>Species: <span className="text-capitalize">{getSelectedPet().species}</span> | Breed: {getSelectedPet().breed || 'Mixed'} | Owner: {getSelectedPet().owner_name}</small>
    </Alert>
  ) : formData.pet_registration_input.length >= 7 && (
    <Alert variant="danger" className="mt-2 mb-0 py-2">
      <i className="fas fa-times-circle me-2"></i>Pet registration number not found.
    </Alert>
  )
)}
                      </Form.Group>
                    </Col>
                  </Row>

                  {/* Vaccination Fields */}
                  {formData.record_type === 'vaccination' && (
                    <>
                      <Row>
                        <Col md={12}>
                          <Form.Group className="mb-3">
  <Form.Label style={{ fontWeight: '600', color: '#333333' }}>Vaccination Type <span style={{ color: '#dc3545' }}>*</span></Form.Label>
  <Form.Select name="vaccination_type_id" value={formData.vaccination_type_id} onChange={handleChange} required disabled={!formData.pet_id} style={{ borderRadius: '8px', padding: '0.75rem', border: '2px solid #dee2e6' }}>
  <option value="">Choose vaccine type...</option>
  {getFilteredTypes().map(item => (
    <option key={item.id} value={item.id}>
      {item.item_name} ({!item.species || item.species === 'all' || item.species === 'both' ? 'All pets' : item.species})
    </option>
  ))}
</Form.Select>
  
</Form.Group>
                        </Col>
                      </Row>
                      {/* Batch selection for vaccination */}
                      {formData.vaccination_type_id && (
                        <Row>
                          <Col md={12}>
                            <Form.Group className="mb-3">
                              <Form.Label style={{ fontWeight: '600', color: '#333333' }}>
                              {modalMode === 'edit' ? 'Change Batch (Optional)' : <>Select Batch <span style={{ color: '#dc3545' }}>*</span></>}
                            </Form.Label>
                            {modalMode === 'edit' && !selectedVaccineBatch && (
                              <div style={{ fontSize: '0.82rem', color: '#856404', padding: '0.6rem 0.75rem', background: '#fff9e6', borderRadius: '8px', border: '1px solid #ffc107', marginBottom: '0.6rem' }}>
                                <i className="fas fa-info-circle me-1"></i>
                                No batch currently selected — the original batch may have been deleted or expired. You may optionally select a new batch below, or leave unselected to keep no batch assigned.
                              </div>
                            )}
                            {(() => {
                                const invId = formData._inventory_vaccine_id;
                                const batches = invId ? (vaccineBatches[invId] || []) : [];
                                if (loadingBatches) return <div style={{ fontSize: '0.82rem', color: '#aaa', padding: '0.5rem' }}><i className="fas fa-spinner fa-spin me-1" /> Loading batches...</div>;
                                if (batches.length === 0) return <div style={{ fontSize: '0.82rem', color: '#dc3545', padding: '0.6rem 0.75rem', background: '#fff5f5', borderRadius: '8px', border: '1px solid #f5c6cb' }}><i className="fas fa-exclamation-triangle me-1" /> No available batches.</div>;
                                return (
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                    {batches.map(batch => {
                                      const isExpired = batch.expiration_date && new Date(batch.expiration_date) < new Date();
                                      const isSelected = selectedVaccineBatch === batch.id;
                                      const noStock = batch.available_qty <= 0;
                                      return (
                                        <div key={batch.id} style={{ padding: '0.6rem 0.75rem', borderRadius: '6px', border: isSelected ? '2px solid #ffc107' : '1px solid #dee2e6', background: isSelected ? 'rgba(255,193,7,0.06)' : '#fafafa', opacity: noStock && !isSelected ? 0.5 : 1 }}>
                                          <div className="d-flex align-items-center gap-2">
                                            <Form.Check type="radio" id={`clinic-vac-batch-${batch.id}`} name="clinic_vaccine_batch" checked={isSelected} disabled={noStock || isExpired} onChange={() => setSelectedVaccineBatch(batch.id)} />
                                            <label htmlFor={`clinic-vac-batch-${batch.id}`} style={{ cursor: noStock ? 'not-allowed' : 'pointer', flex: 1, marginBottom: 0 }}>
                                              <span style={{ fontWeight: '700', fontSize: '0.82rem' }}>{batch.batch_no}</span>
                                              {isExpired && <span className="ms-1" style={{ fontSize: '0.68rem', background: '#dc3545', color: '#fff', padding: '0.1rem 0.35rem', borderRadius: '4px' }}>EXPIRED</span>}
                                              <span className="ms-2" style={{ fontSize: '0.75rem', color: noStock ? '#dc3545' : batch.available_qty <= 10 ? '#ffc107' : '#28a745', fontWeight: '600' }}>{batch.available_qty} available</span>
                                              {batch.expiration_date && !isExpired && <span className="ms-1" style={{ fontSize: '0.68rem', color: '#888' }}>· exp {new Date(batch.expiration_date).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}</span>}
                                            </label>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                );
                              })()}
                              <Form.Text className="text-muted mt-1 d-block"><i className="fas fa-info-circle me-1" />1 dose will be deducted from selected batch.</Form.Text>
                            </Form.Group>
                          </Col>
                        </Row>
                      )}

                      <Row>
                        <Col md={6}>
                          <Form.Group className="mb-3">
                            <Form.Label style={{ fontWeight: '600', color: '#333333' }}>Vaccination Date <span style={{ color: '#dc3545' }}>*</span></Form.Label>
                            <Form.Control type="date" name="vaccination_date" value={formData.vaccination_date} onChange={handleChange} max={new Date().toISOString().split('T')[0]} required style={{ borderRadius: '8px', padding: '0.75rem', border: '2px solid #dee2e6' }} />
                          </Form.Group>
                        </Col>
                        <Col md={6}>
                          <Form.Group className="mb-3">
                            <Form.Label style={{ fontWeight: '600', color: '#333333' }}>Next Due Date (Optional)</Form.Label>
                            <Form.Control type="date" name="vaccination_next_due_date" value={formData.vaccination_next_due_date} onChange={handleChange} min={(() => { const d = new Date(formData.vaccination_date); d.setDate(d.getDate() + 1); return d.toISOString().split('T')[0]; })()} style={{ borderRadius: '8px', padding: '0.75rem', border: '2px solid #dee2e6' }} />
                          </Form.Group>
                        </Col>
                      </Row>
                    </>
                  )}

                  {/* Deworming Fields */}
                  {formData.record_type === 'deworming' && (
                    <>
                      <Row>
                        <Col md={12}>
                          <Form.Group className="mb-3">
  <Form.Label style={{ fontWeight: '600', color: '#333333' }}>Deworming Type <span style={{ color: '#dc3545' }}>*</span></Form.Label>
  <Form.Select name="deworming_type_id" value={formData.deworming_type_id} onChange={handleChange} required disabled={!formData.pet_id} style={{ borderRadius: '8px', padding: '0.75rem', border: '2px solid #dee2e6' }}>
  <option value="">Choose deworming type...</option>
  {getFilteredTypes().map(item => (
    <option key={item.id} value={item.id}>
      {item.item_name} ({!item.species || item.species === 'all' || item.species === 'both' ? 'All pets' : item.species})
    </option>
  ))}
</Form.Select>
{modalMode === 'create' && formData.vaccination_type_id && !vaccinationTypes.find(vt => String(vt.id) === String(formData.vaccination_type_id)) && (
  <div style={{ fontSize: '0.78rem', color: '#dc3545', marginTop: '0.3rem' }}>
    ⚠ No matching vaccine type found in system for this inventory item.
  </div>
)}
  
</Form.Group>
                        </Col>
                      </Row>
                      {/* Batch selection for deworming */}
                      {formData.deworming_type_id && (
                        <Row>
                          <Col md={12}>
                            <Form.Group className="mb-3">
                              <Form.Label style={{ fontWeight: '600', color: '#333333' }}>
                              {modalMode === 'edit' ? 'Change Batch (Optional)' : <>Select Batch <span style={{ color: '#dc3545' }}>*</span></>}
                            </Form.Label>
                            {modalMode === 'edit' && !selectedDewormingBatch && (
                              <div style={{ fontSize: '0.82rem', color: '#856404', padding: '0.6rem 0.75rem', background: '#fff9e6', borderRadius: '8px', border: '1px solid #ffc107', marginBottom: '0.6rem' }}>
                                <i className="fas fa-info-circle me-1"></i>
                                No batch currently selected — the original batch may have been deleted or expired. You may optionally select a new batch below, or leave unselected to keep no batch assigned.
                              </div>
                            )}
                            {(() => {
                                const invId = formData._inventory_dewormer_id;
                                const batches = invId ? (dewormingBatches[invId] || []) : [];
                                if (loadingBatches) return <div style={{ fontSize: '0.82rem', color: '#aaa', padding: '0.5rem' }}><i className="fas fa-spinner fa-spin me-1" /> Loading batches...</div>;
                                if (batches.length === 0) return <div style={{ fontSize: '0.82rem', color: '#dc3545', padding: '0.6rem 0.75rem', background: '#fff5f5', borderRadius: '8px', border: '1px solid #f5c6cb' }}><i className="fas fa-exclamation-triangle me-1" /> No available batches.</div>;
                                return (
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                    {batches.map(batch => {
                                      const isExpired = batch.expiration_date && new Date(batch.expiration_date) < new Date();
                                      const isSelected = selectedDewormingBatch === batch.id;
                                      const noStock = batch.available_qty <= 0;
                                      return (
                                        <div key={batch.id} style={{ padding: '0.6rem 0.75rem', borderRadius: '6px', border: isSelected ? '2px solid #17a2b8' : '1px solid #dee2e6', background: isSelected ? 'rgba(23,162,184,0.06)' : '#fafafa', opacity: (noStock || isExpired) && !isSelected ? 0.5 : 1 }}>
                                          <div className="d-flex align-items-center gap-2">
                                            <Form.Check type="radio" id={`clinic-dew-batch-${batch.id}`} name="clinic_dewormer_batch" checked={isSelected} disabled={noStock || isExpired} onChange={() => setSelectedDewormingBatch(batch.id)} />
                                            <label htmlFor={`clinic-dew-batch-${batch.id}`} style={{ cursor: noStock ? 'not-allowed' : 'pointer', flex: 1, marginBottom: 0 }}>
                                              <span style={{ fontWeight: '700', fontSize: '0.82rem' }}>{batch.batch_no}</span>
                                              {isExpired && <span className="ms-1" style={{ fontSize: '0.68rem', background: '#dc3545', color: '#fff', padding: '0.1rem 0.35rem', borderRadius: '4px' }}>EXPIRED</span>}
                                              <span className="ms-2" style={{ fontSize: '0.75rem', color: noStock ? '#dc3545' : batch.available_qty <= 10 ? '#ffc107' : '#28a745', fontWeight: '600' }}>{batch.available_qty} available</span>
                                              {batch.expiration_date && !isExpired && <span className="ms-1" style={{ fontSize: '0.68rem', color: '#888' }}>· exp {new Date(batch.expiration_date).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}</span>}
                                            </label>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                );
                              })()}
                              <Form.Text className="text-muted mt-1 d-block"><i className="fas fa-info-circle me-1" />1 dose will be deducted from selected batch.</Form.Text>
                            </Form.Group>
                          </Col>
                        </Row>
                      )}
                      <Row>
                        <Col md={6}>
                          <Form.Group className="mb-3">
                            <Form.Label style={{ fontWeight: '600', color: '#333333' }}>Deworming Date <span style={{ color: '#dc3545' }}>*</span></Form.Label>
                            <Form.Control type="date" name="deworming_date" value={formData.deworming_date} onChange={handleChange} max={new Date().toISOString().split('T')[0]} required style={{ borderRadius: '8px', padding: '0.75rem', border: '2px solid #dee2e6' }} />
                          </Form.Group>
                        </Col>
                        <Col md={6}>
                          <Form.Group className="mb-3">
                            <Form.Label style={{ fontWeight: '600', color: '#333333' }}>Next Due Date (Optional)</Form.Label>
                            <Form.Control type="date" name="deworming_next_due_date" value={formData.deworming_next_due_date} onChange={handleChange} min={(() => { const d = new Date(formData.deworming_date); d.setDate(d.getDate() + 1); return d.toISOString().split('T')[0]; })()} style={{ borderRadius: '8px', padding: '0.75rem', border: '2px solid #dee2e6' }} />
                          </Form.Group>
                        </Col>
                      </Row>
                      <Row>
                        <Col md={12}>
                          <Form.Group className="mb-3">
                            <Form.Label style={{ fontWeight: '600', color: '#333333' }}>Dosage</Form.Label>
                            <Form.Control type="text" name="dosage" value={formData.dosage} onChange={handleChange} maxLength={20} placeholder="e.g., 10mg" style={{ borderRadius: '8px', padding: '0.75rem', border: '2px solid #dee2e6' }} />
                          </Form.Group>
                        </Col>
                      </Row>
                    </>
                  )}

                  {/* Sterilization Fields */}
                  {formData.record_type === 'sterilization' && (
                    <>
                      <Row>
                        <Col md={12}>
                          <Form.Group className="mb-3">
                            <Form.Label style={{ fontWeight: '600', color: '#333333' }}>Procedure Type <span style={{ color: '#dc3545' }}>*</span></Form.Label>
                            <Form.Control type="text" value={formData.pet_id && getSelectedPet() ? (getSelectedPet().gender === 'female' ? 'Spay (Female)' : 'Neuter (Male)') : 'Select a pet first'} disabled style={{ borderRadius: '8px', padding: '0.75rem', border: '2px solid #dee2e6', backgroundColor: '#f8f9fa', fontWeight: '500' }} />
                            <Form.Text className="text-muted"><i className="fas fa-info-circle me-1"></i>Auto-determined from pet's gender</Form.Text>
                          </Form.Group>
                        </Col>
                      </Row>
                      <Row>
                        <Col md={6}>
                          <Form.Group className="mb-3">
                            <Form.Label style={{ fontWeight: '600', color: '#333333' }}>Sterilization Date <span style={{ color: '#dc3545' }}>*</span></Form.Label>
                            <Form.Control type="date" name="sterilization_date" value={formData.sterilization_date} onChange={handleChange} max={new Date().toISOString().split('T')[0]} required style={{ borderRadius: '8px', padding: '0.75rem', border: '2px solid #dee2e6' }} />
                          </Form.Group>
                        </Col>
                      </Row>
                    </>
                  )}

                  {/* Microchip Fields */}
                  {formData.record_type === 'microchip' && (
                    <>
                      <Row>
                        <Col md={12}>
                          <Form.Group className="mb-3">
                            <Form.Label style={{ fontWeight: '600', color: '#333333' }}>Microchip Number <span style={{ color: '#dc3545' }}>*</span></Form.Label>
                            <Form.Control type="text" name="microchip_number" value={formData.microchip_number} onChange={handleChange} placeholder="e.g., 985112345678901" required maxLength={20} readOnly={false}
style={{ borderRadius: '8px', padding: '0.75rem', border: '2px solid #dee2e6', fontFamily: 'monospace', letterSpacing: '0.5px', backgroundColor: '#ffffff' }} />
                            <Form.Text className="text-muted">15-digit ISO standard microchip number</Form.Text>
                          </Form.Group>
                        </Col>
                      </Row>
                      {/* Batch selection for microchip — create mode only */}
                      {modalMode === 'create' && (
                        <Row>
                          <Col md={12}>
                            <Form.Group className="mb-3">
                              <Form.Label style={{ fontWeight: '600', color: '#333333' }}>
                                Select Batch <span style={{ color: '#dc3545' }}>*</span>
                              </Form.Label>
                              {loadingBatches ? (
                                <div style={{ fontSize: '0.82rem', color: '#aaa', padding: '0.5rem' }}><i className="fas fa-spinner fa-spin me-1" /> Loading batches...</div>
                              ) : microchipBatches.length === 0 ? (
                                <div style={{ fontSize: '0.82rem', color: '#dc3545', padding: '0.6rem 0.75rem', background: '#fff5f5', borderRadius: '8px', border: '1px solid #f5c6cb' }}><i className="fas fa-exclamation-triangle me-1" /> No available microchip batches.</div>
                              ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                  {microchipBatches.map(batch => {
                                    const isExpired = batch.expiration_date && new Date(batch.expiration_date) < new Date();
                                    const isSelected = selectedMicrochipBatch === batch.id;
                                    const noStock = batch.available_qty <= 0;
                                    return (
                                      <div key={batch.id} style={{ padding: '0.6rem 0.75rem', borderRadius: '6px', border: isSelected ? '2px solid #6c757d' : '1px solid #dee2e6', background: isSelected ? 'rgba(108,117,125,0.06)' : '#fafafa', opacity: noStock && !isSelected ? 0.5 : 1 }}>
                                        <div className="d-flex align-items-center gap-2">
                                          <Form.Check type="radio" id={`clinic-mic-batch-${batch.id}`} name="clinic_microchip_batch" checked={isSelected} disabled={noStock} onChange={() => setSelectedMicrochipBatch(batch.id)} />
                                          <label htmlFor={`clinic-mic-batch-${batch.id}`} style={{ cursor: noStock ? 'not-allowed' : 'pointer', flex: 1, marginBottom: 0 }}>
                                            <span style={{ fontWeight: '700', fontSize: '0.82rem' }}>{batch.batch_no}</span>
                                            {isExpired && <span className="ms-1" style={{ fontSize: '0.68rem', background: '#dc3545', color: '#fff', padding: '0.1rem 0.35rem', borderRadius: '4px' }}>EXPIRED</span>}
                                            <span className="ms-2" style={{ fontSize: '0.75rem', color: noStock ? '#dc3545' : batch.available_qty <= 10 ? '#ffc107' : '#28a745', fontWeight: '600' }}>{batch.available_qty} available</span>
                                            {batch.expiration_date && !isExpired && <span className="ms-1" style={{ fontSize: '0.68rem', color: '#888' }}>· exp {new Date(batch.expiration_date).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}</span>}
                                          </label>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                              <Form.Text className="text-muted mt-1 d-block"><i className="fas fa-info-circle me-1" />1 microchip will be deducted from selected batch.</Form.Text>
                            </Form.Group>
                          </Col>
                        </Row>
                      )}

                      <Row>
                        <Col md={6}>
                          <Form.Group className="mb-3">
                            <Form.Label style={{ fontWeight: '600', color: '#333333' }}>Implant Date <span style={{ color: '#dc3545' }}>*</span></Form.Label>
                            <Form.Control type="date" name="implant_date" value={formData.implant_date} onChange={handleChange} max={new Date().toISOString().split('T')[0]} required style={{ borderRadius: '8px', padding: '0.75rem', border: '2px solid #dee2e6' }} />
                          </Form.Group>
                        </Col>
                        <Col md={6}>
                          <Form.Group className="mb-3">
                            <Form.Label style={{ fontWeight: '600', color: '#333333' }}>Implant Site <span style={{ color: '#dc3545' }}>*</span></Form.Label>
                            <Form.Select name="implant_site" value={formData.implant_site} onChange={handleChange} required style={{ borderRadius: '8px', padding: '0.75rem', border: '2px solid #dee2e6' }}>
                              <option value="">Select site...</option>
                              <option value="Left neck">Left neck</option>
                              <option value="Right neck">Right neck</option>
                              <option value="Left shoulder">Left shoulder</option>
                              <option value="Right shoulder">Right shoulder</option>
                              <option value="Between shoulder blades">Between shoulder blades</option>
                            </Form.Select>
                          </Form.Group>
                        </Col>
                      </Row>
                      <Row>
                        <Col md={12}>
                          <Form.Group className="mb-3">
                            <Form.Label style={{ fontWeight: '600', color: '#333333' }}>Microchip Brand <span style={{ color: '#dc3545' }}>*</span></Form.Label>
                            <Form.Control type="text" name="microchip_brand" value={formData.microchip_brand} onChange={handleChange} maxLength={30} placeholder="e.g., Datamars, Trovan, HomeAgain" required style={{ borderRadius: '8px', padding: '0.75rem', border: '2px solid #dee2e6' }} />
                          </Form.Group>
                        </Col>
                      </Row>
                    </>
                  )}

                  {/* Common Fields */}
                  <Row>
                    <Col md={6}>
                      <Form.Group className="mb-3">
                        <Form.Label style={{ fontWeight: '600', color: '#333333' }}>Veterinarian Name <span style={{ color: '#dc3545' }}>*</span></Form.Label>
                        <Form.Control type="text" name="veterinarian_name" value={formData.veterinarian_name} onChange={handleChange} maxLength={50} placeholder="Dr. Juan Dela Cruz" style={{ borderRadius: '8px', padding: '0.75rem', border: '2px solid #dee2e6' }} />
                      </Form.Group>
                    </Col>
                    <Col md={6}>
                      <Form.Group className="mb-3">
                        <Form.Label style={{ fontWeight: '600', color: '#333333' }}>
                          Pet Weight (kg) {modalMode === 'create' && <span style={{ color: '#dc3545' }}>*</span>}
                        </Form.Label>
                        <Form.Control
                          type="number" name="weight" value={formData.weight} onChange={handleChange}
                          placeholder="0.00" step="0.01" min="0.01" max="100" disabled={!formData.pet_id}
                          onKeyDown={e => { if (['e', 'E', '+', '-'].includes(e.key)) e.preventDefault(); }}
                          isInvalid={modalMode === 'create' && formData.weight !== '' && (parseFloat(formData.weight) <= 0 || parseFloat(formData.weight) > 100)}
                          style={{
                            borderRadius: '8px', padding: '0.75rem',
                            border: `2px solid ${modalMode === 'create' && formData.weight !== '' && (parseFloat(formData.weight) <= 0 || parseFloat(formData.weight) > 100) ? '#dc3545' : '#dee2e6'}`
                          }}
                        />
                        {modalMode === 'create' && formData.pet_id && (
                          formData.weight !== '' && (parseFloat(formData.weight) <= 0 || parseFloat(formData.weight) > 200)
                            ? <small style={{ color: '#dc3545', fontSize: '0.78rem' }}><i className="fas fa-exclamation-circle me-1" />Enter a weight between 0.01 and 200 kg.</small>
                            : !formData.weight && <small style={{ color: '#888', fontSize: '0.78rem' }}>Weight is required for every new record.</small>
                        )}
                      </Form.Group>
                    </Col>
                  </Row>

                  {(formData.record_type === 'vaccination' || formData.record_type === 'deworming' || formData.record_type === 'microchip') && (
                    <Row>
                      <Col md={12}>
                        <Form.Group className="mb-3">
                          <Form.Label style={{ fontWeight: '600', color: '#333333' }}>Additional Notes</Form.Label>
                          <Form.Control as="textarea" rows={3} name="notes" value={formData.notes} onChange={handleChange} placeholder="Any additional information..." maxLength={50} style={{ borderRadius: '8px', padding: '0.75rem', border: '2px solid #dee2e6', resize: 'none' }} />
                          <Form.Text className="text-muted">{formData.notes.length}/50 characters</Form.Text>
                        </Form.Group>
                      </Col>
                    </Row>
                  )}
                </>
              )}
            </Modal.Body>
            <Modal.Footer className="rx-foot">
              <button type="button" className="rx-btn ghost" onClick={handleCloseModal} disabled={formLoading}>Cancel</button>
              <Button type="button" onClick={(e) => {
                    e.preventDefault();
                    // Run same validation as handleSubmit but stop before saving
                    if (!formData.record_type) return;
                    if (modalMode === 'create' && !getSelectedPet()) return;
                    if (formData.record_type === 'microchip' && !formData.microchip_number) return;
                    if (formData.record_type === 'microchip' && !formData.implant_site) return;
                    if (formData.record_type === 'microchip' && !formData.microchip_brand) return;
                    if (!formData.veterinarian_name.trim()) return;
                    if (modalMode === 'create' && (!formData.weight || parseFloat(formData.weight) <= 0 || parseFloat(formData.weight) > 200)) return;
                    setPendingSubmitEvent(e);
                    setShowConfirmRecordModal(true);
                  }}               
                  disabled={
                formLoading ||
                !formData.record_type ||
                (modalMode === 'create' && !getSelectedPet()) ||
                // Vaccination
                (formData.record_type === 'vaccination' && !formData.vaccination_type_id) ||
                (formData.record_type === 'vaccination' && modalMode === 'create' && !selectedVaccineBatch) ||
                (formData.record_type === 'vaccination' && !formData.vaccination_date) ||
                // Deworming
                (formData.record_type === 'deworming' && !formData.deworming_type_id) ||
                (formData.record_type === 'deworming' && modalMode === 'create' && !selectedDewormingBatch) ||
                (formData.record_type === 'deworming' && !formData.deworming_date) ||
                // Sterilization
                (formData.record_type === 'sterilization' && !formData.sterilization_date) ||
                // Microchip — note: implant_site and microchip_brand are required here (marked with * in the form)
                (formData.record_type === 'microchip' && !formData.microchip_number?.trim()) ||
                (formData.record_type === 'microchip' && !formData.implant_site) ||
                (formData.record_type === 'microchip' && !formData.microchip_brand?.trim()) ||
                (formData.record_type === 'microchip' && !formData.implant_date) ||
                (formData.record_type === 'microchip' && modalMode === 'create' && !selectedMicrochipBatch) ||
                // Common
                !formData.veterinarian_name.trim() ||
                (modalMode === 'create' && (!formData.weight || parseFloat(formData.weight) <= 0 || parseFloat(formData.weight) > 200))
              }
               className="rx-btn primary">
                {formLoading ? <><Spinner size="sm" animation="border" />Saving...</> : modalMode === 'edit' ? <><i className="fas fa-arrow-right" />Review changes</> : <><i className="fas fa-arrow-right" />Review record</>}
              </Button>
            </Modal.Footer>
          </Form>
        </Modal>

        {/* View Record Modal */}
        <Modal show={showViewModal} onHide={handleCloseViewModal} dialogClassName="rx-modal" className="rx-zoom-modal" scrollable>
          {selectedRecord && (() => {
            const r = selectedRecord;
            const [icon, color, label] = RECORD_TYPE_META[r.recordType] || RECORD_TYPE_META.vaccination;
            const rawDate = r.recordType === 'vaccination' ? r.vaccination_date : r.recordType === 'deworming' ? r.deworming_date : r.recordType === 'sterilization' ? r.sterilization_date : r.implant_date;
            const fmt = (v) => v ? new Date(String(v).slice(0, 10)).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : '—';
            const overdue = r.next_due_date && new Date(r.next_due_date) < new Date();
            const none = <span className="rx-none">Not specified</span>;
            const info = [
              r.recordType === 'vaccination' && { icon: 'fa-syringe', label: 'Vaccine', value: r.vaccine_name, wide: true },
              r.recordType === 'deworming' && { icon: 'fa-pills', label: 'Dewormer', value: r.deworming_name },
              r.recordType === 'deworming' && r.dosage && { icon: 'fa-prescription-bottle', label: 'Dosage', value: r.dosage },
              r.recordType === 'sterilization' && { icon: 'fa-cut', label: 'Procedure', value: <span className="text-capitalize">{r.procedure_type}</span> },
              r.recordType === 'microchip' && { icon: 'fa-microchip', label: 'Microchip no.', value: <span className="rm-mono" style={{ color: '#4361ee' }}>{r.microchip_number}</span>, wide: true },
              r.recordType === 'microchip' && { icon: 'fa-tag', label: 'Brand', value: r.microchip_brand || none },
              r.recordType === 'microchip' && { icon: 'fa-map-marker-alt', label: 'Implant site', value: r.implant_site || none },
              (r.recordType === 'vaccination' || r.recordType === 'deworming') && r.next_due_date && {
                icon: overdue ? 'fa-exclamation-circle' : 'fa-calendar-check', label: 'Next due date', wide: true,
                value: <span style={{ color: overdue ? '#dc3545' : '#198754' }}>{fmt(r.next_due_date)}{overdue ? ' · overdue' : ''}</span>,
              },
              { icon: 'fa-user-md', label: 'Veterinarian', value: r.veterinarian_name || none },
              { icon: 'fa-weight', label: 'Weight', value: r.weight ? `${r.weight} kg` : none },
              { icon: 'fa-clinic-medical', label: 'Recorded by', value: r.recorded_by || 'City Vet Muntinlupa', wide: true },
            ].filter(Boolean);
            return (
              <>
                <Modal.Header closeButton className="rx-head" style={{ '--c': color }}>
                  <div className="rx-head-main">
                    <div className="rx-head-ic"><i className={`fas ${icon}`} /></div>
                    <div style={{ minWidth: 0 }}>
                      <div className="rx-kicker">{label} record</div>
                      <Modal.Title as="h5" className="rx-title">{fmt(rawDate)}</Modal.Title>
                    </div>
                  </div>
                </Modal.Header>
                <Modal.Body className="rx-body">
                  <div className="rx-pet">
                    <div className="rx-pet-av"><i className={`fas ${(r.species || r.pet_species) === 'cat' ? 'fa-cat' : 'fa-dog'}`} /></div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className="rx-pet-name">{r.pet_name}</div>
                      <div className="rx-pet-meta"><span className="rm-mono">{r.registration_number}</span> · <span className="text-capitalize">{r.species || r.pet_species}</span></div>
                    </div>
                  </div>
                  <div className="rx-grid mt-3">
                    {info.map(it => (
                      <div key={it.label} className={`rx-info${it.wide ? ' wide' : ''}`}>
                        <div className="rx-info-ic"><i className={`fas ${it.icon}`} /></div>
                        <div style={{ minWidth: 0 }}>
                          <div className="rx-info-label">{it.label}</div>
                          <div className="rx-info-value">{it.value}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                  {(r.recordType === 'vaccination' || r.recordType === 'deworming' || r.recordType === 'microchip') && r.notes && (
                    <div className="rx-notes">
                      <div className="rx-info-label mb-1"><i className="fas fa-sticky-note me-1" />Notes</div>
                      <p>{r.notes}</p>
                    </div>
                  )}
                </Modal.Body>
                <Modal.Footer className="rx-foot">
                  <button type="button" className="rx-btn ghost" onClick={handleCloseViewModal}>Close</button>
                  {r.is_mine == 1 && (
                    <button type="button" className="rx-btn primary" onClick={() => { handleCloseViewModal(); handleOpenEditModal(r, r.recordType); }}>
                      <i className="fas fa-pen" />Edit record
                    </button>
                  )}
                </Modal.Footer>
              </>
            );
          })()}
        </Modal>

      </Container>


            {/* Restore Confirmation Modal */}
      <Modal show={showRestoreModal} onHide={() => !restoreLoading && setShowRestoreModal(false)} centered dialogClassName="rx-small" className="rx-zoom-modal" scrollable>
        <Modal.Body className="rx-small-body">
          <div className="rx-small-icon" style={{ '--c': '#198754' }}><i className="fas fa-undo" /></div>
          <h5 className="rx-small-title">Restore this record?</h5>
          {recordToRestore && (() => {
            const [icon, color, label] = RECORD_TYPE_META[recordToRestore.recordType] || RECORD_TYPE_META.vaccination;
            const isMissed = recordToRestore.record_status === 'missed';
            const hasDue = recordToRestore.recordType === 'vaccination' || recordToRestore.recordType === 'deworming';
            const oldDue = recordToRestore.next_due_date ? String(recordToRestore.next_due_date).slice(0, 10) : '';
            const conflict = findRestoreConflict(recordToRestore);
            const isVacRec = recordToRestore.recordType === 'vaccination';
            const fmtDate = (v) => v ? new Date(String(v).slice(0, 10)).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' }) : '—';
            return (
              <>
                {conflict && (
                  <div className="text-start" style={{ background: 'rgba(220,53,69,0.06)', border: '1px solid rgba(220,53,69,0.35)', borderRadius: '12px', padding: '1rem 1.1rem', marginBottom: '1.25rem' }}>
                    <div className="d-flex align-items-start" style={{ gap: '0.75rem' }}>
                      <i className="fas fa-ban" style={{ color: '#dc3545', fontSize: '1.3rem', marginTop: '2px', flexShrink: 0 }}></i>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: '800', color: '#b02a37', marginBottom: '0.25rem' }}>Cannot restore this record</div>
                        <div style={{ fontSize: '0.88rem', color: '#6c2a30', marginBottom: '0.75rem', lineHeight: 1.5 }}>
                          <strong>{recordToRestore.pet_name}</strong> already has an <strong>active</strong> {isVacRec ? 'vaccination' : 'deworming'} record
                          with the same {isVacRec ? 'vaccine' : 'dewormer'} on the same date.
                        </div>
                        <div style={{ background: '#ffffff', border: '1px solid #f1c2c7', borderRadius: '8px', padding: '0.75rem 0.9rem', fontSize: '0.85rem' }}>
                          <div style={{ fontSize: '0.7rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.06em', color: '#999', marginBottom: '0.5rem' }}>
                            <i className="fas fa-check-circle me-1" style={{ color: '#28a745' }}></i>Active record
                          </div>
                          {[
                            [isVacRec ? 'Vaccine' : 'Dewormer', isVacRec ? conflict.vaccine_name : conflict.deworming_name],
                            ['Date', fmtDate(isVacRec ? conflict.vaccination_date : conflict.deworming_date)],
                            ['Next Due', conflict.next_due_date ? fmtDate(conflict.next_due_date) : 'Not set'],
                            ['Veterinarian', conflict.veterinarian_name || 'Not specified'],
                            ['Recorded By', conflict.recorded_by || 'City Vet Muntinlupa'],
                          ].map(([k, v]) => (
                            <div key={k} className="d-flex justify-content-between" style={{ padding: '0.2rem 0', gap: '1rem' }}>
                              <span style={{ color: '#888' }}>{k}</span>
                              <strong style={{ color: '#333', textAlign: 'right' }}>{v || '—'}</strong>
                            </div>
                          ))}
                        </div>
                        <div style={{ fontSize: '0.8rem', color: '#6c2a30', marginTop: '0.65rem' }}>
                          <i className="fas fa-lightbulb me-1" style={{ color: '#ffc107' }}></i>
                          Archive or edit the active record first if you want to keep this one instead.
                        </div>
                      </div>
                    </div>
                  </div>
                )}
                {restoreError && !conflict && (
                  <Alert variant="danger" className="mb-3"><i className="fas fa-exclamation-triangle me-2"></i>{restoreError}</Alert>
                )}
                <p className="rx-small-text">
                  {isMissed
                    ? 'This record was not followed up before its due date (e.g. typhoon, holiday, or clinic closed). Set a new next due date so the pet can continue its sessions.'
                    : 'This record will become active again and show on the vet card.'}
                </p>
                <div className="rx-item">
                  <div className="rx-item-av" style={{ '--c': color }}><i className={`fas ${icon}`} /></div>
                  <div style={{ minWidth: 0 }}>
                    <div className="rx-item-name">{recordToRestore.pet_name}</div>
                    <div className="rx-item-meta">{label} · <span className="rm-mono">{recordToRestore.registration_number}</span></div>
                    {getInactiveLabel(recordToRestore) && (
                      <div className="rx-item-flag"><i className="fas fa-info-circle me-1" />{getInactiveLabel(recordToRestore)}</div>
                    )}
                  </div>
                </div>
                {hasDue && !conflict && (
                  <div className="mt-3 text-start">
                    <Form.Group className="mb-3">
                      <Form.Label>
                        New next due date{' '}
                        {isMissed
                          ? <span style={{ color: '#dc3545' }}>*</span>
                          : <span style={{ fontWeight: '400', color: '#888', fontSize: '0.85rem' }}>(optional)</span>}
                      </Form.Label>
                      <Form.Control
                        type="date"
                        value={restoreDueDate}
                        min={todayPH()}
                        onChange={(e) => { setRestoreDueDate(e.target.value); setRestoreError(''); }}
                        style={{ borderRadius: '8px', padding: '0.75rem', border: '2px solid #dee2e6' }}
                      />
                      {oldDue && (
                        <Form.Text className="text-muted">
                          Original due date: {new Date(oldDue).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })}
                        </Form.Text>
                      )}
                    </Form.Group>
                    <Form.Group>
                      <Form.Label>
                        Reason <span style={{ fontWeight: '400', color: '#888', fontSize: '0.85rem' }}>(optional)</span>
                      </Form.Label>
                      <Form.Select
                        value={restoreReason}
                        onChange={(e) => setRestoreReason(e.target.value)}
                        style={{ borderRadius: '8px', padding: '0.75rem', border: '2px solid #dee2e6' }}
                      >
                        <option value="">Select a reason...</option>
                        {['Typhoon / bad weather', 'Holiday', 'Clinic was closed', 'Pet was sick', 'Owner could not attend', 'Archived by mistake', 'Other'].map(r => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </Form.Select>
                    </Form.Group>
                  </div>
                )}
              </>
            );
          })()}
        </Modal.Body>
        <Modal.Footer className="rx-foot even">
          <button type="button" className="rx-btn ghost" onClick={() => setShowRestoreModal(false)} disabled={restoreLoading}>Cancel</button>
          <button type="button" className="rx-btn solid" style={{ '--c': '#198754' }} onClick={handleRestoreConfirm}
            disabled={restoreLoading || (recordToRestore?.record_status === 'missed' && !restoreDueDate) || !!findRestoreConflict(recordToRestore)}>
            {restoreLoading
              ? <><Spinner size="sm" animation="border" />Restoring...</>
              : <><i className="fas fa-undo" />Restore record</>}
          </button>
        </Modal.Footer>
      </Modal>

      {/* Archive Confirmation Modal (records are never deleted) */}
      <Modal show={showDeleteModal} onHide={() => !deleteLoading && setShowDeleteModal(false)} centered dialogClassName="rx-small" className="rx-zoom-modal">
        {recordToDelete && (() => {
          const [icon, color, label] = RECORD_TYPE_META[recordToDelete.recordType] || RECORD_TYPE_META.vaccination;
          return (
            <>
              <Modal.Body className="rx-small-body">
                <div className="rx-small-icon" style={{ '--c': '#b07d05' }}><i className="fas fa-archive" /></div>
                <h5 className="rx-small-title">Archive this record?</h5>
                <p className="rx-small-text">Use this for records added by mistake. Nothing will be deleted.</p>
                <div className="rx-item">
                  <div className="rx-item-av" style={{ '--c': color }}><i className={`fas ${icon}`} /></div>
                  <div style={{ minWidth: 0 }}>
                    <div className="rx-item-name">{recordToDelete.pet_name}</div>
                    <div className="rx-item-meta">{label} · <span className="rm-mono">{recordToDelete.registration_number}</span></div>
                  </div>
                </div>
                <div className="rx-note" style={{ '--c': '#0d6efd' }}>
                  <i className="fas fa-info-circle" />
                  <span>The record moves to the <strong>Inactive</strong> filter and no longer shows on the vet card. You can restore it anytime.</span>
                </div>
              </Modal.Body>
              <Modal.Footer className="rx-foot even">
                <button type="button" className="rx-btn ghost" onClick={() => setShowDeleteModal(false)} disabled={deleteLoading}>Cancel</button>
                <button type="button" className="rx-btn solid" style={{ '--c': '#b07d05' }} onClick={handleDeleteConfirm} disabled={deleteLoading}>
                  {deleteLoading ? <><Spinner size="sm" animation="border" />Archiving...</> : <><i className="fas fa-archive" />Archive record</>}
                </button>
              </Modal.Footer>
            </>
          );
        })()}
      </Modal>

      {/* ── Review & Confirm Record Modal ── */}
<Modal show={showConfirmRecordModal} onHide={() => !formLoading && setShowConfirmRecordModal(false)} centered dialogClassName="rx-small wide" className="rx-zoom-modal" style={{ zIndex: 1065 }} backdropClassName="rx-backdrop-top" scrollable>
  <Modal.Body className="rx-small-body">
    <div className="rx-small-icon" style={{ '--c': '#e0a800' }}><i className="fas fa-clipboard-check" /></div>
    <h5 className="rx-small-title">{modalMode === 'edit' ? 'Review your changes' : 'Review the record'}</h5>
    <p className="rx-small-text">
      {modalMode === 'edit'
        ? 'Please check the changes before saving.'
        : 'Please check the details before adding this record.'}
    </p>
    <div className="text-start">

    {/* Record Type Banner */}
    <div style={{
      display: 'flex', alignItems: 'center', gap: '0.75rem',
      background: formData.record_type === 'vaccination' ? 'rgba(255,193,7,0.1)'
        : formData.record_type === 'deworming' ? 'rgba(23,162,184,0.1)'
        : formData.record_type === 'sterilization' ? 'rgba(40,167,69,0.1)'
        : 'rgba(67,97,238,0.1)',
      border: `1.5px solid ${
        formData.record_type === 'vaccination' ? 'rgba(255,193,7,0.3)'
        : formData.record_type === 'deworming' ? 'rgba(23,162,184,0.3)'
        : formData.record_type === 'sterilization' ? 'rgba(40,167,69,0.3)'
        : 'rgba(67,97,238,0.3)'}`,
      borderRadius: '12px', padding: '0.75rem 1rem', marginBottom: '1rem'
    }}>
      <img
        src={
          formData.record_type === 'vaccination' ? '/vaccine.png'
          : formData.record_type === 'deworming' ? '/deworm.png'
          : formData.record_type === 'sterilization' ? '/sterilization.png'
          : '/microchip.png'
        }
        alt={formData.record_type}
        style={{ width: '36px', height: '36px', objectFit: 'contain' }}
        onError={e => e.target.style.display = 'none'}
      />
      <div>
        <div style={{ fontSize: '0.72rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px', color: '#999', marginBottom: '2px' }}>Record Type</div>
        <div style={{ fontWeight: '700', color: '#333' }}>{getRecordTypeLabel(formData.record_type)}</div>
      </div>
    </div>

    {modalMode !== 'edit' && formData.record_type === 'sterilization' && ownerMarkedSterilized(getSelectedPet()) && (
      <div style={{ background: 'rgba(220,53,69,0.08)', border: '2px solid #dc3545', borderRadius: '12px', padding: '0.85rem 1rem', marginBottom: '1rem', display: 'flex', gap: '0.75rem', alignItems: 'flex-start', fontSize: '0.85rem', color: '#842029' }}>
        <i className="fas fa-exclamation-triangle" style={{ color: '#dc3545', fontSize: '1.2rem', marginTop: '2px' }} />
        <span>
          <strong>Registered as already {getSelectedPet().gender === 'female' ? 'spayed' : 'neutered'}.</strong>{' '}
          The owner marked {getSelectedPet().name} as already {getSelectedPet().gender === 'female' ? 'spayed' : 'neutered'} when registering.
          Are you sure the pet is not already {getSelectedPet().gender === 'female' ? 'spayed' : 'neutered'}? Saving will still add this sterilization record.
        </span>
      </div>
    )}
    {(() => {
      const n = getSessionNumber();
      if (n < 2) return null;
      return (
        <div style={{ background: 'rgba(255,193,7,0.12)', border: '2px solid #ffc107', borderRadius: '12px', padding: '0.85rem 1rem', marginBottom: '1rem', display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
          <i className="fas fa-exclamation-triangle" style={{ color: '#ffc107', fontSize: '1.2rem', marginTop: '2px' }} />
          <div>
            <div style={{ fontWeight: '800', color: '#7a5000' }}>This will be the {ordinal(n)} session</div>
            <div style={{ fontSize: '0.85rem', color: '#6b5300' }}>
              {getSelectedPet()?.name || 'This pet'} already has {n - 1} record{n - 1 > 1 ? 's' : ''} of this {formData.record_type === 'deworming' ? 'dewormer' : 'vaccine'}. Are you sure this is the {ordinal(n)} session?
            </div>
          </div>
        </div>
      );
    })()}
    {/* Details */}
    <div className="rx-review">
      {[
        // Pet
        { icon: 'fa-paw', label: 'Pet',
          value: modalMode === 'edit'
            ? editingRecord?.pet_name
            : getSelectedPet() ? `${getSelectedPet().name} (${getSelectedPet().registration_number})` : '—' },

        // Record-specific fields
        ...(formData.record_type === 'vaccination' ? [
          { icon: 'fa-syringe', label: 'Vaccine',
            value: (() => {
              // Admin: inventoryItems; Clinic: inventoryVaccineItems
              const items = typeof inventoryItems !== 'undefined' ? inventoryItems : (typeof inventoryVaccineItems !== 'undefined' ? inventoryVaccineItems : []);
              const found = items.find(i => String(i.id) === String(formData.vaccination_type_id || formData._inventory_vaccine_id));
              return found ? found.item_name : formData.vaccination_type_id || '—';
            })() },
          { icon: 'fa-calendar', label: 'Vaccination Date', value: formData.vaccination_date || '—' },
          { icon: 'fa-calendar-check', label: 'Next Due Date', value: formData.vaccination_next_due_date || 'Not set' },
        ] : []),

        ...(formData.record_type === 'deworming' ? [
          { icon: 'fa-pills', label: 'Deworming Type',
            value: (() => {
              const items = typeof inventoryDewormerItems !== 'undefined' ? inventoryDewormerItems : (typeof dewormingTypes !== 'undefined' ? dewormingTypes : []);
              const found = items.find(i => String(i.id) === String(formData.deworming_type_id));
              return found ? (found.item_name || found.name) : formData.deworming_type_id || '—';
            })() },
          { icon: 'fa-calendar', label: 'Deworming Date', value: formData.deworming_date || '—' },
          { icon: 'fa-calendar-check', label: 'Next Due Date', value: formData.deworming_next_due_date || 'Not set' },
          { icon: 'fa-prescription-bottle', label: 'Dosage', value: formData.dosage || 'Not specified' },
        ] : []),

        ...(formData.record_type === 'sterilization' ? [
          { icon: 'fa-cut', label: 'Procedure',
            value: (() => {
              const pet = modalMode === 'edit' ? null : getSelectedPet();
              if (pet) return pet.gender === 'female' ? 'Spay (Female)' : 'Neuter (Male)';
              return formData.procedure_type || '—';
            })() },
          { icon: 'fa-calendar', label: 'Sterilization Date', value: formData.sterilization_date || '—' },
        ] : []),

        ...(formData.record_type === 'microchip' ? [
          { icon: 'fa-microchip', label: 'Microchip No.', value: formData.microchip_number || '—' },
          { icon: 'fa-calendar', label: 'Implant Date', value: formData.implant_date || '—' },
          { icon: 'fa-map-marker-alt', label: 'Implant Site', value: formData.implant_site || 'Not specified' },
          { icon: 'fa-tag', label: 'Brand', value: formData.microchip_brand || 'Not specified' },
        ] : []),

        // Common
        { icon: 'fa-user-md', label: 'Veterinarian', value: formData.veterinarian_name || 'Not specified' },
        { icon: 'fa-weight', label: 'Weight', value: formData.weight ? `${formData.weight} kg` : 'Not specified' },
        ...(formData.notes ? [{ icon: 'fa-sticky-note', label: 'Notes', value: formData.notes }] : []),
      ].map((item, i, arr) => (
        <div key={i} style={{ display: 'flex', gap: '0.75rem', paddingBottom: i < arr.length - 1 ? '0.75rem' : 0, marginBottom: i < arr.length - 1 ? '0.75rem' : 0, borderBottom: i < arr.length - 1 ? '1px solid #e9ecef' : 'none' }}>
          <div style={{ width: '28px', flexShrink: 0, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', paddingTop: '2px' }}>
            <i className={`fas ${item.icon}`} style={{ color: '#ffc107', fontSize: '0.8rem' }} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: '0.72rem', fontWeight: '700', color: '#999', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '2px' }}>{item.label}</div>
            <div style={{ fontWeight: '600', color: '#333', fontSize: '0.88rem', wordBreak: 'break-word', fontFamily: item.label === 'Microchip No.' ? 'monospace' : 'inherit' }}>{item.value}</div>
          </div>
        </div>
      ))}
    </div>
    </div>
  </Modal.Body>
  <Modal.Footer className="rx-foot even">
    <button type="button" className="rx-btn ghost" onClick={() => setShowConfirmRecordModal(false)} disabled={formLoading}>
      <i className="fas fa-arrow-left" />Back to edit
    </button>
    <Button disabled={formLoading} className="rx-btn primary"
      onClick={async () => {
        setShowConfirmRecordModal(false);
        // Create a synthetic submit event and call handleSubmit
        const syntheticEvent = { preventDefault: () => {} };
        await handleSubmit(syntheticEvent);
      }}
    >
      {formLoading
        ? <><Spinner size="sm" animation="border" />Saving...</>
        : <><i className="fas fa-save" />{modalMode === 'edit' ? 'Save changes' : formData.record_type === 'sterilization' && ownerMarkedSterilized(getSelectedPet()) ? 'Yes, record anyway' : (getSessionNumber() > 1 ? `Save as ${ordinal(getSessionNumber())} session` : 'Save record')}</>}
    </Button>
  </Modal.Footer>
</Modal>

{showAddRecordDiscardConfirm && ReactDOM.createPortal(
  <div style={{
    position: 'fixed', inset: 0, zIndex: 100000,
    background: 'rgba(0,0,0,0.45)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    zoom: 1,
  }}>
    <div style={{
      background: '#fff', borderRadius: '20px', padding: '2rem',
      maxWidth: '400px', width: 'calc(100% - 2rem)',
      boxShadow: '0 24px 60px rgba(0,0,0,0.2)',
      textAlign: 'center', animation: 'dropDown 0.3s ease-out',
      zoom: 1,
    }}>
      <div style={{
        width: '60px', height: '60px', borderRadius: '16px',
        background: 'rgba(239,68,68,0.12)', margin: '0 auto 1rem',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: '1.5rem', color: '#ef4444',
      }}>
        <i className="fas fa-exclamation-triangle" />
      </div>
      <h5 style={{ fontWeight: '700', color: '#1a1a1a', marginBottom: '0.4rem' }}>Discard this record?</h5>
      <p style={{ fontSize: '0.88rem', color: '#6b7280', lineHeight: 1.55, marginBottom: '1.5rem' }}>
        You have unsaved selections. If you close now, everything you entered will be lost.
      </p>
      <div style={{ display: 'flex', gap: '0.65rem' }}>
        <button
          onClick={() => setShowAddRecordDiscardConfirm(false)}
          style={{
            flex: 1, height: '44px', borderRadius: '12px',
            border: '1.5px solid #e5e7eb', background: '#fff',
            color: '#1a1a1a', fontWeight: '600', fontSize: '0.9rem',
            cursor: 'pointer',
          }}>
          Keep editing
        </button>
        <button
          onClick={() => {
            setShowAddRecordDiscardConfirm(false);
            handleCloseModal(true);
          }}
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
, document.body)}

    </>
  );
};

export default ClinicRecordManagement;