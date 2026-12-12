import { useMemo, useState } from "react";
import {
  ArrowRight,
  ArrowDownUp,
  Building2,
  ChevronDown,
  Compass,
  Filter,
  Heart,
  MapPin,
  Star,
} from "lucide-react";
import { Link } from "react-router-dom";
import SearchFilterBar from "../../components/common/SearchFilterBar.jsx";
import { normalizeTouristCity, touristCityOptions } from "../../utils/touristCities.js";

const villageRoute = (village) => `/tourist/craft/${village.id}`;

const normalizeName = (value) => value
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLocaleLowerCase("vi")
  .replace(/đ/g, "d");

const normalizeVillageName = (value) => normalizeName(value)
  .replace(/\b(lang nghe|lang|nghe)\b/g, "")
  .replace(/[^a-z0-9]/g, "");

const villageMatchesName = (village, selectedVillage) => {
  const villageName = normalizeVillageName(village.title);
  const selectedName = normalizeVillageName(selectedVillage);
  return Boolean(selectedName)
    && (villageName.includes(selectedName) || selectedName.includes(villageName));
};

function VillageCard({ village, saved, onFavorite }) {
  return (
    <article className="tourist-village-card">
      <Link className="tourist-village-card-image" to={villageRoute(village)}>
        <img src={village.image} alt={village.title} loading="lazy" />
        <span><MapPin size={13} fill="currentColor" /> {village.location || village.place}</span>
      </Link>
      <button
        className={`tourist-village-card-heart${saved ? " is-saved" : ""}`}
        type="button"
        aria-label={saved ? `Bỏ lưu ${village.title}` : `Lưu ${village.title} yêu thích`}
        onClick={() => onFavorite(village)}
      >
        <Heart size={20} fill={saved ? "currentColor" : "none"} />
      </button>
      <div className="tourist-village-card-body">
        <Link to={villageRoute(village)} className="tourist-village-card-title">{village.title}</Link>
        <span><Building2 size={13} /> Nghề: {village.category}</span>
        <div className="tourist-village-card-footer">
          <span><Star size={14} fill="currentColor" /> {village.rating || "4.8"} <small>({village.reviews || "860"} đánh giá)</small></span>
          <Link to={villageRoute(village)}>Xem chi tiết <ArrowRight size={13} /></Link>
        </div>
      </div>
    </article>
  );
}

function FeaturedVillage({ village }) {
  if (!village) return null;

  return (
    <section className="tourist-village-featured">
      <h2><Compass size={18} /> Làng nghề nổi bật</h2>
      <Link to={villageRoute(village)} className="tourist-village-featured-image">
        <img src={village.featuredImage || village.image} alt={village.title} loading="lazy" />
      </Link>
      <Link to={villageRoute(village)} className="tourist-village-featured-title">{village.title}</Link>
      <span className="tourist-village-featured-place"><MapPin size={14} /> {village.location || village.place}</span>
      <p>{village.description}</p>
      <Link className="tourist-village-featured-action" to={villageRoute(village)}>Khám phá ngay <ArrowRight size={14} /></Link>
    </section>
  );
}

