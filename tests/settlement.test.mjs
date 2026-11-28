import {
  calculateMonthlySettlement,
  calculateCustomerCredit,
  CREDIT_ON_ARRIVED,
  CREDIT_ON_COMPLETED
} from '../src/services/commissionEngine.js';
import fs from 'fs';
import path from 'path';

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
console.log('CHẠY BỘ KIỂM THỬ TỰ ĐỘNG PLAN V5 (tests/settlement.test.mjs)');
console.log('====================================================\n');

// ----------------------------------------------------
// TEST 1 — BỘ SỐ LIỆU CHUẨN 172.000.000 VNĐ
// ----------------------------------------------------
console.log('--- TEST 1: KIỂM TRA SỐ LIỆU TÍNH TOÁN KỲ 2026-11 ---');

const partnersTest1 = [
  { id: 'P1', code: 'REF-P1', name: 'Đối tác P1', parentId: null, depth: 0 },
  { id: 'P2', code: 'REF-P2', name: 'Đối tác P2', parentId: 'P1', depth: 1 },
  { id: 'P3', code: 'REF-P3', name: 'Đối tác P3', parentId: 'P2', depth: 2 },
];

const customersTest1 = [
  { id: 'c1', code: 'KH-01', name: 'c1', ownerPartnerId: 'P1', referrerCustomerId: null, depth: 1, status: 'completed' },
  { id: 'c2', code: 'KH-02', name: 'c2', ownerPartnerId: 'P1', referrerCustomerId: 'c1', depth: 2, status: 'completed' },
  { id: 'c3', code: 'KH-03', name: 'c3', ownerPartnerId: 'P1', referrerCustomerId: 'c1', depth: 2, status: 'completed' },
  { id: 'c4', code: 'KH-04', name: 'c4', ownerPartnerId: 'P2', referrerCustomerId: null, depth: 1, status: 'completed' },
  { id: 'c5', code: 'KH-05', name: 'c5', ownerPartnerId: 'P2', referrerCustomerId: 'c4', depth: 2, status: 'completed' },
  { id: 'c6', code: 'KH-06', name: 'c6', ownerPartnerId: 'P3', referrerCustomerId: null, depth: 1, status: 'completed' },
];

const visitsTest1 = [
  { id: 'v1_1', customerId: 'c1', amount: 32000000, note: 'Gói đầu tiên', occurredAt: '2026-11-05T10:00:00Z' },
  { id: 'v1_2', customerId: 'c1', amount: 5000000, note: 'Tái điều trị', occurredAt: '2026-11-05T15:00:00Z' },
  { id: 'v2', customerId: 'c2', amount: 45000000, note: 'Gói đầu tiên', occurredAt: '2026-11-05T10:00:00Z' },
  { id: 'v3', customerId: 'c3', amount: 4000000, note: 'Gói đầu tiên', occurredAt: '2026-11-05T10:00:00Z' },
  { id: 'v4', customerId: 'c4', amount: 38000000, note: 'Gói đầu tiên', occurredAt: '2026-11-05T10:00:00Z' },
  { id: 'v5', customerId: 'c5', amount: 28000000, note: 'Gói đầu tiên', occurredAt: '2026-11-05T10:00:00Z' },
  { id: 'v6', customerId: 'c6', amount: 20000000, note: 'Gói đầu tiên', occurredAt: '2026-11-05T10:00:00Z' },
];

const res1 = calculateMonthlySettlement('2026-11', {
  partners: partnersTest1,
  customers: customersTest1,
  visits: visitsTest1,
  settlements: []
});

const p1 = res1.partnerRows.find(r => r.partnerId === 'P1');
const p2 = res1.partnerRows.find(r => r.partnerId === 'P2');
const p3 = res1.partnerRows.find(r => r.partnerId === 'P3');

