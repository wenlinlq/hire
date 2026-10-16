# AI招新助手 · 前端

React 18 + TypeScript + Vite + TailwindCSS + React Router。开发默认端口 **5173**。

## 状态清单（局部 / 全局）

前端没有单独的全局 Store（无 Redux）。跨页状态靠 `localStorage` 和 Context；页面自己的交互用 `useState`。

### 全局（整个 SPA 可读写）

| 状态项 | 存放 | 理由 | 使用处 |
| --- | --- | --- | --- |
| JWT `token` | `localStorage.token` | 每个请求都要带 Authorization，刷新页面不能丢 | `api.ts` 拦截器、`aiChatApi` 流式请求、各 `*Api.ts` |
| 当前用户 `user`（含 `role`、`team`） | `localStorage.user` | 导航、路由守卫、按角色跳转都要读 | `userApi.getCurrentUser()`、`ProtectedRoute`、`SiteNav`、HR/管理页 |
| 未读消息数 `messageCount` | `NotificationContext` | 顶栏红点与通知页要一致 | `SiteNav`、`page/notifications` |
| 个人中心待办 `profileCount`（未完成预面试 + 面试邀请） | 同上 | 顶栏与个人中心入口共用 | `SiteNav`、`useNotifications` |
| 角标合计 `totalCount` | 由上面两项算出 | 头像角标 | `SiteNav` |

入口：`App.tsx` 包裹 `NotificationProvider`。登录成功在 `userApi.login` 写入 token/user；退出或 401 时清除。

### 模块全局（仅工作台内共享）

相对整个应用仍是「一块业务里的局部」，但工作台多个子路由会读写，所以不算页面私有 `useState`。

| 状态项 | 归属 | 理由 | 使用处 |
| --- | --- | --- | --- |
| 岗位列表、候选人、岗位表单、弹窗、当前 Tab | `TeamContext`（`/team`） | HR 仪表盘/岗位/候选人要同一份数据，避免每页各拉一套还对不齐 | `page/team/*` |
| HR 当前 Tab | 兼写 `localStorage.adminActiveTab` | 刷新工作台仍停在上次 Tab | `TeamProvider` |
| 用户列表、团队列表、用户/团队表单、弹窗 | `AdminContext`（`/admin`） | 管理后台风子页共享 | `page/admin/*` |
| 管理端当前 Tab | 兼写 `localStorage.teamActiveTab` | 同上 | `AdminProvider` |

（历史 key 名 `adminActiveTab` / `teamActiveTab` 与文件对调过，改名需同时改读写，勿只改一边。）

### 局部（单组件 / 单页面）

只在当前树产生和消费，不必提升。

| 状态项 | 理由 | 使用处 |
| --- | --- | --- |
| 登录/注册输入、提交 loading | 出登录页即无意义 | `page/login` |
| 导航下拉开关、hover 延时器 | 纯 UI，不影响业务页 | `components/site.tsx` 的 `SiteNav` |
| 大厅 keyword / 类型 / 年级 / 排序、jobs、收藏与已投 map | 筛选条件不必带到详情以外 | `page/hall` |
| 首页轮播 index、推荐岗 | 仅首页 | `page/home` |
| 上传文件、解析结果、优化 prompt | 分析会话级 | `page/resume` |
| 对话 messages、inputValue、isTyping | 未做历史落库到前端全局 | `page/ai-chat` |
| 面试当前题、用户回答、评分面板 | 单次面试 | `page/interview/*` |
| 通知 filter（全部/未读）、列表 loading | 列表页自己的视图 | `page/notifications` |
| 个人中心各 Tab 列表（我的简历、收藏） | 子页自己请求 | `page/profile/*` |

原则：能局部就局部，减少无关重渲染；只有导航栏、守卫、所有 API 都要用的才放全局。

---

# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```
