const fs = require("node:fs");
const path = require("node:path");

const appid = String(process.argv[2] || "").trim();
if (!/^wx[a-zA-Z0-9]{16}$/.test(appid)) {
  console.error("AppID 格式不正确，应为 wx 开头、共 18 位。");
  console.error("用法：npm run set-appid -- wx1234567890abcdef");
  process.exit(1);
}

const configPath = path.resolve(__dirname, "../project.config.json");
const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
config.appid = appid;
fs.writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`, "utf8");
console.log(`AppID 已写入 ${configPath}`);
