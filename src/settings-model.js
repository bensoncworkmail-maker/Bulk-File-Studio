'use strict';
(() => {
  const KEY='brs-settings-v1',trackingColumns=globalThis.everythingResultColumns||require('./everything-result-columns'),trackingViews=globalThis.everythingViewSettings||require('./everything-view-settings');
  const navigation=globalThis.studioNavigationModel||require('./navigation-model');
  const snippetList=globalThis.studioSnippetList||require('./snippet-list-model');
  const HOME_WIDGETS=Object.freeze(['quick','recentRecords','recentFavorites','pinned','tracking','groups','views','overview']);
  const HOME_QUICK_DEFAULT=Object.freeze(['ws','fav','boardday','calendar','snip','tools','float','prompt','track','search','floatsetting']);
  const HOME_QUICK=Object.freeze([...HOME_QUICK_DEFAULT,'draft','tags','zip','compare','rules','repair','home','prefs','logs','guide','find','newdraft','info']);
  const DEFAULTS=Object.freeze({...snippetList.DEFAULTS,compareWorkspace:{width:34,tree:false,profiles:[]},notesShowFilePreview:false,notesShowOfflineOcr:false,workspaceFavoriteSorts:{},zipStartMode:'compare',zipDefaultExtractMode:'direct',zipRememberExtractMode:true,zipAskRecycle:false,zipBatchTrackingId:'',zipBatchSelections:{},zipBatchSourceSort:trackingViews.sort(),zipUpdateView:(globalThis.zipUpdateView||require('./zip-update-view')).normalize(),textCompareView:(globalThis.textCompareView||require('./text-compare-view')).normalize(),navigation:navigation.normalize(),planningDayShowMaster:false,notesGridEnter:'next',notesGridTab:true,notesGridEditNext:false,notesDeleteKey:true,layoutEditing:false,filePanelSide:'source-left',dialogSizes:{},homeWidgetHeights:{},homeWidgetSpans:{},theme:'dark',fontSize:'13',density:'compact',pageSize:100,homeWidgets:[...HOME_WIDGETS],homeQuick:[...HOME_QUICK_DEFAULT],homeColumns:2,homeItemLimit:5,notesSidebarMode:'flat',notesSidebarCompact:true,notesSidebarShowDetails:true,notesSidebarSections:true,notesCollapsedGroups:[],notesExpandedGroups:[],searchFileActions:true,
    searchRecords:true,searchPaths:true,searchFavorites:true,searchTags:true,searchStructure:true,searchTools:true,searchPresets:true,searchSources:true,searchIncludeRelated:true,searchCaseSensitive:false,searchShowEmpty:false,searchMatch:'all',searchPageSize:50,searchSnippetLength:180,notesCardWidthMode:'auto',notesCardMaxWidth:420,notesCardHeight:0,notesCardShowType:true,notesCardShowRelations:true,notesCardShowEmptyLinks:false,notesShowFavoriteTagLinks:false,notesShowFileLinkButtons:true,notesShowDetailCopy:true,notesShowTitleCopy:false,notesDetailPreviewLines:6,notesPanelView:'list',notesCardFields:{},notesCardValuePositions:{},notesCardFieldPositions:{},notesCardShowContext:true,notesCardShowParent:true,notesCardShowNotes:true,notesCardShowTags:true,notesCardShowDate:true,notesCardShowLinks:true,notesSearchScope:'sheet',notesSearchMatch:'all',notesSearchCase:false,notesSearchFields:true,notesSearchNotes:true,notesSearchTags:true,notesSearchPaths:true,notesSearchParent:true,notesView:'list',notesMasterView:'list',notesDetailView:'list',notesWorkspace:{},notesTableViews:{},notesStatusFilters:{},notesMasterToolsExpanded:true,notesCompact:true,notesExpandFilters:false,notesDetailToolsExpanded:false,notesCardSize:'medium',notesPanelWidth:220,notesDetailWidth:400,notesLongTextHeights:{},notesPageSize:100,notesRowHeight:36,notesShowCopyCount:false,notesOpenAfterSave:false,notesOpenMode:'single',notesShowQuickBar:true,notesShowContextHelp:true,notesShowCounts:true,notesCascadeDetails:false,notesImportChangesOnly:true,notesShareQuickActions:true,notesImportMode:'copy',notesSharedImportMode:'merge',notesLinkMode:'paths',sourcePanelWidth:220,settingsTab:'appearance',favoriteIconSize:'medium',tagPanelWidth:220,tagSort:'name',tagDirection:'asc',favoriteView:'list',favoriteStartKind:'files',favoriteRememberLastTab:true,favoriteLastKind:'files',everythingStartQuery:'',everythingLastQuery:'',everythingSelectedTag:null,everythingRenameMode:'inline',everythingSidebarWidth:240,everythingColumns:[...trackingColumns.DEFAULT_COLUMNS],everythingSortStates:{},everythingSelections:{},everythingToolsExpanded:true,everythingShowCopy:true,everythingSizeUnit:'auto',everythingFileIcons:true,everythingColumnWidths:trackingColumns.widths(),favoriteIncludeLogPins:true,favoriteTableDefaultFollow:false,favoriteShowTableRecords:true,favoriteShowFollowedTables:true,favoriteTableInheritTags:true,favoriteSort:'recent',favoriteDirection:'desc',favoriteOpenMode:'double',showFileIcons:true,showTips:true,favoriteColumns:['name','location','tags','status'],rulesWidth:'420',showSource:false,showRules:true,showPaths:false,recursiveDefault:false,startPage:'home',
    rememberRules:true,resetRulesAfterRename:true,defaultSortBy:'path',defaultSortDirection:'asc'});
  function normalize(input={}) {
    if(!input||typeof input!=='object')input={};
    const out={...DEFAULTS};
    const choices={zipStartMode:['compare','normal','create'],zipDefaultExtractMode:['folder','direct','flat'],everythingRenameMode:['inline','dialog'],everythingSizeUnit:[...trackingColumns.SIZE_UNITS],favoriteStartKind:['files','workspace','last'],favoriteLastKind:['files','workspace'],notesCardWidthMode:['auto','fixed','title','uniform'],notesGridEnter:['next','down','stay'],filePanelSide:['source-left','rules-left'],notesImportMode:['copy','skip','update','clone'],notesSharedImportMode:['merge','copy','skip','update','clone'],notesSidebarMode:['flat','masters','groups'],homeColumns:[1,2,3],homeItemLimit:[5,10,20],searchMatch:['all','any'],searchPageSize:[25,50,100,200],notesPanelView:['list','cards'],notesSearchScope:['sheet','master','area','all','masters','details'],notesSearchMatch:['all','any'],notesView:['list','cards','grid'],notesMasterView:['list','cards','grid'],notesDetailView:['list','cards','grid'],notesCardSize:['small','medium','large'],notesPageSize:[25,50,100,250],notesOpenMode:['single','double'],notesLinkMode:['paths','tags'],settingsTab:(globalThis.studioSettingsCatalog||require('./settings-catalog')).groups.map(group=>group.id),favoriteIconSize:['small','medium','large'],theme:['light','dark','graphite'],fontSize:['12','13','15','17','19'],density:['compact','standard','comfortable'],
      tagSort:['name','count','recent'],tagDirection:['asc','desc'],favoriteView:['list','icons'],favoriteSort:['recent','name','path','type','size','modified','tags','status'],favoriteDirection:['asc','desc'],favoriteOpenMode:['double','single'],pageSize:[100,250,500],startPage:['home','file-compare','text-compare','zip','rename','tracking','favorites','notes','search',navigation.MORE,'planning','logs'],defaultSortBy:['path','name','modified'],defaultSortDirection:['asc','desc']};
    for(const [key,value] of Object.entries(DEFAULTS)) {
      if(Object.hasOwn(snippetList.DEFAULTS,key))out[key]=snippetList.preference(key,input[key]);
      else if(key==='compareWorkspace'){
        const v=input[key],profiles=Array.isArray(v?.profiles)?v.profiles:[];
        out[key]={
          ...(Number.isInteger(v?.sourceWidth)&&v.sourceWidth>=240&&v.sourceWidth<=960?{sourceWidth:v.sourceWidth}:{}),
          ...(['name','status','left','right','date','action'].includes(v?.sort)?{sort:v.sort,direction:v.direction==='desc'?'desc':'asc'}:{}),
          width:Number.isInteger(v?.width)&&v.width>=20&&v.width<=50?v.width:34,tree:v?.tree===true,
          profiles:profiles.filter(p=>['file','folder','archive'].includes(p?.mode)&&typeof p.name==='string'&&p.name.length<=80&&typeof p.exclude==='string'&&p.exclude.length<=12000&&Array.isArray(p.paths)&&p.paths.length===2&&p.paths.every(x=>typeof x==='string'&&x.length<=4096)).slice(0,50).map(({name,mode,paths,exclude,output,prefixes})=>({name,mode,paths:[...paths],exclude,
            ...(mode==='archive'&&Array.isArray(prefixes)&&prefixes.length===2&&prefixes.every(x=>typeof x==='string'&&x.length<=1000)?{prefixes:[...prefixes]}:{}),...(['left','right'].includes(output)?{output}:{})}))};
      }
      else if(key==='zipUpdateView')out[key]=(globalThis.zipUpdateView||require('./zip-update-view')).normalize(input[key]);
      else if(key==='textCompareView')out[key]=(globalThis.textCompareView||require('./text-compare-view')).normalize(input[key]);
      else if(key==='workspaceFavoriteSorts'){
        out[key]={};
        if(input[key]&&typeof input[key]==='object'&&!Array.isArray(input[key])){
          for(const [tag,sort] of Object.entries(input[key]).slice(0,5000)){
            if(!/^(all|untagged|tag:[^\x00-\x1f]{1,64})$/.test(tag)||!['default','title','updatedAt','addedAt','context','type'].includes(sort?.column))continue;
            out[key][tag]={column:sort.column,direction:sort.direction==='desc'?'desc':'asc'};
          }
        }
      }
      else if(key==='zipBatchSelections'){
        const entries=Object.entries(input[key]||{}).filter(([id,paths])=>/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)&&Array.isArray(paths));
        out[key]=Object.fromEntries(entries.slice(-30).map(([id,paths])=>[id,[...new Set(paths.filter(file=>typeof file==='string'&&file.length<=2000&&/\.zip$/i.test(file)&&!/[\x00-\x1f]/.test(file)))].slice(0,50)]));
      }
      else if(key==='zipBatchSourceSort')out[key]=trackingViews.effective(input[key],trackingColumns.DEFAULT_COLUMNS);
      else if(key==='navigation')out[key]=navigation.normalize(input[key]);
      else if(key==='startPage'){
        const view=navigation.normalizeTarget(input[key]);
        if(choices.startPage.includes(view))out[key]=view;
      }
      else if(key==='everythingStartQuery'||key==='everythingLastQuery'||key==='zipBatchTrackingId'){if(typeof input[key]==='string'&&(input[key]===''||/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input[key])))out[key]=input[key];}
      else if(key==='everythingSelectedTag'){if(typeof input[key]==='string'&&input[key].trim().length<=32&&!/[\x00-\x1f\x7f]/.test(input[key]))out[key]=input[key].trim().toLocaleLowerCase();}
      else if(key==='everythingSidebarWidth'){if(Number.isFinite(input[key]))out[key]=Math.round(Math.max(160,Math.min(520,input[key])));}
      else if(key==='everythingSelections')out[key]=trackingViews.normalizeSelections(input[key]);
      else if(key==='everythingSortStates')out[key]=trackingViews.normalize(input[key]);
      else if(key==='everythingColumns')out[key]=trackingColumns.normalizeColumns(input[key]);
      else if(key==='everythingColumnWidths')out[key]=trackingColumns.widths(input[key]);
      else if(key==='dialogSizes'){
        out[key]={};
        for(const [id,size] of Object.entries(input[key]||{}).slice(0,50)){
          if((!['notes-image-preview','ft-files','ft-sources','ft-inspector'].includes(id)&&!/^[a-z0-9-]+-(?:dialog|modal)$/.test(id))||!Number.isFinite(size?.width)||!Number.isFinite(size?.height))continue;
          out[key][id]={width:Math.round(Math.max(240,Math.min(4000,size.width))),height:Math.round(Math.max(160,Math.min(3000,size.height)))};
        }
      }
      else if(['homeWidgetHeights','homeWidgetSpans'].includes(key)){out[key]={};if(input[key]&&typeof input[key]==='object'&&!Array.isArray(input[key]))for(const name of HOME_WIDGETS){const value=input[key][name];if(Number.isFinite(value))out[key][name]=Math.round(Math.max(key==='homeWidgetSpans'?1:120,Math.min(key==='homeWidgetSpans'?3:800,value)));}}
      else if(key==='homeQuick'){out[key]=Array.isArray(input[key])?[...new Set(input[key].filter(k=>HOME_QUICK.includes(k)))]:[...HOME_QUICK_DEFAULT];}
      else if(key==='homeWidgets'){if(Array.isArray(input[key]))out[key]=[...new Set(input[key].filter(value=>HOME_WIDGETS.includes(value)))];else out[key]=[...HOME_WIDGETS];}
      else if(['notesCollapsedGroups','notesExpandedGroups'].includes(key)){out[key]=Array.isArray(input[key])?[...new Set(input[key].filter(value=>value==='ungrouped'||typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)))].slice(0,51):[];}
      else if(key==='notesWorkspace'){
        const v=input[key]||{},id=x=>typeof x==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(x);
        const entries=map=>Object.entries(map&&typeof map==='object'?map:{}).filter(([k])=>id(k)).slice(-500);
        const readTables=source=>{
          const tables={};
          for(const [k,t] of entries(source)){
            if(!t||typeof t!=='object')continue;
            const item={};
            if([0,1,2].includes(t.d))item.d=t.d;
            if(['title','auto','uniform','fixed'].includes(t.layout))item.layout=t.layout;
            if(Number.isInteger(t.width)&&t.width>=240&&t.width<=720)item.width=t.width;
            if(typeof t.expanded==='boolean')item.expanded=t.expanded;
            if(typeof t.expand==='boolean')item.expand=t.expand;
            if(Array.isArray(t.hiddenFields))item.hiddenFields=[...new Set(t.hiddenFields.filter(k=>k==='notes'||id(k)))].slice(0,501);
            if(t.spans)item.spans=Object.fromEntries(entries(t.spans).filter(([,span])=>span===1||span===2));
            if(typeof t.summary==='string')item.summary=t.summary.slice(0,300);
            tables[k]=item;
          }
          return tables;
        };
        const tables=readTables(v.tables);
        const readLast=source=>Object.fromEntries(entries(source).filter(([,x])=>id(x)));
        const readLayout=src=>{
          const snapshot={};
          if(!src||typeof src!=='object')return snapshot;
          for(const k of ['notesMasterView','notesDetailView','notesPanelView','notesMasterToolsExpanded','notesDetailToolsExpanded','notesCardHeight','notesCardWidthMode','notesPanelWidth','notesDetailWidth','notesCardShowType','notesCardShowContext','notesCardShowParent','notesTableViews']){
            if(!Object.hasOwn(src,k))continue;
            if(k==='notesTableViews')snapshot[k]=(globalThis.notesTableState||require('./notes-table-state')).normalizeViewModes(src[k]);
            else if(typeof src[k]===typeof DEFAULTS[k]&&(typeof src[k]!=='string'||choices[k]?.includes(src[k])))snapshot[k]=src[k];
          }
          return snapshot;
        };
        const snapshot=readLayout(v.snapshot);
        const saved={};
        for(const key of ['modernSnapshot','classicSnapshot']){
          const src=v[key],layout=readLayout(src);
          if(Object.keys(layout).length)saved[key]={...layout,tables:readTables(src.tables),last:readLast(src.last),overview:src.overview===true,columns:src.columns===true};
        }
        const sidebar={};
        for(const k of ['legacyMini','legacyTwoLines'])if(typeof v[k]==='boolean')sidebar[k]=v[k];
        for(const k of ['sideDensity','legacyDensity'])if([0,1,2].includes(v[k]))sidebar[k]=v[k];
        if(['new','legacy','classic'].includes(v.profile))out[key]={profile:v.profile,
          ...(v.tones&&typeof v.tones==='object'?{tones:Object.fromEntries(Object.entries(v.tones).filter(([name,tone])=>name.length>0&&name.length<=100&&(globalThis.notesTableState||require('./notes-table-state')).tones.includes(tone)).slice(0,500))}:{}),
          ...saved,...sidebar,...(Number.isInteger(v.readFont)&&v.readFont>=12&&v.readFont<=28?{readFont:v.readFont}:{}),...Object.fromEntries(['mini','twoLines','mask','hideLocation','foldFiles','foldRelated','foldNote','rememberEditor','readWrap'].filter(k=>typeof v[k]==='boolean').map(k=>[k,v[k]])),pinsConfigured:v.pinsConfigured===true,hideQuick:v.hideQuick===true,columns:v.columns===true,overview:v.overview===true,tables,snapshot,last:readLast(v.last),pins:Array.isArray(v.pins)?[...new Set(v.pins.filter(x=>typeof x==='string'&&/^(?:tab-[a-z-]+|(?:draft|tags)-page-tab)$/.test(x)))].slice(0,100):[]};
      }
      else if(key==='notesTableViews')out[key]=(globalThis.notesTableState||require('./notes-table-state')).normalizeViewModes(input[key]);
      else if(key==='notesStatusFilters')out[key]=(globalThis.notesTableState||require('./notes-table-state')).normalizeFilters(input[key]);
      else if(key==='notesCardFields'){out[key]={};if(input[key]&&typeof input[key]==='object'&&!Array.isArray(input[key]))for(const [id,fields] of Object.entries(input[key]).slice(0,100))if(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)&&Array.isArray(fields)&&fields.length<=50)out[key][id]=[...new Set(fields.filter(field=>typeof field==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(field)))];}
      else if(key==='notesLongTextHeights'){
        const heights=input[key];
        if(heights&&typeof heights==='object'&&!Array.isArray(heights)){
          const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
          out[key]=Object.fromEntries(Object.entries(heights).filter(([id,height])=>uuid.test(id)&&Number.isFinite(height))
            .slice(0,5000).map(([id,height])=>[id,Math.round(Math.max(80,Math.min(800,height)))]));
        }
      }
      else if(key==='notesCardFieldPositions'){
        const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        const entries=value=>value&&typeof value==='object'&&!Array.isArray(value)?Object.entries(value):[];
        out[key]=Object.fromEntries(entries(input[key]).filter(([id])=>uuid.test(id)).slice(0,100)
          .map(([sheet,fields])=>[sheet,Object.fromEntries(entries(fields).filter(([id,position])=>uuid.test(id)&&['right','left','below','footer'].includes(position)).slice(0,50))]));
      }
      else if(key==='notesCardValuePositions'){
        out[key]={};
        const positions=input[key];
        if(positions&&typeof positions==='object'&&!Array.isArray(positions)){
          for(const [id,position] of Object.entries(positions).slice(0,100)){
            if(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)&&['right','left','below'].includes(position))out[key][id]=position;
          }
        }
      }
      else if(key==='searchSnippetLength'){if(typeof input[key]==='number'&&Number.isFinite(input[key]))out[key]=Math.round(Math.max(80,Math.min(400,input[key])));}
      else if(key==='notesCardMaxWidth'){if(typeof input[key]==='number'&&Number.isFinite(input[key]))out[key]=Math.round(Math.max(240,Math.min(720,input[key])));}
      else if(key==='notesCardHeight'){if(typeof input[key]==='number'&&Number.isFinite(input[key]))out[key]=input[key]===0?0:Math.round(Math.max(120,Math.min(600,input[key])));}
      else if(key==='notesDetailPreviewLines'){if(Number.isSafeInteger(input[key])&&input[key]>=0&&input[key]<=20)out[key]=input[key];}
      else if(['notesPanelWidth','notesDetailWidth','notesRowHeight'].includes(key)){const bounds={notesPanelWidth:[160,480],notesDetailWidth:[280,680],notesRowHeight:[28,64]}[key];if(typeof input[key]==='number'&&Number.isFinite(input[key]))out[key]=Math.round(Math.max(bounds[0],Math.min(bounds[1],input[key])));}
      else if(key==='sourcePanelWidth'){if(typeof input[key]==='number'&&Number.isFinite(input[key]))out[key]=Math.round(Math.max(160,Math.min(480,input[key])));}
      else if(key==='rulesWidth'){const width=typeof input[key]==='number'?input[key]:typeof input[key]==='string'&&/^\d+$/.test(input[key])?Number(input[key]):NaN;if(Number.isFinite(width))out[key]=String(Math.round(Math.max(280,Math.min(720,width))));}
      else if(key==='tagPanelWidth'){if(typeof input[key]==='number'&&Number.isFinite(input[key]))out[key]=Math.round(Math.max(140,Math.min(480,input[key])));}
      else if(key==='favoriteColumns'){out[key]=globalThis.favoritesModel?globalThis.favoritesModel.columns(input[key]):require('./favorites-model').columns(input[key]);}
      else if(typeof value==='boolean'){if(typeof input[key]==='boolean')out[key]=input[key];}
      else if(choices[key].includes(input[key]))out[key]=input[key];
    }
    for(const key of ['notesMasterView','notesDetailView'])if(!Object.hasOwn(input,key))out[key]=out.notesView;
    return out;
  }
  // Tool-local layouts are separate from the settings export. A valid JSON value
  // can still have the wrong shape. Keep other preferences and never write on read.
  function layoutObject(value, lists = [], records = []) {
    const record = v => v !== null && typeof v === 'object' && !Array.isArray(v);
    if (!record(value)) return {};
    const out = {...value};
    for (const key of lists) if (Object.hasOwn(out,key) && !Array.isArray(out[key])) delete out[key];
    for (const key of records) if (Object.hasOwn(out,key) && !record(out[key])) delete out[key];
    return out;
  }
  function readLayout(key, lists, records) {
    try { return layoutObject(JSON.parse(localStorage.getItem(key)),lists,records); }
    catch { return {}; }
  }
  function load(storage) {
    try {
      const text=storage.getItem(KEY);
      if(text!==null)return normalize(JSON.parse(text));
      return normalize({theme:storage.getItem('brs-theme'),fontSize:storage.getItem('brs-font-size')});
    } catch {return {...DEFAULTS};}
  }
  function applyRoot(root,settings) {
    root.style.setProperty('--notes-card-height',settings.notesCardHeight?settings.notesCardHeight+'px':'auto');root.dataset.notesCardFixed=String(settings.notesCardHeight>0);root.dataset.notesPanelView=settings.notesPanelView;root.dataset.notesCompact=String(settings.notesCompact);root.dataset.notesCardSize=settings.notesCardSize;
    root.style.setProperty('--notes-panel-width',settings.notesPanelWidth+'px');root.style.setProperty('--notes-detail-width',settings.notesDetailWidth+'px');root.style.setProperty('--notes-row-height',settings.notesRowHeight+'px');
    root.style.setProperty('--source-panel-width',settings.sourcePanelWidth+'px');
    root.dataset.planningDayShowMaster=String(settings.planningDayShowMaster===true);
    root.dataset.favoriteIconSize=settings.favoriteIconSize;
    root.style.setProperty('--rules-width',settings.rulesWidth+'px');
    root.style.setProperty('--tag-panel-width',settings.tagPanelWidth+'px');
    root.dataset.showTips=String(settings.showTips);
    root.dataset.rulesWidth=settings.rulesWidth;
    root.dataset.filePanelSide=settings.filePanelSide;root.dataset.layoutEditing=String(settings.layoutEditing);root.dataset.theme=settings.theme;root.dataset.fontSize=settings.fontSize;root.dataset.density=settings.density;
    root.dataset.sourceOpen=String(settings.showSource);root.dataset.rulesOpen=String(settings.showRules);root.dataset.showPaths=String(settings.showPaths);
  }
  function comparisonPatch(current,incoming,scope){
    if(!['layout','profiles','both'].includes(scope))throw Error('請選擇還原類別');
    const profiles=[...current.profiles],names=new Set(profiles.map(item=>item.name));
    if(scope!=='layout')for(const item of incoming.profiles){
      if(!names.has(item.name)){profiles.push(item);names.add(item.name);}
    }
    if(profiles.length>50)throw Error('合併後超過 50 個範本，請先整理快照');
    return normalize({compareWorkspace:{...(scope==='profiles'?current:incoming),profiles}}).compareWorkspace;
  }
  const exports={layoutObject,readLayout,comparisonPatch,HOME_WIDGETS,HOME_QUICK,KEY,DEFAULTS,normalize,load,applyRoot};
  if(typeof module!=='undefined'&&module.exports)module.exports=exports;
  else globalThis.studioSettingsModel=Object.freeze(exports);
})();
