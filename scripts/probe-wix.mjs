const url = 'https://hifond.wixsite.com/workvigor/product-page/pro-ultimate-polo';
const res = await fetch(url);
const t = await res.text();
const vm = t.match(/<script[^>]*id="wix-viewer-model"[^>]*>([\s\S]*?)<\/script>/);
const model = JSON.parse(vm[1]);
console.log('accessTokensUrl:', model.accessTokensUrl);
console.log('commonConfig:', JSON.stringify(model.commonConfig).slice(0, 300));
console.log('site:', JSON.stringify(model.site).slice(0, 500));
// try fetching tokens
const tokRes = await fetch(model.accessTokensUrl, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({}),
});
console.log('tokens status:', tokRes.status);
const tokBody = await tokRes.text();
console.log('tokens body:', tokBody.slice(0, 800));
