import type { LegoPart, OutfitColor } from '../types';
import { defaultPantsColors, defaultShirtColors } from '../constants';

const isPlain = (part: LegoPart, plainId: string) =>
    part.id === plainId || /trơn|plain|basic/i.test(part.name || '');

/** Màu khách chọn được cho một món; áo/quần trơn chưa khai màu thì dùng bảng màu mặc định. */
export const getPartColors = (part?: LegoPart | null): OutfitColor[] => {
    if (!part) return [];
    if (part.colors?.length) return part.colors;
    if (part.type === 'shirt' && isPlain(part, 'shirt1')) return defaultShirtColors;
    if (part.type === 'pants' && isPlain(part, 'pants1')) return defaultPantsColors;
    return [];
};
