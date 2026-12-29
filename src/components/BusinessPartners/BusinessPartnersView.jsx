import React, { useState, useMemo } from 'react';
import {
  Building2,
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
  Users,
  Layers,
  ShieldCheck,
  AlertCircle,
  PackagePlus
} from 'lucide-react';
import { formatVND } from '../../utils/formatters';
import { useAuth } from '../../context/AuthContext';
import { can } from '../../config/permissions';
import {
  BUSINESS_CATEGORIES,
  DEFAULT_BUSINESS_PARTNER_ID,
  generateBusinessPartnerCode,
  getBusinessCategoryBadgeClass
} from '../../utils/ecosystem';
import { generateUuid, isUuid } from '../../utils/uuid';

export default function BusinessPartnersView({
  businessPartners = [],
  services = [],
  visits = [],
  customers = [],
  onSaveBusinessPartner,
  onDeleteBusinessPartner,
  onOpenManageServicesForPartner
}) {
  const { role } = useAuth();
  const canManageBp = can(role, 'manageBusinessPartners') || can(role, 'manageServices');
  const canSeeRevenue = can(role, 'viewSystemRevenue');

  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBp, setEditingBp] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [formData, setFormData] = useState({
    name: '',
    code: '',
    category: 'Salon tóc',
    phone: '',
    address: '',
    description: '',
    active: true
  });

  // Gom thống kê gói dịch vụ, lượt chi tiêu, số khách hàng riêng biệt và doanh thu theo từng Đối tác Kinh doanh
  const statsByBp = useMemo(() => {
    const map = new Map();
    businessPartners.forEach(bp => {
      map.set(bp.id, {
        services: [],
        visitCount: 0,
        uniqueCustomers: new Set(),
        revenue: 0
      });
    });

    services.forEach(s => {
      const bpId = s.businessPartnerId || DEFAULT_BUSINESS_PARTNER_ID;
      if (!map.has(bpId)) {
        map.set(bpId, { services: [], visitCount: 0, uniqueCustomers: new Set(), revenue: 0 });
      }
      map.get(bpId).services.push(s);
    });

    visits.forEach(v => {
      const bpId = v.businessPartnerId || DEFAULT_BUSINESS_PARTNER_ID;
      if (!map.has(bpId)) {
        map.set(bpId, { services: [], visitCount: 0, uniqueCustomers: new Set(), revenue: 0 });
      }
      const entry = map.get(bpId);
      entry.visitCount += 1;
      if (v.customerId) entry.uniqueCustomers.add(v.customerId);
      entry.revenue += Number(v.amount || 0);
    });

    return map;
  }, [businessPartners, services, visits]);

  const totalEcosystemRevenue = useMemo(
    () => visits.reduce((sum, v) => sum + Number(v.amount || 0), 0),
    [visits]
  );

  const filteredPartners = useMemo(() => {
    return businessPartners.filter(bp => {
      const q = searchTerm.trim().toLowerCase();
      const matchesSearch =
        !q ||
        (bp.name || '').toLowerCase().includes(q) ||
        (bp.code || '').toLowerCase().includes(q) ||
        (bp.category || '').toLowerCase().includes(q) ||
        (bp.address || '').toLowerCase().includes(q);
      const matchesCat = categoryFilter === 'ALL' || bp.category === categoryFilter;
      return matchesSearch && matchesCat;
    });
  }, [businessPartners, searchTerm, categoryFilter]);

  function openCreateModal(preset = null) {
    setEditingBp(null);
    setFormError('');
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
        code: '',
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
    const msg = bpServicesCount > 0
      ? `Đối tác "${bp.name}" đang có ${bpServicesCount} gói dịch vụ. Bạn có chắc chắn muốn xóa đơn vị này khỏi danh sách?`
      : `Bạn có chắc chắn muốn xóa Đối tác Kinh doanh "${bp.name}"?`;
    if (window.confirm(msg)) {
      await onDeleteBusinessPartner(bp.id);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header Banner Hệ sinh thái 3 Đối tượng */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-100 text-sky-800 border border-sky-200">
              <Sparkles className="w-3 h-3 text-sky-600" />
              Hệ Sinh Thái Đa Dịch Vụ Toàn Mỹ
            </span>
            <span className="text-[11px] text-slate-500 font-medium">
              Tệp khách hàng dùng chung • Tích lũy VIP liên thông • Hoa hồng CTV tự động
            </span>
          </div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
            <Building2 className="w-5 h-5 text-sky-600 shrink-0" />
            <span>Đối Tác Kinh Doanh Cung Cấp Dịch Vụ ({businessPartners.length} đơn vị)</span>
          </h2>
          <p className="text-xs text-slate-500">
            Mỗi Đối tác Kinh doanh quản lý danh mục Gói dịch vụ riêng, nhưng chia sẻ chung Chuỗi khách hàng, Đặc quyền VIP và cơ chế tính hoa hồng cho Cộng tác viên ban đầu.
          </p>
        </div>

        {canManageBp && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!businessPartners.some(bp => bp.name.toLowerCase().includes('newhair')) && (
              <button
                type="button"
                onClick={() =>
                  openCreateModal({
                    name: 'Salon tóc Newhair',
                    code: 'NEWHAIR',
                    category: 'Salon tóc',
                    description: 'Đối tác Kinh doanh Salon tóc & Tạo mẫu chuyên nghiệp trong hệ sinh thái Toàn Mỹ.'
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-300 rounded-lg transition-colors cursor-pointer"
                title=" Tạo nhanh mẫu Đối tác Salon tóc Newhair"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                <span>+ Mẫu Salon tóc Newhair</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => openCreateModal()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm Đối tác Kinh doanh</span>
            </button>
          </div>
        )}
      </div>

      {/* 4 Thẻ thống kê Hệ sinh thái */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-500 block">Đối tác Kinh doanh</span>
          <span className="text-xl font-bold text-slate-900 mt-1 block">{businessPartners.length} đơn vị</span>
          <span className="text-[10px] text-sky-600 font-medium mt-0.5 block">Đang kết nối hệ sinh thái</span>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-500 block">Tổng Gói dịch vụ</span>
          <span className="text-xl font-bold text-emerald-700 mt-1 block">{services.length} gói</span>
          <span className="text-[10px] text-slate-500 mt-0.5 block">Phân bổ riêng từng thương hiệu</span>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-500 block">Tệp Khách hàng chung</span>
          <span className="text-xl font-bold text-sky-700 mt-1 block">{customers.length} khách</span>
          <span className="text-[10px] text-slate-500 mt-0.5 block">1 Mã ID đồng nhất toàn hệ thống</span>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-500 block">
            {canSeeRevenue ? 'Tổng chi tiêu Hệ sinh thái' : 'Tổng lượt sử dụng dịch vụ'}
          </span>
          <span className="text-xl font-bold text-amber-700 mt-1 block truncate">
            {canSeeRevenue ? formatVND(totalEcosystemRevenue) : `${visits.length} lượt`}
          </span>
          <span className="text-[10px] text-slate-500 mt-0.5 block">
            {canSeeRevenue ? `Qua ${visits.length} lượt giao dịch` : 'Ghi nhận liên thông đa dịch vụ'}
          </span>
        </div>
      </div>

      {/* Bộ lọc tìm kiếm & Ngành nghề */}
      <div className="bg-white border border-slate-200 rounded-lg p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Tìm tên thương hiệu, mã đối tác, ngành..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-base sm:text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-sky-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter('ALL')}
            className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
              categoryFilter === 'ALL'
                ? 'bg-sky-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Tất cả ngành
          </button>
          {BUSINESS_CATEGORIES.map(cat => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                categoryFilter === cat.id
                  ? 'bg-sky-600 text-white font-semibold'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {cat.id}
            </button>
          ))}
        </div>
      </div>

      {/* Grid danh sách các Đối tác Kinh doanh */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filteredPartners.map(bp => {
          const st = statsByBp.get(bp.id) || {
            services: [],
            visitCount: 0,
            uniqueCustomers: new Set(),
            revenue: 0
          };
          const catBadge = getBusinessCategoryBadgeClass(bp.category);

          return (
            <div
              key={bp.id}
              className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs flex flex-col justify-between gap-4 hover:border-sky-300 transition-colors"
            >
              <div className="space-y-3">
                {/* Top row */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200 text-sky-700 flex items-center justify-center font-bold text-sm shrink-0">
                      {bp.name?.charAt(0)?.toUpperCase() || 'B'}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="font-bold text-slate-900 text-sm sm:text-base truncate">
                          {bp.name}
                        </h3>
                        <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                          {bp.code}
                        </span>
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${catBadge}`}>
                          {bp.category}
                        </span>
                        {bp.isDefault && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <ShieldCheck className="w-3 h-3" />
                            <span>Đơn vị gốc</span>
                          </span>
                        )}
                      </div>
                      {bp.description && (
                        <p className="text-xs text-slate-500 mt-1 line-clamp-2">{bp.description}</p>
                      )}
                    </div>
                  </div>

                  {canManageBp && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(bp)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-sky-600 hover:bg-sky-50 transition-colors"
                        title="Chỉnh sửa thông tin Đối tác Kinh doanh"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      {!bp.isDefault && bp.id !== DEFAULT_BUSINESS_PARTNER_ID && (
                        <button
                          type="button"
                          onClick={() => handleDelete(bp)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          title="Xóa Đối tác Kinh doanh"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Contact info if available */}
                {(bp.phone || bp.address) && (
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                    {bp.phone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3 h-3 text-slate-400" />
                        <span>{bp.phone}</span>
                      </span>
                    )}
                    {bp.address && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        <span>{bp.address}</span>
                      </span>
                    )}
                  </div>
                )}

                {/* Metrics bar */}
                <div className="grid grid-cols-3 gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 text-xs">
                  <div>
                    <span className="text-[10px] text-slate-500 block">Gói dịch vụ riêng</span>
                    <strong className="text-slate-900 font-bold">{st.services.length} gói</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Khách đã phục vụ</span>
                    <strong className="text-sky-700 font-bold">
                      {st.uniqueCustomers.size} KH ({st.visitCount} lượt)
                    </strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">
                      {canSeeRevenue ? 'Doanh thu ghi nhận' : 'Trạng thái'}
                    </span>
                    <strong className="text-emerald-700 font-bold truncate block">
                      {canSeeRevenue
                        ? formatVND(st.revenue)
                        : bp.active !== false
                          ? 'Đang hoạt động'
                          : 'Tạm ngưng'}
                    </strong>
                  </div>
                </div>

                {/* Preview các Gói dịch vụ riêng của Đối tác Kinh doanh này */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-slate-700 flex items-center gap-1">
                      <Tag className="w-3 h-3 text-sky-600" />
                      <span>Danh mục Gói dịch vụ của {bp.name}:</span>
                    </span>
                  </div>

                  {st.services.length === 0 ? (
                    <div className="p-2.5 rounded-lg border border-dashed border-slate-200 text-[11px] text-slate-400 text-center">
                      Chưa có gói dịch vụ nào — Bấm &ldquo;Quản lý Gói dịch vụ riêng&rdquo; để thêm gói mới.
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                      {st.services.slice(0, 6).map(svc => (
                        <span
                          key={svc.id}
                          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] bg-white border border-slate-200 text-slate-700"
                        >
                          <span className="font-medium truncate max-w-[170px]">{svc.name}</span>
                          <span className="font-bold text-emerald-700">{formatVND(svc.defaultPrice)}</span>
                        </span>
                      ))}
                      {st.services.length > 6 && (
                        <span className="px-2 py-1 rounded-md text-[11px] bg-slate-100 text-slate-600 font-semibold">
                          +{st.services.length - 6} gói khác
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Footer Action */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <span className="text-[11px] text-slate-400 flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-slate-400" />
                  <span>Liên thông Chuỗi khách &amp; VIP</span>
                </span>

                {canManageBp && onOpenManageServicesForPartner && (
                  <button
                    type="button"
                    onClick={() => onOpenManageServicesForPartner(bp.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg transition-colors cursor-pointer"
                  >
                    <PackagePlus className="w-3.5 h-3.5 text-sky-600" />
                    <span>Quản lý Gói dịch vụ riêng ({st.services.length})</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal Thêm / Chỉnh sửa Đối tác Kinh doanh */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-3 overflow-y-auto">
          <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-100">
            <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-sky-600 text-white flex items-center justify-center shrink-0">
                  <Building2 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">
                    {editingBp ? 'Chỉnh Sửa Đối Tác Kinh Doanh' : 'Thêm Đối Tác Kinh Doanh Mới Vào Hệ Sinh Thái'}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Mở rộng thương hiệu cung cấp dịch vụ dùng chung tệp khách hàng CRM
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
              {formError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2 font-medium">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">
                    Tên Đối tác Kinh doanh <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="VD: Salon tóc Newhair"
                    value={formData.name}
                    onChange={e => {
                      const nextName = e.target.value;
                      setFormData(prev => ({
                        ...prev,
                        name: nextName,
                        code: !editingBp && (!prev.code || prev.code === generateBusinessPartnerCode(prev.name))
                          ? generateBusinessPartnerCode(nextName)
                          : prev.code
                      }));
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-xs focus:ring-1 focus:ring-sky-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Mã đơn vị <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingBp?.isDefault)}
                    placeholder="VD: NEWHAIR"
                    value={formData.code}
                    onChange={e => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono uppercase text-base sm:text-xs focus:ring-1 focus:ring-sky-500 focus:outline-none disabled:bg-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Lĩnh vực / Ngành dịch vụ <span className="text-rose-500">*</span>
                </label>
                <select
                  value={formData.category}
                  onChange={e => setFormData({ ...formData, category: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-base sm:text-xs focus:ring-1 focus:ring-sky-500 focus:outline-none"
                >
                  {BUSINESS_CATEGORIES.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Hotline / Số điện thoại</label>
                  <input
                    type="tel"
                    placeholder="VD: 0909 xxx xxx"
                    value={formData.phone}
                    onChange={e => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-xs focus:ring-1 focus:ring-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Địa chỉ chi nhánh</label>
                  <input
                    type="text"
                    placeholder="VD: Quận 1, TP.HCM"
                    value={formData.address}
                    onChange={e => setFormData({ ...formData, address: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-xs focus:ring-1 focus:ring-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Mô tả dịch vụ &amp; Ưu đãi liên kết</label>
                <textarea
                  rows={2}
                  placeholder="VD: Chuyên tạo mẫu tóc, uốn nhuộm phục hồi Keratin cao cấp trong hệ sinh thái..."
                  value={formData.description}
                  onChange={e => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-xs focus:ring-1 focus:ring-sky-500 focus:outline-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-5 py-2 font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-50 rounded-lg shadow-xs transition-colors"
                >
                  <Check className="w-4 h-4" />
                  <span>{saving ? 'Đang lưu...' : editingBp ? 'Cập nhật Đối tác KD' : 'Lưu Đối tác Kinh doanh'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
