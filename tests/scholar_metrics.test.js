const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {test}=require('node:test');

const root=path.resolve(__dirname,'..');
const app=fs.readFileSync(path.join(root,'assets/js/app.js'),'utf8');
const history=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','google_scholar_2026-12-07.json'),'utf8'));
const snapshot={
  citations:history.totalCitations,hIndex:history.hIndex,i10Index:history.i10Index,
  profileId:history.profileId,profileUrl:history.profileUrl,source:history.source,
  lastSuccessfulUpdate:history.lastSuccessfulUpdate
};

function display(data=snapshot){
  const nodes=Object.fromEntries(['citations','h','i10','updated'].map(key=>[key,{textContent:'previous'}]));
  const datasets={scholar_metrics:data};
  const context=vm.createContext({
    URL,console,location:new URL('https://example.test/'),
    window:{location:new URL('https://example.test/'),addEventListener(){},setTimeout(){},clearTimeout(){}},
    document:{
      baseURI:'https://example.test/',currentScript:{src:'https://example.test/assets/js/app.js'},readyState:'loading',
      createElement(){return {};},head:{appendChild(){}},addEventListener(){},querySelector(){return null;},
      querySelectorAll(selector){
        const key=selector.match(/^\[data-scholar-(citations|h|i10|updated)\]$/)?.[1];
        return key?[nodes[key]]:[];
      }
    },
    fetch:async url=>({ok:true,json:async()=>datasets[path.basename(new URL(url).pathname,'.json')]||{}}),
    requestAnimationFrame(){}
  });
  vm.runInContext(app,context,{filename:'app.js'});
  const values=()=>Object.fromEntries(Object.entries(nodes).map(([key,node])=>[key,String(node.textContent)]));
  return {context,values};
}

test('homepage metrics and footer date use the same verified December 7 snapshot',async()=>{
  const view=display();
  await view.context.initMeta();
  assert.deepEqual(view.values(),{citations:'1,246',h:'16',i10:'25',updated:'7 December 2026'});
});

test('an incomplete JSON response leaves the entire previously rendered group intact',()=>{
  const view=display();
  assert.equal(view.context.applyScholarMetrics(snapshot),true);
  const previous=view.values();
  for(const key of ['citations','hIndex','i10Index','lastSuccessfulUpdate']){
    const partial={...snapshot};delete partial[key];
    assert.equal(view.context.applyScholarMetrics(partial),false,key);
    assert.deepEqual(view.values(),previous,key);
  }
});

test('older or conflicting snapshots cannot roll back numbers or their date',()=>{
  const view=display();
  view.context.applyScholarMetrics(snapshot);
  const previous=view.values();
  assert.equal(view.context.applyScholarMetrics({...snapshot,citations:2000,lastSuccessfulUpdate:'2026-12-06T14:35:16Z'}),false);
  assert.equal(view.context.applyScholarMetrics({...snapshot,hIndex:17}),false);
  assert.deepEqual(view.values(),previous);
});

test('wrong profile identity and OpenAlex data cannot replace Scholar metrics',()=>{
  const view=display();view.context.applyScholarMetrics(snapshot);
  const previous=view.values();
  for(const change of [
    {profileId:'wrong-author'},
    {profileUrl:'https://scholar.google.com/citations?user=wrong-author'},
    {profileUrl:'https://example.test/citations?user=ZYbNQb8AAAAJ'},
    {source:'OpenAlex'}
  ]){
    assert.equal(view.context.applyScholarMetrics({...snapshot,...change}),false);
    assert.deepEqual(view.values(),previous);
  }
});

test('invalid dates and metric types cannot create a mixed display',()=>{
  const view=display();view.context.applyScholarMetrics(snapshot);
  const previous=view.values();
  for(const change of [
    {citations:-1},{hIndex:16.5},{i10Index:null},{citations:'1246'},
    {lastSuccessfulUpdate:'invalid'},{lastSuccessfulUpdate:'2026-12-07T14:35:16'}
  ]){
    assert.equal(view.context.applyScholarMetrics({...snapshot,...change}),false);
    assert.deepEqual(view.values(),previous);
  }
});

test('a later complete snapshot replaces all four display fields',()=>{
  const view=display();view.context.applyScholarMetrics(snapshot);
  assert.equal(view.context.applyScholarMetrics({...snapshot,citations:1250,hIndex:17,i10Index:26,lastSuccessfulUpdate:'2026-12-08T14:35:16Z'}),true);
  assert.deepEqual(view.values(),{citations:'1,250',h:'17',i10:'26',updated:'8 December 2026'});
});

test('an impossible calendar date is rejected before the first render',()=>{
  const view=display();
  assert.equal(view.context.applyScholarMetrics({...snapshot,lastSuccessfulUpdate:'2026-02-30T14:35:16Z'}),false);
  assert.deepEqual(view.values(),{citations:'previous',h:'previous',i10:'previous',updated:'previous'});
});