assertEqual(res1.periodRevenue, 172000000, 'periodRevenue');
assertEqual(res1.totalCtvCommission, 12220000, 'totalCtvCommission (F1: 8%, F2: 6%, F3: 4%, F4+: 3%)');
assertEqual(res1.totalPlatformShare, 0, 'totalPlatformShare (Sàn không thu = 0)');
assertEqual(res1.totalBranchFee, 2120000, 'totalBranchFee (2%)');
assertEqual(res1.totalCost, 14340000, 'totalCost');
assertEqual(res1.costPercent, 8.3, 'costPercent');

assertEqual(p1.ownRevenue, 86000000, 'P1 ownRevenue');
assertEqual(p1.branchRevenue, 172000000, 'P1 branchRevenue');
assertEqual(p1.commission, 5900000, 'P1 commission (8%×37tr + 6%×49tr)');
assertEqual(p1.branchFee, 1720000, 'P1 branchFee (2% × 86tr)');

assertEqual(p2.ownRevenue, 66000000, 'P2 ownRevenue');
assertEqual(p2.branchRevenue, 86000000, 'P2 branchRevenue');
assertEqual(p2.commission, 4720000, 'P2 commission (8%×38tr + 6%×28tr)');
assertEqual(p2.branchFee, 400000, 'P2 branchFee (2% × 20tr)');

assertEqual(p3.ownRevenue, 20000000, 'P3 ownRevenue');
assertEqual(p3.branchRevenue, 20000000, 'P3 branchRevenue');
assertEqual(p3.commission, 1600000, 'P3 commission (8%×20tr)');
assertEqual(p3.branchFee, 0, 'P3 branchFee');

// ----------------------------------------------------
// TEST 2 — CỘNG DỒN TẦNG SÂU (P1 -> P2 -> P3 -> P4)
// ----------------------------------------------------
console.log('\n--- TEST 2: CỘNG DỒN TẦNG SÂU ---');
const partnersTest2 = [
  ...partnersTest1,
  { id: 'P4', code: 'REF-P4', name: 'Đối tác P4', parentId: 'P3', depth: 3 }
];
const customersTest2 = [
  ...customersTest1,
  { id: 'c7', code: 'KH-07', name: 'c7', ownerPartnerId: 'P4', referrerCustomerId: null, depth: 1 }
];
const visitsTest2 = [
  ...visitsTest1,
  { id: 'v7', customerId: 'c7', amount: 10000000, note: 'Gói đầu tiên', occurredAt: '2026-11-05T10:00:00Z' }
];

const res2 = calculateMonthlySettlement('2026-11', {
  partners: partnersTest2,
  customers: customersTest2,
  visits: visitsTest2,
  settlements: []
});

const p1_2 = res2.partnerRows.find(r => r.partnerId === 'P1');
const p2_2 = res2.partnerRows.find(r => r.partnerId === 'P2');
const p3_2 = res2.partnerRows.find(r => r.partnerId === 'P3');

assertEqual(p3_2.branchFee, 200000, 'P3 branchFee (+200.000)');
assertEqual(p2_2.branchFee, 600000, 'P2 branchFee (+600.000)');
assertEqual(p1_2.branchFee, 1920000, 'P1 branchFee (+1.920.000)');

// ----------------------------------------------------
// TEST 2.0 — CHỈ ĐỊNH CTV ĐƯỢC THƯỞNG QUẢN LÝ (isDesignatedManager)
// ----------------------------------------------------
console.log('\n--- TEST 2.0: CHỈ ĐỊNH CTV ĐƯỢC THƯỞNG QUẢN LÝ (isDesignatedManager) ---');
const partnersTestDesignation = [
  { id: 'P1', code: 'REF-P1', name: 'P1', parentId: null, isDesignatedManager: true },
  { id: 'P2', code: 'REF-P2', name: 'P2', parentId: 'P1', isDesignatedManager: false },
  { id: 'P3', code: 'REF-P3', name: 'P3', parentId: 'P2', isDesignatedManager: false }
];
const customersTestDesignation = [
  { id: 'c1', ownerPartnerId: 'P1', depth: 1 },
  { id: 'c2', ownerPartnerId: 'P2', depth: 1 },
  { id: 'c3', ownerPartnerId: 'P3', depth: 1 }
];
const visitsTestDesignation = [
  { id: 'v1', customerId: 'c1', amount: 10000000, occurredAt: '2026-11-05T10:00:00Z' },
  { id: 'v2', customerId: 'c2', amount: 20000000, occurredAt: '2026-11-05T10:00:00Z' },
  { id: 'v3', customerId: 'c3', amount: 30000000, occurredAt: '2026-11-05T10:00:00Z' }
];
const resDesignation = calculateMonthlySettlement('2026-11', {
  partners: partnersTestDesignation,
  customers: customersTestDesignation,
  visits: visitsTestDesignation,
  settlements: []
});
const p1Des = resDesignation.partnerRows.find(r => r.partnerId === 'P1');
const p2Des = resDesignation.partnerRows.find(r => r.partnerId === 'P2');
const p3Des = resDesignation.partnerRows.find(r => r.partnerId === 'P3');

