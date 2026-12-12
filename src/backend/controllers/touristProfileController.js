const cloudinary = require("../config/cloudinary");
const pool = require("../config/database");
const uploadToCloudinary = require("../services/cloudinaryService");

async function usesLegacySchema(queryable = pool) {
  const { rows } = await queryable.query(
    "SELECT to_regclass('public.accounts') AS accounts, to_regclass('public.tai_khoan') AS tai_khoan"
  );
  return Boolean(rows[0]?.accounts && !rows[0]?.tai_khoan);
}

async function removeCloudinaryMedia(media) {
  try {
    await cloudinary.uploader.destroy(media.public_id, {
      resource_type: media.resource_type || "image",
    });
  } catch (error) {
    console.error("Không thể dọn ảnh đại diện trên Cloudinary:", error);
  }
}

const touristProfileController = {
  async uploadAvatar(req, res, next) {
    if (!req.file) {
      return res.status(400).json({ success: false, message: "Vui lòng chọn ảnh đại diện." });
    }

    let uploadedFile;
    let client;
    let transactionStarted = false;

    try {
      const config = cloudinary.config();
      if (!config.cloud_name || !config.api_key || !config.api_secret) {
        const error = new Error("Cloudinary chưa được cấu hình đầy đủ.");
        error.status = 503;
        error.publicMessage = "Dịch vụ tải ảnh chưa được cấu hình. Hãy kiểm tra cấu hình Cloudinary trong backend.";
        throw error;
      }

      try {
        uploadedFile = await uploadToCloudinary(req.file, "nghenhan/tourist-avatars");
        if (!uploadedFile?.url || !uploadedFile?.public_id) {
          throw new Error("Cloudinary không trả về thông tin ảnh đã tải.");
        }
      } catch (error) {
        console.error("Cloudinary không tải được ảnh đại diện du khách:", error);
        error.status = error.status || 502;
        error.publicMessage = error.publicMessage
          || "Không thể tải ảnh đại diện lên Cloudinary. Vui lòng kiểm tra cấu hình hoặc thử lại.";
        throw error;
      }

      if (await usesLegacySchema()) {
        const result = await pool.query(
          `UPDATE accounts
           SET avatar_url = $1
           WHERE account_id = $2 AND lower(role) IN ('du_khach', 'visitor', 'visitors', 'tourist', 'tourists')
           RETURNING avatar_url`,
          [uploadedFile.url, req.user.id]
        );

        if (!result.rowCount) {
          await removeCloudinaryMedia(uploadedFile);
          uploadedFile = null;
          return res.status(404).json({ success: false, message: "Không tìm thấy tài khoản du khách." });
        }

        return res.status(200).json({
          success: true,
          message: "Đã cập nhật ảnh đại diện.",
          data: { avatarUrl: result.rows[0].avatar_url },
        });
      }

      client = await pool.connect();
      await client.query("BEGIN");
      transactionStarted = true;

      const mediaResult = await client.query(
        `INSERT INTO da_phuong_tien
           (ma_tk_tai_len, loai_tu_lieu, duong_dan_tep, chu_thich,
            cloudinary_public_id, cloudinary_resource_type)
         VALUES ($1, 'hinh_anh', $2, 'Ảnh đại diện', $3, $4)
         RETURNING ma_pt, duong_dan_tep`,
        [req.user.id, uploadedFile.url, uploadedFile.public_id, uploadedFile.resource_type || "image"]
      );
      const accountResult = await client.query(
        `UPDATE tai_khoan
         SET ma_pt_anh_dai_dien = $1
         WHERE ma_tk = $2 AND lower(vai_tro) IN ('du_khach', 'visitor')
         RETURNING ma_tk`,
        [mediaResult.rows[0].ma_pt, req.user.id]
      );

      if (!accountResult.rowCount) {
        await client.query("ROLLBACK");
        transactionStarted = false;
        await removeCloudinaryMedia(uploadedFile);
        uploadedFile = null;
        return res.status(404).json({ success: false, message: "Không tìm thấy tài khoản du khách." });
      }

      await client.query("COMMIT");
      transactionStarted = false;
      return res.status(200).json({
        success: true,
        message: "Đã cập nhật ảnh đại diện.",
        data: { avatarUrl: mediaResult.rows[0].duong_dan_tep },
      });
    } catch (error) {
      if (transactionStarted && client) {
        await client.query("ROLLBACK").catch((rollbackError) => {
          console.error("Không thể hoàn tác cập nhật ảnh đại diện du khách:", rollbackError);
        });
      }
      if (uploadedFile?.public_id) await removeCloudinaryMedia(uploadedFile);
      return next(error);
    } finally {
      if (client) client.release();
    }
  },
};

module.exports = touristProfileController;
