
import React, { useCallback, useState, useMemo, useEffect, useRef } from 'react';
import { Shuffle } from 'lucide-react';
import type { FrameConfig, LegoPart, LegoCharacterConfig, DraggableItem, OutfitColor } from '../../types';
import { LEGO_PARTS } from '../../constants';
import { getPartColors } from '../../utils/partColors';
import { ColorSwatches } from './ColorSwatches';
import { getEffectivePrice, formatCurrency, CHARACTER_BASE_PRICE, isPartOutOfStock, getPartImageUrl } from '../../utils/pricing';
import { getDisplayOrderCount } from '../../utils/orderUtils';
import { SmartImage } from '../shared/SmartImage';
import { useLanguage } from '../../src/contexts/LanguageContext';

const isNeckAccessory = (part?: LegoPart) => {
    if (!part || part.type !== 'accessory') return false;
    const cat = (part.category || '').toLowerCase();
    const name = (part.name || '').toLowerCase();
    const keywords = ['khăn', 'vòng cổ', 'huy chương', 'scarf', 'necklace', 'medal'];
    return keywords.some(k => cat.includes(k) || name.includes(k));
};

// Số món hiện trước khi bấm "Xem tất cả"
const PREVIEW_COUNT = 12;

const COLOR_FIELD = {
    shirt: 'selectedShirtColor',
    pants: 'selectedPantsColor',
    hair: 'selectedHairColor',
    set: 'selectedSetColor',
} as const;

/** Hàm giữ nguyên danh tính giữa các lần vẽ, để 100 ô phụ kiện không vẽ lại khi khách kéo đồ trên khung. */
const useStableHandler = <T,>(handler: (value: T) => void) => {
    const latest = useRef(handler);
    latest.current = handler;
    return useCallback((value: T) => latest.current(value), []);
};

const PartButton = React.memo<{
    part: LegoPart;
    isSelected: boolean;
    onSelect: (part: LegoPart) => void;
    priceToDisplay: number; 
    originalPrice?: number;
    isHot?: boolean;
    priority?: boolean;
    disableTransition?: boolean;
}>(({ part, isSelected, onSelect, priceToDisplay, originalPrice, isHot, priority, disableTransition }) => {
    const [isClicked, setIsClicked] = useState(false);

    const handleClick = () => {
        setIsClicked(true);
        onSelect(part);
        setTimeout(() => setIsClicked(false), 300);
    };
    
    const isSale = originalPrice !== undefined && priceToDisplay < originalPrice;
    const isBulk = part.bulkPricing && part.bulkPricing.length > 0;
    const isOutOfStock = isPartOutOfStock(part);
    const displayImageUrl = getPartImageUrl(part);
    
    const hasMultipleColors = getPartColors(part).length > 1;

    return (
        <button
            onClick={isOutOfStock ? undefined : handleClick}
            disabled={isOutOfStock}
            className={`border rounded-lg p-1.5 flex flex-col items-center justify-start gap-1.5 transition-all text-center w-full relative overflow-hidden ${
                isSelected
                    ? 'border-luvin-pink bg-pink-50 shadow-sm'
                    : 'border-gray-200 bg-white hover:border-gray-300'
            } ${isClicked ? 'ring-2 ring-luvin-pink ring-opacity-50' : ''} ${isOutOfStock ? 'opacity-50 grayscale cursor-not-allowed' : ''}`}
        >
            {isHot && (
                <div className="absolute top-0 right-0 z-20 bg-red-500 text-white text-[11px] px-1 rounded-bl shadow-sm flex items-center justify-center w-5 h-5" title="Hot Trend">
                    🔥
                </div>
            )}
            {isSale && (
                <div className="absolute top-0 left-0 z-20 bg-yellow-400 text-yellow-900 text-[11px] px-1 rounded-br shadow-sm font-bold">
                    SALE
                </div>
            )}
            {isBulk && !isSale && (
                <div className="absolute top-0 left-0 z-20 bg-green-500 text-white text-[11px] px-1 rounded-br shadow-sm font-bold" title="Mua nhiều giảm giá">
                    COMBO
                </div>
            )}
            
            {/* Remove product line tags as per user request */}
            
            <div className="w-full aspect-square rounded-md bg-gray-100 overflow-hidden flex items-center justify-center relative border border-gray-100/50">
                <SmartImage 
                    src={displayImageUrl} 
                    alt={part.name} 
                    className="w-full h-full"
                    loading={priority ? "eager" : "lazy"}
                    disableTransition={disableTransition}
                />

                {hasMultipleColors && (
                    <div className="absolute bottom-1 right-1 z-20 bg-white/95 rounded-full w-6 h-6 flex items-center justify-center shadow-md border border-pink-100 animate-fade-in" title="Có thể đổi màu">
                        <span className="text-[11px]">🎨</span>
                    </div>
                )}
            </div>
            <div className="flex flex-col justify-center items-center flex-shrink-0 min-h-10 leading-tight">
                <span className="text-[12px] sm:text-[13px] font-semibold text-gray-800 line-clamp-1">
                    {part.name}
                    {isOutOfStock && <span className="ml-1 text-[11px] text-red-600 font-bold">(Hết)</span>}
                </span>
                {isSale ? (
                    <div className="flex flex-col">
                        <span className="text-[11px] font-normal text-gray-500 line-through">
                            {formatCurrency(originalPrice!)}
                        </span>
                        <span className={`text-[12px] sm:text-[13px] font-bold text-red-600 ${isOutOfStock ? 'text-gray-400' : ''}`}>
                            {formatCurrency(priceToDisplay)}
                        </span>
                    </div>
                ) : (
                    <span className={`text-[12px] sm:text-[13px] font-bold text-luvin-rose ${isOutOfStock ? 'text-gray-400' : ''}`}>
                        {formatCurrency(priceToDisplay)}
                    </span>
                )}
            </div>
        </button>
    );
});

