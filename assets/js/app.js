const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sci=(value,record)=>window.ScientificNotation?window.ScientificNotation.html(value,record):esc(value);
const sciText=(value,record)=>window.ScientificNotation?window.ScientificNotation.text(value,record):String(value??'');
const appScriptUrl=document.currentScript?.src||new URL('assets/js/app.js',document.baseURI).toString();
const authorCardsOnly=document.currentScript?.dataset?.authorCardsOnly==='true';
const siteRootUrl=new URL('../../',appScriptUrl);
const siteDataBaseUrl=new URL('../../data/',appScriptUrl);

function sendAnalyticsEvent(eventName,link){
  if(typeof window.gtag!=='function'||!eventName)return;
  const href=link?.getAttribute?.('href')||'';
  window.gtag('event',eventName,{
    link_text:String(link?.textContent||'').trim().slice(0,100),
    link_url:/^mailto:/i.test(href)?'mailto:':href,
    page_path:window.location.pathname
  });
}
function analyticsEventFor(target){
  const explicit=target?.closest?.('[data-ga-event]');
  if(explicit)return {name:explicit.dataset.gaEvent,element:explicit};
  const element=target?.closest?.('a,button');
  if(!element)return null;
  const href=String(element.getAttribute('href')||'');
  const text=String(element.textContent||'').trim().toLowerCase();
  let name='';
  if(/search\.crossref\.org|crossref\.org/i.test(href)||text.includes('crossref'))name='crossref_click';
  else if(/openalex\.org/i.test(href)||text.includes('openalex'))name='openalex_click';
  else if(/scholar\.google\./i.test(href)||text.includes('google scholar'))name='scholar_click';
  else if(/doi\.org/i.test(href)||text==='doi ↗')name='doi_click';
  else if(text.includes('open access pdf'))name='oa_pdf_click';
  else if(/orcid\.org/i.test(href)||text==='orcid')name='orcid_click';
  else if(/^mailto:/i.test(href))name='email_click';
  else if(/\.pdf(?:$|[?#])/i.test(href)&&/cv|curriculum/i.test(`${href} ${text}`))name='cv_download';
  else if(element.matches('[data-share-url],[data-copy-share-url]')||element.closest('.share-menu'))name='share_action';
  else if(/patent|tipo|patentscope|google\.com\/patents/i.test(`${href} ${text}`))name='patent_click';
  return name?{name,element}:null;
}

// Share one snapshot across the author cards, collection and publication detail enhancer.
const sharedData=new Map();
function loadData(name){
  if(!['authors','publications','patents'].includes(name))return fetchData(name);
  if(!sharedData.has(name))sharedData.set(name,fetchData(name));
  return sharedData.get(name);
}
async function fetchData(name){
  const local=new URL(`${name}.json`,siteDataBaseUrl).toString();
  try{const r=await fetch(local,{cache:'no-store'});if(r.ok)return r.json()}catch(e){}
  if(authorCardsOnly)throw new Error(`Unable to load ${name}`);
  const remote=`https://weihaochiu.github.io/data/${name}.json`;
  const r=await fetch(remote,{cache:'no-store'});
  if(!r.ok)throw new Error(`Unable to load ${name}`);
  return r.json();
}

function yearOf(x){return Number(x.year||x.startYear||String(x.sortDate||x.date||'').slice(0,4)||0)}
function highlightAuthor(name){return /Chiu, Wei-Hao|Wei-Hao Chiu/.test(name)?`<strong class="me">${esc(name)}</strong>`:esc(name)}
const authorDirectory=new Map();
const authorIdDirectory=new Map();
let authorContributions=new Map();
let publicationCountsAvailable=false;
let resolveAuthorCardsReady;
const authorCardsReady=new Promise(resolve=>{resolveAuthorCardsReady=resolve});
function normalizeAuthorName(name){return String(name||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'').trim()}
function authorHasInformation(author){
  if(!author)return false;
  const counts=authorContributions.get(author.id);
  return Boolean(author.role||author.currentPosition||author.affiliation||author.affiliationZh||
    author.affiliations?.some(Boolean)||author.email?.length||author.telephone||author.orcid||
    Object.values(author.links||{}).some(Boolean)||author.contributionTypes?.length||
    counts?.total||counts?.documents.size);
}
function buildAuthorDirectory(authors=[],publications,patents){
  const identity=window.PublicationAuthors;
  if(!Array.isArray(authors))authors=[];
  const hasPatents=Array.isArray(patents);
  publicationCountsAvailable=Boolean(identity?.collaborationCounts&&Array.isArray(publications));
  authorContributions=identity?.collaborationCounts?.(authors,publicationCountsAvailable?publications:[],hasPatents?patents:[])||new Map();
  authorDirectory.clear();
  authorIdDirectory.clear();
  authors.forEach(author=>{
    if(!authorHasInformation(author))return;
    if(author.id)authorIdDirectory.set(String(author.id),author);
    [author.name,author.displayName,author.nameZh,...(author.aliases||[])].filter(Boolean).forEach(name=>{
      const key=normalizeAuthorName(name);
      if(!key)return;
      if(!authorDirectory.has(key))authorDirectory.set(key,author);
      else if(authorDirectory.get(key)?.id!==author.id)authorDirectory.set(key,null);
    });
  });
  resolveAuthorCardsReady?.({authors,counts:authorContributions,complete:publicationCountsAvailable&&hasPatents&&authors.length>0});
  resolveAuthorCardsReady=null;
}
function renderAuthor(name){
  const author=authorDirectory.get(normalizeAuthorName(name));
  if(!author)return highlightAuthor(name);
  const me=/Chiu, Wei-Hao|Wei-Hao Chiu/.test(name)?' me':'';
  return `<button class="author-trigger${me}" type="button" data-author-name="${esc(name)}" aria-haspopup="dialog" aria-expanded="false">${esc(name)}</button>`;
}
function renderPersonReference(personId,name){
  const author=authorIdDirectory.get(String(personId||''));
  if(!author)return highlightAuthor(name);
  const me=personId==='wei-hao-chiu'?' me':'';
  return `<button class="author-trigger${me}" type="button" data-author-id="${esc(personId)}" data-author-name="${esc(name)}" aria-haspopup="dialog" aria-expanded="false">${esc(name)}</button>`;
}
async function initAuthorCards(){
  const [authors,publications,patents]=await Promise.all([
    loadData('authors').catch(()=>[]),
    loadData('publications').catch(()=>null),
    loadData('patents').catch(()=>null),
    window.PublicationAuthors||import(new URL('publication-author-identity.js?v=20261215',appScriptUrl).href)
      .catch(error=>console.warn('Author statistics could not be loaded.',error))
  ]);
  buildAuthorDirectory(authors,publications,patents);
  initAuthorPopover();
}
function authorCountSection(className,title,fields){
  return `<section class="author-counts ${className}"><p>${esc(title)}</p>
    <dl>${fields.map(([label,value])=>`<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl></section>`;
}
function authorCountsHtml(author){
  const counts=authorContributions.get(author.id);
  if(!counts)return '';
  const isOwner=author.id===window.PublicationAuthors.ownerId;
  const papers=publicationCountsAvailable&&!isOwner
    ?authorCountSection('author-publications','Co-publications with Wei-Hao Chiu',[
      ['Total',counts.total],['Intl. journals',counts.international],
      ['Chinese journals',counts.chinese],['Conferences',counts.conference]
    ]):'';
  const patents=counts.documents.size
    ?authorCountSection('author-contribution',isOwner?'Patents':'Patents co-invented with Wei-Hao Chiu',[
      ['Documents',counts.documents.size],['Families',counts.families.size]
    ]):'';
  return papers+patents;
}
function authorAffiliationsHtml(author){
  const lines=(en,zh)=>[
    en?`<p class="author-affiliation">${esc(en)}</p>`:'',
    zh?`<p class="author-affiliation" lang="zh-Hant">${esc(zh)}</p>`:''
  ].join('');
  if(!Array.isArray(author.affiliations)||author.affiliations.length<2){
    return lines(author.affiliation||author.affiliations?.[0],author.affiliationZh||author.affiliationsZh?.[0]);
  }
  const namesZh=Array.isArray(author.affiliationsZh)?author.affiliationsZh:[];
  return author.affiliations.map((name,index)=>
    `<div class="author-affiliation-pair">${lines(name,namesZh[index])}</div>`
  ).join('');
}
function authorCardHtml(author){
  const emails=(author.email||[]).map(item=>typeof item==='string'?{address:item,label:'Email'}:item).filter(item=>item.address);
  const telephone=typeof author.telephone==='string'?{display:author.telephone}:author.telephone;
  const phoneAction=telephone?.display?`<a${telephone.href?` href="${esc(telephone.href)}"`:''}>Phone: ${esc(telephone.display)}</a>`:'';
  const links={
    ORCID:author.links?.orcid||(author.orcid?`https://orcid.org/${author.orcid}`:''),
    'Google Scholar':author.links?.googleScholar,
    ResearchGate:author.links?.researchGate,
    OpenAlex:author.links?.openAlex,
    Scopus:author.links?.scopus,
    'Web of Science':author.links?.webOfScience,
    LinkedIn:author.links?.linkedin,
    'GRB Projects':author.links?.grbProjects,
    'CGU Pure':author.links?.cguPure,
    Institution:author.links?.institution,
    'Personal website':author.links?.personalWebsite
  };
  const externalLinks=Object.entries(links).filter(([,url])=>url?.trim()).map(([label,url])=>{
    const hint=label==='GRB Projects'?' title="GRB searches by name. Results may include other researchers with the same name."':'';
    return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer"${hint}>${esc(label)} ↗</a>`;
  });
  const actions=[
    ...emails.map(item=>`<a href="mailto:${esc(item.address)}">${esc(item.label||'Email')}</a>`),
    phoneAction,
    ...externalLinks
  ].join('');
  const position=author.currentPosition&&author.currentPosition!==author.role?`<p class="author-role">Current position: ${esc(author.currentPosition)}</p>`:'';
  const affiliations=authorAffiliationsHtml(author);
  const published=Array.isArray(author.affiliations)&&author.affiliations.length>0;
  return `<button class="author-popover-close" type="button" aria-label="Close author information">×</button>
    <h2>${esc(author.displayName||author.name)}</h2>
    <div class="author-popover-content">
      ${author.nameZh?`<p class="author-name-zh" lang="zh-Hant">${esc(author.nameZh)}</p>`:''}
      ${author.role?`<p class="author-role">${esc(author.role)}</p>`:''}${position}
      ${published&&affiliations?`<p class="author-affiliation-label">${author.affiliations.length>1?'Affiliations':'Affiliation'} at publication</p>`:''}
      ${affiliations}
      ${actions?`<div class="author-popover-links">${actions}</div>`:''}
      ${authorCountsHtml(author)}
    </div>`;
}
function initAuthorPopover(){
  if(document.documentElement.dataset.authorPopoverReady==='true')return;
  document.documentElement.dataset.authorPopoverReady='true';
  let popover=document.getElementById('authorPopover');
  if(!popover){popover=document.createElement('div');popover.id='authorPopover';popover.className='author-popover';popover.setAttribute('role','dialog');popover.setAttribute('aria-label','Author information');popover.hidden=true;document.body.append(popover)}
  let active=null;
  const close=()=>{if(popover.hidden)return null;const previous=active;popover.hidden=true;active?.setAttribute('aria-expanded','false');active=null;return previous};
  const open=trigger=>{const author=authorIdDirectory.get(String(trigger.dataset.authorId||''))||authorDirectory.get(normalizeAuthorName(trigger.dataset.authorName));if(!author)return;active?.setAttribute('aria-expanded','false');active=trigger;active.setAttribute('aria-expanded','true');popover.innerHTML=authorCardHtml(author);popover.hidden=false;const r=trigger.getBoundingClientRect(),w=Math.min(360,window.innerWidth-24),left=Math.max(12,Math.min(window.innerWidth-w-12,r.left));popover.style.width=`${w}px`;popover.style.left=`${left}px`;popover.style.top=`${Math.min(window.scrollY+r.bottom+8,window.scrollY+window.innerHeight-popover.offsetHeight-12)}px`;popover.querySelector('.author-popover-close')?.focus({preventScroll:true})};
  document.addEventListener('click',event=>{const trigger=event.target.closest('.author-trigger[data-author-name],.author-trigger[data-author-id]');if(trigger){event.preventDefault();active===trigger&&!popover.hidden?close():open(trigger);return}if(event.target.closest('.author-popover-close')||(!popover.hidden&&!event.target.closest('#authorPopover')))close()});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!popover.hidden)close()?.focus()});
}
window.AuthorCards={build:buildAuthorDirectory,render:renderAuthor,renderPerson:renderPersonReference,init:initAuthorPopover,has:author=>authorHasInformation(author),ready:authorCardsReady};
function fillSelect(el,vals,label='All',mode='numeric-desc'){
  if(!el)return;
  let items=[...new Set(vals.filter(v=>v!==undefined&&v!==null&&v!==''))];
  items.sort(mode==='alpha'?(a,b)=>String(a).localeCompare(String(b),'en',{sensitivity:'base'}):(a,b)=>Number(b)-Number(a));
  el.innerHTML=`<option value="">${label}</option>`+items.map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join('');
}

