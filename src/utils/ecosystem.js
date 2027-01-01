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
// 3. HỆ THỐNG TÍCH LŨY CHI TIÊU & ĐẶC QUYỀN THÀNH VIÊN 5 CẤP BẬC
//    Tương ứng 1-1 với 5 màu Thẻ Thành viên / Voucher (1Human.at):
//    1. Classic   (< 5.000.000 ₫)                  -> Màu thẻ: ivory (Ivory Classic)
//    2. Gold      (5.000.000 ₫ -> < 10.000.000 ₫)  -> Màu thẻ: gold (Luxury Gold)
//    3. Platinum  (10.000.000 ₫ -> 100.000.000 ₫)  -> Màu thẻ: white (Platinum White)
//    4. Signature (> 100.000.000 ₫ -> 1 tỷ ₫)      -> Màu thẻ: terracotta (Signature Coral)
//    5. Infinite  (> 1.000.000.000 ₫ - > 1 tỷ ₫)   -> Màu thẻ: dark (Obsidian Infinite)
// ============================================================================

export const VIP_TIERS = [
  {
    id: 'CLASSIC',
    rank: 1,
    name: 'Classic',
    fullName: 'Hạng Thành Viên Classic',
    shortRule: '< 5 triệu',
    cardTheme: 'ivory',
    cardThemeLabel: 'Ivory Classic',
    swatchClass: 'bg-[#F7F5F0] text-slate-900 border border-stone-300',
    dotClass: 'bg-[#FF5722]',
    minSpend: 0,
    maxSpendExclusive: 5000000,
    // Nhận diện riêng trên bảng & thẻ khách hàng
    badgeClass: 'bg-[#F7F5F0] text-slate-800 border-stone-300 shadow-2xs',
    rowAccentClass: 'border-l-4 border-l-stone-400',
    avatarClass: 'bg-[#F2EFE9] text-slate-800 ring-1 ring-stone-300',
    filterCardIdleClass: 'bg-[#FAF8F4] text-slate-800 border-stone-200/90 hover:border-stone-400',
    filterCardActiveClass: 'bg-[#F3EFE6] text-slate-950 border-stone-800 ring-2 ring-stone-800/15 shadow-sm',
    memberCardClass: 'bg-[#F7F5F0] text-slate-900 border-stone-300/90',
    memberCardSubTextClass: 'text-slate-600',
    cardBgClass: 'from-[#FAF8F4] to-[#F0ECE1] border-stone-300',
    progressBarClass: 'bg-[#FF5722]',
    discountLabel: 'Tích điểm Hệ sinh thái',
    perks: [
      'Tích lũy doanh số chi tiêu chung trên toàn Hệ sinh thái Toàn Mỹ',
      'Sở hữu Thẻ Thành viên Ivory Classic & Voucher QR giới thiệu bạn bè (Khách hàng không nhận hoa hồng — hoa hồng tính cho CTV ban đầu)',
      'Nhắc lịch chăm sóc định kỳ tại tất cả Đối tác Kinh doanh liên kết'
    ]
  },
  {
    id: 'GOLD',
    rank: 2,
    name: 'Gold',
    fullName: 'Đặc Quyền Thành Viên Gold',
    shortRule: '5 – < 10 triệu',
    cardTheme: 'gold',
    cardThemeLabel: 'Luxury Gold',
    swatchClass: 'bg-gradient-to-tr from-[#1C1813] to-[#CFB06C] text-[#F6E3B4] border border-[#CFB06C]/50',
    dotClass: 'bg-[#CFB06C]',
    minSpend: 5000000,
    maxSpendExclusive: 10000000,
    badgeClass: 'bg-gradient-to-r from-[#231E15] to-[#3A301E] text-[#F6E3B4] border-[#CFB06C]/60 shadow-2xs',
    rowAccentClass: 'border-l-4 border-l-[#C59B27]',
    avatarClass: 'bg-gradient-to-br from-[#231E15] to-[#4A3B22] text-[#F6E3B4] ring-1 ring-[#CFB06C]',
    filterCardIdleClass: 'bg-amber-50/60 text-amber-950 border-amber-200 hover:border-amber-400',
    filterCardActiveClass: 'bg-gradient-to-br from-[#1C1813] via-[#262017] to-[#3A301E] text-[#F6E3B4] border-[#CFB06C] ring-2 ring-[#CFB06C]/30 shadow-md',
    memberCardClass: 'bg-gradient-to-br from-[#1C1813] via-[#17140F] to-[#292218] text-[#F6E3B4] border-[#CFB06C]/45',
    memberCardSubTextClass: 'text-[#DEC993]/85',
    cardBgClass: 'from-amber-50 via-[#FBF5E6] to-amber-100/50 border-[#CFB06C]',
    progressBarClass: 'bg-gradient-to-r from-[#B88917] to-[#DFB858]',
    discountLabel: 'Ưu đãi Hệ sinh thái 5%',
    perks: [
      'Ưu tiên đặt lịch hẹn nhanh tại Nha Khoa Toàn Mỹ & các Đối tác Kinh doanh',
      'Đặc quyền giảm 5% gói chăm sóc mở rộng tại các đơn vị trong Hệ sinh thái',
      'Tặng Voucher tri ân nhân dịp sinh nhật hạng thành viên Gold'
    ]
  },
  {
    id: 'PLATINUM',
    rank: 3,
    name: 'Platinum',
    fullName: 'Đặc Quyền Thành Viên Platinum',
    shortRule: '10 – 100 triệu',
    cardTheme: 'white',
    cardThemeLabel: 'Studio Platinum',
    swatchClass: 'bg-white text-slate-950 border border-teal-400',
    dotClass: 'bg-[#0D9488]',
    minSpend: 10000000,
    maxSpendInclusive: 100000000,
    badgeClass: 'bg-white text-teal-950 border-teal-400 ring-1 ring-inset ring-teal-500/25 shadow-2xs',
    rowAccentClass: 'border-l-4 border-l-teal-500',
    avatarClass: 'bg-white text-teal-900 ring-2 ring-teal-500/45 shadow-2xs',
    filterCardIdleClass: 'bg-white text-slate-900 border-teal-200 hover:border-teal-400',
    filterCardActiveClass: 'bg-white text-teal-950 border-teal-600 ring-2 ring-teal-500/25 shadow-md',
    memberCardClass: 'bg-white text-slate-950 border-teal-300 shadow-sm',
    memberCardSubTextClass: 'text-slate-600',
    cardBgClass: 'from-white via-teal-50/40 to-sky-50/50 border-teal-300',
    progressBarClass: 'bg-gradient-to-r from-teal-500 to-cyan-600',
    discountLabel: 'Ưu đãi Hệ sinh thái 10%',
    perks: [
      'Ưu tiên phục vụ khung giờ Vàng tại toàn bộ Hệ sinh thái (Nha khoa, Salon tóc, Spa...)',
      'Đặc quyền giảm 10% dịch vụ liên kết chéo khi trải nghiệm Đối tác Kinh doanh mới',
      'Tặng 01 gói chăm sóc / bảo dưỡng định kỳ miễn phí mỗi năm'
    ]
  },
  {
    id: 'SIGNATURE',
    rank: 4,
    name: 'Signature',
    fullName: 'Đặc Quyền Thành Viên Signature',
    shortRule: '> 100tr – 1 tỷ',
    cardTheme: 'terracotta',
    cardThemeLabel: 'Signature Terracotta',
    swatchClass: 'bg-gradient-to-tr from-[#E84D2B] to-[#FF6B4A] text-white border border-[#FF6B4A]',
    dotClass: 'bg-white',
    minSpendExclusive: 100000000,
    maxSpendInclusive: 1000000000,
    badgeClass: 'bg-gradient-to-r from-[#FF6B4A] to-[#E84D2B] text-white border-[#E84D2B] shadow-2xs',
    rowAccentClass: 'border-l-4 border-l-[#E84D2B]',
    avatarClass: 'bg-gradient-to-br from-[#FF6B4A] to-[#E84D2B] text-white ring-1 ring-[#E84D2B]/40 shadow-2xs',
    filterCardIdleClass: 'bg-orange-50/60 text-[#9A2B13] border-orange-200 hover:border-[#E84D2B]',
    filterCardActiveClass: 'bg-gradient-to-br from-[#FF6B4A] to-[#E84D2B] text-white border-[#E84D2B] ring-2 ring-[#E84D2B]/30 shadow-md',
    memberCardClass: 'bg-gradient-to-br from-[#FF6B4A] to-[#E84D2B] text-white border-[#E84D2B]',
    memberCardSubTextClass: 'text-white/85',
    cardBgClass: 'from-orange-50 via-[#FFF2EE] to-amber-50/50 border-[#FF6B4A]/60',
    progressBarClass: 'bg-gradient-to-r from-[#FF6B4A] to-[#E84D2B]',
    discountLabel: 'Đặc quyền Signature 15%',
    perks: [
      'Đặc quyền Signature ưu tiên chuyên gia trưởng / bác sĩ trưởng trực tiếp phụ trách',
      'Ưu đãi giảm 15% trên toàn chuỗi Đối tác Kinh doanh trong Hệ sinh thái Toàn Mỹ',
      'Tặng bộ Voucher Signature chia sẻ đặc quyền VIP cho gia đình & đối tác'
    ]
  },
  {
    id: 'INFINITE',
    rank: 5,
    name: 'Infinite',
    fullName: 'Đặc Quyền Thượng Khách Infinite',
    shortRule: '> 1 tỷ đồng',
    cardTheme: 'dark',
    cardThemeLabel: 'Obsidian Infinite',
    swatchClass: 'bg-[#16181F] text-amber-300 border border-amber-400/50',
    dotClass: 'bg-[#F59E0B]',
    minSpendExclusive: 1000000000,
    badgeClass: 'bg-gradient-to-r from-[#181A20] via-[#121317] to-[#0A0B0E] text-amber-300 border-amber-400/60 ring-1 ring-amber-400/20 shadow-xs',
    rowAccentClass: 'border-l-4 border-l-slate-950',
    avatarClass: 'bg-gradient-to-br from-[#181A20] to-[#0A0B0E] text-amber-400 ring-1 ring-amber-400/70 shadow-xs',
    filterCardIdleClass: 'bg-slate-900/[0.04] text-slate-900 border-slate-300 hover:border-slate-900',
    filterCardActiveClass: 'bg-gradient-to-br from-[#181A20] via-[#121317] to-[#0A0B0E] text-white border-amber-400/70 ring-2 ring-slate-900/25 shadow-lg',
    memberCardClass: 'bg-gradient-to-br from-[#181A20] via-[#121317] to-[#0A0B0E] text-white border-slate-700 shadow-lg',
    memberCardSubTextClass: 'text-slate-300',
    cardBgClass: 'from-slate-100 via-slate-50 to-amber-50/40 border-slate-800/40',
    progressBarClass: 'bg-gradient-to-r from-slate-900 via-slate-800 to-amber-500',
    discountLabel: 'Thượng khách Infinite 20%',
    perks: [
      'Đỉnh cao Thượng khách Infinite (> 1 tỷ ₫) — Phòng dịch vụ Private riêng biệt toàn Hệ sinh thái',
      'Đặc quyền ưu đãi tối đa 20% & Trợ lý chăm sóc cá nhân (Concierge 1:1) trọn đời',
      'Đặc quyền cấp Thẻ quà tặng VIP miễn phí thường niên cho người thân trong gia đình'
    ]
  }
];