// P2 có nhánh P3 (30tr), nhưng isDesignatedManager = false -> branchFee phải bằng 0
assertEqual(p2Des.branchFee, 0, 'P2 có nhánh nhưng isDesignatedManager: false -> branchFee = 0');
// P1 có nhánh P2 + P3 (50tr), isDesignatedManager = true -> branchFee = 2% * 50tr = 1.000.000
assertEqual(p1Des.branchFee, 1000000, 'P1 isDesignatedManager: true -> branchFee = 1.000.000 (2% * 50tr)');
assertEqual(p3Des.branchFee, 0, 'P3 không có nhánh con -> branchFee = 0');

// Kiểm thử mặc định: Chỉ Nguyễn Minh Đạt & Thân Thái Đức được hưởng 2%
console.log('\n--- TEST 2.0.1: MẶC ĐỊNH CHỈ NGUYỄN MINH ĐẠT & THÂN THÁI ĐỨC HƯỞNG 2% ---');
const realPartnersTest = [
  { id: 'dat', code: 'REF-N5JY', name: 'Nguyễn Minh Đạt', parentId: null },
  { id: 'duc', code: 'REF-YRW43C', name: 'Thân Thái  Đức', parentId: null },
  { id: 'khanh', code: 'REF-PTZSUL', name: 'Nguyễn Quốc Khanh', parentId: 'duc' },
  { id: 'ctv_sub', code: 'REF-SUB', name: 'CTV Tuyến Dưới', parentId: 'khanh' }
];
const realCustomersTest = [
  { id: 'ckhanh', ownerPartnerId: 'khanh', depth: 1 },
  { id: 'csub', ownerPartnerId: 'ctv_sub', depth: 1 }
];
const realVisitsTest = [
  { id: 'vkhanh', customerId: 'ckhanh', amount: 50000000, occurredAt: '2026-11-05T10:00:00Z' },
  { id: 'vsub', customerId: 'csub', amount: 20000000, occurredAt: '2026-11-05T10:00:00Z' }
];
const resReal = calculateMonthlySettlement('2026-11', {
  partners: realPartnersTest,
  customers: realCustomersTest,
  visits: realVisitsTest,
  settlements: []
});
const ducRow = resReal.partnerRows.find(r => r.partnerId === 'duc');
const khanhRow = resReal.partnerRows.find(r => r.partnerId === 'khanh');
// Thân Thái Đức có con là Nguyễn Quốc Khanh (doanh thu nhánh 70tr) -> nhận 2% * 70tr = 1.400.000
assertEqual(ducRow.branchFee, 1400000, 'Thân Thái Đức được hưởng 2% thưởng quản lý: 1.400.000 ₫');
// Nguyễn Quốc Khanh có con là ctv_sub (doanh thu nhánh 20tr), nhưng KHÔNG phải Đạt hay Đức -> branchFee = 0
assertEqual(khanhRow.branchFee, 0, 'Nguyễn Quốc Khanh không nằm trong danh sách chỉ định -> branchFee = 0 ₫');

