import companies from '../data/companies.js';
import { buildIndex, search, normalize, MAX_QUERY } from './search.js';

const index=buildIndex(companies), $=id=>document.getElementById(id);
const query=$('query'), state=$('state'), status=$('status'), sort=$('sort'), list=$('results'), dialog=$('company-dialog');
const PAGE_SIZE=12; let page=1, current=[], tooLong=false, returnFocus=null;
const unique=key=>[...new Set(companies.map(c=>c[key]))].filter(Boolean).sort((a,b)=>a.localeCompare(b));
function el(tag,cls,text){const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node}
function addOptions(element,values){for(const v of values){const opt=el('option','',v);opt.value=v;element.append(opt)}}
addOptions(state,unique('state')); addOptions(status,unique('status'));
$('count-all').textContent=companies.length;$('count-states').textContent=unique('state').length;
const icons={
  company:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 7h2m2 0h2M9 11h2m2 0h2M9 15h2m2 0h2M10 21v-3h4v3"/></svg>',
  copy:'<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="6.5" y="6.5" width="10" height="10" rx="1.5"/><path d="M13 6.5V4.7A1.7 1.7 0 0 0 11.3 3H4.7A1.7 1.7 0 0 0 3 4.7v6.6A1.7 1.7 0 0 0 4.7 13h1.8"/></svg>',
  arrow:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>',
  search:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 4 4"/></svg>'
};
const capitalFormat=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0});
const dateFormat=new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const dateValue=value => {const date=new Date(value+'T00:00:00Z');return !value||isNaN(date)?'Not available':dateFormat.format(date)};
const capitalValue=value => value && Number.isFinite(Number(value))?capitalFormat.format(Number(value)):'Not available';
function statusPill(value){return el('span','status-pill status-'+value.toLowerCase().replace(/\s+/g,'-'),value||'Not available')}

// Highlight only literal matches. Fuzzy results do not pretend spelling is exact.
function highlight(target,text,rawQuery){
  const terms=[...new Set(normalize(rawQuery).split(' ').filter(t=>t.length>=3))].sort((a,b)=>b.length-a.length);
  if(!terms.length){target.textContent=text;return}
  const regex=new RegExp('('+terms.join('|')+')','gi');
  let cursor=0;for(const m of text.matchAll(regex)){target.append(text.slice(cursor,m.index),el('mark','',m[0]));cursor=m.index+m[0].length}
  target.append(text.slice(cursor));
}
function copyButton(c,expanded=false){
  const b=el('button','copy');b.type='button';b.title='Copy CIN';b.setAttribute('aria-label','Copy CIN '+c.company_number);b.innerHTML=icons.copy;
  const label=el('span','copy-text',expanded?'Copy CIN':'');b.append(label);
  b.onclick=async()=>{try{
    if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(c.company_number);
    else {
      const field=el('textarea','sr-only',c.company_number);document.body.append(field);field.value=c.company_number;field.select();
      const ok=document.execCommand('copy');field.remove();if(!ok)throw new Error('Clipboard not available');
    }
    label.textContent='Copied';setTimeout(()=>label.textContent=expanded?'Copy CIN':'',1500)
  }catch{label.textContent='Select CIN to copy'}};
  return b;
}
function infoCell(label,value,pill=false){const td=el('td');td.append(el('span','mobile-label',label),pill?statusPill(value):el('span','',value));return td}
function companyRow({company:c,matched}){
  const tr=el('tr'), first=el('td'), title=el('div','company-title'), logo=el('div','company-icon');logo.innerHTML=icons.company;
  const info=el('div','main-info'), heading=el('h3','name'), name=el('button','name-button');name.type='button';highlight(name,c.name,query.value);name.onclick=()=>openCompany(c,name);heading.append(name);
  const cinLine=el('div','cin-line'),cin=el('span','cin');highlight(cin,c.company_number,query.value);cinLine.append(cin,copyButton(c));info.append(heading,cinLine);
  if(c.old_name){const old=el('div','old-name');if(matched==='old')old.append(el('span','matched-old','Former name match'));else old.append('Formerly: ');const text=el('span');highlight(text,c.old_name,matched==='old'?query.value:'');old.append(text);info.append(old)}
  if(matched==='number-fuzzy'){const hint=el('div','old-name');hint.append(el('span','matched-cin','Similar CIN'),'Verify the number');info.append(hint)}
  title.append(logo,info);first.append(title);
  const action=el('td'), details=el('button','details-button');details.type='button';details.innerHTML=icons.arrow;details.title='View company details';details.setAttribute('aria-label','View details for '+c.name+', '+c.company_number);details.onclick=()=>openCompany(c,details);action.append(details);
  tr.append(first,infoCell('State',c.state),infoCell('Status',c.status,true),infoCell('Incorporated',dateValue(c.incorporated)),infoCell('Paid-up capital',capitalValue(c.paid_up_capital_inr)),action);
  return tr;
}
function openCompany(c,trigger){
  returnFocus=trigger;
  const container=$('company-detail');container.replaceChildren();
  const heading=el('h2','dialog-title',c.name);heading.id='dialog-title';
  const sub=el('div','dialog-sub');sub.append(el('span','cin',c.company_number),copyButton(c,true));
  const status=statusPill(c.status);
  const grid=el('div','dialog-grid');
  for(const [key,value] of [['State',c.state],['Incorporated',dateValue(c.incorporated)],['Paid-up capital',capitalValue(c.paid_up_capital_inr)],['Identification number',c.company_number]]){
    const tile=el('div','dialog-detail');tile.append(el('span','dialog-label',key),el('span','dialog-value',value));grid.append(tile);
  }
  const former=el('div','dialog-old');former.append(el('b','','Previous registered name'),c.old_name||'No previous name in this dataset');
  container.append(heading,sub,status,grid,former,el('p','dialog-note','Fictional company record from the supplied FileSure dataset.'));
  dialog.showModal();$('close-dialog').focus();
}
$('close-dialog').onclick=()=>dialog.close();
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
dialog.addEventListener('close',()=>returnFocus?.focus());

