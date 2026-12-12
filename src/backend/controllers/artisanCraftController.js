const pool = require("../config/database");
const { ensureCraftRequestSchema } = require("../utils/craftRequestSchema");

async function usesLegacySchema(queryable = pool) {
  const { rows } = await queryable.query(
    "SELECT to_regclass('public.accounts') AS accounts, to_regclass('public.tai_khoan') AS tai_khoan"
  );
  return Boolean(rows[0]?.accounts && !rows[0]?.tai_khoan);
}

async function ensureArtisanCraftFields(queryable = pool) {
  const isLegacySchema = await usesLegacySchema(queryable);
  if (isLegacySchema) {
    await queryable.query(
      `ALTER TABLE artisan_crafts
       ADD COLUMN IF NOT EXISTS craft_journey TEXT,
       ADD COLUMN IF NOT EXISTS craft_description TEXT,
       ADD COLUMN IF NOT EXISTS origin_process TEXT,
       ADD COLUMN IF NOT EXISTS cultural_value TEXT`
    );
  } else {
    await queryable.query(
      `ALTER TABLE nghe_nhan_nghe
       ADD COLUMN IF NOT EXISTS qua_trinh_lam_nghe TEXT,
       ADD COLUMN IF NOT EXISTS mo_ta_nghe TEXT,
       ADD COLUMN IF NOT EXISTS nguon_goc_quy_trinh TEXT,
       ADD COLUMN IF NOT EXISTS gia_tri_van_hoa TEXT`
    );
    await queryable.query(
      `ALTER TABLE nghe_truyen_thong
       ADD COLUMN IF NOT EXISTS danh_muc_nghe VARCHAR(150),
       ADD COLUMN IF NOT EXISTS dac_trung_nghe TEXT,
       ADD COLUMN IF NOT EXISTS video_url VARCHAR(500)`
    );
  }
  return isLegacySchema;
}