// ----------------------------------------------------
// TEST 2.1 — KIỂM THỬ ĐỘ SÂU KHÁCH HÀNG: F1 (8%), F2 (6%), F3 (4%), F4..N (3%)
// ----------------------------------------------------
console.log('\n--- TEST 2.1: TỶ LỆ HOA HỒNG F1 (8%), F2 (6%), F3 (4%), F4..N (3%) ---');
const depthTestCustomers = [
  { id: 'cd1', ownerPartnerId: 'P1', depth: 1 },
  { id: 'cd2', ownerPartnerId: 'P1', depth: 2 },
  { id: 'cd3', ownerPartnerId: 'P1', depth: 3 },
  { id: 'cd4', ownerPartnerId: 'P1', depth: 4 },
  { id: 'cd10', ownerPartnerId: 'P1', depth: 10 },
];
const depthTestVisits = [
  { id: 'vd1', customerId: 'cd1', amount: 10000000, occurredAt: '2026-11-01T00:00:00Z' }, // 10tr * 8% = 800.000
  { id: 'vd2', customerId: 'cd2', amount: 10000000, occurredAt: '2026-11-01T00:00:00Z' }, // 10tr * 6% = 600.000
  { id: 'vd3', customerId: 'cd3', amount: 10000000, occurredAt: '2026-11-01T00:00:00Z' }, // 10tr * 4% = 400.000
  { id: 'vd4', customerId: 'cd4', amount: 20000000, occurredAt: '2026-11-01T00:00:00Z' }, // 20tr * 3% = 600.000
  { id: 'vd10', customerId: 'cd10', amount: 10000000, occurredAt: '2026-11-01T00:00:00Z' }, // 10tr * 3% = 300.000
];
const depthRes = calculateMonthlySettlement('2026-11', {
  partners: [{ id: 'P1', code: 'REF-P1', name: 'P1', parentId: null, depth: 0 }],
  customers: depthTestCustomers,
  visits: depthTestVisits,
  settlements: []
});
const p1Depth = depthRes.partnerRows[0];
assertEqual(depthRes.visitBreakdowns.find(v => v.visitId === 'vd1').ctvRate, 8, 'Tầng 1 -> ctvRate = 8%');
assertEqual(depthRes.visitBreakdowns.find(v => v.visitId === 'vd1').ctvAmount, 800000, 'Tầng 1 -> ctvAmount = 800.000 ₫');
assertEqual(depthRes.visitBreakdowns.find(v => v.visitId === 'vd2').ctvRate, 6, 'Tầng 2 -> ctvRate = 6%');
assertEqual(depthRes.visitBreakdowns.find(v => v.visitId === 'vd2').ctvAmount, 600000, 'Tầng 2 -> ctvAmount = 600.000 ₫');
assertEqual(depthRes.visitBreakdowns.find(v => v.visitId === 'vd3').ctvRate, 4, 'Tầng 3 -> ctvRate = 4%');
assertEqual(depthRes.visitBreakdowns.find(v => v.visitId === 'vd3').ctvAmount, 400000, 'Tầng 3 -> ctvAmount = 400.000 ₫');
assertEqual(depthRes.visitBreakdowns.find(v => v.visitId === 'vd4').ctvRate, 3, 'Tầng 4 -> ctvRate = 3%');
assertEqual(depthRes.visitBreakdowns.find(v => v.visitId === 'vd4').ctvAmount, 600000, 'Tầng 4 -> ctvAmount = 600.000 ₫');
assertEqual(depthRes.visitBreakdowns.find(v => v.visitId === 'vd10').ctvRate, 3, 'Tầng 10 (tầng n) -> ctvRate = 3%');
assertEqual(depthRes.visitBreakdowns.find(v => v.visitId === 'vd10').ctvAmount, 300000, 'Tầng 10 -> ctvAmount = 300.000 ₫');
assertEqual(p1Depth.commission, 2700000, 'Tổng hoa hồng P1 từ cả 5 tầng = 2.700.000 ₫');

