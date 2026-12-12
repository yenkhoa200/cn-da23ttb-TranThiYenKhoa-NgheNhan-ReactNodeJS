const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const pool = require("../config/database");
const { createNotification } = require("../services/notificationService");

const allowedLoginRoles = {
  visitor: ["du_khach"],
  artisan: ["nghe_nhan", "artisans"],
  admin: ["quan_tri"],
};

function normalizeRole(role) {
  const value = typeof role === "string" ? role.trim().toLowerCase() : "";

  if (value === "artisans") return "nghe_nhan";
  if (value === "du_khach" || value === "nghe_nhan" || value === "quan_tri") {
    return value;
  }

  return value;
}

function normalizeStatus(status) {
  return typeof status === "string" ? status.trim().toUpperCase() : "";
}

function createSession(account) {
  const role = normalizeRole(account.vai_tro ?? account.role);
  const token = jwt.sign(
    { role },
    process.env.JWT_SECRET,
    { subject: String(account.ma_tai_khoan ?? account.account_id), expiresIn: "12h" }
  );

  return {
    token,
    user: {
      id: account.ma_tai_khoan ?? account.account_id,
      name: account.ho_ten ?? account.full_name,
      email: account.email,
      phone: account.so_dien_thoai || account.phone_number || "",
      role,
      avatarUrl: account.anh_dai_dien || account.avatar_url || "",
    },
  };
}

function validateCredentials(password) {
  return typeof password === "string"
    && password.length >= 6
    && Buffer.byteLength(password, "utf8") <= 72;
}

async function resolveAccountTable(queryable = pool) {
  const { rows } = await queryable.query(`
    SELECT
      to_regclass('public.tai_khoan') AS tai_khoan,
      to_regclass('public.accounts') AS accounts
  `);

  const tableInfo = rows[0] || {};
  return tableInfo.tai_khoan ? "tai_khoan" : (tableInfo.accounts ? "accounts" : "tai_khoan");
}

