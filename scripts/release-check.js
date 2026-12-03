const fs = require("node:fs");
const path = require("node:path");
const { execFileSync, spawnSync } = require("node:child_process");

const projectRoot = path.resolve(__dirname, "..");
const manifest = JSON.parse(
  fs.readFileSync(path.join(projectRoot, "project.manifest.json"), "utf8")
);
const packageJson = JSON.parse(
  fs.readFileSync(path.join(projectRoot, "package.json"), "utf8")
);

function argValue(name) {
  const inline = process.argv.find((item) => item.startsWith(`${name}=`));
  if (inline) return inline.slice(name.length + 1);
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : "";
}

function gitValue(args) {
  return execFileSync("git", args, {
    cwd: projectRoot,
    encoding: "utf8"
  }).trim();
}

function compareVersions(left, right) {
  const a = String(left).split(".").map(Number);
  const b = String(right).split(".").map(Number);
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    const difference = (a[index] || 0) - (b[index] || 0);
    if (difference) return difference;
  }
  return 0;
}

const target = argValue("--target") || "status";
const release = manifest.release || {};
const compliance = manifest.compliance || {};
const blockers = [];

if (target === "status") {
  console.log(
    JSON.stringify(
      {
        project: manifest.name,
        appId: manifest.appId,
        packageVersion: packageJson.version,
        sourceVersion: release.sourceVersion,
        reviewingVersion: release.reviewingVersion,
        uploadedVersion: release.uploadedVersion,
        reviewStatus: release.reviewStatus,
        filing: compliance.filing,
        certification: compliance.certification,
        privacyGuide: compliance.privacyGuide,
        ai: manifest.ai,
        head: gitValue(["rev-parse", "--short", "HEAD"]),
        dirty: Boolean(gitValue(["status", "--porcelain"]))
      },
      null,
      2
    )
  );
  process.exit(0);
}

const configCheck = spawnSync(
  process.execPath,
  [path.join(projectRoot, "scripts/sync-business-config.js")],
  { cwd: projectRoot, encoding: "utf8" }
);
if (configCheck.status !== 0) {
  blockers.push("business configuration is not synchronized");
}
if (gitValue(["status", "--porcelain"])) {
  blockers.push("working tree is not clean");
}
if (packageJson.version !== release.sourceVersion) {
  blockers.push(
    `package.json version ${packageJson.version} does not match manifest sourceVersion ${release.sourceVersion}`
  );
}
if (release.uploadedVersion === release.sourceVersion) {
  blockers.push(`${release.sourceVersion} has already been uploaded`);
} else if (compareVersions(release.sourceVersion, release.uploadedVersion) <= 0) {
  blockers.push(
    `sourceVersion ${release.sourceVersion} must be greater than uploadedVersion ${release.uploadedVersion}`
  );
}

if (target === "publish") {
  if (release.reviewStatus !== "approved") {
    blockers.push(`code review is ${release.reviewStatus || "unknown"}`);
  }
  if (compliance.filing !== "approved") {
    blockers.push(`filing is ${compliance.filing || "unknown"}`);
  }
  if (compliance.privacyGuide !== "configured") {
    blockers.push("privacy guide is not configured");
  }
}

if (blockers.length) {
  console.error(`Release check failed for "${target}":`);
  blockers.forEach((blocker) => console.error(`- ${blocker}`));
  process.exit(1);
}

console.log(`Release check passed for "${target}": ${release.sourceVersion}`);

