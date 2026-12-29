import { test } from 'node:test';
import assert from 'node:assert/strict';
import companies from '../data/companies.js';
import { parseCSV } from '../src/csv.js';
import { buildIndex, search, normalize, distance, MAX_QUERY } from '../src/search.js';
const index=buildIndex(companies), run=(q='',f={})=>search(index,q,f).results;
const target=companies.find(c=>c.company_number==='U61825MH1991PTC101233');
test('source dataset contains all 600 unique company numbers',()=>{assert.equal(companies.length,600);assert.equal(new Set(companies.map(c=>c.company_number)).size,600)});
test('exact CIN beats other results',()=>{assert.equal(run(target.company_number)[0].company.company_number,target.company_number)});
test('CIN handles case and formatting',()=>{assert.equal(run(' u61825-mh1991ptc101233 ')[0].company.company_number,target.company_number)});
test('CIN permits a one-character typing error',()=>{assert.equal(run('U61825MH1991PTC101234')[0].company.company_number,target.company_number)});
test('exact company name appears first',()=>{assert.equal(run(target.name)[0].company.name,target.name)});
test('typo in company name',()=>{assert.ok(run('Bluepak Chemicals').slice(0,5).some(x=>x.company.company_number===target.company_number))});
test('transposed letters still match',()=>{assert.ok(run('Bluepaek Chemicals').some(x=>x.company.company_number===target.company_number));assert.equal(distance('abcd','abdc'),1)});
test('previous name and pvt/ltd abbreviations',()=>{const out=run('Everline Foods Pvt Ltd');assert.equal(out[0].company.old_name,'Everline Foods Pvt Ltd');assert.equal(out[0].matched,'old')});
test('same registered names remain distinct',()=>{const out=run('Chandika Textiles Private Limited');assert.equal(out.filter(r=>r.company.name==='Chandika Textiles Private Limited').length,3);assert.ok(out[0].company.company_number!==out[1].company.company_number)});
test('state and status filters combine',()=>{const out=run('Bluepeak',{state:'Maharashtra',status:'Active'});assert.ok(out.length>0);assert.ok(out.every(r=>r.company.state==='Maharashtra'&&r.company.status==='Active'))});
test('filter-only browsing',()=>assert.equal(run('',{state:'Maharashtra'}).length,60));
test('empty query shows all companies; junk yields no results',()=>{assert.equal(run().length,600);assert.equal(run('zzzzzzzqqqqq').length,0);assert.equal(run('!!!').length,0)});
test('overlong queries are rejected',()=>{const out=search(index,'a'.repeat(MAX_QUERY+1));assert.equal(out.tooLong,true);assert.equal(out.results.length,0)});
test('query tokens do not match unrelated companies',()=>assert.equal(run('Bluepeak qxzvnotreal').length,0));
test('CSV parser handles BOM, quoted comma, escaped quote and CRLF',()=>assert.deepEqual(parseCSV('\uFEFFa,b\r\n"with, comma","a ""quote"""\r\n'),[{a:'with, comma',b:'a "quote"'}]));
test('exact CIN is first for all 600 companies',()=>{for(const c of companies)assert.equal(run(c.company_number)[0].company.company_number,c.company_number)});
test('P. Ltd. shorthand and joined PvtLtd match private limited',()=>{
  for(const query of ['Bluepeak Chemicals P Ltd','Bluepeak Chemicals P. Ltd.','Bluepeak Chemicals PvtLtd']) {
    assert.equal(run(query)[0].company.company_number,target.company_number);
  }
});
test('single-letter query lists all matching company prefixes first',()=>{
  const expected=companies.filter(c=>c.name.toLowerCase().startsWith('a'));
  const result=run('A');
  assert.equal(expected.length,17);
  assert.deepEqual(new Set(result.slice(0,expected.length).map(r=>r.company.company_number)),new Set(expected.map(c=>c.company_number)));
  assert.ok(result.length>=expected.length);
});
test('two-letter prefixes, mixed case and incremental typing return matching names',()=>{
  for(const q of ['Aa','bL','Ze','Bluepeak C']){
    const expected=companies.filter(c=>c.name.toLowerCase().startsWith(q.toLowerCase()));
    assert.ok(expected.length>0,q);
    const result=run(q);
    for(const c of expected) assert.ok(result.some(r=>r.company.company_number===c.company_number),q+' '+c.company_number);
  }
});
test('short query works together with state and company status filters',()=>{
  const result=run('A',{state:'Maharashtra',status:'Active'});
  assert.ok(result.length>0);
  assert.ok(result.every(r=>r.company.state==='Maharashtra'&&r.company.status==='Active'));
});
test('short-query substring matches do not use generic legal suffix alone',()=>{
  const c={name:'Sky Tech Private Limited',old_name:'',company_number:'X1',state:'Delhi',status:'Active'};
  const local=buildIndex([c]);
  assert.equal(search(local,'p').results.length,0);
  assert.equal(search(local,'t').results.length,1);
});
test('one-character CIN prefix includes all appropriate CINs without losing name matches',()=>{
  const matches=run('U');
  for(const c of companies.filter(x=>x.company_number.startsWith('U'))) assert.ok(matches.some(r=>r.company.company_number===c.company_number));
  assert.ok(matches[0].matched!=='number'||matches[0].company.company_number.startsWith('U'));
});
test('CIN prefix search from two characters returns exactly matching records first',()=>{
  for(const [q,count] of [['U7',64],['U76',4]]){
    const expected=companies.filter(c=>c.company_number.startsWith(q));
    assert.equal(expected.length,count);
    const result=run(q);
    assert.deepEqual(new Set(result.slice(0,count).map(r=>r.company.company_number)),new Set(expected.map(c=>c.company_number)));
    assert.ok(result.slice(0,count).every(r=>r.matched==='number'));
  }
});
test('every progressive prefix of a known CIN finds that company; full number ranks first',()=>{
  const cin='U77625KA1992PTC100548';
  for(let n=2;n<=cin.length;n++)assert.ok(run(cin.slice(0,n)).some(r=>r.company.company_number===cin),cin.slice(0,n));
  assert.equal(run(cin)[0].company.company_number,cin);
});
test('short CIN prefixes accept lowercase and separators',()=>{
  const expected=run('U76').map(r=>r.company.company_number);
  assert.deepEqual(run('u-76').map(r=>r.company.company_number),expected);
});
test('numeric fragments and combined filters return relevant CINs',()=>{
  const out=run('77625');
  assert.ok(out.some(r=>r.company.company_number==='U77625KA1992PTC100548'));
  assert.ok(run('7').length>0);
  const filtered=run('U7',{state:'Maharashtra',status:'Active'});
  assert.ok(filtered.length>0);
  assert.ok(filtered.every(r=>r.company.company_number.startsWith('U7')&&r.company.state==='Maharashtra'&&r.company.status==='Active'));
});
