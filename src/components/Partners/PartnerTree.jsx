import React, { useState, useMemo } from 'react';
import {
  Network,
  ChevronDown,
  ChevronRight,
  Plus,
  Link2,
  ShieldCheck,
  CreditCard,
  QrCode,
  Award,
  Layers,
  ChevronsDownUp,
  ChevronsUpDown,
  UserPlus
  UserPlus,
  Users,
  Ticket,
  FileText,
  Ban,
  Eye,
  EyeOff
} from 'lucide-react';
import { buildPartnerTree } from '../../services/commissionEngine';
import { buildPartnerTree, getCommissionRatesByCustomerDepth } from '../../services/commissionEngine';
import { getCustomerVipInfo } from '../../utils/ecosystem';
import { formatVND } from '../../utils/formatters';
import { useAuth } from '../../context/AuthContext';
import { can } from '../../config/permissions';
import { isValidImageSource } from '../../utils/imageUpload';

export const TIER_THEMES = [
  {
    key: 'tier-0',
    shortLabel: 'Cấp 0: Đầu chuỗi',
    cardBg: 'bg-indigo-50/90',
    cardBorder: 'border-indigo-200 hover:border-indigo-400',
    cardAccentLeft: 'border-l-4 border-l-indigo-600',
    avatar: 'bg-indigo-100 text-indigo-800 ring-1 ring-indigo-300',
    tierBadge: 'bg-indigo-100 text-indigo-800 ring-1 ring-inset ring-indigo-600/20',
    codeBadge: 'bg-white text-indigo-800 border border-indigo-200',
    totalText: 'text-indigo-800',
    legendDot: 'bg-indigo-600',
    legendPill: 'bg-indigo-50 text-indigo-800 ring-1 ring-inset ring-indigo-600/20'
  },
  {
    key: 'tier-1',
    shortLabel: 'Cấp 1: Tuyến 1',
    cardBg: 'bg-sky-50/90',
    cardBorder: 'border-sky-200 hover:border-sky-400',
    cardAccentLeft: 'border-l-4 border-l-sky-500',
    avatar: 'bg-sky-100 text-sky-800 ring-1 ring-sky-300',
    tierBadge: 'bg-sky-100 text-sky-800 ring-1 ring-inset ring-sky-600/20',
    codeBadge: 'bg-white text-sky-800 border border-sky-200',
    totalText: 'text-sky-800',
    legendDot: 'bg-sky-500',
    legendPill: 'bg-sky-50 text-sky-800 ring-1 ring-inset ring-sky-600/20'
  },
  {
    key: 'tier-2',
    shortLabel: 'Cấp 2: Tuyến 2',
    cardBg: 'bg-teal-50/90',
    cardBorder: 'border-teal-200 hover:border-teal-400',
    cardAccentLeft: 'border-l-4 border-l-teal-500',
    avatar: 'bg-teal-100 text-teal-800 ring-1 ring-teal-300',
    tierBadge: 'bg-teal-100 text-teal-800 ring-1 ring-inset ring-teal-600/20',
    codeBadge: 'bg-white text-teal-800 border border-teal-200',
    totalText: 'text-teal-800',
    legendDot: 'bg-teal-500',
    legendPill: 'bg-teal-50 text-teal-800 ring-1 ring-inset ring-teal-600/20'
  },
  {
    key: 'tier-3',
    shortLabel: 'Cấp 3: Tuyến 3',
    cardBg: 'bg-amber-50/90',
    cardBorder: 'border-amber-200 hover:border-amber-400',
    cardAccentLeft: 'border-l-4 border-l-amber-500',
    avatar: 'bg-amber-100 text-amber-900 ring-1 ring-amber-300',
    tierBadge: 'bg-amber-100 text-amber-900 ring-1 ring-inset ring-amber-600/20',
    codeBadge: 'bg-white text-amber-900 border border-amber-200',
    totalText: 'text-amber-900',
    legendDot: 'bg-amber-500',
    legendPill: 'bg-amber-50 text-amber-900 ring-1 ring-inset ring-amber-600/20'
  },
  {
    key: 'tier-4-plus',
    shortLabel: 'Cấp 4+: Mở rộng',
    cardBg: 'bg-violet-50/90',
    cardBorder: 'border-violet-200 hover:border-violet-400',
    cardAccentLeft: 'border-l-4 border-l-violet-500',
    avatar: 'bg-violet-100 text-violet-800 ring-1 ring-violet-300',
    tierBadge: 'bg-violet-100 text-violet-800 ring-1 ring-inset ring-violet-600/20',
    codeBadge: 'bg-white text-violet-800 border border-violet-200',
    totalText: 'text-violet-800',
    legendDot: 'bg-violet-500',
    legendPill: 'bg-violet-50 text-violet-800 ring-1 ring-inset ring-violet-600/20'
  }
];

