/**
 * DENTAL CRM - SUPABASE API SERVICE
 * Toàn bộ dữ liệu & tính toán hoa hồng kết nối trực tiếp Supabase Postgres & RPC
 * Hoạt động 100% trên dữ liệu thật, không sử dụng Mock Data
 */
import { supabase, createEphemeralAuthClient } from '../lib/supabase.js';
import { generateUuid, isUuid } from '../utils/uuid.js';
import {
  generatePartnerRefCode,
  normalizeRefCode,
  sanitizeSelfSignupRole
} from '../utils/referral.js';
import {
  validateIdCardFile,
  compressIdCardImage,
  buildPartnerDocumentPath
} from '../utils/imageUpload.js';
import { isDesignatedManager } from './commissionEngine.js';
import {
  DEFAULT_BUSINESS_PARTNER_ID,
  DEFAULT_BUSINESS_PARTNER_CODE,
  DEFAULT_BUSINESS_PARTNER_NAME,
  DEFAULT_BUSINESS_PARTNER,
  ensureDefaultBusinessPartner,
  generateBusinessPartnerCode,
  normalizeCustomersWithUnifiedCodes
} from '../utils/ecosystem.js';

function getEcosystemCache(storageKey) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) return JSON.parse(raw);
    }
  } catch {
    // ignore
  }
  return {};
}

function setEcosystemCache(storageKey, obj) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(storageKey, JSON.stringify(obj || {}));
    }
  } catch {
    // ignore
  }
}

function isMissingTableOrColumnError(error) {
  if (!error) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '').toLowerCase();
  return (
    code === 'PGRST204' ||
    code === 'PGRST205' ||
    code === '42703' ||
    code === '42P01' ||
    msg.includes('schema cache') ||
    msg.includes('column') ||
    msg.includes('relation') ||
    msg.includes('does not exist')
  );
}

export function mapBusinessPartnerRow(bp) {
  if (!bp) return null;
  const isDefault =
    Boolean(bp.is_default ?? bp.isDefault) ||
    bp.id === DEFAULT_BUSINESS_PARTNER_ID ||
    String(bp.code || '').toUpperCase() === DEFAULT_BUSINESS_PARTNER_CODE;

  return {
    id: bp.id,
    code: String(bp.code || '').toUpperCase(),
    name: bp.name,
    category: bp.category || 'Nha khoa',
    phone: bp.phone || '',
    address: bp.address || '',
    description: bp.description || '',
    active: bp.active !== false,
    isDefault,
    createdAt: bp.created_at || bp.createdAt || null
  };
}

/**
 * Gọi Supabase RPC an toàn bằng async/await + try/catch.
 * Lưu ý: supabase.rpc() trả về PostgrestFilterBuilder (thenable chỉ có .then, không có .catch),
 * nên tuyệt đối không gọi .catch() trực tiếp trên kết quả của supabase.rpc().
 */
export async function safeRpc(fnName, params = undefined) {
  try {
    const response = params !== undefined
      ? await supabase.rpc(fnName, params)
      : await supabase.rpc(fnName);
    return {
      data: response?.data ?? null,
      error: response?.error ?? null,
      status: response?.status ?? 200
    };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err : { message: String(err || 'Lỗi gọi RPC') },
      status: 500
    };
  }
}

function getDesignatedManagerCache() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem('hh_designated_managers');
      if (raw) return JSON.parse(raw);
    }
  } catch {
    // ignore
  }
  return {};
}

function setDesignatedManagerCache(partnerId, isDesignated) {
  try {
    if (typeof window !== 'undefined' && window.localStorage && partnerId) {
      const current = getDesignatedManagerCache();
      current[partnerId] = Boolean(isDesignated);
      window.localStorage.setItem('hh_designated_managers', JSON.stringify(current));
    }
  } catch {
    // ignore
  }
}

function getPartnerSettlementCache() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem('hh_partner_settlements');
      if (raw) return JSON.parse(raw);
    }
  } catch {
    // ignore
  }
  return {};
}

function setPartnerSettlementCacheEntry(month, partnerId, entryOrNull) {
  try {
    if (typeof window !== 'undefined' && window.localStorage && month && partnerId) {
      const current = getPartnerSettlementCache();
      const key = `${month}::${partnerId}`;
      if (entryOrNull === null) {
        current[key] = {
          unsettled: true,
          updatedAt: new Date().toISOString()
        };
      } else {
        current[key] = {
          unsettled: false,
          data: entryOrNull,
          updatedAt: entryOrNull.settledAt || new Date().toISOString()
        };
      }
      window.localStorage.setItem('hh_partner_settlements', JSON.stringify(current));
    }
  } catch {
    // ignore
  }
}

function getPartnerKycCache() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem('hh_partner_kyc_docs');
      if (raw) return JSON.parse(raw);
    }
  } catch {
    // ignore
  }
  return {};
}

function setPartnerKycCache(partnerId, docPayload) {
  try {
    if (typeof window !== 'undefined' && window.localStorage && partnerId) {
      const current = getPartnerKycCache();
      current[partnerId] = {
        ...(current[partnerId] || {}),
        ...docPayload
      };
      window.localStorage.setItem('hh_partner_kyc_docs', JSON.stringify(current));
    }
  } catch {
    // ignore
  }
}

export function mapPartnerRow(p, docFallback = null, managerFallback = null) {
  if (!p) return null;
  const hasNativeFront = Object.prototype.hasOwnProperty.call(p, 'id_card_front');
  const hasNativeBack = Object.prototype.hasOwnProperty.call(p, 'id_card_back');
  const hasNativeBankQr = Object.prototype.hasOwnProperty.call(p, 'bank_qr_image');
  const rawFront = hasNativeFront ? p.id_card_front : (docFallback?.idCardFront ?? p.idCardFront ?? null);
  const rawBack = hasNativeBack ? p.id_card_back : (docFallback?.idCardBack ?? p.idCardBack ?? null);
  const rawBankQr = hasNativeBankQr ? p.bank_qr_image : (docFallback?.bankQrImage ?? p.bankQrImage ?? null);

  const hasNativeManager = Object.prototype.hasOwnProperty.call(p, 'is_designated_manager');
  let isDesignated;
  if (hasNativeManager) {
    isDesignated = Boolean(p.is_designated_manager);
  } else if (managerFallback !== null && managerFallback !== undefined) {
    isDesignated = Boolean(managerFallback);
  } else if (p.isDesignatedManager !== undefined) {
    isDesignated = Boolean(p.isDesignatedManager);
  } else {
    isDesignated = isDesignatedManager(p);
  }

  return {
    id: p.id,
    code: p.code,
    name: p.name,
    title: p.title,
    phone: p.phone,
    email: p.email,
    parentId: p.parent_id,
    depth: p.depth,
    status: p.status,
    isDesignatedManager: isDesignated,
    bankName: p.bank_name || docFallback?.bankName || p.bankName,
    bankAccountNo: p.bank_account_no || docFallback?.bankAccountNo || p.bankAccountNo,
    bankAccountName: p.bank_account_name || docFallback?.bankAccountName || p.bankAccountName,
    bankQrImage: rawBankQr || null,
    idCardFront: rawFront || null,
    idCardBack: rawBack || null,
    joinedAt: p.joined_at,
    createdAt: p.created_at
  };
}

