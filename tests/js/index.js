// `node --test tests/js` 在按模块解析目录的 Node 版本上会进入此文件；
// 按目录扫描的版本则直接执行各个 *.test.mjs。
// 测试及其依赖包含顶层 await，不能用同步 require() 加载。
const { readdirSync } = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const files = readdirSync(__dirname).filter((f) => f.endsWith(".test.mjs")).sort();
if (files.length === 0) {
  throw new Error("tests/js/index.js：同目录没有 *.test.mjs，测试套件丢失");
}

async function loadTests() {
  for (const f of files) {
    await import(pathToFileURL(path.join(__dirname, f)).href);
  }
}

loadTests().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
