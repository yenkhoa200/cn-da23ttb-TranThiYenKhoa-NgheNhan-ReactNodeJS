const express = require("express");
const requireAdmin = require("../middlewares/requireAdmin");
const uploadAdminContentMedia = require("../middlewares/adminContentMediaUpload");
const adminContentController = require("../controllers/adminContentController");

const router = express.Router();

router.use(requireAdmin);
router.get("/overview", adminContentController.getOverview);
router.get("/reviews", adminContentController.listReviews);
router.get("/crafts", adminContentController.listCrafts);
router.post("/crafts", uploadAdminContentMedia, adminContentController.createCraft);
router.put("/crafts/:id", uploadAdminContentMedia, adminContentController.updateCraft);
router.delete("/crafts/:id", adminContentController.deleteCraft);
router.patch("/crafts/:id/status", adminContentController.updateCraftStatus);
router.post("/crafts/:id/warning", adminContentController.warnCraftArtisans);
router.get("/villages", adminContentController.listVillages);
router.post("/villages", uploadAdminContentMedia, adminContentController.createVillage);
router.put("/villages/:id", uploadAdminContentMedia, adminContentController.updateVillage);
router.delete("/villages/:id", adminContentController.deleteVillage);
router.get("/craft-requests", adminContentController.listCraftRequests);
router.patch("/craft-requests/:id/review", adminContentController.reviewCraftRequest);
router.get("/stories", adminContentController.listStories);
router.patch("/stories/:id/status", adminContentController.updateStoryStatus);
router.post("/stories/:id/warning", adminContentController.warnStoryArtisan);
router.get("/experiences", adminContentController.listExperiences);
router.patch("/experiences/:id/status", adminContentController.updateExperienceStatus);
router.post("/experiences/:id/warning", adminContentController.warnExperienceArtisan);
router.get("/media", adminContentController.listMedia);
router.patch("/media/:id/visibility", adminContentController.updateMediaVisibility);
router.delete("/media/:id", adminContentController.deleteMedia);

module.exports = router;
