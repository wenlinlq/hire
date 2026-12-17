// 导入 Express 框架
var express = require("express");
// 创建地址管理路由对象
var router = express.Router();
// 导入地址控制器
const addressController = require("../../controllers/addressController");
// 导入认证中间件，用于验证token
const { verifyToken } = require("../../middlewares/authMiddleware");

// 根据团队获取地址列表
// GET /api/addresses/team/:teamId
router.get(
  "/team/:teamId",
  verifyToken,
  addressController.getAddressesByTeam,
);

// 创建地址
// POST /api/addresses
router.post("/", verifyToken, addressController.createAddress);

// 更新地址
// PUT /api/addresses/:id
router.put("/:id", verifyToken, addressController.updateAddress);

// 删除地址
// DELETE /api/addresses/:id
router.delete("/:id", verifyToken, addressController.deleteAddress);

// 导出路由模块，供主应用使用
module.exports = router;
