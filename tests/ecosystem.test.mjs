import {
  DEFAULT_BUSINESS_PARTNER_ID,
  DEFAULT_BUSINESS_PARTNER_CODE,
  DEFAULT_BUSINESS_PARTNER_NAME,
  ensureDefaultBusinessPartner,
  generateBusinessPartnerCode,
  generateUnifiedCustomerCode,
  isUnifiedCustomerCodeForPartner,
  normalizeCustomersWithUnifiedCodes,
  resolveVoucherOrReferralInput,
  buildCustomerVoucherLink,
  getVoucherCodeFromSearch,
  getCustomerVipInfo,
  summarizeCustomerSpendByBusiness
} from '../src/utils/ecosystem.js';
import { calculateMonthlySettlement } from '../src/services/commissionEngine.js';
import { getPresetStepsForService } from '../src/utils/treatmentSteps.js';
import { generateQrMatrix } from '../src/utils/qrcode.js';

function assert(condition, message) {
  if (!condition) {
    console.error(`❌ FAIL: ${message}`);
    process.exit(1);
  } else {
    console.log(`✅ PASS: ${message}`);
  }
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    console.error(`❌ FAIL: ${message} (Expected: ${expected}, Got: ${actual})`);
    process.exit(1);
  } else {
    console.log(`✅ PASS: ${message} = ${actual}`);
  }
}

console.log('====================================================');
console.log('KIỂM THỬ HỆ SINH THÁI ĐỐI TÁC KD, ID ĐỒNG NHẤT & VIP (tests/ecosystem.test.mjs)');
console.log('====================================================\n');

// ----------------------------------------------------
// 1. ĐỐI TÁC KINH DOANH & CHUYỂN DỮ LIỆU CŨ VỀ NHA KHOA TOÀN MỸ
// ----------------------------------------------------
console.log('--- 1. ĐỐI TÁC KINH DOANH & ĐƠN VỊ MẶC ĐỊNH NHA KHOA TOÀN MỸ ---');
const bps0 = ensureDefaultBusinessPartner([]);
assertEqual(bps0.length, 1, 'Danh sách rỗng luôn tự động có 1 Đối tác Kinh doanh mặc định');
assertEqual(bps0[0].id, DEFAULT_BUSINESS_PARTNER_ID, 'ID mặc định cố định cho Nha Khoa Toàn Mỹ');
assertEqual(bps0[0].code, DEFAULT_BUSINESS_PARTNER_CODE, 'Mã mặc định NKTM');
assertEqual(bps0[0].name, DEFAULT_BUSINESS_PARTNER_NAME, 'Tên mặc định Nha Khoa Toàn Mỹ');
assertEqual(bps0[0].isDefault, true, 'isDefault = true');

const newhairCode = generateBusinessPartnerCode('Salon tóc Newhair');
assertEqual(newhairCode, 'NEWHAIR', 'Sinh mã tự động cho Salon tóc Newhair = NEWHAIR');

const bps2 = ensureDefaultBusinessPartner([
  { id: 'bp-newhair', code: 'NEWHAIR', name: 'Salon tóc Newhair', category: 'Salon tóc', active: true }
]);
assertEqual(bps2.length, 2, 'Hệ sinh thái gồm Nha Khoa Toàn Mỹ + Salon tóc Newhair');

const hairSteps = getPresetStepsForService('Combo Uốn Phục Hồi Keratin', 'Salon tóc');
assert(hairSteps.length >= 2 && hairSteps[0].name.toLowerCase().includes('tóc'), 'Gợi ý đúng bước dịch vụ ngành Salon tóc');

// ----------------------------------------------------
// 2. MÃ ID KHÁCH HÀNG ĐỒNG NHẤT (<MÃ_REF>-KH<SỐ>) & CHUỖI VOUCHER
// ----------------------------------------------------
console.log('\n--- 2. MÃ ID KHÁCH HÀNG ĐỒNG NHẤT (<MÃ_REF>-KH<SỐ>) & VOUCHER CHUỖI KH ---');
const ctvList = [
  { id: 'ctv-1', code: 'REF-N5JY', name: 'Nguyễn Minh Đạt', parentId: null, depth: 0 },
  { id: 'ctv-2', code: 'REF-YRW43C', name: 'Thân Thái Đức', parentId: null, depth: 0 }
];

