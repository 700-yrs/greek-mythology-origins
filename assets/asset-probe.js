(function(g){
const cache=new Map(), revisions=new Map();
const development=/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)||location.hostname.endsWith('.trycloudflare.com');
const session=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);let seq=0;
function url(path){const u=new URL(path,document.baseURI);if(development||revisions.has(u.href))u.searchParams.set('_asset',revisions.get(u.href)||session);return u.href;}
async function probe(path,fresh=false){const key=new URL(path,document.baseURI).href;if(!fresh&&cache.has(key))return cache.get(key);if(fresh){cache.delete(key);revisions.set(key,session+'-'+(++seq));}const request=url(path);let result;const c=new AbortController(),timer=setTimeout(()=>c.abort(),10000);try{const r=await fetch(request,{method:'HEAD',cache:'no-store',signal:c.signal});const type=r.headers.get('content-type')||'';result={state:r.status===404||r.status===410?'missing':r.ok&&!type.includes('text/html')?'ready':'unknown',bytes:r.headers.get('content-length')};}catch{result={state:'unknown'}}finally{clearTimeout(timer)}if(request===url(path)&&result.state!=='unknown')cache.set(key,result);return result;}
g.GreekAssets={probe,url};})(window);