function initYearFilter(control, years, render) {
  if (control?.tagName !== 'DETAILS') {
    fillSelect(control, years, 'All years');
    control?.addEventListener('change', render);
    return {
      selectedYears: () => control?.value ? [Number(control.value)] : [],
      setYears(values) { this.setYear(values[0]); },
      setYear(year) { if (control) control.value = year == null ? '' : String(year); }
    };
  }

  const summary = control.querySelector('summary');
  const options = control.querySelector('.year-filter-options');
  const available = [...new Set(years.filter(year => Number.isInteger(year) && year > 0))];
  available.sort((a, b) => b - a);
  options.innerHTML = available.map(year =>
    `<label><input type="checkbox" value="${year}"> ${year}</label>`
  ).join('');
  const checkboxes = [...options.querySelectorAll('input')];
  const selectedYears = () => checkboxes.filter(box => box.checked).map(box => Number(box.value));

  function updateSummary() {
    const selected = selectedYears();
    if (!selected.length) summary.textContent = 'All years';
    else if (selected.length <= 2) summary.textContent = selected.join(', ');
    else summary.textContent = `${selected.length} years selected`;
    summary.title = selected.length > 2 ? selected.join(', ') : '';
  }

  function setYears(years) {
    const values = new Set(years.map(String));
    for (const box of checkboxes) box.checked = values.has(box.value);
    updateSummary();
  }

  const setYear = year => setYears(year == null ? [] : [year]);
  options.addEventListener('change', () => {
    updateSummary();
    render();
  });
  control.querySelector('.year-filter-all').addEventListener('click', () => {
    setYear(null);
    control.open = false;
    summary.focus();
    render();
  });
  control.addEventListener('keydown', event => {
    if (event.key === 'Escape' && control.open) {
      event.preventDefault();
      control.open = false;
      summary.focus();
    }
  });
  control.addEventListener('focusout', event => {
    if (event.relatedTarget && !control.contains(event.relatedTarget)) control.open = false;
  });
  document.addEventListener('click', event => {
    if (control.open && !control.contains(event.target)) control.open = false;
  });
  updateSummary();
  return {selectedYears, setYears, setYear};
}

function formatDate(x){
  if(!x)return 'Not available';
  const d=new Date(x);
  return Number.isNaN(d.valueOf())?x:new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Taipei'}).format(d);
}

function setNavigation(){
  const nav=$('.site-nav');
  if(!nav)return;
  const pathname=location.pathname.replace(/index\.html$/, '');
  for(const link of $$('a',nav)){
    const path=new URL(link.href).pathname;
    const current=path===pathname ||
      (path.endsWith('/about.html') && /\/(education|experience|awards)\.html$/.test(pathname)) ||
      (path.endsWith('/news.html') && pathname.includes('/news/')) ||
      (path.endsWith('/patents.html') && pathname.includes('/patents/'));
    if(current)link.setAttribute('aria-current','page');
  }
  const menu=$('.publication-menu',nav);
  if(menu)menu.classList.toggle('is-current', /\/publications(?:\.html|\/)/.test(pathname));
}

let renderedScholarSnapshot=null;
function applyScholarMetrics(snapshot){
  const fields=['citations','hIndex','i10Index'];
  if(!snapshot||!fields.every(key=>Number.isSafeInteger(snapshot[key])&&snapshot[key]>=0))return false;
  if(!['Google Scholar','Google Scholar via SerpAPI'].includes(snapshot.source))return false;
  const profileId='ZYbNQb8AAAAJ';
  try{
    const url=new URL(snapshot.profileUrl);
    if(url.protocol!=='https:'||url.hostname!=='scholar.google.com'||url.pathname!=='/citations'||
      url.searchParams.getAll('user').length!==1||url.searchParams.get('user')!==profileId||
      (snapshot.profileId!==undefined&&snapshot.profileId!==profileId))return false;
  }catch{return false;}
  const timestamp=snapshot.lastSuccessfulUpdate;
  if(typeof timestamp!=='string'||!timestamp.includes('T')||!/(Z|[+-]\d{2}:\d{2})$/.test(timestamp)||
    Number.isNaN(new Date(timestamp).valueOf()))return false;
  const parts=timestamp.slice(0,10).split('-').map(Number);
  const calendar=new Date(Date.UTC(parts[0],parts[1]-1,parts[2]));
  if(calendar.getUTCFullYear()!==parts[0]||calendar.getUTCMonth()!==parts[1]-1||calendar.getUTCDate()!==parts[2])return false;
  const time=new Date(timestamp).valueOf();
  if(time>Date.now()+300000)return false;
  if(renderedScholarSnapshot&&(time<renderedScholarSnapshot.time||
    (time===renderedScholarSnapshot.time&&fields.some(key=>snapshot[key]!==renderedScholarSnapshot[key]))))return false;
  // Validate the whole snapshot before changing any metric or its shared date.
  $$('[data-scholar-citations]').forEach(e=>e.textContent=snapshot.citations.toLocaleString('en-US'));
  $$('[data-scholar-h]').forEach(e=>e.textContent=snapshot.hIndex);
  $$('[data-scholar-i10]').forEach(e=>e.textContent=snapshot.i10Index);
  $$('[data-scholar-updated]').forEach(e=>e.textContent=formatDate(timestamp));
  renderedScholarSnapshot={time,...Object.fromEntries(fields.map(key=>[key,snapshot[key]]))};
  return true;
}

async function initMeta(){
  const [m,s,md,cr]=await Promise.all([
    loadData('site_meta').catch(()=>({})),
    loadData('scholar_metrics').catch(()=>({})),
    loadData('mendeley_metrics').catch(()=>({})),
    loadData('crossref_publication_metrics').catch(()=>({}))
  ]);
  if(m?.version && m.lastUpdated && !Number.isNaN(Date.parse(m.lastUpdated))){
    $$('[data-site-updated]').forEach(e=>e.textContent=formatDate(m.lastUpdated));
    $$('[data-site-version]').forEach(e=>e.textContent=m.version);
  }
  applyScholarMetrics(s);
  if(md.totalReaders!==undefined&&md.totalReaders!==null){
    $$('[data-mendeley-readers]').forEach(e=>e.textContent=Number(md.totalReaders).toLocaleString());
  }
  const crossrefCounts=Object.values(cr.records||{})
    .filter(record=>record?.status==='verified'&&Number.isInteger(Number(record.citationCount))&&Number(record.citationCount)>=0)
    .map(record=>Number(record.citationCount))
    .sort((a,b)=>b-a);
  if(crossrefCounts.length){
    const citations=crossrefCounts.reduce((sum,count)=>sum+count,0);
    const hIndex=crossrefCounts.reduce((h,count,index)=>count>=index+1?index+1:h,0);
    const i10Index=crossrefCounts.filter(count=>count>=10).length;
    $$('[data-crossref-citations]').forEach(e=>e.textContent=citations.toLocaleString());
    $$('[data-crossref-h]').forEach(e=>e.textContent=hIndex);
    $$('[data-crossref-i10]').forEach(e=>e.textContent=i10Index);
    $$('[data-crossref-metrics-link]').forEach(e=>{
      if(cr.lastSuccessfulUpdate)e.title=`Crossref metrics updated ${formatDate(cr.lastSuccessfulUpdate)}`;
    });
  }
}

async function initOutputCounts(){
  const names=['publications','patents','projects','awards'];
  const [rows,families]=await Promise.all([
    Promise.all(names.map(name=>loadData(name).catch(()=>null))),
    loadData('patent_families').catch(()=>null)
  ]);
  rows.forEach((records,index)=>{
    if(!Array.isArray(records))return;
    if(names[index]==='publications'){
      const core=records.filter(record=>record.analytics?.coreJournalCount===true).length;
      $$('[data-output-count="publications"]').forEach(element=>{element.textContent=core.toLocaleString()});
      const researchOutputs=records.filter(isResearchAnalyticsOutput).length;
      $$('[data-output-count="scholarly-outputs"]').forEach(element=>{element.textContent=researchOutputs.toLocaleString()});
      return;
    }
    $$(`[data-output-count="${names[index]}"]`).forEach(element=>{
      element.textContent=records.length.toLocaleString();
    });
  });
  if(Array.isArray(families))$$('[data-patent-family-count]').forEach(element=>{element.textContent=families.length.toLocaleString()});
}

const FALLBACK_CATEGORY_LABELS={
  DSSC:'Dye-Sensitized Solar Cells (DSSC)',
  PSC:'Perovskite Solar Cells (PSC)',
  RFB:'Redox Flow Batteries (RFB)',
  Other:'Other Research'
};

const FALLBACK_PUBLICATION_TYPES=[
  {value:'international-journal',label:'International Journal Publications',shortLabel:'International journal',order:1},
  {value:'chinese-journal',label:'Chinese Journal Publications',shortLabel:'Chinese journal',order:2},
  {value:'conference',label:'Conference Publications',shortLabel:'Conference',order:3},
  {value:'other',label:'Other Scholarly Outputs',shortLabel:'Other',order:4},
  {value:'unclassified',label:'Unclassified Outputs',shortLabel:'Unclassified',order:5},
  {value:'thesis',label:'Theses & Dissertations',shortLabel:'Theses & Dissertations',order:6}
];