const c1Code = generateUnifiedCustomerCode(ctvList[0], []);
assertEqual(c1Code, 'REF-N5JY-KH0001', 'Khách đầu tiên của REF-N5JY có Mã ID đồng nhất REF-N5JY-KH0001');
assert(isUnifiedCustomerCodeForPartner('REF-N5JY-KH0001', 'REF-N5JY'), 'Xác thực đúng định dạng <REF>-KH<SỐ>');

const existingCusts = [
  { id: 'cust-1', code: 'REF-N5JY-KH0001', name: 'Khách F1', ownerPartnerId: 'ctv-1', depth: 1 }
];
const c2Code = generateUnifiedCustomerCode(ctvList[0], existingCusts);
assertEqual(c2Code, 'REF-N5JY-KH0002', 'Khách tiếp theo trong chuỗi REF-N5JY có Mã ID REF-N5JY-KH0002');

// Chuẩn hóa dữ liệu khách cũ (KH-2026-0001 -> REF-N5JY-KH0001)
const legacyList = [
  { id: 'old-1', code: 'KH-2026-0001', name: 'Khách Cũ 1', ownerPartnerId: 'ctv-1', depth: 1, createdAt: '2026-10-01T00:00:00Z' },
  { id: 'old-2', code: 'KH-2026-0002', name: 'Khách Cũ 2', ownerPartnerId: 'ctv-1', referrerCustomerId: 'old-1', depth: 2, createdAt: '2026-10-02T00:00:00Z' }
];
const normRes = normalizeCustomersWithUnifiedCodes(legacyList, ctvList);
assertEqual(normRes.customers[0].code, 'REF-N5JY-KH0001', 'Chuẩn hóa khách cũ 1 sang REF-N5JY-KH0001');
assertEqual(normRes.customers[1].code, 'REF-N5JY-KH0002', 'Chuẩn hóa khách cũ 2 sang REF-N5JY-KH0002');
assertEqual(normRes.migratedUpdates.length, 2, 'Ghi nhận 2 bản ghi cần đồng bộ code lên DB');

// Tra cứu Voucher khách giới thiệu -> Tự tăng tầng F2, F3... và giữ nguyên CTV ban đầu
const lookupCust = resolveVoucherOrReferralInput('ref-n5jy-kh0002', normRes.customers, ctvList);
assertEqual(lookupCust.type, 'customer', 'Nhận diện đúng Mã Voucher từ Khách hàng cũ');
assertEqual(lookupCust.customer.id, 'old-2', 'Khớp đúng khách giới thiệu cha');
assertEqual(lookupCust.partner.id, 'ctv-1', 'Kế thừa đúng CTV ban đầu REF-N5JY');
assertEqual(lookupCust.nextDepth, 3, 'Khách mới tự động xếp tầng F3 (4% hoa hồng)');

// Tra cứu Mã REF CTV trực tiếp -> Tầng F1 (8%)
const lookupCtv = resolveVoucherOrReferralInput('REF-YRW43C', normRes.customers, ctvList);
assertEqual(lookupCtv.type, 'partner', 'Nhận diện đúng Mã REF của Cộng tác viên');
assertEqual(lookupCtv.nextDepth, 1, 'Khách trực tiếp từ CTV xếp tầng F1 (8%)');

// Link Voucher URL
const vUrl = buildCustomerVoucherLink('REF-N5JY-KH0001', 'https://crm-toanmygroup.cloud/');
assertEqual(vUrl, 'https://crm-toanmygroup.cloud/?voucher=REF-N5JY-KH0001', 'Tạo đúng link Voucher khách hàng');
assertEqual(getVoucherCodeFromSearch('?voucher=ref-n5jy-kh0001'), 'REF-N5JY-KH0001', 'Đọc đúng ?voucher từ URL');

// ----------------------------------------------------
// 3. TÍCH LŨY CHI TIÊU ĐA ĐỐI TÁC & HOA HỒNG 8%, 6%, 4%, 3%
// ----------------------------------------------------
console.log('\n--- 3. KHÁCH HÀNG CHUNG CHI TIÊU ĐA ĐỐI TÁC (NHA KHOA + SALON TÓC) ---');
const ecoCustomers = [
  { id: 'ec1', code: 'REF-N5JY-KH0001', name: 'Chị Lan (F1)', ownerPartnerId: 'ctv-1', referrerCustomerId: null, depth: 1 },
  { id: 'ec2', code: 'REF-N5JY-KH0002', name: 'Chị Mai (F2)', ownerPartnerId: 'ctv-1', referrerCustomerId: 'ec1', depth: 2 },
  { id: 'ec3', code: 'REF-N5JY-KH0003', name: 'Anh Hùng (F3)', ownerPartnerId: 'ctv-1', referrerCustomerId: 'ec2', depth: 3 },
  { id: 'ec4', code: 'REF-N5JY-KH0004', name: 'Chị Thảo (F4)', ownerPartnerId: 'ctv-1', referrerCustomerId: 'ec3', depth: 4 }
];

