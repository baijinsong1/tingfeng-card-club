const fs = require("node:fs");
const path = require("node:path");

const projectRoot = path.resolve(__dirname, "..");
const manifest = JSON.parse(
  fs.readFileSync(path.join(projectRoot, "project.manifest.json"), "utf8")
);
const projectConfig = JSON.parse(
  fs.readFileSync(path.join(projectRoot, "project.config.json"), "utf8")
);
const packageJson = JSON.parse(
  fs.readFileSync(path.join(projectRoot, "package.json"), "utf8")
);
const miniProgramConfig = require(path.join(
  projectRoot,
  "miniprogram/config/index.js"
));
const business = require(path.join(projectRoot, "config/business.json"));

const issues = [];
const releaseStatuses = new Set([
  "not_started",
  "draft",
  "reviewing",
  "approved",
  "rejected",
  "configured"
]);

if (!/^wx[a-zA-Z0-9]{16}$/.test(manifest.appId || "")) {
  issues.push("project.manifest.json: invalid appId");
}
if (projectConfig.appid !== manifest.appId) {
  issues.push("project.config.json: appid does not match project.manifest.json");
}
if (manifest.cloud.environmentId !== miniProgramConfig.cloud.environmentId) {
  issues.push("cloud environment does not match project.manifest.json");
}
if (manifest.cloud.functionName !== miniProgramConfig.cloud.functionName) {
  issues.push("cloud function name does not match project.manifest.json");
}
if (manifest.release.sourceVersion !== packageJson.version) {
  issues.push("package.json version does not match release.sourceVersion");
}
["reviewStatus"].forEach((field) => {
  if (!releaseStatuses.has(manifest.release[field])) {
    issues.push(`project.manifest.json: invalid release.${field}`);
  }
});
["filing", "certification", "privacyGuide"].forEach((field) => {
  if (!releaseStatuses.has(manifest.compliance[field])) {
    issues.push(`project.manifest.json: invalid compliance.${field}`);
  }
});
if (
  business.openingHour < 0 ||
  business.closingHour > 24 ||
  business.openingHour >= business.closingHour
) {
  issues.push("config/business.json: invalid business hours");
}
if (!/^[a-zA-Z][a-zA-Z0-9_-]+$/.test(manifest.ai.skill || "")) {
  issues.push("project.manifest.json: invalid AI skill name");
}

if (issues.length) {
  console.error(`Project verification failed with ${issues.length} issue(s):`);
  issues.forEach((issue) => console.error(`- ${issue}`));
  process.exit(1);
}

console.log(
  `Project verification passed: ${manifest.name} ${packageJson.version}, AI ${manifest.ai.enabled ? "enabled" : "disabled"}.`
);

