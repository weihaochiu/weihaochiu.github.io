const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {test}=require('node:test');

const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'assets/js/app.js'),'utf8');
const modes=['citations-desc','openalex-citations-desc','crossref-citations-desc','fwci-desc','mendeley-readers-desc'];

function loadApp(elements={},datasets={}){
  const context=vm.createContext({
    URL,console,
    window:{location:{href:'https://example.test/publications.html',pathname:'/publications.html'}},
    location:{pathname:'/publications.html'},
    document:{
      baseURI:'https://example.test/publications.html',currentScript:null,readyState:'loading',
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

async function collectionFixture(){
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
  const elements={'[data-collection]':{dataset:{collection:'publications'}}};
  for(const id of ['searchInput','topicFilter','publicationTypeFilter','sortFilter','resultCount','collectionContainer','emptyState','clearFilters'])elements[`#${id}`]=element();
  const years=yearDropdown();
  elements['#yearFilter']=years.control;
  elements['#sortFilter'].value='date-desc';
  const datasets={publications:records,publication_taxonomy:{}};
  for(const [name,key] of [['openalex_publication_metrics','openalex'],['crossref_publication_metrics','crossref'],['mendeley_metrics','mendeley']]){
    datasets[name]={records:Object.fromEntries(records.map(row=>[row.id,row[key]]))};
  }
  const context=loadApp(elements,datasets);
  await context.initCollection();
  const change=(id,value)=>{const el=elements[`#${id}`];el.value=value;el.listeners[id==='searchInput'?'input':'change']()};
  const html=()=>elements['#collectionContainer'].innerHTML;
  const ids=()=>[...html().matchAll(/<article[^>]* id="pub-([^"]+)"/g)].map(match=>match[1]);
  return {elements,change,html,ids,years};
}

test('metric rendering ranks across years within separate publication-type sections',async()=>{
  const fixture=await collectionFixture();
  assert.match(fixture.html(),/class="year-group"/);
  for(const mode of modes){
    fixture.change('sortFilter',mode);
    assert.deepEqual(fixture.ids(),['new-tie','old-tie','new-low','old-high','conference-low'],mode);
    assert.doesNotMatch(fixture.html(),/class="year-group"/);
    assert.match(fixture.html(),/publication-section-nav/);
    const sections=[...fixture.html().matchAll(/<section class="publication-type-section" id="publication-section-([^"]+)">(.*?)<\/section>/gs)];
    assert.deepEqual(sections.map(match=>match[1]),['international-journal','conference']);
    assert.doesNotMatch(sections[0][2],/id="pub-(old-high|conference-low)"/);
    assert.doesNotMatch(sections[1][2],/id="pub-(new-tie|old-tie|new-low)"/);
  }
  fixture.elements['#clearFilters'].listeners.click();
  assert.equal(fixture.elements['#sortFilter'].value,'date-desc');
  assert.match(fixture.html(),/class="year-group"/);
});

test('type, year, search and theme filters still apply before metric sorting',async()=>{
  const fixture=await collectionFixture();
  fixture.change('sortFilter','citations-desc');
  fixture.change('publicationTypeFilter','international-journal');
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

test('Title A–Z ranks across years while preserving publication-type sections',async()=>{
  const fixture=await collectionFixture();
  fixture.change('sortFilter','title-asc');
  assert.deepEqual(fixture.ids(),['old-tie','new-tie','new-low','old-high','conference-low']);
  assert.doesNotMatch(fixture.html(),/class="year-group"/);
  assert.match(fixture.html(),/publication-section-nav/);
  fixture.change('publicationTypeFilter','international-journal');
  assert.deepEqual(fixture.ids(),['old-tie','new-tie','new-low']);
  fixture.years.toggle(2026);
  assert.deepEqual(fixture.ids(),['new-low']);
});

test('the year menu combines nonconsecutive years and clears them independently of type and sort',async()=>{
  const {years,change,ids,elements}=await collectionFixture();
  assert.deepEqual([...years.boxes.keys()],['2026','2025','2012','2010']);
  assert.equal(years.summary.textContent,'All years');
  change('sortFilter','citations-desc');
  years.control.open=true;
  years.toggle(2026);
  years.toggle(2012);
  assert.equal(years.control.open,true);
  assert.equal(years.summary.textContent,'2026, 2012');
  assert.deepEqual(ids(),['old-tie','new-low','conference-low']);
  assert.equal(elements['#resultCount'].textContent,3);
  change('publicationTypeFilter','international-journal');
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
  years.toggle(2010);
  assert.equal(elements['#emptyState'].hidden,false);
  years.toggle(2010);
  assert.deepEqual(ids(),['new-tie','old-tie','new-low']);
  years.toggle(2012);
  elements['#clearFilters'].listeners.click();
  assert.equal(years.summary.textContent,'All years');
  assert.equal(ids().length,5);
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
  const html=fs.readFileSync(path.join(root,'publications.html'),'utf8');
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
