const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {test}=require('node:test');

const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(process.env.COLLECTION_APP_JS_PATH||path.join(root,'assets/js/app.js'),'utf8');
const modes=['citations-desc','openalex-citations-desc','crossref-citations-desc','fwci-desc','mendeley-readers-desc'];

function loadApp(elements={},datasets={},href='https://example.test/publications/international-journals/'){
  const location=new URL(href);
  const history={state:null,replaceState(state,unused,url){this.state=state;if(url)location.href=url;}};
  const context=vm.createContext({
    URL,console,
    window:{location,history,addEventListener(){},setTimeout(){},clearTimeout(){}},
    location,
    document:{
      baseURI:href,currentScript:{src:'https://example.test/assets/js/app.js'},readyState:'loading',
      createElement(){return {};},head:{appendChild(){}},
      addEventListener(){},querySelector:selector=>elements[selector]||null,querySelectorAll:()=>[]
    },
    requestAnimationFrame(){},
    fetch:async url=>({ok:true,json:async()=>datasets[path.basename(new URL(url).pathname,'.json')]||{}})
  });
  vm.runInContext(source,context,{filename:'app.js'});
  return context;
}

function publication(id,year,values={},publicationType='international-journal'){
  return {
    id,year,date:`${year}-01`,title:id,authors:[],publicationType,
    analytics:{citationMetrics:true,fwci:true},citationCount:values.scholar,
    openalex:{status:'verified',citationCount:values.openalex,fwci:values.fwci},
    crossref:{status:'verified',citationCount:values.crossref},
    mendeley:{status:'verified',readerCount:values.readers}
  };
}

const metricValues=value=>({scholar:value,openalex:value,crossref:value,fwci:value,readers:value});
function orderedIds(context,records,mode){
  return records.slice().sort((a,b)=>context.comparePublications(a,b,mode)).map(row=>row.id);
}

test('all five metrics rank older higher values ahead of newer lower values',()=>{
  const context=loadApp();
  const records=[publication('new-low',2026,metricValues(1)),publication('old-high',2008,metricValues(50))];
  for(const mode of modes)assert.deepEqual(orderedIds(context,records,mode),['old-high','new-low'],mode);
});

test('each metric uses its own source without substituting another citation count',()=>{
  const context=loadApp();
  const records=[
    publication('scholar',2026,{scholar:100,openalex:1,crossref:1,fwci:1,readers:1}),
    publication('openalex',2020,{scholar:1,openalex:100,crossref:1,fwci:1,readers:1}),
    publication('crossref',2019,{scholar:1,openalex:1,crossref:100,fwci:1,readers:1}),
    publication('fwci',2018,{scholar:1,openalex:1,crossref:1,fwci:10.25,readers:1}),
    publication('readers',2017,{scholar:1,openalex:1,crossref:1,fwci:1,readers:100})
  ];
  for(const [index,mode] of modes.entries())assert.equal(orderedIds(context,records,mode)[0],records[index].id,mode);
});

test('equal metric values use newest year first for every metric',()=>{
  const context=loadApp();
  const records=[publication('old',2010,metricValues(10)),publication('new',2025,metricValues(10)),publication('middle',2020,metricValues(10))];
  for(const mode of modes)assert.deepEqual(orderedIds(context,records,mode),['new','middle','old'],mode);
});

test('verified zero sorts ahead of missing values rather than tying with them',()=>{
  const context=loadApp();
  for(const mode of modes){
    const missing=publication('missing-new',2026);
    const zero=publication('zero-old',2000,metricValues(0));
    assert.deepEqual(orderedIds(context,[missing,zero],mode),['zero-old','missing-new'],mode);
  }
});

test('null, empty, negative and nonnumeric metrics are unavailable',()=>{
  const context=loadApp();
  for(const value of [null,undefined,'',' ',false,-1,'unknown',Infinity,NaN]){
    const record=publication('invalid',2026,metricValues(value));
    for(const mode of modes)assert.equal(context.publicationSortValue(record,mode),null,`${mode}: ${value}`);
  }
});

