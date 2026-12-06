const productService = require("../services/productService");
const pool = require("../config/database");
const { createNotification } = require("../services/notificationService");

function validId(value) {
  return /^[1-9]\d*$/.test(String(value));
}

function validateProduct(body) {
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const category = typeof body.category === "string" ? body.category.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const price = body.price === "" || body.price === null || body.price === undefined
    ? null
    : Number(body.price);

  if (!title || title.length > 200) return { error: "Tên sản phẩm không được để trống hoặc quá 200 ký tự." };
  if (!category || category.length > 100) return { error: "Vui lòng chọn danh mục sản phẩm hợp lệ." };
  if (price !== null && (!Number.isFinite(price) || price < 0)) return { error: "Giá tham khảo phải là số không âm." };
  if (!description) return { error: "Vui lòng nhập mô tả sản phẩm." };
  return { data: { title, category, price, description } };
}

function requestedStatus(body) {
  return body.status === "nhap" ? "nhap" : "da_dang";
}

const productController = {
  async getAll(req, res, next) {
    try {
      const products = await productService.getAll({ publicOnly: true });
      return res.status(200).json({ success: true, data: products });
    } catch (error) {
      return next(error);
    }
  },

  async getById(req, res, next) {
    if (!validId(req.params.id)) return res.status(400).json({ success: false, message: "Mã sản phẩm không hợp lệ." });
    try {
      const product = await productService.getById(req.params.id, { publicOnly: true });
      return res.status(200).json({ success: true, data: product });
    } catch (error) {
      if (error.message === "Không tìm thấy sản phẩm") {
        return res.status(404).json({ success: false, message: error.message });
      }
      return next(error);
    }
  },

  async create(req, res, next) {
    const validated = validateProduct(req.body);
    if (validated.error) return res.status(400).json({ success: false, message: validated.error });
    try {
      const product = await productService.create(validated.data, req.user.id, requestedStatus(req.body));
      return res.status(201).json({ success: true, message: "Đã lưu sản phẩm.", data: product });
    } catch (error) {
      return next(error);
    }
  },

  async update(req, res, next) {
    if (!validId(req.params.id)) return res.status(400).json({ success: false, message: "Mã sản phẩm không hợp lệ." });
    const validated = validateProduct(req.body);
    if (validated.error) return res.status(400).json({ success: false, message: validated.error });
    try {
      const product = await productService.update(
        req.params.id,
        validated.data,
        req.user.id,
        requestedStatus(req.body)
      );
      return res.status(200).json({ success: true, message: "Đã cập nhật sản phẩm.", data: product });
    } catch (error) {
      if (error.message === "Không tìm thấy sản phẩm") {
        return res.status(404).json({ success: false, message: error.message });
      }
      return next(error);
    }
  },

  async listMine(req, res, next) {
    try {
      return res.status(200).json({
        success: true,
        data: await productService.getAll({ artisanId: req.user.id }),
      });
    } catch (error) {
      return next(error);
    }
  },

  async listForAdmin(req, res, next) {
    try {
      return res.status(200).json({ success: true, data: await productService.getAll() });
    } catch (error) {
      return next(error);
    }
  },

  async updateAdminVisibility(req, res, next) {
    if (!validId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Mã sản phẩm không hợp lệ." });
    }
    const targetStatus = req.body?.status;
    if (!["da_dang", "bi_an"].includes(targetStatus)) {
      return res.status(400).json({ success: false, message: "Trạng thái hiển thị sản phẩm không hợp lệ." });
    }

    const client = await pool.connect();
    let transactionStarted = false;
    try {
      await client.query("BEGIN");
      transactionStarted = true;
      const currentResult = await client.query(
        "SELECT ma_sp, trang_thai_hien_thi FROM san_pham WHERE ma_sp = $1 FOR UPDATE",
        [req.params.id]
      );
      if (!currentResult.rowCount) {
        await client.query("ROLLBACK");
        transactionStarted = false;
        return res.status(404).json({ success: false, message: "Không tìm thấy sản phẩm." });
      }

      const currentStatus = currentResult.rows[0].trang_thai_hien_thi;
      const expectedStatus = targetStatus === "bi_an" ? "da_dang" : "bi_an";
      if (currentStatus !== expectedStatus) {
        await client.query("ROLLBACK");
        transactionStarted = false;
        return res.status(409).json({
          success: false,
          message: targetStatus === "bi_an"
            ? "Chỉ có thể ẩn sản phẩm đã được duyệt."
            : "Sản phẩm hiện không ở trạng thái đã ẩn.",
        });
      }

      await client.query(
        "UPDATE san_pham SET trang_thai_hien_thi = $1 WHERE ma_sp = $2",
        [targetStatus, req.params.id]
      );
      await client.query("COMMIT");
      transactionStarted = false;
      return res.status(200).json({
        success: true,
        data: { id: Number(req.params.id), status: targetStatus },
      });
    } catch (error) {
      if (transactionStarted) await client.query("ROLLBACK");
      return next(error);
    } finally {
      client.release();
    }
  },

  async warnProductArtisan(req, res, next) {
    if (!validId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Mã sản phẩm không hợp lệ." });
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
      const productResult = await client.query(
        `SELECT sp.ten_sp, sp.ma_nn, tk.vai_tro, tk.trang_thai_tk
         FROM san_pham sp
         JOIN tai_khoan tk ON tk.ma_tk = sp.ma_nn
         WHERE sp.ma_sp = $1
         FOR UPDATE OF sp`,
        [req.params.id]
      );
      if (!productResult.rowCount) {
        await client.query("ROLLBACK");
        transactionStarted = false;
        return res.status(404).json({ success: false, message: "Không tìm thấy sản phẩm." });
      }

      const product = productResult.rows[0];
      if (product.vai_tro !== "nghe_nhan" || product.trang_thai_tk !== "hoat_dong") {
        await client.query("ROLLBACK");
        transactionStarted = false;
        return res.status(409).json({ success: false, message: "Nghệ nhân sở hữu sản phẩm hiện không hoạt động." });
      }

      await createNotification(client, {
        recipientRole: "nghe_nhan",
        recipientId: product.ma_nn,
        type: "product_warning",
        title: "Cảnh báo về sản phẩm",
        message: `Sản phẩm “${product.ten_sp}”: ${reason}`,
        href: "/artisan-add-product",
        entityId: req.params.id,
      });
      await client.query("COMMIT");
      transactionStarted = false;
      return res.status(200).json({
        success: true,
        message: "Đã gửi cảnh báo đến nghệ nhân sở hữu sản phẩm.",
        data: { recipientCount: 1 },
      });
    } catch (error) {
      if (transactionStarted) await client.query("ROLLBACK");
      return next(error);
    } finally {
      client.release();
    }
  },

  async delete(req, res, next) {
    if (!validId(req.params.id)) return res.status(400).json({ success: false, message: "Mã sản phẩm không hợp lệ." });
    try {
      const product = await productService.delete(req.params.id, req.user.id);
      if (!product) return res.status(404).json({ success: false, message: "Không tìm thấy sản phẩm." });
      return res.status(200).json({ success: true, message: "Đã xóa sản phẩm.", data: product });
    } catch (error) {
      return next(error);
    }
  },
};

module.exports = productController;