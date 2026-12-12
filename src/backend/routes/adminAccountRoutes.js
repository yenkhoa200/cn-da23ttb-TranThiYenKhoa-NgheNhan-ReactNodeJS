const express = require("express");
const requireAdmin = require("../middlewares/requireAdmin");
const authController = require("../controllers/authController");

const router = express.Router();

router.use(requireAdmin);
router.get("/", authController.listForAdmin);
router.delete("/:id", authController.deleteAdminAccount);
router.put("/:id/status", authController.updateAdminAccountStatus);

module.exports = router;
