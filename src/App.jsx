import React, { useState, useEffect, useMemo, Suspense } from 'react';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import StatCards from './components/Dashboard/StatCards';
import RecentReferrals from './components/Dashboard/RecentReferrals';
import BookedAppointments from './components/Dashboard/BookedAppointments';
import PartnerModal from './components/Partners/PartnerModal';
import PartnerSelfProfileModal from './components/Partners/PartnerSelfProfileModal';
import CustomerModal from './components/Customers/CustomerModal';
import PartnerAddCustomerModal from './components/Customers/PartnerAddCustomerModal';
import AddVisitModal from './components/Customers/AddVisitModal';
import CustomerProfileModal from './components/Customers/CustomerProfileModal';
import CustomerVoucherModal from './components/Customers/CustomerVoucherModal';
import AuditLogModal from './components/Audit/AuditLogModal';
import ServicePackageModal from './components/Services/ServicePackageModal';
import LoginScreen from './components/Auth/LoginScreen';

// Code-split các Tab view lớn bằng React.lazy
const BusinessPartnersView = React.lazy(() => import('./components/BusinessPartners/BusinessPartnersView'));
const VoucherGeneratorStudio = React.lazy(() => import('./components/Voucher/VoucherGeneratorStudio'));
const PartnerTree = React.lazy(() => import('./components/Partners/PartnerTree'));
const PartnerList = React.lazy(() => import('./components/Partners/PartnerList'));
const CustomerList = React.lazy(() => import('./components/Customers/CustomerList'));
const SettlementView = React.lazy(() => import('./components/Commissions/SettlementView'));
const ReportsView = React.lazy(() => import('./components/Reports/ReportsView'));
const AccountsView = React.lazy(() => import('./components/Accounts/AccountsView'));
import RequirePermission from './components/Common/RequirePermission';
import { can } from './config/permissions';

import {
  fetchAllData,
  apiSavePartner,
  apiUpdateMyPartnerKyc,
  apiTogglePartnerStatus,
  apiSaveCustomer,
  apiPartnerAddCustomerToBranch,
  apiUpdateCustomerStatus,
  apiAddVisit,
  apiSaveBusinessPartner,
  apiDeleteBusinessPartner,
  apiSaveService,
  apiDeleteService,
  apiSaveSettlement,
  apiSettlePartner,
  apiUnsettlePartner,
  apiFetchAuditLogs,
  apiComputeMonth
} from './services/api';
import { calculateMonthlySettlement, COMMISSION_POLICY, isDesignatedManager } from './services/commissionEngine';
import { useAuth } from './context/AuthContext';
import { formatVND } from './utils/formatters';
import { isValidImageSource } from './utils/imageUpload';
import {
  ensureDefaultBusinessPartner,
  getVoucherCodeFromSearch
} from './utils/ecosystem';
import {
  buildPartnerReferralLink,
  getReferralCodeFromUrl,
  saveReferralCode,
  clearSavedReferralCode,
  stripReferralFromUrl
} from './utils/referral';
import {
  CheckCircle2,
  Network,
  List,
  Info,
  AlertTriangle,
  AlertCircle,
  ArrowLeft,
  Link2,
  Copy,
  Check,
  UserPlus,
  CreditCard,
  QrCode,
  ShieldCheck,
  Upload,
  LayoutDashboard,
  Users,
  Coins,
  Menu
} from 'lucide-react';

