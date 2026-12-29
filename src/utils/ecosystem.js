/**
 * TOÀN MỸ ECOSYSTEM CRM — CORE BUSINESS LOGIC
 * Quản lý 3 đối tượng trong Hệ sinh thái:
 * 1. Đối tác Kinh doanh cung cấp dịch vụ (Business Partners: Nha Khoa Toàn Mỹ, Salon tóc Newhair, ...)
 * 2. Cộng tác viên (Collaborators / CTV: Cây giới thiệu hưởng hoa hồng 8%, 6%, 4%, 3%)
 * 3. Khách hàng chung toàn hệ thống (Unified Customers: Mã ID gắn REF ban đầu + Đặc quyền VIP 4 hạng)
 */

export const DEFAULT_BUSINESS_PARTNER_ID = '00000000-0000-4000-a000-000000000001';
export const DEFAULT_BUSINESS_PARTNER_CODE = 'NKTM';
export const DEFAULT_BUSINESS_PARTNER_NAME = 'Nha Khoa Toàn Mỹ';

export const DEFAULT_BUSINESS_PARTNER = {
  id: DEFAULT_BUSINESS_PARTNER_ID,
  code: DEFAULT_BUSINESS_PARTNER_CODE,
  name: DEFAULT_BUSINESS_PARTNER_NAME,
  category: 'Nha khoa',
  phone: '',
  address: '',
  description: 'Đối tác Kinh doanh Nha khoa trung tâm — tiếp nhận toàn bộ dữ liệu dịch vụ và lịch sử điều trị nha khoa trước đây.',
  active: true,
  isDefault: true
};

