# 校园招聘平台

## 项目简介

本项目是一款面向高校社团、实验室的 Web 招聘平台（B/S 架构，前后端分离），覆盖求职者、企业招聘者、超级管理员三类角色的完整业务闭环。去除所有 AI 相关模块后，保留纯业务能力：用户认证、团队与岗位管理、投递与报名、简历管理、收藏、面试邀请、通知推送，以及面向超级管理员的用户 / 团队 / 系统配置管理。

## 核心功能

### 1. 用户认证与权限

- 支持三类角色：`student`（求职者）、`hr`（企业招聘者）、`admin`（超级管理员）
- 密码使用 bcrypt（10 轮盐值）哈希存储，登录时校验
- 登录成功后签发 JWT（payload 含 `id`、`username`、`role`，24 小时有效期）
- 前端路由守卫（`ProtectedRoute`）按角色拦截越权访问
- 后端 `authMiddleware.verifyToken` 中间件统一校验请求头中的 `Authorization: Bearer <token>`

### 2. 团队管理

- 团队实体包含：名称、部门、负责人、成员列表、联系方式、状态
- 负责人通过 `leaderId` 关联用户，成员通过 `members` 数组引用
- 团队名称唯一索引（`teams.name` unique）防止重复

### 3. 岗位发布与浏览

- 岗位实体包含：所属团队、标题、类型、部门、招聘人数、薪资、面试方式、截止时间、要求 / 职责 / 福利清单
- 前端岗位大厅（`/hall`）支持列表浏览与详情查看（`/hall/:id`）
- 后端 `positions.title` 建立全文索引，支持关键词搜索
- 浏览次数 `viewCount`、投递人数 `applyCount` 自增维护

### 4. 投递与报名

- 投递记录（`deliveries`）与报名记录（`applications`）双模型
- 每次投递关联用户、岗位、简历，`userId + jobId` 复合索引防重复
- 报名记录按 `positionId + studentId` 复合唯一索引防重复
- 投递状态流转：`pending_ai → screening → hr_review → interview / accepted / rejected`

### 5. 简历管理

- 支持 PDF 文件上传，后端 `pdf-parse` 提取文本
- 每位求职者可维护多份简历，通过 `isActive` 标记当前生效简历
- 上传新简历时自动将旧简历 `isActive` 置为 `false`

### 6. 收藏、面试邀请、通知

- 收藏（`favorites`）：`userId + positionId` 复合唯一索引，防重复收藏
- 面试邀请（`interview_invitations`）：关联投递记录，含轮次、面试方式、时间 / 链接 / 地点、状态、结果
- 通知（`notifications`）：按用户聚合，支持已读标记，导航栏显示未读数

### 7. 超级管理员后台

- **仪表盘**：投递统计、用户 / 团队总览
- **用户管理**：按角色分页查询、状态管理
- **团队管理**：分页查询、团队创建与更新
- **系统配置**：平台级参数

## 技术栈

### 前端

| 技术             | 版本   | 用途                                        |
| ---------------- | ------ | ------------------------------------------- |
| React            | 19.2.4 | SPA 渲染                                    |
| TypeScript       | 5.9.3  | 类型安全                                    |
| Vite             | 8.0.1  | 构建与开发服务器                            |
| TailwindCSS      | 4.2.2  | 零配置原子化样式（`@theme` 块声明设计令牌） |
| react-router-dom | 7.13.1 | `createBrowserRouter` 路由                  |
| Axios            | 1.13.6 | HTTP 客户端                                 |
| ECharts          | 6.0.0  | 仪表盘数据可视化                            |

### 后端

| 技术              | 版本    | 用途                        |
| ----------------- | ------- | --------------------------- |
| Node.js + Express | ~4.16.1 | RESTful API 框架            |
| MongoDB           | 7.1.1   | 文档型数据库                |
| mongodb driver    | 7.1.1   | 原生驱动（部分 Model 使用） |
| Mongoose          | 9.4.1   | ODM（部分 Model 使用）      |
| jsonwebtoken      | 9.0.3   | JWT 签发与校验              |
| bcrypt            | 5.1.1   | 密码哈希                    |
| multer            | 2.1.1   | 文件上传                    |
| pdf-parse         | 1.1.1   | PDF 简历文本提取            |
| cors              | 2.8.6   | 跨域白名单                  |

## 架构图

```
┌──────────────────────────────────────────────────────────────────┐
│                         客户端层                                  │
│   React 19 + Vite 8 + TailwindCSS 4 + react-router-dom v7       │
│   ┌───────────┐  ┌───────────┐  ┌───────────┐                 │
│   │ 求职者端 SPA │  │ 企业招聘者端 SPA  │  │ 超级管理员端 SPA │                 │
│   └─────┬─────┘  └─────┬─────┘  └─────┬─────┘                 │
│         └──────────────┼──────────────┘                         │
│                        │ Axios HTTP                              │
└────────────────────────┼────────────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────────────┐
│                         网关层                                    │
│   Express static · cors · cookie-parser                          │
│   静态资源托管 / CORS 白名单 / 反向代理                           │
└────────────────────────┼────────────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────────────┐
│                         服务层                                    │
│   Express ~4.16.1 · Node.js                                      │
│   ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│   │ 认证鉴权      │  │ 业务路由      │  │ 文件处理      │          │
│   │ JWT + bcrypt  │  │ 12 组 REST   │  │ multer       │          │
│   └──────────────┘  └──────────────┘  └──────────────┘          │
└────────────────────────┼────────────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────────────┐
│                         数据层                                    │
│   MongoDB 7.1.1  ·  本地文件系统 (uploads/)                      │
│   9 个业务集合 · 21 条索引（含唯一索引 / 复合索引 / 全文索引）     │
└──────────────────────────────────────────────────────────────────┘
```