// 6 sắc nhận diện chuỗi đối tác (M34 / avatar.md — không dùng red/rose)
const CHAIN_ACCENTS = [
  {
    topBar: 'border-t-4 border-t-indigo-500',
    badge: 'bg-indigo-50 text-indigo-800 ring-1 ring-inset ring-indigo-600/20',
    dot: 'bg-indigo-500',
    connectorBg: 'bg-indigo-300',
    chipActive: 'bg-slate-900 text-white border-slate-900',
    chipIdle: 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
  },
  {
    topBar: 'border-t-4 border-t-emerald-500',
    badge: 'bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-600/20',
    dot: 'bg-emerald-500',
    connectorBg: 'bg-emerald-300',
    chipActive: 'bg-slate-900 text-white border-slate-900',
    chipIdle: 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
  },
  {
    topBar: 'border-t-4 border-t-sky-500',
    badge: 'bg-sky-50 text-sky-800 ring-1 ring-inset ring-sky-600/20',
    dot: 'bg-sky-500',
    connectorBg: 'bg-sky-300',
    chipActive: 'bg-slate-900 text-white border-slate-900',
    chipIdle: 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
  },
  {
    topBar: 'border-t-4 border-t-violet-500',
    badge: 'bg-violet-50 text-violet-800 ring-1 ring-inset ring-violet-600/20',
    dot: 'bg-violet-500',
    connectorBg: 'bg-violet-300',
    chipActive: 'bg-slate-900 text-white border-slate-900',
    chipIdle: 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
  },
  {
    topBar: 'border-t-4 border-t-amber-500',
    badge: 'bg-amber-50 text-amber-900 ring-1 ring-inset ring-amber-600/20',
    dot: 'bg-amber-500',
    connectorBg: 'bg-amber-300',
    chipActive: 'bg-slate-900 text-white border-slate-900',
    chipIdle: 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
  },
  {
    topBar: 'border-t-4 border-t-pink-500',
    badge: 'bg-pink-50 text-pink-800 ring-1 ring-inset ring-pink-600/20',
    dot: 'bg-pink-500',
    connectorBg: 'bg-pink-300',
    chipActive: 'bg-slate-900 text-white border-slate-900',
    chipIdle: 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
  }
];

export function getTierTheme(depth = 0) {
  const safeDepth = Math.max(0, Number(depth) || 0);
  const index = Math.min(safeDepth, TIER_THEMES.length - 1);
  const base = TIER_THEMES[index];
  const badgeText =
    safeDepth === 0
      ? 'Cấp 0 • Đầu chuỗi'
      : safeDepth <= 3
        ? `Cấp ${safeDepth} • Tuyến ${safeDepth}`
        : `Cấp ${safeDepth} • Mở rộng`;
  return { ...base, badgeText };
}

function getInitial(name = '') {
  const trimmed = String(name || '').trim();
  if (!trimmed) return 'Đ';
  return trimmed.charAt(0).toLocaleUpperCase('vi');
}

function getChainStats(rootNode) {
  let totalMembers = 0;
  let maxDepth = 0;
  const visited = new Set();

  function traverse(n, currentLevel) {
    if (!n || visited.has(n.id)) return;
    visited.add(n.id);
    totalMembers += 1;
    if (currentLevel > maxDepth) maxDepth = currentLevel;
    if (Array.isArray(n.children)) {
      n.children.forEach(ch => traverse(ch, currentLevel + 1));
    }
  }

  traverse(rootNode, 0);
  return { totalMembers, maxDepth };
}

