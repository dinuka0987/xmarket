import { chromium } from 'playwright';
import fs from 'node:fs';
fs.mkdirSync('artifacts',{recursive:true});
const browser=await chromium.launch();
const page=await browser.newPage({viewport:{width:1440,height:1080},deviceScaleFactor:1});
await page.goto('http://localhost:5173/');await page.waitForTimeout(1000);await page.screenshot({path:'artifacts/dashboard-desktop.png',fullPage:true});
await page.setViewportSize({width:390,height:844});await page.goto('http://localhost:5173/stocks');await page.waitForTimeout(500);
console.log(await page.evaluate(()=>[...document.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).map(e=>({tag:e.tagName,cls:typeof e.className==='string'?e.className:'svg',width:e.getBoundingClientRect().width,right:e.getBoundingClientRect().right})).slice(0,15)));
await page.screenshot({path:'artifacts/stocks-mobile.png',fullPage:true});await browser.close();