test('unverified external sources and disabled analytics cannot supply sort values',()=>{
  const context=loadApp();
  const record=publication('restricted',2026,metricValues(100));
  for(const name of ['openalex','crossref','mendeley'])record[name].status='not-found';
  for(const mode of modes.slice(1))assert.equal(context.publicationSortValue(record,mode),null,mode);
  record.analytics.citationMetrics=false;
  assert.equal(context.publicationSortValue(record,'citations-desc'),null);
  record.openalex.status='verified';
  record.crossref.status='verified';
  for(const mode of ['openalex-citations-desc','crossref-citations-desc'])assert.equal(context.publicationSortValue(record,mode),null,mode);
  record.analytics.fwci=false;
  assert.equal(context.publicationSortValue(record,'fwci-desc'),null);
  record.analytics.excludeFromResearchAnalytics=true;
  record.mendeley.status='verified';
  for(const mode of modes)assert.equal(context.publicationSortValue(record,mode),null,mode);
});

test('FWCI compares full numeric precision before applying the year tie break',()=>{
  const context=loadApp();
  const records=[publication('new-lower',2026,{fwci:2.121}),publication('old-higher',2020,{fwci:2.124})];
  assert.deepEqual(orderedIds(context,records,'fwci-desc'),['old-higher','new-lower']);
});

test('existing date and title sort directions remain available',()=>{
  const context=loadApp();
  const records=[publication('Zebra',2026),publication('Alpha',2008)];
  assert.deepEqual(orderedIds(context,records,'date-desc'),['Zebra','Alpha']);
  assert.deepEqual(orderedIds(context,records,'date-asc'),['Alpha','Zebra']);
  assert.deepEqual(orderedIds(context,records,'title-asc'),['Alpha','Zebra']);
  assert.deepEqual(orderedIds(context,records,'title-desc'),['Zebra','Alpha']);
});

function element(value=''){
  return {value,innerHTML:'',textContent:'',listeners:{},addEventListener(name,callback){this.listeners[name]=callback}};
}

function yearDropdown(){
  const control=element(), summary=element(), options=element(), all=element();
  const boxes=new Map();
  control.tagName='DETAILS';
  control.querySelector=selector=>({'summary':summary,'.year-filter-options':options,'.year-filter-all':all})[selector];
  summary.focus=()=>{};
  options.querySelectorAll=()=>{
    for(const [,year] of options.innerHTML.matchAll(/<input type="checkbox" value="(\d+)"/g)){
      boxes.set(year,{value:year,checked:false});
    }
    return boxes.values();
  };
  function toggle(year){
    const box=boxes.get(String(year));
    box.checked=!box.checked;
    options.listeners.change();
  }
  return {control,summary,boxes,toggle,showAll:()=>all.listeners.click()};
}

async function collectionFixture(category='international-journal',query=''){
  const records=[
    publication('new-low',2026,metricValues(1)),
    publication('old-high',2010,metricValues(100),'conference'),
    publication('new-tie',2025,metricValues(100)),
    publication('conference-low',2026,metricValues(1),'conference'),
    publication('old-tie',2012,metricValues(100))
  ];
  records[0].title='Zebra';
  records[1].title='Alpha';
  records[2].title='Middle';
  records[3].title='Zebra conference';
  records[4].title='Aardvark';
  for(const row of records){
    if(row.publicationType==='conference')row.conference={startDate:row.year+'-02-10'};
    else row.journal=row.id==='old-tie'?'Applied Energy':'Solar Energy';
  }
  const elements={'[data-collection]':{dataset:{collection:'publications',publicationType:category}}};
  const special=category==='conference'?['seriesFilter']:['journalFilter','topicFilter'];
  for(const id of [...special,'searchInput','sortFilter','resultCount','collectionContainer','emptyState','clearFilters'])elements[`#${id}`]=element();
  const years=yearDropdown();
  elements['#yearFilter']=years.control;
  elements['#sortFilter'].value='date-desc';
  const datasets={publications:records,publication_taxonomy:{},conference_series:[]};
  for(const [name,key] of [['openalex_publication_metrics','openalex'],['crossref_publication_metrics','crossref'],['mendeley_metrics','mendeley']]){
    datasets[name]={records:Object.fromEntries(records.map(row=>[row.id,row[key]]))};
  }
  const directory=category==='conference'?'conferences':'international-journals';
  const context=loadApp(elements,datasets,'https://example.test/publications/'+directory+'/'+query);
  await context.initCollection();
  const change=(id,value)=>{const el=elements[`#${id}`];el.value=value;el.listeners[id==='searchInput'?'input':'change']()};
  const html=()=>elements['#collectionContainer'].innerHTML;
  const ids=()=>[...html().matchAll(/<article[^>]* id="pub-([^"]+)"/g)].map(match=>match[1]);
  return {elements,change,html,ids,years,location:context.window.location};
}

