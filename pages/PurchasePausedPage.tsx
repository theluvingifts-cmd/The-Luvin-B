import React from 'react';
import type { Page } from '../types';
import { CONSULT_ZALO_URL } from '../config/purchasing';
import { useLanguage } from '../src/contexts/LanguageContext';

/** Thay cho trang giỏ hàng và thanh toán khi công tắc mua hàng đang tắt. */
export const PurchasePausedPage: React.FC<{ navigateTo: (page: Page) => void }> = ({ navigateTo }) => {
    const { t } = useLanguage();
    return (
        <div className="container mx-auto px-6 py-24 text-center font-body">
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-800 mb-4">{t('purchase_paused.title')}</h1>
            <p className="text-gray-600 max-w-md mx-auto mb-8">{t('purchase_paused.desc')}</p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <a href={CONSULT_ZALO_URL} target="_blank" rel="noopener noreferrer" className="bg-blue-600 text-white font-bold py-3 px-8 rounded-xl shadow-md hover:bg-blue-700 transition-colors">{t('purchase_paused.contact')}</a>
                <button onClick={() => navigateTo('lego-collection')} className="bg-white border border-gray-300 text-gray-800 font-bold py-3 px-8 rounded-xl hover:bg-gray-100 transition-colors">{t('home.view_templates')}</button>
            </div>
        </div>
    );
};
