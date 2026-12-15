(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.PublicationAuthors=api;
})(typeof window==='object'?window:globalThis,function(){
  'use strict';

  function normalizeName(value){
    return String(value||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
  }

  function createDirectory(authors=[]){
    const byId=new Map(),byName=new Map();
    authors.forEach(author=>{
      if(!author.id)return;
      byId.set(String(author.id),author);
      [author.name,author.displayName,author.nameZh,...(author.aliases||[])].forEach(name=>{
        const key=normalizeName(name);
        if(!key)return;
        if(!byName.has(key))byName.set(key,author);
        else if(byName.get(key)?.id!==author.id)byName.set(key,null);
      });
    });
    return{byId,byName};
  }

  function publicationAuthors(publication,directory){
    const people=new Map();
    (publication.authors||[]).forEach((raw,index)=>{
      const name=String(raw||'').trim(),key=normalizeName(name);
      if(!key)return;
      const structured=publication.authorships?.[index];
      const reference=normalizeName(structured?.name)===key?structured:null;
      const author=directory.byId.get(String(reference?.authorId||''))||directory.byName.get(key)||null;
      const id=String(author?.id||`unsynced-${key}`);
      if(!people.has(id))people.set(id,{id,author,name:String(author?.displayName||author?.name||name),rawNames:[]});
      people.get(id).rawNames.push(name);
    });
    return[...people.values()];
  }

  const ownerId='wei-hao-chiu';
  const publicationTypes=new Map([
    ['international-journal','international'],
    ['chinese-journal','chinese'],
    ['conference','conference']
  ]);

  function collaborationCounts(authors,publications,patents=[]){
    const directory=createDirectory(authors);
    const counts=new Map();
    directory.byId.forEach((_,id)=>counts.set(id,{
      total:0,international:0,chinese:0,conference:0,
      documents:new Set(),families:new Set()
    }));
    for(const paper of publications){
      const type=publicationTypes.get(paper.publicationType);
      if(!type||paper.analytics?.excludeFromResearchAnalytics===true)continue;
      // publicationAuthors resolves aliases and returns each author ID once per paper.
      const people=publicationAuthors(paper,directory);
      if(!people.some(person=>person.id===ownerId))continue;
      for(const {id} of people){
        if(id===ownerId||!counts.has(id))continue;
        const entry=counts.get(id);
        entry[type]++;
        entry.total++;
      }
    }
    for(const patent of patents){
      const inventors=patent.inventors||[];
      const documentId=patent.canonicalId||patent.number;
      if(!documentId||!inventors.some(person=>person.personId===ownerId))continue;
      for(const {personId} of inventors){
        const entry=counts.get(personId);
        if(!entry)continue;
        entry.documents.add(documentId);
        entry.families.add(patent.familyId||documentId);
      }
    }
    return counts;
  }

  function pendingAuthors(publications,directory){
    const rows=new Map();
    publications.forEach(publication=>publicationAuthors(publication,directory).forEach(person=>{
      const status=String(person.author?.status||'not-synchronized').toLowerCase();
      if(status==='verified')return;
      const row=rows.get(person.id)||{...person,status,publications:new Map()};
      const key=String(publication.id||publication.doi||`${publication.title||''}|${publication.year||''}`);
      row.publications.set(key,publication);
      rows.set(person.id,row);
    }));
    return[...rows.values()];
  }

  function collaborationGraph(publications,directory,{mode='ego',egoId='wei-hao-chiu'}={}){
    const nodeMap=new Map(),edgeMap=new Map();
    publications.forEach(publication=>{
      const people=publicationAuthors(publication,directory),year=Number(publication.year)||Number(String(publication.date||'').slice(0,4));
      people.forEach(person=>{
        const node=nodeMap.get(person.id)||{...person,papers:0,years:new Set(),titles:[],searchNames:new Set()};
        node.papers++;
        if(Number.isFinite(year)&&year)node.years.add(year);
        node.titles.push(publication.title);
        [person.name,person.author?.name,person.author?.nameZh,...(person.author?.aliases||[]),...person.rawNames].filter(Boolean).forEach(name=>node.searchNames.add(normalizeName(name)));
        nodeMap.set(person.id,node);
      });
      const ids=people.map(person=>person.id),pairs=[];
      if(mode==='ego'){
        if(ids.includes(egoId))ids.filter(id=>id!==egoId).forEach(id=>pairs.push([egoId,id]));
      }else{
        for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++)pairs.push([ids[i],ids[j]]);
      }
      pairs.forEach(([source,target])=>{
        const key=[source,target].sort().join('\u0000');
        const edge=edgeMap.get(key)||{source,target,count:0,titles:[],years:new Set()};
        edge.count++;
        edge.titles.push(publication.title);
        if(Number.isFinite(year)&&year)edge.years.add(year);
        edgeMap.set(key,edge);
      });
    });
    return{nodeMap,edgeMap};
  }

  return{normalizeName,createDirectory,publicationAuthors,pendingAuthors,collaborationGraph,collaborationCounts,ownerId};
});
