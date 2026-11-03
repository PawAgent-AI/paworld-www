const {test} = require('node:test');
const assert = require('node:assert/strict');
const a = require('../assets/attribution.js');
function memory() { const values = {}; return {getItem:k=>values[k],setItem:(k,v)=>values[k]=v}; }
test('organic landing survives internal navigation and expires after inactivity', () => {
 const storage=memory();
 const first=a.acquire('https://www.getpaworld.com/blog/identify-dog-breed-from-photo.html','https://www.google.com/',storage,100);
 const next=a.acquire('https://www.getpaworld.com/','https://www.getpaworld.com/blog/identify-dog-breed-from-photo.html',storage,200);
 assert.equal(next.source,'google'); assert.equal(next.medium,'organic'); assert.equal(next.landing_page,first.landing_page);
 assert.equal(a.acquire('https://www.getpaworld.com/','',storage,2000000).source,'direct');
});
test('campaign survives CTA and Android keeps decoded install referrer', () => {
 const touch=a.acquire('https://www.getpaworld.com/?utm_source=newsletter&utm_medium=email&utm_campaign=november','',memory(),0);
 const link=new URL(a.decorate('https://play.google.com/store/apps/details?id=com.getpaworld.app','google_play',touch,'/','download'));
 const ref=new URLSearchParams(link.searchParams.get('referrer'));
 assert.equal(ref.get('utm_source'),'newsletter'); assert.equal(ref.get('utm_campaign'),'november');assert.equal(ref.get('utm_content'),'home:download');
});
test('Apple gets official provider and stable landing campaign, without UTM', () => {
 const touch={source:'google',medium:'organic',campaign:'dog_breed',landing_page:'/blog/identify-dog-breed-from-photo.html'};
 const link=new URL(a.decorate('https://apps.apple.com/us/app/paworld/id6762235775?utm_source=website','app_store',touch,'/','download'));
 assert.equal(link.searchParams.get('pt'),'128778562');assert.equal(link.searchParams.get('ct'),'seo_dog_breed');assert.equal(link.searchParams.has('utm_source'),false);
 for(const path of ['/blog/how-to-tell-if-your-cat-likes-you.html','/blog/how-to-tell-if-your-cat-likes-your-dog.html']) {
  touch.landing_page=path; assert.ok(new URL(a.decorate(link.href,'app_store',touch,'/','download')).searchParams.get('ct').length<=30);
 }
});
test('blocked storage and malformed referrer do not break downloads; no arbitrary query forwarding', () => {
 const touch=a.acquire('https://www.getpaworld.com/?email=private@example.com&utm_source=private@example.com','invalid',undefined,0);
 assert.equal(touch.source,'direct');assert.equal(touch.landing_page,'/');
 const link=a.decorate('https://app.getpaworld.com/?utm_source=website&utm_campaign=launch','web',touch,'/','download');
 assert.equal(new URL(link).searchParams.get('utm_source'),'direct');
 assert.equal(new URL(link).searchParams.has('email'),false);
});
test('click handler separates store clicks from web opens and keeps original landing', () => {
 const vm=require('node:vm'), fs=require('node:fs');
 let listener;
 const attrs={'data-download':'google_play','data-location':'article_intro'};
 const anchor={href:'https://play.google.com/store/apps/details?id=com.getpaworld.app', getAttribute:k=>attrs[k],hasAttribute:k=>k in attrs};
 const window={PaworldAttribution:a,sessionStorage:memory(),requestIdleCallback:()=>{}};
 const context={window,location:new URL('https://www.getpaworld.com/blog/identify-dog-breed-from-photo.html'),document:{referrer:'https://www.google.com/',querySelectorAll:()=>[anchor],addEventListener:(_,fn)=>listener=fn},requestIdleCallback:()=>{},Date};
 vm.runInNewContext(fs.readFileSync(require.resolve('../assets/analytics.js'),'utf8'),context);
 listener({target:{closest:()=>anchor}});
 const events=window.dataLayer.map(x=>Array.from(x)).filter(x=>x[0]==='event');
 assert.deepEqual(Array.from(events,e=>e[1]),['app_download','store_click']);
 assert.equal(events[1][2].acquisition_source,'google');
 assert.equal(events[1][2].landing_page,'/blog/identify-dog-breed-from-photo.html');
 assert.ok(!events.some(e=>e[1]==='purchase'||e[1]==='first_open'));
 attrs['data-download']='web';anchor.href='https://app.getpaworld.com/';
 listener({target:{closest:()=>anchor}});
 assert.equal(Array.from(window.dataLayer.at(-1))[1],'web_app_click');
});

test('Apple separates campaigns sharing the same landing page', () => {
 const touch={source:'newsletter',medium:'email',campaign:'november',landing_page:'/'};
 const href='https://apps.apple.com/app/paworld/id6762235775';
 const first=new URL(a.decorate(href,'app_store',touch,'/','download')).searchParams.get('ct');
 touch.campaign='december';
 const second=new URL(a.decorate(href,'app_store',touch,'/','download')).searchParams.get('ct');
 assert.notEqual(first,second);assert.ok(first.length<=30 && second.length<=30);
});
