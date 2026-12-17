import axios from "axios";

// 根据环境确定API地址
// 开发模式默认使用本地地址，生产模式使用环境变量或默认公网地址
export const getBaseUrl = () => {
  // 优先使用环境变量（最高优先级）
  if (import.meta.env.VITE_API_URL) {
    return `${import.meta.env.VITE_API_URL}/api`;
  }

  // 如果是生产构建（npm run build 时），强制使用公网地址
  if (import.meta.env.PROD) {
    return "http://47.109.205.191:3000/api";
  }

  // 开发模式默认使用本地地址
  return "http://localhost:3000/api";
};

// 导出统一的API地址常量
export const API_BASE_URL = getBaseUrl();

// 创建axios实例
const api = axios.create({
  baseURL: getBaseUrl(),
  timeout: 300000, // 5分钟，支持AI简历筛选等耗时操作
  headers: {
    "Content-Type": "application/json",
  },
});

// 请求拦截器
api.interceptors.request.use(
  (config) => {
    // 从localStorage获取token
    const token = localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    // 如果是FormData，不设置Content-Type，让浏览器自动处理
    if (config.data instanceof FormData) {
      delete config.headers["Content-Type"];
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

// 响应拦截器
api.interceptors.response.use(
  (response) => {
    return response.data;
  },
  (error) => {
    // 处理错误
    if (error.response) {
      // 服务器返回错误
      console.error("API Error:", error.response.data);
      // 处理401错误（token无效）
      if (error.response.status === 401) {
        // 清除localStorage中的token和用户信息
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        // 跳转到登录页面
        window.location.href = "/login";
      }
    } else if (error.request) {
      // 请求已发出但没有收到响应
      console.error("Network Error:", error.request);
    } else {
      // 请求配置出错
      console.error("Request Error:", error.message);
    }
    return Promise.reject(error);
  },
);

export default api;
