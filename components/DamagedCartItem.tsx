import React from 'react';
import type { FrameConfig } from '../types';
import { useLanguage } from '../src/contexts/LanguageContext';

interface DamagedCartItemProps {
    item: FrameConfig;
    onReselect: () => void;
    onRemove: () => void;
    compact?: boolean;
}

/** Món bị lỗi dữ liệu từ bản web cũ: giữ trong giỏ, không tính tiền, chỉ xoá khi khách xác nhận. */
export const DamagedCartItem: React.FC<DamagedCartItemProps> = ({ item, onReselect, onRemove, compact }) => {
    const { t } = useLanguage();
    const name = item.customFormData?.template_name || t('cart.custom_lego_frame');
    const image = item.previewImageUrl && !item.previewImageUrl.startsWith('[') ? item.previewImageUrl : '';
    const text = compact ? 'text-[11px] sm:text-xs' : 'text-sm';

    return (
        <div data-testid="damaged-cart-item" className={compact ? 'flex gap-3 sm:gap-4' : 'bg-white rounded-lg shadow-md p-4 flex flex-col sm:flex-row items-center gap-4'}>
            <div className={`${compact ? 'w-16 h-16 sm:w-20 sm:h-20 rounded-lg p-1' : 'w-40 h-40 rounded-md p-2'} flex-shrink-0 bg-gray-100`}>
                {image && <img src={image} alt={name} className="w-full h-full object-contain opacity-50" />}
            </div>
            <div className={`flex-grow min-w-0 ${compact ? '' : 'text-center sm:text-left'}`}>
                <h3 className={`font-bold text-gray-800 ${compact ? 'text-xs sm:text-sm truncate' : 'text-lg font-body'}`}>{name}</h3>
                <p role="alert" className={`${text} text-amber-800 bg-amber-50 border border-amber-100 rounded-lg p-2 mt-1`}>⚠️ {t('cart.damaged_notice')}</p>
                <div className={`flex gap-3 mt-2 ${compact ? '' : 'justify-center sm:justify-start'}`}>
                    <button onClick={onReselect} className={`${text} text-blue-600 hover:underline font-semibold`}>{t('cart.damaged_reselect')}</button>
                    <button onClick={() => { if (window.confirm(t('cart.damaged_remove_confirm'))) onRemove(); }} className={`${text} text-red-500 hover:underline`}>{t('cart.damaged_remove')}</button>
                </div>
            </div>
        </div>
    );
};
