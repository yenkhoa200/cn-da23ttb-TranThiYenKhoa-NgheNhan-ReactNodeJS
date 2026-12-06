const pool = require("../config/database");

// Hộp thư Admin dùng theo vai trò; hộp thư nghệ nhân luôn giới hạn theo ID trong JWT.
const notificationController = {
  async listAdmin(req, res, next) {
    try {
      const { rows } = await pool.query(
        `SELECT ma_tb AS id, loai_tb AS type, tieu_de AS title, noi_dung AS message,
                duong_dan AS href, da_doc AS "isRead", ngay_tao AS "createdAt"
         FROM thong_bao
         WHERE vai_tro_nhan = 'quan_tri'
         ORDER BY ngay_tao DESC, ma_tb DESC
         LIMIT 30`
      );
      return res.status(200).json({ success: true, data: rows });
    } catch (error) {
      return next(error);
    }
  },

  async listArtisan(req, res, next) {
    try {
      const { rows } = await pool.query(
        `SELECT ma_tb AS id, loai_tb AS type, tieu_de AS title, noi_dung AS message,
                duong_dan AS href, da_doc AS "isRead", ngay_tao AS "createdAt"
         FROM thong_bao
         WHERE vai_tro_nhan = 'nghe_nhan' AND ma_tk_nhan = $1
         ORDER BY ngay_tao DESC, ma_tb DESC
         LIMIT 30`,
        [req.user.id]
      );
      return res.status(200).json({ success: true, data: rows });
    } catch (error) {
      return next(error);
    }
  },

  async markAllAdminRead(req, res, next) {
    try {
      await pool.query(
        "UPDATE thong_bao SET da_doc = true WHERE vai_tro_nhan = 'quan_tri' AND da_doc = false"
      );
      return res.status(200).json({ success: true });
    } catch (error) {
      return next(error);
    }
  },

  async markAllArtisanRead(req, res, next) {
    try {
      await pool.query(
        `UPDATE thong_bao SET da_doc = true
         WHERE vai_tro_nhan = 'nghe_nhan' AND ma_tk_nhan = $1 AND da_doc = false`,
        [req.user.id]
      );
      return res.status(200).json({ success: true });
    } catch (error) {
      return next(error);
    }
  },

  async markAdminRead(req, res, next) {
    if (!/^[1-9]\d*$/.test(req.params.id)) {
      return res.status(400).json({ success: false, message: "Mã thông báo không hợp lệ." });
    }

    try {
      const result = await pool.query(
        `UPDATE thong_bao SET da_doc = true
         WHERE ma_tb = $1 AND vai_tro_nhan = 'quan_tri'
         RETURNING ma_tb`,
        [req.params.id]
      );
      if (!result.rowCount) {
        return res.status(404).json({ success: false, message: "Không tìm thấy thông báo." });
      }
      return res.status(200).json({ success: true });
    } catch (error) {
      return next(error);
    }
  },

  async markArtisanRead(req, res, next) {
    if (!/^[1-9]\d*$/.test(req.params.id)) {
      return res.status(400).json({ success: false, message: "Mã thông báo không hợp lệ." });
    }

    try {
      const result = await pool.query(
        `UPDATE thong_bao SET da_doc = true
         WHERE ma_tb = $1 AND vai_tro_nhan = 'nghe_nhan' AND ma_tk_nhan = $2
         RETURNING ma_tb`,
        [req.params.id, req.user.id]
      );
      if (!result.rowCount) {
        return res.status(404).json({ success: false, message: "Không tìm thấy thông báo." });
      }
      return res.status(200).json({ success: true });
    } catch (error) {
      return next(error);
    }
  },
};

module.exports = notificationController;