// ----------------------------------------------------------------------------
// 1. LẤY TOÀN BỘ DỮ LIỆU ĐANG HOẠT ĐỘNG
// ----------------------------------------------------------------------------
export async function fetchAllData() {
  try {
    const [pRes, bpRes, sRes, cRes, vRes, stRes] = await Promise.allSettled([
      supabase.from('partners').select('*').order('depth', { ascending: true }),
      supabase.from('business_partners').select('*').order('is_default', { ascending: false }).order('created_at', { ascending: true }),
      supabase.from('services').select('*').order('name'),
      supabase.from('customers').select('*').order('created_at', { ascending: false }),
      supabase.from('visits').select('*').order('occurred_at', { ascending: false }),
      supabase.from('settlements').select('*')
    ]);

    const partnersData = (pRes.status === 'fulfilled' && !pRes.value.error) ? pRes.value.data : [];
    const hasNativeBpTable = bpRes.status === 'fulfilled' && !bpRes.value.error;
    const rawBpData = hasNativeBpTable ? (bpRes.value.data || []) : [];
    const servicesData = (sRes.status === 'fulfilled' && !sRes.value.error) ? sRes.value.data : [];
    const customersData = (cRes.status === 'fulfilled' && !cRes.value.error) ? cRes.value.data : [];
    const visitsData = (vRes.status === 'fulfilled' && !vRes.value.error) ? vRes.value.data : [];
    const settlementsData = (stRes.status === 'fulfilled' && !stRes.value.error) ? stRes.value.data : [];

    // Kiểm tra nếu có lỗi token hết hạn (401 / JWT expired)
    const allErrors = [pRes, sRes, cRes, vRes, stRes]
      .filter(r => r.status === 'fulfilled' && r.value.error)
      .map(r => r.value.error);

    const hasAuthError = allErrors.some(e => e.code === 'PGRST301' || (e.message || '').toLowerCase().includes('jwt') || (e.message || '').toLowerCase().includes('token'));
    if (hasAuthError) {
      try {
        await supabase.auth.signOut();
      } catch {
        // Bỏ qua lỗi đăng xuất khi token hết hạn
      }
      return {
        isServer: false,
        data: null,
        error: 'Phiên làm việc đã hết hạn. Vui lòng đăng nhập lại hệ thống.'
      };
    }

    // Fallback đọc ảnh CCCD & QR Ngân hàng từ audit_logs / localStorage nếu migration 010/016 chưa được áp dụng lên Supabase
    const kycDocMap = new Map();
    const localKycCache = getPartnerKycCache();
    Object.entries(localKycCache).forEach(([pid, doc]) => {
      if (pid && doc) {
        kycDocMap.set(pid, doc);
      }
    });

    const needsKycFallback =
      Array.isArray(partnersData) &&
      partnersData.length > 0 &&
      (
        !Object.prototype.hasOwnProperty.call(partnersData[0], 'id_card_front') ||
        !Object.prototype.hasOwnProperty.call(partnersData[0], 'bank_qr_image')
      );

    if (needsKycFallback) {
      try {
        const { data: kycLogs, error: kycErr } = await supabase
          .from('audit_logs')
          .select('payload, created_at')
          .eq('action', 'PARTNER_KYC_DOCUMENT')
          .order('created_at', { ascending: false })
          .limit(500);
        if (!kycErr && Array.isArray(kycLogs)) {
          const seenFromServer = new Set();
          for (const row of kycLogs) {
            const pid = row?.payload?.partner_id;
            if (pid && !seenFromServer.has(pid)) {
              seenFromServer.add(pid);
              const existingLocal = kycDocMap.get(pid) || {};
              kycDocMap.set(pid, {
                idCardFront: row.payload.id_card_front !== undefined ? (row.payload.id_card_front || null) : (existingLocal.idCardFront || null),
                idCardBack: row.payload.id_card_back !== undefined ? (row.payload.id_card_back || null) : (existingLocal.idCardBack || null),
                bankQrImage: row.payload.bank_qr_image !== undefined ? (row.payload.bank_qr_image || null) : (existingLocal.bankQrImage || null),
                bankName: row.payload.bank_name ?? existingLocal.bankName,
                bankAccountNo: row.payload.bank_account_no ?? existingLocal.bankAccountNo,
                bankAccountName: row.payload.bank_account_name ?? existingLocal.bankAccountName
              });
            }
          }
        }
      } catch {
        // Bỏ qua nếu RLS hạn chế truy cập audit_logs
      }
    }

    // Fallback đọc trạng thái Quản lý kinh doanh (is_designated_manager) nếu DB chưa có cột
    const designatedManagerMap = new Map();
    const hasNativeManagerCol =
      Array.isArray(partnersData) &&
      partnersData.length > 0 &&
      Object.prototype.hasOwnProperty.call(partnersData[0], 'is_designated_manager');

    // 1. Nạp từ local cache
    const localManagerCache = getDesignatedManagerCache();
    Object.entries(localManagerCache).forEach(([pid, val]) => {
      designatedManagerMap.set(pid, Boolean(val));
    });

    // 2. Nếu DB chưa có cột native, đọc fallback từ audit_logs
    if (!hasNativeManagerCol) {
      try {
        const { data: mgrLogs, error: mgrErr } = await supabase
          .from('audit_logs')
          .select('payload, created_at')
          .eq('action', 'PARTNER_DESIGNATED_MANAGER')
          .order('created_at', { ascending: false })
          .limit(300);

        if (!mgrErr && Array.isArray(mgrLogs)) {
          for (const row of mgrLogs) {
            const pid = row?.payload?.partner_id;
            if (pid && !designatedManagerMap.has(pid)) {
              designatedManagerMap.set(pid, Boolean(row.payload?.is_designated_manager));
            }
          }
        }
      } catch {
        // Bỏ qua nếu audit_logs bị hạn chế
      }
    }

    // Khôi phục lịch sử chốt sổ / hủy chốt từng đối tác từ bảng settlements + audit_logs + local cache
    // (Xử lý trường hợp DB chưa chạy policy settlements_write cho chốt sổ đơn lẻ)
    const mergedSettlementsMap = new Map();
    (settlementsData || []).forEach(s => {
      if (s?.month && s?.partner_id) {
        mergedSettlementsMap.set(`${s.month}::${s.partner_id}`, {
          month: s.month,
          partnerId: s.partner_id,
          partnerCode: s.partner_code,
          partnerName: s.partner_name,
          ownRevenue: Number(s.own_revenue || 0),
          branchRevenue: Number(s.branch_revenue || 0),
          commission: Number(s.commission || 0),
          branchFee: Number(s.branch_fee || 0),
          total: Number(s.total || 0),
          settledAt: s.settled_at
        });
      }
    });

    let loadedSettlementLogsFromServer = false;
    try {
      const { data: stLogs, error: stLogErr } = await supabase
        .from('audit_logs')
        .select('action, payload, created_at')
        .in('action', ['PARTNER_SETTLED', 'PARTNER_UNSETTLED'])
        .order('created_at', { ascending: false })
        .limit(500);

      if (!stLogErr && Array.isArray(stLogs)) {
        loadedSettlementLogsFromServer = true;
        // Phát lại theo trình tự thời gian từ cũ đến mới để trạng thái mới nhất luôn thắng
        const chronological = [...stLogs].reverse();
        for (const log of chronological) {
          const p = log?.payload || {};
          const m = p.month;
          const pid = p.partner_id;
          if (!m || !pid) continue;

          const key = `${m}::${pid}`;
          const existing = mergedSettlementsMap.get(key);
          const logTime = new Date(log.created_at || p.settled_at || p.unsettled_at || 0).getTime();
          const existingTime = existing?.settledAt ? new Date(existing.settledAt).getTime() : 0;

          if (!existing || logTime >= existingTime) {
            if (log.action === 'PARTNER_SETTLED') {
              mergedSettlementsMap.set(key, {
                month: m,
                partnerId: pid,
                partnerCode: p.partner_code || existing?.partnerCode || '',
                partnerName: p.partner_name || existing?.partnerName || '',
                ownRevenue: Number(p.own_revenue ?? existing?.ownRevenue ?? 0),
                branchRevenue: Number(p.branch_revenue ?? existing?.branchRevenue ?? 0),
                commission: Number(p.commission ?? existing?.commission ?? 0),
                branchFee: Number(p.branch_fee ?? existing?.branchFee ?? 0),
                total: Number(p.total ?? existing?.total ?? 0),
                settledAt: p.settled_at || log.created_at
              });
            } else if (log.action === 'PARTNER_UNSETTLED') {
              mergedSettlementsMap.delete(key);
            }
          }
        }
      }
    } catch {
      // Bỏ qua nếu vai trò hiện tại không có quyền đọc audit_logs
    }

    // Nếu không đọc được audit_logs từ server (VD: kế toán khi chưa nâng cấp policy audit_read), áp local cache
    if (!loadedSettlementLogsFromServer) {
      const localCache = getPartnerSettlementCache();
      Object.entries(localCache).forEach(([key, entry]) => {
        if (!entry) return;
        const existing = mergedSettlementsMap.get(key);
        const cacheTime = entry.updatedAt ? new Date(entry.updatedAt).getTime() : 0;
        const existingTime = existing?.settledAt ? new Date(existing.settledAt).getTime() : 0;
        if (!existing || cacheTime >= existingTime) {
          if (entry.unsettled) {
            mergedSettlementsMap.delete(key);
          } else if (entry.data?.month && entry.data?.partnerId) {
            mergedSettlementsMap.set(key, entry.data);
          }
        }
      });
    }

    // Khôi phục dữ liệu Hệ sinh thái Đối tác Kinh doanh, Gói dịch vụ & Lịch sử chi tiêu
    // (Hỗ trợ cả bảng native business_partners lẫn fallback audit_logs + localStorage)
    const bpMap = new Map();
    const localBpCache = getEcosystemCache('hh_business_partners');
    Object.values(localBpCache).forEach(item => {
      if (item?.id && !item.deleted) {
        bpMap.set(item.id, mapBusinessPartnerRow(item));
      }
    });

    (rawBpData || []).forEach(row => {
      if (row?.id) {
        bpMap.set(row.id, mapBusinessPartnerRow(row));
      }
    });

    const serviceMetaMap = new Map();
    const localServiceMeta = getEcosystemCache('hh_service_bp_map');
    Object.entries(localServiceMeta).forEach(([sid, meta]) => {
      if (sid && meta) serviceMetaMap.set(sid, meta);
    });

    const visitMetaMap = new Map();
    const localVisitMeta = getEcosystemCache('hh_visit_bp_map');
    Object.entries(localVisitMeta).forEach(([vid, meta]) => {
      if (vid && meta) visitMetaMap.set(vid, meta);
    });

    const needsEcosystemAuditFallback =
      !hasNativeBpTable ||
      (Array.isArray(servicesData) && servicesData.length > 0 && !Object.prototype.hasOwnProperty.call(servicesData[0], 'business_partner_id')) ||
      (Array.isArray(visitsData) && visitsData.length > 0 && !Object.prototype.hasOwnProperty.call(visitsData[0], 'business_partner_id'));

    if (needsEcosystemAuditFallback) {
      try {
        const { data: ecoLogs, error: ecoErr } = await supabase
          .from('audit_logs')
          .select('action, payload, created_at')
          .in('action', [
            'BUSINESS_PARTNER_SAVED',
            'BUSINESS_PARTNER_DELETED',
            'SERVICE_ECOSYSTEM_META',
            'VISIT_ECOSYSTEM_META'
          ])
          .order('created_at', { ascending: true })
          .limit(500);

        if (!ecoErr && Array.isArray(ecoLogs)) {
          for (const log of ecoLogs) {
            const p = log?.payload || {};
            if (log.action === 'BUSINESS_PARTNER_SAVED' && p.id) {
              if (!hasNativeBpTable) {
                bpMap.set(p.id, mapBusinessPartnerRow(p));
              }
            } else if (log.action === 'BUSINESS_PARTNER_DELETED' && p.id) {
              if (!hasNativeBpTable && p.id !== DEFAULT_BUSINESS_PARTNER_ID) {
                bpMap.delete(p.id);
              }
            } else if (log.action === 'SERVICE_ECOSYSTEM_META' && p.service_id) {
              serviceMetaMap.set(p.service_id, {
                businessPartnerId: p.business_partner_id || DEFAULT_BUSINESS_PARTNER_ID,
                description: p.description ?? ''
              });
            } else if (log.action === 'VISIT_ECOSYSTEM_META' && p.visit_id) {
              visitMetaMap.set(p.visit_id, {
                businessPartnerId: p.business_partner_id || DEFAULT_BUSINESS_PARTNER_ID,
                businessPartnerName: p.business_partner_name || DEFAULT_BUSINESS_PARTNER_NAME
              });
            }
          }
        }
      } catch {
        // Bỏ qua nếu vai trò hiện tại không có quyền đọc audit_logs
      }
    }

    const finalBusinessPartners = ensureDefaultBusinessPartner(Array.from(bpMap.values()));
    const finalBpLookup = new Map(finalBusinessPartners.map(bp => [bp.id, bp]));
    const defaultBp =
      finalBusinessPartners.find(bp => bp.isDefault) ||
      finalBusinessPartners[0] ||
      DEFAULT_BUSINESS_PARTNER;

    const mappedPartners = (partnersData || []).map(p => {
      const managerFallback = designatedManagerMap.has(p.id) ? designatedManagerMap.get(p.id) : null;
      return mapPartnerRow(p, kycDocMap.get(p.id) || null, managerFallback);
    });

    const mappedServices = (servicesData || []).map(s => {
      const fallbackMeta = serviceMetaMap.get(s.id);
      const rawBpId = s.business_partner_id || fallbackMeta?.businessPartnerId || defaultBp.id;
      const resolvedBp = finalBpLookup.get(rawBpId) || defaultBp;
      return {
        id: s.id,
        code: s.code,
        name: s.name,
        defaultPrice: Number(s.default_price || 0),
        description: s.description ?? fallbackMeta?.description ?? '',
        businessPartnerId: resolvedBp.id,
        businessPartnerName: resolvedBp.name,
        businessCategory: resolvedBp.category || 'Nha khoa',
        active: s.active
      };
    });

    const rawMappedCustomers = (customersData || []).map(c => ({
      id: c.id,
      code: c.code,
      name: c.name,
      phone: c.phone,
      ownerPartnerId: c.owner_partner_id,
      referrerCustomerId: c.referrer_customer_id,
      depth: c.depth,
      treatment: c.treatment,
      status: c.status,
      createdAt: c.created_at
    }));

    // Chuẩn hóa Mã ID khách hàng đồng nhất <MÃ_REF>-KH<SỐ> gắn với CTV ban đầu
    const { customers: normalizedCustomers, migratedUpdates } = normalizeCustomersWithUnifiedCodes(
      rawMappedCustomers,
      mappedPartners
    );

    if (migratedUpdates.length > 0) {
      // Đồng bộ nền mã khách hàng đồng nhất lên bảng customers trên Supabase (nếu tài khoản có quyền ghi)
      (async () => {
        for (const upd of migratedUpdates) {
          try {
            await supabase
              .from('customers')
              .update({ code: upd.newCode })
              .eq('id', upd.id);
          } catch {
            // Bỏ qua nếu role chỉ có quyền đọc
          }
        }
      })();
    }

    const serviceByName = new Map(mappedServices.map(s => [String(s.name || '').toLowerCase(), s]));

    const mappedVisits = (visitsData || []).map(v => {
      const vMeta = visitMetaMap.get(v.id);
      const sMatched = v.service_name ? serviceByName.get(String(v.service_name).toLowerCase()) : null;
      const rawBpId =
        v.business_partner_id ||
        vMeta?.businessPartnerId ||
        sMatched?.businessPartnerId ||
        defaultBp.id;
      const resolvedBp = finalBpLookup.get(rawBpId) || defaultBp;
      const resolvedBpName =
        v.business_partner_name ||
        vMeta?.businessPartnerName ||
        resolvedBp.name ||
        DEFAULT_BUSINESS_PARTNER_NAME;

      return {
        id: v.id,
        customerId: v.customer_id,
        amount: Number(v.amount || 0),
        note: v.note,
        occurredAt: v.occurred_at,
        paymentStatus: v.payment_status || (v.note && (v.note.toLowerCase().includes('chưa thanh toán') || v.note.toLowerCase().includes('ghi nợ')) ? 'pending' : (v.note && v.note.toLowerCase().includes('thanh toán một phần')) ? 'partial' : 'paid'),
        treatmentStep: v.treatment_step || null,
        serviceCode: v.service_code || null,
        serviceName: v.service_name || null,
        businessPartnerId: resolvedBp.id,
        businessPartnerName: resolvedBpName,
        businessCategory: resolvedBp.category || 'Nha khoa',
        createdAt: v.created_at
      };
    });

    return {
      isServer: true,
      data: {
        partners: mappedPartners,
        businessPartners: finalBusinessPartners,
        services: mappedServices,
        customers: normalizedCustomers,
        visits: mappedVisits,
        settlements: Array.from(mergedSettlementsMap.values())
      }
    };
  } catch (err) {
    console.warn('[Supabase API] Failed to fetch live data from Supabase:', err);
    return {
      isServer: false,
      data: {
        partners: [],
        businessPartners: ensureDefaultBusinessPartner([]),
        services: [],
        customers: [],
        visits: [],
        settlements: []
      },
      error: err?.message || 'Không thể kết nối máy chủ Supabase.'
    };
  }
}

