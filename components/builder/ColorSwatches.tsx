import React from 'react';
import type { OutfitColor } from '../../types';
import { formatCurrency } from '../../utils/pricing';

export const ColorSwatches: React.FC<{
    colors: OutfitColor[];
    selected?: OutfitColor;
    onSelect: (color: OutfitColor) => void;
}> = ({ colors, selected, onSelect }) => (
    <div className="flex gap-2 overflow-x-auto no-scrollbar p-1">
        {colors.map((color, index) => {
            const isOut = color.stock === 0;
            const isSelected = !!selected && selected.name === color.name && selected.hex === color.hex;
            const label = `${color.name}${color.price ? ` (+${formatCurrency(color.price)})` : ''}`;
            return (
                <button
                    key={`${color.name}-${index}`}
                    type="button"
                    onClick={() => onSelect(color)}
                    disabled={isOut}
                    title={label}
                    aria-label={label}
                    aria-pressed={isSelected}
                    className={`w-8 h-8 rounded-full border flex-shrink-0 relative ${isSelected ? 'ring-2 ring-offset-1 ring-luvin-pink border-transparent' : 'border-gray-300'} ${isOut ? 'opacity-30 cursor-not-allowed' : ''}`}
                    style={{ backgroundColor: color.hex }}
                >
                    {isOut && <span className="absolute inset-0 flex items-center justify-center text-sm font-bold text-red-600">/</span>}
                </button>
            );
        })}
    </div>
);
