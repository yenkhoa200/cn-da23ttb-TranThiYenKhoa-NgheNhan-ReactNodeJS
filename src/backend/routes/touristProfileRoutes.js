const express = require("express");
const touristProfileController = require("../controllers/touristProfileController");
const requireTourist = require("../middlewares/requireTourist");
const { uploadProfileImage } = require("../middlewares/artisanProfileUpload");

const router = express.Router();

router.put("/avatar", requireTourist, uploadProfileImage, touristProfileController.uploadAvatar);

module.exports = router;
