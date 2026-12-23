import type { CollectionTemplate, FrameConfig } from '../types';

export function resolveProductIdentity(item: FrameConfig, templates: CollectionTemplate[]) {
    const template = templates.find(t => t.id === item.templateId);
    const accessory = item.frameId === 'accessory-only';
    const gallery = !accessory && (item.productLine === 'gallery' || template?.productLine === 'gallery' || !!item.isMuseumStyle || /gallery/i.test(item.frameId));
    return {
        accessory,
        gallery,
        name: item.customFormData?.template_name?.trim() || template?.name?.trim() || '',
        code: item.templateId || '',
    };
}
export function matchesSampleSearch(template: Pick<CollectionTemplate, 'id' | 'name'>, value: string) {
    const normalize = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();
    const query = normalize(value);
    if (!query) return true;
    const code = query.split('/').filter(Boolean).pop()?.split(/[?#]/)[0] || query;
    return normalize(template.name).includes(query) || normalize(template.id).includes(query) || normalize(template.id) === code;
}
