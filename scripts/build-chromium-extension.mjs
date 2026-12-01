import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {build} from "esbuild";

const root=fileURLToPath(new URL("../",import.meta.url));
const artifacts=path.join(root,"artifacts");
const extension=path.join(root,"extension","chromium");
const firefox=path.join(root,"extension","firefox");
const files=["background.js","canvas-content.js","gradescope-content.js","kairos-bridge.js","manifest.json","icon48.png","icon96.png","LICENSE","THIRD_PARTY_NOTICES"];
const storeHosts=new Set(["https://canvas.uw.edu/*","https://mykairos.me/*","https://www.gradescope.com/*"]);

async function outputDirectory(directory,expectedFiles){
  const output=path.resolve(directory);
  assert.equal(path.dirname(output),artifacts,"Chromium build must use a directory inside artifacts.");
  for(const parent of [artifacts,output]){
    await fs.mkdir(parent,{recursive:true});
    const state=await fs.lstat(parent);
    assert(state.isDirectory()&&!state.isSymbolicLink(),"Chromium build output must be a regular directory.");
  }
  for(const file of await fs.readdir(output)){
    const state=await fs.lstat(path.join(output,file));
    assert(expectedFiles.includes(file)&&state.isFile()&&!state.isSymbolicLink()&&state.nlink===1,
      "Chromium build output contains an unexpected item.");
  }
  return output;
}

export async function buildChromiumExtension({store=false,outdir=path.join(artifacts,store?"chromium-store-extension":"chromium-extension")}={}){
  const expectedFiles=store?[...files,"icon128.png"]:files;
  const output=await outputDirectory(outdir,expectedFiles);
  const config=JSON.parse(await fs.readFile(path.join(root,"tsconfig.json"),"utf8"));
  const result=await build({
    absWorkingDir:root,
    tsconfigRaw:{...config,compilerOptions:{...config.compilerOptions,alwaysStrict:false}},
    banner:{js:'"use strict";'},
    preserveSymlinks:true,
    entryPoints:{
      background:path.join(extension,"src","background.ts"),
      "kairos-bridge":path.join(firefox,"src","content","kairos-bridge.ts"),
      "canvas-content":path.join(extension,"src","canvas-content.ts"),
      "gradescope-content":path.join(extension,"src","gradescope-content.ts"),
    },
    define:{browser:"chrome"},
    outdir:output,
    write:false,
    bundle:true,platform:"browser",format:"iife",target:"chrome120",
    minify:false,sourcemap:false,
    alias:{"@":path.join(root,"src")},
    logLevel:"info",
  });
  const generated=new Map(result.outputFiles.map(file=>[path.basename(file.path),file.contents]));
  const manifestBytes=await fs.readFile(path.join(extension,"manifest.json"));
  if(store){
    const manifest=JSON.parse(manifestBytes.toString("utf8"));
    manifest.host_permissions=manifest.host_permissions.filter(host=>storeHosts.has(host));
    for(const script of manifest.content_scripts){
      script.matches=script.matches.filter(host=>storeHosts.has(host));
      assert(script.matches.length>0,"Chromium store content script must match an approved host.");
    }
    manifest.icons["128"]="icon128.png";
    generated.set("manifest.json",Buffer.from(JSON.stringify(manifest,null,2)+"\n"));
    generated.set("icon128.png",await fs.readFile(path.join(extension,"icon128.png")));
  }else{
    generated.set("manifest.json",manifestBytes);
  }
  for(const name of ["icon48.png","icon96.png","LICENSE","THIRD_PARTY_NOTICES"]){
    generated.set(name,await fs.readFile(path.join(firefox,name)));
  }
  assert.deepEqual([...generated.keys()].sort(),expectedFiles.slice().sort());
  await outputDirectory(output,expectedFiles);
  for(const [name,bytes] of generated)await fs.writeFile(path.join(output,name),bytes);
  return {outdir:output};
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2);
  assert(args.length===0||(args.length===1&&args[0]==="--store"),"Use --store for a Chrome Web Store build.");
  const {outdir}=await buildChromiumExtension({store:args[0]==="--store"});
  console.log("Unpacked Chromium Canvas bridge: "+path.relative(root,outdir));
}
