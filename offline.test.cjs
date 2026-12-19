const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const dir='docs/'
const worker=fs.readFileSync(dir+'sw.js','utf8')
const files=fs.readdirSync(dir).filter(x=>!x.startsWith('.')&&x!=='sw.js')
const store=new Map([['other-app',new Map()]])
function boot(scope,missing){
 const events={}
 const self={registration:{scope},clients:{async claim(){}},addEventListener:(name,f)=>events[name]=f}
 const caches={
  keys:async()=>[...store.keys()],
  delete:async k=>store.delete(k),
  async open(name){
   if(!store.has(name))store.set(name,new Map())
   const map=store.get(name)
   return {
    async addAll(requests){
     const entries=requests.map(r=>{
      assert(r.url.startsWith(scope))
      const file=r.url.slice(scope.length)||'index.html'
      if(file===missing)throw Error('Missing asset')
      return [r.url,fs.readFileSync(dir+file)]
     })
     for(const [url,data] of entries)map.set(url,data)
    },
    match:async key=>map.get(key)
   }
  }
 }
 vm.runInNewContext(worker,{URL,Request,self,caches,fetch:async()=>{throw Error('offline')}})
 const run=name=>new Promise((resolve,reject)=>events[name]({waitUntil:p=>p.then(resolve,reject)}))
 function get(path,mode='cors',method='GET'){
  let result
  const request={url:new URL(path,scope).href,method,mode,headers:new Headers()}
  events.fetch({request,respondWith:r=>result=r})
  return result
 }
 return {get,run}
}
async function test(){
 const scope='https://chaliapine.github.io/huz/'
 const local=boot('http://localhost:7777/')
 const app=boot(scope)
 await local.run('install')
 await local.run('activate')
 store.set('huz-offline:/huz/:old',new Map())
 const failed=boot(scope,'cards.json')
 await assert.rejects(failed.run('install'),/Missing asset/)
 assert(store.has('huz-offline:/huz/:old'))
 await app.run('install')
 await app.run('activate')
 assert(!store.has('huz-offline:/huz/:old'))
 assert(store.has('other-app'))
 for(const {get} of [app,local]){
  for(const path of ['./','index.html','./?source=home','index.html?v=1']){
   assert.deepEqual(await get(path,'navigate'),fs.readFileSync(dir+'index.html'))
  }
  for(const file of files.filter(x=>x!=='index.html')){
   assert.deepEqual(await get(file),fs.readFileSync(dir+file),file)
  }
  assert.equal(get('https://example.net/example.pdf','navigate'),undefined)
  assert.equal(get('other.html','navigate'),undefined)
  assert.equal(get('app.js','cors','POST'),undefined)
 }
 assert.equal(app.get('/other/app.js'),undefined)
 console.log('Offline cache, full deck, root and /huz/ launches, isolation and failed install OK')
}
test().catch(error=>{console.error(error);process.exitCode=1})