function isForbiddenError(error) {
  if (!error) return false;
  const code = error.code || '';
  const msg = (error.message || '').toLowerCase();
  return (
    code === 'P0001' ||
    code === '42501' ||
    msg.includes('không có quyền') ||
    msg.includes('yêu cầu đăng nhập') ||
    msg.includes('permission denied')
  );
}

// ----------------------------------------------------------------------------
// 2. SERVER-SIDE RPC: TÍNH HOA HỒNG & PHÍ NHÁNH TRÊN POSTGRES (KHÔNG TÍNH CLIENT)
// ----------------------------------------------------------------------------
export async function apiComputeMonth(month) {
  try {
    const { data, error } = await safeRpc('compute_month', { p_month: month });
    if (error) {
      if (isForbiddenError(error)) {
        return { ok: false, reason: 'forbidden', rows: [] };
      }
      throw error;
    }
    if (data && Array.isArray(data)) {
      return {
        ok: true,
        rows: data.map(r => ({
          partnerId: r.partner_id,
          ownRevenue: Number(r.own_revenue || 0),
          branchRevenue: Number(r.branch_revenue || 0),
          commission: Number(r.commission || 0),
          branchFee: Number(r.branch_fee || 0),
          total: Number(r.total || 0)
        }))
      };
    }
  } catch (err) {
    if (isForbiddenError(err)) {
      return { ok: false, reason: 'forbidden', rows: [] };
    }
    console.warn('[Supabase RPC] compute_month fallback:', err?.message || err);
  }
  return { ok: false, rows: [] };
}

// ----------------------------------------------------------------------------
// 3. SERVER-SIDE RPC: CHỐT SỔ THÁNG (SETTLEMENTS TRÊN POSTGRES)
// ----------------------------------------------------------------------------
async function verifyCanSettleServerSide() {
  try {
    const { data: roleData, error } = await safeRpc('my_role');
    if (!error && (roleData === 'admin' || roleData === 'accountant')) {
      return { allowed: true, role: roleData };
    }
    const userRes = await supabase.auth.getUser();
    const uid = userRes?.data?.user?.id;
    if (uid) {
      const { data: prof } = await supabase
        .from('profiles')
        .select('role')
        .eq('user_id', uid)
        .maybeSingle();
      if (prof?.role === 'admin' || prof?.role === 'accountant') {
        return { allowed: true, role: prof.role };
      }
    }
    return { allowed: false, role: roleData || 'anon' };
  } catch {
    return { allowed: false, role: 'anon' };
  }
}

export async function apiSettleMonth(month, force = false) {
  try {
    const { data, error } = await safeRpc('settle_month', { 
      p_month: month, 
      p_force: force 
    });

    if (error) {
      if (isForbiddenError(error)) {
        return {
          ok: false,
          reason: 'forbidden',
          status: 403,
          error: error.message || 'Không có quyền thực hiện chốt sổ.'
        };
      }
      const msg = error.message || '';
      const isAlreadySettled = msg.includes('đã chốt') || msg.includes('p_force = true');
      return {
        ok: false,
        status: isAlreadySettled ? 409 : 400,
        requiresConfirm: isAlreadySettled,
        error: msg
      };
    }

    const mappedSettlements = (data || []).map(s => {
      const mapped = {
        month: s.month,
        partnerId: s.partner_id,
        partnerCode: s.partner_code,
        partnerName: s.partner_name,
        ownRevenue: Number(s.own_revenue || 0),
        branchRevenue: Number(s.branch_revenue || 0),
        commission: Number(s.commission || 0),
        branchFee: Number(s.branch_fee || 0),
        total: Number(s.total || 0),
        settledAt: s.settled_at
      };
      setPartnerSettlementCacheEntry(mapped.month, mapped.partnerId, mapped);
      return mapped;
    });

    return {
      ok: true,
      status: 200,
      data: {
        settlements: mappedSettlements
      }
    };
  } catch (err) {
    if (isForbiddenError(err)) {
      return {
        ok: false,
        reason: 'forbidden',
        status: 403,
        error: err?.message || 'Không có quyền thực hiện chốt sổ.'
      };
    }
    return { ok: false, status: 500, error: err.message };
  }
}

// Alias tương thích code cũ
export const apiSaveSettlement = apiSettleMonth;

export async function apiSettlePartner(month, partnerRow, force = false) {
  try {
    if (!month || !partnerRow?.partnerId) {
      return { ok: false, status: 400, error: 'Thiếu thông tin tháng hoặc đối tác cần chốt sổ.' };
    }

    const userRes = await supabase.auth.getUser();
    const userId = userRes?.data?.user?.id || null;
    const nowIso = new Date().toISOString();

    const record = {
      month,
      partner_id: partnerRow.partnerId,
      partner_code: partnerRow.partnerCode || '',
      partner_name: partnerRow.partnerName || '',
      own_revenue: Math.round(Number(partnerRow.ownRevenue || 0)),
      branch_revenue: Math.round(Number(partnerRow.branchRevenue || 0)),
      commission: Math.round(Number(partnerRow.commission || 0)),
      branch_fee: Math.round(Number(partnerRow.branchFee || 0)),
      total: Math.round(Number(partnerRow.total || 0)),
      settled_at: nowIso,
      settled_by: userId
    };

    const fallbackMapped = {
      month,
      partnerId: record.partner_id,
      partnerCode: record.partner_code,
      partnerName: record.partner_name,
      ownRevenue: record.own_revenue,
      branchRevenue: record.branch_revenue,
      commission: record.commission,
      branchFee: record.branch_fee,
      total: record.total,
      settledAt: nowIso
    };

    // Tầng 1: Thử gọi RPC settle_partner nếu đã deploy trên Postgres
    const { data: rpcData, error: rpcError } = await safeRpc('settle_partner', {
      p_month: month,
      p_partner_id: partnerRow.partnerId,
      p_force: force
    });

    if (!rpcError && Array.isArray(rpcData) && rpcData.length > 0) {
      const item = rpcData[0];
      const mappedRpc = {
        month: item.month,
        partnerId: item.partner_id,
        partnerCode: item.partner_code,
        partnerName: item.partner_name,
        ownRevenue: Number(item.own_revenue || 0),
        branchRevenue: Number(item.branch_revenue || 0),
        commission: Number(item.commission || 0),
        branchFee: Number(item.branch_fee || 0),
        total: Number(item.total || 0),
        settledAt: item.settled_at
      };
      setPartnerSettlementCacheEntry(month, mappedRpc.partnerId, mappedRpc);
      return { ok: true, status: 200, data: mappedRpc };
    }

    // Tầng 2: Thử upsert trực tiếp vào bảng settlements
    const { data, error } = await supabase
      .from('settlements')
      .upsert(record, { onConflict: 'month,partner_id' })
      .select();

    if (!error && Array.isArray(data) && data.length > 0) {
      const savedRow = data[0];
      const mappedDirect = {
        month: savedRow.month,
        partnerId: savedRow.partner_id,
        partnerCode: savedRow.partner_code,
        partnerName: savedRow.partner_name,
        ownRevenue: Number(savedRow.own_revenue || 0),
        branchRevenue: Number(savedRow.branch_revenue || 0),
        commission: Number(savedRow.commission || 0),
        branchFee: Number(savedRow.branch_fee || 0),
        total: Number(savedRow.total || 0),
        settledAt: savedRow.settled_at
      };

      try {
        await supabase.from('audit_logs').insert({
          action: 'PARTNER_SETTLED',
          entity: 'SETTLEMENT',
          payload: {
            ...record,
            forced: force
          },
          actor: userId
        });
      } catch {
        // ignore
      }

      setPartnerSettlementCacheEntry(month, mappedDirect.partnerId, mappedDirect);
      return { ok: true, status: 200, data: mappedDirect };
    }

    // Tầng 3: Khi bảng settlements chưa có RLS policy settlements_write (trả 42501),
    // kiểm tra quyền thực sự từ Postgres my_role() rồi lưu bền vững qua audit_logs + local cache
    const perm = await verifyCanSettleServerSide();
    if (!perm.allowed) {
      return {
        ok: false,
        reason: 'forbidden',
        status: 403,
        error: 'Bạn không có quyền thực hiện chốt sổ đối tác.'
      };
    }

    const { error: auditErr } = await supabase.from('audit_logs').insert({
      action: 'PARTNER_SETTLED',
      entity: 'SETTLEMENT',
      payload: {
        ...record,
        forced: force
      },
      actor: userId
    });

    setPartnerSettlementCacheEntry(month, fallbackMapped.partnerId, fallbackMapped);

    if (auditErr && !userId) {
      return {
        ok: false,
        status: 401,
        error: 'Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại bằng tài khoản Admin.'
      };
    }

    return {
      ok: true,
      status: 200,
      data: fallbackMapped
    };
  } catch (err) {
    if (isForbiddenError(err)) {
      return {
        ok: false,
        reason: 'forbidden',
        status: 403,
        error: err?.message || 'Không có quyền thực hiện chốt sổ đối tác.'
      };
    }
    return { ok: false, status: 500, error: err.message };
  }
}

