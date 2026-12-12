import { useEffect, useMemo, useRef, useState } from "react";
import { Eye, MapPin, Search, Sprout, X } from "lucide-react";
import touristContentService from "../../services/touristContentService.js";
import { getYouTubeVideoId } from "../../utils/youtube.js";
import "../../styles/ArtisanCraft.css";

export default function ArtisanVillages() {
  const [villages, setVillages] = useState([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [detailVillage, setDetailVillage] = useState(null);
  const closeButtonRef = useRef(null);
  const detailTriggerRef = useRef(null);

  useEffect(() => {
    let active = true;
    touristContentService.getVillages()
      .then((items) => active && setVillages(Array.isArray(items) ? items : []))
      .catch((err) => active && setError(err.message));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!detailVillage) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setDetailVillage(null);
    };
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      detailTriggerRef.current?.focus();
    };
  }, [detailVillage]);

  const visible = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("vi");
    return villages.filter((item) => `${item.name} ${item.address} ${item.commune} ${item.district} ${item.province} ${item.description} ${item.history} ${item.crafts} ${item.activities} ${item.cultural_value} ${item.visitor_info}`
      .toLocaleLowerCase("vi").includes(query));
  }, [villages, search]);
  const detailYouTubeId = detailVillage ? getYouTubeVideoId(detailVillage.video) : null;

  return (
    <main className="artisan-crafts-page">
      <section className="artisan-crafts-banner">
        <div>
          {/*<span className="artisan-crafts-eyebrow">LƯU GIỮ - KẾT NỐI - LAN TỎA</span>*/}
          <h1>Làng nghề truyền thống</h1>
          <p>Tìm hiểu địa chỉ, lịch sử và hoạt động sản xuất do Admin cung cấp.</p>
        </div>
      </section>
      <div className="artisan-crafts-content" style={{ gridTemplateColumns: "1fr" }}>
        <section className="artisan-craft-list-panel">
          <div className="artisan-craft-list-heading">
            <div><span className="artisan-crafts-section-mark"><MapPin size={17} /></span><h2>Danh sách làng nghề</h2></div>
            <label className="artisan-craft-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm làng nghề..." aria-label="Tìm làng nghề" /></label>
          </div>
          {error && <p className="artisan-craft-empty" role="alert">{error}</p>}
          {!error && visible.map((village) => (
            <article className="artisan-craft-card" key={village.id}>
              <div className="artisan-craft-photo">
                {village.image ? <img src={village.image} alt={village.name} /> : <MapPin size={34} />}
              </div>
              <div className="artisan-craft-info">
                <span className="artisan-craft-tag">Làng nghề</span>
                <h3>{village.name}</h3>
                <p className="artisan-craft-description">{village.description || "Chưa có mô tả."}</p>
                <div className="artisan-craft-meta">
                  {[village.commune, village.district, village.province].filter(Boolean).length > 0 && (
                    <span><MapPin size={14} />{[village.commune, village.district, village.province].filter(Boolean).join(", ")}</span>
                  )}
                </div>
              </div>
              <div className="artisan-village-actions">
                <button
                  type="button"
                  className="artisan-craft-view"
                  aria-haspopup="dialog"
                  onClick={(event) => {
                    detailTriggerRef.current = event.currentTarget;
                    setDetailVillage(village);
                  }}
                >
                  <Eye size={14} />Xem chi tiết
                </button>
              </div>
            </article>
          ))}
          {!error && !visible.length && <p className="artisan-craft-empty"><Sprout size={18} /> Chưa có làng nghề phù hợp.</p>}
        </section>
      </div>
      {detailVillage && (
        <div
          className="artisan-craft-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setDetailVillage(null);
          }}
        >
          <section
            className="artisan-craft-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="artisan-village-modal-title"
          >
            <header className="artisan-craft-modal-heading">
              <div>
                <span className="artisan-crafts-eyebrow">THÔNG TIN DO ADMIN CUNG CẤP</span>
                <h2 id="artisan-village-modal-title">{detailVillage.name}</h2>
              </div>
              <button
                ref={closeButtonRef}
                className="artisan-craft-modal-close"
                type="button"
                onClick={() => setDetailVillage(null)}
                aria-label="Đóng thông tin làng nghề"
              >
                <X size={19} />
              </button>
            </header>
            <div className="artisan-craft-modal-body">
              <div className="artisan-craft-modal-intro">
                <div className="artisan-craft-modal-image">
                  {detailVillage.image
                    ? <img src={detailVillage.image} alt={detailVillage.name} />
                    : <MapPin size={38} aria-hidden="true" />}
                </div>
                <div>
                  <span className="artisan-craft-tag">Làng nghề truyền thống</span>
                  <p>{detailVillage.description || "Admin chưa cập nhật mô tả cho làng nghề này."}</p>
                  <p className="artisan-village-modal-location">
                    {[detailVillage.address, detailVillage.commune, detailVillage.district, detailVillage.province]
                      .filter(Boolean)
                      .join(", ") || "Admin chưa cập nhật địa chỉ."}
                  </p>
                </div>
              </div>
              <div className="artisan-craft-modal-details">
                {detailVillage.history && (
                  <article><h3>Lịch sử hình thành</h3><p>{detailVillage.history}</p></article>
                )}
                {detailVillage.crafts && (
                  <article><h3>Nghề truyền thống liên quan</h3><p>{detailVillage.crafts}</p></article>
                )}
                {detailVillage.activities && (
                  <article><h3>Hoạt động sản xuất</h3><p>{detailVillage.activities}</p></article>
                )}
                {detailVillage.cultural_value && (
                  <article><h3>Giá trị văn hóa</h3><p>{detailVillage.cultural_value}</p></article>
                )}
                {detailVillage.visitor_info && (
                  <article><h3>Thông tin tham quan</h3><p>{detailVillage.visitor_info}</p></article>
                )}
                {!detailVillage.history && !detailVillage.crafts && !detailVillage.activities
                  && !detailVillage.cultural_value && !detailVillage.visitor_info && (
                  <p className="artisan-craft-modal-empty">Admin chưa cập nhật thêm thông tin cho làng nghề này.</p>
                )}
              </div>
              {detailVillage.video && (
                <section className="artisan-craft-modal-video-section" aria-label="Video làng nghề">
                  <h3>Video làng nghề do Admin cung cấp</h3>
                  {detailYouTubeId ? (
                    <iframe
                      className="artisan-craft-modal-video-player"
                      src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(detailYouTubeId)}`}
                      title={`Video về ${detailVillage.name}`}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                    />
                  ) : (
                    <video
                      className="artisan-craft-modal-video-player"
                      src={detailVillage.video}
                      controls
                      preload="metadata"
                    >
                      Trình duyệt không hỗ trợ phát video.
                    </video>
                  )}
                </section>
              )}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
