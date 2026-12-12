const fs = require("fs/promises");
const path = require("path");
const pool = require("../config/database");
const { ensureCraftRequestSchema } = require("../utils/craftRequestSchema");
const cloudinary = require("../config/cloudinary");
const { createNotification } = require("../services/notificationService");

const uploadDirectory = path.resolve(__dirname, "..", "uploads", "artisans");

async function removeUploadedFile(filePath) {
  try {
    await fs.unlink(filePath);
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("Không thể xóa ảnh hồ sơ:", error);
    }
  }
}

function getCloudinaryErrorMessage(error) {
  const status = Number(error.http_code || error.status);
  const code = typeof error.code === "string" ? error.code : "";

  if (status === 401 || /invalid (api key|signature|credentials)/i.test(error.message || "")) {
    return "Cloudinary từ chối thông tin xác thực. Kiểm tra cấu hình CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY và CLOUDINARY_API_SECRET.";
  }
  if (status === 413 || /file too large|file size.*limit|payload too large/i.test(error.message || "")) {
    return "Tệp vượt quá giới hạn tải lên của Cloudinary. Hãy chọn tệp nhỏ hơn.";
  }
  if (status === 429) {
    return "Cloudinary đã giới hạn yêu cầu hoặc tài nguyên tài khoản. Hãy kiểm tra hạn mức Cloudinary.";
  }
  if (["ECONNREFUSED", "ECONNRESET", "ENOTFOUND", "ETIMEDOUT"].includes(code)) {
    return "Không kết nối được Cloudinary. Kiểm tra mạng, DNS hoặc tường lửa của máy chạy backend.";
  }
  if (status) return `Cloudinary từ chối tệp (HTTP ${status}). Kiểm tra định dạng và giới hạn tải lên.`;
  return "Không thể tải tư liệu lên Cloudinary. Kiểm tra cấu hình dịch vụ, kết nối mạng hoặc giới hạn tệp.";
}

async function uploadMediaToCloudinary(file, folder = "nghenhan/artisan-media") {
  const config = cloudinary.config();
  if (!config.cloud_name || !config.api_key || !config.api_secret) {
    const error = new Error("Cloudinary chưa được cấu hình đầy đủ.");
    error.status = 503;
    error.publicMessage = "Dịch vụ tải tư liệu chưa được cấu hình. Hãy kiểm tra cấu hình Cloudinary trong backend.";
    throw error;
  }

  const resourceType = file.mediaType === "video"
    ? "video"
    : file.mediaType === "raw"
      ? "raw"
      : "image";
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: resourceType },
      (error, result) => {
        if (error) return reject(error);
        if (!result?.secure_url || !result?.public_id || !result?.resource_type) {
          return reject(new Error("Cloudinary không trả về thông tin tệp đã tải."));
        }
        return resolve(result);
      }
    );
    stream.end(file.buffer);
  });
}

async function removeCloudinaryMedia(media) {
  try {
    await cloudinary.uploader.destroy(media.public_id, {
      resource_type: media.resource_type || "image",
    });
  } catch (error) {
    console.error("Không thể dọn tư liệu trên Cloudinary:", error);
  }
}

async function usesLegacySchema(queryable = pool) {
  const { rows } = await queryable.query(
    "SELECT to_regclass('public.accounts') AS accounts, to_regclass('public.tai_khoan') AS tai_khoan"
  );
  return Boolean(rows[0]?.accounts && !rows[0]?.tai_khoan);
}

async function ensureLegacyProfileColumns(queryable = pool) {
  await queryable.query(
    `ALTER TABLE artisans
       ADD COLUMN IF NOT EXISTS craft_village_description TEXT,
       ADD COLUMN IF NOT EXISTS experience_description TEXT,
       ADD COLUMN IF NOT EXISTS primary_craft_id BIGINT REFERENCES traditional_crafts(craft_id) ON DELETE SET NULL`
  );
  await queryable.query(
    `UPDATE artisans ar
     SET primary_craft_id = (
       SELECT min(ac.craft_id)
       FROM artisan_crafts ac
       WHERE ac.artisan_id = ar.artisan_id
     )
     WHERE ar.primary_craft_id IS NULL`
  );
}

async function ensureCurrentProfileColumns(queryable = pool) {
  await queryable.query(
    `ALTER TABLE nghe_nhan
       ADD COLUMN IF NOT EXISTS gioi_tinh VARCHAR(10),
       ADD COLUMN IF NOT EXISTS lang_nghe_mo_ta TEXT,
       ADD COLUMN IF NOT EXISTS hoat_dong_trai_nghiem_mo_ta TEXT,
       ADD COLUMN IF NOT EXISTS ma_nghe_chinh BIGINT REFERENCES nghe_truyen_thong(ma_nghe) ON DELETE SET NULL`
  );
  await queryable.query(
    `UPDATE nghe_nhan nn
     SET ma_nghe_chinh = (
       SELECT min(nnn.ma_nghe)
       FROM nghe_nhan_nghe nnn
       WHERE nnn.ma_nn = nn.ma_nn
     )
     WHERE nn.ma_nghe_chinh IS NULL`
  );
}

