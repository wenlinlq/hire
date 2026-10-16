# AI招新助手 · 后端

Node.js + Express + MongoDB。默认端口 **3000**。JWT 无 Session：服务器不保存登录态，只在请求里校验 token。

```bash
npm install
# 配置 .env 后
npm start
```

## 状态清单（局部 / 全局）

后端「状态」分三层：**请求内临时数据**、**进程配置**、**数据库持久化**。没有服务端 Session 对象。

### 请求局部（一次 HTTP 生命周期）

| 状态项 | 归属 | 理由 | 谁在用 |
| --- | --- | --- | --- |
| `req.user`（id、username、role） | 请求局部 | `verifyToken` 解码后挂到当前请求，响应结束即丢 | 需登录的 Controller（如简历解析、通知模板） |
| `req.body` / `req.params` / `req.file` | 请求局部 | 仅本次提交有效 | 各路由处理函数、multer 上传 |
| 投递接口里的临时 `delivery`、`screeningResult` | 函数局部 | `createDelivery` 栈上变量，算完写入库或返回 | `deliveryController` |
| 流式问答的写响应流 | 请求局部 | 每个 SSE 连接独立 | `aiChat` 流式接口 |

不能把 `req.user` 存到模块顶层变量：并发请求会串号。

### 进程全局（配置，不是业务会话）

| 状态项 | 归属 | 理由 | 谁在用 |
| --- | --- | --- | --- |
| `NODE_ENV`、`USE_SMARTRESUME` | 进程全局 | 决定简历解析走本地 8000 还是云端 | `aiPreInterviewController.parseResume` |
| `MONGODB_URI`、`DB_NAME`、`PORT` | 进程全局 | 启动时读一次 | `db`、`app.js` |
| 百炼 / DeepSeek / 百度 OCR Key | 进程全局 | 密钥不能按请求变、也不能进前端 | `services/*` |

### 全局持久化（MongoDB，全站共享）

这是业务上的「全局状态」，多端、多请求共同读写，以文档为准，不以内存为准。

| 状态项 | 集合 | 理由 | 谁在用 |
| --- | --- | --- | --- |
| 用户账号、role、所属团队 | `users` | 登录与 RBAC 的数据源 | `userModel`、登录接口 |
| 团队、成员、候选人 id 列表 | `teams` | HR 工作台范围 | `teamModel` |
| 岗位及 AI 筛选/预面试开关 | `positions` | 投递分支条件 | 大厅、投递、HR 岗位 |
| 投递记录、aiScore、状态 | `deliveries` | 学生跟踪与 HR 筛选结果 | `deliveryController` |
| 简历文件元数据、解析结果 | `resumes` | 投递引用、分析页 | 简历相关接口 |
| 通知已读与否 | `notifications` | 多端红点与列表 | 通知接口；前端 Context 只是缓存计数 |
| 预面试题目与评分 | `ai_pre_interviews` | 与投递 1:1 | 预面试接口 |
| 报名/候选人明细 | `applications` | HR 候选人页 | 报名接口 |

磁盘 `uploads/` 存简历文件，路径写在简历文档里，同样是全局资源，不是某次请求的局部变量。

### 和前端的对应关系

- 前端全局 `token` / `user` ↔ 后端不存会话，每次用 JWT 还原成 `req.user`。
- 前端通知红点是 Context 缓存；是否已读以 `notifications` 集合为准，刷新会重新拉。
- 大厅筛选、聊天记录等前端局部状态，后端无对应 Session。

## 接口前缀

业务路由挂在 `/api/*`（见 `app.js`）。静态上传文件走 `/uploads`。