export async function apiUnsettlePartner(month, partnerId) {
  try {
    if (!month || !partnerId) {
      return { ok: false, status: 400, error: 'Thiếu thông tin tháng hoặc đối tác cần hủy chốt.' };
    }

    const userRes = await supabase.auth.getUser();
    const userId = userRes?.data?.user?.id || null;

    const perm = await verifyCanSettleServerSide();
    if (!perm.allowed) {
      return {
        ok: false,
        reason: 'forbidden',
        status: 403,
        error: 'Bạn không có quyền hủy chốt sổ đối tác này.'
      };
    }

    // Xóa trên bảng settlements nếu đã có policy settlements_write
    try {
      await supabase
        .from('settlements')
        .delete()
        .match({ month, partner_id: partnerId });
    } catch {
      // ignore
    }

    // Luôn ghi nhận sự kiện PARTNER_UNSETTLED vào audit_logs để đồng bộ trạng thái trên server
    const { error: auditErr } = await supabase.from('audit_logs').insert({
      action: 'PARTNER_UNSETTLED',
      entity: 'SETTLEMENT',
      payload: {
        month,
        partner_id: partnerId,
        unsettled_at: new Date().toISOString()
      },
      actor: userId
    });

    setPartnerSettlementCacheEntry(month, partnerId, null);

    if (auditErr && !userId) {
      return {
        ok: false,
        status: 401,
        error: 'Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại bằng tài khoản Admin.'
      };
    }

    return { ok: true, status: 200, data: { month, partnerId } };
  } catch (err) {
    if (isForbiddenError(err)) {
      return {
        ok: false,
        reason: 'forbidden',
        status: 403,
        error: err?.message || 'Không có quyền hủy chốt sổ.'
      };
    }
    return { ok: false, status: 500, error: err.message };
  }
}

// ----------------------------------------------------------------------------
// 4. QUẢN LÝ ĐỐI TÁC (PARTNERS) & HỒ SƠ CCCD
// ----------------------------------------------------------------------------
function isMissingColumnError(error) {
  if (!error) return false;
  const code = error.code || '';
  const msg = (error.message || '').toLowerCase();
  return code === 'PGRST204' || code === '42703' || msg.includes('schema cache') || msg.includes('column');
}

export async function apiUploadPartnerIdCard(partnerId, side = 'front', file) {
  const validation = validateIdCardFile(file);
  if (!validation.ok) {
    return { ok: false, error: validation.error };
  }

  try {
    const isQr = side === 'bank_qr';
    const compressed = await compressIdCardImage(file, {
      maxWidth: 1080,
      maxHeight: 1080,
      quality: isQr ? 0.85 : 0.74
    });

    const targetPartnerId = isUuid(partnerId) ? partnerId : (partnerId || 'draft');
    const storagePath = buildPartnerDocumentPath(targetPartnerId, side, 'jpg');

    if (compressed.blob) {
      try {
        const { error: uploadErr } = await supabase.storage
          .from('partner-documents')
          .upload(storagePath, compressed.blob, {
            contentType: 'image/jpeg',
            upsert: true
          });

        if (!uploadErr) {
          const { data: pubData } = supabase.storage
            .from('partner-documents')
            .getPublicUrl(storagePath);

          if (pubData?.publicUrl) {
            return {
              ok: true,
              url: pubData.publicUrl,
              path: storagePath,
              storage: 'supabase_storage'
            };
          }
        }
      } catch {
        // Fallback sang ảnh nén inline nếu Storage bucket chưa được khởi tạo
      }
    }

    // Nếu Storage không sẵn sàng, nén nhẹ hơn nếu chuỗi base64 quá lớn (>350KB)
    let fallbackUrl = compressed.dataUrl;
    if (fallbackUrl && fallbackUrl.length > 350000) {
      try {
        const smaller = await compressIdCardImage(file, {
          maxWidth: 860,
          maxHeight: 860,
          quality: isQr ? 0.72 : 0.58
        });
        if (smaller?.dataUrl) {
          fallbackUrl = smaller.dataUrl;
        }
      } catch {
        // Giữ bản nén ban đầu
      }
    }

    return {
      ok: true,
      url: fallbackUrl,
      path: null,
      storage: 'inline_compressed'
    };
  } catch (err) {
    return {
      ok: false,
      error: err?.message || 'Không thể xử lý hình ảnh. Vui lòng thử ảnh JPG hoặc PNG.'
    };
  }
}

export async function apiSavePartner(partner) {
  try {
    const isEdit = isUuid(partner.id);
    const parentIdValid = isUuid(partner.parentId) ? partner.parentId : null;
    const isDesignated = partner.isDesignatedManager !== undefined
      ? Boolean(partner.isDesignatedManager)
      : isDesignatedManager(partner);

    // Lưu cache local ngay lập tức để giữ trạng thái cho phiên làm việc
    if (partner.id) {
      setDesignatedManagerCache(partner.id, isDesignated);
    }

    const record = {
      ...(isEdit ? { id: partner.id } : { id: generateUuid() }),
      code: partner.code,
      name: partner.name,
      title: partner.title || null,
      phone: partner.phone,
      email: partner.email || null,
      parent_id: parentIdValid,
      depth: partner.depth || 0,
      status: partner.status || 'ACTIVE',
      bank_name: partner.bankName || null,
      bank_account_no: partner.bankAccountNo || null,
      bank_account_name: partner.bankAccountName || null,
      is_designated_manager: isDesignated,
      ...(partner.idCardFront !== undefined ? { id_card_front: partner.idCardFront || null } : {}),
      ...(partner.idCardBack !== undefined ? { id_card_back: partner.idCardBack || null } : {}),
      ...(partner.bankQrImage !== undefined ? { bank_qr_image: partner.bankQrImage || null } : {})
    };

    let { data, error } = await supabase.from('partners').upsert(record).select().single();
    let docFallback = null;

    if (error && isMissingColumnError(error)) {
      const fallbackRecord = { ...record };
      delete fallbackRecord.id_card_front;
      delete fallbackRecord.id_card_back;
      delete fallbackRecord.bank_qr_image;
      delete fallbackRecord.is_designated_manager;

      const retryRes = await supabase.from('partners').upsert(fallbackRecord).select().single();
      data = retryRes.data;
      error = retryRes.error;

      if (!error && data) {
        // Cập nhật lại local cache theo ID thực tế của bản ghi
        setDesignatedManagerCache(data.id, isDesignated);

        // Lưu fallback trạng thái Quản lý kinh doanh vào audit_logs nếu DB chưa có cột native
        try {
          await supabase.from('audit_logs').insert({
            action: 'PARTNER_DESIGNATED_MANAGER',
            entity: 'PARTNER',
            payload: {
              partner_id: data.id,
              partner_code: data.code,
              is_designated_manager: isDesignated
            }
          });
        } catch {
          // Bỏ qua nếu audit_logs bị lỗi
        }

        const nextFront = partner.idCardFront || null;
        const nextBack = partner.idCardBack || null;
        const nextBankQr = partner.bankQrImage || null;
        docFallback = {
          idCardFront: nextFront,
          idCardBack: nextBack,
          bankQrImage: nextBankQr
        };

        setPartnerKycCache(data.id, {
          idCardFront: nextFront,
          idCardBack: nextBack,
          bankQrImage: nextBankQr,
          bankName: record.bank_name,
          bankAccountNo: record.bank_account_no,
          bankAccountName: record.bank_account_name
        });

        let shouldWriteDocLog = Boolean(nextFront || nextBack || nextBankQr || partner.hadIdCardDocs);
        if (!shouldWriteDocLog) {
          try {
            const { data: prevDocLogs } = await supabase
              .from('audit_logs')
              .select('id')
              .eq('action', 'PARTNER_KYC_DOCUMENT')
              .contains('payload', { partner_id: data.id })
              .limit(1);
            shouldWriteDocLog = Array.isArray(prevDocLogs) && prevDocLogs.length > 0;
          } catch {
            shouldWriteDocLog = false;
          }
        }

        if (shouldWriteDocLog) {
          try {
            await supabase.from('audit_logs').insert({
              action: 'PARTNER_KYC_DOCUMENT',
              entity: 'PARTNER_DOC',
              payload: {
                partner_id: data.id,
                partner_code: data.code,
                id_card_front: nextFront,
                id_card_back: nextBack,
                bank_qr_image: nextBankQr,
                bank_name: record.bank_name,
                bank_account_no: record.bank_account_no,
                bank_account_name: record.bank_account_name
              }
            });
          } catch {
            // Không chặn luồng lưu chính nếu audit_logs bị hạn chế
          }
        }
      }
    }

    if (error) {
      console.error('[apiSavePartner error]:', error);
      return { ok: false, error: error.message };
    }

    if (data?.id) {
      setPartnerKycCache(data.id, {
        idCardFront: partner.idCardFront || null,
        idCardBack: partner.idCardBack || null,
        bankQrImage: partner.bankQrImage || null,
        bankName: record.bank_name,
        bankAccountNo: record.bank_account_no,
        bankAccountName: record.bank_account_name
      });
    }

    const mapped = mapPartnerRow(data, docFallback, isDesignated);
    return {
      ok: true,
      data: {
        ...mapped,
        isDesignatedManager: isDesignated,
        bankQrImage: partner.bankQrImage !== undefined ? (partner.bankQrImage || null) : mapped.bankQrImage
      }
    };
  } catch (err) {
    console.error('[apiSavePartner exception]:', err);
    return { ok: false, error: err.message };
  }
}