const artisanCraftController = {
  async getAll(req, res, next) {
    try {
      const isLegacySchema = await ensureArtisanCraftFields();
      const result = isLegacySchema
        ? await pool.query(
          `SELECT tc.craft_id AS id, tc.craft_name AS name, NULL::text AS category,
                  tc.description, tc.origin, tc.production_process AS technique,
                  tc.cultural_value, NULL::text AS characteristics,
                  tc.avatar_url AS image, NULL::text AS video,
                  tc.activity_status AS status,
                  (ac.artisan_id IS NOT NULL) AS selected,
                  coalesce((
                    SELECT string_agg(DISTINCT cv.craft_village_name, ', ')
                    FROM craft_village_crafts cvc
                    JOIN craft_villages cv ON cv.craft_village_id = cvc.craft_village_id
                    WHERE cvc.craft_id = tc.craft_id
                  ), '') AS villages,
                  coalesce((
                    SELECT string_agg(DISTINCT cv.location, ', ')
                    FROM craft_village_crafts cvc
                    JOIN craft_villages cv ON cv.craft_village_id = cvc.craft_village_id
                    WHERE cvc.craft_id = tc.craft_id AND cv.location IS NOT NULL
                  ), '') AS location,
                  (
                    SELECT count(*)::int
                    FROM experience_activities ea
                    WHERE ea.artisan_id = $1 AND ea.craft_id = tc.craft_id
                  ) AS activity_count
           FROM traditional_crafts tc
           LEFT JOIN artisan_crafts ac
             ON ac.craft_id = tc.craft_id AND ac.artisan_id = $1
           ORDER BY selected DESC, tc.craft_name`,
          [req.user.id]
        )
        : await pool.query(
          `SELECT nt.ma_nghe AS id, nt.ten_nghe AS name, coalesce(nt.danh_muc_nghe, '') AS category,
                  nt.mo_ta AS description, nt.nguon_goc AS origin,
                  nt.quy_trinh_thuc_hien AS technique, nt.gia_tri_van_hoa AS cultural_value,
                  nt.dac_trung_nghe AS characteristics,
                  nt.anh_dai_dien AS image, nt.video_url AS video,
                  nt.trang_thai_hoat_dong AS status,
                  (nnn.ma_nn IS NOT NULL) AS selected,
                  coalesce((
                    SELECT string_agg(DISTINCT ln.ten_ln, ', ')
                    FROM lang_nghe_nghe lnn
                    JOIN lang_nghe ln ON ln.ma_ln = lnn.ma_ln
                    WHERE lnn.ma_nghe = nt.ma_nghe
                  ), '') AS villages,
                  coalesce((
                    SELECT string_agg(
                      DISTINCT concat_ws(', ', nullif(ln.dia_chi_ln, ''), nullif(ln.tinh_thanh_pho, '')),
                      '; '
                    )
                    FROM lang_nghe_nghe lnn
                    JOIN lang_nghe ln ON ln.ma_ln = lnn.ma_ln
                    WHERE lnn.ma_nghe = nt.ma_nghe
                  ), '') AS location,
                  (
                    SELECT count(*)::int
                    FROM hoat_dong_trai_nghiem hd
                    WHERE hd.ma_nn = $1 AND hd.ma_nghe = nt.ma_nghe
                  ) AS activity_count
           FROM nghe_truyen_thong nt
           LEFT JOIN nghe_nhan_nghe nnn
             ON nnn.ma_nghe = nt.ma_nghe AND nnn.ma_nn = $1
           WHERE nt.trang_thai_hoat_dong = 'hoat_dong' OR nnn.ma_nn IS NOT NULL
           ORDER BY selected DESC, nt.ten_nghe`,
          [req.user.id]
        );

      return res.status(200).json({ success: true, data: result.rows });
    } catch (error) {
      return next(error);
    }
  },

  async createCustom(req, res, next) {
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    const category = typeof req.body.category === "string" ? req.body.category.trim() : "";
    const careerJourney = typeof req.body.careerJourney === "string" ? req.body.careerJourney.trim() : "";
    const description = typeof req.body.description === "string" ? req.body.description.trim() : "";
    const originHistory = typeof req.body.originHistory === "string"
      ? req.body.originHistory.trim()
      : typeof req.body.originProcess === "string" ? req.body.originProcess.trim() : "";
    const culturalValue = typeof req.body.culturalValue === "string" ? req.body.culturalValue.trim() : "";
    const productionProcess = typeof req.body.productionProcess === "string"
      ? req.body.productionProcess.trim()
      : typeof req.body.originProcess === "string" ? req.body.originProcess.trim() : "";
    const characteristics = typeof req.body.characteristics === "string" ? req.body.characteristics.trim() : "";
    const imageUrl = typeof req.body.imageUrl === "string" ? req.body.imageUrl.trim() : "";
    const rawStartYear = req.body.startYear;
    const startYear = rawStartYear === "" || rawStartYear === undefined || rawStartYear === null
      ? null
      : Number(rawStartYear);

    if (!name || name.length > 150) {
      return res.status(400).json({ success: false, message: "Tên nghề phải có từ 1 đến 150 ký tự." });
    }
    if (!category || category.length > 150) {
      return res.status(400).json({ success: false, message: "Vui lòng chọn lĩnh vực của nghề." });
    }
    if (startYear !== null && (!Number.isInteger(startYear) || startYear < 1900 || startYear > 2100)) {
      return res.status(400).json({ success: false, message: "Năm bắt đầu phải từ 1900 đến 2100." });
    }
    if ([careerJourney, description, originHistory, culturalValue, productionProcess, characteristics].some((value) => value.length > 10000)) {
      return res.status(400).json({ success: false, message: "Thông tin nghề không được vượt quá 10.000 ký tự." });
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await ensureCraftRequestSchema(client);
      const existing = await client.query(
        "SELECT 1 FROM nghe_truyen_thong WHERE lower(ten_nghe) = lower($1)",
        [name]
      );
      if (existing.rowCount) {
        await client.query("ROLLBACK");
        return res.status(409).json({
          success: false,
          message: "Nghề này đã có trong danh mục. Hãy lựa chọn nghề hiện có thay vì gửi đề nghị.",
        });
      }
      await client.query(
        `INSERT INTO de_nghi_nghe
           (ma_nn, ten_nghe, danh_muc_nghe, mo_ta, lich_su_nguon_goc, gia_tri_van_hoa,
            quy_trinh_san_xuat, dac_trung_nghe, anh_dai_dien, nam_bat_dau, qua_trinh_lam_nghe)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         RETURNING ma_de_nghi AS id, trang_thai AS status, ngay_tao AS created_at`,
        [req.user.id, name, category || null, description || null, originHistory || null,
         culturalValue || null, productionProcess || null, characteristics || null, imageUrl || null, startYear,
         careerJourney || null]
      );
      await client.query("COMMIT");
      return res.status(201).json({
        success: true,
        message: "Đã gửi đề nghị thêm nghề. Đề nghị đang chờ Admin xét duyệt.",
        data: { name, status: "cho_duyet" },
      });
    } catch (error) {
      await client.query("ROLLBACK");
      return next(error);
    } finally {
      client.release();
    }
  },

  async listRequests(req, res, next) {
    try {
      await ensureCraftRequestSchema(pool);
      const result = await pool.query(
        `SELECT ma_de_nghi AS id, ten_nghe AS name, danh_muc_nghe AS category, mo_ta AS description,
                lich_su_nguon_goc AS origin, gia_tri_van_hoa, quy_trinh_san_xuat AS production_process,
                dac_trung_nghe AS characteristics, anh_dai_dien AS image, nam_bat_dau AS start_year,
                qua_trinh_lam_nghe AS career_journey,
                trang_thai AS status, ly_do_tu_choi AS rejection_reason, ngay_tao AS created_at,
                ngay_xu_ly AS reviewed_at
         FROM de_nghi_nghe
         WHERE ma_nn = $1
         ORDER BY ngay_tao DESC, ma_de_nghi DESC`,
        [req.user.id]
      );
      return res.status(200).json({ success: true, data: result.rows });
    } catch (error) {
      return next(error);
    }
  },

  async select(req, res, next) {
    if (!/^[1-9]\d*$/.test(req.params.id)) {
      return res.status(400).json({ success: false, message: "Mã nghề không hợp lệ." });
    }

    const rawStartYear = req.body.startYear;
    const startYear = rawStartYear === "" || rawStartYear === undefined || rawStartYear === null
      ? null
      : Number(rawStartYear);
    if (startYear !== null && (!Number.isInteger(startYear) || startYear < 1900 || startYear > 2100)) {
      return res.status(400).json({ success: false, message: "Năm bắt đầu phải từ 1900 đến 2100." });
    }

    try {
      const isLegacySchema = await usesLegacySchema();
      const exists = isLegacySchema
        ? await pool.query("SELECT 1 FROM traditional_crafts WHERE craft_id = $1", [req.params.id])
        : await pool.query("SELECT 1 FROM nghe_truyen_thong WHERE ma_nghe = $1", [req.params.id]);

      if (!exists.rowCount) {
        return res.status(404).json({ success: false, message: "Không tìm thấy nghề truyền thống." });
      }

      if (isLegacySchema) {
        await pool.query(
          `INSERT INTO artisan_crafts (artisan_id, craft_id, start_year)
           VALUES ($1, $2, $3)
           ON CONFLICT (artisan_id, craft_id) DO UPDATE SET
             start_year = coalesce(EXCLUDED.start_year, artisan_crafts.start_year)`,
          [req.user.id, req.params.id, startYear]
        );
      } else {
        await pool.query(
          `INSERT INTO nghe_nhan_nghe (ma_nn, ma_nghe, nam_bat_dau)
           VALUES ($1, $2, $3)
           ON CONFLICT (ma_nn, ma_nghe) DO UPDATE SET
             nam_bat_dau = coalesce(EXCLUDED.nam_bat_dau, nghe_nhan_nghe.nam_bat_dau)`,
          [req.user.id, req.params.id, startYear]
        );
      }

      return res.status(200).json({
        success: true,
        message: "Đã thêm nghề vào hồ sơ của bạn.",
        data: { id: req.params.id, selected: true, start_year: startYear },
      });
    } catch (error) {
      return next(error);
    }
  },

  async remove(req, res, next) {
    if (!/^[1-9]\d*$/.test(req.params.id)) {
      return res.status(400).json({ success: false, message: "Mã nghề không hợp lệ." });
    }

    try {
      const isLegacySchema = await usesLegacySchema();
      const result = isLegacySchema
        ? await pool.query(
          "DELETE FROM artisan_crafts WHERE artisan_id = $1 AND craft_id = $2",
          [req.user.id, req.params.id]
        )
        : await pool.query(
          "DELETE FROM nghe_nhan_nghe WHERE ma_nn = $1 AND ma_nghe = $2",
          [req.user.id, req.params.id]
        );

      if (!result.rowCount) {
        return res.status(404).json({ success: false, message: "Nghề này chưa có trong hồ sơ của bạn." });
      }

      return res.status(200).json({ success: true, message: "Đã bỏ nghề khỏi hồ sơ của bạn." });
    } catch (error) {
      return next(error);
    }
  },
};

module.exports = artisanCraftController;
