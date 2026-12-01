import {afterAll,expect,it} from "vitest";
import fs from "node:fs/promises";
import path from "node:path";
import {buildChromiumExtension} from "../../scripts/build-chromium-extension.mjs";

const outputs:string[]=[];
afterAll(async()=>{
  for(const output of outputs){
    const parent=await fs.realpath(path.resolve("artifacts"));
    const actual=await fs.realpath(output);
    if(path.dirname(actual)===parent&&path.basename(actual).startsWith("chromium-build-test-")){
      await fs.rm(actual,{recursive:true,force:true});
    }
  }
});

async function createOutput(){
  await fs.mkdir("artifacts",{recursive:true});
  const output=await fs.mkdtemp(path.resolve("artifacts/chromium-build-test-"));
  outputs.push(output);
  return output;
}

it("builds Canvas and Gradescope runtimes with exact development site permissions",async()=>{
  const output=await createOutput();
  const ready=await buildChromiumExtension({outdir:output});
  expect(ready.outdir).toBe(output);
  const manifest=JSON.parse(await fs.readFile(path.join(output,"manifest.json"),"utf8"));
  expect(manifest.manifest_version).toBe(3);
  expect(manifest.version).toBe("0.6.0");
  expect(manifest.background).toEqual({service_worker:"background.js"});
  expect(manifest.host_permissions.slice().sort()).toEqual([
    "http://127.0.0.1/*","http://localhost/*","https://canvas.uw.edu/*","https://mykairos.me/*","https://www.gradescope.com/*",
  ]);
  expect(manifest.permissions??[]).toEqual([]);
  expect(manifest.browser_specific_settings).toBeUndefined();
  expect(manifest.content_scripts.flatMap((script:{js:string[]})=>script.js).sort()).toEqual(["canvas-content.js","gradescope-content.js","kairos-bridge.js"]);
  expect(manifest.content_scripts.find((script:{js:string[]})=>script.js.includes("gradescope-content.js"))?.matches).toEqual(["https://www.gradescope.com/*"]);
  const files=(await fs.readdir(output)).sort();
  expect(files).toEqual(["LICENSE","THIRD_PARTY_NOTICES","background.js","canvas-content.js","gradescope-content.js","icon48.png","icon96.png","kairos-bridge.js","manifest.json"].sort());
  expect(await fs.readFile(path.join(output,"kairos-bridge.js"),"utf8")).toContain("chrome.runtime.sendMessage");
});

it("packages the store build with exact production hosts and a 128 pixel icon",async()=>{
  const output=await createOutput();
  await buildChromiumExtension({outdir:output,store:true});
  const manifest=JSON.parse(await fs.readFile(path.join(output,"manifest.json"),"utf8"));
  expect(manifest.host_permissions.slice().sort()).toEqual(["https://canvas.uw.edu/*","https://mykairos.me/*","https://www.gradescope.com/*"].sort());
  expect(manifest.content_scripts.map((script:{matches:string[]})=>script.matches)).toEqual([
    ["https://mykairos.me/*"],["https://canvas.uw.edu/*"],["https://www.gradescope.com/*"],
  ]);
  expect(manifest.icons["128"]).toBe("icon128.png");
  const icon=await fs.readFile(path.join(output,"icon128.png"));
  expect(icon.readUInt32BE(16)).toBe(128);
  expect(icon.readUInt32BE(20)).toBe(128);
});
