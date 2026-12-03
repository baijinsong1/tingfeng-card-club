const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const clientName = process.env.CODEX_DEVTOOLS_CLIENT || "Codex";

function parsePayload(output) {
  const start = output.indexOf("{");
  const end = output.lastIndexOf("}");
  if (start < 0 || end <= start) {
    throw new Error(`Unable to parse wechatide output:\n${output}`);
  }
  return JSON.parse(output.slice(start, end + 1));
}

function runStatus(skillVersion) {
  const result = spawnSync(
    "wechatide",
    [
      "-c",
      clientName,
      "check_wechatide_status",
      "--skill-version",
      skillVersion
    ],
    { encoding: "utf8" }
  );
  if (result.error) throw result.error;
  return parsePayload(`${result.stdout || ""}\n${result.stderr || ""}`);
}

function installedSkillVersion(skillPath) {
  const source = fs.readFileSync(path.join(skillPath, "SKILL.md"), "utf8");
  const match = source.match(/^version:\s*([^\s]+)/m);
  if (!match) throw new Error("Installed wechatide skill has no version");
  return match[1];
}

const initial = runStatus("0.0.0");
const initialResult = initial.result || {};
const skillPath = initialResult.skillPath;
if (!skillPath) throw new Error("wechatide did not return skillPath");

const version = installedSkillVersion(skillPath);
const status = runStatus(version);
const result = status.result || {};
const compatibleVersions = new Set(["equal", "agent_ahead"]);

if (result.loginExpired) {
  throw new Error("WeChat Developer Tools login has expired");
}
if (!compatibleVersions.has(result.versionRelation)) {
  throw new Error(`Incompatible wechatide skill version: ${result.versionRelation}`);
}

console.log(
  JSON.stringify(
    {
      ok: true,
      clientName,
      loginExpired: Boolean(result.loginExpired),
      skillVersion: version,
      versionRelation: result.versionRelation,
      cliTokenRequired: Boolean(result.cliTokenRequired)
    },
    null,
    2
  )
);