export default function PartnerTree({
  partners,
  customers = [],
  visits = [],
  settlementResult,
  onAddPartner,
  onSelectPartner,
  onCopyReferralLink,
  onAddCustomerForPartner,
  isBusinessManager = false
  onViewCustomerProfile,
  onOpenCustomerCard,
  onOpenCustomerVoucher,
  isBusinessManager = false,
  compactHeader = false
}) {
  const { role } = useAuth();
  const treeRoots = useMemo(() => buildPartnerTree(partners), [partners]);
  const canViewManagement = isBusinessManager || role === 'admin' || role === 'accountant';

  const [selectedChainId, setSelectedChainId] = useState('ALL');
  const [collapsedChains, setCollapsedChains] = useState({});
  const [showCustomerCards, setShowCustomerCards] = useState(true);

  const customerMap = useMemo(
    () => new Map((customers || []).map(c => [c.id, c])),
    [customers]
  );

  const spendByCustomer = useMemo(() => {
    const map = new Map();
    (visits || []).forEach(v => {
      if (!v?.customerId) return;
      map.set(v.customerId, (map.get(v.customerId) || 0) + (Number(v.amount) || 0));
    });
    return map;
  }, [visits]);

  const customersByPartner = useMemo(() => {
    const map = new Map();
    (customers || []).forEach(c => {
      if (!c?.ownerPartnerId || c.status === 'lead') return;
      if (!map.has(c.ownerPartnerId)) map.set(c.ownerPartnerId, []);
      map.get(c.ownerPartnerId).push(c);
    });
    // Sắp xếp theo tầng F tăng dần, khách mới nhất lên trước trong cùng tầng
    map.forEach((list) => {
      list.sort((a, b) => {
        const da = parseInt(a.depth, 10) || 1;
        const db = parseInt(b.depth, 10) || 1;
        if (da !== db) return da - db;
        return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
      });
    });
    return map;
  }, [customers]);

  const getChainCustomerCount = (rootNode) => {
    let count = 0;
    const visited = new Set();
    const walk = (n) => {
      if (!n || visited.has(n.id)) return;
      visited.add(n.id);
      count += (customersByPartner.get(n.id) || []).length;
      if (Array.isArray(n.children)) n.children.forEach(walk);
    };
    walk(rootNode);
    return count;
  };

  const visibleRoots = useMemo(() => {
    if (selectedChainId === 'ALL') return treeRoots;
    const found = treeRoots.find(r => r.id === selectedChainId);
    return found ? [found] : treeRoots;
  }, [treeRoots, selectedChainId]);

  const allChainsCollapsed =
    visibleRoots.length > 0 && visibleRoots.every(r => Boolean(collapsedChains[r.id]));

  function toggleChainCollapse(chainId) {
    setCollapsedChains(prev => ({
      ...prev,
      [chainId]: !prev[chainId]
    }));
  }

  function handleToggleAllChains() {
    if (allChainsCollapsed) {
      setCollapsedChains({});
    } else {
      const next = {};
      treeRoots.forEach(r => {
        next[r.id] = true;
      });
      setCollapsedChains(next);
    }
  }

  return (
    <div className="space-y-4">
      {/* Policy banner */}
      {!compactHeader && (
        <div className="bg-sky-50 border border-sky-200 rounded-lg p-3.5 sm:p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-full bg-sky-600 text-white flex items-center justify-center shrink-0">
              <Network className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sky-900 text-sm">
                {canViewManagement ? 'Cây Cộng Tác Viên (CTV — Nhận Hoa Hồng) & Quản Lý KD' : 'Cây Cộng Tác Viên (CTV — Nhận Hoa Hồng)'}
              </h3>
              <p className="text-sky-800 mt-0.5 text-pretty">
                <strong>CTV nhận hoa hồng</strong>: <strong>F1 (8%) &bull; F2 (6%) &bull; F3 (4%) &bull; F4 - Fn (3%)</strong>
                {canViewManagement && (
                  <> | Quản lý KD: <strong>+2%</strong> doanh thu nhánh con.</>
                )}{' '}
                &bull; Khách hàng <strong>không nhận hoa hồng</strong> (chỉ nhận Mã ID &amp; Thẻ Thành Viên).
                &bull; Khách hàng <strong>không nhận hoa hồng</strong> (chỉ nhận Mã ID &amp; Thẻ Thành Viên hiển thị ngay trong nhánh CTV).
              </p>
            </div>
          </div>
          {can(role, 'managePartners') && (
            <button
              type="button"
              onClick={() => onAddPartner()}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 md:py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded transition-colors shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm đối tác gốc mới</span>
            </button>
          )}
        </div>
      )}

      {/* Tree container */}
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 sm:p-5 space-y-4 min-h-[480px]">
        {treeRoots.length === 0 ? (
          <div className="text-center py-12 text-slate-500 text-sm">
            Chưa có đối tác nào trong cây phả hệ.
          </div>
        ) : (
          <>
            {/* Thanh chú giải màu cấp bậc & lọc nhanh theo chuỗi đối tác */}
            <div className="flex flex-col gap-3 pb-3.5 border-b border-slate-200">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 mr-1">
                    <Layers className="w-3.5 h-3.5 text-slate-500" />
                    <span>Màu cấp đối tác:</span>
                  </span>
                  {TIER_THEMES.map(tier => (
                    <span
                      key={tier.key}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium ${tier.legendPill}`}
                    >
                      <span className={`w-2 h-2 rounded-full ${tier.legendDot}`} aria-hidden="true" />
                      <span>{tier.shortLabel}</span>
                    </span>
                  ))}
                </div>

                {treeRoots.length > 1 && (
                  <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto shrink-0">
                    <button
                      type="button"
                      onClick={handleToggleAllChains}
                      className="inline-flex items-center justify-center gap-1.5 self-start lg:self-auto px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors cursor-pointer shrink-0"
                      onClick={() => setShowCustomerCards(prev => !prev)}
                      className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${showCustomerCards
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      title={showCustomerCards ? 'Ẩn tạm các Thẻ Khách hàng trong sơ đồ' : 'Hiển thị Thẻ Khách hàng trực tiếp dưới từng CTV'}
                    >
                      {allChainsCollapsed ? (
                        {
                          showCustomerCards?(
                      <>
                        <ChevronsUpDown className="w-3.5 h-3.5 text-slate-500" />
                        <span>Mở rộng tất cả chuỗi</span>
                        <Eye className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Đang hiện thẻ KH</span>
                      </>
                    ) : (
                    <>
                      <ChevronsDownUp className="w-3.5 h-3.5 text-slate-500" />
                      <span>Thu gọn tất cả chuỗi</span>
                      <EyeOff className="w-3.5 h-3.5 text-slate-500" />
                      <span>Hiện thẻ KH</span>
                    </>
                    )}
                  </button>
                )}

                {treeRoots.length > 1 && (
                  <button
                    type="button"
                    onClick={handleToggleAllChains}
                    className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors cursor-pointer shrink-0"
                  >
                    {allChainsCollapsed ? (
                      <>
                        <ChevronsUpDown className="w-3.5 h-3.5 text-slate-500" />
                        <span>Mở rộng tất cả chuỗi</span>
                      </>
                    ) : (
                      <>
                        <ChevronsDownUp className="w-3.5 h-3.5 text-slate-500" />
                        <span>Thu gọn tất cả chuỗi</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* Bộ lọc chuỗi đối tác khi có từ 2 chuỗi trở lên */}
            {treeRoots.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                <button
                  type="button"
                  onClick={() => setSelectedChainId('ALL')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${selectedChainId === 'ALL'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                >
                  <span>Tất cả chuỗi ({treeRoots.length})</span>
                </button>
                {treeRoots.map((rootNode, idx) => {
                  const accent = CHAIN_ACCENTS[idx % CHAIN_ACCENTS.length];
                  const stats = getChainStats(rootNode);
                  const isActive = selectedChainId === rootNode.id;
                  return (
                    <button
                      key={rootNode.id}
                      type="button"
                      onClick={() => setSelectedChainId(isActive ? 'ALL' : rootNode.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${isActive ? accent.chipActive : accent.chipIdle
                        }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${isActive ? 'bg-white' : accent.dot}`}
                        aria-hidden="true"
                      />
                      <span>
                        Chuỗi #{idx + 1}: {rootNode.name} ({stats.totalMembers})
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

        {/* Danh sách từng Khối Chuỗi Đối Tác */}
        <div className="space-y-5">
          {visibleRoots.map(rootNode => {
            const originalIndex = treeRoots.findIndex(r => r.id === rootNode.id);
            const chainNumber = originalIndex >= 0 ? originalIndex + 1 : 1;
            const chainAccent = CHAIN_ACCENTS[(chainNumber - 1) % CHAIN_ACCENTS.length];
            const stats = getChainStats(rootNode);
            const rootRow = settlementResult?.partnerRows?.find(r => r.partnerId === rootNode.id) || {
              branchRevenue: 0,
              total: 0
            };
            const isChainCollapsed = Boolean(collapsedChains[rootNode.id]);

            return (
              <section
                key={rootNode.id}
                className={`rounded-xl border border-slate-200 bg-slate-50/60 overflow-hidden ${chainAccent.topBar}`}
              >
                {/* Header nhận diện từng Chuỗi đối tác */}
                <div className="bg-white border-b border-slate-200/80 px-3.5 py-2.5 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleChainCollapse(rootNode.id)}
                      aria-expanded={!isChainCollapsed}
                      className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 flex items-center justify-center text-slate-600 shrink-0 cursor-pointer transition-colors"
                      title={isChainCollapsed ? 'Mở rộng chuỗi đối tác này' : 'Thu gọn chuỗi đối tác này'}
                    >
                      {isChainCollapsed ? (
                        <ChevronRight className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>

                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold shrink-0 ${chainAccent.badge}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${chainAccent.dot}`} aria-hidden="true" />
                      <span>Chuỗi #{chainNumber}</span>
                    </span>

                    <div className="min-w-0 truncate">
                      <span className="font-bold text-slate-900 text-sm">{rootNode.name}</span>
                      <span className="text-slate-500 text-xs font-mono ml-1.5">({rootNode.code})</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs pl-9 sm:pl-0">
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium tabular-nums">
                      {stats.totalMembers} đối tác &bull; {stats.maxDepth + 1} cấp
                      {stats.totalMembers} CTV &bull; {stats.maxDepth + 1} cấp
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold tabular-nums">
                      <Users className="w-3 h-3 text-emerald-600" />
                      <span>{getChainCustomerCount(rootNode)} thẻ KH</span>
                    </span>
                    <span className="text-slate-600 tabular-nums">
                      Doanh thu chuỗi: <strong className="text-slate-900">{formatVND(rootRow.branchRevenue)}</strong>
                    </span>
                  </div>
                </div>

                {/* Thân cây phả hệ của Chuỗi */}
                {!isChainCollapsed && (
                  <div className="p-3 sm:p-5 overflow-x-auto">
                    <TreeNode
                      node={rootNode}
                      treeDepth={0}
                      chainAccent={chainAccent}
                      settlementResult={settlementResult}
                      customersByPartner={customersByPartner}
                      spendByCustomer={spendByCustomer}
                      customerMap={customerMap}
                      showCustomerCards={showCustomerCards}
                      onSelectPartner={onSelectPartner}
                      onAddSubPartner={(parentId) => onAddPartner(parentId)}
                      onCopyReferralLink={onCopyReferralLink}
                      onAddCustomerForPartner={onAddCustomerForPartner}
                      onViewCustomerProfile={onViewCustomerProfile}
                      onOpenCustomerCard={onOpenCustomerCard}
                      onOpenCustomerVoucher={onOpenCustomerVoucher}
                      canAddCustomer={can(role, 'addCustomerToBranch')}
                      canManagePartners={can(role, 'managePartners')}
                      canViewManagement={canViewManagement}
                    />
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </>
        )}
    </div>
    </div >
  );
}

function TreeNode({
  node,
  treeDepth = 0,
  chainAccent,
  settlementResult,
  customersByPartner,
  spendByCustomer,
  customerMap,
  showCustomerCards = true,
  onSelectPartner,
  onAddSubPartner,
  onCopyReferralLink,
  onAddCustomerForPartner,
  onViewCustomerProfile,
  onOpenCustomerCard,
  onOpenCustomerVoucher,
  canAddCustomer = false,
  canManagePartners,
  canViewManagement = false
}) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [isCustomersExpanded, setIsCustomersExpanded] = useState(true);

  const row = settlementResult?.partnerRows?.find(r => r.partnerId === node.id) || {
    ownRevenue: 0,
    branchRevenue: 0,
    commission: 0,
    branchFee: 0,
    total: 0,
    isSettled: false
  };

  const partnerCustomers = customersByPartner?.get(node.id) || [];
  const hasChildren = Array.isArray(node.children) && node.children.length > 0;
  const depth = node.depth !== undefined ? node.depth : treeDepth;
  const tierTheme = getTierTheme(depth);

  const hasFront = isValidImageSource(node.idCardFront);
  const hasBack = isValidImageSource(node.idCardBack);
  const cccdCount = (hasFront ? 1 : 0) + (hasBack ? 1 : 0);
  const isInactive = node.status === 'inactive';

  return (
    <div className="min-w-fit">
      {/* Thẻ đối tác đổi màu theo Cấp đối tác */}
      <div
        className={`inline-block min-w-[270px] sm:min-w-[360px] max-w-[440px] w-full sm:w-auto border rounded-xl p-3.5 sm:p-4 transition-colors text-xs ${tierTheme.cardBg} ${tierTheme.cardBorder} ${tierTheme.cardAccentLeft} ${isInactive ? 'opacity-75' : ''
          }`}
      >
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-2.5 min-w-0">
            {hasChildren ? (
              <button
                type="button"
                onClick={() => setIsExpanded(!isExpanded)}
                aria-expanded={isExpanded}
                className="w-6 h-6 mt-0.5 rounded-md bg-white/90 hover:bg-white border border-slate-200/80 flex items-center justify-center text-slate-700 shrink-0 cursor-pointer transition-colors"
                title={isExpanded ? 'Thu gọn nhánh con' : 'Mở rộng nhánh con'}
              >
                {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
              </button>
            ) : (
              <span
                aria-hidden="true"
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${tierTheme.avatar}`}
              >
                {getInitial(node.name)}
              </span>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onSelectPartner(node)}
                  className="font-bold text-slate-900 text-sm hover:underline text-left cursor-pointer"
                >
                  {node.name}
                </button>
                <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded font-semibold ${tierTheme.codeBadge}`}>
                  {node.code}
                </span>
                {isInactive && (
                  <span className="text-[10px] bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded font-semibold">
                    Tạm ngưng
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                <span className="text-[11px] text-slate-600">
                  {node.title || (depth === 0 ? 'Đối tác Đầu chuỗi' : `Đối tác Tuyến ${depth}`)}
                </span>

                {node.isDesignatedManager && canViewManagement && (
                  <span className="inline-flex items-center gap-0.5 text-[10px] bg-amber-100 text-amber-900 ring-1 ring-inset ring-amber-600/20 px-1.5 py-0.5 rounded font-semibold">
                    <Award className="w-2.5 h-2.5" />
                    <span>Quản lý KD (+2%)</span>
                  </span>
                )}

                {cccdCount === 2 ? (
                  <button
                    type="button"
                    onClick={() => onSelectPartner(node)}
                    className="inline-flex items-center gap-0.5 text-[10px] bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20 px-1.5 py-0.5 rounded font-semibold hover:bg-emerald-100 cursor-pointer"
                    title="Đã đủ 2 mặt CCCD — Bấm xem hồ sơ"
                  >
                    <ShieldCheck className="w-2.5 h-2.5" />
                    <span>CCCD</span>
                  </button>
                ) : cccdCount === 1 ? (
                  <button
                    type="button"
                    onClick={() => onSelectPartner(node)}
                    className="inline-flex items-center gap-0.5 text-[10px] bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/20 px-1.5 py-0.5 rounded font-semibold hover:bg-amber-100 cursor-pointer"
                    title="Mới có 1/2 mặt CCCD — Bấm để bổ sung"
                  >
                    <CreditCard className="w-2.5 h-2.5" />
                    <span>CCCD 1/2</span>
                  </button>
                ) : null}
                {isValidImageSource(node.bankQrImage) && (
                  <button
                    type="button"
                    onClick={() => onSelectPartner(node)}
                    className="inline-flex items-center gap-0.5 text-[10px] bg-sky-50 text-sky-800 ring-1 ring-inset ring-sky-600/20 px-1.5 py-0.5 rounded font-semibold hover:bg-sky-100 cursor-pointer"
                    title="Đã có ảnh QR Ngân hàng — Bấm xem hồ sơ"
                  >
                    <QrCode className="w-2.5 h-2.5" />
                    <span>QR NH</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Huy hiệu Cấp đối tác */}
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 whitespace-nowrap ${tierTheme.tierBadge}`}>
            {tierTheme.badgeText}
          </span>
        </div>

        {/* Snapshot tài chính kỳ hiện tại trên nền trắng nổi rõ trên màu thẻ */}
        <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] tabular-nums">
          <div className="bg-white/95 p-2 rounded-lg border border-slate-200/70">
            <span className="text-slate-600 block text-[10px]">Sổ khách kỳ:</span>
            <span className="font-bold text-slate-900">{formatVND(row.ownRevenue)}</span>
          </div>
          <div className="bg-white/95 p-2 rounded-lg border border-slate-200/70">
            <span className="text-slate-600 block text-[10px]">Doanh thu toàn nhánh:</span>
            <span className={`font-bold ${tierTheme.totalText}`}>{formatVND(row.branchRevenue)}</span>
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1 text-[11px] px-0.5 tabular-nums">
          <div className="text-slate-700">
            <span>Hoa hồng CTV: <strong className="text-slate-900">{formatVND(row.commission)}</strong></span>
            {row.branchFee > 0 && canViewManagement && (
              <span className="text-amber-800 ml-1.5">+ Thưởng QL 2%: <strong>{formatVND(row.branchFee)}</strong></span>
            )}
          </div>
          <div className="font-bold text-slate-900 text-xs">
            Tổng: <span className={tierTheme.totalText}>{formatVND(row.total)}</span>
          </div>
        </div>

        {/* Thanh thao tác cuối thẻ */}
        <div className="mt-3 pt-2.5 border-t border-slate-900/10 flex items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-slate-600 font-mono text-[11px] truncate">
              {node.phone || 'Chưa có SĐT'}
            </span>
            {hasChildren && !isExpanded && (
              <button
                type="button"
                onClick={() => setIsExpanded(true)}
                className="px-1.5 py-0.5 rounded bg-white text-slate-700 border border-slate-200 text-[10px] font-semibold hover:bg-slate-50 cursor-pointer shrink-0 tabular-nums"
              >
                +{node.children.length} nhánh con
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onAddCustomerForPartner && canAddCustomer && (
              <button
                type="button"
                onClick={() => onAddCustomerForPartner(node)}
                className="inline-flex items-center gap-1 text-white bg-emerald-600 hover:bg-emerald-700 px-2 py-1 rounded-md font-semibold transition-colors cursor-pointer"
                title={`Thêm Khách hàng vào nhánh của CTV ${node.name} (${node.code})`}
              >
                <UserPlus className="w-3 h-3" />
                <span>+ KH</span>
              </button>
            )}
            {onCopyReferralLink && (
              <button
                type="button"
                onClick={() => onCopyReferralLink(node)}
                className="inline-flex items-center gap-1 text-emerald-800 hover:text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 px-2 py-1 rounded-md font-medium transition-colors cursor-pointer"
                title={`Sao chép Link giới thiệu của ${node.name} (${node.code})`}
              >
                <Link2 className="w-3 h-3" />
                <span>Link GT</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onSelectPartner(node)}
              className="text-slate-700 hover:text-slate-900 bg-white/90 hover:bg-white border border-slate-200/80 px-2 py-1 rounded-md font-medium transition-colors cursor-pointer"
            >
              Chi tiết
            </button>
            {canManagePartners && (
              <button
                type="button"
                onClick={() => onAddSubPartner(node.id)}
                className="inline-flex items-center gap-1 text-sky-800 hover:text-sky-900 bg-white hover:bg-sky-50 border border-sky-200 px-2 py-1 rounded-md font-semibold transition-colors cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Thêm con</span>
              </button>
            )}
          </div>
        </div>
        {/* Nút bật/tắt nhanh danh sách Thẻ Khách Hàng trực thuộc CTV này */}
        {showCustomerCards && partnerCustomers.length > 0 && (
          <div className="mt-2.5 pt-2 border-t border-slate-900/10 flex items-center justify-between gap-2 text-[11px]">
            <button
              type="button"
              onClick={() => setIsCustomersExpanded(prev => !prev)}
              className="inline-flex items-center gap-1.5 text-emerald-800 hover:text-emerald-950 font-semibold cursor-pointer"
            >
              {isCustomersExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
              <CreditCard className="w-3.5 h-3.5 text-emerald-600" />
              <span>{partnerCustomers.length} Thẻ Khách Hàng trong nhánh</span>
            </button>
            <span className="text-[10px] text-slate-500">KH: 0% HH</span>
          </div>
        )}
      </div>

      {/* DANH SÁCH THẺ THÀNH VIÊN MINI CỦA KHÁCH HÀNG TRỰC THUỘC CTV (Đường nối nét đứt phân biệt với CTV con) */}
      {showCustomerCards && partnerCustomers.length > 0 && isCustomersExpanded && (
        <div className="ml-3 sm:ml-5 pl-4 sm:pl-7 pt-3 relative">
          <span
            aria-hidden="true"
            className="absolute left-0 top-0 bottom-2 border-l-2 border-dashed border-emerald-400/70"
          />
          <span
            aria-hidden="true"
            className="absolute left-0 top-7 w-4 sm:w-7 border-t-2 border-dashed border-emerald-400/70"
          />

          <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-800">
            <CreditCard className="w-3 h-3 text-emerald-600" />
            <span>Thẻ Thành Viên Khách Hàng ({partnerCustomers.length}) — Không nhận hoa hồng (0%)</span>
          </div>

          <div className="flex flex-wrap gap-2.5 max-w-[920px]">
            {partnerCustomers.map(cust => {
              const totalSpend = spendByCustomer?.get(cust.id) || 0;
              const vip = getCustomerVipInfo(totalSpend);
              const depthNum = Math.max(1, parseInt(cust.depth, 10) || 1);
              const { ctvRate } = getCommissionRatesByCustomerDepth(depthNum);
              const parentCust = cust.referrerCustomerId ? customerMap?.get(cust.referrerCustomerId) : null;
              const isDarkCard = vip.id === 'GOLD' || vip.id === 'SIGNATURE' || vip.id === 'INFINITE';
              const upperName = String(cust.name || cust.code || '').trim().toLocaleUpperCase('vi-VN');

              return (
                <div
                  key={cust.id}
                  className={`relative w-[240px] sm:w-[260px] rounded-xl border p-3 flex flex-col justify-between gap-2 overflow-hidden transition-transform hover:-translate-y-0.5 ${vip.memberCardClass}`}
                >
                  {/* Watermark nhỏ HH. */}
                  <span
                    aria-hidden="true"
                    className={`absolute -right-1 bottom-3 pointer-events-none select-none font-black text-4xl italic tracking-tighter ${isDarkCard ? 'text-white opacity-[0.07]' : 'text-black opacity-[0.04]'
                      }`}
                  >
                    HH.
                  </span>

                  {/* Header thẻ mini: HH. + Hạng + Mã ID */}
                  <div className="relative z-10 flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="font-black italic text-xs tracking-tighter">HH</span>
                      <span className={`w-1.5 h-1.5 rounded-full ${vip.dotClass}`} />
                      <span className={`text-[9px] font-extrabold uppercase px-1.5 py-0.2 rounded-full border ${isDarkCard
                        ? 'bg-white/15 text-white border-white/25'
                        : 'bg-black/5 text-slate-800 border-black/10'
                        }`}>
                        {vip.name}
                      </span>
                    </div>
                    <span className="font-mono text-[9.5px] font-bold opacity-90 truncate" title={`#${cust.code || cust.id}`}>
                      #{cust.code || cust.id}
                    </span>
                  </div>

                  {/* Giữa thẻ: TÊN KHÁCH HÀNG IN HOA & Thông tin chuỗi */}
                  <div className="relative z-10">
                    <div
                      onClick={() => onViewCustomerProfile && onViewCustomerProfile(cust)}
                      className="font-extrabold text-[12.5px] leading-snug uppercase tracking-tight truncate cursor-pointer hover:underline"
                      title={upperName}
                    >
                      {upperName}
                    </div>
                    <div className={`mt-1 flex items-center justify-between gap-1 text-[10px] ${vip.memberCardSubTextClass}`}>
                      <span className="font-semibold">
                        F{depthNum} &bull; CTV nhận {ctvRate}%
                      </span>
                      <span className="font-bold tabular-nums">{formatVND(totalSpend)}</span>
                    </div>
                    {parentCust && (
                      <div className={`text-[9.5px] truncate mt-0.5 ${vip.memberCardSubTextClass}`}>
                        GT bởi: {parentCust.name}
                      </div>
                    )}
                  </div>

                  {/* Footer thẻ mini: KH 0% HH + Nút Thẻ TV / Voucher / Hồ sơ */}
                  <div className={`relative z-10 pt-1.5 border-t flex items-center justify-between gap-1 ${isDarkCard ? 'border-white/15' : 'border-black/10'
                    }`}>
                    <span className={`inline-flex items-center gap-0.5 text-[9px] font-semibold ${vip.memberCardSubTextClass}`}>
                      <Ban className="w-2.5 h-2.5" />
                      <span>0% HH</span>
                    </span>

                    <div className="flex items-center gap-1">
                      {onOpenCustomerCard && (
                        <button
                          type="button"
                          onClick={() => onOpenCustomerCard(cust)}
                          className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9.5px] font-bold cursor-pointer transition-colors ${isDarkCard
                            ? 'bg-white text-slate-950 hover:bg-slate-100'
                            : 'bg-slate-900 text-white hover:bg-slate-800'
                            }`}
                          title="Mở & Tải Thẻ Thành Viên 4K"
                        >
                          <CreditCard className="w-2.5 h-2.5" />
                          <span>Thẻ TV</span>
                        </button>
                      )}
                      {onOpenCustomerVoucher && (
                        <button
                          type="button"
                          onClick={() => onOpenCustomerVoucher(cust)}
                          className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9.5px] font-bold border cursor-pointer transition-colors ${isDarkCard
                            ? 'bg-amber-400/20 text-amber-200 border-amber-300/40 hover:bg-amber-400/30'
                            : 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                            }`}
                          title="Tạo Voucher mời khách từ mã ID này"
                        >
                          <Ticket className="w-2.5 h-2.5" />
                          <span>Voucher</span>
                        </button>
                      )}
                      {onViewCustomerProfile && (
                        <button
                          type="button"
                          onClick={() => onViewCustomerProfile(cust)}
                          className={`inline-flex items-center p-0.5 rounded border cursor-pointer transition-colors ${isDarkCard
                            ? 'bg-white/10 text-white border-white/20 hover:bg-white/20'
                            : 'bg-white/80 text-slate-700 border-black/15 hover:bg-white'
                            }`}
                          title="Xem hồ sơ khách hàng"
                        >
                          <FileText className="w-2.5 h-2.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Các nhánh con với đường nối phân nhánh rõ ràng */}
      {hasChildren && isExpanded && (
        <ul className="ml-3 sm:ml-5">
          {node.children.map((childNode, idx) => {
            const isLast = idx === node.children.length - 1;
            return (
              <li key={childNode.id} className="relative pl-4 sm:pl-7 pt-3">
                {/* Trục dọc của chuỗi (dừng ngang tâm nếu là nhánh con cuối cùng) */}
                <span
                  aria-hidden="true"
                  className={`absolute left-0 top-0 w-0.5 ${chainAccent.connectorBg} ${isLast ? 'h-9' : 'bottom-0'
                    }`}
                />
                {/* Nhánh ngang nối vào thẻ đối tác con */}
                <span
                  aria-hidden="true"
                  className={`absolute left-0 top-9 h-0.5 w-4 sm:w-7 ${chainAccent.connectorBg}`}
                />
                <TreeNode
                  node={childNode}
                  treeDepth={treeDepth + 1}
                  chainAccent={chainAccent}
                  settlementResult={settlementResult}
                  customersByPartner={customersByPartner}
                  spendByCustomer={spendByCustomer}
                  customerMap={customerMap}
                  showCustomerCards={showCustomerCards}
                  onSelectPartner={onSelectPartner}
                  onAddSubPartner={onAddSubPartner}
                  onCopyReferralLink={onCopyReferralLink}
                  onAddCustomerForPartner={onAddCustomerForPartner}
                  onViewCustomerProfile={onViewCustomerProfile}
                  onOpenCustomerCard={onOpenCustomerCard}
                  onOpenCustomerVoucher={onOpenCustomerVoucher}
                  canAddCustomer={canAddCustomer}
                  canManagePartners={canManagePartners}
                  canViewManagement={canViewManagement}
                />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