export default function App() {
  const { user, loading: authLoading, role, partnerId, logout, isAdmin, isAccountant, isFrontdesk, isPartner } = useAuth();

  const [data, setData] = useState({
    partners: [],
    businessPartners: ensureDefaultBusinessPartner([]),
    services: [],
    customers: [],
    visits: [],
    settlements: [],
  });

  const [isServerOnline, setIsServerOnline] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [partnerViewMode, setPartnerViewMode] = useState('tree');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Chọn kỳ đối soát (mặc định tháng thực tế hiện tại)
  const currentMonthStr = useMemo(() => new Date().toISOString().slice(0, 7), []);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);

  // Kết quả tính toán từ Supabase Postgres RPC (compute_month)
  const [rpcRows, setRpcRows] = useState(null);
  // Trạng thái nếu RPC bị từ chối quyền (ví dụ frontdesk)
  const [isRpcForbidden, setIsRpcForbidden] = useState(false);

  // Modals
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [partnerModalOpen, setPartnerModalOpen] = useState(false);
  const [partnerToEdit, setPartnerToEdit] = useState(null);
  const [defaultParentId, setDefaultParentId] = useState(null);
  const [partnerSelfProfileOpen, setPartnerSelfProfileOpen] = useState(false);

  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [customerModalLead, setCustomerModalLead] = useState(null);
  const [customerModalVoucherCode, setCustomerModalVoucherCode] = useState('');
  const [partnerAddCustomerOpen, setPartnerAddCustomerOpen] = useState(false);
  const [targetPartnerForNewCustomer, setTargetPartnerForNewCustomer] = useState(null);
  const [customerProfileModalOpen, setCustomerProfileModalOpen] = useState(false);
  const [selectedCustomerForProfile, setSelectedCustomerForProfile] = useState(null);
  const [customerVoucherModalOpen, setCustomerVoucherModalOpen] = useState(false);
  const [customerVoucherMode, setCustomerVoucherMode] = useState('card');
  const [selectedCustomerForVoucher, setSelectedCustomerForVoucher] = useState(null);
  const [servicePackageModalOpen, setServicePackageModalOpen] = useState(false);
  const [serviceModalBpId, setServiceModalBpId] = useState(null);

  // Modal "+ Doanh thu" cho khách hàng
  const [addVisitModalOpen, setAddVisitModalOpen] = useState(false);
  const [targetCustomerForVisit, setTargetCustomerForVisit] = useState(null);
  const [targetCustomerTotalRevenue, setTargetCustomerTotalRevenue] = useState(0);

  // Audit log modal
  const [auditLogModalOpen, setAuditLogModalOpen] = useState(false);
  const [auditLogs, setAuditLogs] = useState([]);

  // Toast notification
  const [toastMessage, setToastMessage] = useState(null);
  const [loadError, setLoadError] = useState(null);

  // Phát hiện ?ref=... khi người dùng mở link trong lúc đã đăng nhập
  const [pendingRefCode, setPendingRefCode] = useState(() => getReferralCodeFromUrl());
  const [copiedDashboardLink, setCopiedDashboardLink] = useState(false);

  // Khởi tạo và nạp dữ liệu từ Backend Supabase Postgres khi có phiên đăng nhập
  async function loadData() {
    if (!user) return;
    setLoadError(null);
    try {
      const res = await fetchAllData();
      if (!res.data && import.meta.env.PROD) {
        setLoadError(res.error || 'Không thể kết nối với máy chủ Supabase. Vui lòng kiểm tra lại cấu hình.');
        setIsServerOnline(false);
      } else {
        setData(res.data || {
          partners: [],
          businessPartners: ensureDefaultBusinessPartner([]),
          services: [],
          customers: [],
          visits: [],
          settlements: []
        });
        setIsServerOnline(res.isServer);
      }
    } catch (err) {
      if (import.meta.env.PROD) {
        setLoadError(err.message || 'Lỗi kết nối máy chủ Supabase.');
        setIsServerOnline(false);
      }
    }
  }

  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user?.id, role, partnerId]);

  useEffect(() => {
    const urlRef = getReferralCodeFromUrl();
    if (urlRef) {
      saveReferralCode(urlRef);
      setPendingRefCode(urlRef);
    } else {
      clearSavedReferralCode();
      setPendingRefCode('');
    }
    const urlVoucher = typeof window !== 'undefined' ? getVoucherCodeFromSearch(window.location.search) : '';
    if (urlVoucher) {
      setCustomerModalVoucherCode(urlVoucher);
    }
  }, []);

  // Gọi Postgres RPC compute_month trên Supabase khi thay đổi tháng hoặc dữ liệu
  useEffect(() => {
    let cancelled = false;
    async function loadRpcCompute() {
      if (!user) return;
      const res = await apiComputeMonth(selectedMonth);
      if (cancelled) return;
      if (res.reason === 'forbidden') {
        setIsRpcForbidden(true);
        setRpcRows(null);
        return;
      }
      setIsRpcForbidden(false);
      if (res.ok && res.rows && res.rows.length > 0) {
        setRpcRows(res.rows);
      } else {
        setRpcRows(null);
      }
    }
    loadRpcCompute();
    return () => { cancelled = true; };
  }, [selectedMonth, data, user]);

  // Kiểm tra phân quyền chuyển Tab theo Ma trận can(role, ...)
  const allowedTabs = useMemo(() => {
    const list = ['dashboard', 'customers', 'voucher_studio'];
    if (can(role, 'viewBusinessPartners')) list.push('business_partners');
    if (can(role, 'viewOtherPartners')) list.push('partners');
    if (can(role, 'settleMonth')) list.push('commissions');
    if (can(role, 'viewSystemRevenue')) list.push('reports');
    if (can(role, 'manageAccounts')) list.push('accounts');
    return list;
  }, [role]);

  useEffect(() => {
    if (allowedTabs.length > 0 && !allowedTabs.includes(activeTab)) {
      setActiveTab('dashboard');
    }
  }, [role, allowedTabs]);

  function showToast(message, type = 'success') {
    setToastMessage({ message, type });
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  }

  async function copyTextToClipboard(text) {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  }

  async function handleCopyPartnerReferralLink(partner) {
    if (!partner?.code) {
      showToast('Đối tác chưa có mã REF hợp lệ.', 'error');
      return;
    }
    const url = buildPartnerReferralLink(partner.code);
    try {
      await copyTextToClipboard(url);
      showToast(`Đã sao chép Link Giới Thiệu của ${partner.name || partner.code}`);
      if (currentPartner && (partner.id === currentPartner.id || partner.code === currentPartner.code)) {
        setCopiedDashboardLink(true);
        setTimeout(() => setCopiedDashboardLink(false), 2000);
      }
    } catch {
      showToast(`Link Giới Thiệu: ${url}`);
    }
  }

  async function handleLogoutToRegisterWithReferral() {
    if (pendingRefCode) {
      saveReferralCode(pendingRefCode);
    }
    await logout();
  }

  function handleDismissPendingReferral() {
    clearSavedReferralCode();
    stripReferralFromUrl();
    setPendingRefCode('');
  }

  // --------------------------------------------------------------------------
  // TÍNH TOÁN THEO KỲ THÁNG (POSTGRES RPC + ENGINE FALLBACK)
  // An toàn tuyệt đối, không bao giờ đọc trường undefined gây crash app
  // --------------------------------------------------------------------------
  const settlementResult = useMemo(() => {
    const local = calculateMonthlySettlement(selectedMonth, {
      partners: data.partners || [],
      customers: data.customers || [],
      visits: data.visits || [],
      settlements: data.settlements || []
    }) || {
      month: selectedMonth,
      periodRevenue: 0,
      totalCtvCommission: 0,
      totalPlatformShare: 0,
      totalBranchFee: 0,
      totalCost: 0,
      costPercent: 0,
      totalCredit: 0,
      visitBreakdowns: [],
      partnerRows: [],
      settlementCount: 0,
      isFullySettled: false
    };

    if (!rpcRows || rpcRows.length === 0) {
      const pRev = local.periodRevenue || 0;
      const comm = local.totalCtvCommission || 0;
      const fee = local.totalBranchFee || 0;
      return {
        ...local,
        summary: {
          totalRevenue: pRev,
          totalCommission: comm,
          totalBranchFee: fee,
          systemNetRevenue: pRev - (comm + fee),
          systemCostRatio: local.costPercent || 0
        }
      };
    }

    // Kết hợp số liệu trực tiếp từ Postgres RPC compute_month
    const rpcMap = new Map(rpcRows.map(r => [r.partnerId, r]));
    const updatedPartnerRows = (local.partnerRows || []).map(row => {
      const rpc = rpcMap.get(row.partnerId);
      if (!rpc) return row;
      const partnerObj = (data.partners || []).find(p => p.id === row.partnerId);
      const isDesignated = isDesignatedManager(partnerObj || row);
      const effectiveBranchFee = isDesignated ? (rpc.branchFee !== undefined ? rpc.branchFee : row.branchFee) : 0;
      return {
        ...row,
        ownRevenue: rpc.ownRevenue,
        branchRevenue: rpc.branchRevenue,
        commission: row.commission,
        branchFee: effectiveBranchFee,
        total: row.commission + effectiveBranchFee
      };
    });

    const totalRevenue = updatedPartnerRows.reduce((sum, r) => sum + r.ownRevenue, 0);
    const totalCommission = updatedPartnerRows.reduce((sum, r) => sum + r.commission, 0);
    const totalBranchFee = updatedPartnerRows.reduce((sum, r) => sum + r.branchFee, 0);
    const totalPlatformShare = local.totalPlatformShare || 0;
    const totalCost = totalCommission + totalPlatformShare + totalBranchFee;
    const periodRevenue = totalRevenue || local.periodRevenue || 0;
    const costPercent = periodRevenue > 0
      ? Math.round((totalCost / periodRevenue) * 1000) / 10
      : 0;

    return {
      ...local,
      partnerRows: updatedPartnerRows,
      periodRevenue,
      totalCtvCommission: totalCommission,
      totalPlatformShare,
      totalBranchFee,
      totalCost,
      costPercent,
      summary: {
        totalRevenue: periodRevenue,
        totalCommission,
        totalBranchFee,
        systemNetRevenue: periodRevenue - (totalCommission + totalBranchFee),
        systemCostRatio: costPercent
      }
    };
  }, [selectedMonth, data, rpcRows]);

  // --------------------------------------------------------------------------
  // PHÂN QUYỀN VIEW: LỌC CÂY VÀ KHÁCH THEO ROLE PARTNER
  // Đối tác chỉ xem dữ liệu sổ khách & hoa hồng của chính mình, không lộ số toàn phòng khám
  // --------------------------------------------------------------------------
  const currentPartner = useMemo(() => {
    if (!isPartner) return null;
    const cleanUserEmail = (user?.email || '').trim().toLowerCase();
    return (data.partners || []).find(p =>
      (partnerId && (p.id === partnerId || p.code === partnerId)) ||
      (cleanUserEmail && (p.email || '').trim().toLowerCase() === cleanUserEmail) ||
      (!partnerId && !cleanUserEmail && (p.id === 'P1' || p.code === 'REF-A-FOUNDER'))
    ) || null;
  }, [data.partners, isPartner, partnerId, user?.email]);

  const displayedPartners = useMemo(() => {
    if (!isPartner) return data.partners;
    if (!currentPartner) return [];
    return [currentPartner];
  }, [data.partners, isPartner, currentPartner]);

  // Kiểm tra xem người dùng hiện tại có phải là Quản lý kinh doanh (hoặc Ban quản trị) hay không
  // - Admin, Kế toán: là cấp quản trị hệ thống
  // - Đối tác (partner): CHỈ khi được chỉ định làm Quản lý kinh doanh (Nguyễn Minh Đạt, Thân Thái Đức hoặc có cờ isDesignatedManager)
  const isBusinessManager = useMemo(() => {
    if (role === 'admin' || role === 'accountant') return true;
    if (role === 'partner') {
      if (!currentPartner) {
        const norm = (user?.user_metadata?.full_name || '')
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/\s+/g, ' ')
          .trim()
          .toLowerCase();
        return norm === 'nguyen minh dat' || norm === 'than thai duc';
      }
      return isDesignatedManager(currentPartner);
    }
    return false;
  }, [role, currentPartner, user]);

  const displayedCustomers = useMemo(() => {
    if (!isPartner) return data.customers;
    const allowedPartnerIds = new Set(displayedPartners.map(p => p.id));
    return (data.customers || []).filter(
      c => allowedPartnerIds.has(c.ownerPartnerId) && c.status !== 'lead'
    );
  }, [data.customers, displayedPartners, isPartner]);

  const displayedSettlementResult = useMemo(() => {
    if (!isPartner) return settlementResult;

    // Tìm dòng tính toán của đối tác hiện tại
    const partnerRow = (settlementResult.partnerRows || []).find(
      r => (currentPartner && (r.partnerId === currentPartner.id || r.partnerCode === currentPartner.code)) ||
        (partnerId && (r.partnerId === partnerId || r.partnerCode === partnerId)) ||
        r.partnerId === 'P1'
    );

    if (!partnerRow) {
      return {
        ...settlementResult,
        periodRevenue: 0,
        totalCtvCommission: 0,
        totalPlatformShare: 0,
        totalBranchFee: 0,
        totalCost: 0,
        costPercent: 0,
        partnerRows: [],
        visitBreakdowns: [],
        summary: {
          totalRevenue: 0,
          totalCommission: 0,
          totalBranchFee: 0,
          systemNetRevenue: 0,
          systemCostRatio: 0
        }
      };
    }

    const pRev = partnerRow.ownRevenue || 0;
    const comm = partnerRow.commission || 0;
    const fee = partnerRow.branchFee || 0;
    const total = partnerRow.total || (comm + fee);
    const costRatio = pRev > 0 ? Math.round((total / pRev) * 1000) / 10 : 0;

    const allowedCustIds = new Set((displayedCustomers || []).map(c => c.id));
    const filteredVisits = (settlementResult.visitBreakdowns || []).filter(v =>
      allowedCustIds.has(v.customerId) || (currentPartner && v.ownerPartnerId === currentPartner.id)
    );

    return {
      ...settlementResult,
      periodRevenue: pRev,
      totalCtvCommission: comm,
      totalPlatformShare: 0,
      totalBranchFee: fee,
      totalCost: total,
      costPercent: costRatio,
      partnerRows: [partnerRow],
      visitBreakdowns: filteredVisits,
      summary: {
        totalRevenue: pRev,
        totalCommission: comm,
        totalBranchFee: fee,
        systemNetRevenue: 0,
        systemCostRatio: costRatio
      }
    };
  }, [settlementResult, isPartner, partnerId, currentPartner, displayedCustomers]);

  // --------------------------------------------------------------------------
  // HANDLERS: ĐỐI TÁC (PARTNERS)
  // --------------------------------------------------------------------------
  function handleOpenNewPartner(parentId = null) {
    setPartnerToEdit(null);
    setDefaultParentId(parentId);
    setPartnerModalOpen(true);
  }

  function handleEditPartner(partner) {
    setPartnerToEdit(partner);
    setDefaultParentId(partner.parentId);
    setPartnerModalOpen(true);
  }

  async function handleSavePartner(savedPartner) {
    const res = await apiSavePartner(savedPartner);
    if (!res.ok) {
      showToast(`Lỗi lưu đối tác: ${res.error || 'Không thể lưu'}`, 'error');
      return false;
    }
    const saved = res.data || savedPartner;
    setData(prev => {
      const exists = prev.partners.some(p => p.id === saved.id || (p.code && p.code === saved.code));
      let updated;
      if (exists) {
        updated = prev.partners.map(p => (p.id === saved.id || (p.code && p.code === saved.code)) ? { ...p, ...saved } : p);
      } else {
        updated = [...prev.partners, saved];
      }
      return { ...prev, partners: updated };
    });

    showToast(`Đã lưu đối tác ${saved.name} vào hệ thống!`);
    return true;
  }

  async function handleSaveMyPartnerProfile(profilePayload) {
    const res = await apiUpdateMyPartnerKyc({
      ...profilePayload,
      currentPartner
    });
    if (!res.ok) {
      showToast(res.error || 'Không thể lưu hồ sơ đối tác.', 'error');
      return res;
    }
    const updatedPartner = res.data;
    if (updatedPartner?.id) {
      setData(prev => ({
        ...prev,
        partners: prev.partners.map(p => (p.id === updatedPartner.id ? { ...p, ...updatedPartner } : p))
      }));
    }
    showToast('Đã cập nhật ảnh CCCD & hồ sơ đối tác!');
    return res;
  }

  async function handleTogglePartnerStatus(partnerId) {
    setData(prev => ({
      ...prev,
      partners: prev.partners.map(p =>
        p.id === partnerId
          ? { ...p, status: p.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' }
          : p
      )
    }));

    await apiTogglePartnerStatus(partnerId);
  }

  // --------------------------------------------------------------------------
  // HANDLERS: KHÁCH HÀNG (CUSTOMERS) & DOANH THU (VISITS)
  // --------------------------------------------------------------------------
  async function handleSaveCustomer(newCust, initialVisit = null) {
    const res = await apiSaveCustomer(newCust, initialVisit);
    if (!res.ok) {
      showToast(`Lỗi tiếp nhận khách hàng: ${res.error || 'Không thể lưu'}`, 'error');
      return;
    }
    const { customer: savedCust, visit: savedVisit } = res.data;
    setData(prev => ({
      ...prev,
      customers: [savedCust, ...prev.customers.filter(c => c.id !== savedCust.id)],
      visits: savedVisit ? [savedVisit, ...prev.visits.filter(v => v.id !== savedVisit.id)] : prev.visits
    }));

    setCustomerModalLead(null);
    showToast(`Đã tiếp nhận khách hàng ${savedCust.name} (Mã ${savedCust.code} • Tầng F${savedCust.depth})!`);
  }

  function handleOpenPartnerAddCustomer(partnerObj = null) {
    setTargetPartnerForNewCustomer(partnerObj || currentPartner || data.partners[0] || null);
    setPartnerAddCustomerOpen(true);
  }

  async function handleSaveBranchCustomer(newCust) {
    const res = await apiPartnerAddCustomerToBranch(newCust);
    if (!res.ok) {
      showToast(res.error || 'Không thể thêm khách hàng vào nhánh.', 'error');
      return res;
    }

    const savedCust = res.data;
    setData(prev => ({
      ...prev,
      customers: [savedCust, ...prev.customers.filter(c => c.id !== savedCust.id)]
    }));

    showToast(
      `Đã thêm ${savedCust.name} vào nhánh! Mã ID: ${savedCust.code} — Đang mở Thẻ Thành Viên 4K.`
    );

    // Tự động mở ngay Thẻ Thành Viên 4K (chế độ 'card' cho KH vừa có Data trong CRM)
    setCustomerVoucherMode('card');
    setSelectedCustomerForVoucher(savedCust);
    setCustomerVoucherModalOpen(true);
    return res;
  }

  function handleAcceptLead(leadCustomer) {
    setCustomerModalLead(leadCustomer);
    setCustomerModalOpen(true);
  }

  async function handleUpdateCustomerStatus(customerId, nextStatus) {
    const res = await apiUpdateCustomerStatus(customerId, nextStatus);
    if (!res.ok) {
      showToast(`Lỗi cập nhật trạng thái: ${res.error || 'Thao tác không thành công'}`, 'error');
      return false;
    }
    const finalStatus = res.data?.status || nextStatus;
    setData(prev => ({
      ...prev,
      customers: (prev.customers || []).map(c =>
        c.id === customerId ? { ...c, status: finalStatus } : c
      )
    }));
    showToast(finalStatus === 'treating' || finalStatus === 'arrived'
      ? 'Đã tiếp nhận khách hàng vào phòng khám!'
      : 'Đã cập nhật trạng thái khách hàng!');
    return true;
  }

  function handleViewCustomerProfile(customer) {
    setSelectedCustomerForProfile(customer);
    setCustomerProfileModalOpen(true);
  }

  function handleOpenAddVisit(customer, currentTotalRevenue) {
    setTargetCustomerForVisit(customer);
    setTargetCustomerTotalRevenue(currentTotalRevenue);
    setAddVisitModalOpen(true);
  }

  async function handleSaveVisit(newVisit) {
    const res = await apiAddVisit(newVisit);
    if (!res.ok) {
      showToast(`Lỗi ghi nhận điều trị: ${res.error || 'Không thể lưu'}`, 'error');
      return;
    }
    const saved = res.data;
    setData(prev => ({
      ...prev,
      visits: [saved, ...prev.visits.filter(v => v.id !== saved.id)]
    }));

    showToast(`Đã ghi nhận thêm doanh thu ${formatVND(saved.amount)} cho khách!`);
  }

  // --------------------------------------------------------------------------
  // HANDLERS: ĐỐI TÁC KINH DOANH (BUSINESS PARTNERS) & GÓI DỊCH VỤ (SERVICES)
  // --------------------------------------------------------------------------
  async function handleSaveBusinessPartner(bp) {
    const res = await apiSaveBusinessPartner(bp);
    if (!res.ok) {
      showToast(`Lỗi lưu Đối tác Kinh doanh: ${res.error || 'Không thể lưu'}`, 'error');
      return false;
    }
    const saved = res.data || bp;
    setData(prev => {
      const current = prev.businessPartners || [];
      const exists = current.some(item => item.id === saved.id || item.code === saved.code);
      const nextList = exists
        ? current.map(item => (item.id === saved.id || item.code === saved.code ? { ...item, ...saved } : item))
        : [...current, saved];
      return {
        ...prev,
        businessPartners: ensureDefaultBusinessPartner(nextList)
      };
    });
    showToast(`Đã lưu Đối tác Kinh doanh "${saved.name}" vào Hệ sinh thái!`);
    return true;
  }

  async function handleDeleteBusinessPartner(bpId) {
    const target = (data.businessPartners || []).find(b => b.id === bpId);
    const res = await apiDeleteBusinessPartner(bpId);
    if (!res.ok) {
      showToast(res.error || 'Không thể xóa Đối tác Kinh doanh.', 'error');
      return false;
    }
    setData(prev => ({
      ...prev,
      businessPartners: ensureDefaultBusinessPartner(
        (prev.businessPartners || []).filter(b => b.id !== bpId)
      )
    }));
    showToast(`Đã xóa Đối tác Kinh doanh "${target?.name || bpId}"!`);
    return true;
  }

  function handleOpenCustomerCard(customer) {
    setCustomerVoucherMode('card');
    setSelectedCustomerForVoucher(customer);
    setCustomerVoucherModalOpen(true);
  }

  function handleOpenCustomerVoucher(customer) {
    setCustomerVoucherMode('voucher');
    setSelectedCustomerForVoucher(customer);
    setCustomerVoucherModalOpen(true);
  }

  function handleOpenNewCustomerWithVoucher(voucherCode = '') {
    setCustomerModalLead(null);
    setCustomerModalVoucherCode(voucherCode);
    setCustomerModalOpen(true);
  }

  function handleOpenServicePackagesForPartner(bpId = null) {
    setServiceModalBpId(bpId || null);
    setServicePackageModalOpen(true);
  }

  async function handleSaveService(service) {
    const res = await apiSaveService(service);
    if (!res.ok) {
      showToast(`Lỗi lưu gói dịch vụ: ${res.error || 'Không thể lưu'}`, 'error');
      return;
    }
    const saved = res.data || service;
    setData(prev => {
      const exists = prev.services.some(s => s.id === saved.id || (s.code && s.code === saved.code));
      let updated;
      if (exists) {
        updated = prev.services.map(s => (s.id === saved.id || s.code === saved.code) ? { ...s, ...saved } : s);
      } else {
        updated = [...prev.services, saved];
      }
      return { ...prev, services: updated };
    });

    showToast(`Đã lưu gói dịch vụ "${saved.name}" (${formatVND(saved.defaultPrice)})!`);
  }

  async function handleDeleteService(serviceId) {
    const deletedService = data.services.find(s => s.id === serviceId);
    setData(prev => ({
      ...prev,
      services: prev.services.filter(s => s.id !== serviceId)
    }));

    await apiDeleteService(serviceId);
    showToast(`Đã xóa gói dịch vụ "${deletedService?.name || serviceId}"!`);
  }

  // --------------------------------------------------------------------------
  // HANDLERS: QUYẾT TOÁN & CHỐT SỔ THÁNG (SUPABASE RPC: settle_month)
  // --------------------------------------------------------------------------
  async function handleConfirmSettlement(month, force = false) {
    const res = await apiSaveSettlement(month, force);
    if (!res.ok) {
      if (res.reason === 'forbidden') {
        showToast('Bạn không có quyền chốt sổ kỳ này.', 'error');
        return;
      }
      if (res.status === 409 && res.requiresConfirm) {
        if (window.confirm('Kỳ này đã chốt sổ trước đó. Chốt lại sẽ tính toán lại từ đầu và ghi đè số cũ?')) {
          return handleConfirmSettlement(month, true);
        }
        return;
      }
      showToast(res.error || 'Có lỗi xảy ra khi chốt sổ.', 'error');
      return;
    }

    if (res.data && Array.isArray(res.data.settlements)) {
      setData(prev => ({
        ...prev,
        settlements: [
          ...prev.settlements.filter(s => s.month !== month),
          ...res.data.settlements
        ]
      }));
    }

    showToast(`Đã chốt sổ thành công kỳ ${month} trên Postgres!`);
  }

  // --------------------------------------------------------------------------
  // HANDLERS: CHỐT SỔ & HỦY CHỐT TỪNG ĐỐI TÁC
  // --------------------------------------------------------------------------
  async function handleSettlePartner(partnerRow, force = false) {
    if (!partnerRow?.partnerId) return;
    const res = await apiSettlePartner(selectedMonth, partnerRow, force);
    if (!res.ok) {
      if (res.reason === 'forbidden') {
        showToast('Bạn không có quyền chốt sổ đối tác này.', 'error');
        return;
      }
      showToast(res.error || 'Có lỗi xảy ra khi chốt sổ đối tác.', 'error');
      return;
    }

    if (res.data) {
      setData(prev => ({
        ...prev,
        settlements: [
          ...prev.settlements.filter(s => !(s.month === selectedMonth && s.partnerId === partnerRow.partnerId)),
          res.data
        ]
      }));
    }

    showToast(`Đã chốt sổ thành công cho đối tác ${partnerRow.partnerName || partnerRow.partnerCode}!`);
  }

  async function handleUnsettlePartner(partnerRow) {
    if (!partnerRow?.partnerId) return;
    const res = await apiUnsettlePartner(selectedMonth, partnerRow.partnerId);
    if (!res.ok) {
      if (res.reason === 'forbidden') {
        showToast('Bạn không có quyền hủy chốt sổ đối tác này.', 'error');
        return;
      }
      showToast(res.error || 'Có lỗi xảy ra khi hủy chốt sổ đối tác.', 'error');
      return;
    }

    setData(prev => ({
      ...prev,
      settlements: prev.settlements.filter(s => !(s.month === selectedMonth && s.partnerId === partnerRow.partnerId))
    }));

    showToast(`Đã mở lại (hủy chốt sổ) cho đối tác ${partnerRow.partnerName || partnerRow.partnerCode}!`);
  }

  // --------------------------------------------------------------------------
  // HANDLERS: NHẬT KÝ KIỂM TOÁN (AUDIT LOGS)
  // --------------------------------------------------------------------------
  async function handleOpenAuditLogs() {
    const logs = await apiFetchAuditLogs();
    setAuditLogs(logs);
    setAuditLogModalOpen(true);
  }

  // --------------------------------------------------------------------------
  // GIAO DIỆN CHỜ ĐĂNG NHẬP / CHẶN NGƯỜI LẠ TRUY CẬP TRỰC TIẾP
  // --------------------------------------------------------------------------
  if (authLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-3 border-sky-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-xs text-slate-500 font-medium">Đang khởi tạo Toàn Mỹ CRM...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginScreen onLoginSuccess={() => { }} />;
  }


  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden text-slate-800">
      {/* Sidebar */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        settlementStatus={displayedSettlementResult}
        onOpenAuditLogs={handleOpenAuditLogs}
        onOpenLogin={() => setLoginModalOpen(true)}
        mobileMenuOpen={mobileMenuOpen}
        onCloseMobileMenu={() => setMobileMenuOpen(false)}
        isBusinessManager={isBusinessManager}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Banner cảnh báo Offline */}
        {!isServerOnline && (
          <div className="bg-rose-600 text-white px-3 sm:px-4 py-2 text-xs font-bold flex items-center justify-between shrink-0 shadow-xs">
            <span>🚨 CẢNH BÁO: Mất kết nối máy chủ Supabase — Vui lòng kiểm tra lại đường truyền mạng!</span>
            <button onClick={loadData} className="underline text-white font-normal hover:text-slate-100 text-xs">
              Thử lại
            </button>
          </div>
        )}

        {/* Top Header with Month Selector */}
        <Header
          selectedMonth={selectedMonth}
          onMonthChange={setSelectedMonth}
          onOpenNewCustomer={() => {
            setCustomerModalLead(null);
            setCustomerModalOpen(true);
          }}
          onOpenPartnerAddCustomer={() => handleOpenPartnerAddCustomer(currentPartner)}
          onOpenNewPartner={() => handleOpenNewPartner()}
          onOpenServicePackages={() => setServicePackageModalOpen(true)}
          isServerOnline={isServerOnline}
          onToggleMobileMenu={() => setMobileMenuOpen(prev => !prev)}
        />

        {/* Dynamic Page Content */}
        <main className="flex-1 overflow-y-auto p-3 sm:p-4 md:p-6 space-y-4 sm:space-y-6 pb-20 lg:pb-6">
          {/* Banner xử lý nếu mở liên kết tạo tài khoản khi đang đăng nhập sẵn */}
          {pendingRefCode && (
            <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <UserPlus className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-sky-950">
                    Bạn đang mở liên kết đăng ký tài khoản mới
                  </p>
                  <p className="text-sky-800 mt-0.5">
                    Hiện bạn đang đăng nhập với tài khoản <strong>{user.email}</strong> ({role}). Hãy đăng xuất nếu bạn muốn tạo tài khoản mới.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleLogoutToRegisterWithReferral}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-semibold transition-colors"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Đăng xuất &amp; Đăng ký</span>
                </button>
                <button
                  type="button"
                  onClick={handleDismissPendingReferral}
                  className="px-2.5 py-1.5 rounded-lg bg-white border border-sky-200 text-slate-600 hover:bg-slate-50 font-medium"
                >
                  Bỏ qua
                </button>
              </div>
            </div>
          )}

          {/* Banner thông báo chế độ offline khi bị từ chối quyền RPC */}
          {isRpcForbidden && (
            <div className="bg-amber-50 border border-amber-200 text-amber-800 px-3.5 py-2.5 rounded-lg text-xs flex items-center gap-2">
              <Info className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Đang tính offline — không có quyền truy vấn server</span>
            </div>
          )}

          {/* TAB 1: DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              {/* Thẻ Link Giới Thiệu & Hồ sơ CCCD Đối Tác (hiển thị cho CTV/Đối tác đăng nhập) */}
              {isPartner && currentPartner && (() => {
                const partnerRefUrl = buildPartnerReferralLink(currentPartner.code);
                const hasFront = isValidImageSource(currentPartner.idCardFront);
                const hasBack = isValidImageSource(currentPartner.idCardBack);
                const hasFullCccd = hasFront && hasBack;
                return (
                  <div className="space-y-4">
                    <div className="p-4 bg-white border border-sky-200 rounded-xl shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-900">
                            <Link2 className="w-4 h-4 text-sky-600" />
                            Link Giới Thiệu Đối Tác Của Bạn (Referral Link)
                          </span>
                          <span className="px-2 py-0.5 text-[10px] font-mono font-bold bg-sky-50 text-sky-700 border border-sky-200 rounded">
                            {currentPartner.code}
                          </span>
                          <span className="px-2 py-0.5 text-[10px] font-semibold bg-slate-100 text-slate-700 rounded">
                            Tuyến {currentPartner.depth ?? 0}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500">
                          Chia sẻ đường link này cho đối tác mới — khi đăng ký qua link, tài khoản sẽ tự động gắn làm tuyến dưới trong cây đối tác của bạn.
                        </p>
                      </div>

                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full lg:w-auto lg:min-w-[380px]">
                        <input
                          type="text"
                          readOnly
                          value={partnerRefUrl}
                          onClick={e => e.target.select()}
                          className="w-full sm:flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono text-xs text-slate-700 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleCopyPartnerReferralLink(currentPartner)}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors shrink-0"
                        >
                          {copiedDashboardLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedDashboardLink ? 'Đã sao chép' : 'Sao chép Link'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Card nhanh: CTV thêm Khách hàng trực tiếp vào nhánh của mình & cấp ID + Thẻ 4K */}
                    <div className="p-4 bg-gradient-to-r from-emerald-50 via-teal-50/60 to-sky-50 border border-emerald-200 rounded-xl shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-950">
                            <UserPlus className="w-4 h-4 text-emerald-600" />
                            Thêm Khách Hàng Vào Nhánh Của Bạn
                          </span>
                          <span className="px-2 py-0.5 text-[10px] font-bold bg-emerald-600 text-white rounded-full">
                            CTV nhận hoa hồng 8% / 6% / 4% / 3%
                          </span>
                          <span className="px-2 py-0.5 text-[10px] font-semibold bg-white text-slate-700 border border-slate-300 rounded-full">
                            KH không nhận hoa hồng (0%)
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">
                          Sau khi thêm, khách hàng tự động được cấp <strong>Mã ID đồng nhất ({currentPartner.code}-KH...)</strong> và mở ngay <strong>Thẻ Thành Viên / Voucher 4K</strong> để gửi cho khách.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleOpenPartnerAddCustomer(currentPartner)}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors shadow-sm shrink-0 cursor-pointer"
                      >
                        <UserPlus className="w-4 h-4" />
                        <span>+ Thêm KH &amp; Cấp Thẻ 4K</span>
                      </button>
                    </div>

                    {/* Hồ sơ Cá nhân & Ảnh Căn cước công dân (CCCD) */}
                    <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                            <CreditCard className="w-4 h-4 text-sky-600" />
                            Hồ sơ Đối tác &amp; Ảnh Căn cước công dân (CCCD)
                          </span>
                          {hasFullCccd ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full">
                              <ShieldCheck className="w-3 h-3" />
                              Đã đủ 2 mặt CCCD
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 rounded-full">
                              {hasFront || hasBack ? 'Mới tải 1/2 mặt CCCD' : 'Chưa cập nhật ảnh CCCD'}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">
                          Ngân hàng nhận hoa hồng:{' '}
                          <strong className="text-slate-700">
                            {currentPartner.bankAccountNo
                              ? `${currentPartner.bankName || 'Ngân hàng'} • ${currentPartner.bankAccountNo}`
                              : 'Chưa cập nhật số tài khoản'}
                          </strong>
                        </p>
                      </div>

                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                        <div className="flex items-center gap-2">
                          {[
                            { key: 'front', label: 'Mặt trước', src: currentPartner.idCardFront, valid: hasFront, contain: false },
                            { key: 'back', label: 'Mặt sau', src: currentPartner.idCardBack, valid: hasBack, contain: false },
                            { key: 'qr', label: 'QR Ngân hàng', src: currentPartner.bankQrImage, valid: isValidImageSource(currentPartner.bankQrImage), contain: true }
                          ].map(slot => (
                            <button
                              key={slot.key}
                              type="button"
                              onClick={() => setPartnerSelfProfileOpen(true)}
                              className="relative w-20 aspect-[1.6/1] rounded-lg border border-slate-200 bg-slate-50 hover:border-sky-400 overflow-hidden flex flex-col items-center justify-center transition-colors group shrink-0"
                              title={`Bấm để tải/xem ${slot.label.toLowerCase()}`}
                            >
                              {slot.valid ? (
                                <img
                                  src={slot.src}
                                  alt={slot.label}
                                  className={`w-full h-full ${slot.contain ? 'object-contain bg-white p-0.5' : 'object-cover'}`}
                                />
                              ) : (
                                <>
                                  {slot.key === 'qr' ? (
                                    <QrCode className="w-3.5 h-3.5 text-slate-400 group-hover:text-sky-600" />
                                  ) : (
                                    <Upload className="w-3.5 h-3.5 text-slate-400 group-hover:text-sky-600" />
                                  )}
                                  <span className="text-[9px] text-slate-500 mt-0.5 font-medium">{slot.label}</span>
                                </>
                              )}
                            </button>
                          ))}
                        </div>

                        <button
                          type="button"
                          onClick={() => setPartnerSelfProfileOpen(true)}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg transition-colors shrink-0"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>{hasFullCccd ? 'Xem & Cập nhật CCCD' : 'Tải ảnh CCCD & Hồ sơ'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* 4 Chỉ số: Doanh thu kỳ · Hoa hồng CTV · Phần nền tảng · Thưởng quản lý 2% (hoặc Sổ khách với Partner thường) */}
              <StatCards
                settlementResult={displayedSettlementResult}
                customers={displayedCustomers}
                visits={data.visits}
                isBusinessManager={isBusinessManager}
              />

              {isPartner ? (
                <div className="space-y-6">
                  <Suspense fallback={<div className="p-6 text-center text-slate-400 text-xs">Đang tải sơ đồ nhánh...</div>}>
                    <PartnerTree
                      partners={displayedPartners}
                      customers={displayedCustomers}
                      visits={data.visits}
                      settlementResult={displayedSettlementResult}
                      onAddPartner={handleOpenNewPartner}
                      onSelectPartner={() => setPartnerSelfProfileOpen(true)}
                      onCopyReferralLink={handleCopyPartnerReferralLink}
                      onAddCustomerForPartner={handleOpenPartnerAddCustomer}
                      onViewCustomerProfile={handleViewCustomerProfile}
                      onOpenCustomerCard={handleOpenCustomerCard}
                      onOpenCustomerVoucher={handleOpenCustomerVoucher}
                      isBusinessManager={isBusinessManager}
                      compactHeader={true}
                    />
                  </Suspense>
                  <RecentReferrals
                    settlementResult={displayedSettlementResult}
                    onNavigateTab={setActiveTab}
                    onViewCustomerProfile={handleViewCustomerProfile}
                    customers={displayedCustomers}
                  />
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2">
                    <RecentReferrals
                      settlementResult={displayedSettlementResult}
                      onNavigateTab={setActiveTab}
                      onViewCustomerProfile={handleViewCustomerProfile}
                      customers={displayedCustomers}
                    />
                  </div>
                  <div className="lg:col-span-1">
                    <BookedAppointments
                      customers={displayedCustomers}
                      partners={data.partners || []}
                      onViewCustomerProfile={handleViewCustomerProfile}
                      onAcceptLead={can(role, 'manageCustomers') ? handleAcceptLead : undefined}
                      onUpdateStatus={can(role, 'manageCustomers') ? handleUpdateCustomerStatus : undefined}
                      onNavigateTab={setActiveTab}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <Suspense fallback={<div className="p-8 text-center text-slate-400 text-xs">Đang nạp dữ liệu phân hệ...</div>}>
            {/* TAB 1.5: ĐỐI TÁC KINH DOANH CUNG CẤP DỊCH VỤ (BUSINESS PARTNERS) */}
            {activeTab === 'business_partners' && (
              <RequirePermission role={role} action="viewBusinessPartners" onBack={() => setActiveTab('dashboard')}>
                <BusinessPartnersView
                  selectedMonth={selectedMonth}
                  businessPartners={data.businessPartners || []}
                  services={data.services || []}
                  visits={data.visits || []}
                  customers={data.customers || []}
                  onSaveBusinessPartner={handleSaveBusinessPartner}
                  onDeleteBusinessPartner={handleDeleteBusinessPartner}
                  onOpenManageServicesForPartner={handleOpenServicePackagesForPartner}
                  showToast={showToast}
                />
              </RequirePermission>
            )}

            {/* TAB 2: CỘNG TÁC VIÊN (CTV / AFFILIATE PARTNERS) */}
            {activeTab === 'partners' && (
              <RequirePermission role={role} action="viewOtherPartners" onBack={() => setActiveTab('dashboard')}>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        Cây Cộng Tác Viên — CTV (Kỳ {selectedMonth})
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Mạng lưới Cộng tác viên nhận hoa hồng từ chuỗi khách hàng trên toàn Hệ sinh thái Đối tác Kinh doanh
                      </p>
                    </div>

                    <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-md p-1 text-xs">
                      <button
                        onClick={() => setPartnerViewMode('tree')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded transition-colors ${partnerViewMode === 'tree'
                          ? 'bg-sky-50 text-sky-700 font-semibold'
                          : 'text-slate-600 hover:text-slate-900'
                          }`}
                      >
                        <Network className="w-3.5 h-3.5" />
                        <span>Dạng Cây (Tree)</span>
                      </button>
                      <button
                        onClick={() => setPartnerViewMode('list')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded transition-colors ${partnerViewMode === 'list'
                          ? 'bg-sky-50 text-sky-700 font-semibold'
                          : 'text-slate-600 hover:text-slate-900'
                          }`}
                      >
                        <List className="w-3.5 h-3.5" />
                        <span>Dạng Bảng (List)</span>
                      </button>
                    </div>
                  </div>

                  {partnerViewMode === 'tree' ? (
                    <PartnerTree
                      partners={displayedPartners}
                      customers={data.customers}
                      visits={data.visits}
                      settlementResult={displayedSettlementResult}
                      onAddPartner={handleOpenNewPartner}
                      onSelectPartner={handleEditPartner}
                      onCopyReferralLink={handleCopyPartnerReferralLink}
                      onAddCustomerForPartner={handleOpenPartnerAddCustomer}
                      onViewCustomerProfile={handleViewCustomerProfile}
                      onOpenCustomerCard={handleOpenCustomerCard}
                      onOpenCustomerVoucher={handleOpenCustomerVoucher}
                      isBusinessManager={isBusinessManager}
                    />
                  ) : (
                    <PartnerList
                      partners={displayedPartners}
                      settlementResult={displayedSettlementResult}
                      onAddPartner={handleOpenNewPartner}
                      onEditPartner={handleEditPartner}
                      onToggleStatus={handleTogglePartnerStatus}
                      onCopyReferralLink={handleCopyPartnerReferralLink}
                      onAddCustomerForPartner={handleOpenPartnerAddCustomer}
                      isBusinessManager={isBusinessManager}
                      onSettlePartner={handleSettlePartner}
                    />
                  )}
                </div>
              </RequirePermission>
            )}

            {/* TAB 3: KHÁCH HÀNG & ĐẶC QUYỀN THÀNH VIÊN 5 CẤP (CUSTOMERS) */}
            {activeTab === 'customers' && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Khách Hàng Hệ Sinh Thái &amp; Thẻ Thành Viên (Classic → Gold → Platinum → Signature → Infinite)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {role === 'frontdesk'
                      ? 'Tệp khách hàng chung • Classic (< 5tr) → Gold (< 10tr) → Platinum (≤ 100tr) → Signature (≤ 1 tỷ) → Infinite (> 1 tỷ)'
                      : `Hoa hồng CTV theo chuỗi KH: F1 (${COMMISSION_POLICY.depth1}%) • F2 (${COMMISSION_POLICY.depth2}%) • F3 (${COMMISSION_POLICY.depth3}%) • F4-Fn (${COMMISSION_POLICY.depth4Plus}%) • 5 hạng thẻ: Classic → Gold → Platinum → Signature → Infinite`
                    }
                  </p>
                </div>

                <CustomerList
                  customers={displayedCustomers}
                  visits={data.visits}
                  partners={displayedPartners}
                  businessPartners={data.businessPartners || []}
                  onNewCustomer={() => handleOpenNewCustomerWithVoucher('')}
                  onPartnerAddCustomer={() => handleOpenPartnerAddCustomer(currentPartner)}
                  onOpenAddVisit={handleOpenAddVisit}
                  onViewCustomerProfile={handleViewCustomerProfile}
                  onOpenCustomerCard={handleOpenCustomerCard}
                  onOpenCustomerVoucher={handleOpenCustomerVoucher}
                />
              </div>
            )}

            {/* TAB 4: QUYẾT TOÁN (SETTLEMENTS) */}
            {activeTab === 'commissions' && (
              <RequirePermission role={role} action="settleMonth" onBack={() => setActiveTab('dashboard')}>
                <div className="space-y-4">
                  <SettlementView
                    month={selectedMonth}
                    settlementResult={displayedSettlementResult}
                    onConfirmSettlement={handleConfirmSettlement}
                    onSettlePartner={handleSettlePartner}
                    onUnsettlePartner={handleUnsettlePartner}
                  />
                </div>
              </RequirePermission>
            )}

            {/* TAB 5: BÁO CÁO (REPORTS) */}
            {activeTab === 'reports' && (
              <RequirePermission role={role} action="viewSystemRevenue" onBack={() => setActiveTab('dashboard')}>
                <div className="space-y-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">Báo Cáo Đối Soát & Xuất CSV (BOM UTF-8)</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Tải bảng đối soát kế toán và danh sách khách hàng mở trực tiếp trên Excel không lỗi font tiếng Việt
                    </p>
                  </div>

                  <ReportsView
                    month={selectedMonth}
                    customers={data.customers}
                    visits={data.visits}
                    partners={data.partners}
                    businessPartners={data.businessPartners || []}
                    settlementResult={settlementResult}
                  />
                </div>
              </RequirePermission>
            )}

            {/* TAB 6: TÀI KHOẢN & PHÂN QUYỀN (ACCOUNTS - ADMIN) */}
            {activeTab === 'accounts' && (
              <RequirePermission role={role} action="manageAccounts" onBack={() => setActiveTab('dashboard')}>
                <AccountsView
                  partners={data.partners}
                  showToast={showToast}
                  onRefreshData={loadData}
                  onCopyReferralLink={handleCopyPartnerReferralLink}
                />
              </RequirePermission>
            )}

            {/* TAB 7: STUDIO THẺ THÀNH VIÊN (KH CÓ DATA) & VOUCHER MỜI KHÁCH (LINK ĐẶT HẸN) */}
            {activeTab === 'voucher_studio' && (
              <VoucherGeneratorStudio
                initialMode="voucher"
                initialPartner={currentPartner}
                customers={displayedCustomers}
                partners={displayedPartners}
                businessPartners={data.businessPartners || []}
                visits={data.visits}
                onUseVoucherForNewCustomer={can(role, 'manageCustomers') ? handleOpenNewCustomerWithVoucher : undefined}
                isEmbeddedTab={true}
              />
            )}

            {/* SOFT 404: KHÔNG TÌM THẤY TRANG */}
            {!['dashboard', 'business_partners', 'partners', 'customers', 'voucher_studio', 'commissions', 'reports', 'accounts'].includes(activeTab) && (
              <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
                <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 mb-4">
                  <AlertCircle className="w-8 h-8" />
                </div>
                <h3 className="text-base font-bold text-slate-900 mb-1">Không tìm thấy trang</h3>
                <p className="text-xs text-slate-500 mb-6 max-w-sm">
                  Đường dẫn hoặc phân hệ bạn yêu cầu không tồn tại hoặc tài khoản không được phân quyền truy cập.
                </p>
                <button
                  onClick={() => setActiveTab('dashboard')}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg shadow-xs transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Quay lại Bảng điều khiển
                </button>
              </div>
            )}
          </Suspense>
        </main>

        {/* Mobile Bottom Navigation Bar (< lg) */}
        <nav
          aria-label="Thanh điều hướng di động"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 px-2 py-1.5 flex items-center justify-around text-[10px] text-slate-500 shadow-lg"
        >
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg transition-colors ${activeTab === 'dashboard' ? 'text-sky-600 font-bold' : 'hover:text-slate-900'
              }`}
          >
            <LayoutDashboard className="w-4 h-4 shrink-0" />
            <span>Tổng quan</span>
          </button>

          {can(role, 'viewCustomers') && (
            <button
              type="button"
              onClick={() => setActiveTab('customers')}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg transition-colors ${activeTab === 'customers' ? 'text-sky-600 font-bold' : 'hover:text-slate-900'
                }`}
            >
              <Users className="w-4 h-4 shrink-0" />
              <span>Chuỗi khách</span>
            </button>
          )}

          {can(role, 'viewOtherPartners') ? (
            <button
              type="button"
              onClick={() => setActiveTab('partners')}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg transition-colors ${activeTab === 'partners' ? 'text-sky-600 font-bold' : 'hover:text-slate-900'
                }`}
            >
              <Network className="w-4 h-4 shrink-0" />
              <span>Cây đối tác</span>
            </button>
          ) : can(role, 'settleMonth') ? (
            <button
              type="button"
              onClick={() => setActiveTab('commissions')}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg transition-colors ${activeTab === 'commissions' ? 'text-sky-600 font-bold' : 'hover:text-slate-900'
                }`}
            >
              <Coins className="w-4 h-4 shrink-0" />
              <span>Quyết toán</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg transition-colors hover:text-slate-900"
          >
            <Menu className="w-4 h-4 shrink-0" />
            <span>Menu</span>
          </button>
        </nav>
      </div>

      {/* MODALS */}
      {loginModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
          <LoginScreen
            isModal={true}
            onClose={() => setLoginModalOpen(false)}
            onLoginSuccess={() => setLoginModalOpen(false)}
          />
        </div>
      )}

      <PartnerModal
        isOpen={partnerModalOpen}
        onClose={() => setPartnerModalOpen(false)}
        onSave={handleSavePartner}
        partnerToEdit={partnerToEdit}
        partners={data.partners}
        defaultParentId={defaultParentId}
      />

      <PartnerSelfProfileModal
        isOpen={partnerSelfProfileOpen}
        onClose={() => setPartnerSelfProfileOpen(false)}
        partner={currentPartner}
        onSaveProfile={handleSaveMyPartnerProfile}
      />

      <CustomerModal
        isOpen={customerModalOpen}
        initialData={customerModalLead}
        initialVoucherCode={customerModalVoucherCode}
        onClose={() => {
          setCustomerModalOpen(false);
          setCustomerModalLead(null);
          setCustomerModalVoucherCode('');
        }}
        onSaveCustomer={handleSaveCustomer}
        partners={data.partners}
        businessPartners={data.businessPartners || []}
        customers={data.customers}
        services={data.services}
        onOpenManageServices={(bpId) => handleOpenServicePackagesForPartner(bpId)}
      />

      <PartnerAddCustomerModal
        isOpen={partnerAddCustomerOpen}
        onClose={() => {
          setPartnerAddCustomerOpen(false);
          setTargetPartnerForNewCustomer(null);
        }}
        partner={targetPartnerForNewCustomer || currentPartner}
        partners={isPartner ? displayedPartners : data.partners}
        customers={isPartner ? displayedCustomers : data.customers}
        businessPartners={data.businessPartners || []}
        services={data.services}
        lockPartner={isPartner}
        onSaveBranchCustomer={handleSaveBranchCustomer}
      />

      <CustomerProfileModal
        isOpen={customerProfileModalOpen}
        onClose={() => setCustomerProfileModalOpen(false)}
        customer={selectedCustomerForProfile}
        customers={data.customers}
        visits={data.visits}
        partners={data.partners}
        businessPartners={data.businessPartners || []}
        services={data.services}
        onAddVisit={handleSaveVisit}
        onOpenCustomerCard={(cust) => {
          setCustomerProfileModalOpen(false);
          handleOpenCustomerCard(cust);
        }}
        onOpenCustomerVoucher={(cust) => {
          setCustomerProfileModalOpen(false);
          handleOpenCustomerVoucher(cust);
        }}
      />

      <CustomerVoucherModal
        isOpen={customerVoucherModalOpen}
        onClose={() => setCustomerVoucherModalOpen(false)}
        initialMode={customerVoucherMode}
        customer={selectedCustomerForVoucher}
        customers={displayedCustomers}
        partners={data.partners}
        businessPartners={data.businessPartners || []}
        visits={data.visits}
        onUseVoucherForNewCustomer={can(role, 'manageCustomers') ? handleOpenNewCustomerWithVoucher : undefined}
      />

      <AddVisitModal
        isOpen={addVisitModalOpen}
        onClose={() => setAddVisitModalOpen(false)}
        customer={targetCustomerForVisit}
        currentTotalRevenue={targetCustomerTotalRevenue}
        onSaveVisit={handleSaveVisit}
        services={data.services}
        businessPartners={data.businessPartners || []}
      />

      <ServicePackageModal
        isOpen={servicePackageModalOpen}
        onClose={() => {
          setServicePackageModalOpen(false);
          setServiceModalBpId(null);
        }}
        services={data.services}
        businessPartners={data.businessPartners || []}
        initialBusinessPartnerId={serviceModalBpId}
        onSaveService={handleSaveService}
        onDeleteService={handleDeleteService}
      />

      <AuditLogModal
        isOpen={auditLogModalOpen}
        onClose={() => setAuditLogModalOpen(false)}
        logs={auditLogs}
        currentUserRole={role}
      />

      {/* Toast popup */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-3 bg-slate-900 text-white text-xs rounded-lg shadow-lg animate-in slide-in-from-bottom-3 duration-200">
          {toastMessage.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toastMessage.message}</span>
        </div>
      )}
    </div>
  );
}