// ----------------------------------------------------
// TEST 3 & 4 — ĐỐI SOÁT VỚI GOLDEN BENCHMARK (172M VNĐ)
// ----------------------------------------------------
console.log('\n--- TEST 3 & 4: ĐỐI SOÁT CHUẨN XÁC VỚI GOLDEN BENCHMARK (scripts/golden.json) ---');

const goldenFilePath = path.join(process.cwd(), 'scripts', 'golden.json');
const seedDbPath = path.join(process.cwd(), 'scripts', 'seed_database.json');

assert(fs.existsSync(goldenFilePath), 'Tệp chuẩn scripts/golden.json tồn tại');
assert(fs.existsSync(seedDbPath), 'Tệp dữ liệu gốc scripts/seed_database.json tồn tại');

const golden = JSON.parse(fs.readFileSync(goldenFilePath, 'utf-8'));
const seedDb = JSON.parse(fs.readFileSync(seedDbPath, 'utf-8'));

const testRunResult = calculateMonthlySettlement(golden.month, seedDb);

assertEqual(testRunResult.periodRevenue, golden.periodRevenue, `Doanh thu toàn hệ thống khớp chuẩn: ${golden.periodRevenue.toLocaleString('vi-VN')} ₫`);
assertEqual(testRunResult.totalCtvCommission, golden.totalCtvCommission, `Tổng hoa hồng CTV khớp chuẩn: ${golden.totalCtvCommission.toLocaleString('vi-VN')} ₫`);
assertEqual(testRunResult.totalBranchFee, golden.totalBranchFee, `Tổng thưởng quản lý 2% khớp chuẩn: ${golden.totalBranchFee.toLocaleString('vi-VN')} ₫`);
assertEqual(testRunResult.totalCost, golden.totalCost, `Tổng chi phí hệ thống khớp chuẩn: ${golden.totalCost.toLocaleString('vi-VN')} ₫`);
assertEqual(testRunResult.costPercent, golden.costPercent, `Tỷ lệ chi phí hệ thống: ${golden.costPercent}%`);

// Đối soát từng đối tác P1, P2, P3
for (const goldenPartner of golden.partnerRows) {
  const testedPartner = testRunResult.partnerRows.find(p => p.partnerId === goldenPartner.partnerId);
  assert(testedPartner !== undefined, `Đối tác ${goldenPartner.partnerId} có trong kết quả tính toán`);
  assertEqual(testedPartner.ownRevenue, goldenPartner.ownRevenue, `Doanh thu trực tiếp ${goldenPartner.partnerId}`);
  assertEqual(testedPartner.branchRevenue, goldenPartner.branchRevenue, `Doanh thu nhánh ${goldenPartner.partnerId}`);
  assertEqual(testedPartner.commission, goldenPartner.commission, `Hoa hồng CTV ${goldenPartner.partnerId}`);
  assertEqual(testedPartner.branchFee, goldenPartner.branchFee, `Thưởng quản lý 2% ${goldenPartner.partnerId}`);
  assertEqual(testedPartner.total, goldenPartner.total, `Tổng thu nhập ${goldenPartner.partnerId}`);
}

// ----------------------------------------------------
// TEST 5 — CREDIT CHO KHÁCH GIỚI THIỆU
// ----------------------------------------------------
console.log('\n--- TEST 5: CREDIT CHO KHÁCH GIỚI THIỆU (200k / 500k) ---');

const testCustomersCredit = [
  { id: 'X', name: 'Khách X', referrerCustomerId: null, status: 'completed' },
  { id: 'Y', name: 'Khách Y', referrerCustomerId: 'X', status: 'arrived' },
];

const creditArrived = calculateCustomerCredit(testCustomersCredit, 'X');
assertEqual(creditArrived, 200000, 'Y.status = arrived -> Credit(X) = 200.000 ₫');

testCustomersCredit[1].status = 'completed';
const creditCompleted = calculateCustomerCredit(testCustomersCredit, 'X');
assertEqual(creditCompleted, 500000, 'Y.status = completed -> Credit(X) = 500.000 ₫ (tổng, không cộng dồn)');