function profileQuery(isLegacySchema) {
  if (isLegacySchema) {
    return `SELECT a.account_id AS ma_tk, a.full_name AS ho_ten, a.email,
                   a.phone_number AS sdt, a.avatar_url AS anh_dai_dien,
                   NULL::date AS ngay_sinh,
                   NULL::text AS gioi_tinh,
                   ar.address AS dia_chi, ar.introduction AS gioi_thieu,
                   ar.years_of_experience AS so_nam_kn,
                   ar.craft_background AS qua_trinh_lam_nghe,
                   coalesce(ar.craft_village_description, '') AS lang_nghe_mo_ta,
                   coalesce(ar.experience_description, '') AS hoat_dong_trai_nghiem_mo_ta,
                   coalesce(ar.primary_craft_id, (
                     SELECT min(ac.craft_id)
                     FROM artisan_crafts ac
                     WHERE ac.artisan_id = a.account_id
                   ))::text AS nghe_truyen_thong_id,
                   ''::text AS linh_vuc_nghe,
                   coalesce((
                     SELECT json_agg(json_build_object(
                       'id', tc.craft_id::text,
                       'name', tc.craft_name,
                       'category', ''
                     ) ORDER BY tc.craft_name)
                     FROM artisan_crafts ac
                     JOIN traditional_crafts tc ON tc.craft_id = ac.craft_id
                     WHERE ac.artisan_id = a.account_id
                   ), '[]'::json) AS nghe_truyen_thong_options,
                   coalesce((
                     SELECT string_agg(DISTINCT tc.craft_name, ', ')
                     FROM artisan_crafts ac
                     JOIN traditional_crafts tc ON tc.craft_id = ac.craft_id
                     WHERE ac.artisan_id = a.account_id
                   ), '') AS nghe_truyen_thong,
                   coalesce((
                     SELECT string_agg(DISTINCT cv.craft_village_name, ', ')
                     FROM artisan_craft_villages acv
                     JOIN craft_villages cv ON cv.craft_village_id = acv.craft_village_id
                     WHERE acv.artisan_id = a.account_id
                   ), '') AS lang_nghe,
                   coalesce((
                     SELECT json_agg(json_build_object(
                       'name', ea.activity_name,
                       'venue', ea.venue,
                       'status', ea.activity_status
                     ) ORDER BY ea.activity_id)
                     FROM experience_activities ea
                     WHERE ea.artisan_id = a.account_id
                   ), '[]'::json) AS hoat_dong,
                   ar.verification_status AS trang_thai_xac_minh
            FROM accounts a
            LEFT JOIN artisans ar ON ar.artisan_id = a.account_id
            WHERE a.account_id = $1 AND lower(a.role) IN ('artisans', 'nghe_nhan')`;
  }

  return `SELECT tk.ma_tk, tk.ho_ten, tk.email, tk.sdt,
                 avatar.duong_dan_tep AS anh_dai_dien,
                 nn.ngay_sinh::text AS ngay_sinh, nn.gioi_tinh, nn.dia_chi, nn.gioi_thieu, nn.so_nam_kn,
                 nn.qua_trinh_lam_nghe, nn.lang_nghe_mo_ta,
                 nn.hoat_dong_trai_nghiem_mo_ta,
                 coalesce(nn.ma_nghe_chinh, (
                   SELECT min(nnn.ma_nghe)
                   FROM nghe_nhan_nghe nnn
                   WHERE nnn.ma_nn = tk.ma_tk
                 ))::text AS nghe_truyen_thong_id,
                 coalesce((
                   SELECT nt.danh_muc_nghe
                   FROM nghe_truyen_thong nt
                   WHERE nt.ma_nghe = coalesce(nn.ma_nghe_chinh, (
                     SELECT min(nnn.ma_nghe)
                     FROM nghe_nhan_nghe nnn
                     WHERE nnn.ma_nn = tk.ma_tk
                   ))
                 ), '') AS linh_vuc_nghe,
                 coalesce((
                   SELECT json_agg(json_build_object(
                     'id', craft_option.ma_nghe::text,
                     'name', craft_option.ten_nghe,
                     'category', coalesce(craft_option.danh_muc_nghe, '')
                   ) ORDER BY craft_option.is_selected DESC, craft_option.ten_nghe)
                   FROM (
                     SELECT nt.ma_nghe, nt.ten_nghe, nt.danh_muc_nghe,
                            bool_or(eligible.is_selected) AS is_selected
                     FROM nghe_truyen_thong nt
                     JOIN (
                       SELECT nnn.ma_nghe, true AS is_selected
                       FROM nghe_nhan_nghe nnn
                       WHERE nnn.ma_nn = tk.ma_tk
                       UNION
                       SELECT approved.ma_nghe, false AS is_selected
                       FROM de_nghi_nghe dn
                       JOIN nghe_truyen_thong approved
                         ON lower(approved.ten_nghe) = lower(dn.ten_nghe)
                       WHERE dn.ma_nn = tk.ma_tk AND dn.trang_thai = 'da_duyet'
                     ) eligible ON eligible.ma_nghe = nt.ma_nghe
                     GROUP BY nt.ma_nghe, nt.ten_nghe, nt.danh_muc_nghe
                   ) craft_option
                 ), '[]'::json) AS nghe_truyen_thong_options,
                 coalesce((
                   SELECT string_agg(DISTINCT nt.ten_nghe, ', ')
                   FROM nghe_nhan_nghe nnn
                   JOIN nghe_truyen_thong nt ON nt.ma_nghe = nnn.ma_nghe
                   WHERE nnn.ma_nn = tk.ma_tk
                 ), '') AS nghe_truyen_thong,
                 coalesce((
                   SELECT string_agg(DISTINCT ln.ten_ln, ', ')
                   FROM nghe_nhan_lang_nghe nnln
                   JOIN lang_nghe ln ON ln.ma_ln = nnln.ma_ln
                   WHERE nnln.ma_nn = tk.ma_tk
                 ), '') AS lang_nghe,
                 coalesce((
                   SELECT json_agg(json_build_object(
                     'name', hd.ten_hd,
                     'venue', hd.dia_diem_to_chuc,
                     'status', hd.trang_thai_hd
                   ) ORDER BY hd.ma_hd)
                   FROM hoat_dong_trai_nghiem hd
                   WHERE hd.ma_nn = tk.ma_tk
                 ), '[]'::json) AS hoat_dong,
                 nn.trang_thai_xac_minh
          FROM tai_khoan tk
          LEFT JOIN da_phuong_tien avatar ON avatar.ma_pt = tk.ma_pt_anh_dai_dien
          LEFT JOIN nghe_nhan nn ON nn.ma_nn = tk.ma_tk
          WHERE tk.ma_tk = $1 AND tk.vai_tro = 'nghe_nhan'`;
}