## 后端路由清单（server/app.js）

| 路由前缀                    | 业务                       | 集合                    |
| --------------------------- | -------------------------- | ----------------------- |
| `/api/users`                | 注册 / 登录 / 信息更新     | `users`                 |
| `/api/teams`                | 团队 CRUD / 分页           | `teams`                 |
| `/api/positions`            | 岗位发布 / 搜索 / 浏览计数 | `positions`             |
| `/api/deliveries`           | 投递记录 / 状态流转        | `deliveries`            |
| `/api/applications`         | 报名记录                   | `applications`          |
| `/api/favorites`            | 收藏 / 取消 / 检查         | `favorites`             |
| `/api/resumes`              | 简历上传 / 当前切换        | `resumes`               |
| `/api/interviewInvitations` | 面试邀请                   | `interview_invitations` |
| `/api/notifications`        | 通知 / 已读                | `notifications`         |
| `/api/questionBanks`        | 面试题库                   | —                       |
| `/api/filterRules`          | 筛选规则                   | —                       |
| `/api/resumeAnalyses`       | 简历分析结果               | —                       |

## 数据集合与索引

| 集合                    | 核心字段                                                                                                         | 索引                                          |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| `users`                 | username, password(bcrypt), email, role, team, status                                                            | username unique · email unique · role         |
| `teams`                 | name, department, leaderId, members[], contact, status                                                           | name unique · department · leaderId           |
| `positions`             | teamId, title, type, department, quota, salary, requirements{}, responsibilities[], benefits[], status, deadline | teamId · status · deadline · title text       |
| `deliveries`            | userId, jobId, resumeId, status, hasAiPreInterview                                                               | userId+jobId · status                         |
| `applications`          | positionId, studentId, resumeId, teamId, status, aiScore, hrScore                                                | positionId+studentId unique · status · teamId |
| `resumes`               | studentId, fileUrl, fileType, content, parsedData{}, isActive                                                    | studentId · isActive                          |
| `favorites`             | userId, positionId                                                                                               | userId+positionId unique                      |
| `interview_invitations` | deliveryId, userId, round, type, scheduledTime, status                                                           | userId+status · deliveryId                    |
| `notifications`         | userId, type, title, content, relatedId, isRead, teamName                                                        | userId+isRead                                 |

## 前端路由清单（client/src/router/index.tsx）

全部受保护路由嵌套在 `ProtectedRoute` 下，未登录重定向 `/login`。

### 公开路由

| 路径     | 组件         |
| -------- | ------------ |
| `/login` | `page/login` |

### 求职者端（student）

| 路径                      | 组件                           | 说明     |
| ------------------------- | ------------------------------ | -------- |
| `/`                       | `page/home`                    | 首页     |
| `/hall`                   | `page/hall`                    | 岗位大厅 |
| `/hall/:id`               | `page/hall/detail`             | 岗位详情 |
| `/interview`              | `page/interview/preparation`   | 面试准备 |
| `/interview/conversation` | `page/interview/conversation`  | 面试对话 |
| `/interview/summary`      | `page/interview/summary`       | 面试总结 |
| `/notifications`          | `page/notifications`           | 通知列表 |
| `/notifications/:id`      | `page/notifications/detail`    | 通知详情 |
| `/profile`                | `page/profile` → `ProfileInfo` | 个人信息 |
| `/profile/resume`         | `page/profile/MyResume`        | 我的简历 |
| `/profile/interviews`     | `page/profile/MyInterviews`    | 我的面试 |
| `/profile/favorites`      | `page/profile/FavoriteJobs`    | 收藏岗位 |

### 企业招聘者端（hr）

| 路径                  | 组件                          | 说明       |
| --------------------- | ----------------------------- | ---------- |
| `/team`               | `page/team` → `TeamDashboard` | 团队工作台 |
| `/team/jobs`          | `page/team/TeamJobs`          | 岗位管理   |
| `/team/candidates`    | `page/team/TeamCandidates`    | 候选人筛选 |
| `/team/questions`     | `page/team/TeamQuestions`     | 面试题库   |
| `/team/notifications` | `page/team/TeamNotifications` | 团队通知   |

### 超级管理员端（admin）

