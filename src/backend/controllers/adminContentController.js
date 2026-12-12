const pool = require("../config/database");
const cloudinary = require("../config/cloudinary");
const { createNotification } = require("../services/notificationService");
const uploadToCloudinary = require("../services/cloudinaryService");
const { ensureCraftRequestSchema } = require("../utils/craftRequestSchema");

function validId(value) {
  return /^[1-9]\d*$/.test(String(value));
}

function parseIdList(value) {
  const values = Array.isArray(value) ? value : value == null ? [] : [value];
  const ids = [...new Set(values.map((item) => String(item).trim()).filter(Boolean))];
  return ids.every(validId) ? ids : null;
}

function parseCraftNames(value) {
  const values = Array.isArray(value) ? value : [value];
  return [...new Set(values
    .flatMap((item) => String(item || "").split(/[,\r\n]+/))
    .map((name) => name.trim())
    .filter(Boolean))];
}

async function resolveVillageCraftIds(queryable, body) {
  if (body.craftNames == null) {
    const ids = parseIdList(body.craftIds);
    return ids ? { ids, missing: [] } : { ids: [], missing: [], error: "Danh sách nghề liên quan không hợp lệ." };
  }

  const names = parseCraftNames(body.craftNames);
  if (names.some((name) => name.length > 150)) {
    return { ids: [], missing: [], error: "Tên mỗi nghề liên quan không được vượt quá 150 ký tự." };
  }
  if (!names.length) return { ids: [], missing: [] };

  const { rows } = await queryable.query(
    `SELECT ma_nghe AS id, ten_nghe AS name
     FROM nghe_truyen_thong
     WHERE lower(ten_nghe) = ANY($1::text[])`,
    [names.map((name) => name.toLowerCase())]
  );
  const idsByName = new Map(rows.map((row) => [row.name.toLowerCase(), String(row.id)]));
  const missing = names.filter((name) => !idsByName.has(name.toLowerCase()));
  return {
    ids: names.filter((name) => idsByName.has(name.toLowerCase())).map((name) => idsByName.get(name.toLowerCase())),
    missing,
  };
}

async function ensureManagementFields(queryable = pool) {
  await queryable.query(
    `ALTER TABLE nghe_truyen_thong
       ADD COLUMN IF NOT EXISTS danh_muc_nghe VARCHAR(150),
       ADD COLUMN IF NOT EXISTS dac_trung_nghe TEXT,
       ADD COLUMN IF NOT EXISTS video_url VARCHAR(500);
     ALTER TABLE lang_nghe
       ADD COLUMN IF NOT EXISTS xa_phuong VARCHAR(100),
       ADD COLUMN IF NOT EXISTS quan_huyen VARCHAR(100),
       ADD COLUMN IF NOT EXISTS hoat_dong_san_xuat TEXT,
       ADD COLUMN IF NOT EXISTS gia_tri_van_hoa TEXT,
       ADD COLUMN IF NOT EXISTS thong_tin_tham_quan TEXT,
       ADD COLUMN IF NOT EXISTS video_url VARCHAR(500)`
  );
}

async function removeNewCloudinaryAssets(assets) {
  for (const asset of Object.values(assets || {})) {
    if (!asset?.public_id) continue;
    try {
      await cloudinary.uploader.destroy(asset.public_id, {
        resource_type: asset.resource_type || "image",
      });
    } catch (error) {
      console.error("Không thể dọn tệp Cloudinary chưa được lưu:", error);
    }
  }
}

