# 听风牌社小程序首版实施计划

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 将已验证的 PRD 和交互原型实现为可导入微信开发者工具的原生小程序首版。

**Architecture:** 采用原生 WXML、WXSS 和 JavaScript。顾客端与管理员共用本地数据服务；业务规则独立成可测试模块，首版使用 `wx.storage` 演示数据，后续可替换为云开发或自有 API。页面之间通过明确的牌局、房间和预约状态衔接。

**Tech Stack:** 微信小程序原生框架、JavaScript CommonJS、WXSS、Node.js 内置测试运行器。

---

### Task 1: 工程脚手架

**Files:**
- Create: `project.config.json`
- Create: `miniprogram/app.js`
- Create: `miniprogram/app.json`
- Create: `miniprogram/app.wxss`
- Create: `miniprogram/sitemap.json`
- Create: `miniprogram/config/index.js`

**Step 1:** 建立小程序根目录、页面注册、主题色和本地演示配置。

**Step 2:** 运行 `node -e "JSON.parse(require('fs').readFileSync('miniprogram/app.json','utf8'))"`，预期无报错。

### Task 2: 业务规则与测试

**Files:**
- Create: `miniprogram/utils/date.js`
- Create: `miniprogram/utils/team-rules.js`
- Create: `tests/team-rules.test.js`
- Create: `package.json`

**Step 1:** 编写日期格式化、四人上限、状态标签、预约码生成和报名截止测试。

**Step 2:** 运行 `node --test tests/team-rules.test.js`，验证规则通过。

### Task 3: 本地数据服务

**Files:**
- Create: `miniprogram/services/store.js`
- Create: `miniprogram/utils/ui.js`

**Step 1:** 实现包厢状态、牌局创建、加入、退出、预约码查询、确认到店和分房开台的本地持久化。

**Step 2:** 用 Node 测试规则模块；数据服务以静态检查确认不存在未定义引用。

### Task 4: 顾客端页面

**Files:**
- Create: `miniprogram/pages/home/*`
- Create: `miniprogram/pages/teams/*`
- Create: `miniprogram/pages/create/*`
- Create: `miniprogram/pages/detail/*`
- Create: `miniprogram/pages/reservation/*`

**Step 1:** 实现五间包厢首页、独立组队入口、预约时间列表、创建牌局、招募详情和已成团预约码。

**Step 2:** 检查首页不绑定牌局与包厢、创建页无包厢选择、成团页无具体房号。

### Task 5: 管理端与预约码核验

**Files:**
- Create: `miniprogram/pages/admin/*`

**Step 1:** 实现包厢实况、待到店预约列表、四位预约码输入与查询。

**Step 2:** 实现查询结果、确认到店、选择未开台包厢和确认开台。

### Task 6: 自定义底部导航与视觉资源

**Files:**
- Create: `miniprogram/custom-tab-bar/*`
- Create: `miniprogram/assets/*`

**Step 1:** 实现首页、组队、我的三个入口，延续墨绿、米白、暗金体系。

### Task 7: 验证与交付

**Files:**
- Read all generated source files.

**Step 1:** 运行 JSON 解析、JavaScript 语法检查和业务规则测试。

**Step 2:** 检查所有页面已在 `app.json` 注册，所有本地资源路径存在，关键文案符合产品规则。

**Step 3:** 记录需要真实 AppID、手机号授权、订阅消息模板和正式后端后才能联调的部分。
