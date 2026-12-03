const fs = require("node:fs");
const path = require("node:path");

const projectRoot = path.resolve(__dirname, "..");
const issues = [];

function readJson(relativePath) {
  return JSON.parse(fs.readFileSync(path.join(projectRoot, relativePath), "utf8"));
}

function checkFileSize(relativePath, maxBytes) {
  const absolutePath = path.join(projectRoot, relativePath);
  if (!fs.existsSync(absolutePath)) {
    issues.push(`${relativePath}: missing`);
    return "";
  }
  const size = fs.statSync(absolutePath).size;
  if (size > maxBytes) {
    issues.push(`${relativePath}: ${size} bytes exceeds ${maxBytes}`);
  }
  return fs.readFileSync(absolutePath, "utf8");
}

const manifest = readJson("project.manifest.json");
const app = readJson("miniprogram/app.json");

if (!manifest.ai || manifest.ai.enabled !== true) {
  console.log("AI Skill verification skipped (AI disabled).");
  process.exit(0);
}

if (!app.agent || !Array.isArray(app.agent.skills)) {
  issues.push("miniprogram/app.json: missing agent.skills");
}

if (app.agent && app.agent.skills && app.agent.skills.length > 30) {
  issues.push("miniprogram/app.json: more than 30 agent skills");
}

if (app.agent && app.agent.instruction) {
  checkFileSize(`miniprogram/${app.agent.instruction}`, 10000);
}

const subPackages = Array.isArray(app.subPackages) ? app.subPackages : [];
const skills = app.agent && Array.isArray(app.agent.skills) ? app.agent.skills : [];
const writeActionPattern =
  /\bcall(?:Cloud)?\s*\(\s*["'](createTeam|joinTeam|leaveTeam|confirmArrival|startTeam|endTeam)["']/;

skills.forEach((skill) => {
  if (!skill.name || !skill.description || !skill.path) {
    issues.push("miniprogram/app.json: skill requires name, description and path");
    return;
  }
  const skillRoot = `miniprogram/${String(skill.path).replace(/^\/+/, "")}`;
  const relativeSkillRoot = skill.path.replace(/^\/+/, "");
  if (!subPackages.some((item) => item.independent && relativeSkillRoot.startsWith(item.root))) {
    issues.push(`${skill.name}: skill is not inside an independent subpackage`);
  }

  const skillSource = checkFileSize(`${skillRoot}/SKILL.md`, 16000);
  if (skillSource && !/^#\s+/m.test(skillSource)) {
    issues.push(`${skillRoot}/SKILL.md: missing heading`);
  }
  const mcpSource = checkFileSize(`${skillRoot}/mcp.json`, 24000);
  const indexSource = checkFileSize(`${skillRoot}/index.js`, 100000);

  let apis = [];
  if (mcpSource) {
    try {
      apis = JSON.parse(mcpSource).apis || [];
    } catch (error) {
      issues.push(`${skillRoot}/mcp.json: ${error.message}`);
    }
  }
  if (!Array.isArray(apis) || !apis.length) {
    issues.push(`${skillRoot}/mcp.json: no APIs declared`);
    return;
  }

  const apiNames = apis.map((api) => api.name);
  if (new Set(apiNames).size !== apiNames.length) {
    issues.push(`${skill.name}: duplicate API names`);
  }

  const registered = [
    ...(indexSource || "").matchAll(/registerAPI\(\s*["']([^"']+)["']/g)
  ].map((match) => match[1]);
  if (
    registered.length !== apiNames.length ||
    apiNames.some((name) => !registered.includes(name))
  ) {
    issues.push(
      `${skill.name}: registered APIs (${registered.join(", ")}) do not match declarations (${apiNames.join(", ")})`
    );
  }

  apis.forEach((api) => {
    if (!api.name || !api.description || !api.inputSchema) {
      issues.push(`${skill.name}: API requires name, description and inputSchema`);
    }
    const apiFile = `${skillRoot}/apis/${api.name}.js`;
    const source = checkFileSize(apiFile, 100000);
    if (source && writeActionPattern.test(source)) {
      issues.push(`${apiFile}: AI API directly calls a write action`);
    }
  });
});

if (!issues.length) {
  console.log(
    `AI Skill verification passed: ${skills.length} skill(s), ${skills.reduce(
      (sum, skill) => {
        const relativePath = String(skill.path).replace(/^\/+/, "");
        const mcp = readJson(`miniprogram/${relativePath}/mcp.json`);
        return sum + (mcp.apis || []).length;
      },
      0
    )} API(s).`
  );
  process.exit(0);
}

console.error(`AI Skill verification failed with ${issues.length} issue(s):`);
issues.forEach((issue) => console.error(`- ${issue}`));
process.exit(1);

