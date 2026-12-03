const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "../miniprogram");
const projectRoot = path.resolve(__dirname, "..");
const errors = [];

function read(file) {
  return fs.readFileSync(path.join(projectRoot, file), "utf8");
}

function checkJson(file) {
  try {
    JSON.parse(read(file));
  } catch (error) {
    errors.push(`${file}: invalid JSON (${error.message})`);
  }
}

function checkJavaScript(file) {
  try {
    new vm.Script(read(file), { filename: file });
  } catch (error) {
    errors.push(`${file}: invalid JavaScript (${error.message})`);
  }
}

function checkWxml(file) {
  const source = read(file).replace(/\{\{[\s\S]*?\}\}/g, "EXPR");
  const voidTags = new Set(["image", "input", "icon", "progress", "checkbox", "radio", "slider", "switch"]);
  const stack = [];
  const tagPattern = /<\/?([a-zA-Z][\w-]*)(?:\s[^<>]*?)?\/?>/g;
  let match;
  while ((match = tagPattern.exec(source))) {
    const full = match[0];
    const name = match[1];
    if (full.startsWith("</")) {
      const open = stack.pop();
      if (open !== name) {
        errors.push(`${file}: closing </${name}> does not match <${open || "none"}>`);
        return;
      }
    } else if (!full.endsWith("/>") && !voidTags.has(name)) {
      stack.push(name);
    }
  }
  if (stack.length) errors.push(`${file}: unclosed tags ${stack.join(", ")}`);

  const jsFile = file.replace(/\.wxml$/, ".js");
  if (!fs.existsSync(path.join(projectRoot, jsFile))) return;
  const js = read(jsFile);
  const handlerPattern = /(?:bindtap|catchtap|bindinput|bindconfirm)="([^"]+)"/g;
  while ((match = handlerPattern.exec(source))) {
    const handler = match[1];
    const methodPattern = new RegExp(`\\b${handler}\\s*\\(`);
    if (!methodPattern.test(js)) {
      errors.push(`${file}: missing event handler ${handler}()`);
    }
  }
}

const jsonFiles = [
  "project.manifest.json",
  "config/business.json",
  "project.config.json",
  "package.json",
  "miniprogram/app.json",
  "miniprogram/sitemap.json",
  "cloudfunctions/tingfengApi/package.json",
  "cloudfunctions/tingfengApi/config.json"
];
jsonFiles.forEach(checkJson);

const app = JSON.parse(read("miniprogram/app.json"));
const requiredPageFiles = [".js", ".json", ".wxml", ".wxss"];
app.pages.forEach((pagePath) => {
  requiredPageFiles.forEach((extension) => {
    const file = `miniprogram/${pagePath}${extension}`;
    if (!fs.existsSync(path.join(projectRoot, file))) errors.push(`${file}: missing`);
    if (extension === ".json") checkJson(file);
    if (extension === ".js") checkJavaScript(file);
    if (extension === ".wxml") checkWxml(file);
  });
});

app.tabBar.list.forEach((item) => {
  if (!app.pages.includes(item.pagePath)) errors.push(`${item.pagePath}: tabBar page not registered`);
});

const allFiles = [];
function walk(directory) {
  fs.readdirSync(directory, { withFileTypes: true }).forEach((entry) => {
    if (entry.isDirectory() && entry.name === "node_modules") return;
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(absolute);
    else allFiles.push(absolute);
  });
}
walk(root);
walk(path.join(projectRoot, "cloudfunctions"));

allFiles.filter((file) => file.endsWith(".js")).forEach((file) => {
  checkJavaScript(path.relative(projectRoot, file));
});
allFiles.filter((file) => file.endsWith(".json")).forEach((file) => {
  checkJson(path.relative(projectRoot, file));
});
allFiles.filter((file) => file.endsWith(".wxml")).forEach((file) => {
  checkWxml(path.relative(projectRoot, file));
});

const assetPaths = new Set();
allFiles
  .filter((file) => /\.(wxml|wxss|js)$/.test(file))
  .forEach((file) => {
    const content = fs.readFileSync(file, "utf8");
    const pattern = /\/assets\/[A-Za-z0-9._/-]+/g;
    let match;
    while ((match = pattern.exec(content))) assetPaths.add(match[0]);
  });

assetPaths.forEach((assetPath) => {
  const file = path.join(root, assetPath.replace(/^\/+/, ""));
  if (!fs.existsSync(file)) errors.push(`${assetPath}: missing asset`);
});

if (errors.length) {
  console.error(`Miniprogram validation failed with ${errors.length} issue(s):`);
  errors.forEach((error) => console.error(`- ${error}`));
  process.exit(1);
}

console.log(`Miniprogram validation passed: ${app.pages.length} pages, ${allFiles.length} files.`);
