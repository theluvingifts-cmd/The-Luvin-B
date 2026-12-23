import React, { useState } from 'react';
import { CONSULT_ZALO_URL } from '../config/purchasing';
import { shareDesign, type StoredDesign } from '../services/savedDesignService';
import { useLanguage } from '../src/contexts/LanguageContext';

/** Khách chủ động cho shop xem mẫu trên web. Không tự gửi tin nhắn, không tạo đơn. */
export const ConsultRequest: React.FC<{ design: StoredDesign; onChange: (design: StoredDesign) => void }> = ({ design, onChange }) => {
    const { t, language } = useLanguage();
    const [agreed, setAgreed] = useState(false);
    const [note, setNote] = useState(design.note);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const share = async () => {
        if (busy) return;
        setBusy(true);
        setError('');
        try {
            onChange(await shareDesign(design.id, note));
        } catch (e) {
            setError(language === 'vi' ? (e as Error).message : t('saved.unknown_error'));
        } finally {
            setBusy(false);
        }
    };

    if (design.shared) return (
        <div className="space-y-3 p-3 bg-blue-50 border border-blue-100 rounded-2xl">
            <p className="text-sm text-gray-700">{t('saved.shared_next')} <b className="text-gray-900 whitespace-nowrap select-all">{design.code}</b></p>
            <a
                href={CONSULT_ZALO_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => { navigator.clipboard?.writeText(design.code).catch(() => {}); }}
                className="block w-full text-center px-4 py-3 bg-blue-600 text-white rounded-2xl text-sm font-bold shadow-lg shadow-blue-600/20 hover:bg-blue-700"
            >
                {t('saved.open_zalo')}
            </a>
        </div>
    );

    return (
        <div className="space-y-3">
            <textarea
                value={note}
                onChange={e => setNote(e.target.value)}
                maxLength={2000}
                rows={2}
                placeholder={t('saved.note_placeholder')}
                aria-label={t('saved.note_placeholder')}
                className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-luvin-pink resize-none"
            />
            <label className="flex items-start gap-3 text-sm text-gray-700 cursor-pointer">
                <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} className="mt-0.5 w-5 h-5 flex-shrink-0 accent-blue-600" />
                <span>{t('saved.consent')}</span>
            </label>
            {error && <p role="alert" className="text-sm text-red-500 font-bold">{error}</p>}
            <button
                type="button"
                onClick={share}
                disabled={!agreed || busy}
                className="w-full px-4 py-3 bg-blue-600 text-white rounded-2xl text-sm font-bold shadow-lg shadow-blue-600/20 hover:bg-blue-700 disabled:opacity-40"
            >
                {busy ? t('saved.sharing') : t('saved.share')}
            </button>
        </div>
    );
};
