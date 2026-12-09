import { SQL } from 'bun';
import { randomBytes, generateKeyPairSync } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { migratePlatform } from '../apps/api/src/db/platform-migrate';
import { provisionPlatform } from '../apps/api/src/db/platform-provision';
import { reportError } from '../apps/api/src/observability/logger';

// Local only: provisions the platform in the local Docker PostgreSQL. For Neon, see infra/vercel.
async function setup() {
  const configPath=resolve('.env.local'),directory=resolve('tmp/platform-demo');
  const config=Bun.file(configPath);
  if(await config.exists()&&/^PORDEN_DATABASE_URL=/m.test(await config.text()))throw Error('.env.local already has a platform configuration; reuse it instead of reprovisioning');
  const adminUrl=new URL(process.env.PORDEN_DEMO_ADMIN_DATABASE_URL||'postgres://porden_admin:local-admin-only@127.0.0.1:54329/postgres');
  if(!['127.0.0.1','localhost'].includes(adminUrl.hostname))throw Error('Demo setup requires a local PostgreSQL server');
  const admin=new SQL(adminUrl.href);
  let database:SQL|undefined;
  try {
    const existing=await admin`SELECT rolname FROM pg_roles WHERE rolname='porden_platform'`;
    if(existing.length)throw Error('porden_platform role already exists; configure its existing database explicitly');
    const dbPassword=randomBytes(32).toString('hex');
    await admin.unsafe(`CREATE ROLE porden_platform LOGIN PASSWORD '${dbPassword}'`);
    await admin.unsafe('CREATE DATABASE porden_platform OWNER porden_platform');
    await admin.unsafe('REVOKE CONNECT ON DATABASE porden_platform FROM PUBLIC; GRANT CONNECT ON DATABASE porden_platform TO porden_platform').simple();
    const databaseUrl=new URL(adminUrl);databaseUrl.username='porden_platform';databaseUrl.password=dbPassword;databaseUrl.pathname='/porden_platform';
    database=new SQL({url:databaseUrl.href,prepare:false});await migratePlatform(database);
    const orgA=crypto.randomUUID(),orgB=crypto.randomUUID();
    const organizations=[{id:orgA,name:'Company A',humanApprovalRequired:false},{id:orgB,name:'Company B',humanApprovalRequired:false}];
    const principals:Parameters<typeof provisionPlatform>[1]['principals']=[];
    for(const [organizationId,company] of [[orgA,'a'],[orgB,'b']]) {
      for(const role of ['member','approver'] as const)principals.push({id:crypto.randomUUID(),organizationId,name:`Company ${company.toUpperCase()} ${role}`,login:`${company}.${role}`,kind:'human' as const,role,secret:randomBytes(24).toString('base64url')});
      principals.push({id:crypto.randomUUID(),organizationId,name:`Company ${company.toUpperCase()} agent`,login:`${company}.agent`,kind:'integration' as const,role:'member' as const,secret:randomBytes(32).toString('base64url')});
    }
    await provisionPlatform(database,{organizations,principals});
    await mkdir(directory,{recursive:true});
    const keyPath=resolve(directory,'platform.pem');await writeFile(keyPath,generateKeyPairSync('ec',{namedCurve:'prime256v1'}).privateKey.export({type:'pkcs8',format:'pem'}),{flag:'wx',mode:0o600});
    await writeFile(resolve(directory,'accounts.json'),JSON.stringify({organizations,principals},null,2),{flag:'wx',mode:0o600});
    // The merchant acts as Company A and the courier as Company B.
    const secret=(login:string)=>principals.find(principal=>principal.login===login)?.secret;
    const env=['','# Added by setup:platform:demo',`PORDEN_DATABASE_URL=${databaseUrl.href}`,'PORDEN_PUBLIC_ORIGIN=http://localhost:4000','PORDEN_ALLOWED_ORIGINS=http://localhost:4000,http://localhost:4100,http://localhost:4200',`PORDEN_SESSION_SECRET=${randomBytes(48).toString('hex')}`,`PORDEN_SIGNING_KEY_PATH=${keyPath.replaceAll('\\','/')}`,'PORDEN_API_ORIGIN=http://localhost:5300','PORDEN_DEMO_LOGIN=a.approver',`MERCHANT_PORDEN_INTEGRATION_TOKEN=${secret('a.agent')}`,`MERCHANT_PORDEN_ORGANIZATION_ID=${orgA}`,`COURIER_PORDEN_INTEGRATION_TOKEN=${secret('b.agent')}`,`COURIER_PORDEN_ORGANIZATION_ID=${orgB}`];
    await writeFile(configPath,env.join('\n')+'\n',{flag:'a',mode:0o600});
    console.log('Prepared the local Porden platform and added its settings to .env.local. Local accounts: tmp/platform-demo/accounts.json. Start dev:api, dev:porden, dev:merchant and dev:courier in separate terminals.');
  }finally{await database?.close();await admin.close();}
}
await setup().catch(error=>{reportError('local platform setup',error);process.exitCode=1;});
