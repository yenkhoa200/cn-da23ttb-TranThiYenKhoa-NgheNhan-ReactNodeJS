const multer = require("multer");
const path = require("path");

const allowedTypes = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 100 * 1024 * 1024,
    files: 2,
  },
  fileFilter: (_req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const expectedField = file.fieldname === "imageFile" ? "image" : file.fieldname === "videoFile" ? "video" : null;
    const actualType = allowedTypes[extension];
    const matchesField = (expectedField === "image" && actualType?.startsWith("image/"))
      || (expectedField === "video" && actualType?.startsWith("video/"));

    if (!matchesField || actualType !== file.mimetype) {
      const error = new Error("Ảnh chỉ nhận JPG, JPEG, PNG, WEBP; video chỉ nhận MP4, WEBM hoặc MOV.");
      error.status = 400;
      return callback(error);
    }

    return callback(null, true);
  },
});

module.exports = upload.fields([
  { name: "imageFile", maxCount: 1 },
  { name: "videoFile", maxCount: 1 },
]);
