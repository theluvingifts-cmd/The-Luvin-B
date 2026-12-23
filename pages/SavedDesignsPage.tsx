import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import FramePreview from '../components/FramePreview';
import { ConsultRequest } from '../components/ConsultRequest';
import { deleteDesign, listDesigns, openDesign, unshareDesign, type StoredDesign } from '../services/savedDesignService';
import { useLanguage } from '../src/contexts/LanguageContext';
import type { CollectionTemplate, FrameConfig, FrameOption, LegoPart, Page } from '../types';
import { slugify } from '../utils/helpers';

interface SavedDesignsPageProps {
    navigateTo: (page: Page) => void;
    showToast: (message: string, type: 'success' | 'error') => void;
    templates: CollectionTemplate[];
    allParts: Record<string, LegoPart>;
    frames: FrameOption[];
    draft: FrameConfig;
    onOpenInStudio: (config: FrameConfig) => void;
}

const nothing = () => {};

const Thumbnail: React.FC<{ design: StoredDesign; allParts: Record<string, LegoPart>; frames: FrameOption[] }> = ({ design, allParts, frames }) => {
    const [config, setConfig] = useState<FrameConfig | null>(null);
    const usePhoto = design.editor === 'popup' && design.previewUrl;
    useEffect(() => {
        if (usePhoto) return;
        let active = true;
        openDesign(design.id).then(opened => { if (active) setConfig(opened.config); }).catch(console.error);
        return () => { active = false; };
    }, [design.id]);
    return (
        <div className="h-52 bg-gray-100 rounded-2xl overflow-hidden flex items-center justify-center pointer-events-none">
            {usePhoto
                ? <img src={design.previewUrl} alt={design.templateName} className="w-full h-full object-cover" />
                : config && <FramePreview config={config} frames={frames} allParts={allParts} containerWidth={190} isInteractive={false} showToolbar={false} selectedItemId={null} setSelectedItemId={nothing} setIsEditingText={nothing} onItemTransform={nothing} onItemRemove={nothing} onTextUpdate={nothing} />}
        </div>
    );
};

export const SavedDesignsPage: React.FC<SavedDesignsPageProps> = ({ navigateTo, showToast, templates, allParts, frames, draft, onOpenInStudio }) => {
    const { t, language } = useLanguage();
    const navigate = useNavigate();
    const [designs, setDesigns] = useState<StoredDesign[] | null>(null);
    const [error, setError] = useState('');
    const [busyId, setBusyId] = useState('');
    const [consultId, setConsultId] = useState('');

    const load = () => {
        setError('');
        listDesigns().then(setDesigns).catch(e => setError(language === 'vi' ? e.message : t('saved.unknown_error')));
    };
    useEffect(load, []);

    const replace = (design: StoredDesign) => setDesigns(list => list && list.map(item => item.id === design.id ? design : item));
    const run = async (id: string, action: () => Promise<void>) => {
        if (busyId) return;
        setBusyId(id);
        try {
            await action();
        } catch (e) {
            showToast(language === 'vi' ? (e as Error).message : t('saved.unknown_error'), 'error');
        } finally {
            setBusyId('');
        }
    };

    const edit = (design: StoredDesign) => {
        const template = design.editor === 'popup' && templates.find(item => item.id === design.templateId);
        if (template) {
            navigate(`/collection/${template.productLine || 'lego'}/${slugify(template.category || 'all')}/${template.id}?mau=${design.id}`);
            return;
        }
        // Studio đang sửa dở đúng mẫu này thì vào làm tiếp, không tải bản cũ đè lên
        if (draft.savedDesignId === design.id) { navigate('/builder/3'); return; }
        if (draft.characters.length > 0 && !confirm(t('saved.replace_draft'))) return;
        run(design.id, async () => onOpenInStudio((await openDesign(design.id)).config));
    };

    const remove = (design: StoredDesign) => {
        if (!confirm(t('saved.delete_confirm', { code: design.code }))) return;
        run(design.id, async () => {
            await deleteDesign(design.id);
            setDesigns(list => list && list.filter(item => item.id !== design.id));
            showToast(t('saved.deleted'), 'success');
        });
    };

    const stopSharing = (design: StoredDesign) => {
        if (!confirm(t('saved.unshare_confirm'))) return;
        run(design.id, async () => { replace(await unshareDesign(design.id)); });
    };

    return (
        <div className="bg-gray-50 min-h-[60vh] py-8 sm:py-12">
            <div className="container mx-auto px-4 max-w-5xl">
                <h1 className="text-2xl sm:text-3xl font-heading font-bold text-gray-900">{t('saved.title')}</h1>
                <p className="mt-2 mb-6 text-sm text-gray-600"><b className="text-gray-800">{t('saved.not_an_order')}</b> {t('saved.same_device')}</p>

                {error && (
                    <div className="bg-white border border-gray-200 rounded-2xl shadow-sm p-6 text-center space-y-4">
                        <p role="alert" className="text-sm text-gray-700">{error}</p>
                        <button type="button" onClick={load} className="px-6 py-3 rounded-2xl bg-gray-900 text-white text-sm font-bold shadow-lg">{t('saved.retry')}</button>
                    </div>
                )}
                {!error && !designs && <div role="status" className="py-16 flex justify-center"><div className="w-10 h-10 border-4 border-pink-100 border-t-luvin-pink rounded-full animate-spin" /></div>}
                {!error && designs?.length === 0 && (
                    <div className="bg-white border border-gray-200 rounded-2xl shadow-sm p-8 text-center space-y-4">
                        <p className="text-sm text-gray-700">{t('saved.empty')}</p>
                        <button type="button" onClick={() => navigateTo('lego-collection')} className="px-6 py-3 rounded-2xl bg-gray-900 text-white text-sm font-bold shadow-lg">{t('saved.browse')}</button>
                    </div>
                )}

                {!error && <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
                    {designs?.map(design => (
                        <div key={design.id} className="bg-white border border-gray-200 rounded-3xl shadow-sm p-4 space-y-3 text-left">
                            <Thumbnail key={design.revision} design={design} allParts={allParts} frames={frames} />
                            <div>
                                <p className="font-bold text-gray-900 truncate">{design.templateName}</p>
                                <p className="text-xs text-gray-500">{t('saved.saved_at', { time: new Date(design.updatedAt).toLocaleString(language === 'vi' ? 'vi-VN' : 'en-GB', { dateStyle: 'short', timeStyle: 'short' }) })}</p>
                            </div>
                            <button type="button" disabled={!!busyId} onClick={() => edit(design)} className="w-full py-3 rounded-2xl bg-gray-900 text-white text-sm font-bold shadow-lg disabled:opacity-50">{busyId === design.id ? t('saved.opening') : t('saved.continue')}</button>
                            {consultId === design.id
                                ? <ConsultRequest design={design} onChange={replace} />
                                : <button type="button" onClick={() => setConsultId(design.id)} className="w-full py-3 rounded-2xl bg-blue-50 text-blue-600 border border-blue-100 text-sm font-bold">{design.shared ? t('saved.message_shop') : t('saved.ask_shop')}</button>}
                            <div className="flex items-center justify-between gap-3">
                                {design.shared
                                    ? <button type="button" onClick={() => stopSharing(design)} className="h-9 text-xs font-bold text-gray-600 underline underline-offset-4">{t('saved.unshare')}</button>
                                    : <span />}
                                <button type="button" onClick={() => remove(design)} className="h-9 text-xs font-bold text-red-500 underline underline-offset-4">{t('saved.delete')}</button>
                            </div>
                        </div>
                    ))}
                </div>}
            </div>
        </div>
    );
};
