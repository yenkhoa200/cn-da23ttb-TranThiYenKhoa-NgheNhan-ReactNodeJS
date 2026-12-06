async function createNotification(queryable, {
  recipientRole,
  recipientId = null,
  type,
  title,
  message,
  href,
  entityId = null,
}) {
  await queryable.query(
    `INSERT INTO thong_bao
      (vai_tro_nhan, ma_tk_nhan, loai_tb, tieu_de, noi_dung, duong_dan, ma_doi_tuong)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [recipientRole, recipientId, type, title, message, href, entityId]
  );
}

module.exports = { createNotification };
