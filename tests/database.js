import {PGlite} from '@electric-sql/pglite'
import fs from 'node:fs'
const pg=new PGlite()
try{
 await pg.exec(`create role anon; create role authenticated; create schema auth;
 create table auth.users(id uuid primary key,is_anonymous boolean default false,deleted_at timestamptz);
 create table auth.sessions(id uuid primary key,user_id uuid references auth.users(id));
 create function auth.uid() returns uuid language sql as $$select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid$$;
 create function auth.jwt() returns jsonb language sql as $$select current_setting('request.jwt.claims')::jsonb$$;`)
 for(const file of fs.readdirSync('supabase').filter(x=>x.endsWith('.sql')).sort())await pg.exec(fs.readFileSync('supabase/'+file,'utf8'))
 await pg.exec(fs.readFileSync('tests/roles.sql','utf8'))
 await pg.exec(fs.readFileSync('tests/load.sql','utf8'))
 console.log('Database tests passed')
}catch(e){console.error(e.message,e.where,e.position,e.detail);process.exitCode=1}
finally{await pg.close()}