export const BUSINESS_CATEGORIES = [
  { id: 'Nha khoa', label: 'Nha khoa & Răng hàm mặt', badgeClass: 'bg-sky-100 text-sky-800 border-sky-200' },
  { id: 'Salon tóc', label: 'Salon tóc & Tạo mẫu', badgeClass: 'bg-amber-100 text-amber-800 border-amber-200' },
  { id: 'Spa & Làm đẹp', label: 'Spa & Chăm sóc sắc đẹp', badgeClass: 'bg-pink-100 text-pink-800 border-pink-200' },
  { id: 'Thẩm mỹ', label: 'Viện Thẩm mỹ & Da liễu', badgeClass: 'bg-purple-100 text-purple-800 border-purple-200' },
  { id: 'Sức khỏe', label: 'Y tế & Chăm sóc sức khỏe', badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  { id: 'Khác', label: 'Dịch vụ Hệ sinh thái khác', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200' }
];

export function getBusinessCategoryBadgeClass(category = '') {
  const found = BUSINESS_CATEGORIES.find(
    c => c.id.toLowerCase() === String(category || '').trim().toLowerCase()
  );
  return found ? found.badgeClass : 'bg-slate-100 text-slate-700 border-slate-200';
}

/**
 * Chuẩn hóa mã Đối tác Kinh doanh (VD: "Salon tóc Newhair" -> "NEWHAIR" hoặc giữ mã nhập)
 */
export function generateBusinessPartnerCode(name = '') {
  const clean = String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .trim();

  if (!clean) {
    return `BP-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
  }

  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length === 1) {
    return words[0].slice(0, 10);
  }
  const lastWord = words[words.length - 1];
  if (lastWord.length >= 5 && lastWord.length <= 10) {
    return lastWord;
  }
  const acronym = words.map(w => w[0]).join('');
  return `${acronym}${Math.floor(10 + Math.random() * 89)}`.slice(0, 10);
}

/**
 * Đảm bảo danh sách Đối tác Kinh doanh luôn có "Nha Khoa Toàn Mỹ" là đơn vị mặc định
 */
export function ensureDefaultBusinessPartner(list = []) {
  const arr = Array.isArray(list) ? [...list] : [];
  const hasDefault = arr.some(
    bp =>
      bp.id === DEFAULT_BUSINESS_PARTNER_ID ||
      String(bp.code || '').toUpperCase() === DEFAULT_BUSINESS_PARTNER_CODE ||
      bp.isDefault === true
  );

  if (!hasDefault) {
    return [{ ...DEFAULT_BUSINESS_PARTNER }, ...arr];
  }

  return arr.map(bp => {
    if (
      bp.id === DEFAULT_BUSINESS_PARTNER_ID ||
      String(bp.code || '').toUpperCase() === DEFAULT_BUSINESS_PARTNER_CODE
    ) {
      return {
        ...bp,
        isDefault: true
      };
    }
    return bp;
  });
}

// ============================================================================
// 2. MÃ ID KHÁCH HÀNG ĐỒNG NHẤT (<MÃ_REF_CTV>-KH<SỐ>) & CHUỖI GIỚI THIỆU
// ============================================================================

/**
 * Kiểm tra xem mã khách hàng đã đúng chuẩn <MÃ_REF>-KH<SỐ> của CTV sở hữu chưa
 */
export function isUnifiedCustomerCodeForPartner(customerCode, partnerCode) {
  if (!customerCode || !partnerCode) return false;
  const normCust = String(customerCode).trim().toUpperCase();
  const normPartner = String(partnerCode).trim().toUpperCase();
  if (!normPartner) return false;
  const prefix = `${normPartner}-KH`;
  if (!normCust.startsWith(prefix)) return false;
  const suffix = normCust.slice(prefix.length);
  return /^\d+$/.test(suffix);
}

/**
 * Trích xuất số thứ tự từ mã khách hàng đồng nhất <MÃ_REF>-KH<SỐ>
 */
export function extractUnifiedCustomerSeq(customerCode, partnerCode) {
  if (!isUnifiedCustomerCodeForPartner(customerCode, partnerCode)) return 0;
  const normCust = String(customerCode).trim().toUpperCase();
  const prefix = `${String(partnerCode).trim().toUpperCase()}-KH`;
  const num = parseInt(normCust.slice(prefix.length), 10);
  return Number.isFinite(num) && num > 0 ? num : 0;
}

/**
 * Sinh Mã ID khách hàng đồng nhất mới gắn liền với Mã REF của CTV ban đầu:
 * Định dạng: <MÃ_REF>-KH<0001> (VD: REF-N5JY-KH0001)
 */
export function generateUnifiedCustomerCode(ownerPartner, existingCustomers = []) {
  const rawRef = typeof ownerPartner === 'string'
    ? ownerPartner
    : (ownerPartner?.code || '');
  const partnerCode = String(rawRef || 'REF-ROOT').trim().toUpperCase();

  let maxSeq = 0;
  let ownerCount = 0;
  const ownerId = typeof ownerPartner === 'object' ? ownerPartner?.id : null;

  for (const c of existingCustomers || []) {
    if (!c) continue;
    const seq = extractUnifiedCustomerSeq(c.code, partnerCode);
    if (seq > maxSeq) maxSeq = seq;
    if (ownerId && c.ownerPartnerId === ownerId) {
      ownerCount += 1;
    }
  }

  const nextSeq = Math.max(maxSeq + 1, ownerCount + 1);
  // Đảm bảo không trùng với bất kỳ mã nào đang tồn tại
  const existingCodes = new Set(
    (existingCustomers || []).map(c => String(c?.code || '').trim().toUpperCase())
  );

  let candidateSeq = nextSeq;
  let candidate = `${partnerCode}-KH${String(candidateSeq).padStart(4, '0')}`;
  while (existingCodes.has(candidate)) {
    candidateSeq += 1;
    candidate = `${partnerCode}-KH${String(candidateSeq).padStart(4, '0')}`;
  }

  return candidate;
}

/**
 * Chuẩn hóa danh sách khách hàng: Những khách hàng cũ chưa có mã <MÃ_REF>-KH<SỐ>
 * sẽ được tính toán mã đồng nhất tất định theo thứ tự thời gian của từng CTV.
 * Trả về { customers, migratedUpdates: Array<{ id, newCode, oldCode }> }
 */
export function normalizeCustomersWithUnifiedCodes(customers = [], partners = []) {
  if (!Array.isArray(customers) || customers.length === 0) {
    return { customers: [], migratedUpdates: [] };
  }

  const partnerMap = new Map((partners || []).map(p => [p.id, p]));
  const maxSeqByPartnerCode = new Map();
  const usedCodes = new Set();

  // Bước 1: Ghi nhận toàn bộ các mã đã đúng chuẩn
  for (const c of customers) {
    const p = partnerMap.get(c.ownerPartnerId);
    const pCode = String(p?.code || '').trim().toUpperCase();
    const cCode = String(c.code || '').trim().toUpperCase();
    if (cCode) usedCodes.add(cCode);

    if (pCode && isUnifiedCustomerCodeForPartner(cCode, pCode)) {
      const seq = extractUnifiedCustomerSeq(cCode, pCode);
      const curMax = maxSeqByPartnerCode.get(pCode) || 0;
      if (seq > curMax) maxSeqByPartnerCode.set(pCode, seq);
    }
  }

  // Bước 2: Sắp xếp bản sao theo createdAt tăng dần để gán mã tất định cho khách cũ
  const chronological = [...customers].sort((a, b) => {
    const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    if (ta !== tb) return ta - tb;
    return String(a.id || '').localeCompare(String(b.id || ''));
  });

  const codeOverrideMap = new Map();
  const migratedUpdates = [];

  for (const c of chronological) {
    const p = partnerMap.get(c.ownerPartnerId);
    const pCode = String(p?.code || '').trim().toUpperCase();
    if (!pCode) continue;

    if (!isUnifiedCustomerCodeForPartner(c.code, pCode)) {
      let nextSeq = (maxSeqByPartnerCode.get(pCode) || 0) + 1;
      let newCode = `${pCode}-KH${String(nextSeq).padStart(4, '0')}`;
      while (usedCodes.has(newCode)) {
        nextSeq += 1;
        newCode = `${pCode}-KH${String(nextSeq).padStart(4, '0')}`;
      }
      maxSeqByPartnerCode.set(pCode, nextSeq);
      usedCodes.add(newCode);
      codeOverrideMap.set(c.id, newCode);
      migratedUpdates.push({
        id: c.id,
        oldCode: c.code || '',
        newCode
      });
    }
  }

  if (codeOverrideMap.size === 0) {
    return { customers, migratedUpdates: [] };
  }

  const normalized = customers.map(c => {
    const nextCode = codeOverrideMap.get(c.id);
    if (!nextCode) return c;
    return {
      ...c,
      legacyCode: c.code || null,
      code: nextCode
    };
  });

  return { customers: normalized, migratedUpdates };
}

/**
 * Tra cứu Mã Giới Thiệu / Mã Voucher khi nhập khách mới:
 * - Nếu nhập Mã ID của Khách hàng cũ (VD: REF-N5JY-KH0001) -> Nối vào Chuỗi khách hàng (F2, F3, F4...)
 *   và kế thừa CTV sở hữu ban đầu (REF-N5JY)
 * - Nếu nhập Mã REF của Cộng tác viên (VD: REF-N5JY) -> Khách trực tiếp F1 (8%)
 */
export function resolveVoucherOrReferralInput(inputCode = '', customers = [], partners = []) {
  const clean = String(inputCode || '').trim().toUpperCase();
  if (!clean) return { type: 'none', customer: null, partner: null, nextDepth: 1 };

  // 1. Ưu tiên khớp Mã ID khách hàng đồng nhất (hoặc mã cũ)
  const matchedCustomer = (customers || []).find(
    c =>
      String(c.code || '').trim().toUpperCase() === clean ||
      (c.legacyCode && String(c.legacyCode).trim().toUpperCase() === clean)
  );

  if (matchedCustomer) {
    const ownerPartner = (partners || []).find(p => p.id === matchedCustomer.ownerPartnerId) || null;
    const nextDepth = (parseInt(matchedCustomer.depth, 10) || 1) + 1;
    return {
      type: 'customer',
      customer: matchedCustomer,
      partner: ownerPartner,
      nextDepth
    };
  }

  // 2. Khớp Mã REF của Cộng tác viên
  const matchedPartner = (partners || []).find(
    p => String(p.code || '').trim().toUpperCase() === clean
  );

  if (matchedPartner) {
    return {
      type: 'partner',
      customer: null,
      partner: matchedPartner,
      nextDepth: 1
    };
  }

  return { type: 'not_found', customer: null, partner: null, nextDepth: 1 };
}

/**
 * Tạo Link Voucher Giới Thiệu dành cho Khách hàng trong Chuỗi khách hàng
 */
export function buildCustomerVoucherLink(customerCode, origin) {
  const clean = String(customerCode || '').trim().toUpperCase();
  if (!clean) return '';
  let resolvedOrigin = origin;
  if (resolvedOrigin === undefined && typeof window !== 'undefined' && window.location) {
    resolvedOrigin = window.location.origin;
  }
  const base = typeof resolvedOrigin === 'string' ? resolvedOrigin.replace(/\/+$/, '') : '';
  return `${base}/?voucher=${encodeURIComponent(clean)}`;
}

/**
 * Đọc mã ?voucher=... từ URL nếu nhân viên / khách quét mã QR Voucher khách hàng
 */
export function getVoucherCodeFromSearch(searchStr = '') {
  if (!searchStr || typeof searchStr !== 'string') return '';
  try {
    const query = searchStr.startsWith('?') ? searchStr : `?${searchStr}`;
    const params = new URLSearchParams(query);
    return String(params.get('voucher') || '').trim().toUpperCase();
  } catch {
    return '';
  }
}

// ============================================================================
// 3. HỆ THỐNG TÍCH LŨY CHI TIÊU & ĐẶC QUYỀN VIP 4 HẠNG
//    - Đồng (BRONZE):     < 5.000.000 ₫
//    - Bạc (SILVER):      5.000.000 ₫ -> < 10.000.000 ₫
//    - Vàng (GOLD):       10.000.000 ₫ -> 100.000.000 ₫
//    - Kim Cương (DIAMOND): > 100.000.000 ₫
// ============================================================================

export const VIP_TIERS = [
  {
    id: 'BRONZE',
    name: 'Đồng',
    fullName: 'Đặc Quyền VIP Đồng',
    minSpend: 0,
    maxSpendExclusive: 5000000,
    badgeClass: 'bg-orange-50 text-orange-800 border-orange-300',
    cardBgClass: 'from-orange-50 to-amber-50/50 border-orange-200',
    progressBarClass: 'bg-orange-500',
    discountLabel: 'Tích điểm Hệ sinh thái',
    perks: [
      'Tích lũy doanh số chi tiêu chung trên toàn Hệ sinh thái Toàn Mỹ',
      'Cấp Mã ID & Thẻ Voucher QR giới thiệu bạn bè nhận Credit dịch vụ',
      'Nhắc lịch chăm sóc định kỳ tại tất cả Đối tác Kinh doanh liên kết'
    ]
  },
  {
    id: 'SILVER',
    name: 'Bạc',
    fullName: 'Đặc Quyền VIP Bạc',
    minSpend: 5000000,
    maxSpendExclusive: 10000000,
    badgeClass: 'bg-slate-100 text-slate-800 border-slate-300',
    cardBgClass: 'from-slate-50 to-slate-100/80 border-slate-300',
    progressBarClass: 'bg-slate-600',
    discountLabel: 'Ưu đãi Hệ sinh thái 5%',
    perks: [
      'Ưu tiên đặt lịch hẹn nhanh tại Nha Khoa Toàn Mỹ & các Đối tác Kinh doanh',
      'Đặc quyền giảm 5% gói chăm sóc mở rộng tại các đơn vị trong Hệ sinh thái',
      'Tặng Voucher tri ân nhân dịp sinh nhật thành viên VIP Bạc'
    ]
  },
  {
    id: 'GOLD',
    name: 'Vàng',
    fullName: 'Đặc Quyền VIP Vàng',
    minSpend: 10000000,
    maxSpendInclusive: 100000000,
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-400',
    cardBgClass: 'from-amber-50 to-yellow-50/80 border-amber-300',
    progressBarClass: 'bg-amber-500',
    discountLabel: 'Ưu đãi Hệ sinh thái 10%',
    perks: [
      'Ưu tiên phục vụ khung giờ Vàng tại toàn bộ Hệ sinh thái (Nha khoa, Salon tóc, Spa...)',
      'Đặc quyền giảm 10% dịch vụ chéo khi trải nghiệm Đối tác Kinh doanh mới',
      'Tặng 01 gói chăm sóc / bảo dưỡng định kỳ miễn phí mỗi năm'
    ]
  },
  {
    id: 'DIAMOND',
    name: 'Kim Cương',
    fullName: 'Đặc Quyền VIP Kim Cương',
    minSpendExclusive: 100000000,
    badgeClass: 'bg-cyan-100 text-cyan-950 border-cyan-400 ring-1 ring-cyan-300/60',
    cardBgClass: 'from-cyan-50 via-sky-50 to-indigo-50/70 border-cyan-300',
    progressBarClass: 'bg-gradient-to-r from-cyan-500 to-indigo-600',
    discountLabel: 'Đặc quyền Thượng khách 15%',
    perks: [
      'Đặc quyền Thượng khách Kim Cương cao nhất trên toàn Hệ sinh thái Toàn Mỹ',
      'Ưu đãi VIP 15% & Chuyên gia trưởng / Bác sĩ trưởng trực tiếp phụ trách',
      'Tặng bộ Voucher Đặc quyền VIP chia sẻ ưu đãi cao cấp cho gia đình & người thân'
    ]
  }
];

/**
 * Xác định thông tin Hạng Đặc Quyền VIP & Tiến trình nâng hạng từ tổng chi tiêu tích lũy
 * Quy tắc chính xác:
 * - Đồng:      totalSpend < 5.000.000
 * - Bạc:       5.000.000 <= totalSpend < 10.000.000
 * - Vàng:      10.000.000 <= totalSpend <= 100.000.000
 * - Kim Cương: totalSpend > 100.000.000
 */
export function getCustomerVipInfo(rawTotalSpend = 0) {
  const totalSpend = Math.max(0, Math.round(Number(rawTotalSpend) || 0));

  if (totalSpend > 100000000) {
    const tier = VIP_TIERS[3]; // DIAMOND
    return {
      ...tier,
      totalSpend,
      nextTier: null,
      amountToNext: 0,
      progressPercent: 100,
      thresholdRuleText: '> 100.000.000 ₫'
    };
  }

  if (totalSpend >= 10000000) {
    const tier = VIP_TIERS[2]; // GOLD (10tr -> 100tr)
    const nextTier = VIP_TIERS[3]; // DIAMOND (> 100tr)
    // Để vượt mốc 100.000.000 ₫ (Kim Cương > 100tr), cần > 100tr (tối thiểu 100.000.001 ₫ hoặc hiển thị phần thiếu tới mốc >100tr)
    const amountToNext = Math.max(1000, 100000000 - totalSpend + (totalSpend === 100000000 ? 1000 : 0));
    const span = 100000000 - 10000000; // 90tr
    const progressPercent = Math.min(99, Math.max(0, Math.round(((totalSpend - 10000000) / span) * 100)));
    return {
      ...tier,
      totalSpend,
      nextTier,
      amountToNext,
      progressPercent,
      thresholdRuleText: '10.000.000 ₫ – 100.000.000 ₫'
    };
  }

  if (totalSpend >= 5000000) {
    const tier = VIP_TIERS[1]; // SILVER (5tr -> < 10tr)
    const nextTier = VIP_TIERS[2]; // GOLD (>= 10tr)
    const amountToNext = 10000000 - totalSpend;
    const span = 10000000 - 5000000; // 5tr
    const progressPercent = Math.min(100, Math.max(0, Math.round(((totalSpend - 5000000) / span) * 100)));
    return {
      ...tier,
      totalSpend,
      nextTier,
      amountToNext,
      progressPercent,
      thresholdRuleText: '5.000.000 ₫ – dưới 10.000.000 ₫'
    };
  }

  // BRONZE (< 5tr)
  const tier = VIP_TIERS[0];
  const nextTier = VIP_TIERS[1]; // SILVER (>= 5tr)
  const amountToNext = 5000000 - totalSpend;
  const progressPercent = Math.min(100, Math.max(0, Math.round((totalSpend / 5000000) * 100)));
  return {
    ...tier,
    totalSpend,
    nextTier,
    amountToNext,
    progressPercent,
    thresholdRuleText: 'Dưới 5.000.000 ₫'
  };
}

/**
 * Thống kê chi tiêu của một khách hàng theo từng Đối tác Kinh doanh trong Hệ sinh thái
 */
export function summarizeCustomerSpendByBusiness(customerVisits = [], businessPartners = []) {
  const bpMap = new Map((businessPartners || []).map(bp => [bp.id, bp]));
  const summaryMap = new Map();

  for (const v of customerVisits || []) {
    const bpId = v.businessPartnerId || DEFAULT_BUSINESS_PARTNER_ID;
    const bpObj = bpMap.get(bpId);
    const bpName = v.businessPartnerName || bpObj?.name || DEFAULT_BUSINESS_PARTNER_NAME;
    const bpCategory = bpObj?.category || 'Nha khoa';

    if (!summaryMap.has(bpId)) {
      summaryMap.set(bpId, {
        businessPartnerId: bpId,
        businessPartnerName: bpName,
        category: bpCategory,
        visitCount: 0,
        totalAmount: 0
      });
    }
    const item = summaryMap.get(bpId);
    item.visitCount += 1;
    item.totalAmount += Math.round(Number(v.amount) || 0);
  }

  return Array.from(summaryMap.values()).sort((a, b) => b.totalAmount - a.totalAmount);
}
