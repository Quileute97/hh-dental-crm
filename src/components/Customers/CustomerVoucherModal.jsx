import React, { useEffect } from 'react';
import VoucherGeneratorStudio from '../Voucher/VoucherGeneratorStudio';

/**
 * Full-screen Modal Overlay bọc nguyên bản giao diện /tao-voucher (1Human.at Studio)
 */
export default function CustomerVoucherModal({
  isOpen,
  onClose,
  initialMode = 'card',
  customer,
  customers = [],
  partners = [],
  businessPartners = [],
  visits = [],
  onUseVoucherForNewCustomer
}) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#090D14] overflow-y-auto animate-in fade-in duration-150">
      <VoucherGeneratorStudio
        initialMode={initialMode}
        initialCustomer={customer}
        customers={customers}
        partners={partners}
        businessPartners={businessPartners}
        visits={visits}
        onClose={onClose}
        onUseVoucherForNewCustomer={onUseVoucherForNewCustomer}
        isEmbeddedTab={false}
      />
    </div>
  );
}