test('metric rendering ranks across years within each separate category page',async()=>{
  const fixture=await collectionFixture();
  const conference=await collectionFixture('conference');
  assert.match(fixture.html(),/class="year-group"/);
  for(const mode of modes){
    fixture.change('sortFilter',mode);
    assert.deepEqual(fixture.ids(),['new-tie','old-tie','new-low'],mode);
    conference.change('sortFilter',mode);
    assert.deepEqual(conference.ids(),['old-high','conference-low'],mode);
    assert.doesNotMatch(fixture.html(),/class="year-group"/);
    assert.match(fixture.html(),/Equal values use the newest year first/);
  }
  fixture.elements['#clearFilters'].listeners.click();
  assert.equal(fixture.elements['#sortFilter'].value,'date-desc');
  assert.match(fixture.html(),/class="year-group"/);
});

test('journal, year, search and theme filters apply before metric sorting',async()=>{
  const fixture=await collectionFixture();
  fixture.change('sortFilter','citations-desc');
  fixture.change('journalFilter','Solar Energy');
  assert.deepEqual(fixture.ids(),['new-tie','new-low']);
  fixture.change('journalFilter','');
  assert.deepEqual(fixture.ids(),['new-tie','old-tie','new-low']);
  fixture.years.toggle(2026);
  assert.deepEqual(fixture.ids(),['new-low']);
  fixture.years.toggle(2026);
  fixture.change('searchInput','new-tie');
  assert.deepEqual(fixture.ids(),['new-tie']);
  fixture.change('searchInput','');
  fixture.change('topicFilter','category:PSC');
  assert.deepEqual(fixture.ids(),[]);
  assert.equal(fixture.elements['#emptyState'].hidden,false);
  assert.equal(fixture.elements['#resultCount'].textContent,0);
});

test('both title directions rank across years within the selected category',async()=>{
  const fixture=await collectionFixture();
  fixture.change('sortFilter','title-asc');
  assert.deepEqual(fixture.ids(),['old-tie','new-tie','new-low']);
  assert.doesNotMatch(fixture.html(),/class="year-group"/);
  fixture.change('sortFilter','title-desc');
  assert.deepEqual(fixture.ids(),['new-low','new-tie','old-tie']);
  fixture.years.toggle(2026);
  assert.deepEqual(fixture.ids(),['new-low']);
});

test('the year menu combines nonconsecutive years and clears them independently of type and sort',async()=>{
  const {years,change,ids,elements}=await collectionFixture();
  assert.deepEqual([...years.boxes.keys()],['2026','2025','2012']);
  assert.equal(years.summary.textContent,'All years');
  change('sortFilter','citations-desc');
  years.control.open=true;
  years.toggle(2026);
  years.toggle(2012);
  assert.equal(years.control.open,true);
  assert.equal(years.summary.textContent,'2026, 2012');
  assert.equal(elements['#resultCount'].textContent,2);
  assert.deepEqual(ids(),['old-tie','new-low']);
  years.toggle(2025);
  assert.equal(years.summary.textContent,'3 years selected');
  assert.equal(years.summary.title,'2026, 2025, 2012');
  assert.deepEqual(ids(),['new-tie','old-tie','new-low']);
  years.toggle(2026);
  assert.deepEqual(ids(),['new-tie','old-tie']);
  years.showAll();
  assert.equal(years.control.open,false);
  assert.equal(years.summary.textContent,'All years');
  assert.deepEqual(ids(),['new-tie','old-tie','new-low']);
  years.toggle(2012);
  elements['#clearFilters'].listeners.click();
  assert.equal(years.summary.textContent,'All years');
  assert.equal(ids().length,3);
  assert.equal(elements['#sortFilter'].value,'date-desc');
});

test('collections with a native single-year selector still filter, accept chart selection and clear',()=>{
  const context=loadApp();
  const select=element();
  let renders=0;
  const years=context.initYearFilter(select,[2026,2024],()=>renders++);
  assert.match(select.innerHTML,/<option value="2024">2024<\/option>/);
  years.setYear(2024);
  assert.deepEqual([...years.selectedYears()],[2024]);
  select.value='2026';
  select.listeners.change();
  assert.deepEqual([...years.selectedYears()],[2026]);
  assert.equal(renders,1);
  years.setYear(null);
  assert.deepEqual([...years.selectedYears()],[]);
});

