import React, { useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { saveDesign, SavedDesignError, type SaveInput, type StoredDesign } from '../services/savedDesignService';
import { useLanguage } from '../src/contexts/LanguageContext';

type Phase = { name: 'idle' } | { name: 'saving' } | { name: 'done' } | { name: 'error'; error: SavedDesignError };
interface Attempt { input: SaveInput; onSaved: (design: StoredDesign) => void; requestId: string; fingerprint: string }

const newRequestId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');

/** Bấm là lưu thẳng lên web, chỉ hiện một thông báo ngắn. Bấm liên tiếp trong lúc đang lưu thì bỏ qua. */
export const useSaveDesign = (onOpenList: () => void) => {
    const { t, language } = useLanguage();
    const [phase, setPhase] = useState<Phase>({ name: 'idle' });
    const running = useRef(false);
    const failed = useRef<Attempt | null>(null);

    const run = async (attempt: Attempt, asNew = false) => {
        if (running.current) return;
        running.current = true;
        setPhase({ name: 'saving' });
        try {
            const design = await saveDesign(attempt.input, attempt.requestId, asNew);
            failed.current = null;
            attempt.onSaved(design);
            setPhase({ name: 'done' });
        } catch (e) {
            console.error(e);
            failed.current = attempt;
            setPhase({ name: 'error', error: e instanceof SavedDesignError ? e : new SavedDesignError('unknown', t('saved.unknown_error')) });
        } finally {
            running.current = false;
        }
    };

    const save = (input: SaveInput, onSaved: Attempt['onSaved']) => {
        const fingerprint = JSON.stringify(input);
        // Lần trước lỗi mạng có thể máy chủ đã lưu rồi: thiết kế chưa đổi thì dùng lại mã yêu cầu cũ để không ra hai mẫu
        const requestId = failed.current?.fingerprint === fingerprint ? failed.current.requestId : newRequestId();
        run({ input, onSaved, requestId, fingerprint });
    };

    useEffect(() => {
        if (phase.name !== 'done') return;
        const timer = setTimeout(() => setPhase({ name: 'idle' }), 8000);
        return () => clearTimeout(timer);
    }, [phase]);

    const error = phase.name === 'error' ? phase.error : null;
    const notice = (phase.name === 'done' || error) && (
        <div className="fixed top-4 inset-x-4 z-[300] flex justify-center pointer-events-none font-body">
            <div role={error ? 'alert' : 'status'} className="pointer-events-auto w-full max-w-md bg-white border border-gray-200 rounded-2xl shadow-2xl p-3 pl-4 text-left animate-fade-in">
                <div className="flex items-center gap-3">
                    {!error && <span className="w-7 h-7 rounded-full bg-green-500 text-white flex items-center justify-center flex-shrink-0"><Check className="w-4 h-4" /></span>}
                    <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-gray-900">{error ? (language === 'vi' ? error.message : t('saved.unknown_error')) : t('saved.done')}</p>
                        {!error && <p className="text-[11px] text-gray-600">{t('saved.not_an_order')}</p>}
                    </div>
                    <button type="button" onClick={() => setPhase({ name: 'idle' })} aria-label={t('saved.close')} className="w-9 h-9 rounded-full text-gray-500 hover:bg-gray-100 flex items-center justify-center flex-shrink-0"><X className="w-4 h-4" /></button>
                </div>
                {error
                    ? <button type="button" onClick={() => failed.current && run(failed.current, error.code === 'conflict')} className="mt-2 w-full h-10 rounded-xl bg-luvin-pink text-gray-900 text-xs font-bold shadow-md">{error.code === 'conflict' ? t('saved.save_as_new') : t('saved.retry')}</button>
                    : <button type="button" onClick={onOpenList} className="mt-2 w-full h-10 rounded-xl bg-white border border-gray-300 text-gray-800 text-xs font-bold">{t('saved.view_list')}</button>}
            </div>
        </div>
    );

    return { save, saving: phase.name === 'saving', notice };
};
