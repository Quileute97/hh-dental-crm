/**
 * DENTAL CRM - DỊCH VỤ XUẤT CSV / EXCEL CHUẨN KẾ TOÁN (PLAN V5)
 * Hỗ trợ tiền tố Byte Order Mark (BOM) UTF-8 (\uFEFF) để Microsoft Excel hiển thị tiếng Việt có dấu chuẩn 100%.
 */
import { calculateCustomerCredit } from './commissionEngine';
import { getCustomerVipInfo, DEFAULT_BUSINESS_PARTNER_NAME } from '../utils/ecosystem';

/**
 * 3.6 Xuất CSV đối soát tháng chuẩn theo đặc tả Plan v5:
 * Cột: Đối tác, Tên, Cấp trên, Sổ khách, Doanh thu nhánh, Hoa hồng, Phí nhánh, Tổng.
 * 
 * @param {Array} partnerRows - Danh sách đối tác trong kỳ đối soát
 * @param {string} monthStr - Tháng đối soát (VD: '2026-11')
 */
export function exportSettlementToCSV(partnerRows, monthStr) {
  const headers = [
    'Đối tác',
    'Tên',
    'Cấp trên',
    'Sổ khách (VNĐ)',
    'Doanh thu nhánh (VNĐ)',
    'Hoa hồng CTV (VNĐ)',
    'Thưởng QL 2% (VNĐ)',
    'Tổng phải trả (VNĐ)',
    'Trạng thái chốt',
    'Ngân hàng',
    'Số tài khoản',
    'Chủ tài khoản'
  ];

  const rows = partnerRows.map(row => {
    return [
      `"${row.partnerCode || ''}"`,
      `"${row.partnerName || ''}"`,
      `"${row.parentName || '— (Gốc)'}"`,
      row.ownRevenue || 0,
      row.branchRevenue || 0,
      row.commission || 0,
      row.branchFee || 0,
      row.total || 0,
      `"${row.isSettled ? 'Đã chốt sổ' : 'Chưa chốt'}"`,
      `"${row.bankName || ''}"`,
      `"${row.bankAccountNo || ''}"`,
      `"${row.bankAccountName || ''}"`
    ];
  });

  const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
  downloadCsvWithBOM(csvContent, `Bang_Doi_Soat_Quyet_Toan_Thang_${monthStr}_${formatDateForFile(new Date())}.csv`);
}

/**
 * Xuất danh sách khách hàng & doanh thu trọn đời
 */
export function exportCustomersToCSV(customers, visits, partners) {
  const partnerMap = new Map(partners.map(p => [p.id, p]));
  const customerMap = new Map(customers.map(c => [c.id, c]));

  // Tính tổng doanh thu tích lũy từng khách
  const revenueMap = new Map();
  visits.forEach(v => {
    const prev = revenueMap.get(v.customerId) || 0;
    revenueMap.set(v.customerId, prev + (v.amount || 0));
  });

  const headers = [
    'Mã ID khách hàng đồng nhất',
    'Họ và tên',
    'Số điện thoại',
    'Hạng Đặc Quyền VIP',
    'Chủ sở hữu (CTV ban đầu)',
    'Mã REF CTV',
    'Khách giới thiệu (Cấp cha)',
    'Độ sâu chuỗi (Depth)',
    'Gói dịch vụ gần nhất',
    'Tổng chi tiêu tích lũy (VNĐ)',
    'Credit giới thiệu (VNĐ)',
    'Trạng thái',
    'Ngày đăng ký'
  ];

  const rows = customers.map(cust => {
    const owner = partnerMap.get(cust.ownerPartnerId);
    const parentCust = cust.referrerCustomerId ? customerMap.get(cust.referrerCustomerId) : null;
    const totalRev = revenueMap.get(cust.id) || 0;
    const vip = getCustomerVipInfo(totalRev);
    const credit = calculateCustomerCredit(customers, cust.id);

    return [
      `"${cust.code || cust.id}"`,
      `"${cust.name || ''}"`,
      `"${cust.phone || ''}"`,
      `"VIP ${vip.name}"`,
      `"${owner?.name || 'N/A'}"`,
      `"${owner?.code || ''}"`,
      `"${parentCust ? `${parentCust.name} (${parentCust.code})` : 'Trực tiếp'}"`,
      cust.depth || 1,
      `"${cust.treatment || ''}"`,
      totalRev,
      credit,
      `"${translateCustomerStatus(cust.status)}"`,
      `"${new Date(cust.createdAt).toLocaleDateString('vi-VN')}"`
    ];
  });

  const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
  downloadCsvWithBOM(csvContent, `Danh_Sach_Chuoi_Khach_Hang_${formatDateForFile(new Date())}.csv`);
}

