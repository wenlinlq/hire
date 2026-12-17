// 导入地址模型
const addressModel = require("../models/addressModel");

// 定义地址控制器对象，包含所有地址管理相关的业务逻辑处理函数
const addressController = {
  // 根据团队获取地址列表
  async getAddressesByTeam(req, res) {
    try {
      // 从路由参数中获取团队ID
      const teamId = req.params.teamId;
      // 调用模型方法获取指定团队的地址
      const addresses = await addressModel.findAddressesByTeam(teamId);
      res.status(200).json({
        success: true,
        message: "获取地址列表成功",
        data: addresses,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "获取地址列表失败",
        error: error.message,
      });
    }
  },

  // 创建地址
  async createAddress(req, res) {
    try {
      const addressData = req.body;
      // 校验必填字段
      if (!addressData.teamId) {
        return res.status(400).json({
          success: false,
          message: "缺少团队信息",
        });
      }
      if (!addressData.name) {
        return res.status(400).json({
          success: false,
          message: "请填写地址名称",
        });
      }
      const newAddress = await addressModel.createAddress(addressData);
      res.status(201).json({
        success: true,
        message: "地址创建成功",
        data: newAddress,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "创建地址失败",
        error: error.message,
      });
    }
  },

  // 更新地址
  async updateAddress(req, res) {
    try {
      // 从路由参数中获取地址ID
      const addressId = req.params.id;
      const updateData = req.body;
      const updated = await addressModel.updateAddress(addressId, updateData);
      if (!updated) {
        return res.status(404).json({
          success: false,
          message: "地址不存在或更新失败",
        });
      }
      res.status(200).json({
        success: true,
        message: "地址更新成功",
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "更新地址失败",
        error: error.message,
      });
    }
  },

  // 删除地址
  async deleteAddress(req, res) {
    try {
      // 从路由参数中获取地址ID
      const addressId = req.params.id;
      const deleted = await addressModel.deleteAddress(addressId);
      if (!deleted) {
        return res.status(404).json({
          success: false,
          message: "地址不存在或删除失败",
        });
      }
      res.status(200).json({
        success: true,
        message: "地址删除成功",
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "删除地址失败",
        error: error.message,
      });
    }
  },
};

// 导出地址控制器
module.exports = addressController;