const sortParts = (parts: LegoPart[], mode: 'default' | 'price_asc' | 'price_desc', hotIds: string[] = []) => {
    if (mode === 'default') {
        return [...parts].sort((a, b) => {
            // Priority 1: Multi-factor Popularity (Virtual + Real)
            const popA = getDisplayOrderCount(a);
            const popB = getDisplayOrderCount(b);
            if (popA !== popB) return popB - popA;

            // Priority 2: isHot flag
            if (a.isHot && !b.isHot) return -1;
            if (!a.isHot && b.isHot) return 1;

            // Priority 3: hotIds from recent orders analytics
            const aAnalyticsHot = hotIds.includes(a.id);
            const bAnalyticsHot = hotIds.includes(b.id);
            if (aAnalyticsHot && !bAnalyticsHot) return -1;
            if (!aAnalyticsHot && bAnalyticsHot) return 1;

            // Priority 4: Manual order attribute
            return (a.order || 9999) - (b.order || 9999);
        });
    }
    return [...parts].sort((a, b) => {
        const priceA = getEffectivePrice(a) || 0;
        const priceB = getEffectivePrice(b) || 0;
        return mode === 'price_asc' ? priceA - priceB : priceB - priceA;
    });
};

const PartSkeleton = () => (
    <div className="border rounded-lg p-1.5 flex flex-col items-center justify-start gap-1.5 w-full animate-pulse">
        <div className="w-full aspect-square rounded-md bg-gray-200"></div>
        <div className="h-3 w-3/4 bg-gray-200 rounded mt-1"></div>
        <div className="h-3 w-1/2 bg-gray-200 rounded"></div>
    </div>
);

