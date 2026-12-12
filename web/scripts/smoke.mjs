import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {PDFDocument} from 'pdf-lib';

const data={
  profile:{name:'Test Author',fullName:'Test Author',details:[],socialLinks:[],meta:{},tagline:'Engineer'},
  skills:[],interests:[],contact:{emails:[],phones:[],socialLinks:[]},
  resume:{summary:{text:'Summary'},experience:[{title:'Developer',period:'Now',bullets:['Built a product']}],education:[]},
  projects:[{id:'abc',title:'Test Project',description:'New website',technologies:[],highlights:[],image:''}],
  site:{navigation:[],design:{theme:'light',timezone:'Africa/Kampala'},testimonials:{},projects:{},contactForm:{},
    sections:Object.fromEntries(['about','resume','contact','projects','skills','interests','testimonials','insights'].map(s=>[s,{title:s,enabled:true}])),
    insights:[{slug:'first',published:true,title:'First',date:'2026-01-01',summary:'Article',body:'Hello reader'}]},
  settings:{images:{},analytics:{}}
};
const backend=createServer((req,res)=>{
  if(req.url==='/admin.html')return res.end('<title>Editor</title>');
  if(req.url!=='/api/public/portfolio')res.statusCode=404;
  res.setHeader('Content-Type','application/json');
  res.end(JSON.stringify(data));
});
backend.listen(0,'127.0.0.1');
await once(backend,'listening');
const base='http://127.0.0.1:3198';
const child=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-p','3198','-H','127.0.0.1'],{
  env:{...process.env,NODE_ENV:'production',PORTFOLIO_API:'http://127.0.0.1:'+backend.address().port},stdio:'inherit'
});
try {
  for(let i=0;i<80;i++){
    if(child.exitCode!==null)throw new Error('Next failed to start');
    if(await fetch(base+'/robots.txt').then(r=>r.ok).catch(()=>false))break;
    await new Promise(resolve=>setTimeout(resolve,250));
  }
  for(const [path,text] of Object.entries({'/':'Test Project','/admin':'Editor','/resume':'Built a product','/projects/test-project--abc':'New website','/insights/first':'Hello reader','/sitemap.xml':'/insights/first'})) {
    const r=await fetch(base+path);
    assert.equal(r.status,200,path);
    const body=await r.text();
    assert(body.includes(text),path);
    if(path==='/'){
      const nonce=r.headers.get('content-security-policy').match(/nonce-([^']+)/)[1];
      assert(body.includes('nonce="'+nonce+'"'));
    }
  }
  const pdf=await fetch(base+'/resume.pdf',{signal:AbortSignal.timeout(12000)});
  assert.equal(pdf.status,200);
  assert((await PDFDocument.load(await pdf.arrayBuffer())).getPageCount()>=1);
  assert.equal((await fetch(base+'/admin.html',{redirect:'manual'})).status,308);
  for(const key of ['projects','insights','resume'])data.site.sections[key].enabled=false;
  for(const path of ['/resume','/resume.pdf','/projects/test-project--abc','/insights/first']) {
    const r=await fetch(base+path,{headers:{'User-Agent':'Googlebot'}});
    assert.equal(r.status,404,path);
  }
  assert.doesNotMatch(await (await fetch(base+'/sitemap.xml')).text(),/insights|projects|resume/);
  console.log('SSR, admin redirect, nonce, article, case study, PDF, sitemap and disabled routes passed');
} finally {
  child.kill();
  backend.close();
  backend.closeAllConnections();
}
