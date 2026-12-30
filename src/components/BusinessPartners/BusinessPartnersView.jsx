import React, { useState, useMemo } from 'react';
import {
  Building2,
  Network,
  List,
  Plus,
  Tag,
  Edit2,
  Trash2,
  Search,
  Check,
  X,
  Phone,
  MapPin,
  Sparkles,
  Layers,
  ShieldCheck,
  AlertTriangle,
  PackagePlus,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Link2,
  Copy,
  CheckCircle2,
  XCircle,
  Clock
} from 'lucide-react';
import { formatVND } from '../../utils/formatters';
import { useAuth } from '../../context/AuthContext';
import { can } from '../../config/permissions';
import {
  BUSINESS_CATEGORIES,
  DEFAULT_BUSINESS_PARTNER_ID,
  generateBusinessPartnerCode
} from '../../utils/ecosystem';
import { getCommissionRatesByCustomerDepth } from '../../services/commissionEngine';
import { generateUuid, isUuid } from '../../utils/uuid';

/**
 * Bảng màu nhận diện Ngành dịch vụ đồng bộ 100% ngôn ngữ thị giác với TIER_THEMES & CHAIN_ACCENTS của tab Cộng tác viên (PartnerTree)
 */
const CATEGORY_THEMES = {
  'Nha khoa': {
    shortLabel: 'Nha khoa',
    topBar: 'border-t-4 border-t-indigo-500',
    cardBg: 'bg-indigo-50/90',
    cardBorder: 'border-indigo-200 hover:border-indigo-400',
    cardAccentLeft: 'border-l-4 border-l-indigo-600',
    avatar: 'bg-indigo-100 text-indigo-800 ring-1 ring-indigo-300',
    tierBadge: 'bg-indigo-100 text-indigo-800 ring-1 ring-inset ring-indigo-600/20',
    codeBadge: 'bg-white text-indigo-800 border border-indigo-200',
    totalText: 'text-indigo-800',
    dot: 'bg-indigo-600',
    connectorBg: 'bg-indigo-300',
    legendPill: 'bg-indigo-50 text-indigo-800 ring-1 ring-inset ring-indigo-600/20'
  },
  'Salon tóc': {
    shortLabel: 'Salon tóc',
    topBar: 'border-t-4 border-t-amber-500',
    cardBg: 'bg-amber-50/90',
    cardBorder: 'border-amber-200 hover:border-amber-400',
    cardAccentLeft: 'border-l-4 border-l-amber-500',
    avatar: 'bg-amber-100 text-amber-900 ring-1 ring-amber-300',
    tierBadge: 'bg-amber-100 text-amber-900 ring-1 ring-inset ring-amber-600/20',
    codeBadge: 'bg-white text-amber-900 border border-amber-200',
    totalText: 'text-amber-900',
    dot: 'bg-amber-500',
    connectorBg: 'bg-amber-300',
    legendPill: 'bg-amber-50 text-amber-900 ring-1 ring-inset ring-amber-600/20'
  },
  'Spa & Làm đẹp': {
    shortLabel: 'Spa & Làm đẹp',
    topBar: 'border-t-4 border-t-teal-500',
    cardBg: 'bg-teal-50/90',
    cardBorder: 'border-teal-200 hover:border-teal-400',
    cardAccentLeft: 'border-l-4 border-l-teal-500',
    avatar: 'bg-teal-100 text-teal-800 ring-1 ring-teal-300',
    tierBadge: 'bg-teal-100 text-teal-800 ring-1 ring-inset ring-teal-600/20',
    codeBadge: 'bg-white text-teal-800 border border-teal-200',
    totalText: 'text-teal-800',
    dot: 'bg-teal-500',
    connectorBg: 'bg-teal-300',
    legendPill: 'bg-teal-50 text-teal-800 ring-1 ring-inset ring-teal-600/20'
  },
  'Thẩm mỹ': {
    shortLabel: 'Thẩm mỹ',
    topBar: 'border-t-4 border-t-violet-500',
    cardBg: 'bg-violet-50/90',
    cardBorder: 'border-violet-200 hover:border-violet-400',
    cardAccentLeft: 'border-l-4 border-l-violet-500',
    avatar: 'bg-violet-100 text-violet-800 ring-1 ring-violet-300',
    tierBadge: 'bg-violet-100 text-violet-800 ring-1 ring-inset ring-violet-600/20',
    codeBadge: 'bg-white text-violet-800 border border-violet-200',
    totalText: 'text-violet-800',
    dot: 'bg-violet-500',
    connectorBg: 'bg-violet-300',
    legendPill: 'bg-violet-50 text-violet-800 ring-1 ring-inset ring-violet-600/20'
  },
  'Sức khỏe': {
    shortLabel: 'Sức khỏe',
    topBar: 'border-t-4 border-t-emerald-500',
    cardBg: 'bg-emerald-50/90',
    cardBorder: 'border-emerald-200 hover:border-emerald-400',
    cardAccentLeft: 'border-l-4 border-l-emerald-600',
    avatar: 'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300',
    tierBadge: 'bg-emerald-100 text-emerald-800 ring-1 ring-inset ring-emerald-600/20',
    codeBadge: 'bg-white text-emerald-800 border border-emerald-200',
    totalText: 'text-emerald-800',
    dot: 'bg-emerald-600',
    connectorBg: 'bg-emerald-300',
    legendPill: 'bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-600/20'
  },
  'Khác': {
    shortLabel: 'Đa dịch vụ',
    topBar: 'border-t-4 border-t-sky-500',
    cardBg: 'bg-sky-50/90',
    cardBorder: 'border-sky-200 hover:border-sky-400',
    cardAccentLeft: 'border-l-4 border-l-sky-500',
    avatar: 'bg-sky-100 text-sky-800 ring-1 ring-sky-300',
    tierBadge: 'bg-sky-100 text-sky-800 ring-1 ring-inset ring-sky-600/20',
    codeBadge: 'bg-white text-sky-800 border border-sky-200',
    totalText: 'text-sky-800',
    dot: 'bg-sky-500',
    connectorBg: 'bg-sky-300',
    legendPill: 'bg-sky-50 text-sky-800 ring-1 ring-inset ring-sky-600/20'
  }
};

function getCategoryTheme(category = 'Nha khoa') {
  return CATEGORY_THEMES[category] || CATEGORY_THEMES['Khác'];
}

function getInitial(name = '') {
  const trimmed = String(name || '').trim();
  if (!trimmed) return 'Đ';
  return trimmed.charAt(0).toLocaleUpperCase('vi');
}

