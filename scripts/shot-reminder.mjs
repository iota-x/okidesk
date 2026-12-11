import { chromium } from "@playwright/test";
const b=await chromium.launch();
for (const dark of [false,true]) {
const ctx=await b.newContext({viewport:{width:1440,height:900},storageState:new URL("../.auth-state.json",import.meta.url).pathname,timezoneId:"Asia/Kolkata",colorScheme:dark?"dark":"light"});
const p=await ctx.newPage();
await p.goto("http://localhost:3000/submit?demoReminder=1",{waitUntil:"networkidle"});
await p.getByText("Okidesk · now").waitFor({timeout:30000});
await p.addStyleTag({content:"nextjs-portal{display:none!important}"});
const o=new URL("../docs/shots/submit/",import.meta.url).pathname+"17-reminder-card"+(dark?"-dark":"");
await p.screenshot({path:o+".png"});
if(!dark){await p.getByRole("button",{name:"Cancel hand-in"}).click();await p.screenshot({path:o+"-confirm.png"});}
await ctx.close();}
await b.close();
