import { formatCurrency, type PriceBreakdownItem } from './pricing';

/** Tin nhắn khách dán vào Zalo: đủ thông tin để shop dựng lại đúng thiết kế trong studio. */
export const buildStudioMessage = ({ intro, name, breakdown, totalLabel, total, imageLine }: {
    intro: string; name: string; breakdown: PriceBreakdownItem[]; totalLabel: string; total: number; imageLine?: string;
}): string => [
    `${intro}${name}`,
    ...breakdown.map(item => `- ${item.label}`),
    `${totalLabel} ${formatCurrency(total)}`,
    ...(imageLine ? [imageLine] : []),
].join('\n');
