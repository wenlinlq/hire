// 导入数据库连接模块，用于获取数据库实例
const { getDB } = require("../db/db");
// 导入 MongoDB 的 ObjectId 类型，用于处理文档的 _id 字段
const { ObjectId } = require("mongodb");

// 定义地址模型类，封装团队地址管理相关的数据库操作
class AddressModel {
  // 获取数据库集合的方法
  getCollection() {
    if (!this.collection) {
      this.collection = getDB().collection("addresses");
    }
    return this.collection;
  }

  // 初始化数据库索引
  async initIndexes() {
    try {
      const collection = this.getCollection();
      // 创建团队ID索引，用于按团队查询地址时提高性能
      await collection.createIndex({ teamId: 1 });
      console.log("Address indexes initialized successfully");
    } catch (error) {
      console.error("Error initializing address indexes:", error);
    }
  }

  // 验证并返回有效的ObjectId
  getValidObjectId(id) {
    try {
      if (!id) return null;
      return new ObjectId(id);
    } catch (error) {
      console.error("Invalid ObjectId:", error);
      return null;
    }
  }

  // 创建地址
  async createAddress(addressData) {
    try {
      const collection = this.getCollection();

      // 构建地址文档对象
      const address = {
        // 所属团队ID
        teamId: this.getValidObjectId(addressData.teamId),
        // 地址名称（如：总部、研发中心）
        name: (addressData.name || "").trim(),
        // 详细地址
        detail: (addressData.detail || "").trim(),
        // 创建人ID
        createdBy: this.getValidObjectId(addressData.createdBy),
        // 创建时间
        createdAt: new Date(),
        // 更新时间
        updatedAt: new Date(),
      };

      const result = await collection.insertOne(address);
      return {
        ...address,
        _id: result.insertedId,
      };
    } catch (error) {
      console.error("Error creating address:", error);
      throw error;
    }
  }

  // 根据团队查找所有地址
  async findAddressesByTeam(teamId) {
    try {
      const collection = this.getCollection();
      const objectId = this.getValidObjectId(teamId);
      if (!objectId) {
        console.warn(`Invalid teamId: ${teamId}`);
        return [];
      }
      return await collection
        .find({ teamId: objectId })
        .sort({ createdAt: -1 })
        .toArray();
    } catch (error) {
      console.error("Error finding addresses by team:", error);
      throw error;
    }
  }

  // 更新地址信息
  async updateAddress(addressId, updateData) {
    try {
      const collection = this.getCollection();
      const objectId = this.getValidObjectId(addressId);
      if (!objectId) {
        return false;
      }

      // 只允许更新名称与详细地址
      const data = {
        updatedAt: new Date(),
      };
      if (typeof updateData.name === "string") {
        data.name = updateData.name.trim();
      }
      if (typeof updateData.detail === "string") {
        data.detail = updateData.detail.trim();
      }

      const result = await collection.updateOne(
        { _id: objectId },
        { $set: data },
      );
      return result.modifiedCount > 0;
    } catch (error) {
      console.error("Error updating address:", error);
      throw error;
    }
  }

  // 删除地址
  async deleteAddress(addressId) {
    try {
      const collection = this.getCollection();
      const objectId = this.getValidObjectId(addressId);
      if (!objectId) {
        return false;
      }
      const result = await collection.deleteOne({ _id: objectId });
      return result.deletedCount > 0;
    } catch (error) {
      console.error("Error deleting address:", error);
      throw error;
    }
  }
}

// 导出 AddressModel 的单例实例
module.exports = new AddressModel();