export default function TouristVillagePages({
  crafts,
  traditionalCrafts,
  favoriteIds,
  onFavorite,
  query,
  onQuery,
}) {
  const [place, setPlace] = useState("Tất cả địa điểm");
  const [villageName, setVillageName] = useState("Tất cả làng nghề");
  const [sort, setSort] = useState("Mặc định");
  const [page, setPage] = useState(1);
  const villageOptions = [...new Set(traditionalCrafts.flatMap((item) =>
    (item.villages || "").split(",").map((name) => name.trim()).filter(Boolean)
  ))]
    .sort((a, b) => a.localeCompare(b, "vi"));
  const visibleVillages = useMemo(() => {
    const searchTerm = query.trim().toLocaleLowerCase("vi");
    let filtered = crafts.filter((village) =>
      `${village.title} ${village.category} ${village.place} ${village.description}`
        .toLocaleLowerCase("vi")
        .includes(searchTerm)
        && (place === "Tất cả địa điểm" || normalizeTouristCity((village.location || village.place).split(",").at(-1).trim()) === normalizeTouristCity(place))
        && (villageName === "Tất cả làng nghề" || villageMatchesName(village, villageName)),
    );
    if (sort === "Đánh giá cao") filtered = [...filtered].sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0));
    if (sort === "Tên A-Z") filtered = [...filtered].sort((a, b) => a.title.localeCompare(b.title, "vi"));
    return filtered;
  }, [crafts, place, query, sort, villageName]);
  const pageSize = 6;
  const pageCount = Math.max(1, Math.ceil(visibleVillages.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pageVillages = visibleVillages.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <div className="tourist-villages-page">
      <section className="tourist-villages-hero">
        <div className="tourist-villages-hero-inner">
          <span className="tourist-villages-hero-symbol" aria-hidden="true">⌂</span>
          <div>
            <h1>Làng nghề Việt</h1>
            <p>Khám phá những làng nghề truyền thống,<br />nơi lưu giữ tinh hoa văn hóa dân tộc.</p>
          </div>
          <span className="tourist-villages-hero-ornament" aria-hidden="true">〰</span>
        </div>
      </section>

      <div className="tourist-villages-main">
        <SearchFilterBar
          value={query}
          onChange={(value) => {
            onQuery(value);
            setPage(1);
          }}
          onClear={() => onQuery("")}
          placeholder="Tìm kiếm làng nghề (ví dụ: gốm Bát Tràng, lụa Vạn Phúc...)"
          searchLabel="Tìm kiếm làng nghề"
          ToggleIcon={Filter}
        >
          <div className="tourist-villages-filters tourist-artisans-selects">
            <label className={place !== "Tất cả địa điểm" ? "has-selection" : ""}>
              <MapPin className="tourist-artisans-option-icon" size={16} />
              <select aria-label="Lọc theo địa điểm" value={place} onChange={(event) => { setPlace(event.target.value); setPage(1); }}>
                <option>Tất cả địa điểm</option>
                {touristCityOptions.map((item) => <option key={item}>{item}</option>)}
              </select>
              <ChevronDown size={14} />
            </label>
            <label className={villageName !== "Tất cả làng nghề" ? "has-selection" : ""}>
              <Building2 className="tourist-artisans-option-icon" size={16} />
              <select aria-label="Lọc theo tên làng nghề" value={villageName} onChange={(event) => { setVillageName(event.target.value); setPage(1); }}>
                <option>Tất cả làng nghề</option>
                {villageOptions.map((item) => <option key={item}>{item}</option>)}
              </select>
              <ChevronDown size={14} />
            </label>
            <label className={sort !== "Mặc định" ? "has-selection" : ""}>
              <ArrowDownUp className="tourist-artisans-option-icon" size={16} />
              <select aria-label="Sắp xếp làng nghề" value={sort} onChange={(event) => setSort(event.target.value)}>
                <option>Sắp xếp</option>
                <option>Đánh giá cao</option>
                <option>Tên A-Z</option>
              </select>
              <ChevronDown size={14} />
            </label>
          </div>
        </SearchFilterBar>

        <div className="tourist-villages-layout">
          <div>
            <div className="tourist-villages-count">{visibleVillages.length} làng nghề truyền thống</div>
            {pageVillages.length ? (
              <div className="tourist-villages-grid">
                {pageVillages.map((village) => (
                  <VillageCard
                    key={village.id}
                    village={village}
                    saved={favoriteIds.includes(village.id)}
                    onFavorite={onFavorite}
                  />
                ))}
              </div>
            ) : (
              <p className="tourist-villages-empty">Chưa tìm thấy làng nghề phù hợp. Hãy thử từ khóa hoặc bộ lọc khác.</p>
            )}
            {pageCount > 1 && (
              <nav className="tourist-villages-pagination" aria-label="Phân trang làng nghề">
                <button type="button" aria-label="Trang trước" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>‹</button>
                {Array.from({ length: pageCount }, (_, index) => index + 1).map((pageNumber) => (
                  <button type="button" key={pageNumber} className={pageNumber === currentPage ? "active" : ""} aria-current={pageNumber === currentPage ? "page" : undefined} onClick={() => setPage(pageNumber)}>{pageNumber}</button>
                ))}
                <button type="button" aria-label="Trang sau" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}>›</button>
              </nav>
            )}
          </div>
 
          <aside className="tourist-villages-sidebar">
            <FeaturedVillage village={crafts[0]} />
            {/* 
            <section className="tourist-villages-reasons">
              <h2>Vì sao nên khám phá làng nghề?</h2>
              <div>
                <span><i>♨</i>Trải nghiệm<br />thực tế</span>
                <span><i>⌂</i>Tìm hiểu<br />văn hóa</span>
                <span><i>♡</i>Góp phần<br />bảo tồn nghề</span>
              </div>
            </section>
            */}
          </aside>
          
        </div>
      </div>
    </div>
  );
}