function isResearchAnalyticsOutput(record){return record?.analytics?.excludeFromResearchAnalytics!==true}
function publicationKey(p){return String(p.doi||p.id||'').trim().toLowerCase()}
function publicationSlug(p){
  const source=String(p.id||p.doi||p.title||'publication').trim().toLowerCase();
  return source.replace(/^https?:\/\/(dx\.)?doi\.org\//,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')||'publication';
}
function publicationAnchor(p){
  return `pub-${publicationSlug(p)}`;
}
function normalizeExternalUrl(value){
  const url=String(value||'').trim();
  if(!url)return '';
  try{
    const parsed=new URL(url);
    return /^(https?:)$/.test(parsed.protocol)?parsed.toString():'';
  }catch(e){return ''}
}
function publicationShareUrl(anchor){
  const slug=String(anchor||'').replace(/^pub-/,'');
  return new URL(`publications/${slug}.html`,siteRootUrl).toString();
}
function inferPublicationCategory(p){
  const text=`${p.topic||''} ${p.title||''} ${(p.tags||[]).join(' ')}`.toLowerCase();
  if(/redox flow|flow batter|vrfb/.test(text))return 'RFB';
  if(/perovskite|hole-transport|space pv/.test(text))return 'PSC';
  if(/dye-sensitized|dssc/.test(text))return 'DSSC';
  return 'Other';
}
function enrichPublications(rows,taxonomy={},mendeley={},unpaywall={},crossref={},openalex={}){
  const map=taxonomy.publications||{};
  const metricMap=mendeley.records||{};
  const oaMap=unpaywall.records||{};
  const crossrefMap=crossref.records||{};
  const openalexMap=openalex.records||{};
  const labels={...FALLBACK_CATEGORY_LABELS,...(taxonomy.categoryLabels||{})};
  const publicationTypes=Array.isArray(taxonomy.publicationTypes)&&taxonomy.publicationTypes.length?taxonomy.publicationTypes:FALLBACK_PUBLICATION_TYPES;
  const typeMap=new Map(publicationTypes.map(type=>[type.value,type]));
  return rows.map(p=>{
    const key=publicationKey(p);
    const entry=map[key]||{};
    const category=entry.category||inferPublicationCategory(p);
    const subtopics=Array.isArray(entry.subtopics)?[...new Set(entry.subtopics)]:[];
    const publicationType=p.publicationType||'international-journal';
    const typeInfo=typeMap.get(publicationType)||typeMap.get('unclassified')||FALLBACK_PUBLICATION_TYPES.at(-1);
    return {...p,publicationType,publicationTypeLabel:typeInfo.label,publicationTypeShortLabel:typeInfo.shortLabel,publicationTypeOrder:typeInfo.order,category,categoryLabel:labels[category]||category,subtopics,mendeley:metricMap[key]||null,openAccess:oaMap[key]||null,crossref:crossrefMap[key]||null,openalex:openalexMap[key]||null};
  });
}
function fillPublicationThemeSelect(el,taxonomy={}){
  if(!el)return;
  const options=Array.isArray(taxonomy.themeOptions)&&taxonomy.themeOptions.length?taxonomy.themeOptions:[
    {value:'',label:'All'},
    ...Object.entries(FALLBACK_CATEGORY_LABELS).map(([key,label])=>({value:`category:${key}`,label}))
  ];
  el.innerHTML=options.map(o=>`<option value="${esc(o.value||'')}">${esc(o.label||'')}</option>`).join('');
}
function publicationMatchesTheme(p,value){
  if(!value)return true;
  if(value.startsWith('category:'))return p.category===value.slice('category:'.length);
  if(value.startsWith('subtopic:'))return (p.subtopics||[]).includes(value.slice('subtopic:'.length));
  return false;
}

const PUBLICATION_METRIC_SORTS={
  'citations-desc':{label:'Google Scholar citations',source:'scholar',field:'citationCount'},
  'openalex-citations-desc':{label:'OpenAlex citations',source:'openalex',field:'citationCount'},
  'crossref-citations-desc':{label:'Crossref citations',source:'crossref',field:'citationCount'},
  'fwci-desc':{label:'FWCI (OpenAlex)',source:'openalex',field:'fwci'},
  'mendeley-readers-desc':{label:'Mendeley readers',source:'mendeley',field:'readerCount'}
};

function publicationSortValue(p,mode){
  const metric=PUBLICATION_METRIC_SORTS[mode];
  if(!metric||!isResearchAnalyticsOutput(p))return null;
  if(metric.field==='citationCount'&&p.analytics?.citationMetrics===false)return null;
  if(metric.field==='fwci'&&p.analytics?.fwci!==true)return null;
  const record=metric.source==='scholar'?p:p[metric.source];
  if(!record||(metric.source!=='scholar'&&record.status!=='verified'))return null;
  const value=record[metric.field];
  if(value==null||typeof value==='boolean'||(typeof value==='string'&&!value.trim()))return null;
  const number=Number(value);
  return Number.isFinite(number)&&number>=0?number:null;
}

function publicationDate(record) {
  if(record.publicationType === 'conference') return record.conference?.startDate || '';
  return String(record.sortDate || record.date || record.year || '');
}

function compareDates(a, b, mode) {
  if (!a || !b) return Number(!a) - Number(!b);
  return mode === 'date-asc' ? a.localeCompare(b) : b.localeCompare(a);
}

function compareValues(a, b) {
  if (a === null || b === null) return Number(a === null) - Number(b === null);
  return b - a;
}

function compareTitles(a, b, mode) {
  const order = String(a || '').localeCompare(String(b || ''), 'en', {sensitivity:'base'});
  return mode === 'title-desc' ? -order : order;
}

function comparePublications(a, b, mode) {
  const dateOrder = compareDates(publicationDate(a), publicationDate(b), mode);
  const titleOrder = compareTitles(a.title, b.title, mode);
  const tie = publicationKey(a).localeCompare(publicationKey(b));
  const year = record => record.publicationType === 'conference'
    ? publicationDate(record).slice(0,4) : String(record.year || publicationDate(record).slice(0,4));
  const newest = compareDates(year(a), year(b), 'date-desc') || dateOrder;
  if (PUBLICATION_METRIC_SORTS[mode]) {
    return compareValues(publicationSortValue(a, mode), publicationSortValue(b, mode)) || newest || titleOrder || tie;
  }
  return mode.startsWith('title-') ? titleOrder || newest || tie : dateOrder || titleOrder || tie;
}

function normalizeScholarUrl(value){
  let url=String(value||'').trim();
  if(!url)return '';
  const secondHttps=url.indexOf('https://',8);
  const secondHttp=url.indexOf('http://',7);
  const second=[secondHttps,secondHttp].filter(i=>i>0).sort((a,b)=>a-b)[0];
  if(second)url=url.slice(second);
  if(url.startsWith('//'))url=`https:${url}`;
  else if(url.startsWith('/'))url=`https://scholar.google.com${url}`;
  try{
    const parsed=new URL(url,'https://scholar.google.com');
    if(!/^scholar\.google\./i.test(parsed.hostname))return '';
    parsed.protocol='https:';
    parsed.hostname='scholar.google.com';
    return parsed.toString();
  }catch(e){return ''}
}

function normalizeMendeleyUrl(value){
  const url=String(value||'').trim();
  if(!url)return '';
  try{
    const parsed=new URL(url);
    const host=parsed.hostname.toLowerCase();
    if(parsed.protocol!=='https:'||!(host==='mendeley.com'||host.endsWith('.mendeley.com')))return '';
    return parsed.toString();
  }catch(e){return ''}
}
const MENDELEY_READER_ICON='<svg class="metric-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H11a2 2 0 0 1 2 2v15a3.8 3.8 0 0 0-3.2-1.7H6.5A2.5 2.5 0 0 1 4 15.8Z"></path><path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H13a2 2 0 0 0-2 2v15a3.8 3.8 0 0 1 3.2-1.7h3.3a2.5 2.5 0 0 0 2.5-2.5Z"></path></svg>';
const OPEN_ACCESS_ICON='<svg class="action-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M7 10V7a5 5 0 0 1 9.7-1.7"></path><rect x="5" y="10" width="14" height="10" rx="2"></rect><path d="M12 14v2"></path></svg>';
const SHARE_ICON='<svg class="action-icon" aria-hidden="true" viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><path d="m8.7 10.7 6.6-4.1M8.7 13.3l6.6 4.1"></path></svg>';

function openAlexImpactMetrics(record={}){
  const items=[];
  const fwci=record.fwci;
  if(fwci!==null&&fwci!==undefined&&Number.isFinite(Number(fwci))&&Number(fwci)>=0){
    items.push(`<span class="action openalex-impact" title="Field-Weighted Citation Impact; world average = 1.00">FWCI ${Number(fwci).toFixed(2)}</span>`);
  }
  const percentile=record.citationPercentile;
  if(percentile!==null&&percentile!==undefined&&Number.isFinite(Number(percentile))&&Number(percentile)>=0&&Number(percentile)<=1){
    const topShare=Math.max(0,100*(1-Number(percentile)));
    const digits=topShare<1?2:1;
    items.push(`<span class="action openalex-impact" title="OpenAlex field-normalized citation percentile">Top ${topShare.toFixed(digits)}% normalized citations</span>`);
  }else if(record.isTop1Percent===true){
    items.push('<span class="action openalex-impact openalex-impact-strong">Top 1% normalized citations</span>');
  }else if(record.isTop10Percent===true){
    items.push('<span class="action openalex-impact openalex-impact-strong">Top 10% normalized citations</span>');
  }
  return items.join('');
}

function thesisPublicationCard(p){
  const authors=(p.authors||[]).map(renderAuthor).join(', ');
  const anchor=publicationAnchor(p);
  const detailUrl=publicationShareUrl(anchor);
  const degree=p.documentType==='doctoral-thesis'?'Ph.D. Dissertation':'M.S. Thesis';
  const repositoryUrl=normalizeExternalUrl(p.repositoryUrl);
  const repositoryAction=repositoryUrl?`<a class="action" href="${esc(repositoryUrl)}" target="_blank" rel="noopener noreferrer">Institutional Repository ↗</a>`:'';
  const shareText=`${p.title}${p.titleZh?`\n${p.titleZh}`:''}\n${degree}, ${p.institution||''}, ${p.year||''}`;
  const emailUrl=`mailto:?subject=${encodeURIComponent(p.title||degree)}&body=${encodeURIComponent(`${shareText}\n\n${detailUrl}`)}`;
  const shareMenuId=`share-menu-${anchor}`;
  const share=`<span class="share-wrap"><button class="action action-button share-trigger" type="button" aria-haspopup="menu" aria-expanded="false" aria-controls="${esc(shareMenuId)}" data-share-title="${esc(p.title)}" data-share-text="${esc(shareText)}" data-share-url="${esc(detailUrl)}">${SHARE_ICON}<span>Share</span></button><span class="share-menu" id="${esc(shareMenuId)}" role="menu" hidden><button type="button" role="menuitem" data-copy-share-url="${esc(detailUrl)}">Copy link</button><a role="menuitem" href="${esc(emailUrl)}">Email</a><a role="menuitem" href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(detailUrl)}" target="_blank" rel="noopener noreferrer">LinkedIn ↗</a></span></span>`;
  return `<article class="collection-card publication-card thesis-publication-card" id="${esc(anchor)}"><div class="card-heading"><h4><a href="${esc(detailListLink(detailUrl))}">${sci(p.title,p)}</a></h4><span class="date-badge">${esc(p.year)}</span></div>${p.titleZh?`<p class="local-title thesis-title-zh" lang="zh-Hant">${sci(p.titleZh,p)}</p>`:''}<p class="authors">${authors}</p><p class="thesis-meta">${esc(p.institution)} · ${esc(p.department)}<br>Advisor: ${esc(p.advisor)}</p><div class="card-labels"><span class="card-label publication-type-label">${esc(degree)}</span></div><div class="card-actions"><a class="action publication-detail-link" href="${esc(detailListLink(detailUrl))}">Details →</a>${repositoryAction}${share}</div></article>`;
}

function conferenceInfo(p){
  const c=p.conference;if(p.publicationType!=='conference'||!c)return '';
  const acronym=c.acronym||'';
  const logo=acronym.startsWith('SDSE')?['sdse.png','Smart Devices and Sustainable Energy',1291,437]:acronym.startsWith('TwIChE')?['twiche.png','Taiwan Institute of Chemical Engineers',967,180]:acronym==='WCPEC-9'?['wcpec-9.png','9th World Conference on Photovoltaic Energy Conversion (WCPEC-9)',357,357]:acronym==='PVSEC-35'?['pvsec-35.png','35th International Photovoltaic Science and Engineering Conference (PVSEC-35)',692,182]:acronym==='ISOS 15'?['isos-15.png','International Summit on Organic & Hybrid Photovoltaics Stability (ISOS-15)',2170,725]:null;
  const prefix=siteRootUrl.href;
  const artwork=logo?`<img class="conference-logo" src="${prefix}assets/images/institutions/${logo[0]}" alt="${logo[1]}" width="${logo[2]}" height="${logo[3]}" loading="lazy" decoding="async"/>`:'';
  const dates=[c.startDate,c.endDate!==c.startDate?c.endDate:''].filter(Boolean).join(' – ');
  const fields=[['Conference dates',dates],['Location',c.location],['Presentation',c.presentationType],['Presentation language',c.presentationLanguage],['Presentation date',c.presentationDate],['Presentation code',c.presentationCode],['Status',c.acceptanceStatus],['Abstract no.',c.abstractNumber],['Presenting author',c.presentingAuthor]].filter(([,value])=>value);
  const url=normalizeExternalUrl(c.url);
  const urlLabel=({'organizer-page':'Official organizer page','official-program':'Official conference program (PDF)'})[c.urlType]||'Conference website';
  const names=[['nameEn','en','Conference'],['nameZh','zh-Hant','會議名稱'],['nameJa','ja','学会名']].filter(([key])=>c[key]).map(([key,lang,label])=>`<p lang="${lang}"><strong>${label}:</strong> ${esc(c[key])}</p>`).join('');
  return `<div class="conference-meta">${artwork}<p>${({'conference-full-paper':'Full conference manuscript','proceedings-paper':'Conference paper','conference-extended-abstract':'Conference extended abstract','other':'Conference contribution (bibliographic record)'}[p.documentType]||'Conference abstract')}</p>${names}${fields.map(([label,value])=>`<p><strong>${label}:</strong> ${esc(value)}</p>`).join('')}${c.websiteNote?`<p>${esc(c.websiteNote)}</p>`:''}${url?`<p><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${urlLabel} ↗</a></p>`:''}</div>`;
}
function publicationCard(p){
  if(p.publicationType==='thesis')return thesisPublicationCard(p);
  const venue = p.journal || p.conference?.name || '';
  const authors=(p.authors||[]).map(renderAuthor).join(', ');
  const n=Number(p.citationCount||0);
  const scholarUrl=normalizeScholarUrl(p.scholarCitedByUrl)||normalizeScholarUrl(p.citedByUrl);
  const cited=p.analytics?.citationMetrics===false||p.citationCount==null||p.citationCount===''?'':n>0&&scholarUrl
    ?`<a class="action" href="${esc(scholarUrl)}" target="_blank" rel="noopener noreferrer">${n} Google Scholar citation${n===1?'':'s'} ↗</a>`
    :`<span class="action">${n} Google Scholar citation${n===1?'':'s'}</span>`;
  const openalex=p.openalex||{};
  const openalexCount=Number(openalex.citationCount);
  const openalexUrl=normalizeExternalUrl(openalex.url);
  const openalexAction=openalex.status==='verified'&&Number.isFinite(openalexCount)&&openalexCount>=0&&openalexUrl
    ?`<a class="action" href="${esc(openalexUrl)}" target="_blank" rel="noopener noreferrer">${openalexCount.toLocaleString()} OpenAlex citation${openalexCount===1?'':'s'} ↗</a>`
    :'';
  const openalexImpact=p.analytics?.fwci===true&&openalex.status==='verified'?openAlexImpactMetrics(openalex):'';
  const crossref=p.crossref||{};
  const crossrefCount=Number(crossref.citationCount);
  const crossrefUrl=p.doi?`https://search.crossref.org/search/works?q=${encodeURIComponent(p.doi)}&from_ui=yes`:'';
  const crossrefAction=crossref.status==='verified'&&Number.isFinite(crossrefCount)&&crossrefCount>=0&&crossrefUrl
    ?`<a class="action" href="${esc(crossrefUrl)}" target="_blank" rel="noopener noreferrer">${crossrefCount.toLocaleString()} Crossref citation${crossrefCount===1?'':'s'} ↗</a>`
    :'';
  const metric=p.mendeley||{};
  const readerCount=Number(metric.readerCount);
  const mendeleyUrl=normalizeMendeleyUrl(metric.url);
  const readers=metric.status==='verified'&&Number.isFinite(readerCount)&&readerCount>=0&&mendeleyUrl
    ?`<a class="action metric-action" href="${esc(mendeleyUrl)}" target="_blank" rel="noopener noreferrer" aria-label="${readerCount} Mendeley reader${readerCount===1?'':'s'}; open Mendeley record">${MENDELEY_READER_ICON}<span>${readerCount} Mendeley reader${readerCount===1?'':'s'} ↗</span></a>`
    :'';
  const oa=p.openAccess||{};
  const pdfUrl=normalizeExternalUrl(oa.urlForPdf);
  const versionUrl=normalizeExternalUrl(oa.landingPageUrl||oa.url);
  const oaAction=oa.isOa&&pdfUrl
    ?`<a class="action oa-action" href="${esc(pdfUrl)}" target="_blank" rel="noopener noreferrer" title="Legal open-access PDF identified by Unpaywall">${OPEN_ACCESS_ICON}<span>Open Access PDF ↗</span></a>`
    :oa.isOa&&versionUrl
      ?`<a class="action oa-action" href="${esc(versionUrl)}" target="_blank" rel="noopener noreferrer" title="Legal open-access version identified by Unpaywall">${OPEN_ACCESS_ICON}<span>Open Access Version ↗</span></a>`
      :'';
  const labels=[p.publicationTypeShortLabel,p.categoryLabel,...(p.subtopics||[])].filter(Boolean);
  const anchor=publicationAnchor(p);
  const shareUrl=publicationShareUrl(anchor);
  const detailAction=`<a class="action publication-detail-link" href="${esc(detailListLink(shareUrl))}">Publication details →</a>`;
  const shareText=`${p.title}\n${venue}${p.year?`, ${p.year}`:''}${p.doi?`\nDOI: ${p.doi}`:''}`;
  const emailUrl=`mailto:?subject=${encodeURIComponent(p.title||'Publication')}&body=${encodeURIComponent(`${shareText}\n\n${shareUrl}`)}`;
  const linkedinUrl=`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`;
  const xUrl=`https://twitter.com/intent/tweet?text=${encodeURIComponent(`${p.title}${p.doi?` | DOI: ${p.doi}`:''}`)}&url=${encodeURIComponent(shareUrl)}`;
  const facebookUrl=`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;
  const shareMenuId=`share-menu-${anchor}`;
  const share=`<span class="share-wrap"><button class="action action-button share-trigger" type="button" aria-haspopup="menu" aria-expanded="false" aria-controls="${esc(shareMenuId)}" data-share-title="${esc(p.title)}" data-share-text="${esc(shareText)}" data-share-url="${esc(shareUrl)}">${SHARE_ICON}<span>Share</span></button><span class="share-menu" id="${esc(shareMenuId)}" role="menu" hidden><button type="button" role="menuitem" data-copy-share-url="${esc(shareUrl)}">Copy link</button><a role="menuitem" href="${esc(emailUrl)}">Email</a><a role="menuitem" href="${esc(linkedinUrl)}" target="_blank" rel="noopener noreferrer">LinkedIn ↗</a><a role="menuitem" href="${esc(xUrl)}" target="_blank" rel="noopener noreferrer">X (Twitter) ↗</a><a role="menuitem" href="${esc(facebookUrl)}" target="_blank" rel="noopener noreferrer">Facebook ↗</a></span></span>`;
  const doiAction=p.doiUrl?`<a class="action" href="${esc(p.doiUrl)}" target="_blank" rel="noopener">DOI ↗</a>`:'';
  return `<article class="collection-card publication-card" id="${esc(anchor)}"><div class="card-heading"><h4><a href="${esc(detailListLink(shareUrl))}">${sci(p.title,p)}</a></h4><span class="date-badge">${esc(p.date)}</span></div><p class="authors">${authors}</p><p class="journal"><em>${esc(venue)}</em>${p.volume?`, ${esc(p.volume)}`:''}${p.issue?`(${esc(p.issue)})`:''}${p.pages?`, ${esc(p.pages)}`:''} (${p.year}).</p><div class="card-labels">${labels.map((label,index)=>`<span class="card-label${index===0?' publication-type-label':''}">${esc(label)}</span>`).join('')}</div>${conferenceInfo(p)}<div class="card-actions">${detailAction}${doiAction}${oaAction}${cited}${openalexAction}${openalexImpact}${crossrefAction}${readers}${share}</div></article>`;
}
function patentSlug(p){return String(p.canonicalId||p.number||'patent').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')}
function enrichPatents(rows,metadata={},families=[]){
  const records=metadata.records||{};
  const familyMap=new Map((families||[]).map(family=>[family.familyId,family]));
  const protectedFields=new Set(['titleEn','titleZh','inventors','assigneeEn','assigneeZh','number','canonicalId','aliases','familyId']);
  return rows.map(p=>{
    const automatic=records[p.canonicalId]||{};
    const merged={...p};
    Object.entries(automatic).forEach(([key,value])=>{
      if(protectedFields.has(key)||value===null||value===''||(Array.isArray(value)&&!value.length))return;
      merged[key]=value;
    });
    merged.family=familyMap.get(p.familyId)||null;
    merged.metadataUpdatedAt=automatic.updatedAt||metadata.lastSuccessfulUpdate||'';
    return merged;
  });
}
function patentInventors(p){
  const structured=Array.isArray(p.inventors)?p.inventors:[];
  if(structured.length)return structured.map(inventor=>{
    const name=inventor.nameEn||inventor.nameZh||'';
    const trigger=renderPersonReference(inventor.personId,name);
    return inventor.nameZh?`${trigger} <span lang="zh-Hant">(${esc(inventor.nameZh)})</span>`:trigger;
  }).join(', ');
  return (p.inventorsEn||[]).map(renderAuthor).join(', ');
}
function patentDateRows(p){
  const fields=[['Priority date',p.priorityDate],['Filing date',p.filingDate],['Publication date',p.publicationDate],['Grant date',p.grantDate]];
  return fields.filter(([,value])=>value).map(([label,value])=>`<div><dt>${label}</dt><dd>${esc(formatDate(value))}</dd></div>`).join('');
}
function patentDetails(p){
  const dates=patentDateRows(p);
  const classifications=(p.classifications||[]).filter(Boolean);
  const abstract=String(p.abstract||'').trim();
  const application=p.applicationNumber?`<p><strong>Application number:</strong> ${esc(p.applicationNumber)}</p>`:'';
  const legal=p.legalStatus?`<p><strong>Source-reported legal status:</strong> ${esc(p.legalStatus)}</p>`:'';
  if(!dates&&!application&&!legal&&!classifications.length&&!abstract)return '';
  return `<details class="patent-details"><summary>Patent metadata and abstract</summary><div class="patent-detail-body">${application}${dates?`<dl class="patent-date-grid">${dates}</dl>`:''}${legal}${classifications.length?`<div class="patent-classifications">${classifications.map(item=>`<span>${esc(item)}</span>`).join('')}</div>`:''}${abstract?`<section><h5>Abstract</h5><p>${sci(abstract,p)}</p></section>`:''}</div></details>`;
}
function patentCard(p){
  const detailUrl=`patents/${patentSlug(p)}.html`;
  const stage=p.documentStage||p.status||'Status unavailable';
  return `<article class="collection-card patent-card" id="patent-${esc(patentSlug(p))}"><div class="card-heading"><h4><a href="${esc(detailUrl)}">${sci(p.titleEn,p)}</a></h4><span class="date-badge">${esc(p.date||formatDate(p.publicationDate||p.grantDate))}</span></div>${p.titleZh?`<div class="local-title" lang="zh-Hant">${sci(p.titleZh,p)}</div>`:''}<div class="card-labels"><span class="card-label">${esc(p.number)}</span><span class="card-label">${esc(p.jurisdiction)}</span><span class="card-label">${esc(stage)}</span>${p.patentType?`<span class="card-label">${esc(p.patentType)}</span>`:''}</div><div class="meta-row">Inventors: ${patentInventors(p)}</div><div class="meta-row">Assignee: ${esc(p.assigneeEn)}${p.assigneeZh?` <span lang="zh-Hant">(${esc(p.assigneeZh)})</span>`:''}</div>${patentDetails(p)}<div class="card-actions"><a class="action" href="${esc(detailUrl)}">Patent details →</a><a class="action" href="${esc(p.url)}" target="_blank" rel="noopener">Patent record ↗</a></div></article>`;
}
function patentFamilySlug(group){
  return String(group[0]?.familyId||group[0]?.canonicalId||group[0]?.number||'patent-family').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
}
function patentFamilyUrl(group,p=null){
  if(isSinglePatentFamily(group))return `patents/${patentSlug(group[0])}.html`;
  return `patents/families-${patentFamilySlug(group)}.html${p?`#document-${patentSlug(p)}`:''}`;
}
function patentFamilyInventors(group){
  const seen=new Set(),inventors=[];
  group.forEach(p=>(p.inventors||[]).forEach(inventor=>{
    const key=String(inventor.personId||inventor.nameEn||inventor.nameZh||'').toLowerCase();
    if(!key||seen.has(key))return;
    seen.add(key);inventors.push(inventor);
  }));
  return patentInventors({inventors});
}
function patentFamilyAssignees(group){
  const seen=new Set(),assignees=[];
  [...group].sort((a,b)=>Number(b.jurisdiction==='Taiwan')-Number(a.jurisdiction==='Taiwan')).forEach(p=>{
    const en=String(p.assigneeEn||'').trim(),zh=String(p.assigneeZh||'').trim();
    const key=en.toLowerCase()||zh;
    if((!en&&!zh)||seen.has(key))return;
    seen.add(key);assignees.push(`${esc(en||zh)}${en&&zh?` <span lang="zh-Hant">(${esc(zh)})</span>`:''}`);
  });
  return assignees;
}
function patentFamilyDocumentRow(p,family={}){
  const group=Array.isArray(family.documentsResolved)?family.documentsResolved:[p];
  const detailUrl=patentFamilyUrl(group,p);
  const stage=p.documentStage||p.status||'Status unavailable';
  const familyTitle=String(family.titleEn||'').trim();
  const familyTitleZh=String(family.titleZh||'').trim();
  const documentTitle=String(p.titleEn||'').trim();
  const documentTitleZh=String(p.titleZh||'').trim();
  const differentTitle=documentTitle&&documentTitle!==familyTitle?`<p class="patent-family-document-title">${sci(documentTitle,p)}</p>`:'';
  const differentTitleZh=documentTitleZh&&documentTitleZh!==familyTitleZh?`<p class="patent-family-document-title" lang="zh-Hant">${sci(documentTitleZh,p)}</p>`:'';
  return `<article class="patent-family-document" id="patent-${esc(patentSlug(p))}"><div class="patent-family-document-heading"><div><h5><a href="${esc(detailUrl)}">${esc(p.number||p.canonicalId)}</a></h5>${differentTitle}${differentTitleZh}</div><span class="date-badge">${esc(p.date||formatDate(p.publicationDate||p.grantDate))}</span></div><div class="card-labels"><span class="card-label">${esc(p.jurisdiction)}</span><span class="card-label">${esc(stage)}</span>${p.patentType?`<span class="card-label">${esc(p.patentType)}</span>`:''}</div><div class="card-actions"><a class="action" href="${esc(p.url)}" target="_blank" rel="noopener">Patent record ↗</a></div></article>`;
}
function isSinglePatentFamily(group) {
  return group.length===1 && (group[0].family?.documents?.length || 1)===1;
}
function patentDocumentDate(p) {
  return String(p.sortDate || p.publicationDate || p.grantDate || p.year || '');
}
function patentFamilyPrimaryDate(group){
  return group.map(patentDocumentDate).filter(Boolean).sort()[0]||'';
}
function patentFamilyCard(group){
  if(isSinglePatentFamily(group))return patentCard(group[0]);
  const family={...(group[0].family||{}),documentsResolved:group};
  const title=family.titleEn||group[0].titleEn;
  const titleZh=family.titleZh||group[0].titleZh;
  const jurisdictions=[...new Set(group.map(p=>p.jurisdiction).filter(Boolean))];
  const primaryYear=patentFamilyPrimaryDate(group).slice(0,4);
  const familyUrl=patentFamilyUrl(group);
  const assignees=patentFamilyAssignees(group);
  const documents = `${group.length} ${group.length===1?'document':'documents'}`;
  return `<article class="collection-card patent-family-card" id="patent-family-${esc(patentFamilySlug(group))}"><div class="card-heading"><h4><a href="${esc(familyUrl)}">${sci(title,family)}</a></h4><span class="date-badge">${esc(primaryYear)}</span></div>${titleZh?`<div class="local-title" lang="zh-Hant">${sci(titleZh,family)}</div>`:''}<div class="card-labels"><span class="card-label">${documents}</span>${jurisdictions.map(value=>`<span class="card-label">${esc(value)}</span>`).join('')}</div><div class="meta-row">Inventors: ${patentFamilyInventors(group)}</div>${assignees.length?`<div class="meta-row">${assignees.length===1?'Assignee':'Assignees'}: ${assignees.join('; ')}</div>`:''}<div class="card-actions"><a class="action" href="${esc(familyUrl)}">Patent family details →</a></div><details class="patent-family-documents"><summary>View ${documents}</summary><div class="patent-family-list">${group.map(p=>patentFamilyDocumentRow(p,family)).join('')}</div></details></article>`;
}
function recordOrganizationLogo(name, kind){
  const text=String(name||'');
  let logo;
  if(kind==='project' && text==='National Science and Technology Council, Taiwan')logo=['nstc.svg','National Science and Technology Council',362,55];
  if(kind==='award' && /Taiwan Institute of Chemical Engineers/.test(text))logo=['twiche.png','Taiwan Institute of Chemical Engineers',967,180];
  if(kind==='award' && /Smart Devices and Sustainable Energy/.test(text))logo=['sdse.png','Smart Devices and Sustainable Energy',1291,437];
  if(kind==='award' && /^20[0-9]{2} Taiwan Innotech Expo/.test(text))logo=['tie.png','Taiwan Innotech Expo',300,55];
  if(!logo)return '';
  const [file,alt,width,height]=logo;
  return `<div class="record-organization-logo"><img src="${/\/(publications|patents|news)\//.test(location.pathname)?'../':''}assets/images/institutions/${file}" alt="${alt}" width="${width}" height="${height}" loading="lazy" decoding="async"/></div>`;
}

/* GRB_PROJECT_FUNDING_START */
function formatProjectFunding(p){
  const amount=Number(p.fundingAmountTwd);
  if(!Number.isFinite(amount)||amount<=0)return '';
  return new Intl.NumberFormat('en-US',{style:'currency',currency:'TWD',maximumFractionDigits:0}).format(amount);
}
function normalizeProjectKeywords(value){
  const rows=Array.isArray(value)?value:String(value||'').split(/[;；、,，\n]+/);
  return [...new Set(rows.map(item=>String(item||'').trim()).filter(Boolean))];
}
function projectResearchDetails(p){
  const abstractZh=String(p.abstractZh||'').trim();
  const abstractEn=String(p.abstractEn||'').trim();
  const keywordsZh=normalizeProjectKeywords(p.keywordsZh);
  const keywordsEn=normalizeProjectKeywords(p.keywordsEn);
  if(!abstractZh&&!abstractEn&&!keywordsZh.length&&!keywordsEn.length)return '';
  const sections=[];
  if(abstractZh)sections.push(`<section class="project-detail-section" lang="zh-Hant"><h5>中文摘要</h5><p>${sci(abstractZh,p)}</p></section>`);
  if(abstractEn)sections.push(`<section class="project-detail-section" lang="en"><h5>English Abstract</h5><p>${sci(abstractEn,p)}</p></section>`);
  if(keywordsZh.length)sections.push(`<section class="project-detail-section" lang="zh-Hant"><h5>中文關鍵字</h5><div class="project-keywords">${keywordsZh.map(item=>`<span>${sci(item,p)}</span>`).join('')}</div></section>`);
  if(keywordsEn.length)sections.push(`<section class="project-detail-section" lang="en"><h5>English Keywords</h5><div class="project-keywords">${keywordsEn.map(item=>`<span>${sci(item,p)}</span>`).join('')}</div></section>`);
  const sourceUrl=normalizeExternalUrl(p.grbContentSourceUrl||p.grbSourceUrl||p.url);
  const source=sourceUrl?`<p class="project-detail-source">Source: <a href="${esc(sourceUrl)}" target="_blank" rel="noopener noreferrer">Government Research Bulletin (GRB) ↗</a></p>`:'<p class="project-detail-source">Source: Government Research Bulletin (GRB)</p>';
  return `<details class="project-research-details"><summary>Project abstracts and keywords <span lang="zh-Hant">／計畫摘要與關鍵字</span></summary><div class="project-detail-body">${sections.join('')}${source}</div></details>`;
}
function projectCard(p){
  const funding=formatProjectFunding(p);
  const totalFunding=p.fundingScope==='total';
  const fundingLabel=totalFunding?'Total funding':p.fundingSource==='GRB'?'GRB-reported funding':'Funding';
  const fundingRow=funding?`<p class="meta-row"><strong>${fundingLabel}:</strong> ${esc(funding)}${p.fundingAmountK?` <span lang="zh-Hant">（${totalFunding?'總經費':'本期經費'} ${esc(Number(p.fundingAmountK).toLocaleString())} 千元）</span>`:''}</p>`:'';
  const agency=p.agencyEn||p.agencyZh||'';
  const summary=p.scopeEn?`<p class="summary">${esc(p.scopeEn)}</p>`:'';
  const autoAdded=p.autoAddedFromGRB?'<span class="card-label">GRB auto-synced</span>':'';
  const details=projectResearchDetails(p);
  return `<article class="collection-card project-card"><div class="card-heading"><h4>${p.url?`<a href="${esc(p.url)}" target="_blank" rel="noopener">${sci(p.titleEn||p.titleZh,p)}</a>`:sci(p.titleEn||p.titleZh,p)}</h4><span class="date-badge">${esc(p.period||p.startYear)}</span></div>${p.titleZh?`<div class="local-title" lang="zh-Hant">${sci(p.titleZh,p)}</div>`:''}<div class="card-labels"><span class="card-label">${esc(p.status)}</span><span class="card-label">${esc(p.role)} · ${esc(p.roleZh)}</span>${p.number?`<span class="card-label">${esc(p.number)}</span>`:''}${autoAdded}</div>${agency?`<p>${esc(agency)}</p>`:''}${fundingRow}${summary}${details}${p.url?`<div class="card-actions"><a class="action" href="${esc(p.url)}" target="_blank" rel="noopener">Project record ↗</a></div>`:''}</article>`;
}
/* GRB_PROJECT_FUNDING_END */
function awardCard(a){return `<article class="collection-card">${recordOrganizationLogo(a.organizationEn,'award')}<div class="card-heading"><h4>${esc(a.titleEn)}</h4><span class="date-badge">${esc(a.date)}</span></div>${a.titleZh?`<div class="award-title-zh" lang="zh-Hant">${esc(a.titleZh)}</div>`:''}<p><strong>${esc(a.organizationEn)}</strong></p><p>${sci(a.workEn,a)}</p><p>${esc(a.recipientsEn)}</p><div class="card-labels"><span class="award-type">${esc(a.type)}</span></div>${a.url?`<div class="card-actions"><a class="action" href="${esc(a.url)}" target="_blank" rel="noopener">Award record ↗</a></div>`:''}</article>`}

function counts(rows){return rows.reduce((a,x)=>{const y=yearOf(x);if(y)a[y]=(a[y]||0)+1;return a},{})}
function niceMax(v){if(v<=4)return 4;if(v<=6)return 6;if(v<=10)return 10;return Math.ceil(v/5)*5}
function renderBarChart(el,series,onYear){
  if(!el)return;
  const years=[...new Set(series.flatMap(s=>Object.keys(s.values).map(Number)))].sort((a,b)=>a-b);
  const rawMax=Math.max(1,...series.flatMap(s=>Object.values(s.values)));
  const max=niceMax(rawMax);
  const ticks=[max,Math.round(max*2/3),Math.round(max/3),0];
  el.classList.toggle('all-series',series.length>1);
  el.innerHTML=`<div class="chart-scroll"><div class="chart-layout"><div class="chart-yaxis">${ticks.map(t=>`<span>${t}</span>`).join('')}</div><div class="chart-stage"><div class="chart-gridlines">${ticks.map(()=>'<span></span>').join('')}</div><div class="chart-columns">${years.map(y=>`<div class="chart-column"><div class="bar-group">${series.map(s=>{const v=s.values[y]||0;const h=v?Math.max(3,v/max*100):0;return `<button ${v===0?'disabled ':''}class="chart-bar bar-${s.key}" data-year="${y}" style="height:${h}%" title="${y}: ${v} ${esc(s.label.toLowerCase())}" type="button" aria-label="${y}, ${v} ${esc(s.label.toLowerCase())}">${v?`<span class="bar-value">${v}</span>`:''}</button>`}).join('')}</div><span class="chart-year">${y}</span></div>`).join('')}</div></div></div></div>`;
  if(onYear)$$('.chart-bar:not([disabled])',el).forEach(b=>b.addEventListener('click',()=>onYear(b.dataset.year)));
}
function singleChart(el,rows,onYear){renderBarChart(el,[{key:'publications',label:'records',values:counts(rows)}],onYear)}

function renderPublicationStackedChart(el,rows,onSelection,taxonomy={}){
  if(!el)return;
  const labels={...FALLBACK_CATEGORY_LABELS,...(taxonomy.categoryLabels||{})};
  const series=[
    {key:'DSSC',css:'dssc',label:labels.DSSC},
    {key:'PSC',css:'psc',label:labels.PSC},
    {key:'RFB',css:'rfb',label:labels.RFB},
    {key:'Other',css:'other',label:labels.Other}
  ];
  const publicationYears=rows.map(yearOf).filter(Boolean);
  if(!publicationYears.length){el.innerHTML='';return}
  const minYear=Math.min(...publicationYears),maxYear=Math.max(...publicationYears);
  const years=Array.from({length:maxYear-minYear+1},(_,i)=>minYear+i);
  const values={};
  years.forEach(y=>{values[y]={DSSC:0,PSC:0,RFB:0,Other:0,total:0}});
  rows.forEach(p=>{const y=yearOf(p);if(!values[y])return;const key=values[y][p.category]===undefined?'Other':p.category;values[y][key]+=1;values[y].total+=1});
  const max=niceMax(Math.max(1,...years.map(y=>values[y].total)));
  const ticks=[max,Math.round(max*2/3),Math.round(max/3),0];
  el.classList.add('publication-stacked-chart');
  el.innerHTML=`<div class="chart-scroll"><div class="chart-layout"><div class="chart-yaxis">${ticks.map(t=>`<span>${t}</span>`).join('')}</div><div class="chart-stage"><div class="chart-gridlines">${ticks.map(()=>'<span></span>').join('')}</div><div class="chart-columns">${years.map(y=>{
    const total=values[y].total;
    const totalHeight=total/max*100;
    const segments=series.map(s=>{
      const v=values[y][s.key];
      if(!v)return '';
      const pct=total?v/total*100:0;
      const showValue=pct>=16;
      return `<button class="stacked-segment segment-${s.css}" data-year="${y}" data-category="${s.key}" style="flex:${v}" type="button" title="${y}: ${v} ${esc(s.label)} (${pct.toFixed(1)}%)" aria-label="${y}, ${v} ${esc(s.label)}, ${pct.toFixed(1)} percent">${showValue?`<span>${v}</span>`:''}</button>`;
    }).join('');
    return `<div class="chart-column"><div class="stacked-column-area">${total?`<span class="stacked-total" style="bottom:calc(${totalHeight}% + 3px)">${total}</span>`:''}<div class="stacked-bar" style="height:${totalHeight}%">${segments}</div></div><span class="chart-year">${y}</span></div>`;
  }).join('')}</div></div></div></div>`;
  const legend=$('#publicationChartLegend');
  if(legend)legend.innerHTML=series.map(s=>`<span class="legend-${s.css}">${esc(s.label)}</span>`).join('');
  if(onSelection)$$('.stacked-segment',el).forEach(b=>b.addEventListener('click',()=>onSelection(b.dataset.year,b.dataset.category)));
}

async function combinedChart(){
  const el=$('#combinedYearChart');if(!el)return;
  const [p,pa,pr,a]=await Promise.all(['publications','patents','projects','awards'].map(loadData));
  const corePublications=p.filter(record=>record.analytics?.coreJournalCount===true);
  const all=[{key:'publications',label:'Core journal publications',values:counts(corePublications)},{key:'patents',label:'Patents',values:counts(pa)},{key:'projects',label:'Projects',values:counts(pr)},{key:'awards',label:'Awards',values:counts(a)}];
  const legend=$('#combinedChartLegend'),caption=$('#combinedChartCaption');
  function draw(mode){
    const selected=mode==='all'?all:[all[0]];
    renderBarChart(el,selected);
    el.setAttribute('aria-label',mode==='all'?'Core journal publications, patents, projects and awards by year':'Core journal publications by year');
    legend.innerHTML=selected.map(s=>`<span class="legend-${s.key}">${s.label}</span>`).join('');
    caption.textContent=mode==='all'?'Grouped annual counts for core journal publications, patents, projects and awards.':'Core journal publication counts by year. Switch to “All outputs” to compare publications, patents, projects and awards.';
    $$('[data-chart-mode]').forEach(b=>{const active=b.dataset.chartMode===mode;b.classList.toggle('is-active',active);b.setAttribute('aria-pressed',active)});
  }
  $$('[data-chart-mode]').forEach(b=>b.addEventListener('click',()=>draw(b.dataset.chartMode)));
  draw('publications');
}

async function researchCharts(){
  if(!$('#yearChart'))return;
  const [raw,taxonomy]=await Promise.all([loadData('publications'),loadData('publication_taxonomy').catch(()=>({}))]);
  const p=enrichPublications(raw,taxonomy).filter(record=>record.analytics?.coreJournalCount===true);
  singleChart($('#yearChart'),p);
  const t=p.reduce((a,x)=>(a[x.categoryLabel]=(a[x.categoryLabel]||0)+1,a),{}),max=Math.max(...Object.values(t),1);
  $('#topicList').innerHTML=Object.entries(t).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).map(([n,v])=>`<div class="topic-row"><span>${esc(n)}</span><span class="topic-track"><span class="topic-fill" style="display:block;width:${v/max*100}%"></span></span><strong>${v}</strong></div>`).join('');
}

const COLLECTION_FIELDS = {
  q:'searchInput', journal:'journalFilter', theme:'topicFilter', series:'seriesFilter',
  presentation:'presentationFilter', document:'documentFilter',
  view:'patentViewFilter', jurisdiction:'jurisdictionFilter', type:'patentTypeFilter',
  stage:'statusFilter', assignee:'assigneeFilter', agency:'agencyFilter', role:'roleFilter', sort:'sortFilter'
};

function fillChoices(el, choices, first) {
  if (!el) return;
  el.innerHTML = `<option value="">${esc(first)}</option>` + choices.map(([value, label]) =>
    `<option value="${esc(value)}">${esc(label)}</option>`).join('');
}

function projectYears(record) {
  const periodYears = String(record.period || '').match(/\b(?:19|20)\d{2}\b/g) || [];
  const start = Number(record.startDate?.slice(0,4) || record.startYear || periodYears[0]);
  const end = Number(record.endDate?.slice(0,4) || periodYears.at(-1) || start);
  if (!start || start > end || end > 9999) return [];
  return Array.from({length:end-start+1}, (_,i) => start+i);
}

const taipeiDate = new Intl.DateTimeFormat('sv-SE', {
  timeZone:'Asia/Taipei', year:'numeric', month:'2-digit', day:'2-digit'
});

function projectStatus(record, today) {
  const {startDate, endDate, status} = record;
  if (status && !['Upcoming','Ongoing','Completed'].includes(status)) return status;
  if (startDate && today < startDate) return 'Upcoming';
  if (endDate && today > endDate) return 'Completed';
  return startDate && endDate ? 'Ongoing' : status || '';
}

function projectRole(record) {
  if (['共同主持人','共同計畫主持人'].includes(record.roleZh) || /^co[- ]?(?:principal investigator|pi)$/i.test(record.role)) return 'co-pi';
  if (record.roleZh === '計畫主持人' || /^(?:principal investigator|pi)$/i.test(record.role)) return 'pi';
  return '';
}

function projectFunding(record) {
  const twd = record.fundingAmountTwd;
  const hasTwd = twd != null && String(twd).trim() !== '';
  const raw = hasTwd ? twd : record.fundingAmountK;
  if (raw == null || typeof raw === 'boolean' || !String(raw).trim()) return null;
  const value = Number(raw) * (hasTwd ? 1 : 1000);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

function collectionSearchText(record, name) {
  let fields;
  if (name === 'publications') {
    const c = record.conference || {};
    fields = [record.id, record.title, record.titleZh, record.titleEn, record.authors, record.authorships?.map(a=>[a.name,a.nameZh,a.sourceName]),
      record.journal, record.doi, c.name, c.nameEn, c.nameZh, c.nameJa, c.presentationCode, c.acronym, c.acronym?.replace(/[\s-]+/g,''), c.location, c.startDate, record.seriesName];
  } else if (name === 'projects') {
    fields = [record.titleEn,record.titleZh,record.number,record.keywordsEn,record.keywordsZh,record.agencyEn,record.agencyZh];
  } else if (name === 'patents') {
    fields = [record.titleEn,record.titleZh,record.family?.titleEn,record.family?.titleZh,record.number,record.canonicalId,
      record.applicationNumber,record.aliases,record.inventors?.map(p=>[p.nameEn,p.nameZh]),record.inventorsEn,record.assigneeEn,record.assigneeZh];
  } else return JSON.stringify(record).toLowerCase();
  return fields.flat(Infinity).filter(Boolean).join(' ').normalize('NFKC').toLowerCase();
}

function renderCollectionRows(items, mode, card, date, listClass='') {
  const list = rows => `<div class="collection-list ${listClass}">${rows.map(card).join('')}</div>`;
  if (!mode.startsWith('date-')) return list(items);
  const groups = new Map();
  for (const row of items) {
    const year = date(row).slice(0,4) || 'Year unavailable';
    if (!groups.has(year)) groups.set(year, []);
    groups.get(year).push(row);
  }
  return [...groups].map(([year,rows]) => `<section class="year-group"><div class="year-heading"><h3>${esc(year)}</h3><span>${rows.length} ${listClass ? (rows.length===1?'family':'families') : (rows.length===1?'record':'records')}</span></div>${list(rows)}</section>`).join('');
}

function compareCollectionRows(a,b,mode,title,date) {
  const dateOrder = compareDates(date(a),date(b),mode);
  const titleOrder = compareTitles(title(a),title(b),mode);
  if (mode === 'funding-desc') return compareValues(projectFunding(a),projectFunding(b)) || dateOrder || titleOrder;
  return mode.startsWith('title-') ? titleOrder || dateOrder : dateOrder || titleOrder;
}

async function initCollection() {
  const root = $('[data-collection]');
  if (!root) return;
  const name = root.dataset.collection;
  const category = root.dataset.publicationType;
  const raw = await loadData(name);
  let rows = raw, taxonomy = {}, series = [];
  if (name === 'publications') {
    const typed = raw.filter(p => (p.publicationType || 'international-journal') === category);
    if (category === 'thesis') {
      rows = enrichPublications(typed);
    } else {
      const sources = ['publication_taxonomy','mendeley_metrics','unpaywall','crossref_publication_metrics','openalex_publication_metrics'];
      const data = await Promise.all(sources.map(source => loadData(source).catch(()=>({}))));
      taxonomy = data[0];
      rows = enrichPublications(typed, ...data);
      if (category === 'conference') {
        series = await loadData('conference_series');
        const editions = new Map(series.flatMap(s => s.editions.map(edition=>[edition,s])));
        for (const record of rows) {
          const match = editions.get(record.conference?.acronym);
          record.seriesId = match?.id;
          record.seriesName = match ? `${match.name} (${match.acronym})` : '';
        }
      }
    }
  } else if (name === 'patents') {
    const [metadata,families] = await Promise.all([loadData('patent_metadata').catch(()=>({})),loadData('patent_families').catch(()=>[])]);
    rows = enrichPatents(raw,metadata,families);
  }
  const controls = {};
  for (const [key,id] of Object.entries(COLLECTION_FIELDS)) {
    const el = $('#'+id);
    if (el) controls[key === 'stage' && name === 'projects' ? 'status' : key] = el;
  }
  const value = key => controls[key]?.value || '';
  const container = $('#collectionContainer'), count = $('#resultCount'), unit = $('#resultUnit'), empty = $('#emptyState');
  const collectionDates = {publications:publicationDate, patents:patentDocumentDate, projects:p=>String(p.startDate || p.startYear || '')};
  const date = collectionDates[name] || (p=>String(p.sortDate || p.date || p.year || ''));
  const title = p => p.titleEn || p.titleZh || p.title || '';
  const yearsOf = name === 'projects' ? projectYears : p => [Number(date(p).slice(0,4)) || yearOf(p)];
  const filterYears = category === 'conference' ? p => [Number(publicationDate(p).slice(0,4))] : yearsOf;
  const yearFilter = initYearFilter($('#yearFilter'),rows.flatMap(filterYears),changed);
  const distinct = get => [...new Set(rows.map(get).filter(Boolean))];
  if (name==='publications' && category!=='international-journal' && controls.sort) {
    for (const option of Array.from(controls.sort.options || [])) {
      if (PUBLICATION_METRIC_SORTS[option.value] && !rows.some(p=>publicationSortValue(p,option.value)!==null)) option.remove();
    }
  }
  if (controls.theme) {
    if (name === 'publications') fillPublicationThemeSelect(controls.theme,taxonomy);
    else fillSelect(controls.theme,rows.map(p=>p.topic),'All themes','alpha');
  }
  if (controls.journal) {
    const collator = new Intl.Collator(category === 'chinese-journal' ? 'zh-Hans-u-co-pinyin' : 'en', {sensitivity:'base'});
    fillChoices(controls.journal,distinct(p=>p.journal).sort(collator.compare).map(j=>[j,j]),'All journals');
  }
  if (controls.series) {
    const totals = new Map();
    for (const p of rows) totals.set(p.seriesId,(totals.get(p.seriesId) || 0)+1);
    const options = series.filter(s=>totals.has(s.id)).sort((a,b)=>a.name.localeCompare(b.name)).map(s=>
      [s.id,`${s.name} (${s.acronym}) · ${totals.get(s.id)} ${totals.get(s.id)===1?'paper':'papers'}`]);
    fillChoices(controls.series,options,'All conferences');
    fillSelect(controls.presentation,distinct(p=>p.conference?.presentationType),'All presentation types','alpha');
    const types = {'conference-abstract':'Conference abstract','conference-extended-abstract':'Conference extended abstract',
      'conference-full-paper':'Full conference manuscript','proceedings-paper':'Proceedings paper','other':'Other'};
    fillChoices(controls.document,distinct(p=>p.documentType).sort().map(type=>[type,types[type] || type]),'All document types');
  }
  if (name === 'patents') {
    fillSelect(controls.jurisdiction,distinct(p=>p.jurisdiction),'All jurisdictions','alpha');
    fillSelect(controls.stage,distinct(p=>p.documentStage || p.status),'All stages','alpha');
    fillSelect(controls.assignee,distinct(p=>p.assigneeEn || p.assigneeZh),'All assignees','alpha');
    fillChoices(controls.type,[['Invention patent','Invention patent'],['Utility model','Utility model']],'All patent types');
    for (const [id,total] of Object.entries({patentDocumentTotal:rows.length,patentFamilyTotal:distinct(p=>p.familyId || p.canonicalId || p.number).length,
      patentGrantedTotal:rows.filter(p=>p.documentStage==='Granted').length,patentApplicationTotal:rows.filter(p=>p.documentStage==='Published application').length})) {
      const element=$('#'+id);
      if (element) element.textContent=total;
    }
  }

  let day = '';
  function refreshProjects() {
    day = taipeiDate.format(new Date());
    rows = raw.map(p=>({...p, status:projectStatus(p,day), roleKey:projectRole(p)}));
    const previous = value('status');
    const statuses = [...new Set(['Ongoing','Completed',...distinct(p=>p.status)])];
    fillChoices(controls.status,statuses.map(s=>[s,s]),'All statuses');
    if (statuses.includes(previous)) controls.status.value=previous;
  }
  if (name === 'projects') {
    refreshProjects();
    fillSelect(controls.agency,distinct(p=>p.agencyEn || p.agencyZh),'All agencies','alpha');
    fillChoices(controls.role,[['pi','Principal Investigator · 計畫主持人'],['co-pi','Co-Principal Investigator · 共同主持人']],'All roles');
    let timer;
    function checkDay() {
      if (taipeiDate.format(new Date()) !== day) { refreshProjects(); changed(); }
      window.clearTimeout(timer);
      timer=window.setTimeout(checkDay, Date.parse(day+'T00:00:00+08:00')+86400000-Date.now()+100);
    }
    timer=window.setTimeout(checkDay,0);
    document.addEventListener('visibilitychange',()=>{if (!document.hidden) checkDay();});
    window.addEventListener('pageshow',checkDay);
  }
  const matches = (key,actual) => !value(key) || value(key)===actual;
  const card = {publications:publicationCard,patents:patentCard,projects:projectCard,awards:awardCard}[name];
  function render() {
    const mode = value('sort') || 'date-desc';
    const selected = new Set(yearFilter.selectedYears());
    const terms = value('q').trim().normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean);
    const list = rows.filter(p=>{
      if (selected.size && !filterYears(p).some(y=>selected.has(y))) return false;
      if (terms.length) {
        const text=collectionSearchText(p,name);
        if (!terms.every(t=>text.includes(t))) return false;
      }
      return matches('journal',p.journal) && matches('series',p.seriesId) &&
        matches('presentation',p.conference?.presentationType) && matches('document',p.documentType) &&
        (!value('theme') || (name==='publications'?publicationMatchesTheme(p,value('theme')):p.topic===value('theme'))) &&
        matches('jurisdiction',p.jurisdiction) && matches('stage',p.documentStage || p.status) &&
        matches('type',p.patentType) && matches('assignee',p.assigneeEn || p.assigneeZh) &&
        matches('agency',p.agencyEn || p.agencyZh) && matches('role',p.roleKey) && matches('status',p.status);
    });
    empty.hidden=Boolean(list.length);
    if (name==='patents' && value('view')==='families') {
      const byFamily=new Map();
      for (const p of list) {
        const key=p.familyId || p.canonicalId || p.number;
        if (!byFamily.has(key)) byFamily.set(key,[]);
        byFamily.get(key).push(p);
      }
      const groups=[...byFamily.values()];
      const familyTitle=g=>isSinglePatentFamily(g) ? title(g[0]) : g[0].family?.titleEn || title(g[0]);
      groups.sort((a,b)=>compareCollectionRows(a,b,mode,familyTitle,patentFamilyPrimaryDate));
      container.innerHTML=renderCollectionRows(groups,mode,patentFamilyCard,patentFamilyPrimaryDate,'patent-family-results');
      if(count) count.textContent=groups.length;
      if(unit) unit.textContent=groups.length===1?'family shown':'families shown';
    } else {
      list.sort((a,b)=>name==='publications'?comparePublications(a,b,mode):compareCollectionRows(a,b,mode,title,date));
      const metric = name==='publications' && PUBLICATION_METRIC_SORTS[mode];
      const note = metric ? `<p class="chart-note">Highest ${esc(metric.label)} first. Equal values use the newest year first. Records without this metric appear last.</p>` : '';
      container.innerHTML=note+renderCollectionRows(list,mode,card,date);
      if(count) count.textContent=list.length;
      if(unit) unit.textContent=name==='patents'?'documents shown':'shown';
    }
  }
  const shareFilters = name !== 'awards';
  const defaultValue = key => key==='sort'?'date-desc':key==='view'?'families':'';
  function restore() {
    const params=new URL(window.location.href).searchParams;
    for (const [key,el] of Object.entries(controls)) {
      el.value=params.get(key) || defaultValue(key);
      if (!el.value) el.value=defaultValue(key);
    }
    yearFilter.setYears(params.getAll('year'));
  }
  function changed() {
    if (shareFilters) {
      const url=new URL(window.location.href);
      url.searchParams.delete('year');
      for (const y of yearFilter.selectedYears()) url.searchParams.append('year',String(y));
      for (const key of Object.keys(controls)) {
        if (value(key) && value(key)!==defaultValue(key)) url.searchParams.set(key,value(key));
        else url.searchParams.delete(key);
      }
      if (url.hash.startsWith('#pub-')) url.hash='';
      window.history.replaceState({...window.history.state,collectionPosition:null},'',url);
    }
    render();
  }
  function selectChart(year,categoryKey) {
    yearFilter.setYear(year);
    if (controls.theme && categoryKey) controls.theme.value='category:'+categoryKey;
    changed();
    $('.filter-bar')?.scrollIntoView({behavior:'smooth',block:'center'});
  }
  const chart=$('#collectionYearChart');
  if (category==='international-journal') renderPublicationStackedChart(chart,rows.filter(p=>p.analytics?.coreJournalCount===true),selectChart,taxonomy);
  else if (name==='projects') {
    const active={};
    for (const p of rows) for (const year of projectYears(p)) active[year]=(active[year] || 0)+1;
    renderBarChart(chart,[{key:'projects',label:'active projects',values:active}],selectChart);
  } else if (chart) singleChart(chart,rows,selectChart);
  for (const [key,el] of Object.entries(controls)) el.addEventListener(key==='q'?'input':'change',changed);
  $('#clearFilters')?.addEventListener('click',()=>{
    yearFilter.setYear(null);
    for (const [key,el] of Object.entries(controls)) el.value=defaultValue(key);
    changed();
  });
  if (shareFilters) {
    restore();
    window.addEventListener('popstate',()=>{restore(); render(); restorePublicationPosition();});
  }
  render();
  if (name==='publications') restorePublicationPosition();
}

async function copyText(value){
  if(navigator.clipboard&&window.isSecureContext){
    await navigator.clipboard.writeText(value);
    return;
  }
  const area=document.createElement('textarea');
  area.value=value;
  area.setAttribute('readonly','');
  area.style.position='fixed';
  area.style.opacity='0';
  document.body.appendChild(area);
  area.select();
  const ok=document.execCommand('copy');
  area.remove();
  if(!ok)throw new Error('Copy failed');
}
function closeShareMenus(except=null){
  $$('.share-menu:not([hidden])').forEach(menu=>{
    if(menu===except)return;
    menu.hidden=true;
    menu.closest('.share-wrap')?.querySelector('.share-trigger')?.setAttribute('aria-expanded','false');
  });
}
function publicationInteractions(){
  document.addEventListener('click',async event=>{
    const analytics=analyticsEventFor(event.target);
    if(analytics)sendAnalyticsEvent(analytics.name,analytics.element);
    const trigger=event.target.closest('[data-share-url]');
    if(trigger){
      event.preventDefault();
      const title=trigger.dataset.shareTitle||document.title;
      const text=trigger.dataset.shareText||'';
      const url=trigger.dataset.shareUrl||window.location.href;
      if(typeof navigator.share==='function'){
        try{await navigator.share({title,text,url});return}
        catch(error){if(error?.name==='AbortError')return}
      }
      const menu=document.getElementById(trigger.getAttribute('aria-controls'));
      if(!menu)return;
      const opening=menu.hidden;
      closeShareMenus(menu);
      menu.hidden=!opening;
      trigger.setAttribute('aria-expanded',String(opening));
      if(opening)menu.querySelector('[role="menuitem"]')?.focus();
      return;
    }
    const copyButton=event.target.closest('[data-copy-share-url]');
    if(copyButton){
      event.preventDefault();
      const original=copyButton.textContent;
      try{
        await copyText(copyButton.dataset.copyShareUrl||window.location.href);
        copyButton.textContent='✓ Link copied';
      }catch(error){
        copyButton.textContent='Copy failed';
      }
      setTimeout(()=>{copyButton.textContent=original;closeShareMenus()},1500);
      return;
    }
    if(!event.target.closest('.share-wrap'))closeShareMenus();
  });
  document.addEventListener('keydown',event=>{
    if(event.key!=='Escape')return;
    const open=$('.share-menu:not([hidden])');
    const trigger=open?.closest('.share-wrap')?.querySelector('.share-trigger');
    closeShareMenus();
    trigger?.focus();
  });
  window.addEventListener('hashchange',focusHashPublication);
}
function focusHashPublication(){
  let id='';
  try{id=decodeURIComponent(window.location.hash.slice(1))}catch(error){return}
  if(!id||!id.startsWith('pub-'))return;
  const target=document.getElementById(id);
  if(!target)return;
  $$('.publication-card.shared-target').forEach(card=>card.classList.remove('shared-target'));
  target.classList.add('shared-target');
  target.scrollIntoView({behavior:'smooth',block:'center'});
  window.setTimeout(()=>target.classList.remove('shared-target'),5000);
}

const PUBLICATION_QUERY_KEYS = ['q','year','journal','theme','series','presentation','document','sort'];

function copyPublicationFilters(target, source) {
  for (const key of PUBLICATION_QUERY_KEYS) {
    for (const value of source.searchParams.getAll(key)) target.searchParams.append(key,value);
  }
  return target;
}

function detailListLink(canonical) {
  return copyPublicationFilters(new URL(canonical),new URL(window.location.href)).href;
}

function restorePublicationPosition() {
  const saved=window.history.state?.collectionPosition;
  if (!saved || saved.url!==window.location.href) {
    requestAnimationFrame(focusHashPublication);
    return;
  }
  requestAnimationFrame(()=>{
    const card=document.getElementById(saved.id);
    const y=card ? window.scrollY+card.getBoundingClientRect().top-saved.offset : saved.y;
    window.scrollTo({top:y,behavior:'instant'});
  });
}

function publicationReturnNavigation() {
  const bookmarks=$('#publication-bookmarks');
  if (bookmarks) {
    const records=JSON.parse(bookmarks.textContent);
    const follow=()=>{
      const hash=location.hash.slice(1);
      const params=new URL(location.href).searchParams;
      const key=Object.hasOwn(records,hash) ? records[hash] : params.get('type') || params.get('publicationType');
      const section=hash.startsWith('publication-section-') ? hash : 'publication-section-'+(key || '');
      const link=document.getElementById(section);
      if (!link?.matches('.publication-directory a')) return;
      const target=copyPublicationFilters(new URL(link.href),new URL(location.href));
      if (Object.hasOwn(records,hash)) target.hash=hash;
      location.replace(target.href);
    };
    follow();
    window.addEventListener('hashchange',follow);
  }
  const container=$('[data-publication-type] #collectionContainer');
  if (container) container.addEventListener('click', event=>{
    const link=event.target.closest('a[href]'), card=link?.closest('article[id]');
    if (!card || event.button!==0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const url=new URL(link.href);
    if (url.origin!==location.origin || !url.pathname.endsWith('/publications/'+card.id.slice(4)+'.html')) return;
    const position={url:location.href,id:card.id,offset:card.getBoundingClientRect().top,y:window.scrollY};
    window.history.replaceState({...window.history.state,collectionPosition:position},'');
    try { sessionStorage.setItem('publication-list-visit',JSON.stringify({from:location.href.split('#')[0],to:link.href})); } catch {}
  });
  const back=$('a.publication-return');
  if (!back) return;
  const target=copyPublicationFilters(new URL(back.href),new URL(location.href));
  back.href=target.href;
  // Only traverse history when this tab actually arrived from the matching list.
  let from=window.history.state?.publicationFrom;
  try {
    const visit=JSON.parse(sessionStorage.getItem('publication-list-visit') || 'null');
    if (visit?.to===location.href && visit.from===document.referrer.split('#')[0]) {
      from=visit.from;
      sessionStorage.removeItem('publication-list-visit');
    }
  } catch {}
  if (from && new URL(from).origin===target.origin && new URL(from).pathname===target.pathname && window.history.length>1) {
    window.history.replaceState({...window.history.state,publicationFrom:from},'');
    back.addEventListener('click',event=>{
      if(event.button===0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey){
        event.preventDefault();
        window.history.back();
      }
    });
  }
}

function navigationInteractions(){
  const toggle=$('.nav-toggle'),nav=$('.site-nav'),menu=$('.publication-menu');
  toggle?.addEventListener('click',()=>{
    const open=nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded',String(open));
    if (!open && menu) menu.open=false;
  });
  $$('.site-nav a').forEach(a=>a.addEventListener('click',()=>{
    nav.classList.remove('open');
    toggle?.setAttribute('aria-expanded','false');
    if (menu) menu.open=false;
  }));
  if (menu) {
    document.addEventListener('click',event=>{if (!menu.contains(event.target)) menu.open=false;});
    menu.addEventListener('focusout',event=>{if (event.relatedTarget && !menu.contains(event.relatedTarget)) menu.open=false;});
  }
  document.addEventListener('keydown',event=>{
    if(event.key!=='Escape') return;
    if(menu?.open){menu.open=false;menu.querySelector('summary').focus();}
    else if(nav?.classList.contains('open')){nav.classList.remove('open');toggle?.setAttribute('aria-expanded','false');toggle?.focus();}
  });
}

let resolvePublicationCollection;
window.publicationCollectionReady = new Promise(resolve => { resolvePublicationCollection = resolve; });
document.addEventListener('DOMContentLoaded',async()=>{
  try {
  if(authorCardsOnly)return await initAuthorCards();
  setNavigation();
  navigationInteractions();
  publicationReturnNavigation();
  publicationInteractions();
  initMeta();
  initOutputCounts().catch(console.error);
  combinedChart().catch(console.error);
  researchCharts().catch(console.error);
  await initAuthorCards();
  await initCollection();
  } catch (error) { console.error(error); }
  finally { resolvePublicationCollection(); }
});

/* PUBLICATION_AUTHORSHIP_APP_START */
(() => {
  'use strict';
  if (authorCardsOnly || window.__publicationAuthorshipsLoaded) return;
  window.__publicationAuthorshipsLoaded = true;

  const normalize = value => String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '');
  const slugify = value => String(value || 'publication').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'publication';
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const escapeAttr = escapeHtml;

  let publications = [];
  let bySlug = new Map();

  function affiliationText(row) {
    if((row?.source==='publisher-verified'||row?.sources?.includes('user-provided manuscript')) && row.raw)return String(row.raw).replace(/\s+/g,' ').trim();
    const address = row?.address || row?.raw;
    const values = [row?.department, row?.institution, address, ...(!address ? [row?.city, row?.countryCode] : [])]
      .map(value => String(value || '').trim())
      .filter(Boolean);
    const seen = new Set();
    return values.filter(value => {
      const key = normalize(value) || value.toLocaleLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    }).join(', ');
  }

  function markerParts(authorship, affiliationMap) {
    const parts = [];
    if (authorship?.isEqualContributor === true) parts.push({text:'†', label:'Equal contribution'});
    if (authorship?.isCorresponding === true) parts.push({text:'*', label:'Corresponding author'});
    for (const id of authorship?.affiliationIds || []) {
      const label = affiliationMap.get(id)?.label;
      if (label) parts.push({text:label, label:`Affiliation ${label}`});
    }
    return parts;
  }

  function markerHtml(authorship, affiliationMap) {
    const parts = markerParts(authorship, affiliationMap);
    if (!parts.length) return '';
    const text = parts.map(part => part.text).join(',');
    const label = parts.map(part => part.label).join('; ');
    return `<sup class="author-affiliation-ref" aria-label="${escapeAttr(label)}" title="${escapeAttr(label)}">${escapeHtml(text)}</sup>`;
  }

  function renderName(name) {
    if (window.AuthorCards?.render) {
      const rendered = window.AuthorCards.render(name);
      if (rendered) return rendered;
    }
    const mine = ['weihaochiu','chiuweihao','whchiu'].includes(normalize(name));
    return `<span class="author-name${mine ? ' me' : ''}">${escapeHtml(name)}</span>`;
  }

  function renderAuthors(publication) {
    const affiliations = new Map((publication.affiliations || []).map(row => [String(row.id || ''), row]));
    const rows = Array.isArray(publication.authorships) && publication.authorships.length
      ? publication.authorships
      : (publication.authors || []).map((name, index) => ({name, authorOrder:index + 1, affiliationIds:[]}));
    return rows.map(row => `<span class="publication-author">${renderName(row.name)}${markerHtml(row, affiliations)}</span>`).join(', ');
  }

  function renderAffiliations(publication, open = false) {
    const rows = publication.affiliations || [];
    const authorships = publication.authorships || [];
    if (!rows.length && !authorships.some(row => row?.isEqualContributor === true || row?.isCorresponding === true)) return '';
    const affiliationRows = rows.map(row => {
      const text = affiliationText(row);
      if (!text) return '';
      return `<li class="affiliation-entry"><span class="affiliation-label">${escapeHtml(row.label || '')}</span><span>${escapeHtml(text)}</span></li>`;
    }).filter(Boolean).join('');
    const equal = authorships.some(row => row?.isEqualContributor === true);
    const corresponding = authorships.filter(row => row?.isCorresponding === true);
    const legend = [
      equal ? '<li><span class="author-role-marker">†</span><span>These authors contributed equally.</span></li>' : '',
      corresponding.length ? '<li><span class="author-role-marker">*</span><span>Corresponding author' + (corresponding.length > 1 ? 's' : '') + ': ' + corresponding.map(row => escapeHtml(row.name)).join(', ') + '.</span></li>' : ''
    ].filter(Boolean).join('');
    return `<details class="publication-affiliations"${open ? ' open' : ''}><summary>Author affiliations and roles</summary>${affiliationRows ? `<ol class="affiliation-list">${affiliationRows}</ol>` : ''}${legend ? `<ul class="author-role-legend">${legend}</ul>` : ''}</details>`;
  }

  function cardPublication(card) {
    const id = String(card.id || '').replace(/^pub-/, '');
    if (id && bySlug.has(id)) return bySlug.get(id);
    const metaDoi = document.querySelector('meta[name="citation_doi"]')?.content;
    if (metaDoi && card.classList.contains('publication-detail')) return bySlug.get(slugify(metaDoi));
    const doiLink = [...card.querySelectorAll('a[href*="doi.org/"]')].map(a => a.href.split('doi.org/')[1]).find(Boolean);
    return doiLink ? bySlug.get(slugify(decodeURIComponent(doiLink))) : null;
  }

  function enhanceCard(card) {
    const publication = cardPublication(card);
    if (!publication) return;
    const authors = card.querySelector('.authors');
    if (!authors) return;
    const signature = JSON.stringify(publication.authorships || publication.authors || []);
    if (card.dataset.authorshipSignature === signature) return;
    authors.classList.add('publication-authors');
    authors.innerHTML = renderAuthors(publication);
    card.querySelectorAll('.publication-affiliations').forEach(block => block.remove());
    const detail = card.classList.contains('publication-detail');
    const wrapper = document.createElement('div');
    wrapper.innerHTML = renderAffiliations(publication, detail);
    const affiliationBlock = wrapper.firstElementChild;
    if (affiliationBlock) {
      const journal = card.querySelector('.journal');
      (journal || authors).insertAdjacentElement('afterend', affiliationBlock);
    }
    card.dataset.authorshipSignature = signature;
    window.AuthorCards?.init?.();
  }

  function enhanceAll(root = document) {
    root.querySelectorAll?.('.publication-card').forEach(enhanceCard);
  }

  async function load() {
    try {
      await window.AuthorCards?.ready;
      publications = await loadData('publications');
      bySlug = new Map(publications.map(publication => [publicationSlug(publication), publication]));
      for (const publication of publications) {
        if (publication.doi) bySlug.set(slugify(publication.doi), publication);
      }
      enhanceAll();
      const observer = new MutationObserver(mutations => {
        for (const mutation of mutations) {
          for (const node of mutation.addedNodes) {
            if (node.nodeType === Node.ELEMENT_NODE) enhanceAll(node.matches?.('.publication-card') ? node.parentElement : node);
          }
        }
      });
      observer.observe(document.body, {childList:true, subtree:true});
    } catch (error) {
      console.warn('Publication authorship metadata could not be loaded.', error);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', load, {once:true});
  else load();
})();
/* PUBLICATION_AUTHORSHIP_APP_END */

/* Official research attention widgets; shared by list and generated detail pages. */
(() => {
  const source = document.currentScript?.src;
  if (authorCardsOnly || !source) return;
  const script = document.createElement('script');
  script.src = new URL('publication-attention.js?v=20261023-4', source).href;
  script.defer = true;
  document.head.appendChild(script);
})();
