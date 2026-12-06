const pool = require("../config/database");
const { createNotification } = require("../services/notificationService");

function validId(value) {
  return /^[1-9]\d*$/.test(String(value));
}

async function updatePublishedContentVisibility(req, res, next, {
  table,
  idColumn,
  statusColumn,
  publishedStatus,
  label,
}) {
  if (!validId(req.params.id)) {
    return res.status(400).json({ success: false, message: `Mã ${label} không hợp lệ.` });
  }
  const targetStatus = req.body?.status;
  if (![publishedStatus, "bi_an"].includes(targetStatus)) {
    return res.status(400).json({ success: false, message: `Trạng thái ${label} không hợp lệ.` });
  }

  const client = await pool.connect();
  let transactionStarted = false;
  try {
    await client.query("BEGIN");
    transactionStarted = true;
    const currentResult = await client.query(
      `SELECT ${idColumn}, ${statusColumn} FROM ${table} WHERE ${idColumn} = $1 FOR UPDATE`,
      [req.params.id]
    );
    if (!currentResult.rowCount) {
      await client.query("ROLLBACK");
      transactionStarted = false;
      return res.status(404).json({ success: false, message: `Không tìm thấy ${label}.` });
    }

    const expectedStatus = targetStatus === "bi_an" ? publishedStatus : "bi_an";
    if (currentResult.rows[0][statusColumn] !== expectedStatus) {
      await client.query("ROLLBACK");
      transactionStarted = false;
      return res.status(409).json({
        success: false,
        message: targetStatus === "bi_an"
          ? `Chỉ có thể ẩn ${label} đã được duyệt.`
          : `${label} hiện không ở trạng thái đã ẩn.`,
      });
    }

    await client.query(
      `UPDATE ${table} SET ${statusColumn} = $1 WHERE ${idColumn} = $2`,
      [targetStatus, req.params.id]
    );
    await client.query("COMMIT");
    transactionStarted = false;
    return res.status(200).json({
      success: true,
      data: { id: req.params.id, status: targetStatus },
    });
  } catch (error) {
    if (transactionStarted) await client.query("ROLLBACK");
    return next(error);
  } finally {
    client.release();
  }
}

async function warnContentOwner(req, res, next, {
  table,
  idColumn,
  ownerColumn,
  titleColumn,
  type,
  title,
  href,
  label,
}) {
  if (!validId(req.params.id)) {
    return res.status(400).json({ success: false, message: `Mã ${label} không hợp lệ.` });
  }
  const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "";
  if (!reason || reason.length > 2000) {
    return res.status(400).json({ success: false, message: "Lý do cảnh báo phải có từ 1 đến 2.000 ký tự." });
  }

  const client = await pool.connect();
  let transactionStarted = false;
  try {
    await client.query("BEGIN");
    transactionStarted = true;
    const contentResult = await client.query(
      `SELECT content.${ownerColumn} AS artisan_id, content.${titleColumn} AS content_title,
              tk.vai_tro, tk.trang_thai_tk
       FROM ${table} content
       JOIN tai_khoan tk ON tk.ma_tk = content.${ownerColumn}
       WHERE content.${idColumn} = $1
       FOR UPDATE OF content`,
      [req.params.id]
    );
    if (!contentResult.rowCount) {
      await client.query("ROLLBACK");
      transactionStarted = false;
      return res.status(404).json({ success: false, message: `Không tìm thấy ${label}.` });
    }

    const content = contentResult.rows[0];
    if (content.vai_tro !== "nghe_nhan" || content.trang_thai_tk !== "hoat_dong") {
      await client.query("ROLLBACK");
      transactionStarted = false;
      return res.status(409).json({ success: false, message: "Nghệ nhân sở hữu nội dung hiện không hoạt động." });
    }

    await createNotification(client, {
      recipientRole: "nghe_nhan",
      recipientId: content.artisan_id,
      type,
      title,
      message: `${label} “${content.content_title}”: ${reason}`,
      href,
      entityId: req.params.id,
    });
    await client.query("COMMIT");
    transactionStarted = false;
    return res.status(200).json({
      success: true,
      message: "Đã gửi cảnh báo đến nghệ nhân sở hữu nội dung.",
      data: { recipientCount: 1 },
    });
  } catch (error) {
    if (transactionStarted) await client.query("ROLLBACK");
    return next(error);
  } finally {
    client.release();
  }
}

