import axios from "axios";
import { API_BASE_URL } from "./api";

// 获取认证token
const getAuthToken = (): string | null => {
  return localStorage.getItem("token");
};

// 创建axios实例，添加认证头
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// 请求拦截器，添加认证token
apiClient.interceptors.request.use(
  (config) => {
    const token = getAuthToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

// 地址数据结构
interface Address {
  _id: string;
  teamId: string;
  name: string;
  detail: string;
  createdAt: string;
  updatedAt: string;
}

// 创建/更新地址的请求数据
interface AddressPayload {
  teamId?: string;
  name: string;
  detail: string;
}

const addressApi = {
  // 根据团队获取地址列表
  getAddressesByTeam: async (teamId: string): Promise<Address[]> => {
    const response = await apiClient.get(`/addresses/team/${teamId}`);
    return response.data.data || [];
  },

  // 创建地址
  createAddress: async (payload: AddressPayload): Promise<Address> => {
    const response = await apiClient.post("/addresses", payload);
    return response.data.data;
  },

  // 更新地址
  updateAddress: async (
    id: string,
    payload: AddressPayload,
  ): Promise<void> => {
    await apiClient.put(`/addresses/${id}`, payload);
  },

  // 删除地址
  deleteAddress: async (id: string): Promise<void> => {
    await apiClient.delete(`/addresses/${id}`);
  },
};

export default addressApi;
export type { Address };