// ----------------------------------------------------
// TEST 6 — KIỂM TRA CHỐT SỔ TỪNG ĐỐI TÁC (INDIVIDUAL PARTNER SETTLEMENT)
// ----------------------------------------------------
console.log('\n--- TEST 6: KIỂM TRA CHỐT SỔ TỪNG ĐỐI TÁC (INDIVIDUAL SETTLEMENT) ---');

// Ban đầu chưa có đối tác nào chốt sổ
const initialSettlement = calculateMonthlySettlement('2026-11', {
  partners: partnersTest1,
  customers: customersTest1,
  visits: visitsTest1,
  settlements: []
});
assertEqual(initialSettlement.settlementCount, 0, 'Ban đầu settlementCount = 0');
assertEqual(initialSettlement.isFullySettled, false, 'Ban đầu isFullySettled = false');
assertEqual(initialSettlement.partnerRows.find(p => p.partnerId === 'P1').isSettled, false, 'P1 ban đầu chưa chốt');
assertEqual(initialSettlement.partnerRows.find(p => p.partnerId === 'P2').isSettled, false, 'P2 ban đầu chưa chốt');

// Admin click chốt sổ riêng cho P1
const p1SettledAt = '2026-11-28T10:00:00.000Z';
const singleSettlement = calculateMonthlySettlement('2026-11', {
  partners: partnersTest1,
  customers: customersTest1,
  visits: visitsTest1,
  settlements: [
    {
      month: '2026-11',
      partnerId: 'P1',
      partnerCode: 'REF-P1',
      partnerName: 'Đối tác P1',
      settledAt: p1SettledAt
    }
  ]
});
assertEqual(singleSettlement.settlementCount, 1, 'Sau khi chốt P1: settlementCount = 1');
assertEqual(singleSettlement.isFullySettled, false, 'Chưa chốt hết: isFullySettled = false');
assertEqual(singleSettlement.partnerRows.find(p => p.partnerId === 'P1').isSettled, true, 'P1 đã chốt');
assertEqual(singleSettlement.partnerRows.find(p => p.partnerId === 'P1').settledAt, p1SettledAt, 'P1 có đúng settledAt');
assertEqual(singleSettlement.partnerRows.find(p => p.partnerId === 'P2').isSettled, false, 'P2 vẫn chưa chốt');
assertEqual(singleSettlement.partnerRows.find(p => p.partnerId === 'P3').isSettled, false, 'P3 vẫn chưa chốt');

// Admin chốt tiếp P2 và P3 -> toàn bộ kỳ trở thành đã chốt
const allSettled = calculateMonthlySettlement('2026-11', {
  partners: partnersTest1,
  customers: customersTest1,
  visits: visitsTest1,
  settlements: [
    { month: '2026-11', partnerId: 'P1', settledAt: p1SettledAt },
    { month: '2026-11', partnerId: 'P2', settledAt: p1SettledAt },
    { month: '2026-11', partnerId: 'P3', settledAt: p1SettledAt }
  ]
});
assertEqual(allSettled.settlementCount, 3, 'Chốt cả 3 đối tác: settlementCount = 3');
assertEqual(allSettled.isFullySettled, true, 'Tất cả đối tác đã chốt: isFullySettled = true');

// KIỂM TRA KHẲNG ĐỊNH BƯỚC 4: ENGINE KHÔNG ĐỌC PARTNER.LEVEL
console.log('\n--- BƯỚC 4: KIỂM TRA ENGINE KHÔNG ĐỌC PARTNER.LEVEL ---');
const engineFilePath = path.join(process.cwd(), 'src', 'services', 'commissionEngine.js');
const engineCode = fs.readFileSync(engineFilePath, 'utf-8');
const hasLevelAccess = /\.level\b/.test(engineCode);
assert(!hasLevelAccess, 'Không còn bất kỳ truy cập partner.level nào trong commissionEngine.js');

console.log('\n🎉 TOÀN BỘ 5 BỘ TEST ĐÃ HOÀN THÀNH XUẤT SẮC 100% VỚI EXIT CODE 0!\n');

