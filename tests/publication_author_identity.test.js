const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {test}=require('node:test');
const identity=require('../assets/js/publication-author-identity.js');
const listing=require('../assets/js/author-list.js');
const root=path.resolve(__dirname,'..');

const authors=[
  {id:'wei-hao-chiu',name:'Chiu, Wei-Hao',displayName:'Wei-Hao Chiu',nameZh:'邱偉豪',aliases:['Wei-Hao Chiu'],status:'verified'},
  {id:'kun-mu-lee',name:'Lee, Kun-Mu',displayName:'Kun-Mu Lee',nameZh:'李坤穆',aliases:['Kun-Mu Lee'],status:'verified'},
  {id:'chu-wei-chen',name:'Chu, Wei-Chen',displayName:'Wei-Chen Chu',nameZh:'祝維呈',aliases:['Wei-Chen Chu'],status:'pending'},
  {id:'another',name:'另一位作者',status:'pending'}
];
const directory=identity.createDirectory(authors);
const pub=(id,names)=>({id,title:id,year:2026,authors:names});

function loadAuthorCards(){
  const context=vm.createContext({
    URL,window:{PublicationAuthors:identity},
    document:{baseURI:'https://example.test/',readyState:'loading',addEventListener(){}}
  });
  vm.runInContext(fs.readFileSync(path.join(root,'assets/js/app.js'),'utf8'),context);
  return context;
}

