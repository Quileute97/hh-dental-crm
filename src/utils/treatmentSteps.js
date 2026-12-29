/**
 * DENTAL CRM - TREATMENT STEPS & CLINICAL WORKFLOW DEFINITIONS
 * Hỗ trợ tách biệt:
 * 1. Gói dịch vụ điều trị (Treatment Package)
 * 2. Nội dung điều trị lâm sàng theo bước (Treatment Step) & Trạng thái thanh toán
 */

export const PAYMENT_STATUSES = [
  { id: 'paid', label: 'Đã thanh toán', badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
  { id: 'partial', label: 'Thanh toán một phần', badgeClass: 'bg-amber-100 text-amber-800 border-amber-300' },
  { id: 'pending', label: 'Chưa thanh toán (Ghi nợ)', badgeClass: 'bg-slate-100 text-slate-700 border-slate-300' },
];

/**
 * Danh mục bước điều trị mẫu (Preset Clinical Steps) phân theo nhóm dịch vụ nha khoa
 */
export const SERVICE_STEP_PRESETS = {
  // 1. Nhóm Chỉnh nha / Niềng răng
  orthodontics: {
    groupName: 'Niềng răng & Chỉnh nha',
    keywords: ['niềng', 'chỉnh nha', 'invisalign', 'mắc cài'],
    steps: [
      { name: 'Khám, chụp phim & Lấy dấu hàm', defaultShare: 0.15 },
      { name: 'Gắn mắc cài / Giao khay niềng đợt 1', defaultShare: 0.35 },
      { name: 'Tái khám & Siết răng định kỳ', defaultShare: 0.15 },
      { name: 'Thay dây cung & Tinh chỉnh khớp cắn', defaultShare: 0.15 },
      { name: 'Tháo mắc cài, đánh bóng & Gắn hàm duy trì', defaultShare: 0.20 },
    ]
  },

  // 2. Nhóm Cấy ghép Implant
  implant: {
    groupName: 'Cấy ghép Implant',
    keywords: ['implant', 'straumann', 'cấy ghép'],
    steps: [
      { name: 'Khám, chụp CT ConeBeam & Lên phác đồ', defaultShare: 0.10 },
      { name: 'Phẫu thuật cấy ghép trụ Implant', defaultShare: 0.50 },
      { name: 'Tái khám, cắt chỉ & Kiểm tra tích hợp xương', defaultShare: 0.10 },
      { name: 'Lấy dấu làm răng sứ trên trụ Implant', defaultShare: 0.10 },
      { name: 'Gắn mão sứ hoàn tất & Bàn giao bảo hành', defaultShare: 0.20 },
    ]
  },

  // 3. Nhóm Răng sứ thẩm mỹ
  veneers: {
    groupName: 'Bọc răng sứ thẩm mỹ',
    keywords: ['răng sứ', 'cercon', 'veneer', 'bọc răng'],
    steps: [
      { name: 'Khám, Smile Design & Mài cùi răng', defaultShare: 0.30 },
      { name: 'Lấy dấu răng & Gắn răng tạm', defaultShare: 0.20 },
      { name: 'Thử sườn, tinh chỉnh khớp cắn & Gắn mão sứ', defaultShare: 0.40 },
      { name: 'Tái khám kiểm tra khớp cắn sau 1 tuần', defaultShare: 0.10 },
    ]
  },

  // 4. Nhóm Tẩy trắng răng
  whitening: {
    groupName: 'Tẩy trắng răng',
    keywords: ['tẩy trắng', 'philips', 'zoom'],
    steps: [
      { name: 'Vệ sinh răng miệng & Lấy cao răng', defaultShare: 0.20 },
      { name: 'Chiếu đèn kích hoạt tẩy trắng tại ghế', defaultShare: 0.60 },
      { name: 'Bàn giao máng ngậm & Hướng dẫn duy trì', defaultShare: 0.20 },
    ]
  },

  // 5. Nhóm Nhổ răng & Tiểu phẫu
  surgery: {
    groupName: 'Nhổ răng & Tiểu phẫu',
    keywords: ['nhổ răng', 'răng khôn', 'piezotome', 'tiểu phẫu'],
    steps: [
      { name: 'Chụp X-quang & Phẫu thuật nhổ răng', defaultShare: 0.80 },
      { name: 'Tái khám, cắt chỉ & Liền thương', defaultShare: 0.20 },
    ]
  },

  // 6. Nhóm Salon Tóc & Tạo mẫu (Hệ sinh thái: VD Salon tóc Newhair)
  hairSalon: {
    groupName: 'Salon tóc & Phục hồi tóc',
    keywords: ['tóc', 'uốn', 'nhuộm', 'duỗi', 'phục hồi keratin', 'salon', 'newhair', 'gội', 'tạo kiểu'],
    steps: [
      { name: 'Tư vấn kiểu tóc & Kiểm tra chất tóc', defaultShare: 0.20 },
      { name: 'Thực hiện combo Cắt / Uốn / Nhuộm tạo kiểu', defaultShare: 0.60 },
      { name: 'Phục hồi dưỡng chất chuyên sâu & Sấy hoàn thiện', defaultShare: 0.20 },
    ]
  },

  // 7. Nhóm Spa, Thẩm mỹ & Chăm sóc da
  spaBeauty: {
    groupName: 'Spa & Chăm sóc sắc đẹp',
    keywords: ['spa', 'chăm sóc da', 'trẻ hóa', 'massage', 'thẩm mỹ', 'laser', 'căng bóng', 'liệu trình da'],
    steps: [
      { name: 'Soi da / Thăm khám & Lên liệu trình cá nhân hóa', defaultShare: 0.25 },
      { name: 'Thực hiện liệu trình chuyên sâu buổi chính', defaultShare: 0.55 },
      { name: 'Phục hồi dưỡng chất & Hướng dẫn chăm sóc tại nhà', defaultShare: 0.20 },
    ]
  },

  // 8. Quy trình dịch vụ tiêu chuẩn cho Đối tác Kinh doanh khác
  ecosystemGeneral: {
    groupName: 'Gói dịch vụ Hệ sinh thái',
    keywords: [],
    steps: [
      { name: 'Tư vấn & Đăng ký gói dịch vụ trọn gói', defaultShare: 1.00 },
      { name: 'Thực hiện dịch vụ đợt 1', defaultShare: 0.50 },
      { name: 'Thực hiện dịch vụ tiếp theo & Hoàn tất', defaultShare: 0.50 },
    ]
  },

  // 9. Quy trình điều trị nha khoa tổng quát chuẩn (Fallback Nha khoa)
  general: {
    groupName: 'Điều trị nha khoa tổng quát',
    keywords: [],
    steps: [
      { name: 'Khám tổng quát & Lên phác đồ điều trị', defaultShare: 0.20 },
      { name: 'Thực hiện thủ thuật điều trị chính', defaultShare: 0.50 },
      { name: 'Tái khám & Đánh giá kết quả', defaultShare: 0.20 },
      { name: 'Hoàn tất điều trị & Chăm sóc định kỳ', defaultShare: 0.10 },
    ]
  }
};

/**
 * Tự động tìm danh sách các bước mẫu (steps) phù hợp dựa trên tên gói dịch vụ và ngành nghề Đối tác Kinh doanh
 * @param {string} serviceName Tên gói dịch vụ
 * @param {string} businessCategory Ngành nghề của Đối tác Kinh doanh (VD: 'Nha khoa', 'Salon tóc', 'Spa & Làm đẹp'...)
 * @returns {Array<{ name: string, defaultShare: number }>} Danh sách bước mẫu
 */
export function getPresetStepsForService(serviceName = '', businessCategory = '') {
  const catLower = String(businessCategory || '').trim().toLowerCase();
  const lower = String(serviceName || '').toLowerCase();

  for (const key of ['orthodontics', 'implant', 'veneers', 'whitening', 'surgery', 'hairSalon', 'spaBeauty']) {
    const preset = SERVICE_STEP_PRESETS[key];
    if (preset.keywords.some(kw => lower.includes(kw))) {
      return preset.steps;
    }
  }

  if (catLower.includes('tóc') || catLower.includes('salon')) {
    return SERVICE_STEP_PRESETS.hairSalon.steps;
  }
  if (catLower.includes('spa') || catLower.includes('thẩm mỹ') || catLower.includes('làm đẹp')) {
    return SERVICE_STEP_PRESETS.spaBeauty.steps;
  }
  if (catLower && !catLower.includes('nha khoa')) {
    return SERVICE_STEP_PRESETS.ecosystemGeneral.steps;
  }

  return SERVICE_STEP_PRESETS.general.steps;
}

/**
 * Trích xuất bước điều trị và trạng thái thanh toán từ visit object hoặc ghi chú note cũ.
 * Ưu tiên các cột trực tiếp (treatment_step, payment_status), chỉ fallback sang note khi cột rỗng.
 * 
 * @param {object|string} visitOrNote 
 * @returns {{ step: string, status: 'paid'|'partial'|'pending' }}
 */
export function parseVisitStepAndStatus(visitOrNote = '') {
  if (!visitOrNote) return { step: 'Điều trị', status: 'paid' };

  // 1. Nếu truyền vào là object visit: ưu tiên đọc từ các cột chuẩn
  if (typeof visitOrNote === 'object') {
    const directStep = visitOrNote.treatment_step || visitOrNote.treatmentStep;
    const directStatus = visitOrNote.payment_status || visitOrNote.paymentStatus;

    if (directStep || directStatus) {
      let finalStatus = directStatus || 'paid';
      if (!['paid', 'partial', 'pending'].includes(finalStatus)) {
        finalStatus = 'paid';
      }
      return {
        step: directStep || 'Điều trị',
        status: finalStatus
      };
    }

    // Nếu object không có cột trực tiếp, fallback đọc note của object
    return parseVisitStepAndStatus(visitOrNote.note || '');
  }

  // 2. Fallback bóc tách từ chuỗi note cũ
  const note = String(visitOrNote).trim();
  if (!note) return { step: 'Điều trị', status: 'paid' };

  let status = 'paid';
  const lower = note.toLowerCase();
  if (lower.includes('chưa thanh toán') || lower.includes('ghi nợ')) {
    status = 'pending';
  } else if (lower.includes('thanh toán một phần')) {
    status = 'partial';
  }

  // Khớp định dạng: "[Tên bước] ..." hoặc "Gói đầu tiên: ..." hoặc "Tái điều trị: ..."
  const matchBracket = note.match(/\[(.*?)\]/);
  if (matchBracket && matchBracket[1]) {
    return { step: matchBracket[1].trim(), status };
  }

  if (note.includes(':')) {
    const parts = note.split(':');
    return { step: parts[parts.length - 1].trim(), status };
  }

  return { step: note || 'Điều trị', status };
}

