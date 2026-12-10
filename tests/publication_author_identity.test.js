const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {test}=require('node:test');
const identity=require('../assets/js/publication-author-identity.js');
const root=path.resolve(__dirname,'..');

const authors=[
  {id:'wei-hao-chiu',name:'Chiu, Wei-Hao',displayName:'Wei-Hao Chiu',nameZh:'邱偉豪',aliases:['Wei-Hao Chiu'],status:'verified'},
  {id:'kun-mu-lee',name:'Lee, Kun-Mu',displayName:'Kun-Mu Lee',nameZh:'李坤穆',aliases:['Kun-Mu Lee'],status:'verified'},
  {id:'chu-wei-chen',name:'Chu, Wei-Chen',displayName:'Wei-Chen Chu',nameZh:'祝維呈',aliases:['Wei-Chen Chu'],status:'pending'},
  {id:'another',name:'另一位作者',status:'pending'}
];
const directory=identity.createDirectory(authors);
const pub=(id,names)=>({id,title:id,year:2026,authors:names});

test('Unicode normalization keeps different Chinese authors distinct',()=>{
  assert.equal(identity.normalizeName('Chíu, Wei-Hao'),'chiuweihao');
  assert.equal(identity.normalizeName('李坤穆'),'李坤穆');
  assert.notEqual(identity.normalizeName('李坤穆'),identity.normalizeName('祝維呈'));
  assert.equal(identity.createDirectory([{id:'empty',name:''}]).byName.size,0);
});

test('aliases and Chinese names produce one canonical node and one paper per author',()=>{
  const pubs=[pub('one',['Chiu, Wei-Hao','Lee, Kun-Mu','Chu, Wei-Chen']),pub('two',['邱偉豪','李坤穆','祝維呈']),pub('three',['Wei-Hao Chiu','李坤穆','Kun-Mu Lee'])];
  const {nodeMap,edgeMap}=identity.collaborationGraph(pubs,directory);
  assert.equal(nodeMap.size,3);
  assert.equal(nodeMap.get('kun-mu-lee').papers,3);
  assert.equal(edgeMap.get(['wei-hao-chiu','kun-mu-lee'].sort().join('\0')).count,3);
  assert.equal(nodeMap.get('chu-wei-chen').name,'Wei-Chen Chu');
  assert.ok(nodeMap.get('chu-wei-chen').searchNames.has('祝維呈'));
});

test('Pending uses directory status and id, with distinct unsynchronized Chinese authors',()=>{
  const pubs=[pub('one',['祝維呈','另一位作者','李坤穆','未收錄甲','未收錄乙']),pub('two',['Chu, Wei-Chen','祝維呈'])];
  const pending=identity.pendingAuthors(pubs,directory);
  assert.deepEqual(pending.map(row=>row.id),['chu-wei-chen','another','unsynced-未收錄甲','unsynced-未收錄乙']);
  assert.equal(pending[0].publications.size,2);
  assert.equal(pending[0].name,'Wei-Chen Chu');
});

test('explicit authorship references resolve ambiguous names without merging namesakes',()=>{
  const ambiguous=identity.createDirectory([{id:'one',name:'Same Name'},{id:'two',name:'Same Name'}]);
  const publication=pub('one',['Same Name']);
  assert.equal(identity.publicationAuthors(publication,ambiguous)[0].author,null);
  publication.authorships=[{name:'Same Name',authorId:'one'}];
  assert.equal(identity.publicationAuthors(publication,ambiguous)[0].id,'one');
  publication.authorships=[{name:'Different Person',authorId:'one'}];
  assert.equal(identity.publicationAuthors(publication,ambiguous)[0].author,null);
});

test('direct network counts only papers containing the owner; full network keeps other pairs',()=>{
  const pubs=[pub('owner',['邱偉豪','李坤穆']),pub('others',['李坤穆','祝維呈'])];
  const direct=identity.collaborationGraph(pubs,directory);
  assert.equal(direct.edgeMap.size,1);
  assert.equal([...direct.edgeMap.values()][0].count,1);
  const full=identity.collaborationGraph(pubs,directory,{mode:'full'});
  assert.equal(full.edgeMap.size,2);
  assert.ok([...full.edgeMap.values()].every(edge=>edge.source!==edge.target));
});

test('the insights page loads its identity module and every inline script parses',()=>{
  const page=fs.readFileSync(path.join(root,'publication-insights-4d8c7a.html'),'utf8');
  assert.ok(page.indexOf('src="assets/js/publication-author-identity.js')<page.indexOf('window.PublicationAuthors.normalizeName'));
  for(const match of page.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)){
    if(!match[1].includes('application/ld+json')&&!match[1].includes('src='))new vm.Script(match[2]);
  }
});