// Chị Lan vừa bọc sứ tại Nha Khoa Toàn Mỹ (30tr), vừa làm tóc tại Salon tóc Newhair (3tr)!
const ecoVisits = [
  {
    id: 'ev1',
    customerId: 'ec1',
    amount: 30000000,
    businessPartnerId: DEFAULT_BUSINESS_PARTNER_ID,
    businessPartnerName: 'Nha Khoa Toàn Mỹ',
    occurredAt: '2026-12-10T10:00:00Z'
  },
  {
    id: 'ev2',
    customerId: 'ec1',
    amount: 3000000,
    businessPartnerId: 'bp-newhair',
    businessPartnerName: 'Salon tóc Newhair',
    occurredAt: '2026-12-15T14:00:00Z'
  },
  {
    id: 'ev3',
    customerId: 'ec2',
    amount: 5000000, // F2: 6% = 300.000
    businessPartnerId: 'bp-newhair',
    businessPartnerName: 'Salon tóc Newhair',
    occurredAt: '2026-12-18T09:00:00Z'
  },
  {
    id: 'ev4',
    customerId: 'ec3',
    amount: 10000000, // F3: 4% = 400.000
    businessPartnerId: DEFAULT_BUSINESS_PARTNER_ID,
    businessPartnerName: 'Nha Khoa Toàn Mỹ',
    occurredAt: '2026-12-20T09:00:00Z'
  },
  {
    id: 'ev5',
    customerId: 'ec4',
    amount: 10000000, // F4: 3% = 300.000
    businessPartnerId: 'bp-newhair',
    businessPartnerName: 'Salon tóc Newhair',
    occurredAt: '2026-12-22T09:00:00Z'
  }
];

const lanByBp = summarizeCustomerSpendByBusiness(
  ecoVisits.filter(v => v.customerId === 'ec1'),
  bps2
);
assertEqual(lanByBp.length, 2, 'Chị Lan có lịch sử chi tiêu liên thông tại 2 Đối tác Kinh doanh');
assertEqual(lanByBp[0].businessPartnerName, 'Nha Khoa Toàn Mỹ', 'Đối tác chi tiêu cao nhất của Chị Lan là Nha Khoa Toàn Mỹ');
assertEqual(lanByBp[0].totalAmount, 30000000, 'Chi tiêu Nha Khoa Toàn Mỹ = 30.000.000 ₫');
assertEqual(lanByBp[1].businessPartnerName, 'Salon tóc Newhair', 'Đối tác thứ 2 là Salon tóc Newhair');
assertEqual(lanByBp[1].totalAmount, 3000000, 'Chi tiêu Salon tóc Newhair = 3.000.000 ₫');

// Kiểm tra hoa hồng CTV tính chung trên toàn hệ sinh thái:
// F1 (33tr * 8% = 2.640.000) + F2 (5tr * 6% = 300.000) + F3 (10tr * 4% = 400.000) + F4 (10tr * 3% = 300.000) = 3.640.000
const ecoSettle = calculateMonthlySettlement('2026-12', {
  partners: ctvList,
  customers: ecoCustomers,
  visits: ecoVisits,
  settlements: []
});
const ctv1Row = ecoSettle.partnerRows.find(r => r.partnerId === 'ctv-1');
assertEqual(ctv1Row.ownRevenue, 58000000, 'Tổng doanh thu hệ sinh thái của CTV 1 = 58.000.000 ₫');
assertEqual(ctv1Row.commission, 3640000, 'Tổng hoa hồng đa đối tác (8%, 6%, 4%, 3%) = 3.640.000 ₫');