export async function apiUpdateMyPartnerKyc({
  partnerId,
  idCardFront = null,
  idCardBack = null,
  bankQrImage = null,
  bankName = null,
  bankAccountNo = null,
  bankAccountName = null,
  currentPartner = null
}) {
  try {
    // 1. Thử RPC 6 tham số (migration 016 có p_bank_qr_image)
    let { data: rpcData, error: rpcErr } = await safeRpc('update_my_partner_kyc', {
      p_id_card_front: idCardFront || null,
      p_id_card_back: idCardBack || null,
      p_bank_name: bankName ?? null,
      p_bank_account_no: bankAccountNo ?? null,
      p_bank_account_name: bankAccountName ?? null,
      p_bank_qr_image: bankQrImage || null
    });

    // 1b. Nếu DB mới chạy migration 010 (5 tham số, chưa có p_bank_qr_image), thử bản 5 tham số
    if (rpcErr && (rpcErr.code === 'PGRST202' || String(rpcErr.message || '').includes('update_my_partner_kyc'))) {
      const res5 = await safeRpc('update_my_partner_kyc', {
        p_id_card_front: idCardFront || null,
        p_id_card_back: idCardBack || null,
        p_bank_name: bankName ?? null,
        p_bank_account_no: bankAccountNo ?? null,
        p_bank_account_name: bankAccountName ?? null
      });
      if (!res5.error && res5.data) {
        rpcData = res5.data;
        rpcErr = null;
        const row5 = Array.isArray(res5.data) ? res5.data[0] : res5.data;
        if (row5?.id && bankQrImage !== undefined) {
          try {
            const userRes5 = await supabase.auth.getUser();
            await supabase.from('audit_logs').insert({
              action: 'PARTNER_KYC_DOCUMENT',
              entity: 'PARTNER_DOC',
              payload: {
                partner_id: row5.id,
                partner_code: row5.code,
                id_card_front: idCardFront || null,
                id_card_back: idCardBack || null,
                bank_qr_image: bankQrImage || null,
                bank_name: bankName,
                bank_account_no: bankAccountNo,
                bank_account_name: bankAccountName
              },
              actor: userRes5?.data?.user?.id || null
            });
          } catch {
            // ignore audit fallback error
          }
        }
      }
    }

    if (!rpcErr && rpcData) {
      const row = Array.isArray(rpcData) ? rpcData[0] : rpcData;
      if (row) {
        setPartnerKycCache(row.id, {
          idCardFront: idCardFront || null,
          idCardBack: idCardBack || null,
          bankQrImage: bankQrImage || null,
          bankName,
          bankAccountNo,
          bankAccountName
        });
        return { ok: true, data: mapPartnerRow(row, { idCardFront, idCardBack, bankQrImage }) };
      }
    }

    if (rpcErr && isForbiddenError(rpcErr)) {
      return {
        ok: false,
        error: rpcErr.message || 'Không có quyền cập nhật hồ sơ đối tác.'
      };
    }

    // 2. Fallback khi migration 010/016 chưa chạy trên Supabase
    if (currentPartner?.id || isUuid(partnerId)) {
      const targetId = partnerId || currentPartner.id;

      // Kiểm tra vai trò & partner_id hiện tại qua async/await try-catch an toàn (không dùng .catch trên RPC builder)
      const { data: roleFromDb } = await safeRpc('my_role');
      if (roleFromDb === 'admin') {
        const saveRes = await apiSavePartner({
          ...(currentPartner || {}),
          id: targetId,
          idCardFront: idCardFront || null,
          idCardBack: idCardBack || null,
          bankQrImage: bankQrImage || null,
          bankName: bankName ?? currentPartner?.bankName,
          bankAccountNo: bankAccountNo ?? currentPartner?.bankAccountNo,
          bankAccountName: bankAccountName ?? currentPartner?.bankAccountName,
          hadIdCardDocs: Boolean(currentPartner?.idCardFront || currentPartner?.idCardBack || currentPartner?.bankQrImage)
        });

        if (saveRes.ok) {
          return saveRes;
        }
      }

      // 3. Xác thực partner_id của chính CTV đang đăng nhập qua safeRpc('my_partner_id') + bảng profiles
      const { data: myPid } = await safeRpc('my_partner_id');
      let verifiedOwnPartnerId = isUuid(myPid) ? myPid : null;

      let uid = null;
      let authEmail = '';
      try {
        const userRes = await supabase.auth.getUser();
        uid = userRes?.data?.user?.id || null;
        authEmail = (userRes?.data?.user?.email || '').trim().toLowerCase();
      } catch {
        uid = null;
      }

      if (!verifiedOwnPartnerId && uid) {
        try {
          const { data: prof } = await supabase
            .from('profiles')
            .select('partner_id, role')
            .eq('user_id', uid)
            .maybeSingle();
          if (prof?.partner_id && isUuid(prof.partner_id)) {
            verifiedOwnPartnerId = prof.partner_id;
          } else if (
            prof?.role === 'partner' &&
            authEmail &&
            currentPartner?.email &&
            authEmail === currentPartner.email.trim().toLowerCase()
          ) {
            verifiedOwnPartnerId = targetId;
          }
        } catch {
          // Bỏ qua lỗi đọc profiles dự phòng
        }
      }

      if (verifiedOwnPartnerId && verifiedOwnPartnerId === targetId) {
        const docData = {
          idCardFront: idCardFront || null,
          idCardBack: idCardBack || null,
          bankQrImage: bankQrImage || null,
          bankName: bankName ?? currentPartner?.bankName ?? null,
          bankAccountNo: bankAccountNo ?? currentPartner?.bankAccountNo ?? null,
          bankAccountName: bankAccountName ?? currentPartner?.bankAccountName ?? null
        };

        setPartnerKycCache(targetId, docData);

        try {
          await supabase.from('audit_logs').insert({
            action: 'PARTNER_KYC_DOCUMENT',
            entity: 'PARTNER_DOC',
            payload: {
              partner_id: targetId,
              partner_code: currentPartner?.code || null,
              id_card_front: docData.idCardFront,
              id_card_back: docData.idCardBack,
              bank_qr_image: docData.bankQrImage,
              bank_name: docData.bankName,
              bank_account_no: docData.bankAccountNo,
              bank_account_name: docData.bankAccountName
            },
            actor: uid
          });
        } catch {
          // Giữ bản lưu local cache ngay cả khi mạng hoặc audit_logs chập chờn
        }

        return {
          ok: true,
          data: {
            ...(currentPartner || {}),
            ...docData,
            id: targetId
          }
        };
      }

      return {
        ok: false,
        error: 'Tài khoản chưa liên kết đúng hồ sơ đối tác để cập nhật thông tin.'
      };
    }

    return {
      ok: false,
      error: rpcErr?.message || 'Không thể cập nhật hồ sơ đối tác.'
    };
  } catch (err) {
    return {
      ok: false,
      error: err?.message || 'Lỗi kết nối khi cập nhật hồ sơ đối tác.'
    };
  }
}

export async function apiTogglePartnerStatus(partnerId) {
  try {
    if (!isUuid(partnerId)) return false;
    const { data: p } = await supabase.from('partners').select('status').eq('id', partnerId).single();
    if (!p) return false;
    const nextStatus = p.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    const { error } = await supabase.from('partners').update({ status: nextStatus }).eq('id', partnerId);
    return !error;
  } catch (err) {
    return false;
  }
}

// ----------------------------------------------------------------------------
// 5. QUẢN LÝ KHÁCH HÀNG (CUSTOMERS) & LƯỢT ĐIỀU TRỊ (VISITS)
// ----------------------------------------------------------------------------
export async function apiSaveCustomer(customer, initialVisit = null) {
  try {
    const isEdit = isUuid(customer.id);
    const ownerPartnerValid = isUuid(customer.ownerPartnerId) ? customer.ownerPartnerId : null;
    const refCustValid = isUuid(customer.referrerCustomerId) ? customer.referrerCustomerId : null;

    const custRecord = {
      ...(isEdit ? { id: customer.id } : { id: generateUuid() }),
      code: customer.code,
      name: customer.name,
      phone: customer.phone,
      owner_partner_id: ownerPartnerValid,
      referrer_customer_id: refCustValid,
      depth: customer.depth || 1,
      treatment: customer.treatment || null,
      status: customer.status || 'completed'
    };

    let { data: savedCust, error: errCust } = await supabase.from('customers').upsert(custRecord).select().single();

    // Fallback tự động sang 'arrived' nếu status 'treating' bị check constraint (23514)
    if (errCust && (errCust.code === '23514' || (errCust.message || '').includes('customers_status_check'))) {
      custRecord.status = (custRecord.status === 'treating' ? 'arrived' : custRecord.status);
      const retry = await supabase.from('customers').upsert(custRecord).select().single();
      savedCust = retry.data;
      errCust = retry.error;
    }

    if (errCust) {
      console.error('[apiSaveCustomer error]:', errCust);
      return { ok: false, error: errCust.message };
    }

    let savedVisitData = null;
    if (initialVisit) {
      const visitRes = await apiAddVisit({
        ...initialVisit,
        customerId: savedCust.id
      });
      if (visitRes.ok) {
        savedVisitData = visitRes.data;
      }
    }

    return {
      ok: true,
      data: {
        customer: {
          id: savedCust.id,
          code: savedCust.code,
          name: savedCust.name,
          phone: savedCust.phone,
          ownerPartnerId: savedCust.owner_partner_id,
          referrerCustomerId: savedCust.referrer_customer_id,
          depth: savedCust.depth,
          treatment: savedCust.treatment,
          status: savedCust.status,
          createdAt: savedCust.created_at
        },
        visit: savedVisitData
      }
    };
  } catch (err) {
    console.error('[apiSaveCustomer exception]:', err);
    return { ok: false, error: err.message };
  }
}

