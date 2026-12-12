import { chromium, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { createServer, request } from 'node:http';
import { PDFDocument } from 'pdf-lib';

const require=createRequire(import.meta.url);
const password=randomUUID();
const username='preview';
const sections=['portfolio/profile','portfolio/contact','portfolio/projects','portfolio/skills','portfolio/interests','portfolio/resume','site','settings/public'];
const data={};
for(const section of sections) {
  const res=await fetch('https://derrickml.com/api/'+section,{signal:AbortSignal.timeout(12000)});
  if(!res.ok)throw new Error(section);
  data[section.replace('portfolio/','').replace('/public','')]=await res.json();
}
data.settings.email={host:'',port:465,secure:true,user:'',to:'',from:''};
data.settings.analytics={};
data.site.testimonials={sourceUrl:''};
data.subscriptions={settings:{enabled:false},subscriptions:[],reminderHistory:[]};
data.secrets={};
const root=mkdtempSync(join(tmpdir(),'dm-browser-'));
for(const [key,value] of Object.entries(data))writeFileSync(join(root,key+'.json'),JSON.stringify(value));
Object.assign(process.env,{NODE_ENV:'test',PORTFOLIO_TEST_MYSQL:'0',DATA_DIR:root,UPLOADS_DIR:join(root,'uploads'),
  SESSION_SECRET:randomUUID(),ADMIN_USERNAME:username,ADMIN_PASSWORD_HASH:require('bcryptjs').hashSync(password,4),
  EMAIL_USERNAME:'',EMAIL_PASSWORD:'',CRON_SECRET:''});
const {app}=require('../../server');
const backend=app.listen(0,'127.0.0.1');
await once(backend,'listening');
const port=backend.address().port;
const child=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-p','3197','-H','127.0.0.1'],{
  env:{PATH:process.env.PATH,SystemRoot:process.env.SystemRoot,NODE_ENV:'production',PORTFOLIO_API:'http://127.0.0.1:'+port},stdio:'inherit'
});
const proxy=createServer((req,res)=>{
  const target=/^\/(api\/|assets\/|send-email$)/.test(req.url)?port:3197;
  const upstream=request({host:'127.0.0.1',port:target,path:req.url,headers:req.headers,method:req.method},r=>{
    res.writeHead(r.statusCode,r.headers);r.pipe(res);
  });
  upstream.on('error',()=>{res.writeHead(503);res.end()});
  req.pipe(upstream);
});
proxy.listen(0,'127.0.0.1');
await once(proxy,'listening');
const baseURL='http://127.0.0.1:'+proxy.address().port;
const errors=[];
let browser;
try{
  for(let i=0;i<80;i++){
    if(child.exitCode!==null)throw new Error('Test frontend unavailable');
    if((await fetch(baseURL+'/robots.txt')).ok)break;
    await new Promise(resolve=>setTimeout(resolve,250));
  }
  browser=await chromium.launch({channel:process.platform==='win32'?'chrome':undefined});
  mkdirSync('../tmp',{recursive:true});
  const page=await browser.newPage({baseURL,colorScheme:'light',reducedMotion:'reduce'});
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',msg=>{if(msg.type()==='error')console.log(msg.text().slice(0,150))});
  page.setDefaultTimeout(9000);
  for(const width of [1440,1024,768,390,320]){
    await page.setViewportSize({width,height:900});
    await page.goto('/');
    await page.locator('time').filter({hasText:/:/}).waitFor();
    await page.evaluate(()=>document.fonts.ready);
    await expect(page.locator('body')).toHaveJSProperty('scrollWidth',width);
    await expect(page.locator('.portrait')).toHaveJSProperty('complete',true);
    if([1440,390].includes(width))await page.screenshot({path:'../tmp/home-'+width+'.png'});
    if(width===390){
      await page.locator('#menu').focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('nav a').first()).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(page.locator('#menu')).toBeFocused();
    }
  }
  await page.getByTitle('Switch to dark theme').click();
  await page.locator('#projects').scrollIntoViewIfNeeded();
  await page.screenshot({path:'../tmp/work-dark.png'});
  await page.locator('.filters button').nth(1).click();
  await expect(page.locator('.projects article')).toHaveCount(1);
  await page.locator('.projects h3 a').first().click();
  await expect(page.locator('.detail h1')).toBeVisible();
  await page.goto('/resume');
  await expect(page.locator('details').first()).toBeVisible();
  const pdf=await page.request.get('/resume.pdf');
  console.log('Resume pages:',(await PDFDocument.load(await pdf.body())).getPageCount());
  await page.setViewportSize({width:1366,height:900});
  await page.goto('/admin');
  await page.fill('#login-username',username);
  await page.fill('#login-password',password);
  await page.click('#login-form button');
  await page.click('.sidebar-nav a[data-section=settings]');
  await page.click('#panel-settings-design-tab');
  await page.fill('[data-design=displayName]','Local Preview');
  await page.click('#preview-btn');
  await expect(page.frameLocator('#public-preview').locator('h1')).toContainText('Local');
  await page.click('[data-close-dialog=preview-dialog]');
  await page.click('#save-current');
  await expect(page.locator('#save-status')).toContainText('Saved');
  await page.goto('/');
  await expect(page.locator('h1')).toContainText('Local');
  expect(errors).toEqual([]);
  console.log('Responsive layout, navigation, theme, project, resume, admin sign-in, draft and publish passed');
} finally {
  await browser?.close();
  child.kill();
  for(const server of [backend,proxy]){server.close();server.closeAllConnections()}
  rmSync(root,{recursive:true,force:true,maxRetries:4});
}
