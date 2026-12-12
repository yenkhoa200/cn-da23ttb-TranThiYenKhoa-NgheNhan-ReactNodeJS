const pool = require("../config/database");

const touristContentController = {
  async listArtisans(_req, res, next) {
    try {
      const result = await pool.query(
        `SELECT tk.ma_tk AS id, tk.ho_ten AS name,
                coalesce((
                  SELECT avatar.duong_dan_tep
                  FROM da_phuong_tien avatar
                  WHERE avatar.ma_pt = tk.ma_pt_anh_dai_dien
                    AND avatar.trang_thai_hien_thi
                ), (
                  SELECT pt.duong_dan_tep
                  FROM da_phuong_tien pt
                  WHERE pt.ma_nn = tk.ma_tk
                    AND pt.loai_tu_lieu = 'hinh_anh'
                    AND pt.trang_thai_hien_thi
                  ORDER BY pt.ngay_tai_len DESC, pt.ma_pt DESC
                  LIMIT 1
                )) AS image,
                coalesce((
                  SELECT string_agg(DISTINCT nt.ten_nghe, ', ' ORDER BY nt.ten_nghe)
                  FROM nghe_nhan_nghe nnn
                  JOIN nghe_truyen_thong nt ON nt.ma_nghe = nnn.ma_nghe
                  WHERE nnn.ma_nn = tk.ma_tk
                ), 'Nghề truyền thống') AS craft,
                coalesce((
                  SELECT array_agg(DISTINCT nt.ten_nghe ORDER BY nt.ten_nghe)
                  FROM nghe_nhan_nghe nnn
                  JOIN nghe_truyen_thong nt ON nt.ma_nghe = nnn.ma_nghe
                  WHERE nnn.ma_nn = tk.ma_tk
                ), ARRAY[]::varchar[]) AS crafts,
                coalesce((
                  SELECT string_agg(DISTINCT ln.ten_ln, ', ' ORDER BY ln.ten_ln)
                  FROM nghe_nhan_lang_nghe nnln
                  JOIN lang_nghe ln ON ln.ma_ln = nnln.ma_ln
                  WHERE nnln.ma_nn = tk.ma_tk
                ), nn.dia_chi, '') AS place,
                coalesce((
                  SELECT array_agg(DISTINCT ln.tinh_thanh_pho ORDER BY ln.tinh_thanh_pho)
                  FROM nghe_nhan_lang_nghe nnln
                  JOIN lang_nghe ln ON ln.ma_ln = nnln.ma_ln
                  WHERE nnln.ma_nn = tk.ma_tk
                    AND nullif(trim(ln.tinh_thanh_pho), '') IS NOT NULL
                ), CASE
                  WHEN nullif(trim(nn.dia_chi), '') IS NULL THEN ARRAY[]::varchar[]
                  ELSE ARRAY[
                    trim(split_part(
                      nn.dia_chi,
                      ',',
                      array_length(string_to_array(nn.dia_chi, ','), 1)
                    ))
                  ]::varchar[]
                END) AS provinces,
                coalesce(nn.gioi_thieu, '') AS description,
                coalesce(nn.qua_trinh_lam_nghe, '') AS career_history,
                coalesce(nn.lang_nghe_mo_ta, '') AS craft_village_description,
                coalesce(nn.hoat_dong_trai_nghiem_mo_ta, '') AS experience_description,
                nn.so_nam_kn AS years,
                nn.trang_thai_xac_minh = 'da_xac_minh' AS verified,
                (
                  SELECT round(avg(dg.diem_danh_gia)::numeric, 1)
                  FROM danh_gia dg
                  WHERE dg.ma_nn = tk.ma_tk AND dg.trang_thai_kiem_duyet = 'da_duyet'
                ) AS rating,
                (
                  SELECT count(*)::int
                  FROM danh_gia dg
                  WHERE dg.ma_nn = tk.ma_tk AND dg.trang_thai_kiem_duyet = 'da_duyet'
                ) AS reviews,
                coalesce((
                  SELECT json_agg(json_build_object(
                    'id', pt.ma_pt,
                    'type', pt.loai_tu_lieu,
                    'url', pt.duong_dan_tep,
                    'caption', pt.chu_thich
                  ) ORDER BY pt.ngay_tai_len DESC, pt.ma_pt DESC)
                  FROM da_phuong_tien pt
                  WHERE pt.ma_nn = tk.ma_tk AND pt.trang_thai_hien_thi
                ), '[]'::json) AS media
         FROM tai_khoan tk
         JOIN nghe_nhan nn ON nn.ma_nn = tk.ma_tk
         WHERE tk.vai_tro = 'nghe_nhan' AND tk.trang_thai_tk = 'hoat_dong'
         ORDER BY tk.ngay_tao DESC, tk.ma_tk DESC`
      );
      return res.status(200).json({ success: true, data: result.rows });
    } catch (error) {
      return next(error);
    }
  },

  async listStories(_req, res, next) {
    try {
      const result = await pool.query(
        `SELECT nd.ma_nd AS id, nd.tieu_de AS title, nd.loai_nd AS category,
                coalesce(nd.tom_tat, left(nd.noi_dung_chi_tiet, 240)) AS description,
                nd.noi_dung_chi_tiet AS content, NULL::text AS cultural_value,
                nd.ngay_dang AS created_at,
                tk.ma_tk AS artisan_id, tk.ho_ten AS artisan,
                (
                  SELECT avatar.duong_dan_tep
                  FROM da_phuong_tien avatar
                  WHERE avatar.ma_pt = tk.ma_pt_anh_dai_dien
                    AND avatar.trang_thai_hien_thi
                ) AS artisan_image,
                coalesce((
                  SELECT json_agg(json_build_object(
                    'id', pt.ma_pt,
                    'type', pt.loai_tu_lieu,
                    'url', pt.duong_dan_tep,
                    'caption', pt.chu_thich
                  ) ORDER BY pt.ngay_tai_len DESC, pt.ma_pt DESC)
                  FROM da_phuong_tien pt
                  WHERE pt.ma_nd = nd.ma_nd AND pt.trang_thai_hien_thi
                ), '[]'::json) AS media
         FROM nd_van_hoa nd
         JOIN tai_khoan tk ON tk.ma_tk = nd.ma_nn
         WHERE nd.trang_thai_kiem_duyet = 'da_dang'
           AND tk.vai_tro = 'nghe_nhan'
           AND tk.trang_thai_tk = 'hoat_dong'
         ORDER BY nd.ngay_dang DESC, nd.ma_nd DESC`
      );
      return res.status(200).json({ success: true, data: result.rows });
    } catch (error) {
      return next(error);
    }
  },

  async listVillages(_req, res, next) {
    try {
      await pool.query(
        `ALTER TABLE lang_nghe
           ADD COLUMN IF NOT EXISTS xa_phuong VARCHAR(100),
           ADD COLUMN IF NOT EXISTS quan_huyen VARCHAR(100),
           ADD COLUMN IF NOT EXISTS hoat_dong_san_xuat TEXT,
           ADD COLUMN IF NOT EXISTS gia_tri_van_hoa TEXT,
           ADD COLUMN IF NOT EXISTS thong_tin_tham_quan TEXT,
           ADD COLUMN IF NOT EXISTS video_url VARCHAR(500)`
      );
      const result = await pool.query(
        `SELECT ln.ma_ln AS id, ln.ten_ln AS name,
                coalesce(ln.dia_chi_ln,'') AS address,
                coalesce(ln.xa_phuong,'') AS commune,
                coalesce(ln.quan_huyen,'') AS district,
                ln.tinh_thanh_pho AS province,
                coalesce(ln.gioi_thieu_ln,'') AS description,
                coalesce(ln.lich_su_ln,'') AS history,
                coalesce(ln.hoat_dong_san_xuat,'') AS activities,
                coalesce(ln.gia_tri_van_hoa,'') AS cultural_value,
                coalesce(ln.thong_tin_tham_quan,'') AS visitor_info,
                ln.anh_dai_dien AS image, coalesce(ln.video_url,'') AS video,
                coalesce(string_agg(DISTINCT nt.ten_nghe, ', ' ORDER BY nt.ten_nghe),'') AS crafts
         FROM lang_nghe ln
         LEFT JOIN lang_nghe_nghe lnn ON lnn.ma_ln=ln.ma_ln
         LEFT JOIN nghe_truyen_thong nt ON nt.ma_nghe=lnn.ma_nghe
         GROUP BY ln.ma_ln
         ORDER BY ln.ten_ln`
      );
      return res.status(200).json({ success: true, data: result.rows });
    } catch (error) {
      return next(error);
    }
  },

  async listTraditionalCrafts(_req, res, next) {
    try {
      const result = await pool.query(
        `SELECT nt.ma_nghe AS id, nt.ten_nghe AS name, nt.mo_ta AS description,
                nt.nguon_goc AS origin, nt.quy_trinh_thuc_hien AS technique,
                nt.gia_tri_van_hoa AS cultural_value,
                coalesce(
                  nt.anh_dai_dien,
                  (
                    SELECT avatar.duong_dan_tep
                    FROM nghe_nhan_nghe nnn
                    JOIN tai_khoan tk ON tk.ma_tk = nnn.ma_nn
                    JOIN da_phuong_tien avatar ON avatar.ma_pt = tk.ma_pt_anh_dai_dien
                    WHERE nnn.ma_nghe = nt.ma_nghe
                      AND tk.vai_tro = 'nghe_nhan'
                      AND tk.trang_thai_tk = 'hoat_dong'
                      AND avatar.trang_thai_hien_thi
                    ORDER BY tk.ngay_tao DESC, tk.ma_tk DESC
                    LIMIT 1
                  ),
                  (
                    SELECT pt.duong_dan_tep
                    FROM nghe_nhan_nghe nnn
                    JOIN da_phuong_tien pt ON pt.ma_nn = nnn.ma_nn
                    WHERE nnn.ma_nghe = nt.ma_nghe
                      AND pt.loai_tu_lieu = 'hinh_anh'
                      AND pt.trang_thai_hien_thi
                    ORDER BY pt.ngay_tai_len DESC, pt.ma_pt DESC
                    LIMIT 1
                  )
                ) AS image,
                coalesce((
                  SELECT string_agg(DISTINCT ln.ten_ln, ', ' ORDER BY ln.ten_ln)
                  FROM lang_nghe_nghe lnn
                  JOIN lang_nghe ln ON ln.ma_ln = lnn.ma_ln
                  WHERE lnn.ma_nghe = nt.ma_nghe
                ), '') AS villages,
                coalesce((
                  SELECT array_agg(DISTINCT ln.tinh_thanh_pho ORDER BY ln.tinh_thanh_pho)
                  FROM lang_nghe_nghe lnn
                  JOIN lang_nghe ln ON ln.ma_ln = lnn.ma_ln
                  WHERE lnn.ma_nghe = nt.ma_nghe
                    AND nullif(trim(ln.tinh_thanh_pho), '') IS NOT NULL
                ), ARRAY[]::varchar[]) AS provinces,
                (
                  SELECT count(*)::int
                  FROM nghe_nhan_nghe nnn
                  JOIN tai_khoan tk ON tk.ma_tk = nnn.ma_nn
                  WHERE nnn.ma_nghe = nt.ma_nghe
                    AND tk.vai_tro = 'nghe_nhan'
                    AND tk.trang_thai_tk = 'hoat_dong'
                ) AS artisan_count,
                (
                  SELECT count(*)::int
                  FROM hoat_dong_trai_nghiem hd
                  WHERE hd.ma_nghe = nt.ma_nghe AND hd.trang_thai_hd = 'dang_mo'
                ) AS activity_count
         FROM nghe_truyen_thong nt
         WHERE nt.trang_thai_hoat_dong = 'hoat_dong'
         ORDER BY nt.ten_nghe, nt.ma_nghe`
      );
      return res.status(200).json({ success: true, data: result.rows });
    } catch (error) {
      return next(error);
    }
  },
};

module.exports = touristContentController;