// ----------------------------------------------------
// 4. KIỂM THỬ CHÍNH XÁC 5 CẤP BẬC THÀNH VIÊN & 5 MÀU THẺ VOUCHER
//    Classic (< 5tr) -> Gold (5tr - < 10tr) -> Platinum (10tr - 100tr)
//    -> Signature (> 100tr - 1 tỷ) -> Infinite (> 1 tỷ đồng)
// ----------------------------------------------------
console.log('\n--- 4. PHÂN BẬC 5 HẠNG THÀNH VIÊN & 5 MÀU THẺ (CLASSIC -> INFINITE > 1 TỶ) ---');
assertEqual(getCustomerVipInfo(0).id, 'CLASSIC', '0 ₫ -> Hạng Classic (CLASSIC)');
assertEqual(getCustomerVipInfo(0).cardTheme, 'ivory', 'Classic tương ứng màu thẻ ivory');
assertEqual(getCustomerVipInfo(4999999).id, 'CLASSIC', '4.999.999 ₫ (< 5tr) -> Hạng Classic');
assertEqual(getCustomerVipInfo(4000000).amountToNext, 1000000, '4tr cần thêm 1tr để lên Hạng Gold');

assertEqual(getCustomerVipInfo(5000000).id, 'GOLD', '5.000.000 ₫ -> Hạng Gold (GOLD)');
assertEqual(getCustomerVipInfo(5000000).cardTheme, 'gold', 'Gold tương ứng màu thẻ gold');
assertEqual(getCustomerVipInfo(9999999).id, 'GOLD', '9.999.999 ₫ (< 10tr) -> Hạng Gold');
assertEqual(getCustomerVipInfo(7500000).amountToNext, 2500000, '7.5tr cần thêm 2.5tr để lên Hạng Platinum');

assertEqual(getCustomerVipInfo(10000000).id, 'PLATINUM', '10.000.000 ₫ -> Hạng Platinum (PLATINUM)');
assertEqual(getCustomerVipInfo(10000000).cardTheme, 'white', 'Platinum tương ứng màu thẻ white');
assertEqual(getCustomerVipInfo(50000000).id, 'PLATINUM', '50.000.000 ₫ -> Hạng Platinum');
assertEqual(getCustomerVipInfo(100000000).id, 'PLATINUM', '100.000.000 ₫ (≤ 100tr) -> Hạng Platinum');

assertEqual(getCustomerVipInfo(100000001).id, 'SIGNATURE', '100.000.001 ₫ (> 100tr) -> Hạng Signature (SIGNATURE)');
assertEqual(getCustomerVipInfo(250000000).cardTheme, 'terracotta', 'Signature tương ứng màu thẻ terracotta');
assertEqual(getCustomerVipInfo(1000000000).id, 'SIGNATURE', '1.000.000.000 ₫ (≤ 1 tỷ) -> Hạng Signature');

assertEqual(getCustomerVipInfo(1000000001).id, 'INFINITE', '1.000.000.001 ₫ (> 1 tỷ) -> Hạng Infinite (INFINITE)');
assertEqual(getCustomerVipInfo(2500000000).cardTheme, 'dark', 'Infinite tương ứng màu thẻ dark (Obsidian)');
assertEqual(getCustomerVipInfo(2500000000).nextTier, null, 'Hạng Infinite là cấp bậc cao nhất');

// ----------------------------------------------------
// 5. KIỂM THỬ MA TRẬN QR CODE THUẦN JS CHO THẺ VOUCHER
// ----------------------------------------------------
console.log('\n--- 5. KIỂM THỬ QR MATRIX GENERATOR CHO THẺ VOUCHER PNG 4K ---');
const qrMat = generateQrMatrix('https://crm-toanmygroup.cloud/?voucher=REF-N5JY-KH0001');
assert(Array.isArray(qrMat) && qrMat.length >= 29, `QR Matrix hợp lệ kích thước ${qrMat.length}x${qrMat.length}`);
assertEqual(qrMat[0][0], true, 'Góc Finder Pattern trên-trái (0,0) = dark');
assertEqual(qrMat[3][3], true, 'Tâm Finder Pattern trên-trái (3,3) = dark');
assertEqual(qrMat[0][qrMat.length - 1], true, 'Góc Finder Pattern trên-phải = dark');
assertEqual(qrMat[qrMat.length - 1][0], true, 'Góc Finder Pattern dưới-trái = dark');

console.log('\n🎉 TOÀN BỘ KIỂM THỬ HỆ SINH THÁI ĐỐI TÁC KD, ID ĐỒNG NHẤT & ĐẶC QUYỀN VIP PASS 100%!');