function buildBusinessBookingLink(code = '') {
  const clean = String(code || '').trim().toUpperCase();
  if (!clean) return '';
  return `https://onetouch-toanmygroup.cloud/dat-lich?partner=${encodeURIComponent(clean)}`;
}

const QUICK_BP_TEMPLATES = [
  {
    name: 'Salon tóc Newhair',
    code: 'NEWHAIR',
    category: 'Salon tóc',
    description: 'Đối tác Kinh doanh Salon tóc & Phục hồi Keratin chuyên nghiệp trong hệ sinh thái Toàn Mỹ.'
  },
  {
    name: 'Viện Chăm Sóc Da & Spa Toàn Mỹ',
    code: 'TMSPA',
    category: 'Spa & Làm đẹp',
    description: 'Chăm sóc da chuyên sâu, trẻ hóa & liệu trình thư giãn công nghệ cao.'
  },
  {
    name: 'Thẩm Mỹ Quốc Tế Toàn Mỹ',
    code: 'TMAESTH',
    category: 'Thẩm mỹ',
    description: 'Viện thẩm mỹ công nghệ cao liên kết đặc quyền VIP hệ sinh thái.'
  }
];

export default function BusinessPartnersView({
  selectedMonth = '',
  businessPartners = [],
  services = [],
  visits = [],
  customers = [],
  onSaveBusinessPartner,
  onDeleteBusinessPartner,
  onOpenManageServicesForPartner,
  showToast = () => {}
}) {
  const { role } = useAuth();
  const canManageBp = can(role, 'manageBusinessPartners') || can(role, 'manageServices');
  const canSeeRevenue = can(role, 'viewSystemRevenue');

  // Chuyển đổi 2 chế độ xem đồng bộ 100% với Tab Cộng tác viên: 'tree' (Dạng Cây) | 'list' (Dạng Bảng)
  const [viewMode, setViewMode] = useState('tree');

  // Filter cho Dạng Cây
  const [selectedChainBpId, setSelectedChainBpId] = useState('ALL');
  const [collapsedUnits, setCollapsedUnits] = useState({});
  const [collapsedServiceTrees, setCollapsedServiceTrees] = useState({});

  // Filter cho Dạng Bảng
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  // Modal Thêm / Sửa Đối tác Kinh doanh (đồng bộ UX/UI PartnerModal)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBp, setEditingBp] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [copiedModalLink, setCopiedModalLink] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    code: '',
    category: 'Salon tóc',
    phone: '',
    address: '',
    description: '',
    active: true
  });

  const customerMap = useMemo(() => new Map((customers || []).map(c => [c.id, c])), [customers]);

  // Tính toán đầy đủ số liệu Kỳ đối soát (selectedMonth) & Tích lũy trọn đời cho từng Đối tác Kinh doanh và từng Gói dịch vụ
  const statsByBp = useMemo(() => {
    const map = new Map();
    businessPartners.forEach(bp => {
      map.set(bp.id, {
        services: [],
        serviceStatsMap: new Map(),
        periodVisitsCount: 0,
        allVisitsCount: 0,
        uniqueCustomers: new Set(),
        periodRevenue: 0,
        totalRevenue: 0,
        periodCommission: 0,
        totalCommission: 0
      });
    });

    services.forEach(s => {
      const bpId = s.businessPartnerId || DEFAULT_BUSINESS_PARTNER_ID;
      if (!map.has(bpId)) {
        map.set(bpId, {
          services: [],
          serviceStatsMap: new Map(),
          periodVisitsCount: 0,
          allVisitsCount: 0,
          uniqueCustomers: new Set(),
          periodRevenue: 0,
          totalRevenue: 0,
          periodCommission: 0,
          totalCommission: 0
        });
      }
      const entry = map.get(bpId);
      entry.services.push(s);
      entry.serviceStatsMap.set(String(s.name || '').toLowerCase(), {
        visitCount: 0,
        periodRevenue: 0,
        totalRevenue: 0
      });
    });

    visits.forEach(v => {
      const bpId = v.businessPartnerId || DEFAULT_BUSINESS_PARTNER_ID;
      if (!map.has(bpId)) {
        map.set(bpId, {
          services: [],
          serviceStatsMap: new Map(),
          periodVisitsCount: 0,
          allVisitsCount: 0,
          uniqueCustomers: new Set(),
          periodRevenue: 0,
          totalRevenue: 0,
          periodCommission: 0,
          totalCommission: 0
        });
      }
      const entry = map.get(bpId);
      const amt = Math.round(Number(v.amount) || 0);
      const isPeriod = selectedMonth && v.occurredAt && v.occurredAt.slice(0, 7) === selectedMonth;

      const cust = customerMap.get(v.customerId);
      const depth = Math.max(1, parseInt(cust?.depth, 10) || 1);
      const { ctvRate } = getCommissionRatesByCustomerDepth(depth);
      const commAmt = Math.round((amt * ctvRate) / 100);

      entry.allVisitsCount += 1;
      entry.totalRevenue += amt;
      entry.totalCommission += commAmt;
      if (v.customerId) entry.uniqueCustomers.add(v.customerId);

      if (isPeriod) {
        entry.periodVisitsCount += 1;
        entry.periodRevenue += amt;
        entry.periodCommission += commAmt;
      }

      const svcKey = String(v.serviceName || v.package || cust?.treatment || '').toLowerCase();
      if (svcKey && entry.serviceStatsMap.has(svcKey)) {
        const sStat = entry.serviceStatsMap.get(svcKey);
        sStat.visitCount += 1;
        sStat.totalRevenue += amt;
        if (isPeriod) sStat.periodRevenue += amt;
      }
    });

    return map;
  }, [businessPartners, services, visits, selectedMonth, customerMap]);

  // Danh sách hiển thị ở Dạng Cây
  const visibleTreePartners = useMemo(() => {
    if (selectedChainBpId === 'ALL') return businessPartners;
    const found = businessPartners.find(bp => bp.id === selectedChainBpId);
    return found ? [found] : businessPartners;
  }, [businessPartners, selectedChainBpId]);

  const allUnitsCollapsed =
    visibleTreePartners.length > 0 &&
    visibleTreePartners.every(bp => Boolean(collapsedUnits[bp.id]));

  function toggleUnitCollapse(bpId) {
    setCollapsedUnits(prev => ({ ...prev, [bpId]: !prev[bpId] }));
  }

  function toggleServiceTreeCollapse(bpId) {
    setCollapsedServiceTrees(prev => ({ ...prev, [bpId]: !prev[bpId] }));
  }

  function handleToggleAllUnits() {
    if (allUnitsCollapsed) {
      setCollapsedUnits({});
    } else {
      const next = {};
      businessPartners.forEach(bp => {
        next[bp.id] = true;
      });
      setCollapsedUnits(next);
    }
  }

  // Danh sách lọc ở Dạng Bảng
  const filteredTableRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return businessPartners.filter(bp => {
      const matchesSearch =
        !q ||
        (bp.name || '').toLowerCase().includes(q) ||
        (bp.code || '').toLowerCase().includes(q) ||
        (bp.category || '').toLowerCase().includes(q) ||
        (bp.phone || '').includes(q) ||
        (bp.address || '').toLowerCase().includes(q);
      const matchesCat = categoryFilter === 'ALL' || bp.category === categoryFilter;
      return matchesSearch && matchesCat;
    });
  }, [businessPartners, searchTerm, categoryFilter]);

  async function handleCopyBookingLink(bp) {
    const url = buildBusinessBookingLink(bp.code);
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      showToast(`Đã sao chép Link Đặt Lịch của ${bp.name} (${bp.code})`);
    } catch {
      showToast(`Link Đặt Lịch: ${url}`);
    }
  }

  async function handleToggleActiveStatus(bp) {
    if (!canManageBp) return;
    if (bp.isDefault && bp.active !== false) {
      showToast('Đơn vị gốc mặc định (Nha Khoa Toàn Mỹ) luôn giữ trạng thái hoạt động.', 'error');
      return;
    }
    await onSaveBusinessPartner({
      ...bp,
      active: bp.active === false
    });
  }

  function openCreateModal(preset = null) {
    setEditingBp(null);
    setFormError('');
    setCopiedModalLink(false);
    if (preset) {
      setFormData({
        name: preset.name,
        code: preset.code,
        category: preset.category,
        phone: '',
        address: '',
        description: preset.description || '',
        active: true
      });
    } else {
      setFormData({
        name: '',
        code: `BP-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
        category: 'Salon tóc',
        phone: '',
        address: '',
        description: '',
        active: true
      });
    }
    setModalOpen(true);
  }

  function openEditModal(bp) {
    setEditingBp(bp);
    setFormError('');
    setCopiedModalLink(false);
    setFormData({
      name: bp.name || '',
      code: bp.code || '',
      category: bp.category || 'Nha khoa',
      phone: bp.phone || '',
      address: bp.address || '',
      description: bp.description || '',
      active: bp.active !== false
    });
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');

    const trimmedName = formData.name.trim();
    if (!trimmedName) {
      setFormError('Vui lòng nhập tên Đối tác Kinh doanh (VD: Salon tóc Newhair).');
      return;
    }

    const finalCode = (formData.code.trim() || generateBusinessPartnerCode(trimmedName)).toUpperCase();
    const duplicate = businessPartners.some(
      bp =>
        bp.id !== editingBp?.id &&
        (String(bp.code || '').toUpperCase() === finalCode ||
          String(bp.name || '').trim().toLowerCase() === trimmedName.toLowerCase())
    );
    if (duplicate) {
      setFormError('Tên hoặc Mã Đối tác Kinh doanh này đã tồn tại trong Hệ sinh thái.');
      return;
    }

    setSaving(true);
    try {
      const ok = await onSaveBusinessPartner({
        id: editingBp && isUuid(editingBp.id) ? editingBp.id : generateUuid(),
        code: finalCode,
        name: trimmedName,
        category: formData.category,
        phone: formData.phone.trim(),
        address: formData.address.trim(),
        description: formData.description.trim(),
        active: formData.active,
        isDefault: Boolean(editingBp?.isDefault)
      });
      if (ok !== false) {
        setModalOpen(false);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(bp) {
    if (bp.isDefault || bp.id === DEFAULT_BUSINESS_PARTNER_ID) return;
    const bpServicesCount = statsByBp.get(bp.id)?.services.length || 0;
    const msg =
      bpServicesCount > 0
        ? `Đối tác "${bp.name}" đang có ${bpServicesCount} gói dịch vụ. Bạn có chắc chắn muốn xóa đơn vị này khỏi danh sách?`
        : `Bạn có chắc chắn muốn xóa Đối tác Kinh doanh "${bp.name}"?`;
    if (window.confirm(msg)) {
      await onDeleteBusinessPartner(bp.id);
    }
  }

  const modalBookingUrl = buildBusinessBookingLink(formData.code);

  return (
    <div className="space-y-4">
      {/* ===================================================================== */}
      {/* TOP BAR & VIEW SWITCHER (ĐỒNG BỘ 100% VỚI TAB CỘNG TÁC VIÊN)          */}
      {/* ===================================================================== */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Hệ Sinh Thái Đối Tác Kinh Doanh {selectedMonth ? `(Kỳ ${selectedMonth})` : ''}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Mạng lưới thương hiệu cung cấp dịch vụ &amp; nhánh gói dịch vụ riêng — Dùng chung tệp khách hàng &amp; tích lũy VIP
          </p>
        </div>

        <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-md p-1 text-xs self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setViewMode('tree')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded transition-colors cursor-pointer ${
              viewMode === 'tree'
                ? 'bg-sky-50 text-sky-700 font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Network className="w-3.5 h-3.5" />
            <span>Dạng Cây (Tree)</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded transition-colors cursor-pointer ${
              viewMode === 'list'
                ? 'bg-sky-50 text-sky-700 font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>Dạng Bảng (List)</span>
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* CHẾ ĐỘ 1: DẠNG CÂY (TREE) — ĐỐI TÁC KINH DOANH -> NHÁNH GÓI DỊCH VỤ    */}
      {/* ===================================================================== */}
      {viewMode === 'tree' ? (
        <div className="space-y-4">
          {/* Sky Policy Banner — đồng bộ 100% PartnerTree */}
          <div className="bg-sky-50 border border-sky-200 rounded-lg p-3.5 sm:p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-full bg-sky-600 text-white flex items-center justify-center shrink-0">
                <Building2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-sky-900 text-sm">
                  Liên Minh Đối Tác Kinh Doanh &amp; Cây Gói Dịch Vụ Hệ Sinh Thái
                </h3>
                <p className="text-sky-800 mt-0.5 text-pretty">
                  Khách hàng dùng chung 1 ID đồng nhất &bull; Hoa hồng CTV tự động:{' '}
                  <strong>F1 (8%) &bull; F2 (6%) &bull; F3 (4%) &bull; F4 - Fn (3%)</strong> | Tích lũy VIP liên thông toàn hệ thống.
                </p>
              </div>
            </div>

            {canManageBp && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {!businessPartners.some(bp => bp.name.toLowerCase().includes('newhair')) && (
                  <button
                    type="button"
                    onClick={() => openCreateModal(QUICK_BP_TEMPLATES[0])}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 md:py-1.5 bg-white hover:bg-amber-50 text-amber-800 border border-amber-300 font-semibold rounded transition-colors shrink-0 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                    <span>+ Mẫu Salon tóc Newhair</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openCreateModal()}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 md:py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded transition-colors shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Thêm Đối tác KD mới</span>
                </button>
              </div>
            )}
          </div>

          {/* Tree Container */}
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 sm:p-5 space-y-4 min-h-[480px]">
            {businessPartners.length === 0 ? (
              <div className="text-center py-12 text-slate-500 text-sm">
                Chưa có Đối tác Kinh doanh nào trong Hệ sinh thái.
              </div>
            ) : (
              <>
                {/* Thanh chú giải màu Ngành dịch vụ & lọc nhanh theo từng Đơn vị */}
                <div className="flex flex-col gap-3 pb-3.5 border-b border-slate-200">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 mr-1">
                        <Layers className="w-3.5 h-3.5 text-slate-500" />
                        <span>Màu ngành dịch vụ:</span>
                      </span>
                      {Object.entries(CATEGORY_THEMES).map(([catKey, theme]) => (
                        <span
                          key={catKey}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium ${theme.legendPill}`}
                        >
                          <span className={`w-2 h-2 rounded-full ${theme.dot}`} aria-hidden="true" />
                          <span>{theme.shortLabel}</span>
                        </span>
                      ))}
                    </div>

                    {businessPartners.length > 1 && (
                      <button
                        type="button"
                        onClick={handleToggleAllUnits}
                        className="inline-flex items-center justify-center gap-1.5 self-start lg:self-auto px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors cursor-pointer shrink-0"
                      >
                        {allUnitsCollapsed ? (
                          <>
                            <ChevronsUpDown className="w-3.5 h-3.5 text-slate-500" />
                            <span>Mở rộng tất cả đơn vị</span>
                          </>
                        ) : (
                          <>
                            <ChevronsDownUp className="w-3.5 h-3.5 text-slate-500" />
                            <span>Thu gọn tất cả đơn vị</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {/* Chips chọn nhanh từng Đối tác Kinh doanh */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    <button
                      type="button"
                      onClick={() => setSelectedChainBpId('ALL')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                        selectedChainBpId === 'ALL'
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <span>Tất cả đơn vị ({businessPartners.length})</span>
                    </button>

                    {businessPartners.map((bp, idx) => {
                      const theme = getCategoryTheme(bp.category);
                      const st = statsByBp.get(bp.id);
                      const isActive = selectedChainBpId === bp.id;
                      return (
                        <button
                          key={bp.id}
                          type="button"
                          onClick={() => setSelectedChainBpId(isActive ? 'ALL' : bp.id)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${isActive ? 'bg-white' : theme.dot}`}
                            aria-hidden="true"
                          />
                          <span>
                            Đơn vị #{idx + 1}: {bp.name} ({st?.services.length || 0} gói)
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Danh sách từng Khối Đối tác Kinh doanh & Nhánh Gói dịch vụ con */}
                <div className="space-y-5">
                  {visibleTreePartners.map(bp => {
                    const originalIdx = businessPartners.findIndex(item => item.id === bp.id);
                    const unitNumber = originalIdx >= 0 ? originalIdx + 1 : 1;
                    const theme = getCategoryTheme(bp.category);
                    const st = statsByBp.get(bp.id) || {
                      services: [],
                      serviceStatsMap: new Map(),
                      periodVisitsCount: 0,
                      allVisitsCount: 0,
                      uniqueCustomers: new Set(),
                      periodRevenue: 0,
                      totalRevenue: 0,
                      periodCommission: 0,
                      totalCommission: 0
                    };

                    const isUnitCollapsed = Boolean(collapsedUnits[bp.id]);
                    const isServicesExpanded = !collapsedServiceTrees[bp.id];
                    const hasServices = st.services.length > 0;
                    const isInactive = bp.active === false;

                    return (
                      <section
                        key={bp.id}
                        className={`rounded-xl border border-slate-200 bg-slate-50/60 overflow-hidden ${theme.topBar}`}
                      >
                        {/* Header nhận diện từng Khối Đối tác Kinh doanh */}
                        <div className="bg-white border-b border-slate-200/80 px-3.5 py-2.5 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <button
                              type="button"
                              onClick={() => toggleUnitCollapse(bp.id)}
                              aria-expanded={!isUnitCollapsed}
                              className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 flex items-center justify-center text-slate-600 shrink-0 cursor-pointer transition-colors"
                              title={isUnitCollapsed ? 'Mở rộng khối đơn vị này' : 'Thu gọn khối đơn vị này'}
                            >
                              {isUnitCollapsed ? (
                                <ChevronRight className="w-4 h-4" />
                              ) : (
                                <ChevronDown className="w-4 h-4" />
                              )}
                            </button>

                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold shrink-0 ${theme.tierBadge}`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${theme.dot}`} aria-hidden="true" />
                              <span>{bp.isDefault ? 'Đơn vị Gốc' : `Đơn vị #${unitNumber}`}</span>
                            </span>

                            <div className="min-w-0 truncate">
                              <span className="font-bold text-slate-900 text-sm">{bp.name}</span>
                              <span className="text-slate-500 text-xs font-mono ml-1.5">({bp.code})</span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs pl-9 sm:pl-0">
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium tabular-nums">
                              {st.services.length} gói dịch vụ &bull; {st.uniqueCustomers.size} khách hàng
                            </span>
                            {canSeeRevenue && (
                              <span className="text-slate-600 tabular-nums">
                                Doanh thu kỳ:{' '}
                                <strong className="text-slate-900">{formatVND(st.periodRevenue)}</strong>
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Thân cây: Thẻ Gốc Đối tác Kinh doanh -> Các nhánh con Gói Dịch Vụ */}
                        {!isUnitCollapsed && (
                          <div className="p-3 sm:p-5 overflow-x-auto">
                            <div className="min-w-fit">
                              {/* Root Card của Đối tác Kinh doanh (cùng bố cục với TreeNode trong PartnerTree) */}
                              <div
                                className={`inline-block min-w-[290px] sm:min-w-[390px] max-w-[470px] w-full sm:w-auto border rounded-xl p-3.5 sm:p-4 transition-colors text-xs ${theme.cardBg} ${theme.cardBorder} ${theme.cardAccentLeft} ${
                                  isInactive ? 'opacity-75' : ''
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2.5">
                                  <div className="flex items-start gap-2.5 min-w-0">
                                    {hasServices ? (
                                      <button
                                        type="button"
                                        onClick={() => toggleServiceTreeCollapse(bp.id)}
                                        aria-expanded={isServicesExpanded}
                                        className="w-6 h-6 mt-0.5 rounded-md bg-white/90 hover:bg-white border border-slate-200/80 flex items-center justify-center text-slate-700 shrink-0 cursor-pointer transition-colors"
                                        title={isServicesExpanded ? 'Thu gọn danh mục gói dịch vụ' : 'Mở rộng danh mục gói dịch vụ'}
                                      >
                                        {isServicesExpanded ? (
                                          <ChevronDown className="w-3.5 h-3.5" />
                                        ) : (
                                          <ChevronRight className="w-3.5 h-3.5" />
                                        )}
                                      </button>
                                    ) : (
                                      <span
                                        aria-hidden="true"
                                        className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${theme.avatar}`}
                                      >
                                        {getInitial(bp.name)}
                                      </span>
                                    )}

                                    <div className="min-w-0">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => canManageBp && openEditModal(bp)}
                                          className={`font-bold text-slate-900 text-sm text-left ${
                                            canManageBp ? 'hover:underline cursor-pointer' : 'cursor-default'
                                          }`}
                                        >
                                          {bp.name}
                                        </button>
                                        <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded font-semibold ${theme.codeBadge}`}>
                                          {bp.code}
                                        </span>
                                        {bp.isDefault && (
                                          <span className="inline-flex items-center gap-0.5 text-[10px] bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20 px-1.5 py-0.5 rounded font-semibold">
                                            <ShieldCheck className="w-2.5 h-2.5" />
                                            <span>Mặc định</span>
                                          </span>
                                        )}
                                        {isInactive && (
                                          <span className="text-[10px] bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded font-semibold">
                                            Tạm ngưng
                                          </span>
                                        )}
                                      </div>

                                      <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[11px] text-slate-600">
                                        {bp.address ? (
                                          <span className="inline-flex items-center gap-1 truncate max-w-[260px]">
                                            <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                                            <span className="truncate">{bp.address}</span>
                                          </span>
                                        ) : (
                                          <span className="line-clamp-1">
                                            {bp.description || `Đơn vị cung cấp dịch vụ ${bp.category}`}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>

                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 whitespace-nowrap ${theme.tierBadge}`}>
                                    {bp.category}
                                  </span>
                                </div>

                                {/* 2 ô Snapshot số liệu nền trắng nổi bật trên thẻ màu (giống hệt PartnerTree) */}
                                <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] tabular-nums">
                                  <div className="bg-white/95 p-2 rounded-lg border border-slate-200/70">
                                    <span className="text-slate-600 block text-[10px]">
                                      {canSeeRevenue
                                        ? `Doanh thu kỳ ${selectedMonth || 'hiện tại'}:`
                                        : `Lượt phục vụ kỳ ${selectedMonth || 'hiện tại'}:`}
                                    </span>
                                    <span className="font-bold text-slate-900">
                                      {canSeeRevenue
                                        ? formatVND(st.periodRevenue)
                                        : `${st.periodVisitsCount} lượt`}
                                    </span>
                                  </div>
                                  <div className="bg-white/95 p-2 rounded-lg border border-slate-200/70">
                                    <span className="text-slate-600 block text-[10px]">
                                      {canSeeRevenue ? 'Tổng doanh thu tích lũy:' : 'Tổng khách đã phục vụ:'}
                                    </span>
                                    <span className={`font-bold ${theme.totalText}`}>
                                      {canSeeRevenue
                                        ? formatVND(st.totalRevenue)
                                        : `${st.uniqueCustomers.size} khách (${st.allVisitsCount} lượt)`}
                                    </span>
                                  </div>
                                </div>

                                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1 text-[11px] px-0.5 tabular-nums">
                                  <div className="text-slate-700">
                                    {canSeeRevenue ? (
                                      <span>
                                        Hoa hồng CTV kỳ:{' '}
                                        <strong className="text-emerald-700">{formatVND(st.periodCommission)}</strong>
                                      </span>
                                    ) : (
                                      <span>
                                        Danh mục riêng: <strong className="text-slate-900">{st.services.length} gói</strong>
                                      </span>
                                    )}
                                  </div>
                                  <div className="font-bold text-slate-900 text-xs">
                                    Khách chung:{' '}
                                    <span className={theme.totalText}>
                                      {st.uniqueCustomers.size} KH ({st.allVisitsCount} lượt)
                                    </span>
                                  </div>
                                </div>

                                {/* Thanh thao tác cuối thẻ — đồng bộ Link ĐL / Chi tiết / + Thêm gói */}
                                <div className="mt-3 pt-2.5 border-t border-slate-900/10 flex items-center justify-between gap-2 text-[11px]">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className="text-slate-600 font-mono text-[11px] truncate">
                                      {bp.phone || 'Chưa có Hotline'}
                                    </span>
                                    {hasServices && !isServicesExpanded && (
                                      <button
                                        type="button"
                                        onClick={() => toggleServiceTreeCollapse(bp.id)}
                                        className="px-1.5 py-0.5 rounded bg-white text-slate-700 border border-slate-200 text-[10px] font-semibold hover:bg-slate-50 cursor-pointer shrink-0 tabular-nums"
                                      >
                                        +{st.services.length} gói DV
                                      </button>
                                    )}
                                  </div>

                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => handleCopyBookingLink(bp)}
                                      className="inline-flex items-center gap-1 text-emerald-800 hover:text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 px-2 py-1 rounded-md font-medium transition-colors cursor-pointer"
                                      title={`Sao chép Link đặt lịch của ${bp.name}`}
                                    >
                                      <Link2 className="w-3 h-3" />
                                      <span>Link ĐL</span>
                                    </button>

                                    {canManageBp && (
                                      <button
                                        type="button"
                                        onClick={() => openEditModal(bp)}
                                        className="text-slate-700 hover:text-slate-900 bg-white/90 hover:bg-white border border-slate-200/80 px-2 py-1 rounded-md font-medium transition-colors cursor-pointer"
                                      >
                                        Chi tiết
                                      </button>
                                    )}

                                    {canManageBp && onOpenManageServicesForPartner && (
                                      <button
                                        type="button"
                                        onClick={() => onOpenManageServicesForPartner(bp.id)}
                                        className="inline-flex items-center gap-1 text-sky-800 hover:text-sky-900 bg-white hover:bg-sky-50 border border-sky-200 px-2 py-1 rounded-md font-semibold transition-colors cursor-pointer"
                                      >
                                        <Plus className="w-3 h-3" />
                                        <span>Thêm gói</span>
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {/* Các nhánh con: Danh sách Gói Dịch Vụ Riêng nối trục dọc & nhánh ngang chuẩn PartnerTree */}
                              {hasServices && isServicesExpanded && (
                                <ul className="ml-3 sm:ml-5">
                                  {st.services.map((svc, idx) => {
                                    const isLast = idx === st.services.length - 1;
                                    const svcStat = st.serviceStatsMap.get(
                                      String(svc.name || '').toLowerCase()
                                    ) || { visitCount: 0, periodRevenue: 0, totalRevenue: 0 };

                                    return (
                                      <li key={svc.id} className="relative pl-4 sm:pl-7 pt-2.5">
                                        <span
                                          aria-hidden="true"
                                          className={`absolute left-0 top-0 w-0.5 ${theme.connectorBg} ${
                                            isLast ? 'h-8' : 'bottom-0'
                                          }`}
                                        />
                                        <span
                                          aria-hidden="true"
                                          className={`absolute left-0 top-8 h-0.5 w-4 sm:w-7 ${theme.connectorBg}`}
                                        />

                                        <div className="inline-flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 min-w-[260px] sm:min-w-[380px] max-w-[520px] bg-white border border-slate-200 hover:border-sky-300 rounded-xl px-3.5 py-2.5 shadow-2xs transition-colors text-xs">
                                          <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                              <Tag className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                                              <span className="font-bold text-slate-900 truncate">
                                                {svc.name}
                                              </span>
                                              {svc.code && (
                                                <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 border border-slate-200">
                                                  {svc.code}
                                                </span>
                                              )}
                                            </div>
                                            <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-2 tabular-nums">
                                              <span>
                                                Giá niêm yết:{' '}
                                                <strong className="text-sky-700">
                                                  {formatVND(svc.defaultPrice)}
                                                </strong>
                                              </span>
                                              <span>&bull;</span>
                                              <span>{svcStat.visitCount} lượt dùng</span>
                                              {canSeeRevenue && svcStat.totalRevenue > 0 && (
                                                <>
                                                  <span>&bull;</span>
                                                  <span className="text-emerald-700 font-semibold">
                                                    DT: {formatVND(svcStat.totalRevenue)}
                                                  </span>
                                                </>
                                              )}
                                            </div>
                                          </div>

                                          {canManageBp && onOpenManageServicesForPartner && (
                                            <button
                                              type="button"
                                              onClick={() => onOpenManageServicesForPartner(bp.id)}
                                              className="self-start sm:self-center px-2 py-1 rounded-md text-[11px] font-medium text-slate-600 hover:text-sky-700 bg-slate-50 hover:bg-sky-50 border border-slate-200 transition-colors shrink-0 cursor-pointer"
                                            >
                                              Quản lý gói
                                            </button>
                                          )}
                                        </div>
                                      </li>
                                    );
                                  })}
                                </ul>
                              )}
                            </div>
                          </div>
                        )}
                      </section>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      ) : (
        /* =================================================================== */
        /* CHẾ ĐỘ 2: DẠNG BẢNG (LIST) — ĐỒNG BỘ 100% VỚI PARTNERLIST.JSX       */
        /* =================================================================== */
        <div className="bg-white border border-slate-200 rounded-lg shadow-xs">
          {/* Thanh tìm kiếm, lọc ngành & nút Thêm mới */}
          <div className="p-3.5 sm:p-4 border-b border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
              <div className="relative w-full sm:w-72">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Tìm theo tên đối tác KD, mã đơn vị, SĐT..."
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-base sm:text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-sky-500"
                />
              </div>

              <select
                value={categoryFilter}
                onChange={e => setCategoryFilter(e.target.value)}
                className="w-full sm:w-auto text-base sm:text-xs border border-slate-300 rounded-md py-1.5 px-2.5 bg-white focus:outline-none focus:ring-1 focus:ring-sky-500"
              >
                <option value="ALL">Tất cả ngành dịch vụ</option>
                {BUSINESS_CATEGORIES.map(c => (
                  <option key={c.id} value={c.id}>
                    Ngành: {c.id}
                  </option>
                ))}
              </select>
            </div>

            {canManageBp && (
              <div className="flex items-center gap-2 shrink-0">
                {!businessPartners.some(bp => bp.name.toLowerCase().includes('newhair')) && (
                  <button
                    type="button"
                    onClick={() => openCreateModal(QUICK_BP_TEMPLATES[0])}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-300 rounded-md transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                    <span>+ Mẫu Newhair</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openCreateModal()}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-md transition-colors shrink-0 shadow-xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Thêm Đối tác KD mới</span>
                </button>
              </div>
            )}
          </div>

          {/* Bảng dữ liệu chuẩn PartnerList */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left min-w-[56rem]">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 whitespace-nowrap">
                <tr>
                  <th className="py-2.5 px-3 sm:px-4">Đối tác Kinh doanh</th>
                  <th className="py-2.5 px-3 sm:px-4">Ngành dịch vụ</th>
                  <th className="py-2.5 px-3 sm:px-4 text-center">Gói dịch vụ riêng</th>
                  <th className="py-2.5 px-3 sm:px-4 text-center">Khách phục vụ</th>
                  {canSeeRevenue && (
                    <>
                      <th className="py-2.5 px-3 sm:px-4 text-right">
                        Doanh thu kỳ {selectedMonth ? `(${selectedMonth})` : ''}
                      </th>
                      <th className="py-2.5 px-3 sm:px-4 text-right">Hoa hồng CTV kỳ</th>
                      <th className="py-2.5 px-3 sm:px-4 text-right font-bold text-slate-900">
                        Tổng DT tích lũy
                      </th>
                    </>
                  )}
                  <th className="py-2.5 px-3 sm:px-4 text-center">Trạng thái</th>
                  <th className="py-2.5 px-3 sm:px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTableRows.length === 0 ? (
                  <tr>
                    <td colSpan={canSeeRevenue ? 9 : 6} className="py-8 text-center text-slate-400">
                      Không tìm thấy Đối tác Kinh doanh nào phù hợp.
                    </td>
                  </tr>
                ) : (
                  filteredTableRows.map(bp => {
                    const st = statsByBp.get(bp.id) || {
                      services: [],
                      periodVisitsCount: 0,
                      allVisitsCount: 0,
                      uniqueCustomers: new Set(),
                      periodRevenue: 0,
                      totalRevenue: 0,
                      periodCommission: 0
                    };
                    const theme = getCategoryTheme(bp.category);
                    const isActive = bp.active !== false;

                    return (
                      <tr key={bp.id} className="hover:bg-slate-50 transition-colors whitespace-nowrap">
                        {/* Cột 1: Đối tác Kinh doanh */}
                        <td className="py-3 px-3 sm:px-4">
                          <div className="font-bold text-slate-900">{bp.name}</div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                            <span className="font-mono text-[11px] text-slate-500">{bp.code}</span>
                            {bp.isDefault && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 py-0.2 rounded font-semibold">
                                <ShieldCheck className="w-2.5 h-2.5" />
                                <span>Đơn vị gốc</span>
                              </span>
                            )}
                            {bp.phone && (
                              <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded font-mono">
                                {bp.phone}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Cột 2: Ngành dịch vụ */}
                        <td className="py-3 px-3 sm:px-4">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${theme.legendPill}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${theme.dot}`} />
                            <span>{bp.category}</span>
                          </span>
                        </td>

                        {/* Cột 3: Gói dịch vụ riêng */}
                        <td className="py-3 px-3 sm:px-4 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              canManageBp &&
                              onOpenManageServicesForPartner &&
                              onOpenManageServicesForPartner(bp.id)
                            }
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold border transition-colors tabular-nums ${
                              canManageBp
                                ? 'bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100 cursor-pointer'
                                : 'bg-slate-100 text-slate-700 border-slate-200 cursor-default'
                            }`}
                            title="Bấm để xem & thêm gói dịch vụ riêng của đơn vị này"
                          >
                            <Tag className="w-3 h-3" />
                            <span>{st.services.length} gói</span>
                          </button>
                        </td>

                        {/* Cột 4: Khách phục vụ */}
                        <td className="py-3 px-3 sm:px-4 text-center tabular-nums">
                          <span className="font-semibold text-slate-800">{st.uniqueCustomers.size} KH</span>
                          <span className="text-[11px] text-slate-400 ml-1">({st.allVisitsCount} lượt)</span>
                        </td>

                        {/* Cột 5, 6, 7: Tài chính (Admin & Accountant) */}
                        {canSeeRevenue && (
                          <>
                            <td className="py-3 px-3 sm:px-4 text-right font-medium text-slate-800 tabular-nums">
                              {formatVND(st.periodRevenue)}
                            </td>
                            <td className="py-3 px-3 sm:px-4 text-right font-medium text-emerald-700 tabular-nums">
                              {formatVND(st.periodCommission)}
                            </td>
                            <td className="py-3 px-3 sm:px-4 text-right font-bold text-sky-700 text-sm tabular-nums">
                              {formatVND(st.totalRevenue)}
                            </td>
                          </>
                        )}

                        {/* Cột 8: Trạng thái */}
                        <td className="py-3 px-3 sm:px-4 text-center">
                          {isActive ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              <span>Hoạt động</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                              <Clock className="w-3 h-3 text-amber-500" />
                              <span>Tạm ngưng</span>
                            </span>
                          )}
                        </td>

                        {/* Cột 9: Thao tác (đồng bộ 100% nút thao tác của PartnerList) */}
                        <td className="py-3 px-3 sm:px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {canManageBp && onOpenManageServicesForPartner && (
                              <button
                                type="button"
                                onClick={() => onOpenManageServicesForPartner(bp.id)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 transition-colors cursor-pointer"
                                title={`Quản lý Gói dịch vụ riêng của ${bp.name}`}
                              >
                                <PackagePlus className="w-3 h-3" />
                                <span>Gói DV</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleCopyBookingLink(bp)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors cursor-pointer"
                              title={`Sao chép Link đặt lịch (${bp.code})`}
                            >
                              <Link2 className="w-3 h-3" />
                              <span>Link ĐL</span>
                            </button>

                            {canManageBp && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditModal(bp)}
                                  className="p-1.5 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-800 cursor-pointer"
                                  title="Sửa hồ sơ Đối tác Kinh doanh"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>

                                {!bp.isDefault && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleToggleActiveStatus(bp)}
                                      className={`p-1.5 rounded transition-colors cursor-pointer ${
                                        isActive
                                          ? 'text-emerald-600 hover:bg-emerald-50'
                                          : 'text-slate-400 hover:bg-slate-100'
                                      }`}
                                      title={
                                        isActive
                                          ? 'Đang hoạt động (Bấm để tạm dừng)'
                                          : 'Đang tạm dừng (Bấm để kích hoạt)'
                                      }
                                    >
                                      {isActive ? (
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                      ) : (
                                        <XCircle className="w-3.5 h-3.5" />
                                      )}
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => handleDelete(bp)}
                                      className="p-1.5 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-600 cursor-pointer"
                                      title="Xóa Đối tác Kinh doanh"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL THÊM / SỬA ĐỐI TÁC KINH DOANH (ĐỒNG BỘ UX/UI PARTNERMODAL.JSX)  */}
      {/* ===================================================================== */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-xl border border-slate-200 max-w-2xl w-full my-4 sm:my-6 max-h-[94vh] sm:max-h-[90vh] flex flex-col overflow-hidden shadow-xl animate-in fade-in zoom-in-95 duration-100">
            {/* Modal Header */}
            <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-200 flex items-center justify-between shrink-0 bg-slate-50/70">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  {editingBp
                    ? 'Chỉnh Sửa Hồ Sơ Đối Tác Kinh Doanh'
                    : 'Thêm Đối Tác Kinh Doanh Mới Vào Hệ Sinh Thái'}
                </h3>
                <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                  Sở hữu danh mục gói dịch vụ riêng — Chia sẻ tệp khách hàng chung &amp; hoa hồng CTV tự động
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-7 h-7 rounded flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 text-xs">
              <div className="p-3.5 sm:p-5 space-y-3.5 sm:space-y-4 overflow-y-auto flex-1">
                {formError && (
                  <div className="p-3 rounded bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                    <span>{formError}</span>
                  </div>
                )}

                {/* Gợi ý điền nhanh mẫu thương hiệu mới khi thêm mới */}
                {!editingBp && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
                    <span className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                      <span>Điền nhanh mẫu thương hiệu Hệ sinh thái:</span>
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_BP_TEMPLATES.map(tpl => (
                        <button
                          key={tpl.code}
                          type="button"
                          onClick={() =>
                            setFormData(prev => ({
                              ...prev,
                              name: tpl.name,
                              code: tpl.code,
                              category: tpl.category,
                              description: tpl.description
                            }))
                          }
                          className="px-2.5 py-1 rounded-md bg-white hover:bg-sky-50 text-slate-700 hover:text-sky-700 border border-slate-200 hover:border-sky-300 text-[11px] font-medium transition-colors cursor-pointer"
                        >
                          + {tpl.name} ({tpl.code})
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Tên Đối tác Kinh doanh <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={e => {
                        const nextName = e.target.value;
                        setFormData(prev => ({
                          ...prev,
                          name: nextName,
                          code:
                            !editingBp &&
                            (!prev.code ||
                              prev.code.startsWith('BP-') ||
                              prev.code === generateBusinessPartnerCode(prev.name))
                              ? generateBusinessPartnerCode(nextName)
                              : prev.code
                        }));
                      }}
                      placeholder="VD: Salon tóc Newhair"
                      className="w-full px-3 py-2 sm:py-1.5 border border-slate-300 rounded text-base sm:text-xs focus:ring-1 focus:ring-sky-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Mã Đối tác Kinh doanh (Code) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      disabled={Boolean(editingBp?.isDefault)}
                      value={formData.code}
                      onChange={e => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                      placeholder="VD: NEWHAIR"
                      className="w-full px-3 py-2 sm:py-1.5 border border-slate-300 rounded font-mono text-base sm:text-xs focus:ring-1 focus:ring-sky-500 focus:outline-none uppercase disabled:bg-slate-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Lĩnh vực / Ngành dịch vụ <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={formData.category}
                      onChange={e => setFormData({ ...formData, category: e.target.value })}
                      className="w-full px-3 py-2 sm:py-1.5 border border-slate-300 rounded bg-white text-base sm:text-xs focus:ring-1 focus:ring-sky-500 focus:outline-none"
                    >
                      {BUSINESS_CATEGORIES.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Hotline / Số điện thoại</label>
                    <input
                      type="tel"
                      value={formData.phone}
                      onChange={e => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="09xx xxx xxx"
                      className="w-full px-3 py-2 sm:py-1.5 border border-slate-300 rounded text-base sm:text-xs focus:ring-1 focus:ring-sky-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Địa chỉ cơ sở / Chi nhánh</label>
                  <input
                    type="text"
                    value={formData.address}
                    onChange={e => setFormData({ ...formData, address: e.target.value })}
                    placeholder="VD: 120 Phố Huế / Quận 1, TP.HCM"
                    className="w-full px-3 py-2 sm:py-1.5 border border-slate-300 rounded text-base sm:text-xs focus:ring-1 focus:ring-sky-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Mô tả thương hiệu &amp; Chính sách ưu đãi liên kết VIP
                  </label>
                  <textarea
                    rows={2}
                    value={formData.description}
                    onChange={e => setFormData({ ...formData, description: e.target.value })}
                    placeholder="VD: Chuyên tạo mẫu tóc, uốn nhuộm phục hồi Keratin — Giảm 10% cho thành viên VIP Vàng & Kim Cương..."
                    className="w-full px-3 py-2 sm:py-1.5 border border-slate-300 rounded text-base sm:text-xs focus:ring-1 focus:ring-sky-500 focus:outline-none"
                  />
                </div>

                {/* Trạng thái vận hành trong Hệ sinh thái */}
                {!editingBp?.isDefault && (
                  <div className="p-3 bg-emerald-50/60 border border-emerald-200 rounded-lg flex items-center justify-between gap-3">
                    <div>
                      <label className="font-semibold text-slate-800 text-xs block cursor-pointer" htmlFor="bpActiveToggle">
                        Kích hoạt nhận đặt lịch &amp; ghi nhận chi tiêu trên CRM
                      </label>
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        Khi bật, Lễ tân có thể chọn Đối tác Kinh doanh này khi tiếp nhận khách hàng và tạo Thẻ Voucher 4K.
                      </p>
                    </div>
                    <input
                      id="bpActiveToggle"
                      type="checkbox"
                      checked={Boolean(formData.active)}
                      onChange={e => setFormData({ ...formData, active: e.target.checked })}
                      className="w-4 h-4 text-sky-600 rounded border-slate-300 focus:ring-sky-500 cursor-pointer"
                    />
                  </div>
                )}

                {/* Khung Link Đặt Lịch Đối Tác Kinh Doanh (tương đồng 100% khung Link Giới Thiệu trong PartnerModal) */}
                {modalBookingUrl && (
                  <div className="p-3 bg-sky-50/70 border border-sky-200 rounded-lg space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sky-900 flex items-center gap-1.5">
                        <Link2 className="w-3.5 h-3.5 text-sky-600" />
                        <span>Link Đặt Lịch Thương Hiệu (OneTouch Ecosystem)</span>
                      </span>
                      <span className="text-[10px] text-sky-700">
                        {editingBp ? 'Sẵn sàng chia sẻ' : 'Có hiệu lực ngay sau khi lưu'}
                      </span>
                    </div>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={modalBookingUrl}
                        onClick={e => e.target.select()}
                        className="w-full sm:flex-1 px-2.5 py-1.5 bg-white border border-sky-200 rounded font-mono text-base sm:text-[11px] text-slate-700 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(modalBookingUrl);
                            setCopiedModalLink(true);
                            setTimeout(() => setCopiedModalLink(false), 2000);
                          } catch {
                            // ignore
                          }
                        }}
                        className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs sm:text-[11px] font-semibold bg-sky-600 hover:bg-sky-700 text-white rounded transition-colors shrink-0 cursor-pointer"
                      >
                        {copiedModalLink ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedModalLink ? 'Đã chép' : 'Sao chép'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2 shrink-0">
                <div>
                  {editingBp && onOpenManageServicesForPartner && (
                    <button
                      type="button"
                      onClick={() => {
                        const targetId = editingBp.id;
                        setModalOpen(false);
                        onOpenManageServicesForPartner(targetId);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded transition-colors cursor-pointer"
                    >
                      <PackagePlus className="w-3.5 h-3.5" />
                      <span>Quản lý Gói dịch vụ của đơn vị này</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-200/70 rounded transition-colors"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:bg-sky-400 rounded transition-colors shadow-sm cursor-pointer"
                  >
                    {saving
                      ? 'Đang lưu...'
                      : editingBp
                        ? 'Cập nhật Đối tác KD'
                        : 'Lưu Đối tác KD mới'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
