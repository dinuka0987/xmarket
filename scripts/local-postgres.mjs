import EmbeddedPostgres from 'embedded-postgres';
import fs from 'node:fs';
const pg=new EmbeddedPostgres({databaseDir:'.local-postgres',user:'xmarket',password:'xmarket',port:5432,persistent:true,postgresFlags:['-h','127.0.0.1'],onLog:()=>{},onError:message=>console.error(String(message))});
if(!fs.existsSync('.local-postgres/PG_VERSION'))await pg.initialise();
await pg.start();
const client=pg.getPgClient();await client.connect();const result=await client.query("SELECT 1 FROM pg_database WHERE datname='xmarket'");await client.end();if(!result.rows.length)await pg.createDatabase('xmarket');
console.log('Local PostgreSQL ready on 127.0.0.1:5432. Keep this process running.');
const timer=setInterval(()=>{},60000);
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,async()=>{clearInterval(timer);await pg.stop();process.exit(0);});