export const Step3Characters: React.FC<{ 
    config: FrameConfig; 
    setConfig: (fn: (prev: FrameConfig) => FrameConfig) => void;
    legoParts: typeof LEGO_PARTS;
    selectedItemId?: string | null;
    setSelectedItemId: (id: string | null) => void;
    activePartType: 'hair' | 'hat' | 'face' | 'shirt' | 'pants' | 'set';
    setActivePartType: (type: 'hair' | 'hat' | 'face' | 'shirt' | 'pants' | 'set') => void;
    hotPartIds: string[];
    showToast?: (msg: string, type: 'success' | 'error') => void;
    allParts: Record<string, LegoPart>; 
    isLoadingParts?: boolean;
    storeConfig?: any;
}> = ({ config, setConfig, legoParts, selectedItemId, setSelectedItemId, activePartType, setActivePartType, hotPartIds, showToast, allParts, isLoadingParts, storeConfig }) => {
    const { t } = useLanguage();
    const [activeCharId, setActiveCharId] = useState<number | null>(config.characters[0]?.id || null);
    const activeCharacter = config.characters.find(c => c.id === activeCharId);
    
    const [sortMode, setSortMode] = useState<'default' | 'price_asc' | 'price_desc'>('default');
    const [accessorySortMode, setAccessorySortMode] = useState<'default' | 'price_asc' | 'price_desc' | 'hot_trend'>('default');
    const [accessoryCategory, setAccessoryCategory] = useState<string>(t('studio.all'));
    const [accessorySearch, setAccessorySearch] = useState<string>('');

    const getAvailableParts = (list: LegoPart[]) => {
        // Show ALL parts, but we will mark out of stock ones in the UI
        return list;
    };

     useEffect(() => {
        if (!config.characters.find(c => c.id === activeCharId)) {
            setActiveCharId(config.characters[config.characters.length - 1]?.id || null);
        }
     }, [config.characters, activeCharId]);

     useEffect(() => {
        if (selectedItemId && selectedItemId.startsWith('character-')) {
            const id = parseInt(selectedItemId.split('-')[1]);
            if (!isNaN(id)) {
                setActiveCharId(id);
            }
        }
     }, [selectedItemId]);

    const handleAddChar = () => {
        const newId = Date.now();
        const availableShirts = getAvailableParts(legoParts.shirt);
        const availablePants = getAvailableParts(legoParts.pants);
        const availableHair = getAvailableParts(legoParts.hair);
        const availableFace = getAvailableParts(legoParts.face);

        const newCharacter: LegoCharacterConfig = {
            id: newId, 
            hair: availableHair.find(h => h.id === 'hair-1') || availableHair[0] || legoParts.hair[0],
            face: availableFace.find(f => f.id === 'face-1') || availableFace[0] || legoParts.face[0],
            shirt: availableShirts[0] || legoParts.shirt[0], 
            pants: availablePants[0] || legoParts.pants[0],
            x: 30 + (config.characters.length % 3) * 20, 
            y: 75, 
            rotation: 0, 
            scale: 1,
            selectedShirtColor: availableShirts[0]?.colors?.find(c => c.stock === undefined || c.stock === null || c.stock !== 0) || availableShirts[0]?.colors?.[0],
            selectedPantsColor: availablePants[0]?.colors?.find(c => c.stock === undefined || c.stock === null || c.stock !== 0) || availablePants[0]?.colors?.[0],
            selectedHairColor: (availableHair.find(h => h.id === 'hair-1') || availableHair[0])?.colors?.find(c => c.stock === undefined || c.stock === null || c.stock !== 0) || (availableHair.find(h => h.id === 'hair-1') || availableHair[0])?.colors?.[0],
        };
        setConfig(prev => ({ ...prev, characters: [...prev.characters, newCharacter] }));
        setActiveCharId(newId);
        
        setSelectedItemId(`character-${newId}`);
        setActivePartType('shirt');
    };
    
    const handleRemoveChar = (id: number) => {
        setConfig(prev => ({...prev, characters: prev.characters.filter(c => c.id !== id)}));
    };
    
    const addDraggableItem = (part: LegoPart) => {
        if (part.type !== 'accessory' && part.type !== 'pet' && part.type !== 'hat') return;
        
        if (activeCharacter) {
            const isNeck = isNeckAccessory(part);
            if (isNeck && activeCharacter.hair?.preventScarf) {
                if (showToast) showToast(t('studio.scarf_conflict_error'), 'error');
                return;
            }
        }

        let startX = 50;
        let startY = 50;
        
        if (part.type === 'hat' && activeCharacter) {
            startX = activeCharacter.x;
            startY = activeCharacter.y - 35; 
        } else {
            startX = 50 + (Math.random() - 0.5) * 20;
            startY = 50 + (Math.random() - 0.5) * 20;
        }

        const newItem: DraggableItem = {
            id: Date.now(), 
            partId: part.id, 
            type: part.type as 'accessory' | 'pet' | 'hat', 
            x: startX, 
            y: startY, 
            rotation: 0, 
            scale: 1, 
            isFlipped: false, 
            selectedColor: part.colors?.find(c => c.stock === undefined || c.stock === null || c.stock !== 0) || part.colors?.[0],
            linkedCharId: activeCharacter?.id 
        };
        setConfig(prev => ({...prev, draggableItems: [...(Array.isArray(prev.draggableItems) ? prev.draggableItems : []), newItem]}));
        setSelectedItemId(`item-${newItem.id}`);
    };

    const handlePartSelect = (part: LegoPart | undefined) => {
        if (!activeCharId || !part) return;

        if (part.type === 'hat') {
            addDraggableItem(part);
            return;
        }

        setConfig(prev => ({
            ...prev,
            characters: prev.characters.map(c => {
                if (c.id === activeCharId) {
                    const newChar = { ...c };
                    if (part.type === 'set') {
                        newChar.set = part;
                        newChar.shirt = undefined;
                        newChar.pants = undefined; 
                    } else {
                        (newChar as any)[part.type] = part;
                        if (part.type === 'shirt' || part.type === 'pants') {
                            newChar.set = undefined;
                        }
                    }

                    const partColors = getPartColors(part);
                    const inStockColor = partColors?.find(c => c.stock === undefined || c.stock === null || c.stock !== 0) || partColors?.[0];

                    if (part.type === 'shirt') newChar.selectedShirtColor = inStockColor;
                    if (part.type === 'set') newChar.selectedSetColor = inStockColor;
                    if (part.type === 'pants') newChar.selectedPantsColor = inStockColor;
                    if (part.type === 'hair') newChar.selectedHairColor = inStockColor;
                    if (part.type === 'hat') newChar.selectedHatColor = inStockColor;
                    
                    return newChar;
                }
                return c;
            })
        }));

        if (part.type === 'hair' && part.preventScarf) {
            setTimeout(() => { 
                setConfig((prev: FrameConfig) => {
                    const char = prev.characters.find(c => c.id === activeCharId);
                    if (!char || !char.hair?.preventScarf) return prev;

                    const conflictingItems = (Array.isArray(prev.draggableItems) ? prev.draggableItems : []).filter(
                        item => {
                            if (item.linkedCharId !== activeCharId) return false;
                            const itemPart = allParts[item.partId];
                            return isNeckAccessory(itemPart);
                        }
                    );

                    if (conflictingItems.length > 0) {
                        if (showToast) showToast(t('studio.scarf_removed_notice'), 'error');
                        return {
                            ...prev,
                            draggableItems: (Array.isArray(prev.draggableItems) ? prev.draggableItems : []).filter(item => !conflictingItems.includes(item))
                        };
                    }
                    return prev;
                });
            }, 50);
        }
    };

    const handlePartDeselect = (partType: 'hat') => {
      if (!activeCharId) return;
      if (partType === 'hat') {
          setConfig(prev => ({
              ...prev,
              draggableItems: (Array.isArray(prev.draggableItems) ? prev.draggableItems : []).filter(item => item.type !== 'hat' || item.linkedCharId !== activeCharId)
          }));
          return;
      }
    };
    
    const handleRandomizeOutfit = () => {
        if (!activeCharId) return;
        
        const availableShirt = getAvailableParts(legoParts.shirt);
        const availablePants = getAvailableParts(legoParts.pants);

        const getRandomItem = (all: LegoPart[]) => { const list = all.filter(p => !isPartOutOfStock(p)); return list.length > 0 ? list[Math.floor(Math.random() * list.length)] : undefined; };
        
        const getRandomColor = (colors: OutfitColor[] | undefined) => {
            if (!colors) return undefined;
            const availableColors = colors.filter(c => c.stock === undefined || c.stock > 0);
            return availableColors.length > 0 ? availableColors[Math.floor(Math.random() * availableColors.length)] : undefined;
        };

        const randomShirt = getRandomItem(availableShirt);
        const randomPants = getRandomItem(availablePants);

        setConfig(prev => ({
            ...prev,
            characters: prev.characters.map(c => {
                if (c.id === activeCharId) {
                    const newChar: LegoCharacterConfig = { ...c };
                    
                    newChar.shirt = randomShirt || c.shirt;
                    newChar.pants = randomPants || c.pants;
                    newChar.set = undefined;

                    const shirtColors = getPartColors(newChar.shirt);
                    const pantsColors = getPartColors(newChar.pants);

                    newChar.selectedShirtColor = getRandomColor(shirtColors) || shirtColors?.[0];
                    newChar.selectedPantsColor = getRandomColor(pantsColors) || pantsColors?.[0];

                    return newChar;
                }
                return c;
            })
        }));
    };
    
    const partTypes: { key: 'hair' | 'face' | 'shirt' | 'pants' | 'set' | 'hat', label: string }[] = [
        { key: 'hair', label: t('studio.hair') },
        { key: 'face', label: t('studio.face') },
        { key: 'shirt', label: t('studio.shirt') },
        { key: 'pants', label: t('studio.pants') },
        { key: 'set', label: t('studio.set') },
        { key: 'hat', label: t('studio.hat') },
    ];

    const currentPartList = useMemo(() => {
        let list = getAvailableParts(legoParts[activePartType] || []);
        
        // Filter by product line compatibility
        const currentLine = config.productLine || 'lego';
        list = list.filter(p => {
            if (!p.supportedProductLines || p.supportedProductLines.length === 0) return true;
            return p.supportedProductLines.includes(currentLine);
        });

        return sortParts(list, sortMode, hotPartIds);
    }, [legoParts, activePartType, sortMode, hotPartIds, config.frameId, config.productLine]);

    const uniqueAccessoryCategories = useMemo(() => {
        const cats = new Set<string>();
        legoParts.accessory.forEach(p => {
            if (p.category) cats.add(p.category);
        });
        return [t('studio.all'), ...Array.from(cats).sort()];
    }, [legoParts.accessory, t]);

    const filteredAccessories = useMemo(() => {
        let list = (legoParts.accessory || []);
        
        // Filter by product line compatibility
        const currentLine = config.productLine || 'lego';
        list = list.filter(p => {
            if (!p.supportedProductLines || p.supportedProductLines.length === 0) return true;
            return p.supportedProductLines.includes(currentLine);
        });

        if (accessoryCategory !== t('studio.all')) {
            list = list.filter(p => p.category === accessoryCategory);
        }

        if (accessorySearch.trim()) {
            const query = accessorySearch.toLowerCase().trim();
            list = list.filter(p => p.name.toLowerCase().includes(query));
        }

        return sortParts(list, accessorySortMode === 'hot_trend' ? 'default' : accessorySortMode as any, hotPartIds);
    }, [legoParts.accessory, accessorySortMode, accessoryCategory, accessorySearch, hotPartIds, config.frameId, config.productLine]);

    const availablePets = useMemo(() => {
        let list = (legoParts.pet || []);

        // Filter by product line compatibility
        const currentLine = config.productLine || 'lego';
        list = list.filter(p => {
            if (!p.supportedProductLines || p.supportedProductLines.length === 0) return true;
            return p.supportedProductLines.includes(currentLine);
        });

        if (accessorySearch.trim()) {
            const query = accessorySearch.toLowerCase().trim();
            list = list.filter(p => p.name.toLowerCase().includes(query));
        }
        return sortParts(list, accessorySortMode === 'hot_trend' ? 'default' : accessorySortMode as any, hotPartIds);
    }, [legoParts.pet, hotPartIds, accessorySortMode, accessorySearch, config.frameId, config.productLine]);

    const [showPrintExample, setShowPrintExample] = useState<string | null>(null);
    const [showAllParts, setShowAllParts] = useState(false);
    const [showAllAccessories, setShowAllAccessories] = useState(false);
    const [showAllPets, setShowAllPets] = useState(false);

    const onSelectPart = useStableHandler(handlePartSelect);
    const onAddItem = useStableHandler(addDraggableItem);

    const colorField = activePartType in COLOR_FIELD ? COLOR_FIELD[activePartType as keyof typeof COLOR_FIELD] : null;
    const activePartColors = colorField ? getPartColors(activeCharacter?.[activePartType as keyof typeof COLOR_FIELD]) : [];

    const renderShowAll = (total: number, isOpen: boolean, open: () => void) => !isOpen && total > PREVIEW_COUNT && (
        <button type="button" onClick={open} className="mt-3 w-full py-2.5 rounded-xl border border-gray-300 bg-white shadow-sm text-sm font-bold text-gray-700 hover:border-luvin-pink">
            {t('studio.view_all')} ({total})
        </button>
    );

    return (
        <div className="space-y-3 text-left">
            {/* Modal for Print Examples */}
            {showPrintExample && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in" onClick={() => setShowPrintExample(null)}>
                    <div className="bg-white rounded-3xl overflow-hidden shadow-2xl max-w-sm w-full animate-scale-in" onClick={e => e.stopPropagation()}>
                        <div className="relative aspect-[4/3]">
                            <img 
                                src={showPrintExample === 'standard' 
                                    ? (storeConfig?.standardPrintImageUrl || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600&q=80') 
                                    : (storeConfig?.premiumPrintImageUrl || 'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?w=600&q=80')
                                } 
                                className="w-full h-full object-cover" 
                                alt="Print Example" 
                            />
                            <button 
                                onClick={() => setShowPrintExample(null)}
                                className="absolute top-4 right-4 bg-white/20 hover:bg-white/40 backdrop-blur-md text-white rounded-full p-2 transition-colors"
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                            </button>
                        </div>
                        <div className="p-6">
                            <h3 className="text-lg font-black text-gray-900 uppercase tracking-tight mb-2">
                                {showPrintExample === 'standard' ? (t('studio.standard_print') || 'In thường') : (t('studio.premium_print') || 'In cao cấp')}
                            </h3>
                            <p className="text-sm text-gray-500 leading-relaxed">
                                {showPrintExample === 'standard' 
                                    ? (t('studio.standard_print_desc') || 'Độ chi tiết tương đối, in bề mặt áo quần (không bao gồm cánh tay), phù hợp các thiết kế đơn giản. Thời gian hoàn thiện nhanh hơn.') 
                                    : (t('studio.premium_print_desc') || 'In độ phân giải cực cao, mực in chất lượng Nhật Bản, bền màu và sắc nét tới từng chi tiết nhỏ nhất (bao gồm cả cánh tay & phụ kiện).')}
                            </p>
                        </div>
                    </div>
                </div>
            )}

            <div className="p-4 bg-white border border-gray-200 rounded-2xl shadow-sm">
                <div className="flex justify-between items-center mb-3">
                    <h4 className="font-bold text-gray-800 uppercase tracking-tight text-sm sm:text-base">{t('studio.characters')}</h4>
                    {activeCharacter && (
                        <button 
                            onClick={handleRandomizeOutfit}
                            className="text-xs bg-purple-100 text-purple-700 hover:bg-purple-200 px-3 py-2 rounded-full font-bold flex items-center gap-1.5"
                            title={t('studio.randomize_outfit')}
                        >
                            <Shuffle className="w-4 h-4" />
                            {t('studio.random')}
                        </button>
                    )}
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                    {config.characters.map((char, index) => {
                        const isActive = activeCharId === char.id;
                        return (
                            <div key={char.id} className={`flex items-center rounded-xl border-2 text-sm font-bold ${isActive ? 'bg-pink-50 border-luvin-pink text-luvin-rose shadow-sm' : 'bg-white border-gray-200 text-gray-700'}`}>
                                <button onClick={() => { setActiveCharId(char.id); setSelectedItemId(`character-${char.id}`); }} aria-pressed={isActive} className="pl-4 pr-3 py-2.5">
                                    {t('studio.character_index', { index: index + 1 })}
                                </button>
                                {isActive && (
                                    <button onClick={() => handleRemoveChar(char.id)} aria-label={t('studio.remove_char')} title={t('studio.remove_char')} className="pr-2.5 py-2"><span className="w-5 h-5 rounded-full bg-red-500 hover:bg-red-600 text-white text-xs flex items-center justify-center">&times;</span></button>
                                )}
                            </div>
                        );
                    })}
                    <button onClick={handleAddChar} className="bg-green-500 text-white text-sm px-4 py-2.5 rounded-xl font-bold shadow-sm hover:bg-green-600 transition-colors">{t('studio.add_char')} ({formatCurrency(CHARACTER_BASE_PRICE)})</button>
                </div>
            {activeCharacter && (
                <div className="mt-4 pt-3 border-t border-gray-200">
                    <div className="mb-3">
                        <div className="flex flex-nowrap gap-1.5 overflow-x-auto no-scrollbar items-center w-full py-1">
                            {partTypes.map(pt => (
                                <button key={pt.key} onClick={() => { setActivePartType(pt.key); setShowAllParts(false); }} className={`flex-shrink-0 px-3.5 py-2 text-xs rounded-full font-bold transition-colors whitespace-nowrap ${activePartType === pt.key ? 'bg-luvin-pink text-white shadow-sm' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>
                                    {pt.label}
                                </button>
                            ))}
                        </div>
                    </div>
                    {colorField && activePartColors.length > 1 && (
                        <div className="mb-3">
                            <span className="block text-xs text-gray-600 mb-1">{t('studio.color')}{activeCharacter[colorField]?.name ? `: ${activeCharacter[colorField]?.name}` : ''}</span>
                            <ColorSwatches
                                colors={activePartColors}
                                selected={activeCharacter[colorField]}
                                onSelect={color => setConfig(prev => ({ ...prev, characters: prev.characters.map(c => c.id === activeCharacter.id ? { ...c, [colorField]: color } : c) }))}
                            />
                        </div>
                    )}
                     <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                         {activePartType === 'hat' && (
                             <button 
                                onClick={() => handlePartDeselect('hat')} 
                                className="border border-gray-200 rounded-lg p-1.5 flex flex-col items-center justify-center gap-1 transition-all text-center w-full aspect-square bg-gray-50 hover:bg-gray-100 hover:border-gray-300"
                             >
                               <span className="text-xl font-bold text-gray-400">&times;</span>
                               <span className="text-[11px] font-bold text-gray-400 uppercase">{t('studio.none')}</span>
                             </button>
                         )}
                        {isLoadingParts ? (
                            Array.from({ length: 8 }).map((_, i) => <PartSkeleton key={i} />)
                        ) : currentPartList.length > 0 ? (showAllParts ? currentPartList : currentPartList.slice(0, PREVIEW_COUNT)).map((part, index) => {
                            const isSelected = activePartType === 'hat' ? false : activeCharacter[activePartType]?.id === part.id;
                            let effectiveBasePrice = getEffectivePrice(part);
                            let originalBasePrice = part.price;
                            let priceToDisplay = effectiveBasePrice;
                            let originalPriceToDisplay = originalBasePrice;
                            if (isSelected) {
                                let surcharge = 0;
                                if (activePartType === 'shirt') surcharge = (activeCharacter.selectedShirtColor?.price || 0);
                                else if (activePartType === 'set') surcharge = (activeCharacter.selectedSetColor?.price || 0);
                                else if (activePartType === 'pants') surcharge = (activeCharacter.selectedPantsColor?.price || 0);
                                else if (activePartType === 'hair') surcharge = (activeCharacter.selectedHairColor?.price || 0);
                                priceToDisplay += surcharge;
                                originalPriceToDisplay += surcharge;
                            }
                            return (
                                <PartButton 
                                    key={part.id} 
                                    part={part}
                                    isSelected={isSelected}
                                    onSelect={onSelectPart}
                                    priceToDisplay={priceToDisplay}
                                    originalPrice={originalPriceToDisplay}
                                    priority={index < 8} 
                                    disableTransition={['shirt', 'pants', 'set'].includes(activePartType)}
                                />
                            );
                        }) : (
                            <div className="col-span-4 text-center text-sm text-gray-400 py-4">
                                {legoParts[activePartType].length > 0 ? t('studio.out_of_stock_parts') : t('studio.loading_parts')}
                            </div>
                        )}
                    </div>
                    {renderShowAll(currentPartList.length, showAllParts, () => setShowAllParts(true))}
                </div>
            )}
            </div>

            {activeCharacter && (
                  <div className="p-4 bg-white border border-gray-200 rounded-2xl shadow-sm space-y-3">
                    <div className="flex justify-between items-center">
                        <h4 className="font-bold text-gray-800 uppercase tracking-tight text-sm sm:text-base">{t('studio.custom_print')}</h4>
                        <span className="text-xs text-gray-600">7-10 {t('common.days')}</span>
                    </div>
                    
                    <div className="grid grid-cols-3 gap-2">
                        {[
                            { id: 'none', label: t('studio.none') || 'Không chọn', price: 0 },
                            { id: 'standard', label: t('studio.standard_print') || 'In thường', price: storeConfig?.customPrintStandardPrice ?? 100000 },
                            { id: 'premium', label: t('studio.premium_print') || 'In cao cấp', price: storeConfig?.customPrintPremiumPrice ?? 300000 }
                        ].filter(opt => opt.id !== 'standard' || !storeConfig?.standardPrintOutOfStock).map(opt => (
                            <div key={opt.id} className="relative group">
                                <button
                                    onClick={() => {
                                        setConfig(prev => ({
                                            ...prev,
                                            characters: prev.characters.map(c => 
                                                c.id === activeCharacter.id ? { ...c, customPrintOption: opt.id as any, customPrintPrice: opt.price } : c
                                            )
                                        }));
                                    }}
                                    className={`w-full flex flex-col items-center justify-center py-3 px-1 rounded-xl border-2 transition-all ${
                                        (activeCharacter.customPrintOption || 'none') === opt.id 
                                            ? 'border-luvin-pink bg-pink-50' 
                                            : 'border-gray-200 hover:border-gray-400'
                                    }`}
                                >
                                    <span className={`text-xs font-semibold mb-1 text-center leading-tight text-gray-900`}>{opt.label}</span>
                                    <span className={`text-xs text-gray-600`}>{opt.price === 0 ? '0 ₫' : formatCurrency(opt.price)}</span>
                                </button>
                                
                            </div>
                        ))}
                    </div>
                    
                    <p className="text-xs text-gray-600 leading-relaxed">{t('studio.custom_print_tip')}</p>
                    <div className="flex items-center gap-4 text-xs font-semibold text-gray-800">
                        {!storeConfig?.standardPrintOutOfStock && <button type="button" onClick={() => setShowPrintExample('standard')} className="underline underline-offset-4 py-1">{t('studio.see_sample')} {t('studio.standard_print').toLowerCase()}</button>}
                        <button type="button" onClick={() => setShowPrintExample('premium')} className="underline underline-offset-4 py-1">{t('studio.see_sample')} {t('studio.premium_print').toLowerCase()}</button>
                    </div>
                  </div>
            )}

            <div className="p-4 bg-white border border-gray-200 rounded-2xl shadow-sm">
                <div className="flex flex-col gap-3 mb-3">
                    <h4 className="font-bold text-gray-800 uppercase tracking-tight text-sm sm:text-base">{t('studio.add_accessories_charms')}</h4>
                    
                    {/* Search bar for accessories */}
                    <div className="relative group">
                        <input 
                            type="text" 
                            placeholder={t('studio.search_charms_placeholder')} 
                            value={accessorySearch}
                            onChange={(e) => setAccessorySearch(e.target.value)}
                            className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-base outline-none focus:border-luvin-pink transition-all"
                        />
                        <svg className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 group-focus-within:text-luvin-pink transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                        {accessorySearch && (
                            <button 
                                onClick={() => setAccessorySearch('')}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                            >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                            </button>
                        )}
                    </div>

                    <div className="flex flex-col gap-3">
                        <div className="flex gap-2 overflow-x-auto no-scrollbar w-full py-1">
                            {uniqueAccessoryCategories.map(cat => (
                                <button
                                    key={cat}
                                    onClick={() => setAccessoryCategory(cat)}
                                    className={`flex-shrink-0 px-3.5 py-2 rounded-full text-xs font-bold transition-colors ${
                                        accessoryCategory === cat 
                                            ? 'bg-luvin-pink text-white shadow-sm' 
                                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                    }`}
                                >
                                    {cat}
                                </button>
                            ))}
                        </div>
                        <div className="w-full">
                            <select 
                                value={accessorySortMode} 
                                onChange={(e: any) => setAccessorySortMode(e.target.value)}
                                className="w-full p-2.5 border border-gray-200 rounded-xl text-xs font-bold bg-white focus:ring-1 focus:ring-gray-900 outline-none appearance-none pr-8 relative"
                                style={{backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='currentColor'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'%3E%3C/path%3E%3C/svg%3E")`, backgroundRepeat: 'no-repeat', backgroundPosition: 'right 0.5rem center', backgroundSize: '1.2em' }}
                            >
                                <option value="default">{t('studio.sort_default')}</option>
                                <option value="price_asc">{t('studio.sort_price_asc')}</option>
                                <option value="price_desc">{t('studio.sort_price_desc')}</option>
                            </select>
                        </div>
                    </div>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {isLoadingParts ? (
                        Array.from({ length: 8 }).map((_, i) => <PartSkeleton key={i} />)
                    ) : filteredAccessories.length > 0 ? (showAllAccessories || accessorySearch.trim() ? filteredAccessories : filteredAccessories.slice(0, PREVIEW_COUNT)).map((part, index) => (
                        <PartButton 
                            key={part.id} 
                            part={part} 
                            isSelected={false} 
                            onSelect={onAddItem} 
                            priceToDisplay={getEffectivePrice(part) + (part.colors?.[0]?.price || 0)} 
                            originalPrice={part.price + (part.colors?.[0]?.price || 0)}
                            isHot={hotPartIds.includes(part.id)}
                            priority={index < 4 || hotPartIds.includes(part.id)} 
                        />
                    )) : (
                        <div className="col-span-4 text-center py-10 border-2 border-dashed border-gray-100 rounded-xl">
                            <p className="text-sm text-gray-600">{t('studio.no_accessories_found')}</p>
                        </div>
                    )}
                </div>
                {renderShowAll(filteredAccessories.length, showAllAccessories || !!accessorySearch.trim(), () => setShowAllAccessories(true))}

                {availablePets.length > 0 && accessoryCategory === t('studio.all') && (
                    <div className="mt-4 border-t border-gray-200 pt-4">
                        <h4 className="font-bold text-gray-800 uppercase tracking-tight text-sm sm:text-base mb-3">{t('studio.add_pets')}</h4>
                        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                            {(showAllPets || accessorySearch.trim() ? availablePets : availablePets.slice(0, PREVIEW_COUNT)).map((part, index) => (
                                <PartButton 
                                    key={part.id} 
                                    part={part} 
                                    isSelected={false} 
                                    onSelect={onAddItem} 
                                    priceToDisplay={getEffectivePrice(part) + (part.colors?.[0]?.price || 0)} 
                                    originalPrice={part.price + (part.colors?.[0]?.price || 0)}
                                    isHot={hotPartIds.includes(part.id)}
                                    priority={index < 4 || hotPartIds.includes(part.id)}
                                />
                            ))}
                        </div>
                        {renderShowAll(availablePets.length, showAllPets || !!accessorySearch.trim(), () => setShowAllPets(true))}
                    </div>
                )}
            </div>
        </div>
    );
};
