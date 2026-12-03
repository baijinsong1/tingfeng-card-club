# 微信 AI 开发模式接入说明

## 能力范围

项目包含一个 `teamBooking` SKILL，供微信 AI 查询和接力组队预约：

| 能力 | 是否写入业务数据 | 说明 |
| --- | --- | --- |
| `searchTeams` | 否 | 查询未来三天可加入的牌局，可按日期和时间筛选 |
| `getMyReservation` | 否 | 查询当前用户的有效预约 |
| `prepareCreateTeam` | 否 | 打开组队页并预选日期和时间，由用户确认创建 |
| `prepareJoinTeam` | 否 | 校验牌局后打开详情页，由用户确认加入 |
| `prepareLeaveTeam` | 否 | 打开我的预约页，由用户确认退出 |

## 目录

```text
miniprogram/agent/
├── AGENTS.md
└── teamBooking/
    ├── SKILL.md
    ├── mcp.json
    ├── index.js
    ├── cloud.js
    ├── lib.js
    └── apis/
```

## 开发环境

1. 使用 Nightly Electron Build。
2. 在微信公众平台“基础功能 → AI 能力”申请开发模式。
3. 在开发者工具“编译模式”中选择“小程序 AI 编译”。
4. 调试基础库使用 `3.16.2`。

## 页面接力

创建预约使用以下页面参数：

```text
/pages/teams/index?intent=create&dateKey=2026-12-05&time=20:00
```

组队页会在首次显示时打开创建面板并预选日期和时间。用户仍需点击“确认发起组队”才会写入云端。

## 验证

```bash
npm run verify
```

随后在“小程序 AI 编译”中分别测试五个原子接口，并验证三个 `prepare*` 接力最终进入对应页面。
