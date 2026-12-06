const express = require("express");
const requireAdmin = require("../middlewares/requireAdmin");
const adminContentController = require("../controllers/adminContentController");

const router = express.Router();

router.use(requireAdmin);
router.get("/crafts", adminContentController.listCrafts);
router.patch("/crafts/:id/status", adminContentController.updateCraftStatus);
router.post("/crafts/:id/warning", adminContentController.warnCraftArtisans);
router.get("/stories", adminContentController.listStories);
router.patch("/stories/:id/status", adminContentController.updateStoryStatus);
router.post("/stories/:id/warning", adminContentController.warnStoryArtisan);
router.get("/experiences", adminContentController.listExperiences);
router.patch("/experiences/:id/status", adminContentController.updateExperienceStatus);
router.post("/experiences/:id/warning", adminContentController.warnExperienceArtisan);

module.exports = router;