function renderEmpty(){
  const box=el('div','empty'),symbol=el('div','empty-icon');symbol.innerHTML=icons.search;
  box.append(symbol,el('h3','',tooLong?'Search is too long':'No matching companies'),el('p','',tooLong?'Enter up to '+MAX_QUERY+' characters. A company name or 21-character CIN is enough.':'Try a shorter name, double-check the CIN, or remove the filters to broaden your search.'));
  const reset=el('button','primary','Clear search and filters');reset.type='button';reset.onclick=resetAll;box.append(reset);$('empty-state').replaceChildren(box);
}
function renderChips(){
  const container=$('applied-filters');container.replaceChildren();
  for(const [label,value,clear] of [['Search',query.value.trim(),()=>{query.value=''}],['State',state.value,()=>{state.value=''}],['Status',status.value,()=>{status.value=''}]]){
    if(!value)continue;
    const button=el('button','filter-chip');button.type='button';button.append(label+': '+(value.length>40?value.slice(0,40)+'…':value),el('span','','×'));button.setAttribute('aria-label','Remove '+label.toLowerCase()+' filter');
    button.onclick=()=>{clear();updateResults()};container.append(button);
  }
  container.hidden=!container.childElementCount;
}
function sortResults(results,mode){
  const sorted=[...results];
  const tiebreak=(a,b)=>a.company.name.localeCompare(b.company.name)||a.company.company_number.localeCompare(b.company.company_number);
  if(mode==='name')sorted.sort(tiebreak);
  if(mode==='newest')sorted.sort((a,b)=>b.company.incorporated.localeCompare(a.company.incorporated)||tiebreak(a,b));
  if(mode==='capital')sorted.sort((a,b)=>Number(b.company.paid_up_capital_inr)-Number(a.company.paid_up_capital_inr)||tiebreak(a,b));
  return sorted;
}
function render(){
  list.replaceChildren();
  const sorted=sortResults(current,sort.value),total=sorted.length,max=Math.max(1,Math.ceil(total/PAGE_SIZE));page=Math.min(page,max);
  const start=(page-1)*PAGE_SIZE,end=Math.min(total,start+PAGE_SIZE);
  const hasQuery=!!query.value.trim(),hasFilters=!!state.value||!!status.value;
  $('results-heading').textContent=hasQuery?'Search results':hasFilters?'Filtered companies':'All companies';
  $('results-count').textContent=total?'Showing '+(start+1)+'–'+end+' of '+total+' '+(total===1?'company':'companies'):'0 companies found';
  $('table-shell').hidden=!total;$('empty-state').hidden=!!total;
  if(total)list.append(...sorted.slice(start,end).map(companyRow));else renderEmpty();
  $('pagination').hidden=max<=1;$('prev').disabled=page<=1;$('next').disabled=page>=max;$('page-number').textContent='Page '+page+' of '+max;
}
function updateResults(){
  page=1;const found=search(index,query.value,{state:state.value,status:status.value});current=found.results;tooLong=found.tooLong;
  $('clear-query').hidden=!query.value;
  $('shortcut').hidden=!!query.value;
  renderChips();render();
}
function resetAll(){query.value='';state.value='';status.value='';sort.value='relevance';updateResults();query.focus()}
query.addEventListener('input',()=>{sort.value='relevance';updateResults()});
state.addEventListener('change',updateResults);status.addEventListener('change',updateResults);
sort.addEventListener('change',()=>{page=1;render()});
$('search-form').addEventListener('submit',e=>{e.preventDefault();updateResults();query.blur()});
// The header link stays on this page and brings the user to their search.
$('company-search-nav').addEventListener('click',e=>{
  e.preventDefault();
  query.focus({preventScroll:true});
  query.scrollIntoView({block:'center',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
});

$('clear-query').onclick=()=>{query.value='';updateResults();query.focus()};
$('reset').onclick=()=>{state.value='';status.value='';updateResults()};
for(const b of document.querySelectorAll('[data-example]'))b.onclick=()=>{query.value=b.dataset.example;state.value='';status.value='';sort.value='relevance';updateResults();query.focus()};
for(const [id,delta] of [['prev',-1],['next',1]])$(id).onclick=()=>{page+=delta;render();$('results-heading').scrollIntoView({block:'start',behavior:'instant'})};
document.addEventListener('keydown',e=>{if(e.key==='/'&&!dialog.open&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)){e.preventDefault();query.focus()}});
updateResults();