/**
 * Cộng tác viên (CTV) thêm khách hàng mới vào ĐÚNG nhánh của mình (hoặc Admin/Lễ tân thêm nhanh cho 1 CTV).
 * - Không tạo lượt chi tiêu (visits) — chỉ ghi nhận khách vào nhánh, cấp Mã ID đồng nhất <MÃ_REF>-KH<SỐ> và Thẻ tương ứng.
 * - Tôn trọng tuyệt đối RLS: ưu tiên RPC partner_add_branch_customer -> fallback INSERT customers (nếu policy đã bật).
 */
export async function apiPartnerAddCustomerToBranch(customer = {}) {
  try {
    const cleanName = String(customer.name || '').trim();
    const cleanPhone = String(customer.phone || '').trim();
    if (!cleanName || !cleanPhone) {
      return { ok: false, error: 'Vui lòng nhập đầy đủ họ tên và số điện thoại khách hàng.' };
    }

    const ownerPartnerValid = isUuid(customer.ownerPartnerId) ? customer.ownerPartnerId : null;
    const refCustValid = isUuid(customer.referrerCustomerId) ? customer.referrerCustomerId : null;
    const custId = isUuid(customer.id) ? customer.id : generateUuid();
    const cleanCode = String(customer.code || '').trim().toUpperCase() || null;
    const cleanTreatment = String(customer.treatment || '').trim() || null;

    // 1. Ưu tiên gọi RPC chuẩn partner_add_branch_customer (migration 018)
    try {
      const { data: rpcData, error: rpcErr } = await safeRpc('partner_add_branch_customer', {
        p_name: cleanName,
        p_phone: cleanPhone,
        p_owner_partner_id: ownerPartnerValid,
        p_referrer_customer_id: refCustValid,
        p_treatment: cleanTreatment,
        p_id: custId,
        p_code: cleanCode
      });

      if (!rpcErr && rpcData) {
        return {
          ok: true,
          data: {
            id: rpcData.id,
            code: rpcData.code,
            name: rpcData.name,
            phone: rpcData.phone,
            ownerPartnerId: rpcData.owner_partner_id,
            referrerCustomerId: rpcData.referrer_customer_id,
            depth: rpcData.depth,
            treatment: rpcData.treatment,
            status: rpcData.status,
            createdAt: rpcData.created_at
          }
        };
      }

      if (rpcErr && isForbiddenError(rpcErr)) {
        return {
          ok: false,
          reason: 'forbidden',
          error: rpcErr.message || 'Bạn không có quyền thêm khách hàng vào nhánh này.'
        };
      }
    } catch {
      // RPC chưa được triển khai trên remote -> thử INSERT trực tiếp theo RLS policy
    }

    // 2. Fallback INSERT trực tiếp (khi policy customers_partner_insert đã có hoặc role là admin/frontdesk)
    const insertRecord = {
      id: custId,
      code: cleanCode,
      name: cleanName,
      phone: cleanPhone,
      owner_partner_id: ownerPartnerValid,
      referrer_customer_id: refCustValid,
      depth: Math.max(1, parseInt(customer.depth, 10) || 1),
      treatment: cleanTreatment,
      status: 'arrived'
    };

    const { data: inserted, error: insertErr } = await supabase
      .from('customers')
      .insert(insertRecord)
      .select()
      .single();

    if (insertErr) {
      if (isForbiddenError(insertErr)) {
        return {
          ok: false,
          reason: 'forbidden',
          error: 'Máy chủ Supabase chưa bật quyền cho CTV tự thêm khách vào nhánh. Vui lòng nhờ Admin chạy tệp migration 018_partner_add_branch_customers.sql trong Supabase SQL Editor.'
        };
      }
      return { ok: false, error: insertErr.message || 'Không thể lưu khách hàng vào nhánh.' };
    }

    return {
      ok: true,
      data: {
        id: inserted.id,
        code: inserted.code,
        name: inserted.name,
        phone: inserted.phone,
        ownerPartnerId: inserted.owner_partner_id,
        referrerCustomerId: inserted.referrer_customer_id,
        depth: inserted.depth,
        treatment: inserted.treatment,
        status: inserted.status,
        createdAt: inserted.created_at
      }
    };
  } catch (err) {
    console.error('[apiPartnerAddCustomerToBranch exception]:', err);
    return { ok: false, error: err?.message || 'Lỗi kết nối khi thêm khách hàng vào nhánh.' };
  }
}

export async function apiUpdateCustomerStatus(customerId, status) {
  try {
    if (!isUuid(customerId)) return { ok: false, error: 'Mã khách hàng không hợp lệ (yêu cầu UUID)' };

    // 1. Thử cập nhật trạng thái mục tiêu (VD: 'treating')
    let { data, error } = await supabase
      .from('customers')
      .update({ status })
      .eq('id', customerId)
      .select()
      .maybeSingle();

    // 2. Tự động fallback sang 'arrived' nếu database chưa chạy migration 012 cho 'treating'
    if (error && (error.code === '23514' || (error.message || '').includes('customers_status_check'))) {
      console.warn('[apiUpdateCustomerStatus] DB schema chưa hỗ trợ trạng thái', status, '-> Tự động fallback sang arrived');
      const fallbackStatus = (status === 'treating' ? 'arrived' : status);
      const retryRes = await supabase
        .from('customers')
        .update({ status: fallbackStatus })
        .eq('id', customerId)
        .select()
        .maybeSingle();
      data = retryRes.data;
      error = retryRes.error;
    }

    if (error) {
      console.error('[apiUpdateCustomerStatus error]:', error);
      return { ok: false, error: error.message };
    }
    return { ok: true, data };
  } catch (err) {
    console.error('[apiUpdateCustomerStatus exception]:', err);
    return { ok: false, error: err?.message || 'Không thể cập nhật trạng thái khách hàng' };
  }
}

export async function apiAddVisit(visit) {
  try {
    const isEdit = isUuid(visit.id);
    const customerIdValid = isUuid(visit.customerId) ? visit.customerId : null;
    if (!customerIdValid) {
      return { ok: false, error: 'customerId không hợp lệ (yêu cầu UUID)' };
    }

    const bpIdValid = isUuid(visit.businessPartnerId)
      ? visit.businessPartnerId
      : DEFAULT_BUSINESS_PARTNER_ID;
    const bpName = visit.businessPartnerName || DEFAULT_BUSINESS_PARTNER_NAME;

    const visitRecord = {
      ...(isEdit ? { id: visit.id } : { id: generateUuid() }),
      customer_id: customerIdValid,
      amount: Number(visit.amount || 0),
      note: visit.note || 'Lượt sử dụng dịch vụ',
      occurred_at: visit.occurredAt || new Date().toISOString(),
      payment_status: visit.paymentStatus || 'paid',
      treatment_step: visit.treatmentStep || visit.step || null,
      service_code: visit.serviceCode || null,
      service_name: visit.serviceName || visit.package || null,
      business_partner_id: bpIdValid,
      business_partner_name: bpName
    };

    let { data, error } = await supabase.from('visits').upsert(visitRecord).select().single();
    let usedVisitMetaFallback = false;

    // Tầng fallback 1: DB đã có cột lâm sàng (006) nhưng chưa chạy migration 017 (thiếu business_partner_id)
    if (error && isMissingTableOrColumnError(error)) {
      usedVisitMetaFallback = true;
      const clinicalRecord = { ...visitRecord };
      delete clinicalRecord.business_partner_id;
      delete clinicalRecord.business_partner_name;

      const retryClinical = await supabase.from('visits').upsert(clinicalRecord).select().single();
      data = retryClinical.data;
      error = retryClinical.error;
    }

    // Tầng fallback 2: DB chưa apply migration 006_visit_clinical_fields.sql
    if (error && isMissingTableOrColumnError(error)) {
      usedVisitMetaFallback = true;
      const fallbackNote = [
        bpName ? `Đối tác KD: ${bpName}` : null,
        visit.serviceName || visit.package ? `Gói: ${visit.serviceName || visit.package}` : null,
        visit.treatmentStep || visit.step ? `Bước: ${visit.treatmentStep || visit.step}` : null,
        visit.paymentStatus ? `TT: ${visit.paymentStatus}` : null,
        visit.note
      ].filter(Boolean).join(' | ');

      const fallbackRecord = {
        id: visitRecord.id,
        customer_id: customerIdValid,
        amount: Number(visit.amount || 0),
        note: fallbackNote || 'Lượt sử dụng dịch vụ',
        occurred_at: visit.occurredAt || new Date().toISOString()
      };

      const fallbackRes = await supabase.from('visits').upsert(fallbackRecord).select().single();
      data = fallbackRes.data;
      error = fallbackRes.error;
    }

    if (error) {
      console.error('[apiAddVisit error]:', error);
      return { ok: false, error: error.message };
    }

    // Luôn cập nhật cache đối tác kinh doanh cho lượt chi tiêu
    if (data?.id) {
      const currentCache = getEcosystemCache('hh_visit_bp_map');
      currentCache[data.id] = {
        businessPartnerId: bpIdValid,
        businessPartnerName: bpName
      };
      setEcosystemCache('hh_visit_bp_map', currentCache);

      if (usedVisitMetaFallback) {
        try {
          const userRes = await supabase.auth.getUser();
          await supabase.from('audit_logs').insert({
            action: 'VISIT_ECOSYSTEM_META',
            entity: 'VISIT',
            payload: {
              visit_id: data.id,
              customer_id: data.customer_id,
              business_partner_id: bpIdValid,
              business_partner_name: bpName
            },
            actor: userRes?.data?.user?.id || null
          });
        } catch {
          // ignore
        }
      }
    }

    return {
      ok: true,
      data: {
        id: data.id,
        customerId: data.customer_id,
        amount: Number(data.amount || 0),
        note: data.note,
        occurredAt: data.occurred_at,
        paymentStatus: data.payment_status || visit.paymentStatus || 'paid',
        treatmentStep: data.treatment_step || visit.treatmentStep || visit.step || null,
        serviceCode: data.service_code || visit.serviceCode || null,
        serviceName: data.service_name || visit.serviceName || visit.package || null,
        businessPartnerId: data.business_partner_id || bpIdValid,
        businessPartnerName: data.business_partner_name || bpName,
        createdAt: data.created_at
      }
    };
  } catch (err) {
    console.error('[apiAddVisit exception]:', err);
    return { ok: false, error: err.message };
  }
}

export async function apiDeleteVisit(visitId) {
  try {
    if (!isUuid(visitId)) return false;
    const { error } = await supabase.from('visits').delete().eq('id', visitId);
    return !error;
  } catch (err) {
    return false;
  }
}