/**
 * Xuất danh sách lượt chi tiêu / sử dụng dịch vụ trên toàn Hệ sinh thái Đối tác Kinh doanh
 */
export function exportVisitsToCSV(visits, customers = [], businessPartners = []) {
  const customerMap = new Map(customers.map(c => [c.id, c]));
  const bpMap = new Map((businessPartners || []).map(bp => [bp.id, bp]));

  const headers = [
    'Mã giao dịch',
    'Mã ID khách hàng',
    'Tên khách hàng',
    'Số điện thoại',
    'Đối tác Kinh doanh',
    'Gói dịch vụ',
    'Nội dung thực hiện (Step)',
    'Số tiền chi tiêu (VNĐ)',
    'Trạng thái thanh toán',
    'Thời gian',
    'Ghi chú'
  ];

  const rows = visits.map(v => {
    const cust = customerMap.get(v.customerId);
    const bp = v.businessPartnerId ? bpMap.get(v.businessPartnerId) : null;
    const bpName = v.businessPartnerName || bp?.name || DEFAULT_BUSINESS_PARTNER_NAME;
    const paymentLabel = v.paymentStatus === 'pending'
      ? 'Chưa thanh toán (Ghi nợ)'
      : v.paymentStatus === 'partial'
      ? 'Thanh toán một phần'
      : 'Đã thanh toán';

    return [
      `"${v.id || ''}"`,
      `"${cust?.code || v.customerId || ''}"`,
      `"${cust?.name || ''}"`,
      `"${cust?.phone || ''}"`,
      `"${bpName}"`,
      `"${v.serviceName || cust?.treatment || ''}"`,
      `"${v.treatmentStep || 'Dịch vụ'}"`,
      v.amount || 0,
      `"${paymentLabel}"`,
      `"${v.occurredAt ? new Date(v.occurredAt).toLocaleString('vi-VN') : ''}"`,
      `"${(v.note || '').replace(/"/g, '""')}"`
    ];
  });

  const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
  downloadCsvWithBOM(csvContent, `Lich_Su_Chi_Tieu_He_Sinh_Thai_${formatDateForFile(new Date())}.csv`);
}

/**
 * Xuất sổ nhật ký kiểm toán (Audit Logs) ra file CSV
 */
export function exportAuditLogsToCSV(logs) {
  const headers = [
    'Hành động (Action)',
    'Đối tượng (Entity)',
    'ID Đối tượng (Entity ID)',
    'Người thực hiện (Actor)',
    'Thời gian',
    'Dữ liệu thay đổi (Payload)'
  ];

  const rows = (logs || []).map(l => {
    return [
      `"${l.action || ''}"`,
      `"${l.entity || ''}"`,
      `"${l.entity_id || l.entityId || ''}"`,
      `"${l.actor || l.operator || ''}"`,
      `"${l.created_at || l.timestamp ? new Date(l.created_at || l.timestamp).toLocaleString('vi-VN') : ''}"`,
      `"${JSON.stringify(l.payload || l.details || {}).replace(/"/g, '""')}"`
    ];
  });

  const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
  downloadCsvWithBOM(csvContent, `Nhat_Ky_Kiem_Toan_${formatDateForFile(new Date())}.csv`);
}

function translateCustomerStatus(status) {
  switch (status) {
    case 'lead': return 'Tiếp nhận mới (Lead)';
    case 'arrived': return 'Đã đến khám';
    case 'treating': return 'Đang điều trị';
    case 'completed': return 'Đã hoàn thành điều trị';
    default: return status || 'Mới';
  }
}

function formatDateForFile(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

/**
 * Xuất file CSV với tiền tố Byte Order Mark (BOM) UTF-8 chuẩn xác (\uFEFF)
 */
function downloadCsvWithBOM(csvString, filename) {
  const BOM = '\uFEFF';
  const blob = new Blob([BOM + csvString], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const pom = document.createElement('a');
  pom.href = url;
  pom.setAttribute('download', filename);
  pom.click();
  URL.revokeObjectURL(url);
}
