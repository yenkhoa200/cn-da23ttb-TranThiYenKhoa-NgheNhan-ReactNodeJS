async function ensureCraftRequestSchema(queryable) {
  await queryable.query(
    `DO $$
     BEGIN
       IF to_regclass('public.de_nghi_nghe') IS NULL
          AND to_regclass('public.craft_requests') IS NOT NULL THEN
         ALTER TABLE public.craft_requests RENAME TO de_nghi_nghe;
       END IF;

       IF to_regclass('public.de_nghi_nghe') IS NOT NULL THEN
         IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='request_id')
            AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='ma_de_nghi') THEN
           ALTER TABLE public.de_nghi_nghe RENAME COLUMN request_id TO ma_de_nghi;
         END IF;
         IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='artisan_id')
            AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='ma_nn') THEN
           ALTER TABLE public.de_nghi_nghe RENAME COLUMN artisan_id TO ma_nn;
         END IF;
         IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='craft_name')
            AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='ten_nghe') THEN
           ALTER TABLE public.de_nghi_nghe RENAME COLUMN craft_name TO ten_nghe;
         END IF;
         IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='category')
            AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='danh_muc_nghe') THEN
           ALTER TABLE public.de_nghi_nghe RENAME COLUMN category TO danh_muc_nghe;
         END IF;
         IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='description')
            AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='mo_ta') THEN
           ALTER TABLE public.de_nghi_nghe RENAME COLUMN description TO mo_ta;
         END IF;
         IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='origin_history')
            AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='lich_su_nguon_goc') THEN
           ALTER TABLE public.de_nghi_nghe RENAME COLUMN origin_history TO lich_su_nguon_goc;
         END IF;
         IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='production_process')
            AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='quy_trinh_san_xuat') THEN
           ALTER TABLE public.de_nghi_nghe RENAME COLUMN production_process TO quy_trinh_san_xuat;
         END IF;
         IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='characteristics')
            AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='dac_trung_nghe') THEN
           ALTER TABLE public.de_nghi_nghe RENAME COLUMN characteristics TO dac_trung_nghe;
         END IF;
         IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='image_url')
            AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='anh_dai_dien') THEN
           ALTER TABLE public.de_nghi_nghe RENAME COLUMN image_url TO anh_dai_dien;
         END IF;
         IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='start_year')
            AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='nam_bat_dau') THEN
           ALTER TABLE public.de_nghi_nghe RENAME COLUMN start_year TO nam_bat_dau;
         END IF;
         IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='career_journey')
            AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='qua_trinh_lam_nghe') THEN
           ALTER TABLE public.de_nghi_nghe RENAME COLUMN career_journey TO qua_trinh_lam_nghe;
         END IF;
         IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='status')
            AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='trang_thai') THEN
           ALTER TABLE public.de_nghi_nghe RENAME COLUMN status TO trang_thai;
         END IF;
         IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='rejection_reason')
            AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='ly_do_tu_choi') THEN
           ALTER TABLE public.de_nghi_nghe RENAME COLUMN rejection_reason TO ly_do_tu_choi;
         END IF;
         IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='reviewed_by')
            AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='ma_quan_tri_xu_ly') THEN
           ALTER TABLE public.de_nghi_nghe RENAME COLUMN reviewed_by TO ma_quan_tri_xu_ly;
         END IF;
         IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='reviewed_at')
            AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='ngay_xu_ly') THEN
           ALTER TABLE public.de_nghi_nghe RENAME COLUMN reviewed_at TO ngay_xu_ly;
         END IF;
         IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='created_at')
            AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='ngay_tao') THEN
           ALTER TABLE public.de_nghi_nghe RENAME COLUMN created_at TO ngay_tao;
         END IF;
         IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='updated_at')
            AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='de_nghi_nghe' AND column_name='ngay_cap_nhat') THEN
           ALTER TABLE public.de_nghi_nghe RENAME COLUMN updated_at TO ngay_cap_nhat;
         END IF;
         IF to_regclass('public.uq_pending_craft_request') IS NOT NULL
            AND to_regclass('public.uq_de_nghi_nghe_cho_duyet') IS NULL THEN
           ALTER INDEX public.uq_pending_craft_request RENAME TO uq_de_nghi_nghe_cho_duyet;
         END IF;
       END IF;
     END $$`
  );
  await queryable.query(
    `CREATE TABLE IF NOT EXISTS de_nghi_nghe (
       ma_de_nghi BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
       ma_nn BIGINT NOT NULL REFERENCES tai_khoan(ma_tk) ON DELETE CASCADE,
       ten_nghe VARCHAR(150) NOT NULL,
       danh_muc_nghe TEXT,
       mo_ta TEXT,
       lich_su_nguon_goc TEXT,
       gia_tri_van_hoa TEXT,
       quy_trinh_san_xuat TEXT,
       dac_trung_nghe TEXT,
       anh_dai_dien VARCHAR(500),
       nam_bat_dau SMALLINT CHECK (nam_bat_dau BETWEEN 1900 AND 2100),
       qua_trinh_lam_nghe TEXT,
       trang_thai VARCHAR(20) NOT NULL DEFAULT 'cho_duyet'
         CHECK (trang_thai IN ('cho_duyet', 'da_duyet', 'tu_choi')),
       ly_do_tu_choi TEXT,
       ma_quan_tri_xu_ly BIGINT REFERENCES tai_khoan(ma_tk) ON DELETE SET NULL,
       ngay_xu_ly TIMESTAMPTZ,
       ngay_tao TIMESTAMPTZ NOT NULL DEFAULT now(),
       ngay_cap_nhat TIMESTAMPTZ NOT NULL DEFAULT now()
     )`
  );
  await queryable.query(
    "ALTER TABLE de_nghi_nghe ADD COLUMN IF NOT EXISTS qua_trinh_lam_nghe TEXT"
  );
  await queryable.query(
    "CREATE UNIQUE INDEX IF NOT EXISTS uq_de_nghi_nghe_cho_duyet ON de_nghi_nghe (ma_nn, lower(ten_nghe)) WHERE trang_thai = 'cho_duyet'"
  );
}

module.exports = { ensureCraftRequestSchema };