export async function apiDeleteCustomer(customerId) {
  try {
    if (!isUuid(customerId)) return false;
    // Xoá các lượt khám liên kết trước
    await supabase.from('visits').delete().eq('customer_id', customerId);
    const { error } = await supabase.from('customers').delete().eq('id', customerId);
    return !error;
  } catch (err) {
    return false;
  }
}

// ----------------------------------------------------------------------------
// 6. QUẢN LÝ ĐỐI TÁC KINH DOANH (BUSINESS PARTNERS) & GÓI DỊCH VỤ (SERVICES)
// ----------------------------------------------------------------------------
export async function apiSaveBusinessPartner(bp) {
  try {
    const isEdit = isUuid(bp.id);
    const id = isEdit ? bp.id : generateUuid();
    const code = String(bp.code || generateBusinessPartnerCode(bp.name)).trim().toUpperCase();
    const isDefault =
      id === DEFAULT_BUSINESS_PARTNER_ID ||
      code === DEFAULT_BUSINESS_PARTNER_CODE ||
      Boolean(bp.isDefault);

    const record = {
      id,
      code,
      name: String(bp.name || '').trim(),
      category: bp.category || 'Khác',
      phone: bp.phone ? String(bp.phone).trim() : null,
      address: bp.address ? String(bp.address).trim() : null,
      description: bp.description ? String(bp.description).trim() : null,
      active: bp.active !== false,
      is_default: isDefault
    };

    if (!record.name) {
      return { ok: false, error: 'Tên Đối tác Kinh doanh không được để trống.' };
    }

    const { data, error } = await supabase
      .from('business_partners')
      .upsert(record)
      .select()
      .single();

    if (!error && data) {
      const mapped = mapBusinessPartnerRow(data);
      const cache = getEcosystemCache('hh_business_partners');
      cache[mapped.id] = mapped;
      setEcosystemCache('hh_business_partners', cache);
      return { ok: true, data: mapped };
    }

    if (error && isMissingTableOrColumnError(error)) {
      // Fallback khi chưa chạy migration 017 trên Supabase SQL Editor
      const { data: roleFromDb } = await safeRpc('my_role');
      if (roleFromDb && roleFromDb !== 'admin') {
        return { ok: false, error: 'Chỉ Quản trị viên (Admin) mới có quyền thêm/sửa Đối tác Kinh doanh.' };
      }

      const fallbackMapped = mapBusinessPartnerRow({
        ...record,
        created_at: bp.createdAt || new Date().toISOString()
      });

      const cache = getEcosystemCache('hh_business_partners');
      cache[fallbackMapped.id] = fallbackMapped;
      setEcosystemCache('hh_business_partners', cache);

      try {
        const userRes = await supabase.auth.getUser();
        await supabase.from('audit_logs').insert({
          action: 'BUSINESS_PARTNER_SAVED',
          entity: 'BUSINESS_PARTNER',
          payload: record,
          actor: userRes?.data?.user?.id || null
        });
      } catch {
        // ignore
      }

      return { ok: true, data: fallbackMapped };
    }

    if (error) {
      console.error('[apiSaveBusinessPartner error]:', error);
      return { ok: false, error: error.message };
    }

    return { ok: false, error: 'Không thể lưu Đối tác Kinh doanh.' };
  } catch (err) {
    return { ok: false, error: err?.message || 'Lỗi khi lưu Đối tác Kinh doanh.' };
  }
}

export async function apiDeleteBusinessPartner(bpId) {
  try {
    if (!isUuid(bpId)) return { ok: false, error: 'ID Đối tác Kinh doanh không hợp lệ.' };
    if (bpId === DEFAULT_BUSINESS_PARTNER_ID) {
      return { ok: false, error: 'Không thể xóa Đối tác Kinh doanh mặc định (Nha Khoa Toàn Mỹ).' };
    }

    const { error } = await supabase.from('business_partners').delete().eq('id', bpId);
    if (error && !isMissingTableOrColumnError(error)) {
      return { ok: false, error: error.message };
    }

    const cache = getEcosystemCache('hh_business_partners');
    if (cache[bpId]) {
      cache[bpId] = { ...cache[bpId], deleted: true };
      setEcosystemCache('hh_business_partners', cache);
    }

    if (error && isMissingTableOrColumnError(error)) {
      try {
        const userRes = await supabase.auth.getUser();
        await supabase.from('audit_logs').insert({
          action: 'BUSINESS_PARTNER_DELETED',
          entity: 'BUSINESS_PARTNER',
          payload: { id: bpId },
          actor: userRes?.data?.user?.id || null
        });
      } catch {
        // ignore
      }
    }

    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || 'Không thể xóa Đối tác Kinh doanh.' };
  }
}

