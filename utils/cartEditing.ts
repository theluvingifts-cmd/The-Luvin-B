import { matchPath } from 'react-router-dom';

/** Khách còn đang ở màn hình sửa món này không (studio, hoặc đúng popup mẫu của món). */
export const isEditingPath = (pathname: string, templateId?: string): boolean =>
    !!matchPath('/builder/*', pathname) ||
    (!!templateId && matchPath('/collection/:productLine/:category/:templateId', pathname)?.params.templateId === templateId);

/** Chỉ số món đang sửa sau khi xoá một món khỏi giỏ. */
export const editingIndexAfterRemove = (editing: number | null, removed: number): number | null => {
    if (editing === null || editing === removed) return null;
    return removed < editing ? editing - 1 : editing;
};
