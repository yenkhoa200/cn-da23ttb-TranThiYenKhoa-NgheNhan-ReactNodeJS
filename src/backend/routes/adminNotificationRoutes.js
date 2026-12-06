const express = require("express");
const requireAdmin = require("../middlewares/requireAdmin");
const notificationController = require("../controllers/notificationController");

const router = express.Router();

router.use(requireAdmin);
router.get("/", notificationController.listAdmin);
router.patch("/read-all", notificationController.markAllAdminRead);
router.patch("/:id/read", notificationController.markAdminRead);

module.exports = router;