test('the published filters expose the year menu and label every metric source',()=>{
  const html=fs.readFileSync(path.join(root,'publications/international-journals/index.html'),'utf8');
  const yearMenu=html.match(/<details[^>]*id="yearFilter"[^>]*>(.*?)<\/details>/s)?.[1];
  assert.ok(yearMenu);
  assert.match(yearMenu,/<summary[^>]*>All years<\/summary>/);
  assert.match(yearMenu,/class="year-filter-all"/);
  assert.match(yearMenu,/class="year-filter-options"/);
  const select=html.match(/<select[^>]*id="sortFilter"[^>]*>(.*?)<\/select>/s)?.[1];
  assert.ok(select);
  for(const label of ['Most cited (Google Scholar)','Most cited (OpenAlex)','Most cited (Crossref)','Highest FWCI (OpenAlex)','Most Mendeley readers'])assert.ok(select.includes(label),label);
  for(const mode of modes)assert.ok(select.includes(`value="${mode}"`),mode);
});

const readData=name=>JSON.parse(fs.readFileSync(path.join(root,'data',name+'.json'),'utf8'));

async function realCollection(name,category,fields,query=''){
  const dataset={collection:name,publicationType:category};
  const elements={'[data-collection]':{dataset}};
  for(const id of ['searchInput','sortFilter','collectionContainer','resultCount','resultUnit','emptyState','clearFilters',...fields]){
    elements['#'+id]=element();
  }
  elements['#yearFilter']=yearDropdown().control;
  const sources=name==='publications'
    ? [name,'conference_series','publication_taxonomy','openalex_publication_metrics','crossref_publication_metrics','mendeley_metrics','unpaywall']
    : name==='patents'?[name,'patent_families','patent_metadata']:[name];
  const data=Object.fromEntries(sources.map(source=>[source,readData(source)]));
  const url='https://example.test/'+(name==='publications'?'publications/conferences/':name+'.html')+query;
  const context=loadApp(elements,data,url);
  await context.initCollection();
  return {elements,context, count:()=>elements['#resultCount'].textContent, html:()=>elements['#collectionContainer'].innerHTML,
    select(id,value){const control=elements['#'+id];control.value=value;control.listeners[id==='searchInput'?'input':'change']();}};
}

test('awards load every saved record and retain search and reset',async()=>{
  const awards=readData('awards');
  const page=await realCollection('awards',null,[]);
  assert.equal(page.count(),awards.length);
  assert.equal((page.html().match(/<article class="collection-card">/g)||[]).length,awards.length);
  const escape=vm.runInContext('esc',page.context);
  for(const award of awards)assert.ok(page.html().includes(escape(award.titleEn)),award.titleEn);
  page.select('searchInput','Taiwan Institute of Chemical Engineers');
  assert.equal(page.count(),2);
  page.select('searchInput','no-such-award-record');
  assert.equal(page.count(),0);
  assert.equal(page.elements['#emptyState'].hidden,false);
  page.elements['#clearFilters'].listeners.click();
  assert.equal(page.count(),awards.length);
});

test('awards display the existing society and event logos with a text-only fallback',()=>{
  const context=loadApp({}, {},'https://example.test/about.html');
  const awards=readData('awards');
  const logos=awards.flatMap(award=>{
    const html=context.awardCard(award);
    const image=html.match(/<img src="([^"]+)" alt="([^"]+)"[^>]*>/);
    if(!image)return [];
    const url=new URL(image[1],'https://example.test/about.html');
    assert.equal(url.origin,'https://example.test');
    assert.ok(fs.existsSync(path.join(root,url.pathname)));
    assert.ok(image[2]);
    return [path.basename(url.pathname)];
  });
  assert.deepEqual(logos.sort(),['sdse.png','sdse.png','tie.png','tie.png','twiche.png','twiche.png']);
  const unknown=context.awardCard({titleEn:'Unknown organization award',organizationEn:'Unmapped organization'});
  assert.match(unknown,/Unknown organization award/);
  assert.match(unknown,/Unmapped organization/);
  assert.doesNotMatch(unknown,/<img\b/);
});