| 路径            | 组件                            | 说明     |
| --------------- | ------------------------------- | -------- |
| `/admin`        | `page/admin` → `AdminDashboard` | 仪表盘   |
| `/admin/user`   | `page/admin/AdminUser`          | 用户管理 |
| `/admin/team`   | `page/admin/AdminTeam`          | 团队管理 |
| `/admin/config` | `page/admin/AdminConfig`        | 系统配置 |

## 路由守卫逻辑（client/src/components/ProtectedRoute.tsx）

```
用户请求页面
  ├─ 未登录 → 重定向 /login（保留来源 state.from）
  └─ 已登录
       ├─ 求职者（student）+ 访问 /admin 或 /team → alert 无权限 → 重定向 /
       ├─ 企业招聘者（hr）+ 访问 /admin → alert 无权限 → 重定向 /team
       └─ 其余情况 → 渲染 Outlet
```

所有页面组件通过 `React.lazy + Suspense` 声明懒加载，Vite 构建自动代码分割，首屏仅加载基础框架。

## 投递状态流转

```
[*] → pending_ai        候选人投递

pending_ai → screening       筛选通过
pending_ai → hr_review       跳过筛选
pending_ai → rejected        筛选淘汰

screening → hr_review        进入人工审核
screening → rejected         淘汰

hr_review → interview       发起面试邀请
hr_review → accepted        直接录用
hr_review → rejected        淘汰

interview → interview_pending / interview_confirmed / interview_completed
interview_completed → accepted · rejected

accepted → [*]     rejected → [*]
```

## 项目结构

```
ai-hire/
├── client/                          # 前端
│   ├── src/
│   │   ├── router/index.tsx         # react-router-dom v7 路由表
│   │   ├── components/
│   │   │   └── ProtectedRoute.tsx   # 路由守卫
│   │   ├── page/
│   │   │   ├── home/                # 首页
│   │   │   ├── hall/                # 岗位大厅 + 详情
│   │   │   ├── profile/             # 个人中心（信息/简历/面试/收藏）
│   │   │   ├── interview/           # 面试准备 / 对话 / 总结
│   │   │   ├── notifications/       # 通知列表 + 详情
│   │   │   ├── team/                # 企业招聘者工作台（Dashboard/Jobs/Candidates/Questions/Notifications）
│   │   │   └── admin/               # 超级管理员后台（Dashboard/User/Team/Config）
│   │   ├── api/                     # Axios 接口封装
│   │   ├── index.css                # TailwindCSS v4 @theme 设计令牌
│   │   └── main.tsx
│   ├── vite.config.ts               # vite + @vitejs/plugin-react + @tailwindcss/vite
│   └── package.json
├── server/                          # 后端
│   ├── app.js                       # Express 应用入口，挂载 15 组路由
│   ├── models/                      # 9 个数据模型（各含 initIndexes + CRUD）
│   │   ├── userModel.js             # users 集合 · username/email unique · bcrypt 10 轮
│   │   ├── teamModel.js             # teams 集合 · name unique
│   │   ├── positionModel.js         # positions 集合 · title 全文索引
│   │   ├── deliveryModel.js         # deliveries 集合 · userId+jobId
│   │   ├── applicationModel.js      # applications 集合 · positionId+studentId unique
│   │   ├── resumeModel.js           # resumes 集合 · isActive 互斥切换
│   │   ├── favoriteModel.js         # favorites 集合 · userId+positionId unique
│   │   ├── interviewInvitationModel.js
│   │   └── notificationModel.js
│   ├── routes/api/                  # 12 组业务路由
│   ├── middlewares/authMiddleware.js # JWT 签发 + verifyToken
│   └── db/                          # MongoDB 连接
├── uploads/                         # 用户上传文件（简历等）
└── README.md
```

## 设计令牌（client/src/index.css @theme）

主色板（蓝色系 10 级）、中性色板（灰度系 10 级）、语义色（success #4caf50 / warning #ff9800 / error #f44336）。所有组件通过 `var(--color-primary-XXX)` 消费令牌，`--animate-fade-in-up` 为进出场动画令牌。

## 响应式断点

TailwindCSS v4 内置 sm（≥640px 单列）/ md（≥768px 两栏）/ lg（≥1024px 三栏），移动优先逐级增强。

## 启动方式

### 开发

```bash
# 后端
cd server
npm install
npm start          # 默认 :3000

# 前端（新终端）
cd client
npm install
npm run dev        # 默认 :5173
```

### CORS 配置

后端 `server/app.js` 第 54 行白名单：

```js
const allowedOrigins = ["http://192.168.92.128:8080", "http://localhost:5173"];
```

### 数据库连接

后端读取 `server/db/db.js` 中的连接配置，默认连接 MongoDB `ai-hire` 数据库。首次启动时各 Model 的 `initIndexes()` 会自动在对应集合上创建索引。

## 部署

- 前端：`cd client && npm run build`，产物托管至静态服务器（Nginx / Express static）
- 后端：`cd server && npm start`（生产环境建议用 PM2 / systemd 守护）
- 反向代理：将 `/api` 路径转发至后端端口，其余路径返回前端静态文件
- HTTPS：生产环境建议 Nginx 终止 TLS

---

_校园招聘平台 - 简洁、可靠、可维护的招聘业务底座_
