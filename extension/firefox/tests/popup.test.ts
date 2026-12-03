// @vitest-environment jsdom
import fs from "node:fs";
import path from "node:path";
import {expect,it} from "vitest";

it("keeps the packaged popup status and brand contract",()=>{
  const html=fs.readFileSync(path.join(process.cwd(),"extension/firefox/popup.html"),"utf8");
  const document=new DOMParser().parseFromString(html,"text/html");

  expect(document.documentElement.lang).toBe("en");
  expect(document.querySelector('img[src="icon48.png"]')).not.toBeNull();
  expect(document.querySelector("#canvas-status")?.textContent).toMatch(/Checking Canvas/);
  expect(document.querySelector("#gradescope-status")?.textContent).toMatch(/Checking Gradescope/);
  expect(document.querySelector("#extension-version")).not.toBeNull();
  expect(document.querySelector('script[src="dist/popup.js"]')).not.toBeNull();
  expect(document.querySelector('meta[name="color-scheme"]')?.getAttribute("content")).toBe("light dark");
});