/**
 * Tra cứu cấu hình Hạng thành viên theo màu thẻ (ivory | gold | white | terracotta | dark)
 */
export function getVipTierByCardTheme(cardTheme = 'ivory') {
  return VIP_TIERS.find(t => t.cardTheme === cardTheme) || VIP_TIERS[0];
}

/**
 * Xác định thông tin Cấp bậc Thành viên & Tiến trình nâng hạng từ tổng chi tiêu tích lũy:
 * - Classic:   totalSpend < 5.000.000 ₫
 * - Gold:      5.000.000 ₫ <= totalSpend < 10.000.000 ₫
 * - Platinum:  10.000.000 ₫ <= totalSpend <= 100.000.000 ₫
 * - Signature: 100.000.000 ₫ < totalSpend <= 1.000.000.000 ₫
 * - Infinite:  totalSpend > 1.000.000.000 ₫ (> 1 tỷ đồng)
 */
export function getCustomerVipInfo(rawTotalSpend = 0) {
  const totalSpend = Math.max(0, Math.round(Number(rawTotalSpend) || 0));

  // 5. INFINITE (> 1.000.000.000 ₫)
  if (totalSpend > 1000000000) {
    const tier = VIP_TIERS[4];
    return {
      ...tier,
      totalSpend,
      nextTier: null,
      amountToNext: 0,
      progressPercent: 100,
      thresholdRuleText: 'Trên 1.000.000.000 ₫ (> 1 tỷ đồng)'
    };
  }

  // 4. SIGNATURE (> 100.000.000 ₫ – 1.000.000.000 ₫)
  if (totalSpend > 100000000) {
    const tier = VIP_TIERS[3];
    const nextTier = VIP_TIERS[4]; // INFINITE (> 1 tỷ)
    const amountToNext = Math.max(
      1000,
      1000000000 - totalSpend + (totalSpend === 1000000000 ? 1000 : 0)
    );
    const span = 1000000000 - 100000000; // 900tr
    const progressPercent = Math.min(
      99,
      Math.max(1, Math.round(((totalSpend - 100000000) / span) * 100))
    );
    return {
      ...tier,
      totalSpend,
      nextTier,
      amountToNext,
      progressPercent,
      thresholdRuleText: 'Trên 100.000.000 ₫ – 1.000.000.000 ₫'
    };
  }

  // 3. PLATINUM (10.000.000 ₫ – 100.000.000 ₫)
  if (totalSpend >= 10000000) {
    const tier = VIP_TIERS[2];
    const nextTier = VIP_TIERS[3]; // SIGNATURE (> 100tr)
    const amountToNext = Math.max(
      1000,
      100000000 - totalSpend + (totalSpend === 100000000 ? 1000 : 0)
    );
    const span = 100000000 - 10000000; // 90tr
    const progressPercent = Math.min(
      99,
      Math.max(0, Math.round(((totalSpend - 10000000) / span) * 100))
    );
    return {
      ...tier,
      totalSpend,
      nextTier,
      amountToNext,
      progressPercent,
      thresholdRuleText: '10.000.000 ₫ – 100.000.000 ₫'
    };
  }

  // 2. GOLD (5.000.000 ₫ – < 10.000.000 ₫)
  if (totalSpend >= 5000000) {
    const tier = VIP_TIERS[1];
    const nextTier = VIP_TIERS[2]; // PLATINUM (>= 10tr)
    const amountToNext = 10000000 - totalSpend;
    const span = 10000000 - 5000000; // 5tr
    const progressPercent = Math.min(
      100,
      Math.max(0, Math.round(((totalSpend - 5000000) / span) * 100))
    );
    return {
      ...tier,
      totalSpend,
      nextTier,
      amountToNext,
      progressPercent,
      thresholdRuleText: '5.000.000 ₫ – dưới 10.000.000 ₫'
    };
  }

  // 1. CLASSIC (< 5.000.000 ₫)
  const tier = VIP_TIERS[0];
  const nextTier = VIP_TIERS[1]; // GOLD (>= 5tr)
  const amountToNext = 5000000 - totalSpend;
  const progressPercent = Math.min(
    100,
    Math.max(0, Math.round((totalSpend / 5000000) * 100))
  );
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