const adminContentController = {
  async listCrafts(_req, res, next) {
    try {
      const { rows } = await pool.query(
        `SELECT nt.ma_nghe AS id,
                'NT' || lpad(nt.ma_nghe::text, 3, '0') AS code,
                nt.ten_nghe AS name,
                coalesce(string_agg(DISTINCT ln.ten_ln, ', ' ORDER BY ln.ten_ln), '') AS village,
                coalesce(string_agg(
                  DISTINCT concat_ws(', ', nullif(ln.dia_chi_ln, ''), ln.tinh_thanh_pho),
                  '; '
                ), '') AS location,
                coalesce(nt.nguon_goc, nt.mo_ta, '') AS history,
                coalesce(nt.quy_trinh_thuc_hien, '') AS process,
                coalesce(nt.gia_tri_van_hoa, '') AS value,
                coalesce(nt.anh_dai_dien, '') AS image,
                nt.trang_thai_hoat_dong AS status
         FROM nghe_truyen_thong nt
         LEFT JOIN lang_nghe_nghe lnn ON lnn.ma_nghe = nt.ma_nghe
         LEFT JOIN lang_nghe ln ON ln.ma_ln = lnn.ma_ln
         GROUP BY nt.ma_nghe
         ORDER BY nt.ma_nghe DESC`
      );
      return res.status(200).json({ success: true, data: rows });
    } catch (error) {
      return next(error);
    }
  },

  async updateCraftStatus(req, res, next) {
    if (!validId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Mã nghề không hợp lệ." });
    }
    if (!["hoat_dong", "tam_ngung"].includes(req.body?.status)) {
      return res.status(400).json({ success: false, message: "Trạng thái nghề không hợp lệ." });
    }

    try {
      const { rows } = await pool.query(
        `UPDATE nghe_truyen_thong
         SET trang_thai_hoat_dong = $1
         WHERE ma_nghe = $2
         RETURNING ma_nghe AS id, ten_nghe AS name, trang_thai_hoat_dong AS status`,
        [req.body.status, req.params.id]
      );
      if (!rows.length) {
        return res.status(404).json({ success: false, message: "Không tìm thấy nghề truyền thống." });
      }
      return res.status(200).json({ success: true, data: rows[0] });
    } catch (error) {
      return next(error);
    }
  },

  async warnCraftArtisans(req, res, next) {
    if (!validId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Mã nghề không hợp lệ." });
    }
    const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "";
    if (!reason || reason.length > 2000) {
      return res.status(400).json({ success: false, message: "Lý do cảnh báo phải có từ 1 đến 2.000 ký tự." });
    }

    const client = await pool.connect();
    let transactionStarted = false;
    try {
      await client.query("BEGIN");
      transactionStarted = true;
      const craftResult = await client.query(
        "SELECT ma_nghe, ten_nghe FROM nghe_truyen_thong WHERE ma_nghe = $1 FOR UPDATE",
        [req.params.id]
      );
      if (!craftResult.rowCount) {
        await client.query("ROLLBACK");
        transactionStarted = false;
        return res.status(404).json({ success: false, message: "Không tìm thấy nghề truyền thống." });
      }

      const recipients = await client.query(
        `SELECT DISTINCT tk.ma_tk
         FROM nghe_nhan_nghe nnn
         JOIN tai_khoan tk ON tk.ma_tk = nnn.ma_nn
         WHERE nnn.ma_nghe = $1
           AND tk.vai_tro = 'nghe_nhan'
           AND tk.trang_thai_tk = 'hoat_dong'`,
        [req.params.id]
      );
      if (!recipients.rowCount) {
        await client.query("ROLLBACK");
        transactionStarted = false;
        return res.status(409).json({ success: false, message: "Chưa có nghệ nhân đang hoạt động gắn với nghề này." });
      }

      const craftName = craftResult.rows[0].ten_nghe;
      for (const recipient of recipients.rows) {
        await createNotification(client, {
          recipientRole: "nghe_nhan",
          recipientId: recipient.ma_tk,
          type: "craft_warning",
          title: "Cảnh báo về nghề truyền thống",
          message: `Nghề “${craftName}”: ${reason}`,
          href: "/artisan-crafts",
          entityId: req.params.id,
        });
      }
      await client.query("COMMIT");
      transactionStarted = false;
      return res.status(200).json({
        success: true,
        message: "Đã gửi cảnh báo đến các nghệ nhân liên quan.",
        data: { recipientCount: recipients.rowCount },
      });
    } catch (error) {
      if (transactionStarted) await client.query("ROLLBACK");
      return next(error);
    } finally {
      client.release();
    }
  },

  updateStoryStatus(req, res, next) {
    return updatePublishedContentVisibility(req, res, next, {
      table: "nd_van_hoa",
      idColumn: "ma_nd",
      statusColumn: "trang_thai_kiem_duyet",
      publishedStatus: "da_dang",
      label: "nội dung văn hóa",
    });
  },

  warnStoryArtisan(req, res, next) {
    return warnContentOwner(req, res, next, {
      table: "nd_van_hoa",
      idColumn: "ma_nd",
      ownerColumn: "ma_nn",
      titleColumn: "tieu_de",
      type: "story_warning",
      title: "Cảnh báo về nội dung văn hóa",
      href: "/artisan-story",
      label: "Nội dung văn hóa",
    });
  },

  updateExperienceStatus(req, res, next) {
    return updatePublishedContentVisibility(req, res, next, {
      table: "hoat_dong_trai_nghiem",
      idColumn: "ma_hd",
      statusColumn: "trang_thai_hd",
      publishedStatus: "dang_mo",
      label: "hoạt động trải nghiệm",
    });
  },

  warnExperienceArtisan(req, res, next) {
    return warnContentOwner(req, res, next, {
      table: "hoat_dong_trai_nghiem",
      idColumn: "ma_hd",
      ownerColumn: "ma_nn",
      titleColumn: "ten_hd",
      type: "experience_warning",
      title: "Cảnh báo về hoạt động trải nghiệm",
      href: "/artisan-experiences",
      label: "Hoạt động trải nghiệm",
    });
  },

  async listStories(_req, res, next) {
    try {
      const { rows } = await pool.query(
        `SELECT nd.ma_nd AS id, nd.tieu_de AS title, nd.loai_nd AS category,
                coalesce(nd.tom_tat, '') AS summary,
                nd.noi_dung_chi_tiet AS content, nd.ngay_dang AS created_at,
                nd.trang_thai_kiem_duyet AS status,
                tk.ho_ten AS artisan, nt.ten_nghe AS craft,
                coalesce((
                  SELECT pt.duong_dan_tep
                  FROM da_phuong_tien pt
                  WHERE pt.ma_nd = nd.ma_nd AND pt.loai_tu_lieu = 'hinh_anh'
                  ORDER BY pt.ngay_tai_len DESC, pt.ma_pt DESC
                  LIMIT 1
                ), '') AS image,
                coalesce((
                  SELECT json_agg(json_build_object(
                    'id', pt.ma_pt,
                    'type', pt.loai_tu_lieu,
                    'url', pt.duong_dan_tep,
                    'caption', pt.chu_thich
                  ) ORDER BY pt.ngay_tai_len DESC, pt.ma_pt DESC)
                  FROM da_phuong_tien pt
                  WHERE pt.ma_nd = nd.ma_nd
                ), '[]'::json) AS media
         FROM nd_van_hoa nd
         JOIN tai_khoan tk ON tk.ma_tk = nd.ma_nn
         LEFT JOIN nghe_truyen_thong nt ON nt.ma_nghe = nd.ma_nghe
         ORDER BY nd.ngay_dang DESC, nd.ma_nd DESC`
      );
      return res.status(200).json({ success: true, data: rows });
    } catch (error) {
      return next(error);
    }
  },

  async listExperiences(_req, res, next) {
    try {
      const { rows } = await pool.query(
        `SELECT hd.ma_hd AS id, hd.ten_hd AS title, hd.mo_ta_hd AS description,
                hd.dia_diem_to_chuc AS location, hd.thoi_luong_phut AS duration,
                hd.sl_tham_gia_max AS capacity, hd.thoi_gian_to_chuc AS schedule,
                hd.yeu_cau_tham_gia AS requirements, hd.trang_thai_hd AS status,
                hd.ngay_tao AS created_at, tk.ho_ten AS artisan,
                nt.ten_nghe AS craft, ln.ten_ln AS village,
                coalesce((
                  SELECT pt.duong_dan_tep
                  FROM da_phuong_tien pt
                  WHERE pt.ma_hd = hd.ma_hd AND pt.loai_tu_lieu = 'hinh_anh'
                  ORDER BY pt.ngay_tai_len DESC, pt.ma_pt DESC
                  LIMIT 1
                ), '') AS image,
                coalesce((
                  SELECT json_agg(json_build_object(
                    'id', pt.ma_pt,
                    'type', pt.loai_tu_lieu,
                    'url', pt.duong_dan_tep,
                    'caption', pt.chu_thich
                  ) ORDER BY pt.ngay_tai_len DESC, pt.ma_pt DESC)
                  FROM da_phuong_tien pt
                  WHERE pt.ma_hd = hd.ma_hd
                ), '[]'::json) AS media
         FROM hoat_dong_trai_nghiem hd
         JOIN tai_khoan tk ON tk.ma_tk = hd.ma_nn
         LEFT JOIN nghe_truyen_thong nt ON nt.ma_nghe = hd.ma_nghe
         LEFT JOIN lang_nghe ln ON ln.ma_ln = hd.ma_ln
         ORDER BY hd.ngay_tao DESC, hd.ma_hd DESC`
      );
      return res.status(200).json({ success: true, data: rows });
    } catch (error) {
      return next(error);
    }
  },
};

module.exports = adminContentController;