const authController = {
  async listArtisanCrafts(_req, res, next) {
    try {
      const tableName = await resolveAccountTable();
      const result = tableName === "accounts"
        ? await pool.query(
          `SELECT craft_id AS id, craft_name AS name, NULL::text AS category
           FROM traditional_crafts
           ORDER BY craft_name`
        )
        : await pool.query(
          `SELECT ma_nghe AS id, ten_nghe AS name, coalesce(danh_muc_nghe, '') AS category
           FROM nghe_truyen_thong
           ORDER BY ten_nghe`
        );

      const otherCrafts = result.rows.filter(
        (craft) => typeof craft.name === "string" && craft.name.trim().toLowerCase() === "khác"
      );
      const hasCategorizedOtherCraft = otherCrafts.some((craft) => craft.category === "Khác");
      const canAddGenericOtherCraft = otherCrafts.length === 0 || otherCrafts.some((craft) => !craft.category);
      const crafts = hasCategorizedOtherCraft || !canAddGenericOtherCraft
        ? result.rows
        : [...result.rows, { id: "other", name: "Khác", category: "Khác" }];

      return res.status(200).json({ success: true, data: crafts });
    } catch (error) {
      return next(error);
    }
  },

  async register(req, res, next) {
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const rawPhone = typeof req.body.phone === "string" ? req.body.phone.trim() : "";
    const phone = rawPhone.replace(/[^\d+]/g, "");
    const { password } = req.body;

    if (!name || name.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return res.status(400).json({ success: false, message: "Vui lòng nhập họ tên và email hợp lệ." });
    }

    if (!validateCredentials(password)) {
      return res.status(400).json({ success: false, message: "Mật khẩu phải có ít nhất 6 ký tự và không vượt quá 72 byte." });
    }

    if (phone.length < 9 || phone.length > 15 || !/^\+?\d{8,14}$/.test(phone)) {
      return res.status(400).json({ success: false, message: "Vui lòng nhập số điện thoại hợp lệ." });
    }

    if (!process.env.JWT_SECRET) {
      return next(new Error("JWT_SECRET chưa được cấu hình."));
    }

    let client;
    let transactionStarted = false;
    try {
      const passwordHash = await bcrypt.hash(password, 12);
      client = await pool.connect();
      await client.query("BEGIN");
      transactionStarted = true;
      const tableName = await resolveAccountTable(client);
      const isLegacyTable = tableName === "accounts";

      const result = isLegacyTable
        ? await client.query(
          `INSERT INTO accounts (full_name, email, password_hash, phone_number, role)
           VALUES ($1, $2, $3, $4, 'du_khach')
           RETURNING account_id AS ma_tai_khoan, full_name AS ho_ten, email, phone_number AS so_dien_thoai,
                     avatar_url AS anh_dai_dien,
                     upper(role) AS vai_tro`,
          [name, email, passwordHash, phone]
        )
        : await client.query(
          `INSERT INTO tai_khoan (ho_ten, email, mat_khau_hash, sdt, vai_tro)
           VALUES ($1, $2, $3, $4, 'du_khach')
           RETURNING ma_tk AS ma_tai_khoan, ho_ten, email, sdt AS so_dien_thoai,
                     upper(vai_tro) AS vai_tro`,
          [name, email, passwordHash, phone]
        );

      // Lưu thông báo cùng giao dịch để đăng ký thành công luôn đi kèm thông báo cho Admin.
      await createNotification(client, {
        recipientRole: "quan_tri",
        type: "du_khach_dang_ky",
        title: "Du khách mới đăng ký",
        message: `${result.rows[0].ho_ten} vừa đăng ký tài khoản du khách.`,
        href: "/admin/accounts",
        entityId: result.rows[0].ma_tai_khoan,
      });
      await client.query("COMMIT");
      transactionStarted = false;

      return res.status(201).json({
        success: true,
        message: "Đăng ký tài khoản thành công.",
        data: createSession(result.rows[0]),
      });
    } catch (error) {
      if (transactionStarted) {
        await client.query("ROLLBACK").catch((rollbackError) => {
          console.error("Không thể hoàn tác đăng ký du khách:", rollbackError);
        });
      }
      if (error.code === "23505") {
        return res.status(409).json({ success: false, message: "Email này đã được đăng ký." });
      }
      if (error.code === "23514") {
        return res.status(400).json({ success: false, message: "Thông tin đăng ký không hợp lệ. Vui lòng kiểm tra lại số điện thoại." });
      }

      return next(error);
    } finally {
      if (client) client.release();
    }
  },

  async registerArtisan(req, res, next) {
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const rawPhone = typeof req.body.phone === "string" ? req.body.phone.trim() : "";
    const phone = rawPhone.replace(/[^\d+]/g, "");
    const { password } = req.body;
    const craftId = typeof req.body.craftId === "string" || typeof req.body.craftId === "number"
      ? String(req.body.craftId)
      : "";
    const category = typeof req.body.category === "string" ? req.body.category.trim() : "";
    const isOtherCraft = craftId === "other";

    if (!name || name.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 255) {
      return res.status(400).json({ success: false, message: "Vui lòng nhập họ tên và email hợp lệ." });
    }
    if (!validateCredentials(password)) {
      return res.status(400).json({ success: false, message: "Mật khẩu phải có ít nhất 6 ký tự và không vượt quá 72 byte." });
    }
    if (phone.length < 9 || phone.length > 15 || !/^\+?\d{8,14}$/.test(phone)) {
      return res.status(400).json({ success: false, message: "Vui lòng nhập số điện thoại hợp lệ." });
    }
    if (!isOtherCraft && (!/^[1-9]\d*$/.test(craftId) || !Number.isSafeInteger(Number(craftId)))) {
      return res.status(400).json({ success: false, message: "Vui lòng chọn nghề truyền thống hợp lệ." });
    }
    if (!category || category.length > 150) {
      return res.status(400).json({ success: false, message: "Lĩnh vực nghề đã chọn không hợp lệ." });
    }
    if (!process.env.JWT_SECRET) {
      return next(new Error("JWT_SECRET chưa được cấu hình."));
    }

    let client;
    let transactionStarted = false;
    try {
      const passwordHash = await bcrypt.hash(password, 12);
      client = await pool.connect();
      await client.query("BEGIN");
      transactionStarted = true;

      const tableName = await resolveAccountTable(client);
      const isLegacyTable = tableName === "accounts";
      let selectedCraftId = null;
      if (!isOtherCraft) {
        const craftResult = isLegacyTable
          ? await client.query("SELECT craft_id FROM traditional_crafts WHERE craft_id = $1", [craftId])
          : await client.query("SELECT ma_nghe, danh_muc_nghe AS category FROM nghe_truyen_thong WHERE ma_nghe = $1", [craftId]);

        if (!craftResult.rowCount) {
          await client.query("ROLLBACK");
          transactionStarted = false;
          return res.status(400).json({ success: false, message: "Nghề truyền thống đã chọn không còn tồn tại." });
        }
        if (!isLegacyTable && craftResult.rows[0].category !== category) {
          await client.query("ROLLBACK");
          transactionStarted = false;
          return res.status(400).json({ success: false, message: "Lĩnh vực không khớp với nghề trong danh mục." });
        }
        selectedCraftId = craftResult.rows[0].craft_id ?? craftResult.rows[0].ma_nghe;
      }

      const accountResult = isLegacyTable
        ? await client.query(
          `INSERT INTO accounts (full_name, email, password_hash, phone_number, role)
           VALUES ($1, $2, $3, $4, 'artisans')
           RETURNING account_id AS ma_tai_khoan, full_name AS ho_ten, email,
                     phone_number AS so_dien_thoai, avatar_url AS anh_dai_dien,
                     upper(role) AS vai_tro`,
          [name, email, passwordHash, phone]
        )
        : await client.query(
          `INSERT INTO tai_khoan (ho_ten, email, mat_khau_hash, sdt, vai_tro)
           VALUES ($1, $2, $3, $4, 'nghe_nhan')
           RETURNING ma_tk AS ma_tai_khoan, ho_ten, email, sdt AS so_dien_thoai,
                     upper(vai_tro) AS vai_tro`,
          [name, email, passwordHash, phone]
        );
      const artisanId = accountResult.rows[0].ma_tai_khoan;

      if (isLegacyTable) {
        await client.query("INSERT INTO artisans (artisan_id) VALUES ($1)", [artisanId]);
        if (selectedCraftId) {
          await client.query(
            "INSERT INTO artisan_crafts (artisan_id, craft_id) VALUES ($1, $2)",
            [artisanId, selectedCraftId]
          );
        }
      } else {
        await client.query("INSERT INTO nghe_nhan (ma_nn) VALUES ($1)", [artisanId]);
        if (selectedCraftId) {
          await client.query(
            "INSERT INTO nghe_nhan_nghe (ma_nn, ma_nghe) VALUES ($1, $2)",
            [artisanId, selectedCraftId]
          );
        }
      }

      // Cùng giao dịch với tài khoản và hồ sơ nghệ nhân để tránh thiếu thông báo khi đăng ký.
      await createNotification(client, {
        recipientRole: "quan_tri",
        type: "nghe_nhan_dang_ky",
        title: "Nghệ nhân mới đăng ký",
        message: `${accountResult.rows[0].ho_ten} vừa đăng ký tài khoản nghệ nhân.`,
        href: "/admin/artisans",
        entityId: artisanId,
      });
      await client.query("COMMIT");
      transactionStarted = false;
      return res.status(201).json({
        success: true,
        message: "Đăng ký tài khoản nghệ nhân thành công.",
        data: { email: accountResult.rows[0].email },
      });
    } catch (error) {
      if (transactionStarted) {
        await client.query("ROLLBACK").catch((rollbackError) => {
          console.error("Không thể hoàn tác đăng ký nghệ nhân:", rollbackError);
        });
      }
      if (error.code === "23505") {
        return res.status(409).json({ success: false, message: "Email này đã được đăng ký." });
      }
      return next(error);
    } finally {
      if (client) client.release();
    }
  },

  async listForAdmin(req, res, next) {
    try {
      const tableName = await resolveAccountTable();
      const result = tableName === "accounts"
        ? await pool.query(
          `SELECT a.account_id AS id, a.full_name AS ho_ten, a.email,
                  a.phone_number AS sdt, a.avatar_url AS anh_dai_dien,
                  lower(a.role) AS vai_tro, lower(a.account_status) AS trang_thai,
                  coalesce(to_jsonb(a)->>'created_at', to_jsonb(a)->>'createdAt') AS ngay_tao
           FROM accounts a
           ORDER BY a.account_id DESC`
        )
        : await pool.query(
          `SELECT tk.ma_tk AS id, tk.ho_ten, tk.email, tk.sdt,
                  avatar.duong_dan_tep AS anh_dai_dien,
                  lower(tk.vai_tro) AS vai_tro, lower(tk.trang_thai_tk) AS trang_thai,
                  tk.ngay_tao
           FROM tai_khoan tk
           LEFT JOIN da_phuong_tien avatar ON avatar.ma_pt = tk.ma_pt_anh_dai_dien
           ORDER BY tk.ngay_tao DESC, tk.ma_tk DESC`
        );

      return res.status(200).json({ success: true, data: result.rows });
    } catch (error) {
      return next(error);
    }
  },

  async updateAdminAccountStatus(req, res, next) {
    if (!/^[1-9]\d*$/.test(req.params.id)) {
      return res.status(400).json({ success: false, message: "Mã tài khoản không hợp lệ." });
    }

    const status = req.body?.status;
    if (!["hoat_dong", "bi_khoa"].includes(status)) {
      return res.status(400).json({ success: false, message: "Trạng thái tài khoản không hợp lệ." });
    }
    if (Number(req.params.id) === Number(req.user.id) && status === "bi_khoa") {
      return res.status(400).json({ success: false, message: "Không thể tự khóa tài khoản quản trị đang đăng nhập." });
    }

    try {
      const tableName = await resolveAccountTable();
      const result = tableName === "accounts"
        ? await pool.query(
          `UPDATE accounts
           SET account_status = $1
           WHERE account_id = $2
           RETURNING lower(account_status) AS trang_thai`,
          [status, req.params.id]
        )
        : await pool.query(
          `UPDATE tai_khoan
           SET trang_thai_tk = $1
           WHERE ma_tk = $2
           RETURNING lower(trang_thai_tk) AS trang_thai`,
          [status, req.params.id]
        );

      if (!result.rowCount) {
        return res.status(404).json({ success: false, message: "Không tìm thấy tài khoản." });
      }

      return res.status(200).json({
        success: true,
        message: "Đã cập nhật trạng thái tài khoản.",
        data: { status: result.rows[0].trang_thai },
      });
    } catch (error) {
      return next(error);
    }
  },

  async deleteAdminAccount(req, res, next) {
    if (!/^[1-9]\d*$/.test(req.params.id)) {
      return res.status(400).json({ success: false, message: "Mã tài khoản không hợp lệ." });
    }
    if (String(req.params.id) === String(req.user.id)) {
      return res.status(403).json({ success: false, message: "Không thể xóa tài khoản quản trị đang đăng nhập." });
    }

    let client;
    let transactionStarted = false;
    try {
      client = await pool.connect();
      await client.query("BEGIN");
      transactionStarted = true;
      const tableName = await resolveAccountTable(client);
      const accountResult = tableName === "accounts"
        ? await client.query(
          "SELECT lower(role) AS role FROM accounts WHERE account_id = $1 FOR UPDATE",
          [req.params.id]
        )
        : await client.query(
          "SELECT lower(vai_tro) AS role FROM tai_khoan WHERE ma_tk = $1 FOR UPDATE",
          [req.params.id]
        );

      if (!accountResult.rowCount) {
        await client.query("ROLLBACK");
        transactionStarted = false;
        return res.status(404).json({ success: false, message: "Không tìm thấy tài khoản." });
      }
      if (["admin", "quan_tri", "administrator"].includes(accountResult.rows[0].role)) {
        await client.query("ROLLBACK");
        transactionStarted = false;
        return res.status(403).json({ success: false, message: "Không thể xóa tài khoản có vai trò quản trị viên." });
      }

      const deleted = tableName === "accounts"
        ? await client.query(
          "DELETE FROM accounts WHERE account_id = $1 RETURNING account_id",
          [req.params.id]
        )
        : await client.query(
          "DELETE FROM tai_khoan WHERE ma_tk = $1 RETURNING ma_tk",
          [req.params.id]
        );
      if (!deleted.rowCount) {
        await client.query("ROLLBACK");
        transactionStarted = false;
        return res.status(404).json({ success: false, message: "Không tìm thấy tài khoản." });
      }

      await client.query("COMMIT");
      transactionStarted = false;
      return res.status(200).json({ success: true, message: "Đã xóa tài khoản vĩnh viễn." });
    } catch (error) {
      if (transactionStarted && client) {
        await client.query("ROLLBACK").catch((rollbackError) => {
          console.error("Không thể hoàn tác xóa tài khoản:", rollbackError);
        });
      }
      if (error.code === "23503") {
        return res.status(409).json({
          success: false,
          message: "Không thể xóa tài khoản vì còn dữ liệu liên kết không cho phép xóa.",
        });
      }
      return next(error);
    } finally {
      if (client) client.release();
    }
  },

  async login(req, res, next) {
    const identifier = typeof req.body.identifier === "string" ? req.body.identifier.trim() : "";
    const { password } = req.body;
    const roleCandidates = allowedLoginRoles[req.body.accountType];

    if (!identifier || !validateCredentials(password) || !roleCandidates || !roleCandidates.length) {
      return res.status(400).json({ success: false, message: "Thông tin đăng nhập không hợp lệ." });
    }

    if (!process.env.JWT_SECRET) {
      return next(new Error("JWT_SECRET chưa được cấu hình."));
    }

    try {
      const tableName = await resolveAccountTable();
      const isLegacyTable = tableName === "accounts";
      const isEmail = identifier.includes("@");
      const roleFilter = roleCandidates.map((candidate) => candidate.toLowerCase());

      const accountResult = isLegacyTable
        ? isEmail
          ? await pool.query(
            `SELECT account_id AS ma_tai_khoan, full_name AS ho_ten, email,
                    phone_number AS so_dien_thoai, avatar_url AS anh_dai_dien, password_hash AS mat_khau,
                    lower(role) AS vai_tro, lower(account_status) AS trang_thai
             FROM accounts
             WHERE lower(email) = lower($1) AND lower(role) = ANY($2)
             LIMIT 1`,
            [identifier, roleFilter]
          )
          : await pool.query(
            `SELECT account_id AS ma_tai_khoan, full_name AS ho_ten, email,
                    phone_number AS so_dien_thoai, avatar_url AS anh_dai_dien, password_hash AS mat_khau,
                    lower(role) AS vai_tro, lower(account_status) AS trang_thai
             FROM accounts
             WHERE regexp_replace(coalesce(phone_number, ''), '\\D', '', 'g') = $1
               AND lower(role) = ANY($2)
             LIMIT 1`,
            [identifier.replace(/\D/g, ""), roleFilter]
          )
        : isEmail
          ? await pool.query(
            `SELECT tk.ma_tk AS ma_tai_khoan, tk.ho_ten, tk.email,
                    tk.sdt AS so_dien_thoai, pt.duong_dan_tep AS anh_dai_dien,
                    tk.mat_khau_hash AS mat_khau, lower(tk.vai_tro) AS vai_tro,
                    lower(tk.trang_thai_tk) AS trang_thai
             FROM tai_khoan tk
             LEFT JOIN da_phuong_tien pt ON pt.ma_pt = tk.ma_pt_anh_dai_dien
             WHERE lower(tk.email) = lower($1) AND lower(tk.vai_tro) = ANY($2)
             LIMIT 1`,
            [identifier, roleFilter]
          )
          : await pool.query(
            `SELECT tk.ma_tk AS ma_tai_khoan, tk.ho_ten, tk.email,
                    tk.sdt AS so_dien_thoai, pt.duong_dan_tep AS anh_dai_dien,
                    tk.mat_khau_hash AS mat_khau, lower(tk.vai_tro) AS vai_tro,
                    lower(tk.trang_thai_tk) AS trang_thai
             FROM tai_khoan tk
             LEFT JOIN da_phuong_tien pt ON pt.ma_pt = tk.ma_pt_anh_dai_dien
             WHERE regexp_replace(coalesce(tk.sdt, ''), '\\D', '', 'g') = $1
               AND lower(tk.vai_tro) = ANY($2)
             LIMIT 1`,
            [identifier.replace(/\D/g, ""), roleFilter]
          );

      const account = accountResult.rows[0];
      if (!account) {
        return res.status(401).json({ success: false, message: "Email/số điện thoại hoặc mật khẩu không chính xác." });
      }

      const normalizedRole = normalizeRole(account.vai_tro ?? account.role);
      const normalizedStatus = normalizeStatus(account.trang_thai ?? account.account_status);
      const isPasswordValid = await bcrypt.compare(password, account.mat_khau || account.password_hash);

      if (!isPasswordValid) {
        return res.status(401).json({ success: false, message: "Email/số điện thoại hoặc mật khẩu không chính xác." });
      }

      if (normalizedStatus !== "HOAT_DONG") {
        return res.status(403).json({ success: false, message: "Tài khoản chưa được kích hoạt hoặc đã bị khóa." });
      }

      return res.status(200).json({
        success: true,
        message: "Đăng nhập thành công.",
        data: createSession({ ...account, vai_tro: normalizedRole, role: normalizedRole, trang_thai: normalizedStatus }),
      });
    } catch (error) {
      return next(error);
    }
  },
};

module.exports = authController;
