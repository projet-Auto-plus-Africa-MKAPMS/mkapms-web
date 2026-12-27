import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const dir=mkdtempSync(join(tmpdir(),'mkapms-migration-trigger-'));
const check=fileURLToPath(new URL('./check-migrations.mjs',import.meta.url));
try{
 mkdirSync(join(dir,'drizzle/meta'),{recursive:true});
 writeFileSync(join(dir,'drizzle/meta/_journal.json'),JSON.stringify({entries:[{tag:'0000_fixture',when:1}]}));
 const run=statement=>{writeFileSync(join(dir,'drizzle/0000_fixture.sql'),'CREATE TABLE "users" (id int);\n'+statement);return spawnSync(process.execPath,[check],{cwd:dir,encoding:'utf8'});};
 for(const event of ['UPDATE','UPDATE OF role, status']){
  const valid=run(`CREATE TRIGGER "t" BEFORE ${event} ON "users" FOR EACH ROW EXECUTE FUNCTION f();`);assert.equal(valid.status,0,valid.stderr);
  const invalid=run(`CREATE TRIGGER "t" BEFORE ${event} ON "missing" FOR EACH ROW EXECUTE FUNCTION f();`);assert.equal(invalid.status,1);assert.match(invalid.stderr,/modifie « missing »/);
 }
 const dml=run('UPDATE "missing" SET x=1;');assert.equal(dml.status,1);assert.match(dml.stderr,/modifie « missing »/);
 const after=run('CREATE TRIGGER t BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION f(); UPDATE missing SET x=1;');assert.equal(after.status,1);assert.match(after.stderr,/modifie « missing »/);
 console.log('PASS trigger migration target checked, genuine invalid UPDATE still rejected');
}finally{rmSync(dir,{recursive:true,force:true});}
