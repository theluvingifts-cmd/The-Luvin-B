import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveProductIdentity,matchesSampleSearch} from '../utils/productIdentity.ts';
const template={id:'tpl_1780624888160',name:'Gallery 1',productLine:'gallery'};
test('retains named Gallery from saved snapshot and does not call it Lego',()=>{
 assert.deepEqual(resolveProductIdentity({frameId:'gallery-1520',templateId:template.id,customFormData:{template_name:'Gallery 1 đặt riêng'}},[template]),{accessory:false,gallery:true,name:'Gallery 1 đặt riêng',code:template.id});
});
test('legacy gallery without snapshot, standalone accessory, and Lego are distinguished',()=>{
 assert.equal(resolveProductIdentity({frameId:'gallery-1520',templateId:template.id},[template]).name,'Gallery 1');
 assert.equal(resolveProductIdentity({frameId:'accessory-only',productLine:'gallery'},[]).gallery,false);
 assert.equal(resolveProductIdentity({frameId:'1520'},[]).gallery,false);
 assert.equal(resolveProductIdentity({frameId:'gallery-1520'},[]).gallery,true);
});
test('find sample by accent insensitive name, exact code or complete link',()=>{
 assert.equal(matchesSampleSearch(template,'gallery 1'),true);
 assert.equal(matchesSampleSearch(template,'https://theluvin.vn/collection/gallery/khac/tpl_1780624888160?ref=123'),true);
 assert.equal(matchesSampleSearch(template,'tpl_1780624888160'),true);
 assert.equal(matchesSampleSearch({id:'tpl_x',name:'Bảo tàng'},'bao tang'),true);
 assert.equal(matchesSampleSearch(template,'Gallery 2'),false);
});
