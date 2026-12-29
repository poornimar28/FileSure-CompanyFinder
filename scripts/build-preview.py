from pathlib import Path
root=Path(__file__).resolve().parents[1]
html=(root/'index.html').read_text()
css=(root/'styles.css').read_text()
data=(root/'data/companies.js').read_text().replace('export default ','const companies = ',1)
search=(root/'src/search.js').read_text().replace('export ','')
app='\n'.join(x for x in (root/'src/app.js').read_text().splitlines() if not x.startswith('import '))
html=html.replace('<link rel="stylesheet" href="./styles.css">','<style>'+css+'</style>')
html=html.replace('<script type="module" src="./src/app.js"></script>','<script>'+data+'\n'+search+'\n'+app+'</script>')
(root.parent/'CompanyFinder-Pro-preview.html').write_text(html)