async function uploadAdminContentFiles(files = {}, folder) {
  const uploaded = {};
  try {
    for (const [field, type, maxBytes] of [
      ["imageFile", "image", 10 * 1024 * 1024],
      ["videoFile", "video", 100 * 1024 * 1024],
    ]) {
      const file = files[field]?.[0];
      if (!file) continue;
      if (file.size > maxBytes) {
        const error = new Error(`${type === "image" ? "Ảnh" : "Video"} vượt quá giới hạn ${type === "image" ? "10MB" : "100MB"}.`);
        error.status = 400;
        throw error;
      }
      const result = await uploadToCloudinary(file, folder);
      if (!result?.url || !result?.public_id || !result?.resource_type) {
        throw new Error("Cloudinary không trả về thông tin tệp đã tải.");
      }
      uploaded[type] = result;
    }
    return uploaded;
  } catch (error) {
    await removeNewCloudinaryAssets(uploaded);
    error.status = error.status || 502;
    error.publicMessage = error.publicMessage
      || (error.status === 400 ? error.message : "Không thể tải ảnh hoặc video lên dịch vụ lưu trữ.");
    throw error;
  }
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
  async getOverview(_req, res, next) {
    try {
      const [
        metricsResult,
        registrationsResult,
        craftsResult,
        artisansResult,
        pendingResult,
        reviewsResult,
      ] = await Promise.all([
        pool.query(
          `SELECT
             (SELECT count(*)::int FROM tai_khoan) AS total_accounts,
             (SELECT count(*)::int FROM tai_khoan WHERE vai_tro = 'nghe_nhan') AS artisan_count,
             (SELECT count(*)::int FROM tai_khoan WHERE vai_tro = 'du_khach') AS tourist_count,
             (SELECT count(*)::int FROM nghe_truyen_thong) AS craft_count,
             (SELECT count(*)::int FROM san_pham) AS product_count,
             (SELECT count(*)::int FROM nd_van_hoa) AS story_count,
             (SELECT count(*)::int FROM hoat_dong_trai_nghiem) AS experience_count,
             (SELECT count(*)::int FROM danh_gia) AS review_count`
        ),
        pool.query(
          `WITH months AS (
             SELECT generate_series(
               date_trunc('month', CURRENT_DATE) - interval '11 months',
               date_trunc('month', CURRENT_DATE),
               interval '1 month'
             )::date AS month_start
           ),
           roles(role) AS (VALUES ('du_khach'), ('nghe_nhan'))
           SELECT to_char(months.month_start, 'YYYY-MM') AS month_key,
                  roles.role,
                  count(tk.ma_tk)::int AS count
           FROM months
           CROSS JOIN roles
           LEFT JOIN tai_khoan tk
             ON tk.vai_tro = roles.role
            AND tk.ngay_tao >= months.month_start
            AND tk.ngay_tao < months.month_start + interval '1 month'
           GROUP BY months.month_start, roles.role
           ORDER BY months.month_start, roles.role`
        ),
        pool.query(
          `SELECT nt.ma_nghe AS id,
                  nt.ten_nghe AS name,
                  nt.anh_dai_dien AS image,
                  count(DISTINCT nnn.ma_nn)::int AS artisan_count
           FROM nghe_truyen_thong nt
           LEFT JOIN nghe_nhan_nghe nnn ON nnn.ma_nghe = nt.ma_nghe
           GROUP BY nt.ma_nghe
           ORDER BY artisan_count DESC, nt.ten_nghe
           LIMIT 4`
        ),
        pool.query(
          `SELECT tk.ma_tk AS id,
                  tk.ho_ten AS name,
                  tk.ngay_tao AS created_at,
                  coalesce(nn.dia_chi, '') AS location,
                  coalesce(nn.trang_thai_xac_minh, 'chua_xac_minh') AS verification,
                  coalesce(string_agg(DISTINCT nt.ten_nghe, ', ' ORDER BY nt.ten_nghe), '') AS craft,
                  coalesce(string_agg(DISTINCT ln.ten_ln, ', ' ORDER BY ln.ten_ln), '') AS village
           FROM tai_khoan tk
           LEFT JOIN nghe_nhan nn ON nn.ma_nn = tk.ma_tk
           LEFT JOIN nghe_nhan_nghe nnn ON nnn.ma_nn = tk.ma_tk
           LEFT JOIN nghe_truyen_thong nt ON nt.ma_nghe = nnn.ma_nghe
           LEFT JOIN nghe_nhan_lang_nghe nnln ON nnln.ma_nn = tk.ma_tk
           LEFT JOIN lang_nghe ln ON ln.ma_ln = nnln.ma_ln
           WHERE tk.vai_tro = 'nghe_nhan'
           GROUP BY tk.ma_tk, tk.ho_ten, tk.ngay_tao, nn.dia_chi, nn.trang_thai_xac_minh
           ORDER BY tk.ngay_tao DESC, tk.ma_tk DESC
           LIMIT 3`
        ),
        pool.query(
          `SELECT pending.id, pending.name, pending.category, pending.artisan, pending.created_at
           FROM (
             SELECT sp.ma_sp AS id, sp.ten_sp AS name, 'Sản phẩm' AS category,
                    tk.ho_ten AS artisan, sp.ngay_dang AS created_at
             FROM san_pham sp
             JOIN tai_khoan tk ON tk.ma_tk = sp.ma_nn
             WHERE sp.trang_thai_hien_thi = 'cho_duyet'
             UNION ALL
             SELECT nd.ma_nd AS id, nd.tieu_de AS name, 'Bài viết' AS category,
                    tk.ho_ten AS artisan, nd.ngay_dang AS created_at
             FROM nd_van_hoa nd
             JOIN tai_khoan tk ON tk.ma_tk = nd.ma_nn
             WHERE nd.trang_thai_kiem_duyet = 'cho_duyet'
             UNION ALL
             SELECT hd.ma_hd AS id, hd.ten_hd AS name, 'Hoạt động' AS category,
                    tk.ho_ten AS artisan, hd.ngay_tao AS created_at
             FROM hoat_dong_trai_nghiem hd
             JOIN tai_khoan tk ON tk.ma_tk = hd.ma_nn
             WHERE hd.trang_thai_hd = 'cho_duyet'
           ) AS pending
           ORDER BY pending.created_at DESC, pending.id DESC
           LIMIT 3`
        ),
        pool.query(
          `SELECT dg.ma_dg AS id,
                  dg.diem_danh_gia AS rating,
                  coalesce(dg.noi_dung_danh_gia, '') AS comment,
                  coalesce(visitor.ho_ten, 'Du khách') AS visitor,
                  coalesce(sp.ten_sp, nd.tieu_de, hd.ten_hd, artisan.ho_ten, 'Nội dung') AS subject
           FROM danh_gia dg
           LEFT JOIN tai_khoan visitor ON visitor.ma_tk = dg.ma_tk
           LEFT JOIN tai_khoan artisan ON artisan.ma_tk = dg.ma_nn
           LEFT JOIN san_pham sp ON sp.ma_sp = dg.ma_sp
           LEFT JOIN nd_van_hoa nd ON nd.ma_nd = dg.ma_nd
           LEFT JOIN hoat_dong_trai_nghiem hd ON hd.ma_hd = dg.ma_hd
           ORDER BY dg.ma_dg DESC
           LIMIT 3`
        ),
      ]);

      return res.status(200).json({
        success: true,
        data: {
          metrics: metricsResult.rows[0],
          monthlyRegistrations: registrationsResult.rows,
          topCrafts: craftsResult.rows,
          newArtisans: artisansResult.rows,
          pendingContent: pendingResult.rows,
          latestReviews: reviewsResult.rows,
        },
      });
    } catch (error) {
      return next(error);
    }
  },

  async listReviews(_req, res, next) {
    try {
      const { rows } = await pool.query(
        `SELECT dg.ma_dg AS id,
                dg.diem_danh_gia AS rating,
                coalesce(dg.noi_dung_danh_gia, '') AS comment,
                coalesce(visitor.ho_ten, 'Du khách') AS visitor,
                (SELECT avatar.duong_dan_tep
                 FROM da_phuong_tien avatar
                 WHERE avatar.ma_pt = visitor.ma_pt_anh_dai_dien) AS visitor_avatar,
                coalesce(sp.ten_sp, nd.tieu_de, hd.ten_hd, artisan.ho_ten, 'Nội dung') AS subject,
                to_jsonb(dg) ->> 'ngay_danh_gia' AS created_at,
                dg.trang_thai_kiem_duyet AS status
         FROM danh_gia dg
         LEFT JOIN tai_khoan visitor ON visitor.ma_tk = dg.ma_tk
         LEFT JOIN tai_khoan artisan ON artisan.ma_tk = dg.ma_nn
         LEFT JOIN san_pham sp ON sp.ma_sp = dg.ma_sp
         LEFT JOIN nd_van_hoa nd ON nd.ma_nd = dg.ma_nd
         LEFT JOIN hoat_dong_trai_nghiem hd ON hd.ma_hd = dg.ma_hd
         ORDER BY dg.ma_dg DESC`
      );

      return res.status(200).json({ success: true, data: rows });
    } catch (error) {
      return next(error);
    }
  },

  async listCrafts(_req, res, next) {
    try {
      await ensureManagementFields();
      await ensureCraftRequestSchema(pool);
      const { rows } = await pool.query(
        `SELECT nt.ma_nghe AS id,
                'NT' || lpad(nt.ma_nghe::text, 3, '0') AS code,
                nt.ten_nghe AS name,
                coalesce(nt.danh_muc_nghe, '') AS category,
                coalesce(nt.mo_ta, '') AS description,
                coalesce(string_agg(DISTINCT ln.ten_ln, ', ' ORDER BY ln.ten_ln), '') AS village,
                coalesce(string_agg(
                  DISTINCT concat_ws(', ', nullif(ln.dia_chi_ln, ''), ln.tinh_thanh_pho),
                  '; '
                ), '') AS location,
                coalesce(
                  array_agg(DISTINCT ln.ma_ln) FILTER (WHERE ln.ma_ln IS NOT NULL),
                  ARRAY[]::bigint[]
                ) AS village_ids,
                coalesce(nt.nguon_goc, nt.mo_ta, '') AS history,
                coalesce(nt.quy_trinh_thuc_hien, '') AS process,
                coalesce(
                  nullif(btrim(nt.gia_tri_van_hoa), ''),
                  (
                    SELECT cr.gia_tri_van_hoa
                    FROM de_nghi_nghe cr
                    WHERE cr.trang_thai = 'da_duyet'
                      AND lower(cr.ten_nghe) = lower(nt.ten_nghe)
                    ORDER BY cr.ngay_xu_ly DESC NULLS LAST, cr.ma_de_nghi DESC
                    LIMIT 1
                  ),
                  ''
                ) AS value,
                coalesce(nt.dac_trung_nghe, '') AS characteristics,
                coalesce(nt.anh_dai_dien, '') AS image,
                coalesce(nt.video_url, '') AS video,
                coalesce((
                  SELECT tk.ho_ten
                  FROM de_nghi_nghe cr
                  JOIN tai_khoan tk ON tk.ma_tk = cr.ma_nn
                  WHERE cr.trang_thai = 'da_duyet'
                    AND lower(cr.ten_nghe) = lower(nt.ten_nghe)
                  ORDER BY cr.ngay_xu_ly DESC NULLS LAST, cr.ma_de_nghi DESC
                  LIMIT 1
                ), '') AS submitted_by,
                (
                  SELECT cr.nam_bat_dau
                  FROM de_nghi_nghe cr
                  WHERE cr.trang_thai = 'da_duyet'
                    AND lower(cr.ten_nghe) = lower(nt.ten_nghe)
                  ORDER BY cr.ngay_xu_ly DESC NULLS LAST, cr.ma_de_nghi DESC
                  LIMIT 1
                ) AS submitted_start_year,
                coalesce((
                  SELECT cr.qua_trinh_lam_nghe
                  FROM de_nghi_nghe cr
                  WHERE cr.trang_thai = 'da_duyet'
                    AND lower(cr.ten_nghe) = lower(nt.ten_nghe)
                  ORDER BY cr.ngay_xu_ly DESC NULLS LAST, cr.ma_de_nghi DESC
                  LIMIT 1
                ), '') AS submitted_career_journey,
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

  async createCraft(req, res, next) {
    const name = String(req.body?.name || "").trim();
    if (!name || name.length > 150) {
      return res.status(400).json({ success: false, message: "Tên nghề phải có từ 1 đến 150 ký tự." });
    }
    const villageIds = parseIdList(req.body?.villageIds);
    if (!villageIds) {
      return res.status(400).json({ success: false, message: "Danh sách làng nghề liên quan không hợp lệ." });
    }
    const client = await pool.connect();
    let uploadedAssets = {};
    let transactionStarted = false;
    let committed = false;
    try {
      await client.query("BEGIN");
      transactionStarted = true;
      await ensureManagementFields(client);
      const duplicate = await client.query(
        "SELECT ma_nghe FROM nghe_truyen_thong WHERE lower(ten_nghe) = lower($1)",
        [name]
      );
      if (duplicate.rowCount) {
        await client.query("ROLLBACK");
        transactionStarted = false;
        return res.status(409).json({ success: false, message: "Tên nghề đã tồn tại trong danh mục." });
      }
      if (villageIds.length) {
        const linkedVillages = await client.query(
          "SELECT ma_ln FROM lang_nghe WHERE ma_ln = ANY($1::bigint[])",
          [villageIds]
        );
        if (linkedVillages.rowCount !== villageIds.length) {
          await client.query("ROLLBACK");
          transactionStarted = false;
          return res.status(400).json({ success: false, message: "Một hoặc nhiều làng nghề đã chọn không tồn tại." });
        }
      }
      uploadedAssets = await uploadAdminContentFiles(req.files, "nghenhan/nghe-truyen-thong");
      const inserted = await client.query(
        `INSERT INTO nghe_truyen_thong
           (ten_nghe, danh_muc_nghe, mo_ta, nguon_goc, quy_trinh_thuc_hien, gia_tri_van_hoa,
            dac_trung_nghe, anh_dai_dien, video_url, trang_thai_hoat_dong)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'hoat_dong')
         RETURNING ma_nghe AS id, ten_nghe AS name`,
        [name, req.body.category || null, req.body.description || null, req.body.history || null,
         req.body.process || null, req.body.value || null, req.body.characteristics || null,
         uploadedAssets.image?.url || req.body.image || null,
         uploadedAssets.video?.url || req.body.video || null]
      );
      for (const villageId of villageIds) {
        await client.query(
          "INSERT INTO lang_nghe_nghe (ma_ln, ma_nghe) VALUES ($1,$2) ON CONFLICT DO NOTHING",
          [villageId, inserted.rows[0].id]
        );
      }
      await client.query("COMMIT");
      transactionStarted = false;
      committed = true;
      return res.status(201).json({ success: true, message: "Đã thêm nghề truyền thống.", data: inserted.rows[0] });
    } catch (error) {
      if (transactionStarted) await client.query("ROLLBACK");
      if (!committed) await removeNewCloudinaryAssets(uploadedAssets);
      return next(error);
    } finally {
      client.release();
    }
  },

  async updateCraft(req, res, next) {
    if (!validId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Mã nghề không hợp lệ." });
    }
    const name = String(req.body?.name || "").trim();
    if (!name || name.length > 150) {
      return res.status(400).json({ success: false, message: "Tên nghề phải có từ 1 đến 150 ký tự." });
    }
    const hasVillageIds = Object.prototype.hasOwnProperty.call(req.body || {}, "villageIds");
    const villageIds = hasVillageIds ? parseIdList(req.body.villageIds) : [];
    if (!villageIds) {
      return res.status(400).json({ success: false, message: "Danh sách làng nghề liên quan không hợp lệ." });
    }
    const client = await pool.connect();
    let uploadedAssets = {};
    let transactionStarted = false;
    let committed = false;
    try {
      await client.query("BEGIN");
      transactionStarted = true;
      await ensureManagementFields(client);
      const duplicate = await client.query(
        "SELECT ma_nghe FROM nghe_truyen_thong WHERE lower(ten_nghe) = lower($1) AND ma_nghe <> $2",
        [name, req.params.id]
      );
      if (duplicate.rowCount) {
        await client.query("ROLLBACK");
        transactionStarted = false;
        return res.status(409).json({ success: false, message: "Tên nghề đã tồn tại trong danh mục." });
      }
      if (hasVillageIds && villageIds.length) {
        const linkedVillages = await client.query(
          "SELECT ma_ln FROM lang_nghe WHERE ma_ln = ANY($1::bigint[])",
          [villageIds]
        );
        if (linkedVillages.rowCount !== villageIds.length) {
          await client.query("ROLLBACK");
          transactionStarted = false;
          return res.status(400).json({ success: false, message: "Một hoặc nhiều làng nghề đã chọn không tồn tại." });
        }
      }
      uploadedAssets = await uploadAdminContentFiles(req.files, "nghenhan/nghe-truyen-thong");
      const updated = await client.query(
        `UPDATE nghe_truyen_thong SET
           ten_nghe=$1, danh_muc_nghe=$2, mo_ta=$3, nguon_goc=$4,
           quy_trinh_thuc_hien=$5, gia_tri_van_hoa=$6, dac_trung_nghe=$7,
           anh_dai_dien=$8, video_url=$9
         WHERE ma_nghe=$10
         RETURNING ma_nghe AS id, ten_nghe AS name`,
        [name, req.body.category || null, req.body.description || null, req.body.history || null,
         req.body.process || null, req.body.value || null, req.body.characteristics || null,
         uploadedAssets.image?.url || req.body.image || null,
         uploadedAssets.video?.url || req.body.video || null, req.params.id]
      );
      if (!updated.rowCount) {
        await client.query("ROLLBACK");
        transactionStarted = false;
        await removeNewCloudinaryAssets(uploadedAssets);
        return res.status(404).json({ success: false, message: "Không tìm thấy nghề truyền thống." });
      }
      if (hasVillageIds) {
        await client.query("DELETE FROM lang_nghe_nghe WHERE ma_nghe=$1", [req.params.id]);
        for (const villageId of villageIds) {
          await client.query(
            "INSERT INTO lang_nghe_nghe (ma_ln, ma_nghe) VALUES ($1,$2) ON CONFLICT DO NOTHING",
            [villageId, req.params.id]
          );
        }
      }
      await client.query("COMMIT");
      transactionStarted = false;
      committed = true;
      return res.status(200).json({ success: true, message: "Đã cập nhật nghề truyền thống.", data: updated.rows[0] });
    } catch (error) {
      if (transactionStarted) await client.query("ROLLBACK");
      if (!committed) await removeNewCloudinaryAssets(uploadedAssets);
      return next(error);
    } finally {
      client.release();
    }
  },

  async deleteCraft(req, res, next) {
    if (!validId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Mã nghề không hợp lệ." });
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const craft = await client.query(
        "SELECT ma_nghe, ten_nghe FROM nghe_truyen_thong WHERE ma_nghe=$1 FOR UPDATE",
        [req.params.id]
      );
      if (!craft.rowCount) {
        await client.query("ROLLBACK");
        return res.status(404).json({ success: false, message: "Không tìm thấy nghề truyền thống." });
      }
      const impact = await client.query(
        `SELECT
           (SELECT count(*)::int FROM nghe_nhan_nghe WHERE ma_nghe=$1) AS artisans,
           (SELECT count(*)::int FROM lang_nghe_nghe WHERE ma_nghe=$1) AS villages,
           (SELECT count(*)::int FROM san_pham WHERE ma_nghe=$1) AS products,
           (SELECT count(*)::int FROM nd_van_hoa WHERE ma_nghe=$1) AS stories,
           (SELECT count(*)::int FROM hoat_dong_trai_nghiem WHERE ma_nghe=$1) AS experiences`,
        [req.params.id]
      );
      const counts = impact.rows[0];
      const linked = Object.values(counts).some((count) => Number(count) > 0);
      if (linked && String(req.query.confirm || "").toLowerCase() !== "true") {
        await client.query("ROLLBACK");
        return res.status(409).json({
          success: false,
          message: "Nghề đang được liên kết. Việc xóa có thể ảnh hưởng hồ sơ nghệ nhân và nội dung liên quan.",
          data: counts,
        });
      }
      await client.query("DELETE FROM nghe_truyen_thong WHERE ma_nghe=$1", [req.params.id]);
      await client.query("COMMIT");
      return res.status(200).json({ success: true, message: "Đã xóa nghề truyền thống." });
    } catch (error) {
      await client.query("ROLLBACK");
      return next(error);
    } finally {
      client.release();
    }
  },

  async listVillages(_req, res, next) {
    try {
      await ensureManagementFields();
      const { rows } = await pool.query(
        `SELECT ln.ma_ln AS id,
                'LN' || lpad(ln.ma_ln::text, 3, '0') AS code,
                ln.ten_ln AS name,
                coalesce(ln.dia_chi_ln, '') AS address,
                coalesce(ln.xa_phuong, '') AS commune,
                coalesce(ln.quan_huyen, '') AS district,
                ln.tinh_thanh_pho AS province,
                coalesce(ln.gioi_thieu_ln, '') AS description,
                coalesce(ln.lich_su_ln, '') AS history,
                coalesce(ln.hoat_dong_san_xuat, '') AS activities,
                coalesce(ln.gia_tri_van_hoa, '') AS cultural_value,
                coalesce(ln.thong_tin_tham_quan, '') AS visitor_info,
                coalesce(ln.anh_dai_dien, '') AS image,
                coalesce(ln.video_url, '') AS video,
                coalesce(
                  array_agg(DISTINCT nt.ma_nghe) FILTER (WHERE nt.ma_nghe IS NOT NULL),
                  ARRAY[]::bigint[]
                ) AS craft_ids,
                coalesce(string_agg(DISTINCT nt.ten_nghe, ', ' ORDER BY nt.ten_nghe), '') AS crafts
         FROM lang_nghe ln
         LEFT JOIN lang_nghe_nghe lnn ON lnn.ma_ln = ln.ma_ln
         LEFT JOIN nghe_truyen_thong nt ON nt.ma_nghe = lnn.ma_nghe
         GROUP BY ln.ma_ln
         ORDER BY ln.ma_ln DESC`
      );
      return res.status(200).json({ success: true, data: rows });
    } catch (error) {
      return next(error);
    }
  },

  async createVillage(req, res, next) {
    const name = String(req.body?.name || "").trim();
    const province = String(req.body?.province || "").trim();
    if (!name || name.length > 150 || !province) {
      return res.status(400).json({ success: false, message: "Tên làng nghề và tỉnh/thành phố là bắt buộc." });
    }
    const client = await pool.connect();
    let uploadedAssets = {};
    let transactionStarted = false;
    let committed = false;
    try {
      await client.query("BEGIN");
      transactionStarted = true;
      await ensureManagementFields(client);
      const duplicate = await client.query(
        "SELECT ma_ln FROM lang_nghe WHERE lower(ten_ln)=lower($1) AND lower(tinh_thanh_pho)=lower($2)",
        [name, province]
      );
      if (duplicate.rowCount) {
        await client.query("ROLLBACK");
        transactionStarted = false;
        return res.status(409).json({ success: false, message: "Làng nghề đã tồn tại tại địa phương này." });
      }
      const craftSelection = await resolveVillageCraftIds(client, req.body || {});
      if (craftSelection.error || craftSelection.missing.length) {
        await client.query("ROLLBACK");
        transactionStarted = false;
        const message = craftSelection.error
          || `Không tìm thấy nghề trong danh mục: ${craftSelection.missing.join(", ")}. Vui lòng nhập đúng tên nghề đã có.`;
        return res.status(400).json({ success: false, message });
      }
      uploadedAssets = await uploadAdminContentFiles(req.files, "nghenhan/lang-nghe");
      const inserted = await client.query(
        `INSERT INTO lang_nghe
           (ten_ln, dia_chi_ln, xa_phuong, quan_huyen, tinh_thanh_pho, lich_su_ln, gioi_thieu_ln,
            hoat_dong_san_xuat, gia_tri_van_hoa, thong_tin_tham_quan, anh_dai_dien, video_url)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
         RETURNING ma_ln AS id, ten_ln AS name`,
        [name, req.body.address || null, req.body.commune || null, req.body.district || null,
         province, req.body.history || null, req.body.description || null,
         req.body.activities || null, req.body.cultural_value || null, req.body.visitor_info || null,
         uploadedAssets.image?.url || req.body.image || null,
         uploadedAssets.video?.url || req.body.video || null]
      );
      for (const craftId of craftSelection.ids) {
        if (validId(craftId)) {
          await client.query(
            "INSERT INTO lang_nghe_nghe (ma_ln, ma_nghe) VALUES ($1,$2) ON CONFLICT DO NOTHING",
            [inserted.rows[0].id, craftId]
          );
        }
      }
      await client.query("COMMIT");
      transactionStarted = false;
      committed = true;
      return res.status(201).json({ success: true, message: "Đã thêm làng nghề.", data: inserted.rows[0] });
    } catch (error) {
      if (transactionStarted) await client.query("ROLLBACK");
      if (!committed) await removeNewCloudinaryAssets(uploadedAssets);
      return next(error);
    } finally {
      client.release();
    }
  },

  async updateVillage(req, res, next) {
    if (!validId(req.params.id)) return res.status(400).json({ success: false, message: "Mã làng nghề không hợp lệ." });
    const name = String(req.body?.name || "").trim();
    const province = String(req.body?.province || "").trim();
    if (!name || name.length > 150 || !province) {
      return res.status(400).json({ success: false, message: "Tên làng nghề và tỉnh/thành phố là bắt buộc." });
    }
    const client = await pool.connect();
    let uploadedAssets = {};
    let transactionStarted = false;
    let committed = false;
    try {
      await client.query("BEGIN");
      transactionStarted = true;
      await ensureManagementFields(client);
      const duplicate = await client.query(
        "SELECT ma_ln FROM lang_nghe WHERE lower(ten_ln)=lower($1) AND lower(tinh_thanh_pho)=lower($2) AND ma_ln<>$3",
        [name, province, req.params.id]
      );
      if (duplicate.rowCount) {
        await client.query("ROLLBACK");
        transactionStarted = false;
        return res.status(409).json({ success: false, message: "Làng nghề đã tồn tại tại địa phương này." });
      }
      const craftSelection = await resolveVillageCraftIds(client, req.body || {});
      if (craftSelection.error || craftSelection.missing.length) {
        await client.query("ROLLBACK");
        transactionStarted = false;
        const message = craftSelection.error
          || `Không tìm thấy nghề trong danh mục: ${craftSelection.missing.join(", ")}. Vui lòng nhập đúng tên nghề đã có.`;
        return res.status(400).json({ success: false, message });
      }
      uploadedAssets = await uploadAdminContentFiles(req.files, "nghenhan/lang-nghe");
      const updated = await client.query(
        `UPDATE lang_nghe SET
           ten_ln=$1, dia_chi_ln=$2, xa_phuong=$3, quan_huyen=$4,
           tinh_thanh_pho=$5, lich_su_ln=$6, gioi_thieu_ln=$7,
           hoat_dong_san_xuat=$8, gia_tri_van_hoa=$9, thong_tin_tham_quan=$10,
           anh_dai_dien=$11, video_url=$12
         WHERE ma_ln=$13
         RETURNING ma_ln AS id, ten_ln AS name`,
        [name, req.body.address || null, req.body.commune || null, req.body.district || null,
         province, req.body.history || null, req.body.description || null,
         req.body.activities || null, req.body.cultural_value || null, req.body.visitor_info || null,
         uploadedAssets.image?.url || req.body.image || null,
         uploadedAssets.video?.url || req.body.video || null, req.params.id]
      );
      if (!updated.rowCount) {
        await client.query("ROLLBACK");
        transactionStarted = false;
        await removeNewCloudinaryAssets(uploadedAssets);
        return res.status(404).json({ success: false, message: "Không tìm thấy làng nghề." });
      }
      await client.query("DELETE FROM lang_nghe_nghe WHERE ma_ln=$1", [req.params.id]);
      for (const craftId of craftSelection.ids) {
        if (validId(craftId)) {
          await client.query(
            "INSERT INTO lang_nghe_nghe (ma_ln, ma_nghe) VALUES ($1,$2) ON CONFLICT DO NOTHING",
            [req.params.id, craftId]
          );
        }
      }
      await client.query("COMMIT");
      transactionStarted = false;
      committed = true;
      return res.status(200).json({ success: true, message: "Đã cập nhật làng nghề.", data: updated.rows[0] });
    } catch (error) {
      if (transactionStarted) await client.query("ROLLBACK");
      if (!committed) await removeNewCloudinaryAssets(uploadedAssets);
      return next(error);
    } finally {
      client.release();
    }
  },

  async deleteVillage(req, res, next) {
    if (!validId(req.params.id)) return res.status(400).json({ success: false, message: "Mã làng nghề không hợp lệ." });
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const village = await client.query("SELECT ma_ln, ten_ln FROM lang_nghe WHERE ma_ln=$1 FOR UPDATE", [req.params.id]);
      if (!village.rowCount) {
        await client.query("ROLLBACK");
        return res.status(404).json({ success: false, message: "Không tìm thấy làng nghề." });
      }
      const impact = await client.query(
        `SELECT
           (SELECT count(*)::int FROM nghe_nhan_lang_nghe WHERE ma_ln=$1) AS artisans,
           (SELECT count(*)::int FROM lang_nghe_nghe WHERE ma_ln=$1) AS crafts,
           (SELECT count(*)::int FROM hoat_dong_trai_nghiem WHERE ma_ln=$1) AS experiences`,
        [req.params.id]
      );
      const linked = Object.values(impact.rows[0]).some((count) => Number(count) > 0);
      if (linked && String(req.query.confirm || "").toLowerCase() !== "true") {
        await client.query("ROLLBACK");
        return res.status(409).json({
          success: false,
          message: "Làng nghề đang được liên kết. Việc xóa có thể ảnh hưởng nghệ nhân và hoạt động liên quan.",
          data: impact.rows[0],
        });
      }
      await client.query("DELETE FROM lang_nghe WHERE ma_ln=$1", [req.params.id]);
      await client.query("COMMIT");
      return res.status(200).json({ success: true, message: "Đã xóa làng nghề." });
    } catch (error) {
      await client.query("ROLLBACK");
      return next(error);
    } finally {
      client.release();
    }
  },

  async listCraftRequests(_req, res, next) {
    try {
      await ensureCraftRequestSchema(pool);
      const { rows } = await pool.query(
        `SELECT cr.ma_de_nghi AS id, cr.ten_nghe AS name, cr.danh_muc_nghe AS category,
                cr.mo_ta AS description, cr.lich_su_nguon_goc AS origin, cr.gia_tri_van_hoa AS cultural_value,
                cr.quy_trinh_san_xuat AS production_process, cr.dac_trung_nghe AS characteristics,
                cr.anh_dai_dien AS image, cr.nam_bat_dau AS start_year,
                cr.qua_trinh_lam_nghe AS career_journey,
                cr.trang_thai AS status, cr.ly_do_tu_choi AS rejection_reason, cr.ngay_tao AS created_at,
                tk.ho_ten AS artisan
         FROM de_nghi_nghe cr
         JOIN tai_khoan tk ON tk.ma_tk=cr.ma_nn
         ORDER BY
           CASE cr.trang_thai WHEN 'cho_duyet' THEN 0 ELSE 1 END,
           cr.ngay_tao DESC`
      );
      return res.status(200).json({ success: true, data: rows });
    } catch (error) {
      return next(error);
    }
  },

  async reviewCraftRequest(req, res, next) {
    if (!validId(req.params.id)) return res.status(400).json({ success: false, message: "Mã đề nghị không hợp lệ." });
    const status = req.body?.status;
    if (!["da_duyet", "tu_choi"].includes(status)) {
      return res.status(400).json({ success: false, message: "Trạng thái xử lý không hợp lệ." });
    }
    const reason = String(req.body?.reason || "").trim();
    if (status === "tu_choi" && !reason) {
      return res.status(400).json({ success: false, message: "Vui lòng nhập lý do từ chối." });
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await ensureManagementFields(client);
      await ensureCraftRequestSchema(client);
      const requestResult = await client.query(
        `SELECT ma_de_nghi, ma_nn AS artisan_id, ten_nghe AS craft_name,
                danh_muc_nghe AS category, mo_ta AS description,
                lich_su_nguon_goc AS origin_history, gia_tri_van_hoa AS cultural_value,
                quy_trinh_san_xuat AS production_process, dac_trung_nghe AS characteristics,
                anh_dai_dien AS image_url, nam_bat_dau AS start_year,
                qua_trinh_lam_nghe AS career_journey, trang_thai AS status
         FROM de_nghi_nghe WHERE ma_de_nghi=$1 FOR UPDATE`,
        [req.params.id]
      );
      if (!requestResult.rowCount) {
        await client.query("ROLLBACK");
        return res.status(404).json({ success: false, message: "Không tìm thấy đề nghị." });
      }
      const request = requestResult.rows[0];
      if (request.status !== "cho_duyet") {
        await client.query("ROLLBACK");
        return res.status(409).json({ success: false, message: "Đề nghị này đã được xử lý." });
      }
      let craftId = null;
      if (status === "da_duyet") {
        const existing = await client.query(
          "SELECT ma_nghe FROM nghe_truyen_thong WHERE lower(ten_nghe)=lower($1)",
          [request.craft_name]
        );
        if (existing.rowCount) {
          craftId = existing.rows[0].ma_nghe;
        } else {
          const inserted = await client.query(
            `INSERT INTO nghe_truyen_thong
               (ten_nghe, danh_muc_nghe, mo_ta, nguon_goc, quy_trinh_thuc_hien,
                gia_tri_van_hoa, dac_trung_nghe, anh_dai_dien, trang_thai_hoat_dong)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'hoat_dong')
             RETURNING ma_nghe`,
            [request.craft_name, request.category, request.description, request.origin_history,
             request.production_process, request.cultural_value, request.characteristics,
             request.image_url]
          );
          craftId = inserted.rows[0].ma_nghe;
        }
      }
      await client.query(
        `UPDATE de_nghi_nghe SET trang_thai=$1, ly_do_tu_choi=$2, ma_quan_tri_xu_ly=$3,
           ngay_xu_ly=now(), ngay_cap_nhat=now()
         WHERE ma_de_nghi=$4`,
        [status, status === "tu_choi" ? reason : null, req.user.id, req.params.id]
      );
      await createNotification(client, {
        recipientRole: "nghe_nhan",
        recipientId: request.artisan_id,
        type: "craft_request_review",
        title: status === "da_duyet" ? "Đề nghị nghề đã được duyệt" : "Đề nghị nghề bị từ chối",
        message: status === "da_duyet"
          ? `Nghề “${request.craft_name}” đã được bổ sung vào danh mục.`
          : `Nghề “${request.craft_name}” bị từ chối. Lý do: ${reason}`,
        href: "/artisan-crafts",
        entityId: craftId || req.params.id,
      });
      await client.query("COMMIT");
      return res.status(200).json({
        success: true,
        message: status === "da_duyet" ? "Đã phê duyệt và bổ sung nghề." : "Đã từ chối đề nghị.",
      });
    } catch (error) {
      await client.query("ROLLBACK");
      return next(error);
    } finally {
      client.release();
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

  async listMedia(_req, res, next) {
    try {
      const { rows } = await pool.query(
        `SELECT pt.ma_pt AS id,
                pt.loai_tu_lieu AS type,
                pt.duong_dan_tep AS url,
                pt.chu_thich AS caption,
                pt.ngay_tai_len AS uploaded_at,
                pt.trang_thai_hien_thi AS visible,
                tk.vai_tro AS uploader_role,
                tk.ho_ten AS uploader,
                coalesce(
                  sp.ten_sp,
                  nd.tieu_de,
                  hd.ten_hd,
                  CASE WHEN tk.ma_pt_anh_dai_dien = pt.ma_pt THEN 'Ảnh đại diện' END,
                  CASE WHEN pt.ma_nn IS NOT NULL THEN 'Hồ sơ nghệ nhân' END,
                  'Thư viện cá nhân'
                ) AS related_content
         FROM da_phuong_tien pt
         JOIN tai_khoan tk ON tk.ma_tk = pt.ma_tk_tai_len
         LEFT JOIN san_pham sp ON sp.ma_sp = pt.ma_sp
         LEFT JOIN nd_van_hoa nd ON nd.ma_nd = pt.ma_nd
         LEFT JOIN hoat_dong_trai_nghiem hd ON hd.ma_hd = pt.ma_hd
         WHERE tk.vai_tro IN ('nghe_nhan', 'du_khach')
           AND pt.loai_tu_lieu IN ('hinh_anh', 'video')
         ORDER BY pt.ngay_tai_len DESC, pt.ma_pt DESC`
      );
      return res.status(200).json({ success: true, data: rows });
    } catch (error) {
      return next(error);
    }
  },

  async updateMediaVisibility(req, res, next) {
    if (!validId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Mã tư liệu không hợp lệ." });
    }
    if (typeof req.body?.visible !== "boolean") {
      return res.status(400).json({ success: false, message: "Trạng thái hiển thị không hợp lệ." });
    }

    try {
      const { rows } = await pool.query(
        `UPDATE da_phuong_tien pt
         SET trang_thai_hien_thi = $1
         FROM tai_khoan tk
         WHERE pt.ma_pt = $2
           AND tk.ma_tk = pt.ma_tk_tai_len
           AND tk.vai_tro IN ('nghe_nhan', 'du_khach')
           AND pt.loai_tu_lieu IN ('hinh_anh', 'video')
         RETURNING pt.ma_pt AS id, pt.trang_thai_hien_thi AS visible`,
        [req.body.visible, req.params.id]
      );
      if (!rows.length) {
        return res.status(404).json({ success: false, message: "Không tìm thấy tư liệu hình ảnh hoặc video." });
      }
      return res.status(200).json({ success: true, data: rows[0] });
    } catch (error) {
      return next(error);
    }
  },

  async deleteMedia(req, res, next) {
    if (!validId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Mã tư liệu không hợp lệ." });
    }

    try {
      const { rows } = await pool.query(
        `DELETE FROM da_phuong_tien pt
         USING tai_khoan tk
         WHERE pt.ma_pt = $1
           AND tk.ma_tk = pt.ma_tk_tai_len
           AND tk.vai_tro IN ('nghe_nhan', 'du_khach')
           AND pt.loai_tu_lieu IN ('hinh_anh', 'video')
         RETURNING pt.cloudinary_public_id, pt.cloudinary_resource_type`,
        [req.params.id]
      );
      if (!rows.length) {
        return res.status(404).json({ success: false, message: "Không tìm thấy tư liệu hình ảnh hoặc video." });
      }

      const media = rows[0];
      if (media.cloudinary_public_id) {
        await cloudinary.uploader.destroy(media.cloudinary_public_id, {
          resource_type: media.cloudinary_resource_type || "image",
        });
      }
      return res.status(200).json({ success: true, message: "Đã xóa tư liệu." });
    } catch (error) {
      return next(error);
    }
  },
};

module.exports = adminContentController;
