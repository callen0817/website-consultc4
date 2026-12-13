import re
from pathlib import Path
dir=Path('drizzle/migrations')
Path('worker/generated').mkdir(parents=True,exist_ok=True)
parts=[]
for file in sorted(dir.glob('*.sql')):
    if file.name[:4]>'0034':break
    sql=file.read_text()
    sql=re.sub(r'SELECT cron\.(?:un)?schedule\(.*?;[ \t]*$','',sql,flags=re.S|re.M)
    sql=re.sub(r'https://[a-z0-9]+[.]supabase[.]co/functions/v1','https://consultc4.com/functions/v1',sql)
    if file.name[:4]=='0000':
        sql=re.sub('-- first ever user.*?-- ============ shared updated_at', '-- ============ shared updated_at',sql,flags=re.S)
    parts.append('-- '+file.name+'\n'+sql)
for i,(a,b) in enumerate([(0,9),(9,18),(18,30),(30,35)]):
    f=Path('worker/generated/init'+str(i)+'.sql')
    f.write_text('BEGIN;\n'+ '\n'.join(parts[a:b])+'\nCOMMIT;\nselect count(*) as target_tables from pg_tables where schemaname=\'public\';\n')
    print(f,f.stat().st_size)