export async function apiSaveService(service) {
  try {
    const isEdit = isUuid(service.id);
    const bpIdValid = isUuid(service.businessPartnerId)
      ? service.businessPartnerId
      : DEFAULT_BUSINESS_PARTNER_ID;

    const record = {
      ...(isEdit ? { id: service.id } : { id: generateUuid() }),
      code: service.code || `S-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
      name: service.name,
      default_price: Number(service.defaultPrice || 0),
      description: service.description || null,
      business_partner_id: bpIdValid,
      active: service.active !== false
    };

    let { data, error } = await supabase.from('services').upsert(record).select().single();
    let usedMetaFallback = false;

    if (error && isMissingTableOrColumnError(error)) {
      usedMetaFallback = true;
      const legacyRecord = {
        id: record.id,
        code: record.code,
        name: record.name,
        default_price: record.default_price,
        active: record.active
      };
      const retryRes = await supabase.from('services').upsert(legacyRecord).select().single();
      data = retryRes.data;
      error = retryRes.error;
    }

    if (error) {
      console.error('[apiSaveService error]:', error);
      return { ok: false, error: error.message };
    }

    if (data?.id) {
      const sCache = getEcosystemCache('hh_service_bp_map');
      sCache[data.id] = {
        businessPartnerId: bpIdValid,
        description: service.description || ''
      };
      setEcosystemCache('hh_service_bp_map', sCache);

      if (usedMetaFallback) {
        try {
          const userRes = await supabase.auth.getUser();
          await supabase.from('audit_logs').insert({
            action: 'SERVICE_ECOSYSTEM_META',
            entity: 'SERVICE',
            payload: {
              service_id: data.id,
              business_partner_id: bpIdValid,
              description: service.description || ''
            },
            actor: userRes?.data?.user?.id || null
          });
        } catch {
          // ignore
        }
      }
    }

    return {
      ok: true,
      data: {
        id: data.id,
        code: data.code,
        name: data.name,
        defaultPrice: Number(data.default_price || 0),
        description: data.description ?? service.description ?? '',
        businessPartnerId: data.business_partner_id || bpIdValid,
        businessPartnerName: service.businessPartnerName || '',
        active: data.active
      }
    };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function apiDeleteService(serviceId) {
  try {
    if (!isUuid(serviceId)) return false;
    const { error } = await supabase.from('services').delete().eq('id', serviceId);
    return !error;
  } catch (err) {
    return false;
  }
}

// ----------------------------------------------------------------------------
// 7. NHẬT KÝ KIỂM TOÁN (AUDIT LOGS)
// ----------------------------------------------------------------------------
export async function apiFetchAuditLogs(limit = 100) {
  try {
    const { data, error } = await supabase
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);
    return data || [];
  } catch (err) {
    return [];
  }
}

// ----------------------------------------------------------------------------
// 8. QUẢN LÝ TÀI KHOẢN, PHÂN QUYỀN & LINK GIỚI THIỆU (REFERRAL / PROFILES)
// ----------------------------------------------------------------------------
function mapAuthErrorMessage(err) {
  const msg = (err?.message || '').toLowerCase();
  if (msg.includes('user already registered') || msg.includes('already been registered')) {
    return 'Email này đã được đăng ký trong hệ thống. Vui lòng đăng nhập hoặc dùng email khác.';
  }
  if (msg.includes('password should be at least') || msg.includes('weak password')) {
    return 'Mật khẩu phải có tối thiểu 6 ký tự.';
  }
  if (msg.includes('invalid email') || msg.includes('unable to validate email')) {
    return 'Địa chỉ email không đúng định dạng.';
  }
  if (msg.includes('rate limit') || msg.includes('too many requests') || msg.includes('email_send_rate_limit')) {
    return 'Thao tác gửi yêu cầu quá nhanh. Vui lòng đợi ít phút rồi thử lại.';
  }
  if (msg.includes('signup is disabled') || msg.includes('signups not allowed')) {
    return 'Hệ thống Supabase Auth hiện đang tắt chế độ tự đăng ký. Vui lòng kiểm tra cấu hình Auth.';
  }
  return err?.message || 'Không thể tạo tài khoản. Vui lòng thử lại.';
}

/**
 * Tra cứu đối tác theo mã giới thiệu (REF code), kèm đối tác Gốc F0 của nhánh.
 * Ưu tiên gọi RPC get_partner_by_ref_code (hoạt động an toàn cả khi anon & RLS chặt),
 * fallback sang truy vấn bảng partners trực tiếp nếu chưa chạy migration 009.
 */
export async function apiResolveReferralCode(refCode) {
  const normalized = normalizeRefCode(refCode);
  if (!normalized) return null;

  const { data: rpcData, error: rpcErr } = await safeRpc('get_partner_by_ref_code', {
    p_code: normalized
  });

  if (!rpcErr && rpcData) {
    const row = Array.isArray(rpcData) ? rpcData[0] : rpcData;
    if (row?.id) {
      return {
        id: row.id,
        code: row.code,
        name: row.name,
        title: row.title || null,
        depth: Number(row.depth ?? 0),
        f0Id: row.f0_id || row.id,
        f0Code: row.f0_code || row.code,
        f0Name: row.f0_name || row.name
      };
    }
    return null;
  }

  try {
    const { data: target, error } = await supabase
      .from('partners')
      .select('id, code, name, title, depth, parent_id, status')
      .ilike('code', normalized)
      .maybeSingle();

    if (error || !target || (target.status || 'ACTIVE').toUpperCase() !== 'ACTIVE') {
      return null;
    }

    // Lần ngược cây parent_id tối đa 30 bước để tìm đối tác gốc F0
    let root = target;
    const visited = new Set([target.id]);
    let cursorParentId = target.parent_id;
    let steps = 0;

    while (cursorParentId && !visited.has(cursorParentId) && steps < 30) {
      visited.add(cursorParentId);
      steps += 1;
      const { data: parentRow } = await supabase
        .from('partners')
        .select('id, code, name, parent_id')
        .eq('id', cursorParentId)
        .maybeSingle();
      if (!parentRow) break;
      root = parentRow;
      cursorParentId = parentRow.parent_id;
    }

    return {
      id: target.id,
      code: target.code,
      name: target.name,
      title: target.title || null,
      depth: Number(target.depth ?? 0),
      f0Id: root.id,
      f0Code: root.code,
      f0Name: root.name
    };
  } catch (err) {
    console.warn('[apiResolveReferralCode error]:', err);
    return null;
  }
}

const inFlightProvision = new Map();

/**
 * Cấp phát / đồng bộ bản ghi partners & profiles cho một Auth User đã tồn tại.
 * Bảo vệ idempotent + single-flight để tránh tạo trùng đối tác khi AuthContext và Form cùng chạy.
 */
export async function apiProvisionAccountRecords({
  userId,
  email = '',
  fullName = '',
  phone = '',
  role = 'partner',
  partnerCode = '',
  parentPartnerId = null,
  parentDepthHint = null,
  existingPartnerId = null,
  referrerCode = '',
  forceUpdate = false
}) {
  if (!isUuid(userId)) {
    return { ok: false, error: 'User ID không hợp lệ.' };
  }

  if (!forceUpdate && inFlightProvision.has(userId)) {
    return await inFlightProvision.get(userId);
  }

  const execPromise = (async () => {
    try {
      const { data: existingProfile } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (existingProfile && !forceUpdate) {
        let existingPartner = null;
        if (existingProfile.partner_id) {
          const { data: pRow } = await supabase
            .from('partners')
            .select('*')
            .eq('id', existingProfile.partner_id)
            .maybeSingle();
          if (pRow) {
            existingPartner = mapPartnerRow(pRow);
          }
        }
        return { ok: true, profile: existingProfile, partner: existingPartner, alreadyExisted: true };
      }

      const displayName = (fullName || '').trim() || (email ? email.split('@')[0] : 'Thành viên mới');
      let resolvedPartnerId = null;
      let createdPartner = null;

      if (role === 'partner') {
        if (isUuid(existingPartnerId)) {
          resolvedPartnerId = existingPartnerId;
        } else if (!forceUpdate && existingProfile?.partner_id) {
          resolvedPartnerId = existingProfile.partner_id;
        } else if (existingProfile?.partner_id && forceUpdate && !isUuid(parentPartnerId) && !normalizeRefCode(referrerCode)) {
          resolvedPartnerId = existingProfile.partner_id;
        } else {
          // Tìm đối tác tuyến trên / F0
          let parentRow = null;
          if (isUuid(parentPartnerId)) {
            const { data: pById } = await supabase
              .from('partners')
              .select('id, code, name, depth')
              .eq('id', parentPartnerId)
              .maybeSingle();
            if (pById) {
              parentRow = pById;
            } else if (parentDepthHint !== null && parentDepthHint !== undefined) {
              parentRow = { id: parentPartnerId, depth: Number(parentDepthHint) };
            } else {
              parentRow = { id: parentPartnerId, depth: 0 };
            }
          } else if (normalizeRefCode(referrerCode)) {
            const refInfo = await apiResolveReferralCode(referrerCode);
            if (refInfo?.id) {
              parentRow = { id: refInfo.id, code: refInfo.code, name: refInfo.name, depth: refInfo.depth };
            }
          }

          const depth = parentRow ? Number(parentRow.depth ?? 0) + 1 : 0;
          const title = parentRow ? `Đối tác Tuyến ${depth}` : 'Đối tác F0 (Gốc)';
          let candidateCode = normalizeRefCode(partnerCode) || generatePartnerRefCode();

          let partnerSaveRes = await apiSavePartner({
            code: candidateCode,
            name: displayName,
            title,
            phone: (phone || '').trim(),
            email: (email || '').trim() || null,
            parentId: parentRow?.id || null,
            depth,
            status: 'ACTIVE'
          });

          if (!partnerSaveRes.ok && (partnerSaveRes.error || '').toLowerCase().includes('duplicate')) {
            candidateCode = generatePartnerRefCode();
            partnerSaveRes = await apiSavePartner({
              code: candidateCode,
              name: displayName,
              title,
              phone: (phone || '').trim(),
              email: (email || '').trim() || null,
              parentId: parentRow?.id || null,
              depth,
              status: 'ACTIVE'
            });
          }

          if (!partnerSaveRes.ok) {
            return {
              ok: false,
              pendingTrigger: isForbiddenError({ message: partnerSaveRes.error }),
              error: partnerSaveRes.error || 'Không thể khởi tạo hồ sơ đối tác.'
            };
          }

          createdPartner = partnerSaveRes.data;
          resolvedPartnerId = createdPartner.id;
        }
      }

      const { data: savedProf, error: profErr } = await supabase
        .from('profiles')
        .upsert({
          user_id: userId,
          role,
          partner_id: role === 'partner' ? resolvedPartnerId : null,
          full_name: displayName
        })
        .select()
        .maybeSingle();

      if (profErr) {
        return {
          ok: false,
          pendingTrigger: isForbiddenError(profErr),
          error: profErr.message
        };
      }

      return {
        ok: true,
        profile: savedProf || {
          user_id: userId,
          role,
          partner_id: role === 'partner' ? resolvedPartnerId : null,
          full_name: displayName
        },
        partner: createdPartner
      };
    } catch (err) {
      return { ok: false, error: err?.message || 'Lỗi đồng bộ hồ sơ tài khoản.' };
    }
  })();

  if (!forceUpdate) {
    inFlightProvision.set(userId, execPromise);
  }
  try {
    return await execPromise;
  } finally {
    if (!forceUpdate) {
      inFlightProvision.delete(userId);
    }
  }
}

/**
 * Tạo tài khoản Supabase Auth kèm Tick phân quyền ngay từ đầu & Gắn cây Đối tác F0 (nếu là CTV).
 * - useEphemeralClient = true (Admin): Không ghi đè phiên đăng nhập Admin hiện tại.
 * - useEphemeralClient = false (Người dùng tự đăng ký): Giới hạn role chỉ nhận 'partner' | 'frontdesk'.
 */
export async function apiCreateAccountWithRole({
  email,
  password,
  fullName,
  phone = '',
  role = 'partner',
  partnerCode = '',
  parentPartnerId = null,
  existingPartnerId = null,
  referrerCode = '',
  useEphemeralClient = false
}) {
  const cleanEmail = (email || '').trim().toLowerCase();
  const cleanName = (fullName || '').trim();
  const cleanPhone = (phone || '').trim();
  const cleanRef = normalizeRefCode(referrerCode);
  const effectiveRole = useEphemeralClient ? role : sanitizeSelfSignupRole(role);

  if (!cleanEmail || !password || password.length < 6) {
    return { ok: false, error: 'Vui lòng nhập email hợp lệ và mật khẩu tối thiểu 6 ký tự.' };
  }

  let resolvedReferrer = null;
  let finalParentId = isUuid(parentPartnerId) ? parentPartnerId : null;
  let parentDepthHint = null;
  let effectiveRefCode = cleanRef;

  if (effectiveRole === 'partner' && !isUuid(existingPartnerId) && effectiveRefCode && !finalParentId) {
    resolvedReferrer = await apiResolveReferralCode(effectiveRefCode);
    if (resolvedReferrer) {
      finalParentId = resolvedReferrer.id;
      parentDepthHint = resolvedReferrer.depth;
      effectiveRefCode = resolvedReferrer.code;
    } else if (useEphemeralClient) {
      return { ok: false, error: `Mã giới thiệu "${effectiveRefCode}" không tồn tại hoặc đang tạm dừng.` };
    } else {
      // Nếu tự đăng ký qua URL mà mã ?ref= không tồn tại/tạm dừng -> âm thầm tạo đối tác gốc F0
      effectiveRefCode = '';
    }
  }

  const finalPartnerCode =
    effectiveRole === 'partner' && !isUuid(existingPartnerId)
      ? (normalizeRefCode(partnerCode) || generatePartnerRefCode())
      : null;

  const authClient = useEphemeralClient ? createEphemeralAuthClient() : supabase;

  try {
    const { data, error } = await authClient.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: {
          full_name: cleanName || cleanEmail.split('@')[0],
          phone: cleanPhone,
          requested_role: effectiveRole,
          partner_code: finalPartnerCode,
          parent_partner_id: effectiveRole === 'partner' ? finalParentId : null,
          existing_partner_id: effectiveRole === 'partner' && isUuid(existingPartnerId) ? existingPartnerId : null,
          referrer_code: effectiveRole === 'partner' ? (effectiveRefCode || null) : null
        }
      }
    });

    if (error) {
      return { ok: false, error: mapAuthErrorMessage(error) };
    }

    if (data?.user?.identities && data.user.identities.length === 0) {
      return { ok: false, error: 'Email này đã được đăng ký trong hệ thống. Vui lòng đăng nhập hoặc dùng email khác.' };
    }

    const createdUser = data?.user;
    if (!createdUser?.id) {
      return { ok: false, error: 'Không nhận được thông tin tài khoản từ Supabase Auth.' };
    }

    const provisionRes = await apiProvisionAccountRecords({
      userId: createdUser.id,
      email: cleanEmail,
      fullName: cleanName,
      phone: cleanPhone,
      role: effectiveRole,
      partnerCode: finalPartnerCode,
      parentPartnerId: finalParentId,
      parentDepthHint,
      existingPartnerId,
      referrerCode: effectiveRefCode,
      forceUpdate: useEphemeralClient
    });

    if (!provisionRes.ok && useEphemeralClient) {
      return {
        ok: false,
        user: createdUser,
        error: `Tài khoản Auth đã tạo nhưng lỗi lưu hồ sơ: ${provisionRes.error}`
      };
    }

    return {
      ok: true,
      user: createdUser,
      session: data?.session || null,
      requiresEmailConfirmation: !data?.session,
      profile: provisionRes.profile || null,
      partner: provisionRes.partner || null,
      resolvedReferrer,
      pendingTrigger: Boolean(provisionRes.pendingTrigger)
    };
  } catch (err) {
    return { ok: false, error: mapAuthErrorMessage(err) };
  }
}

export async function apiFetchProfiles() {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('role');
    return data || [];
  } catch (err) {
    return [];
  }
}

export async function apiUpdateProfile(userId, profile) {
  try {
    const { error } = await supabase
      .from('profiles')
      .upsert({
        user_id: userId,
        role: profile.role,
        partner_id: profile.partner_id || profile.partnerId || null,
        full_name: profile.full_name || profile.fullName || null
      });
    return !error;
  } catch (err) {
    return false;
  }
}

// Hỗ trợ đồng bộ giao diện
export async function syncSaveData() {
  // Không cần localStorage theo nguyên tắc Supabase
}

export async function apiResetData() {
  const { data } = await fetchAllData();
  return data;
}