test('conference series URLs restore reviewed editions, multiple years and sort',async()=>{
  const page=await realCollection('publications','conference',['seriesFilter','presentationFilter','documentFilter'],
    '?series=sdse&year=2024&year=2025&sort=title-desc');
  assert.equal(page.count(),3);
  assert.match(page.elements['#seriesFilter'].innerHTML,/International Conference on Smart Devices and Sustainable Energy \(SDSE\) · 8 papers/);
  assert.match(page.html(),/sdse-2024-/);
  assert.match(page.html(),/sdse-2025-/);
  assert.doesNotMatch(page.html(),/class="year-group"|id="pub-sdse-2026-/);
  const href=page.html().match(/<h4><a href="([^"]+)"/)[1].replaceAll('&amp;','&');
  assert.deepEqual(new URL(href).searchParams.getAll('year'),['2024','2025']);
  page.elements['#clearFilters'].listeners.click();
  page.select('seriesFilter','sdse');
  assert.equal(page.count(),8);
  page.select('searchInput','SDSE2025');
  assert.equal(page.count(),2);
  page.select('searchInput','');
  page.select('seriesFilter','pvsec');
  assert.doesNotMatch(page.html(),/id="pub-eu-pvsec-/);
  page.select('seriesFilter','eu-pvsec');
  assert.match(page.html(),/id="pub-eu-pvsec-/);
  page.elements['#clearFilters'].listeners.click();
  page.select('searchInput','TwIChE 2021');
  assert.match(page.html(),/id="pub-twiche-2021-/);
  assert.match(page.html(),/<h3>2022<\/h3>/);
});

test('patent type applies to documents before family grouping and stage intersection',async()=>{
  const page=await realCollection('patents',null,['patentViewFilter','jurisdictionFilter','patentTypeFilter','statusFilter','assigneeFilter']);
  assert.equal(page.count(),9);
  for(const kind of ['Invention patent','Utility model']){
    page.select('patentTypeFilter',kind);
    assert.equal(page.count(),4);
    if (kind==='Invention patent') assert.match(page.html(),/patents\/families-/);
    page.select('patentViewFilter','documents');
    assert.equal(page.count(),6);
    page.select('statusFilter','Published application');
    assert.equal(page.count(),0);
    page.select('statusFilter','');
    page.select('patentViewFilter','families');
  }
  page.elements['#clearFilters'].listeners.click();
  page.select('statusFilter','Published application');
  page.select('patentViewFilter','documents');
  assert.equal(page.count(),4);
  page.select('patentViewFilter','families');
  page.select('sortFilter','title-desc');
  assert.doesNotMatch(page.html(),/class="year-group"/);
});

test('project status uses inclusive Taipei dates and shares active years without duplicate rows',async()=>{
  const page=await realCollection('projects',null,['agencyFilter','roleFilter','statusFilter'],'?year=2026&year=2027');
  const grb=readData('projects').find(p=>p.number==='NSTC115-2221-E182-052');
  for(const [day,status] of [['2026-07-31','Upcoming'],['2026-08-01','Ongoing'],['2026-12-01','Ongoing'],
                              ['2027-07-31','Ongoing'],['2027-08-01','Completed']]){
    assert.equal(page.context.projectStatus(grb,day),status);
  }
  assert.deepEqual(Array.from(page.context.projectYears(grb)),[2026,2027]);
  assert.equal(page.count(),3);
  page.select('roleFilter','co-pi');
  assert.equal(page.count(),1);
  assert.match(page.html(),/NSTC111-2223-E182-001-MY4/);
  page.select('roleFilter','pi');
  assert.equal(page.count(),2);
  const compare=(a,b)=>page.context.compareCollectionRows(a,b,'funding-desc',p=>p.title||'',p=>p.date||'');
  assert.ok(compare({fundingAmountTwd:0},{fundingAmountTwd:null})<0);
  assert.ok(compare({fundingAmountK:2},{fundingAmountTwd:1500})<0);
  page.elements['#clearFilters'].listeners.click();
  assert.equal(page.count(),5);
  page.select('sortFilter','funding-desc');
  assert.doesNotMatch(page.html(),/class="year-group"/);
});

test('project funding distinguishes a confirmed total from GRB current-period funding',()=>{
  const context=loadApp();
  const total=readData('projects').find(p=>p.number==='NSTC111-2223-E182-001-MY4');
  const html=context.projectCard(total);
  assert.match(html,/Total funding:<\/strong> NT\$8,978,000/);
  assert.match(html,/總經費 8,978 千元/);
  assert.doesNotMatch(html,/GRB-reported funding|本期經費/);
  assert.match(html,/Co-Principal Investigator · 共同主持人/);
  assert.equal(context.projectStatus(total,'2026-07-31'),'Ongoing');
  assert.equal(context.projectStatus(total,'2026-08-01'),'Completed');
  assert.deepEqual(Array.from(context.projectYears(total)),[2022,2023,2024,2025,2026]);
  const current=context.projectCard({...total,fundingScope:undefined,fundingSource:'GRB'});
  assert.match(current,/GRB-reported funding/);
  assert.match(current,/本期經費/);
});
