const express = require("express");
const requireArtisan = require("../middlewares/requireArtisan");
const notificationController = require("../controllers/notificationController");

const router = express.Router();

router.use(requireArtisan);
router.get("/", notificationController.listArtisan);
router.patch("/read-all", notificationController.markAllArtisanRead);
router.patch("/:id/read", notificationController.markArtisanRead);

module.exports = router;
