import test from 'node:test';
import assert from 'node:assert/strict';
import { calculatePrice } from '../utils/pricing';
import { INITIAL_FRAME_CONFIG, FRAME_OPTIONS } from '../constants';
test('Gallery assembly quote uses current configured surcharge and preserves other price items',()=>{
 const base={...INITIAL_FRAME_CONFIG,frameId:'gallery-1520',productLine:'gallery' as const,characters:[],draggableItems:[],galleryOptions:{assembly:'diy' as const}};
 const cfg={museumSurcharge:100000};
 const diy=calculatePrice(base,{},FRAME_OPTIONS,[],undefined,cfg);
 const complete=calculatePrice({...base,galleryOptions:{assembly:'pre-assembled'}},{},FRAME_OPTIONS,[],undefined,cfg);
 assert.equal(complete.totalPrice-diy.totalPrice,100000);
 const zero=calculatePrice({...base,galleryOptions:{assembly:'pre-assembled'}},{},FRAME_OPTIONS,[],undefined,{museumSurcharge:0});
 assert.equal(zero.totalPrice,diy.totalPrice);
});
