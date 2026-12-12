import {
  BookOpen,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Eye,
  MapPin,
  Plus,
  Search,
  Sprout,
  Wrench,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import artisanCraftService from "../../services/artisanCraftService.js";
import { getProfileImageUrl } from "../../services/artisanProfileService.js";
import { useArtisanToast } from "../../contexts/ArtisanToastContext.js";
import { ROUTES } from "../../routes/path.js";
import craftCategories from "../../utils/craftCategories.js";
import { getYouTubeVideoId } from "../../utils/youtube.js";
import "../../styles/ArtisanCraft.css";

const PAGE_SIZE = 5;

function isActiveCraft(status) {
  return ["hoat_dong", "dang_hoat_dong"].includes(String(status || "").toLowerCase());
}

export default function ArtisanCrafts() {
  const [crafts, setCrafts] = useState([]);
  const [search, setSearch] = useState("");
  const [startYear, setStartYear] = useState("");
  const [craftName, setCraftName] = useState("");
  const [craftCategory, setCraftCategory] = useState("");
  const [careerJourney, setCareerJourney] = useState("");
  const [craftDescription, setCraftDescription] = useState("");
  const [originProcess, setOriginProcess] = useState("");
  const [culturalValue, setCulturalValue] = useState("");
  const [detailCraft, setDetailCraft] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [requests, setRequests] = useState([]);
  const craftSelectRef = useRef(null);
  const detailCloseRef = useRef(null);
  const detailTriggerRef = useRef(null);
  const notify = useArtisanToast();

  useEffect(() => {
    if (!detailCraft) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    detailCloseRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === "Escape") setDetailCraft(null);
    };
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      detailTriggerRef.current?.focus();
    };
  }, [detailCraft]);

  useEffect(() => {
    let active = true;
    Promise.all([
      artisanCraftService.getAll(),
      artisanCraftService.getRequests(),
    ])
      .then(([data, requestItems]) => {
        if (!active) return;
        setCrafts(data);
        setCraftName("");
        setRequests(Array.isArray(requestItems) ? requestItems : []);
      })
      .catch((error) => {
        if (active) notify(error.message, "error");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [notify]);

  const selectedCrafts = useMemo(() => crafts.filter((craft) => craft.selected), [crafts]);
  const filteredCrafts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("vi");
    return crafts.filter((craft) => {
      const matchesSearch = !query
        || `${craft.name} ${craft.category || ""} ${craft.description || ""} ${craft.origin || ""} ${craft.technique || ""} ${craft.cultural_value || ""} ${craft.characteristics || ""} ${craft.villages || ""} ${craft.location || ""}`
          .toLocaleLowerCase("vi")
          .includes(query);
      return matchesSearch;
    });
  }, [crafts, search]);

  const pageCount = Math.max(1, Math.ceil(filteredCrafts.length / PAGE_SIZE));
  const visiblePage = Math.min(currentPage, pageCount);
  const pageCrafts = filteredCrafts.slice((visiblePage - 1) * PAGE_SIZE, visiblePage * PAGE_SIZE);
  const relatedActivities = selectedCrafts.reduce((sum, craft) => sum + Number(craft.activity_count || 0), 0);
  const activeSelectedCrafts = selectedCrafts.filter((craft) => isActiveCraft(craft.status)).length;
  const detailYouTubeId = detailCraft ? getYouTubeVideoId(detailCraft.video) : null;

  const handleSelect = async (event) => {
    event.preventDefault();
    if (!craftName.trim()) {
      notify("Hãy nhập tên nghề truyền thống của nghệ nhân.", "error");
      craftSelectRef.current?.focus();
      return;
    }
    if (!craftCategory) {
      notify("Hãy chọn lĩnh vực của nghề được đề nghị.", "error");
      return;
    }

    setIsSaving(true);
    try {
      await artisanCraftService.create({
        name: craftName,
        category: craftCategory,
        startYear,
        careerJourney,
        description: craftDescription,
        originProcess,
        culturalValue,
      });
      const latestCrafts = await artisanCraftService.getAll();
      const latestRequests = await artisanCraftService.getRequests();
      setCrafts(latestCrafts);
      setRequests(latestRequests);
      setSearch("");
      setCurrentPage(1);
      setStartYear("");
      setCraftName("");
      setCraftCategory("");
      setCareerJourney("");
      setCraftDescription("");
      setOriginProcess("");
      setCulturalValue("");
      notify("Đã gửi đề nghị thêm nghề và đang chờ Admin xét duyệt.");
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <main className="artisan-crafts-page">
      <section className="artisan-crafts-banner">
        <div>
          {/*<span className="artisan-crafts-eyebrow">GÌN GIỮ · TIẾP NỐI · PHÁT TRIỂN</span>*/}
          <h1>Nghề truyền thống</h1>
          <p>Xem danh mục, kỹ thuật và thông tin nghề do Admin cung cấp.</p>
        </div>
      </section>

      <section className="artisan-crafts-stats" aria-label="Thống kê nghề truyền thống">
        <article className="artisan-craft-stat stat-green">
          <span className="artisan-craft-stat-icon"><Sprout size={19} /></span>
          <div><small>Nghề trong danh mục</small><strong>{crafts.length}</strong></div>
        </article>
        <article className="artisan-craft-stat stat-orange">
          <span className="artisan-craft-stat-icon"><Check size={19} /></span>
          <div><small>Nghề bạn đã chọn</small><strong>{selectedCrafts.length}</strong></div>
        </article>
        <article className="artisan-craft-stat stat-green">
          <span className="artisan-craft-stat-icon"><Wrench size={19} /></span>
          <div><small>Nghề đang hoạt động</small><strong>{activeSelectedCrafts}</strong></div>
        </article>
        <article className="artisan-craft-stat stat-purple">
          <span className="artisan-craft-stat-icon"><CalendarDays size={19} /></span>
          <div><small>Hoạt động liên quan</small><strong>{relatedActivities}</strong></div>
        </article>
      </section>

      <div className="artisan-crafts-content">
        <section className="artisan-craft-list-panel">
          <div className="artisan-craft-list-heading">
            <div>
              <span className="artisan-crafts-section-mark"><Sprout size={17} /></span>
              <h2>Danh sách nghề truyền thống</h2>
            </div>
            <div className="artisan-craft-controls">
              <label className="artisan-craft-search">
                <Search size={16} aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Tìm kiếm nghề truyền thống..."
                  aria-label="Tìm kiếm nghề truyền thống"
                />
              </label>
            </div>
          </div>

          {isLoading ? (
            <p className="artisan-craft-empty" role="status">Đang tải danh sách nghề...</p>
          ) : pageCrafts.length ? (
            <div className="artisan-craft-list">
              {pageCrafts.map((craft) => (
                <article className="artisan-craft-card" key={craft.id}>
                  <div className="artisan-craft-photo">
                    {craft.image
                      ? <img src={getProfileImageUrl(craft.image)} alt={craft.name} onError={(event) => event.currentTarget.remove()} />
                      : <Sprout size={34} aria-hidden="true" />}
                  </div>
                  <div className="artisan-craft-info">
                    <span className="artisan-craft-tag">{craft.category || "Nghề truyền thống"}</span>
                    <h3>{craft.name}</h3>
                    <p className="artisan-craft-description">{craft.description || "Chưa có mô tả cho nghề này."}</p>
                    <div className="artisan-craft-meta">
                      {craft.villages && <span><MapPin size={14} />{craft.villages}</span>}
                      {craft.location && <span><MapPin size={14} />{craft.location}</span>}
                    </div>
                  </div>
                  <div className="artisan-craft-actions">
                    <span className={`artisan-craft-status${isActiveCraft(craft.status) ? " is-selected" : ""}`}>
                      <CircleCheck size={14} />
                      {isActiveCraft(craft.status) ? "Đang hoạt động" : "Tạm ngưng"}
                    </span>
                    <button
                      type="button"
                      className="artisan-craft-view"
                      aria-haspopup="dialog"
                      onClick={(event) => {
                        detailTriggerRef.current = event.currentTarget;
                        setDetailCraft(craft);
                      }}
                    >
                      <Eye size={14} />Xem kỹ thuật
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="artisan-craft-empty">
              {crafts.length ? "Không tìm thấy nghề phù hợp." : "Chưa có nghề truyền thống trong danh mục."}
            </p>
          )}

          {pageCount > 1 && (
            <nav className="artisan-craft-pagination" aria-label="Phân trang danh sách nghề">
              <button type="button" aria-label="Trang trước" disabled={visiblePage === 1} onClick={() => setCurrentPage(visiblePage - 1)}>
                <ChevronLeft size={17} />
              </button>
              {Array.from({ length: pageCount }, (_, index) => index + 1).map((page) => (
                <button
                  type="button"
                  key={page}
                  className={page === visiblePage ? "active" : ""}
                  aria-current={page === visiblePage ? "page" : undefined}
                  onClick={() => setCurrentPage(page)}
                >
                  {page}
                </button>
              ))}
              <button type="button" aria-label="Trang sau" disabled={visiblePage === pageCount} onClick={() => setCurrentPage(visiblePage + 1)}>
                <ChevronRight size={17} />
              </button>
            </nav>
          )}
        </section>

        <aside className="artisan-craft-select-panel">
          <div className="artisan-craft-select-heading">
            <Sprout size={18} />
            <h2>Đề nghị thêm nghề</h2>
          </div>
          <p>Chỉ gửi đề nghị khi nghề bạn thực hành chưa có trong danh mục chung.</p>
          <form onSubmit={handleSelect}>
            <label className="artisan-craft-select-label" htmlFor="craft-category">Lĩnh vực nghề <span>*</span></label>
            <select
              id="craft-category"
              value={craftCategory}
              onChange={(event) => setCraftCategory(event.target.value)}
              required
              disabled={isSaving}
            >
              <option value="">Chọn lĩnh vực nghề...</option>
              {craftCategories.map((category) => (
                <option value={category} key={category}>{category}</option>
              ))}
            </select>
            <label className="artisan-craft-select-label" htmlFor="craft-name">Tên nghề của nghệ nhân <span>*</span></label>
            <input
              ref={craftSelectRef}
              id="craft-name"
              type="text"
              maxLength={150}
              aria-required="true"
              value={craftName}
              onChange={(event) => setCraftName(event.target.value)}
              placeholder="Nhập tên nghề truyền thống"
              disabled={isSaving}
            />
            <label className="artisan-craft-select-label" htmlFor="craft-start-year">Năm bắt đầu gắn bó</label>
            <input
              id="craft-start-year"
              type="number"
              min="1900"
              max="2100"
              placeholder="Ví dụ: 1995"
              value={startYear}
              onChange={(event) => setStartYear(event.target.value)}
              disabled={isSaving}
            />
            <label className="artisan-craft-select-label" htmlFor="craft-journey">Quá trình làm nghề</label>
            <textarea
              id="craft-journey"
              rows={3}
              maxLength={10000}
              value={careerJourney}
              onChange={(event) => setCareerJourney(event.target.value)}
              placeholder="Kể về hành trình học nghề, tiếp nối và truyền nghề..."
              disabled={isSaving}
            />
            <label className="artisan-craft-select-label" htmlFor="craft-description">Mô tả nghề</label>
            <textarea
              id="craft-description"
              rows={3}
              maxLength={10000}
              value={craftDescription}
              onChange={(event) => setCraftDescription(event.target.value)}
              placeholder="Mô tả nét đặc trưng của nghề..."
              disabled={isSaving}
            />
            <label className="artisan-craft-select-label" htmlFor="craft-origin-process">Nguồn gốc - kỹ thuật và quy trình thực hiện</label>
            <textarea
              id="craft-origin-process"
              rows={4}
              maxLength={10000}
              value={originProcess}
              onChange={(event) => setOriginProcess(event.target.value)}
              placeholder="Trình bày nguồn gốc, kỹ thuật và từng bước thực hiện..."
              disabled={isSaving}
            />
            <label className="artisan-craft-select-label" htmlFor="craft-cultural-value">Giá trị văn hóa</label>
            <textarea
              id="craft-cultural-value"
              rows={3}
              maxLength={10000}
              value={culturalValue}
              onChange={(event) => setCulturalValue(event.target.value)}
              placeholder="Chia sẻ giá trị văn hóa, ý nghĩa và cách gìn giữ..."
              disabled={isSaving}
            />
            <button type="submit" disabled={isSaving || !craftName.trim() || !craftCategory}>
              <Plus size={16} />{isSaving ? "Đang gửi..." : "Gửi đề nghị"}
            </button>
          </form>
          {requests.length > 0 && (
            <div className="artisan-craft-preservation-note">
              <BookOpen size={16} />
              <span>
                {requests.slice(0, 3).map((request) => (
                  <div key={request.id}>
                    <strong>{request.name}</strong> ({request.category || "Chưa chọn lĩnh vực"}): {request.status === "cho_duyet"
                      ? "Chờ duyệt"
                      : request.status === "da_duyet"
                        ? "Đã duyệt"
                        : `Từ chối${request.rejection_reason ? ` — ${request.rejection_reason}` : ""}`}
                  </div>
                ))}
              </span>
            </div>
          )}
          <div className="artisan-craft-preservation-note">
            <BookOpen size={16} />
            <span>Kỹ thuật, nguồn gốc và giá trị gìn giữ được lấy từ danh mục nghề. Câu chuyện riêng của bạn có thể cập nhật tại <Link to={ROUTES.ARTISAN_PROFILE}>Hồ sơ cá nhân</Link>.</span>
          </div>
        </aside>
      </div>
      {detailCraft && (
        <div
          className="artisan-craft-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setDetailCraft(null);
          }}
        >
          <section
            className="artisan-craft-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="artisan-craft-modal-title"
          >
            <header className="artisan-craft-modal-heading">
              <div>
                <span className="artisan-crafts-eyebrow">THÔNG TIN DO ADMIN CUNG CẤP</span>
                <h2 id="artisan-craft-modal-title">{detailCraft.name}</h2>
              </div>
              <button
                ref={detailCloseRef}
                className="artisan-craft-modal-close"
                type="button"
                onClick={() => setDetailCraft(null)}
                aria-label="Đóng thông tin nghề"
              >
                <X size={19} />
              </button>
            </header>
            <div className="artisan-craft-modal-body">
              <div className="artisan-craft-modal-intro">
                <div className="artisan-craft-modal-image">
                  {detailCraft.image
                    ? <img src={getProfileImageUrl(detailCraft.image)} alt={detailCraft.name} />
                    : <Sprout size={38} aria-hidden="true" />}
                </div>
                <div>
                  <span className="artisan-craft-tag">{detailCraft.category || "Nghề truyền thống"}</span>
                  <p>{detailCraft.description || "Admin chưa cập nhật mô tả cho nghề này."}</p>
                  <span className={`artisan-craft-status${isActiveCraft(detailCraft.status) ? " is-selected" : ""}`}>
                    <CircleCheck size={14} />
                    {isActiveCraft(detailCraft.status) ? "Đang hoạt động" : "Tạm ngưng"}
                  </span>
                </div>
              </div>
              <div className="artisan-craft-modal-details">
                {detailCraft.origin && (
                  <article>
                    <h3>Lịch sử, nguồn gốc</h3>
                    <p>{detailCraft.origin}</p>
                  </article>
                )}
                {detailCraft.technique && (
                  <article>
                    <h3>Quy trình sản xuất</h3>
                    <p>{detailCraft.technique}</p>
                  </article>
                )}
                {detailCraft.cultural_value && (
                  <article>
                    <h3>Giá trị văn hóa</h3>
                    <p>{detailCraft.cultural_value}</p>
                  </article>
                )}
                {detailCraft.characteristics && (
                  <article>
                    <h3>Đặc trưng nghề</h3>
                    <p>{detailCraft.characteristics}</p>
                  </article>
                )}
                {(detailCraft.villages || detailCraft.location) && (
                  <article>
                    <h3>Làng nghề và địa điểm</h3>
                    {detailCraft.villages && <p>{detailCraft.villages}</p>}
                    {detailCraft.location && <p>{detailCraft.location}</p>}
                  </article>
                )}
                {!detailCraft.origin && !detailCraft.technique && !detailCraft.cultural_value
                  && !detailCraft.characteristics && !detailCraft.villages && !detailCraft.location && (
                  <p className="artisan-craft-modal-empty">Admin chưa cập nhật thêm thông tin kỹ thuật cho nghề này.</p>
                )}
              </div>
              {detailCraft.video && (
                <section className="artisan-craft-modal-video-section" aria-label="Video do Admin cung cấp">
                  <h3>Video do Admin cung cấp</h3>
                  {detailYouTubeId ? (
                    <iframe
                      className="artisan-craft-modal-video-player"
                      src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(detailYouTubeId)}`}
                      title={`Video về ${detailCraft.name}`}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                    />
                  ) : (
                    <video
                      className="artisan-craft-modal-video-player"
                      src={detailCraft.video}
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
