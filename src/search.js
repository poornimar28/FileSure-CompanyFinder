export const MAX_QUERY = 160;
const SUFFIX = /\b(?:private limited|limited|llp)$/;
export function normalize(value) {
  return String(value ?? '').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase()
    .replace(/[^a-z0-9]+/g,' ').trim()
    .replace(/\b(?:p\s+ltd|pvtltd|pvt\s+ltd|p\s+limited)$/, 'private limited')
    .replace(/\bpvt\b/g,'private').replace(/\bltd\b/g,'limited');
}
const compact = value => value.replace(/\s+/g, '');
const stripSuffix = value => value.replace(SUFFIX,'').trim();
const tokens = value => value.split(' ').filter(Boolean);
const order = (a,b) => a.name.localeCompare(b.name) || a.company_number.localeCompare(b.company_number);
// Optimal string alignment distance: adjacent swapped letters cost one edit.
export function distance(a,b) {
  let previous = Array.from({length:b.length+1},(_,j)=>j), beforePrevious;
  for(let i=1;i<=a.length;i++) {
    const next=[i];
    for(let j=1;j<=b.length;j++) {
      next[j]=Math.min(previous[j]+1,next[j-1]+1,previous[j-1]+Number(a[i-1]!==b[j-1]));
      if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1]) next[j]=Math.min(next[j],beforePrevious[j-2]+1);
    }
    beforePrevious=previous; previous=next;
  }
  return previous[b.length];
}
export function buildIndex(companies) {
  return companies.map(company => ({
    company,
    number: compact(normalize(company.company_number)),
    current: normalize(company.name),
    former: normalize(company.old_name),
  }));
}
function nameScore(q,name) {
  if(!name) return 0;
  if(q===name) return 1000;
  // Legal suffix omitted: match the exact core before weaker prefixes.
  const core=stripSuffix(name);
  if(q===core) return 960;
  if(compact(q)===compact(name)||compact(q)===compact(core)) return 940;
  // Search-as-you-type: short queries must not require a complete word.
  // Rank beginning-of-name matches first, then word prefixes; two letters also permit substrings.
  // Ignore generic legal suffixes for short queries to avoid irrelevant hits.
  if(q.length<=2 && /^[a-z0-9]+$/.test(q)) {
    if(core.startsWith(q)) return 900;
    if(tokens(core).some(word=>word.startsWith(q))) return 750;
    return q.length===2 && core.includes(q) ? 600 : 0;
  }
  if(name.startsWith(q)) return 870-Math.min(50,name.length-q.length);
  if(name.includes(q) && q.length>=3) return 810-Math.min(60,name.length-q.length);
  const qt=tokens(q), nt=tokens(name);
  if(qt.length>nt.length) return 0;
  // Each query token needs its own matching name token; avoid a single matching word
  // making an unrelated multi-word company look relevant.
  const candidates=qt.map(word => nt.map((candidate,i)=>{
    if(word===candidate) return {i,score:25};
    if(word.length>=3&&candidate.startsWith(word)) return {i,score:18};
    const limit=word.length>=8?2:word.length>=4?1:0;
    if(!limit||Math.abs(word.length-candidate.length)>limit) return null;
    const d=distance(word,candidate);
    return d<=limit?{i,score:12-3*d}:null;
  }).filter(Boolean).sort((a,b)=>b.score-a.score));
  if(candidates.some(c=>!c.length))return 0;
  const used=new Set(); let sum=0;
  for(const choices of candidates.sort((a,b)=>a.length-b.length)) {
    const choice=choices.find(c=>!used.has(c.i));
    if(!choice)return 0;
    used.add(choice.i);sum+=choice.score;
  }
  return 480+Math.round(9*sum/qt.length)-Math.min(25,nt.length-qt.length);
}
function score(q,entry) {
  const n=compact(q);
  // A CIN has a very distinctive shape. Preserve exact and partial ID priority.
  if(n===entry.number)return {score:2000,matched:'number'};
  // CIN search also works as the user types: U7, U76, or a numeric fragment.
  // A beginning-of-CIN match outranks matches elsewhere in the identifier.
  if(n.length>=2 && /\d/.test(n) && entry.number.startsWith(n))
    return {score:1600+n.length,matched:'number'};
  if(/\d/.test(n) && entry.number.includes(n))
    return {score:1200+n.length,matched:'number'};
  if(n.length>=19&&n.length<=23&&/\d/.test(n)&&/^[a-z0-9]+$/.test(n)) {
    const d=distance(n,entry.number);
    if(d<=2)return {score:1100-40*d,matched:'number-fuzzy'};
    return null;
  }
  const current=nameScore(q,entry.current);
  const previous=nameScore(q,entry.former);
  if(!current&&!previous) {
    // U or L alone is ambiguous: prefer company-name matches but include CIN prefixes.
    if(/^[ul]$/.test(n) && entry.number.startsWith(n)) return {score:500,matched:'number'};
    return null;
  }
  return previous>current ? {score:previous-1,matched:'old'} : {score:current,matched:'name'};
}
export function search(index,rawQuery='',filters={}) {
  if(rawQuery.length>MAX_QUERY)return {results:[],tooLong:true};
  const q=normalize(rawQuery);
  // Only punctuation is not an empty query.
  if(rawQuery.trim()&&!q)return {results:[],tooLong:false};
  const results=[];
  for(const entry of index) {
    const c=entry.company;
    if(filters.state && c.state!==filters.state)continue;
    if(filters.status && c.status!==filters.status)continue;
    const match = q?score(q,entry):{score:0,matched:'browse'};
    if(match)results.push({company:c,...match});
  }
  results.sort((a,b)=> b.score-a.score||order(a.company,b.company));
  return {results,tooLong:false};
}