const artisanProfileController = {
  async getProfile(req, res, next) {
    try {
      const isLegacySchema = await usesLegacySchema();
      if (isLegacySchema) await ensureLegacyProfileColumns();
      else {
        await ensureCraftRequestSchema(pool);
        await ensureCurrentProfileColumns();
      }
      const result = await pool.query(profileQuery(isLegacySchema), [req.user.id]);

      if (!result.rowCount) {
        return res.status(404).json({ success: false, message: "Không tìm thấy hồ sơ nghệ nhân." });
      }

      return res.status(200).json({ success: true, data: result.rows[0] });
    } catch (error) {
      return next(error);
    }
  },

  async updateProfile(req, res, next) {
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    const phone = typeof req.body.phone === "string" ? req.body.phone.trim() : "";
    const phoneDigits = phone.replace(/\D/g, "");
    const gender = typeof req.body.gender === "string" ? req.body.gender.trim() : "";
    const birthDate = typeof req.body.birthDate === "string" ? req.body.birthDate.trim() : "";
    const address = typeof req.body.address === "string" ? req.body.address.trim() : "";
    const introduction = typeof req.body.introduction === "string" ? req.body.introduction.trim() : "";
    const careerHistory = typeof req.body.careerHistory === "string" ? req.body.careerHistory.trim() : "";
    const craftVillageDescription = typeof req.body.craftVillageDescription === "string"
      ? req.body.craftVillageDescription.trim()
      : "";
    const craftVillageName = typeof req.body.craftVillageName === "string"
      ? req.body.craftVillageName.trim()
      : "";
    const craftId = req.body.craftId === undefined || req.body.craftId === null
      ? ""
      : String(req.body.craftId).trim();
    const experienceDescription = typeof req.body.experienceDescription === "string"
      ? req.body.experienceDescription.trim()
      : "";
    const years = Number(req.body.yearsOfExperience);

    if (!name || name.length > 100) {
      return res.status(400).json({ success: false, message: "Họ tên phải có từ 1 đến 100 ký tự." });
    }

    if (!["Nam", "Nữ", "Khác"].includes(gender)) {
      return res.status(400).json({ success: false, message: "Vui lòng chọn giới tính hợp lệ." });
    }

    if (craftId && (!/^[1-9]\d*$/.test(craftId) || !Number.isSafeInteger(Number(craftId)))) {
      return res.status(400).json({ success: false, message: "Vui lòng chọn nghề truyền thống hợp lệ." });
    }

    if (phone && (phoneDigits.length < 8 || phoneDigits.length > 15)) {
      return res.status(400).json({ success: false, message: "Vui lòng nhập số điện thoại hợp lệ." });
    }

    const birthDateValue = birthDate || null;
    const validBirthDate = !birthDateValue
      || (/^\d{4}-\d{2}-\d{2}$/.test(birthDateValue)
        && !Number.isNaN(Date.parse(`${birthDateValue}T00:00:00.000Z`))
        && new Date(`${birthDateValue}T00:00:00.000Z`).toISOString().slice(0, 10) === birthDateValue
        && birthDateValue < new Date().toISOString().slice(0, 10));

    if (!validBirthDate) {
      return res.status(400).json({ success: false, message: "Ngày sinh không hợp lệ hoặc nằm trong tương lai." });
    }

    const lengthLimits = [
      { label: "Địa chỉ hoạt động / đón khách", value: address, max: 255 },
      { label: "Giới thiệu bản thân", value: introduction, max: 10000 },
      { label: "Hành trình gìn giữ và truyền nghề", value: careerHistory, max: 10000 },
      { label: "Mô tả làng nghề", value: craftVillageDescription, max: 1000 },
      { label: "Tên làng nghề", value: craftVillageName, max: 150 },
      { label: "Mô tả hoạt động trải nghiệm", value: experienceDescription, max: 10000 },
    ];
    const exceededLimits = lengthLimits.filter(({ value, max }) => value.length > max);
    const exceededDetails = exceededLimits.map(
      ({ label, value, max }) => `${label} (${value.length}/${max} ký tự)`
    );

    if (exceededDetails.length) {
      return res.status(400).json({
        success: false,
        message: `Các mục sau vượt quá giới hạn độ dài: ${exceededDetails.join(", ")}.`,
      });
    }

    if (!Number.isInteger(years) || years < 0 || years > 32767) {
      return res.status(400).json({ success: false, message: "Số năm kinh nghiệm phải là số nguyên không âm." });
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const isLegacySchema = await usesLegacySchema(client);
      if (isLegacySchema) {
        await ensureLegacyProfileColumns(client);
      } else {
        await ensureCraftRequestSchema(client);
        await ensureCurrentProfileColumns(client);
      }

      const accountResult = isLegacySchema
        ? await client.query(
          `UPDATE accounts
           SET full_name = $1, phone_number = $2
           WHERE account_id = $3 AND lower(role) IN ('artisans', 'nghe_nhan')
           RETURNING account_id`,
          [name, phoneDigits || null, req.user.id]
        )
        : await client.query(
          `UPDATE tai_khoan
           SET ho_ten = $1, sdt = $2
           WHERE ma_tk = $3 AND vai_tro = 'nghe_nhan'
           RETURNING ma_tk`,
          [name, phoneDigits || null, req.user.id]
        );

      if (!accountResult.rowCount) {
        await client.query("ROLLBACK");
        return res.status(404).json({ success: false, message: "Không tìm thấy hồ sơ nghệ nhân." });
      }

      if (isLegacySchema) {
        if (craftId) {
          const eligibleCraft = await client.query(
            `SELECT 1 FROM artisan_crafts
             WHERE artisan_id = $1 AND craft_id = $2`,
            [req.user.id, craftId]
          );
          if (!eligibleCraft.rowCount) {
            await client.query("ROLLBACK");
            return res.status(400).json({
              success: false,
              message: "Chỉ có thể chọn nghề đã liên kết với hồ sơ.",
            });
          }
        }

        await client.query(
          `INSERT INTO artisans (
             artisan_id, address, introduction, years_of_experience, craft_background,
             craft_village_description, experience_description, primary_craft_id
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           ON CONFLICT (artisan_id) DO UPDATE SET
             address = EXCLUDED.address,
             introduction = EXCLUDED.introduction,
             years_of_experience = EXCLUDED.years_of_experience,
             craft_background = EXCLUDED.craft_background,
             craft_village_description = EXCLUDED.craft_village_description,
             experience_description = EXCLUDED.experience_description,
             primary_craft_id = EXCLUDED.primary_craft_id`,
          [
            req.user.id,
            address || null,
            introduction || null,
            years,
            careerHistory || null,
            craftVillageDescription || null,
            experienceDescription || null,
            craftId || null,
          ]
        );
      } else {
        if (craftId) {
          const eligibleCraft = await client.query(
            `SELECT nt.ma_nghe
             FROM nghe_truyen_thong nt
             WHERE nt.ma_nghe = $1
               AND (
                 EXISTS (
                   SELECT 1 FROM nghe_nhan_nghe nnn
                   WHERE nnn.ma_nn = $2 AND nnn.ma_nghe = nt.ma_nghe
                 )
                 OR EXISTS (
                   SELECT 1 FROM de_nghi_nghe dn
                   WHERE dn.ma_nn = $2
                     AND dn.trang_thai = 'da_duyet'
                     AND lower(dn.ten_nghe) = lower(nt.ten_nghe)
                 )
               )`,
            [craftId, req.user.id]
          );
          if (!eligibleCraft.rowCount) {
            await client.query("ROLLBACK");
            return res.status(400).json({
              success: false,
              message: "Chỉ có thể chọn nghề đã đăng ký hoặc được Admin duyệt.",
            });
          }
        }

        await client.query(
          `INSERT INTO nghe_nhan (
             ma_nn, ngay_sinh, gioi_tinh, dia_chi, gioi_thieu, so_nam_kn, qua_trinh_lam_nghe,
             lang_nghe_mo_ta, hoat_dong_trai_nghiem_mo_ta, ma_nghe_chinh
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
           ON CONFLICT (ma_nn) DO UPDATE SET
             ngay_sinh = EXCLUDED.ngay_sinh,
             gioi_tinh = EXCLUDED.gioi_tinh,
             dia_chi = EXCLUDED.dia_chi,
             gioi_thieu = EXCLUDED.gioi_thieu,
             so_nam_kn = EXCLUDED.so_nam_kn,
             qua_trinh_lam_nghe = EXCLUDED.qua_trinh_lam_nghe,
             lang_nghe_mo_ta = EXCLUDED.lang_nghe_mo_ta,
             hoat_dong_trai_nghiem_mo_ta = EXCLUDED.hoat_dong_trai_nghiem_mo_ta,
             ma_nghe_chinh = EXCLUDED.ma_nghe_chinh`,
          [
            req.user.id,
            birthDateValue,
            gender || null,
            address || null,
            introduction || null,
            years,
            careerHistory || null,
            craftVillageDescription || null,
            experienceDescription || null,
            craftId || null,
          ]
        );
        if (craftId) {
          await client.query(
            `INSERT INTO nghe_nhan_nghe (ma_nn, ma_nghe)
             VALUES ($1, $2)
             ON CONFLICT (ma_nn, ma_nghe) DO NOTHING`,
            [req.user.id, craftId]
          );
        }
      }

      if (isLegacySchema) {
        if (craftVillageName) {
          await client.query(
            `INSERT INTO craft_villages (craft_village_name, location)
             VALUES ($1, $2)
             ON CONFLICT (craft_village_name) DO UPDATE SET
               location = coalesce(EXCLUDED.location, craft_villages.location)
             RETURNING craft_village_id`,
            [craftVillageName, address || null]
          ).then(async ({ rows }) => {
            if (rows[0]?.craft_village_id) {
              await client.query(
                `INSERT INTO artisan_craft_villages (artisan_id, craft_village_id)
                 VALUES ($1, $2)
                 ON CONFLICT (artisan_id, craft_village_id) DO NOTHING`,
                [req.user.id, rows[0].craft_village_id]
              );
            }
          });
        }
      } else {
        let villageId = null;

        if (craftVillageName) {
          const province = (address || "Chưa cập nhật").slice(0, 100);
          const villageResult = await client.query(
            `INSERT INTO lang_nghe (ten_ln, dia_chi_ln, tinh_thanh_pho)
             VALUES ($1, $2, $3)
             ON CONFLICT (ten_ln, tinh_thanh_pho) DO UPDATE SET
               dia_chi_ln = coalesce(EXCLUDED.dia_chi_ln, lang_nghe.dia_chi_ln)
             RETURNING ma_ln`,
            [craftVillageName, address || null, province]
          );
          villageId = villageResult.rows[0]?.ma_ln || null;
          if (villageId) {
            await client.query(
              `INSERT INTO nghe_nhan_lang_nghe (ma_nn, ma_ln)
               VALUES ($1, $2)
               ON CONFLICT (ma_nn, ma_ln) DO NOTHING`,
              [req.user.id, villageId]
            );
          }
        }

        if (villageId && craftId) {
          await client.query(
            `INSERT INTO lang_nghe_nghe (ma_ln, ma_nghe)
             VALUES ($1, $2)
             ON CONFLICT (ma_ln, ma_nghe) DO NOTHING`,
            [villageId, craftId]
          );
        }
      }

      await client.query("COMMIT");
      return artisanProfileController.getProfile(req, res, next);
    } catch (error) {
      await client.query("ROLLBACK");
      return next(error);
    } finally {
      client.release();
    }
  },

  async uploadAvatar(req, res, next) {
    if (!req.file) {
      return res.status(400).json({ success: false, message: "Vui lòng chọn ảnh đại diện." });
    }

    let uploadedFile;
    let client;
    let transactionStarted = false;
    try {
      try {
        uploadedFile = await uploadMediaToCloudinary(req.file, "nghenhan/artisan-avatars");
      } catch (error) {
        console.error("Cloudinary không tải được ảnh đại diện nghệ nhân:", error);
        error.status = error.status || 502;
        error.publicMessage = error.publicMessage || getCloudinaryErrorMessage(error);
        throw error;
      }

      const isLegacySchema = await usesLegacySchema();
      let avatarUrl;
      if (isLegacySchema) {
        const result = await pool.query(
          `UPDATE accounts
           SET avatar_url = $1
           WHERE account_id = $2 AND lower(role) IN ('artisans', 'nghe_nhan')
           RETURNING avatar_url AS anh_dai_dien`,
          [uploadedFile.secure_url, req.user.id]
        );

        if (!result.rowCount) {
          await removeCloudinaryMedia(uploadedFile);
          uploadedFile = null;
          return res.status(404).json({ success: false, message: "Không tìm thấy hồ sơ nghệ nhân." });
        }

        avatarUrl = result.rows[0].anh_dai_dien;
      } else {
        client = await pool.connect();
        await client.query("BEGIN");
        transactionStarted = true;

        const mediaResult = await client.query(
          `INSERT INTO da_phuong_tien
             (ma_tk_tai_len, loai_tu_lieu, duong_dan_tep, chu_thich,
              cloudinary_public_id, cloudinary_resource_type)
           VALUES ($1, 'hinh_anh', $2, 'Ảnh đại diện', $3, $4)
           RETURNING ma_pt, duong_dan_tep`,
          [req.user.id, uploadedFile.secure_url, uploadedFile.public_id, uploadedFile.resource_type]
        );
        const accountResult = await client.query(
          `UPDATE tai_khoan
           SET ma_pt_anh_dai_dien = $1
           WHERE ma_tk = $2 AND vai_tro = 'nghe_nhan'
           RETURNING ma_tk`,
          [mediaResult.rows[0].ma_pt, req.user.id]
        );

        if (!accountResult.rowCount) {
          await client.query("ROLLBACK");
          transactionStarted = false;
          await removeCloudinaryMedia(uploadedFile);
          uploadedFile = null;
          return res.status(404).json({ success: false, message: "Không tìm thấy hồ sơ nghệ nhân." });
        }

        await client.query("COMMIT");
        transactionStarted = false;
        avatarUrl = mediaResult.rows[0].duong_dan_tep;
      }

      return res.status(200).json({
        success: true,
        message: "Đã cập nhật ảnh đại diện.",
        data: { avatarUrl },
      });
    } catch (error) {
      if (transactionStarted && client) {
        await client.query("ROLLBACK").catch((rollbackError) => {
          console.error("Không thể hoàn tác cập nhật ảnh đại diện:", rollbackError);
        });
      }
      if (uploadedFile?.public_id) await removeCloudinaryMedia(uploadedFile);
      return next(error);
    } finally {
      if (client) client.release();
    }
  },

  async getImages(req, res, next) {
    try {
      const isLegacySchema = await usesLegacySchema();
      const result = isLegacySchema
        ? await pool.query(
          `SELECT media_id AS ma_pt, file_url AS url, caption, uploaded_at
           FROM media_files
           WHERE uploaded_by_account_id = $1 AND media_type = 'hinh_anh'
           ORDER BY uploaded_at DESC, media_id DESC`,
          [req.user.id]
        )
        : await pool.query(
          `SELECT ma_pt, duong_dan_tep AS url, chu_thich AS caption,
                  ngay_tai_len AS uploaded_at
           FROM da_phuong_tien
           WHERE ma_nn = $1 AND loai_tu_lieu = 'hinh_anh'
           ORDER BY ngay_tai_len DESC, ma_pt DESC`,
          [req.user.id]
        );

      return res.status(200).json({ success: true, data: result.rows });
    } catch (error) {
      return next(error);
    }
  },

  async getProofs(req, res, next) {
    try {
      const isLegacySchema = await usesLegacySchema();
      if (isLegacySchema) {
        const result = await pool.query(
          `SELECT media_id AS ma_pt, file_url AS url, caption,
                  media_type AS loai_minh_chung, uploaded_at
           FROM media_files
           WHERE uploaded_by_account_id = $1
             AND media_type IN ('minh_chung_file', 'minh_chung_link')
           ORDER BY uploaded_at DESC, media_id DESC`,
          [req.user.id]
        );
        return res.status(200).json({
          success: true,
          data: result.rows.map((row) => ({
            ...row,
            loai_minh_chung: row.loai_minh_chung === "minh_chung_link" ? "link" : "file",
          })),
        });
      }

      const result = await pool.query(
        `SELECT ma_pt, duong_dan_tep AS url, chu_thich AS caption,
                CASE loai_tu_lieu
                  WHEN 'minh_chung_link' THEN 'link'
                  ELSE 'file'
                END AS loai_minh_chung,
                ngay_tai_len AS uploaded_at
         FROM da_phuong_tien
         WHERE ma_nn = $1 AND loai_tu_lieu IN ('minh_chung_file', 'minh_chung_link')
         ORDER BY ngay_tai_len DESC, ma_pt DESC`,
        [req.user.id]
      );
      return res.status(200).json({ success: true, data: result.rows });
    } catch (error) {
      return next(error);
    }
  },

  async uploadProofFile(req, res, next) {
    if (!req.file) {
      return res.status(400).json({ success: false, message: "Vui lòng chọn tệp minh chứng." });
    }

    const caption = typeof req.body.caption === "string" ? req.body.caption.trim() : "";
    if (caption.length > 500) {
      return res.status(400).json({ success: false, message: "Tên minh chứng không được vượt quá 500 ký tự." });
    }

    let uploadedFile;
    try {
      uploadedFile = await uploadMediaToCloudinary(req.file, "nghenhan/artisan-proofs");
      const isLegacySchema = await usesLegacySchema();
      const proofCaption = caption || req.file.originalname.slice(0, 500);
      const result = isLegacySchema
        ? await pool.query(
          `INSERT INTO media_files (uploaded_by_account_id, media_type, file_url, caption, artisan_id)
           SELECT a.account_id, 'minh_chung_file', $2, $3, a.account_id
           FROM accounts a
           WHERE a.account_id = $1 AND lower(a.role) IN ('artisans', 'nghe_nhan')
           RETURNING media_id AS ma_pt, file_url AS url, caption,
                     'file' AS loai_minh_chung, uploaded_at`,
          [req.user.id, uploadedFile.secure_url, proofCaption]
        )
        : await pool.query(
          `INSERT INTO da_phuong_tien
             (ma_tk_tai_len, loai_tu_lieu, duong_dan_tep, chu_thich, ma_nn,
              cloudinary_public_id, cloudinary_resource_type)
           SELECT tk.ma_tk, 'minh_chung_file', $2, $3, tk.ma_tk, $4, $5
           FROM tai_khoan tk
           WHERE tk.ma_tk = $1 AND tk.vai_tro = 'nghe_nhan'
           RETURNING ma_pt, duong_dan_tep AS url, chu_thich AS caption,
                     'file' AS loai_minh_chung, ngay_tai_len AS uploaded_at`,
          [req.user.id, uploadedFile.secure_url, proofCaption, uploadedFile.public_id, uploadedFile.resource_type]
        );

      if (!result.rowCount) {
        await removeCloudinaryMedia(uploadedFile);
        return res.status(404).json({ success: false, message: "Không tìm thấy hồ sơ nghệ nhân." });
      }
      return res.status(201).json({ success: true, message: "Đã tải tệp minh chứng.", data: result.rows[0] });
    } catch (error) {
      if (uploadedFile?.public_id) await removeCloudinaryMedia(uploadedFile);
      return next(error);
    }
  },

  async addProofLink(req, res, next) {
    const url = typeof req.body.url === "string" ? req.body.url.trim() : "";
    const caption = typeof req.body.caption === "string" ? req.body.caption.trim() : "";
    let parsedUrl;
    try {
      parsedUrl = new URL(url);
      if (!["http:", "https:"].includes(parsedUrl.protocol) || url.length > 2048) throw new Error();
    } catch {
      return res.status(400).json({ success: false, message: "Liên kết minh chứng phải là địa chỉ HTTP hoặc HTTPS hợp lệ." });
    }
    if (caption.length > 500) {
      return res.status(400).json({ success: false, message: "Tên minh chứng không được vượt quá 500 ký tự." });
    }

    try {
      const isLegacySchema = await usesLegacySchema();
      const result = isLegacySchema
        ? await pool.query(
          `INSERT INTO media_files (uploaded_by_account_id, media_type, file_url, caption, artisan_id)
           SELECT a.account_id, 'minh_chung_link', $2, $3, a.account_id
           FROM accounts a
           WHERE a.account_id = $1 AND lower(a.role) IN ('artisans', 'nghe_nhan')
           RETURNING media_id AS ma_pt, file_url AS url, caption,
                     'link' AS loai_minh_chung, uploaded_at`,
          [req.user.id, parsedUrl.toString(), caption || "Liên kết minh chứng"]
        )
        : await pool.query(
          `INSERT INTO da_phuong_tien
             (ma_tk_tai_len, loai_tu_lieu, duong_dan_tep, chu_thich, ma_nn)
           SELECT tk.ma_tk, 'minh_chung_link', $2, $3, tk.ma_tk
           FROM tai_khoan tk
           WHERE tk.ma_tk = $1 AND tk.vai_tro = 'nghe_nhan'
           RETURNING ma_pt, duong_dan_tep AS url, chu_thich AS caption,
                     'link' AS loai_minh_chung, ngay_tai_len AS uploaded_at`,
          [req.user.id, parsedUrl.toString(), caption || "Liên kết minh chứng"]
        );

      if (!result.rowCount) {
        return res.status(404).json({ success: false, message: "Không tìm thấy hồ sơ nghệ nhân." });
      }
      return res.status(201).json({ success: true, message: "Đã thêm liên kết minh chứng.", data: result.rows[0] });
    } catch (error) {
      return next(error);
    }
  },

  async deleteProof(req, res, next) {
    if (!/^[1-9]\d*$/.test(req.params.id)) {
      return res.status(400).json({ success: false, message: "Mã minh chứng không hợp lệ." });
    }
    try {
      const isLegacySchema = await usesLegacySchema();
      const result = isLegacySchema
        ? await pool.query(
          `DELETE FROM media_files
           WHERE media_id = $1 AND uploaded_by_account_id = $2
             AND media_type IN ('minh_chung_file', 'minh_chung_link')
           RETURNING file_url`,
          [req.params.id, req.user.id]
        )
        : await pool.query(
          `DELETE FROM da_phuong_tien
           WHERE ma_pt = $1 AND ma_nn = $2
             AND loai_tu_lieu IN ('minh_chung_file', 'minh_chung_link')
           RETURNING duong_dan_tep, cloudinary_public_id, cloudinary_resource_type`,
          [req.params.id, req.user.id]
        );

      if (!result.rowCount) {
        return res.status(404).json({ success: false, message: "Không tìm thấy minh chứng trong hồ sơ của bạn." });
      }
      if (!isLegacySchema && result.rows[0].cloudinary_public_id) {
        await removeCloudinaryMedia({
          public_id: result.rows[0].cloudinary_public_id,
          resource_type: result.rows[0].cloudinary_resource_type,
        });
      }
      return res.status(200).json({ success: true, message: "Đã xóa minh chứng." });
    } catch (error) {
      return next(error);
    }
  },

  async getMedia(req, res, next) {
    try {
      const isLegacySchema = await usesLegacySchema();
      const result = isLegacySchema
        ? await pool.query(
          `SELECT mf.media_id AS id, mf.media_type AS type, mf.file_url AS url,
                  mf.caption, mf.uploaded_at,
                  coalesce(p.product_name, 'Thư viện nghệ nhân') AS category,
                  CASE
                    WHEN a.avatar_url = mf.file_url THEN 'avatar'
                    WHEN mf.product_id IS NOT NULL THEN 'product'
                    ELSE 'other'
                  END AS media_category
           FROM media_files mf
           LEFT JOIN products p ON p.product_id = mf.product_id
           LEFT JOIN accounts a ON a.account_id = mf.uploaded_by_account_id
           WHERE mf.uploaded_by_account_id = $1
             AND mf.media_type IN ('hinh_anh', 'video')
           ORDER BY mf.uploaded_at DESC, mf.media_id DESC`,
          [req.user.id]
        )
        : await pool.query(
          `SELECT pt.ma_pt AS id, pt.loai_tu_lieu AS type,
                  pt.duong_dan_tep AS url, pt.chu_thich AS caption,
                  pt.ngay_tai_len AS uploaded_at,
                  coalesce(sp.ten_sp, 'Thư viện nghệ nhân') AS category,
                  CASE
                    WHEN tk.ma_pt_anh_dai_dien = pt.ma_pt
                      OR pt.chu_thich = 'Ảnh đại diện'
                      THEN 'avatar'
                    WHEN pt.ma_sp IS NOT NULL THEN 'product'
                    WHEN pt.ma_nd IS NOT NULL THEN 'story'
                    ELSE 'other'
                  END AS media_category
           FROM da_phuong_tien pt
           LEFT JOIN san_pham sp ON sp.ma_sp = pt.ma_sp
           LEFT JOIN nd_van_hoa nd ON nd.ma_nd = pt.ma_nd
           LEFT JOIN tai_khoan tk ON tk.ma_tk = pt.ma_tk_tai_len
           WHERE pt.ma_tk_tai_len = $1
             AND pt.loai_tu_lieu IN ('hinh_anh', 'video')
           ORDER BY pt.ngay_tai_len DESC, pt.ma_pt DESC`,
          [req.user.id]
        );

      return res.status(200).json({ success: true, data: result.rows });
    } catch (error) {
      return next(error);
    }
  },

  async deleteMedia(req, res, next) {
    if (!/^[1-9]\d*$/.test(req.params.id)) {
      return res.status(400).json({ success: false, message: "Mã tư liệu không hợp lệ." });
    }

    try {
      const isLegacySchema = await usesLegacySchema();
      const result = isLegacySchema
        ? await pool.query(
          `DELETE FROM media_files
           WHERE media_id = $1 AND uploaded_by_account_id = $2
           RETURNING file_url AS url`,
          [req.params.id, req.user.id]
        )
        : await pool.query(
          `DELETE FROM da_phuong_tien
           WHERE ma_pt = $1 AND ma_tk_tai_len = $2
           RETURNING duong_dan_tep AS url, cloudinary_public_id, cloudinary_resource_type`,
          [req.params.id, req.user.id]
        );

      if (!result.rowCount) {
        return res.status(404).json({ success: false, message: "Không tìm thấy tư liệu của bạn." });
      }

      const media = result.rows[0];
      if (media.cloudinary_public_id) {
        await removeCloudinaryMedia({
          public_id: media.cloudinary_public_id,
          resource_type: media.cloudinary_resource_type,
        });
      } else if (media.url.startsWith("/uploads/artisans/")) {
        await removeUploadedFile(path.join(uploadDirectory, path.basename(media.url)));
      }

      return res.status(200).json({ success: true, message: "Đã xóa tư liệu khỏi thư viện." });
    } catch (error) {
      return next(error);
    }
  },

  async getReviews(req, res, next) {
    try {
      const isLegacySchema = await usesLegacySchema();
      const result = isLegacySchema
        ? await pool.query(
          `SELECT r.review_id AS id, r.rating,
                  coalesce(r.review_content, '') AS comment,
                  r.reviewed_at AS "createdAt",
                  visitor.full_name AS "visitorName",
                  visitor.avatar_url AS "visitorAvatar",
                  CASE
                    WHEN r.artisan_id IS NOT NULL THEN 'artisan'
                    WHEN r.product_id IS NOT NULL THEN 'product'
                    ELSE 'activity'
                  END AS "targetType",
                  coalesce(p.product_name, ea.activity_name, 'Hồ sơ nghệ nhân') AS subject
           FROM reviews r
           JOIN accounts visitor ON visitor.account_id = r.account_id
           LEFT JOIN products p ON p.product_id = r.product_id
           LEFT JOIN experience_activities ea ON ea.activity_id = r.activity_id
           WHERE r.moderation_status = 'da_duyet'
             AND (
               r.artisan_id = $1
               OR r.product_id IN (SELECT product_id FROM products WHERE artisan_id = $1)
               OR r.activity_id IN (SELECT activity_id FROM experience_activities WHERE artisan_id = $1)
             )
           ORDER BY r.reviewed_at DESC, r.review_id DESC`,
          [req.user.id]
        )
        : await pool.query(
          `SELECT dg.ma_dg AS id, dg.diem_danh_gia AS rating,
                  coalesce(dg.noi_dung_danh_gia, '') AS comment,
                  dg.ngay_duyet AS "createdAt",
                  visitor.ho_ten AS "visitorName",
                  (SELECT avatar.duong_dan_tep
                   FROM da_phuong_tien avatar
                   WHERE avatar.ma_pt = visitor.ma_pt_anh_dai_dien) AS "visitorAvatar",
                  CASE
                    WHEN dg.ma_nn IS NOT NULL THEN 'artisan'
                    WHEN dg.ma_sp IS NOT NULL THEN 'product'
                    ELSE 'activity'
                  END AS "targetType",
                  coalesce(sp.ten_sp, hd.ten_hd, 'Hồ sơ nghệ nhân') AS subject
           FROM danh_gia dg
           JOIN tai_khoan visitor ON visitor.ma_tk = dg.ma_tk
           LEFT JOIN san_pham sp ON sp.ma_sp = dg.ma_sp
           LEFT JOIN hoat_dong_trai_nghiem hd ON hd.ma_hd = dg.ma_hd
           WHERE dg.trang_thai_kiem_duyet = 'da_duyet'
             AND (
               dg.ma_nn = $1
               OR dg.ma_sp IN (SELECT ma_sp FROM san_pham WHERE ma_nn = $1)
               OR dg.ma_hd IN (SELECT ma_hd FROM hoat_dong_trai_nghiem WHERE ma_nn = $1)
             )
           ORDER BY dg.ngay_duyet DESC NULLS LAST, dg.ma_dg DESC`,
          [req.user.id]
        );

      return res.status(200).json({ success: true, data: result.rows });
    } catch (error) {
      return next(error);
    }
  },

  async uploadMedia(req, res, next) {
    if (!req.file) {
      return res.status(400).json({ success: false, message: "Vui lòng chọn ảnh hoặc video để tải lên." });
    }

    const caption = typeof req.body.caption === "string" ? req.body.caption.trim() : "";
    if (caption.length > 500) {
      return res.status(400).json({ success: false, message: "Chú thích không được vượt quá 500 ký tự." });
    }

    const mediaCaption = caption || req.file.originalname;
    let uploadedFile;
    try {
      try {
        uploadedFile = await uploadMediaToCloudinary(req.file);
      } catch (error) {
        console.error("Cloudinary không tải được tư liệu thư viện nghệ nhân:", error);
        error.status = error.status || 502;
        error.publicMessage = error.publicMessage || getCloudinaryErrorMessage(error);
        throw error;
      }

      const isLegacySchema = await usesLegacySchema();
      const result = isLegacySchema
        ? await pool.query(
          `INSERT INTO media_files (uploaded_by_account_id, media_type, file_url, caption, artisan_id)
           SELECT a.account_id, $2, $3, $4, a.account_id
           FROM accounts a
           WHERE a.account_id = $1 AND lower(a.role) IN ('artisans', 'nghe_nhan')
           RETURNING media_id AS id, media_type AS type, file_url AS url,
                     caption, uploaded_at`,
          [req.user.id, req.file.mediaType, uploadedFile.secure_url, mediaCaption]
        )
        : await pool.query(
          `INSERT INTO da_phuong_tien
             (ma_tk_tai_len, loai_tu_lieu, duong_dan_tep, chu_thich, ma_nn,
              cloudinary_public_id, cloudinary_resource_type)
           SELECT tk.ma_tk, $2, $3, $4, tk.ma_tk, $5, $6
           FROM tai_khoan tk
           WHERE tk.ma_tk = $1 AND tk.vai_tro = 'nghe_nhan'
           RETURNING ma_pt AS id, loai_tu_lieu AS type, duong_dan_tep AS url,
                     chu_thich AS caption, ngay_tai_len AS uploaded_at`,
          [
            req.user.id,
            req.file.mediaType,
            uploadedFile.secure_url,
            mediaCaption,
            uploadedFile.public_id,
            uploadedFile.resource_type,
          ]
        );

      if (!result.rowCount) {
        await removeCloudinaryMedia(uploadedFile);
        return res.status(404).json({ success: false, message: "Không tìm thấy hồ sơ nghệ nhân." });
      }

      return res.status(201).json({
        success: true,
        message: "Đã tải tư liệu lên thư viện.",
        data: {
          ...result.rows[0],
          category: "Thư viện nghệ nhân",
          media_category: "other",
          cloudinary_public_id: uploadedFile.public_id,
          cloudinary_resource_type: uploadedFile.resource_type,
        },
      });
    } catch (error) {
      if (uploadedFile?.public_id) await removeCloudinaryMedia(uploadedFile);
      return next(error);
    }
  },

  async uploadImage(req, res, next) {
    if (!req.file) {
      return res.status(400).json({ success: false, message: "Vui lòng chọn ảnh cần tải lên." });
    }

    const caption = typeof req.body.caption === "string" ? req.body.caption.trim() : "";
    if (caption.length > 500) {
      return res.status(400).json({ success: false, message: "Chú thích không được vượt quá 500 ký tự." });
    }
    const imageCaption = caption || req.file.originalname.slice(0, 500);

    let uploadedFile;
    try {
      try {
        uploadedFile = await uploadMediaToCloudinary(req.file);
      } catch (error) {
        console.error("Cloudinary không tải được ảnh hồ sơ nghệ nhân:", error);
        error.status = error.status || 502;
        error.publicMessage = error.publicMessage || getCloudinaryErrorMessage(error);
        throw error;
      }

      const isLegacySchema = await usesLegacySchema();
      const result = isLegacySchema
        ? await pool.query(
          `INSERT INTO media_files
             (uploaded_by_account_id, media_type, file_url, caption, artisan_id)
           SELECT a.account_id, 'hinh_anh', $2, $3, a.account_id
           FROM accounts a
           WHERE a.account_id = $1 AND lower(a.role) IN ('artisans', 'nghe_nhan')
           RETURNING media_id AS ma_pt, file_url AS url, caption, uploaded_at`,
          [req.user.id, uploadedFile.secure_url, imageCaption]
        )
        : await pool.query(
          `INSERT INTO da_phuong_tien
             (ma_tk_tai_len, loai_tu_lieu, duong_dan_tep, chu_thich, ma_nn,
              cloudinary_public_id, cloudinary_resource_type)
           SELECT tk.ma_tk, 'hinh_anh', $2, $3, tk.ma_tk, $4, $5
           FROM tai_khoan tk
           WHERE tk.ma_tk = $1 AND tk.vai_tro = 'nghe_nhan'
           RETURNING ma_pt, duong_dan_tep AS url, chu_thich AS caption,
                     ngay_tai_len AS uploaded_at`,
          [
            req.user.id,
            uploadedFile.secure_url,
            imageCaption,
            uploadedFile.public_id,
            uploadedFile.resource_type,
          ]
        );

      if (!result.rowCount) {
        await removeCloudinaryMedia(uploadedFile);
        return res.status(404).json({ success: false, message: "Không tìm thấy hồ sơ nghệ nhân." });
      }

      return res.status(201).json({
        success: true,
        message: "Đã tải ảnh lên hồ sơ.",
        data: {
          ...result.rows[0],
          cloudinary_public_id: uploadedFile.public_id,
          cloudinary_resource_type: uploadedFile.resource_type,
        },
      });
    } catch (error) {
      if (uploadedFile?.public_id) await removeCloudinaryMedia(uploadedFile);
      return next(error);
    }
  },

  async deleteImage(req, res, next) {
    if (!/^[1-9]\d*$/.test(req.params.id)) {
      return res.status(400).json({ success: false, message: "Mã ảnh không hợp lệ." });
    }

    try {
      const isLegacySchema = await usesLegacySchema();
      const result = isLegacySchema
        ? await pool.query(
          `DELETE FROM media_files
           WHERE media_id = $1 AND uploaded_by_account_id = $2 AND media_type = 'hinh_anh'
           RETURNING file_url AS duong_dan_tep`,
          [req.params.id, req.user.id]
        )
        : await pool.query(
          `DELETE FROM da_phuong_tien
           WHERE ma_pt = $1 AND ma_nn = $2 AND loai_tu_lieu = 'hinh_anh'
           RETURNING duong_dan_tep, cloudinary_public_id, cloudinary_resource_type`,
          [req.params.id, req.user.id]
        );

      if (!result.rowCount) {
        return res.status(404).json({ success: false, message: "Không tìm thấy ảnh trong hồ sơ của bạn." });
      }

      const {
        duong_dan_tep: imagePath,
        cloudinary_public_id: publicId,
        cloudinary_resource_type: resourceType,
      } = result.rows[0];
      if (publicId) {
        await removeCloudinaryMedia({ public_id: publicId, resource_type: resourceType });
      } else if (imagePath.startsWith("/uploads/artisans/")) {
        await removeUploadedFile(path.join(uploadDirectory, path.basename(imagePath)));
      }

      return res.status(200).json({ success: true, message: "Đã xóa ảnh khỏi hồ sơ." });
    } catch (error) {
      return next(error);
    }
  },

  async submitProfile(req, res, next) {
    try {
      const isLegacySchema = await usesLegacySchema();
      if (isLegacySchema) await ensureLegacyProfileColumns();
      else {
        await ensureCraftRequestSchema(pool);
        await ensureCurrentProfileColumns();
      }

      const profile = await pool.query(profileQuery(isLegacySchema), [req.user.id]);
      if (!profile.rowCount) {
        return res.status(404).json({ success: false, message: "Không tìm thấy hồ sơ nghệ nhân." });
      }

      const data = profile.rows[0];
      if (!data.ho_ten || !data.gioi_tinh || !data.nghe_truyen_thong || !data.anh_dai_dien) {
        return res.status(400).json({
          success: false,
          message: "Vui lòng điền họ tên, giới tính, nghề truyền thống và thêm ảnh đại diện trước khi gửi hồ sơ.",
        });
      }

      const mediaCount = await pool.query(
        isLegacySchema
          ? `SELECT COUNT(*)::int AS total
             FROM media_files
             WHERE uploaded_by_account_id = $1
               AND (media_type = 'hinh_anh' OR media_type = 'tai_lieu')`
          : `SELECT COUNT(*)::int AS total
             FROM da_phuong_tien
             WHERE ma_nn = $1
               AND loai_tu_lieu IN ('hinh_anh', 'tai_lieu', 'minh_chung_file', 'minh_chung_link')`,
        [req.user.id]
      );

      if (Number(mediaCount.rows[0]?.total || 0) < 1) {
        return res.status(400).json({
          success: false,
          message: "Hồ sơ cần có ít nhất một ảnh hoặc liên kết minh chứng.",
        });
      }

      const result = isLegacySchema
        ? await pool.query(
          `UPDATE artisans
           SET verification_status = 'cho_xac_minh'
           WHERE artisan_id = $1
           RETURNING verification_status AS trang_thai_xac_minh`,
          [req.user.id]
        )
        : await pool.query(
          `UPDATE nghe_nhan
           SET trang_thai_xac_minh = 'cho_xac_minh',
               ma_quan_tri_xac_minh = NULL,
               ngay_xac_minh = NULL
           WHERE ma_nn = $1
           RETURNING trang_thai_xac_minh`,
          [req.user.id]
        );

      if (!result.rowCount) {
        return res.status(404).json({ success: false, message: "Không tìm thấy hồ sơ nghệ nhân." });
      }

      return res.status(200).json({
        success: true,
        message: "Đã gửi hồ sơ cho Admin xét duyệt.",
        data: { status: result.rows[0].trang_thai_xac_minh },
      });
    } catch (error) {
      return next(error);
    }
  },

  async listForAdmin(req, res, next) {
    try {
      const isLegacySchema = await usesLegacySchema();
      if (isLegacySchema) {
        const result = await pool.query(
          `SELECT a.account_id AS id, a.full_name AS ho_ten, a.email, a.phone_number AS sdt,
                  lower(a.account_status) AS trang_thai_tk,
                  a.avatar_url AS anh_dai_dien, ar.address AS dia_chi, ar.introduction AS gioi_thieu,
                  ar.years_of_experience AS so_nam_kn, ar.craft_background AS qua_trinh_lam_nghe,
                  ar.verification_status AS trang_thai_xac_minh,
                  coalesce((SELECT string_agg(DISTINCT tc.craft_name, ', ')
                            FROM artisan_crafts ac
                            JOIN traditional_crafts tc ON tc.craft_id = ac.craft_id
                            WHERE ac.artisan_id = a.account_id), '') AS nghe_truyen_thong,
                  coalesce((SELECT json_agg(json_build_object('url', mf.file_url, 'caption', mf.caption, 'type', mf.media_type))
                             FROM media_files mf
                             WHERE mf.uploaded_by_account_id = a.account_id
                               AND mf.media_type IN ('hinh_anh', 'minh_chung_file', 'minh_chung_link')), '[]'::json) AS tai_lieu
           FROM accounts a
           JOIN artisans ar ON ar.artisan_id = a.account_id
           WHERE lower(a.role) IN ('artisans', 'nghe_nhan')
           ORDER BY ar.verification_status = 'cho_xac_minh' DESC, a.account_id DESC`
        );
        return res.status(200).json({ success: true, data: result.rows });
      }

      const result = await pool.query(
        `SELECT tk.ma_tk AS id, tk.ho_ten, tk.email, tk.sdt,
                lower(tk.trang_thai_tk) AS trang_thai_tk,
                avatar.duong_dan_tep AS anh_dai_dien,
                nn.ngay_sinh::text AS ngay_sinh, nn.gioi_tinh, nn.dia_chi, nn.gioi_thieu, nn.so_nam_kn,
                nn.qua_trinh_lam_nghe, nn.lang_nghe_mo_ta, nn.hoat_dong_trai_nghiem_mo_ta,
                nn.trang_thai_xac_minh,
                coalesce((SELECT string_agg(DISTINCT nt.ten_nghe, ', ')
                          FROM nghe_nhan_nghe nnn
                          JOIN nghe_truyen_thong nt ON nt.ma_nghe = nnn.ma_nghe
                          WHERE nnn.ma_nn = tk.ma_tk), '') AS nghe_truyen_thong,
                coalesce((SELECT string_agg(DISTINCT ln.ten_ln, ', ')
                          FROM nghe_nhan_lang_nghe nnln
                          JOIN lang_nghe ln ON ln.ma_ln = nnln.ma_ln
                          WHERE nnln.ma_nn = tk.ma_tk), '') AS lang_nghe,
                coalesce((SELECT json_agg(json_build_object(
                            'url', dp.duong_dan_tep, 'caption', dp.chu_thich,
                            'type', dp.loai_tu_lieu, 'uploaded_at', dp.ngay_tai_len))
                          FROM da_phuong_tien dp
                          WHERE dp.ma_nn = tk.ma_tk
                            AND dp.loai_tu_lieu IN ('hinh_anh', 'minh_chung_file', 'minh_chung_link')), '[]'::json) AS tai_lieu
         FROM tai_khoan tk
         LEFT JOIN da_phuong_tien avatar ON avatar.ma_pt = tk.ma_pt_anh_dai_dien
         JOIN nghe_nhan nn ON nn.ma_nn = tk.ma_tk
         WHERE tk.vai_tro = 'nghe_nhan'
         ORDER BY nn.trang_thai_xac_minh = 'cho_xac_minh' DESC, tk.ma_tk DESC`
      );
      return res.status(200).json({ success: true, data: result.rows });
    } catch (error) {
      return next(error);
    }
  },

  async updateVerificationStatus(req, res, next) {
    if (!/^[1-9]\d*$/.test(req.params.id)) {
      return res.status(400).json({ success: false, message: "Mã nghệ nhân không hợp lệ." });
    }
    const status = req.body?.status;
    if (!["da_xac_minh", "tu_choi"].includes(status)) {
      return res.status(400).json({ success: false, message: "Trạng thái xét duyệt không hợp lệ." });
    }
    const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "";
    if (status === "tu_choi" && !reason) {
      return res.status(400).json({ success: false, message: "Vui lòng nhập lý do từ chối hồ sơ." });
    }
    if (reason.length > 2000) {
      return res.status(400).json({ success: false, message: "Lý do từ chối không được vượt quá 2.000 ký tự." });
    }

    let client;
    let transactionStarted = false;
    try {
      client = await pool.connect();
      await client.query("BEGIN");
      transactionStarted = true;
      const isLegacySchema = await usesLegacySchema(client);
      const result = isLegacySchema
        ? await client.query(
          `UPDATE artisans
           SET verification_status = $1
           WHERE artisan_id = $2
           RETURNING verification_status AS trang_thai_xac_minh`,
          [status, req.params.id]
        )
        : await client.query(
          `UPDATE nghe_nhan
           SET trang_thai_xac_minh = $1,
               ma_quan_tri_xac_minh = $2,
               ngay_xac_minh = now()
           WHERE ma_nn = $3
           RETURNING trang_thai_xac_minh`,
          [status, req.user.id, req.params.id]
        );

      if (!result.rowCount) {
        await client.query("ROLLBACK");
        transactionStarted = false;
        return res.status(404).json({ success: false, message: "Không tìm thấy hồ sơ nghệ nhân." });
      }
      const rejected = status === "tu_choi";
      // Trạng thái xét duyệt và thông báo phản hồi được lưu nguyên tử trong cùng giao dịch.
      await createNotification(client, {
        recipientRole: "nghe_nhan",
        recipientId: req.params.id,
        type: rejected ? "ho_so_nghe_nhan_bi_tu_choi" : "ho_so_nghe_nhan_duoc_xac_minh",
        title: rejected ? "Hồ sơ nghệ nhân cần được chỉnh sửa" : "Hồ sơ nghệ nhân đã được xác minh",
        message: rejected
          ? `Hồ sơ của bạn bị từ chối. Lý do: ${reason} Vui lòng chỉnh sửa hồ sơ và gửi lại để xét duyệt.`
          : "Hồ sơ nghệ nhân của bạn đã được xác minh.",
        href: "/artisan/profile",
        entityId: req.params.id,
      });
      await client.query("COMMIT");
      transactionStarted = false;

      return res.status(200).json({
        success: true,
        message: rejected ? "Đã từ chối xác minh hồ sơ nghệ nhân." : "Đã xác minh hồ sơ nghệ nhân.",
        status: result.rows[0].trang_thai_xac_minh,
      });
    } catch (error) {
      if (transactionStarted) {
        await client.query("ROLLBACK").catch((rollbackError) => {
          console.error("Không thể hoàn tác cập nhật trạng thái hồ sơ nghệ nhân:", rollbackError);
        });
      }
      return next(error);
    } finally {
      if (client) client.release();
    }
  },
};

module.exports = artisanProfileController;
