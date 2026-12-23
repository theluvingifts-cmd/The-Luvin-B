import { formatCurrency } from './pricing';

/** Tin nhắn ngắn khách dán vào Zalo. Muốn shop xem thiết kế thật thì khách lưu mẫu rồi chia sẻ. */
export const buildStudioMessage = ({ intro, name, totalLabel, total, imageLine }: {
    intro: string; name: string; totalLabel: string; total: number; imageLine?: string;
}): string => [
    `${intro}${name}`,
    `${totalLabel} ${formatCurrency(total)}`,
    ...(imageLine ? [imageLine] : []),
].join('\n');