test('a single new link enables the author card without empty buttons',()=>{
  const {window:{AuthorCards},authorCardHtml}=loadAuthorCards();
  for(const [key,label] of Object.entries({researchGate:'ResearchGate',cguPure:'CGU Pure',grbProjects:'GRB Projects'})){
    const author={name:'Sample',links:{linkedin:'',[key]:'https://example.test/?a=1&b=2'}};
    AuthorCards.build([author]);
    assert.match(AuthorCards.render(author.name),/class="author-trigger/);
    const card=authorCardHtml(author);
    assert.equal(card.match(/<a /g).length,1);
    assert.ok(card.includes('href="https://example.test/?a=1&amp;b=2" target="_blank" rel="noopener noreferrer"'));
    assert.ok(card.includes('>'+label+' ↗</a>'));
    assert.equal(card.includes('same name'),key==='grbProjects');
  }
  assert.equal(AuthorCards.has({links:{researchGate:''},affiliations:[]}),false);
  assert.doesNotMatch(authorCardHtml({name:'Sample',affiliation:'One'}),/author-popover-links/);
});

test('profile buttons keep their order and the ORCID fallback',()=>{
  const {authorCardHtml}=loadAuthorCards();
  const keys=['institution','linkedin','webOfScience','personalWebsite','googleScholar','scopus','openAlex','grbProjects','cguPure','researchGate'];
  const links=Object.fromEntries(keys.map(key=>[key,'https://example.test/'+key]));
  const html=authorCardHtml({orcid:'example',links});
  assert.ok(html.includes('href="https://orcid.org/example"'));
  assert.deepEqual([...html.matchAll(/>([^<>]+) ↗<\/a>/g)].map(m=>m[1]),[
    'ORCID','Google Scholar','ResearchGate','OpenAlex','Scopus','Web of Science',
    'LinkedIn','GRB Projects','CGU Pure','Institution','Personal website'
  ]);
});

test('affiliation lines use the primary strings or pair each unit with its own translation',()=>{
  const {authorCardHtml}=loadAuthorCards();
  const lines=author=>[...authorCardHtml(author).matchAll(/<p class="author-affiliation"[^>]*>([^<]*)<\/p>/g)].map(m=>m[1]);
  const primary={affiliation:'A & B',affiliationZh:'甲'};
  assert.deepEqual(lines({}),[]);
  assert.deepEqual(lines(primary),['A &amp; B','甲']);
  assert.deepEqual(lines({...primary,affiliations:['One']}),['A &amp; B','甲']);
  assert.deepEqual(lines({affiliations:['One'],affiliationsZh:['甲']}),['One','甲']);
  assert.deepEqual(lines({...primary,affiliations:['A & B','<C>','D'],affiliationsZh:['甲','','丁']}),['A &amp; B','甲','&lt;C&gt;','D','丁']);
  assert.deepEqual(lines({...primary,affiliations:['A','B']}),['A','B']);
});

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

const sharedPapers=[
  {publicationType:'international-journal',authors:['邱偉豪','李坤穆','Lee, Kun-Mu']},
  {publicationType:'chinese-journal',authors:['Wei-Hao Chiu','祝維呈']},
  {publicationType:'conference',authors:['Kun-Mu Lee','Chiu, Wei-Hao','另一位作者']},
  {publicationType:'conference',authors:['Kun-Mu Lee','祝維呈']},
  {publicationType:'thesis',authors:['邱偉豪','李坤穆']},
  {publicationType:'conference',authors:['邱偉豪','李坤穆'],analytics:{excludeFromResearchAnalytics:true}}
];
const patent=(canonicalId,...ids)=>({canonicalId,familyId:'family',inventors:ids.map(personId=>({personId}))});
const sharedPatents=[
  patent('A',identity.ownerId,'kun-mu-lee','kun-mu-lee'),
  patent('B',identity.ownerId,'kun-mu-lee'),
  patent('C','kun-mu-lee','another')
];

test('shared counts require the owner, deduplicate author IDs and keep patent families separate',()=>{
  const counts=identity.collaborationCounts(authors,sharedPapers,sharedPatents);
  assert.deepEqual(counts.get('kun-mu-lee'),{
    total:2,international:1,chinese:0,conference:1,documents:new Set(['A','B']),families:new Set(['family'])
  });
  assert.equal(counts.get('chu-wei-chen').chinese,1);
  assert.equal(counts.get('another').documents.size,0);
  assert.equal(counts.get(identity.ownerId).total,0);
});

test('cards and table use the same counts, with zeroes and no self count',async()=>{
  const {window:{AuthorCards},authorCardHtml}=loadAuthorCards();
  const lee={...authors[1],affiliation:'Department',email:['lee@example.test'],telephone:'123',
    links:{researchGate:'https://example.test/lee'}};
  AuthorCards.build([authors[0],lee,...authors.slice(2)],sharedPapers,sharedPatents);
  const {counts,complete}=await AuthorCards.ready;
  assert.equal(complete,true);
  const row=listing.makeRow(lee,counts.get(lee.id));
  const card=authorCardHtml(lee);
  assert.deepEqual([...card.matchAll(/<dd>(\d+)<\/dd>/g)].map(m=>+m[1]),
    [row.total,row.international,row.chinese,row.conference,row.patents,1]);
  const order=['author-affiliation','author-popover-links','mailto:lee@example.test','Phone: 123',
    'ResearchGate ↗','author-publications','author-contribution'];
  let previous=-1;
  for(const part of order){
    const position=card.indexOf(part);
    assert.ok(position>previous,`Missing or misplaced card content: ${part}`);
    previous=position;
  }
  assert.equal(row.patents,2);
  assert.doesNotMatch(authorCardHtml(authors[0]),/author-publications/);
  assert.match(AuthorCards.render('另一位作者'),/author-trigger/);
  assert.match(authorCardHtml(authors[3]),/<dd>0<\/dd>/);
  assert.doesNotMatch(authorCardHtml(authors[3]),/author-contribution/);
});

test('patent headings identify co-inventors without implying the owner collaborated with himself',()=>{
  const {window:{AuthorCards},authorCardHtml}=loadAuthorCards();
  AuthorCards.build(authors,sharedPapers,sharedPatents);
  for(const author of [authors[0],authors[1]]){
    const card=authorCardHtml(author);
    const heading=author.id===identity.ownerId?'Patents':'Patents co-invented with Wei-Hao Chiu';
    assert.ok(card.includes(`<section class="author-counts author-contribution"><p>${heading}</p>`));
    assert.match(card,/<dt>Documents<\/dt><dd>2<\/dd>/);
    assert.match(card,/<dt>Families<\/dt><dd>1<\/dd>/);
  }
  AuthorCards.build(authors,sharedPapers,null);
  assert.doesNotMatch(authorCardHtml(authors[1]),/author-contribution/);
});

test('missing source data never produces a valid export snapshot or a false zero on a card',async()=>{
  const {window:{AuthorCards},authorCardHtml}=loadAuthorCards();
  AuthorCards.build(authors,null,sharedPatents);
  assert.equal((await AuthorCards.ready).complete,false);
  assert.doesNotMatch(authorCardHtml(authors[1]),/author-publications/);
  assert.match(authorCardHtml(authors[1]),/<dt>Documents<\/dt><dd>2<\/dd>/);
});

test('directory keeps zeroes, translation gaps and quoted UTF-8 CSV fields',()=>{
  const counts=identity.collaborationCounts(authors,[],[]);
  const row=listing.makeRow({...authors[1],affiliations:['A, "Lab"','B'],affiliationsZh:['甲',''],
    email:[{address:'a@example.test'},'b@example.test'],telephone:{display:'(03) 123'},
    links:{researchGate:'https://example.test/lee'}},counts.get('kun-mu-lee'));
  assert.equal(listing.missing(row,'affiliationZh'),true);
  assert.equal(listing.missing(row,'total'),false);
  assert.equal(listing.missing(row,'researchGate'),false);
  assert.ok(listing.compare(11,2,'asc')>0);
  assert.ok(listing.compare('2026-12-15','2025-09-12','desc')<0);
  assert.ok(listing.compare('','2025-09-12','desc')>0);
  const csv=listing.csvText([row,{...row,name:'=1+2'}]);
  assert.ok(csv.startsWith('\uFEFF"作者","中文名"'));
  assert.ok(csv.includes('"A, ""Lab""\nB","甲\n"'));
  assert.ok(csv.includes('"a@example.test\nb@example.test","(03) 123"'));
  assert.ok(csv.includes('"https://example.test/lee"'));
  assert.ok(csv.includes('\r\n"\'=1+2"'));
});

test('directory is available from the existing admin navigation only',()=>{
  const page='author-list-4d8c7a.html';
  const read=name=>fs.readFileSync(path.join(root,name),'utf8');
  assert.match(read(page),/<meta name="robots" content="noindex, nofollow/);
  for(const name of ['bems-fe5049fb.html','actions-monitor-4d8c7a.html'])assert.ok(read(name).includes('href="'+page+'"'));
  for(const name of ['index.html','sitemap.xml','llms.txt'])assert.ok(!read(name).includes(page));
  assert.ok(read('robots.txt').includes('Disallow: /'+page));
});

test('the insights page loads its identity module and every inline script parses',()=>{
  const page=fs.readFileSync(path.join(root,'publication-insights-4d8c7a.html'),'utf8');
  assert.ok(page.indexOf('src="assets/js/publication-author-identity.js')<page.indexOf('window.PublicationAuthors.normalizeName'));
  for(const match of page.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)){
    if(!match[1].includes('application/ld+json')&&!match[1].includes('src='))new vm.Script(match[2]);
  }
});
