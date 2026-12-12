import "../../App.css";
import logoImg from "../../assets/icons/logo_v1.png";
import { Leaf, LogIn, UserRoundPlus } from "lucide-react";
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import HorizontalCarousel from "../../components/common/HorizontalCarousel.jsx";
import { ROUTES } from "../../routes/path.js";
import productService from "../../services/productService.js";
import artisanExperienceService from "../../services/artisanExperienceService.js";
import touristContentService from "../../services/touristContentService.js";
import { getProfileImageUrl } from "../../services/artisanProfileService.js";

function publicMediaUrl(url) {
  return url ? getProfileImageUrl(url) : "";
}

const storyCategoryLabels = {
  cau_chuyen_nghe: "Câu chuyện và nghề truyền thống",
  gia_tri_van_hoa: "Giá trị văn hóa",
  hanh_trinh_nghe_nhan: "Hành trình nghệ nhân",
  quy_trinh_ky_thuat: "Quy trình và kỹ thuật làm nghề",
  phong_tuc_le_hoi: "Phong tục và Lễ hội",
  khac: "Khác",
};

const crafts = [
  {
    title: "Bát Tràng",
    category: "Gốm truyền thống",
    location: "Giữ hồn đất thành những tác phẩm gốm.",
    image:
      "https://images.unsplash.com/photo-1565193566173-7a0ee3dbe261?auto=format&fit=crop&w=900&q=85",
  },
  {
    title: "Vạn Phúc",
    category: "Dệt thủ công",
    location: "Theo sợi tơ, tìm về một miền ký ức.",
    image:
      "https://images.unsplash.com/photo-1600166898405-da9535204843?auto=format&fit=crop&w=900&q=85",
  },
  {
    title: "Thanh Hà",
    category: "Làng nghề di sản",
    location: "Nhịp sống bình yên bên dòng Thu Bồn.",
    image:
      "https://images.unsplash.com/photo-1518005020951-eccb494ad742?auto=format&fit=crop&w=900&q=85",
  },
];

const artisans = [
  {
    name: "Nguyễn Văn Lâm",
    craft: "Nghệ nhân gốm truyền thống",
    place: "Bát Tràng, Hà Nội",
    image:
      "https://images.unsplash.com/photo-1565193566173-7a0ee3dbe261?auto=format&fit=crop&w=600&q=85",
  },
  {
    name: "Trần Thị Hương",
    craft: "Nghệ nhân dệt lụa",
    place: "Vạn Phúc, Hà Nội",
    image:
      "https://images.unsplash.com/photo-1600166898405-da9535204843?auto=format&fit=crop&w=600&q=85",
  },
  {
    name: "Lê Văn Bình",
    craft: "Nghệ nhân mây tre đan",
    place: "Phú Vinh, Hà Nội",
    image:
      "https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=600&q=85",
  },
  {
    name: "Phạm Thị Liên",
    craft: "Nghệ nhân nón lá",
    place: "Tây Hồ, Huế",
    image:
      "https://images.unsplash.com/photo-1493106641515-6b5631de4bb9?auto=format&fit=crop&w=600&q=85",
  },
];

const products = [
  {
    title: "Bình gốm men tro",
    category: "Gốm Bát Tràng",
    image:
      "https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=800&q=85",
  },
  {
    title: "Khăn lụa tơ tằm",
    category: "Tơ tằm · Dệt thủ công",
    image:
      "https://images.unsplash.com/photo-1600166898405-da9535204843?auto=format&fit=crop&w=800&q=85",
  },
  {
    title: "Giỏ mây đan tay",
    category: "Mây tre · Bền vững",
    image:
      "https://images.unsplash.com/photo-1452860606245-08befc0ff44b?auto=format&fit=crop&w=800&q=85",
  },
  {
    title: "Nón lá xứ Huế",
    category: "Lá nón · Thủ công",
    image:
      "https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=800&q=85",
  },
];

const activities = [
  {
    title: "Tự tay chế tác gốm cùng nghệ nhân",
    place: "Làng gốm truyền thống",
    price: "380.000đ",
    image:
      "https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=900&q=85",
  },
  {
    title: "Học dệt vải thổ cẩm và khám phá hoa văn",
    place: "Không gian văn hóa bản địa",
    price: "650.000đ",
    image:
      "https://images.unsplash.com/photo-1452860606245-08befc0ff44b?auto=format&fit=crop&w=900&q=85",
  },
  {
    title: "Trải nghiệm tinh hoa làng nghề",
    place: "Làng nghề Việt Nam",
    price: "250.000đ",
    image:
      "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=900&q=85",
  },
];

const stories = [
  {
    tag: "Nghề thủ công",
    title: "Hành trình gìn giữ nghề truyền thống qua nhiều thế hệ",
    image:
      "https://images.unsplash.com/photo-1493106641515-6b5631de4bb9?auto=format&fit=crop&w=800&q=85",
  },
  {
    tag: "Di sản văn hóa",
    title: "Ý nghĩa hoa văn và câu chuyện đằng sau mỗi sản phẩm",
    image:
      "https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=800&q=85",
  },
  {
    tag: "Làng nghề xưa",
    title: "Quý giá những ký ức được lưu giữ bằng đôi bàn tay",
    image:
      "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=800&q=85",
  },
];

function SectionHeading({ eyebrow, title, description, link, linkTo }) {
  return (
    <div className="section-heading">
      <div>
        <span className="eyebrow"><Leaf size={14} aria-hidden="true" />{eyebrow}</span>
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {link && <Link className="text-link" to={linkTo}>{link} ↗</Link>}
    </div>
  );
}

function Header() {
  return (
    <header className="site-header">
      <Link className="brand" to={ROUTES.HOME} aria-label="Tinh Hoa Việt - Trang chủ">
        <img src={logoImg} alt="Tinh Hoa Việt Logo" className="brand-logo" />
        <span>
          <strong>Tinh Hoa Việt</strong>
          <small>Nền tảng di sản - Tinh hoa tương lai</small>
        </span>
      </Link>

      <nav className="main-nav" aria-label="Điều hướng chính">
        <a className="active" href="#home">Trang chủ</a>
        <a href="#artisans">Nghệ nhân</a>
        <a href="#crafts">Làng nghề</a>
        <a href="#crafts">Nghề truyền thống</a>
        <a href="#products">Sản phẩm</a>
        <a href="#stories">Văn hóa</a>
        <a href="#activities">Hoạt động trải nghiệm</a>
      </nav>

      <div className="header-actions public-auth-actions">
        <Link className="public-auth-link public-auth-login" to={ROUTES.LOGIN} aria-label="Đăng nhập">
          <LogIn size={20} aria-hidden="true" />
          <span className="public-auth-tooltip" aria-hidden="true">Đăng nhập</span>
        </Link>
        <Link className="public-auth-link public-auth-register" to={ROUTES.REGISTER} aria-label="Đăng ký">
          <UserRoundPlus size={20} aria-hidden="true" />
          <span className="public-auth-tooltip" aria-hidden="true">Đăng ký</span>
        </Link>
      </div>
    </header>
  );
}


const heroSlides = [
  {
    image:
      "https://dantra.vn/uploads/san-pham/2023_09/non-tay-ho.jpg",
    title: "Khám phá tinh hoa nghề Việt",
    description: "Kết nối cùng nghệ nhân, khám phá những câu chuyện và giá trị văn hóa được gìn giữ qua nhiều thế hệ.",
  },
  {
    image:
      "https://mtg.1cdn.vn/2020/08/03/67/www-motthegioi-vn_bmfuz2fuicg0kq-.jpg",
    title: "Lưu giữ hồn nghề truyền thống",
    description: "Tìm hiểu những giá trị văn hóa được gìn giữ qua nhiều thế hệ.",
  },
  {
    image:
      "https://image.sggp.org.vn/w1000/Uploaded/2026/fwcgmzsfdazs/2025_12_01/lang-det-my-nghiep-1383-736.jpg.webp",
    title: "Trải nghiệm văn hóa Việt",
    description: "Gặp gỡ nghệ nhân và tự tay khám phá tinh hoa làng nghề.",
  },
];

function HeroSlider() {
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrent((prev) => (prev + 1) % heroSlides.length);
    }, 5000);

    return () => clearInterval(timer);
  }, []);

  const prevSlide = () => {
    setCurrent(
      (prev) => (prev - 1 + heroSlides.length) % heroSlides.length
    );
  };

  const nextSlide = () => {
    setCurrent((prev) => (prev + 1) % heroSlides.length);
  };

  return (
    <div className="hero-slider">
      {heroSlides.map((slide, index) => (
        <div
          key={slide.title}
          className={`hero-slide ${
            index === current ? "active" : ""
          }`}
          aria-hidden={index !== current}
        >
          <img src={slide.image} alt={slide.title} />

          <div className="hero-slide-overlay">
            <span className="hero-slide-eyebrow">KHÁM PHÁ TINH HOA VĂN HÓA VIỆT</span>
            <h2>
              <span>Chạm vào di sản,</span>
              <em>kết nối tinh hoa Việt</em>
            </h2>
            <p>Gặp gỡ nghệ nhân, khám phá làng nghề và trải nghiệm những giá trị văn hóa truyền thống Việt Nam.</p>
          </div>
        </div>
      ))}

      <a className="button hero-cta" href="#artisans">
        Khám phá ngay <span aria-hidden="true">→</span>
      </a>

      <button
        type="button"
        className="slider-arrow slider-prev"
        onClick={prevSlide}
        aria-label="Ảnh trước"
      >
        &#10094;
      </button>

      <button
        type="button"
        className="slider-arrow slider-next"
        onClick={nextSlide}
        aria-label="Ảnh tiếp theo"
      >
        &#10095;
      </button>

      <div className="slider-dots">
        {heroSlides.map((slide, index) => (
          <button
            key={slide.title}
            type="button"
            className={`slider-dot ${
              index === current ? "active" : ""
            }`}
            onClick={() => setCurrent(index)}
            aria-label={`Chuyển đến ảnh ${index + 1}`}
            aria-current={index === current ? "true" : undefined}
          />
        ))}
      </div>
    </div>
  );
}


function Hero() {
  return (
    <section className="hero" id="home">
      <HeroSlider />
    </section>
  );
}

function CraftSection({ items }) {
  const visibleCrafts = items.length ? items : crafts;
  return (
    <section className="section section-green" id="crafts">
      <SectionHeading
        eyebrow="Miền di sản"
        title="Mỗi làng nghề, một miền văn hóa"
        description="Chạm lời kể của những nghệ nhân và khám phá bản sắc từng vùng đất."
        link="Xem tất cả"
        linkTo="/tourist/crafts"
      />

      <HorizontalCarousel trackClassName="craft-grid" label="Làng nghề">
        {visibleCrafts.map((craft) => (
          <Link className="craft-card" to={craft.id ? `/tourist/traditional-craft/${craft.id}` : "/tourist/traditional-crafts"} key={craft.id || craft.title}>
            <img src={craft.image} alt={craft.title} loading="lazy" />
            <div className="craft-overlay" />
            <span className="image-tag">{craft.category}</span>
            <span className="round-arrow" aria-hidden="true">↗</span>
            <div className="craft-info">
              <h3>{craft.title}</h3>
              <p>{craft.location}</p>
            </div>
          </Link>
        ))}
      </HorizontalCarousel>
    </section>
  );
}

function ArtisanSection({ items }) {
  const visibleArtisans = items.length ? items : artisans;
  return (
    <section className="section" id="artisans">
      <SectionHeading
        eyebrow="Người gìn giữ tinh hoa"
        title="Những người gìn giữ tinh hoa nghề Việt"
        description="Đằng sau mỗi tác phẩm là một đôi tay khéo léo và một đời gắn bó với nghề."
        link="Xem tất cả"
        linkTo="/tourist/artisans"
      />

      <HorizontalCarousel trackClassName="artisan-grid" label="Nghệ nhân">
        {visibleArtisans.map((artisan) => (
          <article className="artisan-card" key={artisan.id || artisan.name}>
            <div className="artisan-image">
              <img src={artisan.image} alt={artisan.name} loading="lazy" />
              <span className="verified">✦ Nghệ nhân tiêu biểu</span>
              <button
                className="favorite-button"
                type="button"
                aria-label={`Yêu thích ${artisan.name}`}
                onClick={(event) => {
                  event.currentTarget.classList.toggle("is-favorite");
                }}
              >
                ♡
              </button>
            </div>

            <div className="artisan-content">
              <span className="artisan-rating">
                ★ {artisan.rating || "4.9"} <small>({artisan.reviews ?? 120} nhận xét)</small>
              </span>
              <h3>{artisan.name}</h3>
              <p>{artisan.craft}</p>
              <span className="artisan-place">⌖ {artisan.place}</span>
              <Link className="outline-button" to={artisan.id ? `/tourist/artisan/${artisan.id}` : "/tourist/artisans"}>Xem hồ sơ nghệ nhân ↗</Link>
            </div>
          </article>
        ))}
      </HorizontalCarousel>
    </section>
  );
}

function ProductSection({ items }) {
  const visibleProducts = items.length ? items : products;
  return (
    <section className="section product-section" id="products">
      <SectionHeading
        eyebrow="Từ đôi tay đến đời sống"
        title="Mang một chút Tinh Hoa Việt về nhà"
        description="Những vật phẩm mộc mạc, chứa đựng sự tỉ mỉ và vẻ đẹp của chất liệu bản địa."
        link="Xem tất cả"
        linkTo="/tourist/products"
      />

      <HorizontalCarousel trackClassName="product-grid" label="Sản phẩm">
        {visibleProducts.map((product) => (
          <Link className="product-card" to={product.id ? `/tourist/product/${product.id}` : "/tourist/products"} key={product.id || product.title}>
            <img src={product.image} alt={product.title} loading="lazy" />
            <div className="product-info">
              <span>{product.category}</span>
              <h3>{product.title}</h3>
              <span className="product-arrow" aria-hidden="true">↗</span>
            </div>
          </Link>
        ))}
      </HorizontalCarousel>
    </section>
  );
}

function ActivitySection({ items }) {
  const visibleActivities = items.length ? items : activities;
  return (
    <section className="section section-tinted" id="activities">
      <SectionHeading
        eyebrow="Trải nghiệm sống cùng văn hóa"
        title="Workshop văn hóa & Trải nghiệm làng nghề sắp diễn ra"
        description="Tự tay khám phá tinh hoa nghề Việt, lưu giữ dấu ấn văn hóa truyền thống."
        link="Xem tất cả hoạt động"
        linkTo="/tourist/activities"
      />

      <HorizontalCarousel trackClassName="activity-grid" label="Hoạt động trải nghiệm">
        {visibleActivities.map((activity) => (
          <article className="activity-card" key={activity.id || activity.title}>
            <div className="activity-image">
              <img src={activity.image} alt={activity.title} loading="lazy" />
              <span className="image-tag">✦ Trải nghiệm thực tế</span>
            </div>
            <div className="activity-content">
              <span className="activity-location">⌖ {activity.place}</span>
              <h3>{activity.title}</h3>
              <p>{activity.description || "Khám phá kỹ thuật truyền thống cùng nghệ nhân địa phương."}</p>
              <div className="activity-bottom">
                <div>
                  <small>Giá tham khảo từ</small>
                  <strong>{activity.price}</strong>
                </div>
                <Link className="button" to={activity.id ? `/tourist/activity/${activity.id}` : ROUTES.REGISTER}>
                  {activity.id ? "Xem hoạt động" : "Đăng ký tham gia"}
                </Link>
              </div>
            </div>
          </article>
        ))}
      </HorizontalCarousel>
    </section>
  );
}

function StorySection({ items }) {
  const visibleStories = items.length ? items : stories;

  return (
    <section className="section stories-section" id="stories">
      <SectionHeading
        eyebrow="Lắng nghe di sản"
        title="Có những câu chuyện còn mãi"
        description="Những câu chuyện về đôi bàn tay, ký ức và tình yêu dành cho nghề."
        link="Đọc thêm câu chuyện"
        linkTo="/tourist/stories"
      />

      <HorizontalCarousel trackClassName="story-grid" label="Câu chuyện văn hóa">
        {visibleStories.map((story) => (
          <Link className="story-card" to={story.id ? `/tourist/story/${story.id}` : "/tourist/stories"} key={story.id || story.title}>
            <img src={story.image} alt={story.title} loading="lazy" />
            <div className="story-content">
              <span className="story-tag">{story.tag}</span>
              <h3>{story.title}</h3>
              <p>{story.description || "Câu chuyện văn hóa được nghệ nhân gửi và công bố."}</p>
              <span className="read-more">Đọc câu chuyện <span>↗</span></span>
            </div>
          </Link>
        ))}
      </HorizontalCarousel>
    </section>
  );
}


function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-main">
        <div className="footer-brand">
          <a className="brand" href="#home">
          <img src={logoImg} alt="Tinh Hoa Việt Logo" className="brand-logo" />
            <span>
              <strong>Tinh hoa  Việt</strong>
              <small>Nền tảng di sản - Tinh hoa tương lai</small>
            </span>
          </a>
          <p>
            Hành trình kết nối những giá trị văn hóa và nghề truyền thống,
            để tinh hoa Việt tiếp tục được gìn giữ và lan tỏa.
          </p>
        </div>

        <div className="footer-column">
          <h4>Về Tinh Hoa Việt</h4>
          <a href="#home">Giới thiệu</a>
          <a href="#crafts">Làng nghề Việt</a>
          <a href="#artisans">Đội ngũ nghệ nhân</a>
          <a href="mailto:hello@honviet.vn">Liên hệ</a>
        </div>

        <div className="footer-column">
          <h4>Dành cho du khách</h4>
          <a href="#crafts">Khám phá làng nghề</a>
          <a href="#activities">Hoạt động trải nghiệm</a>
          <a href="#stories">Câu chuyện văn hóa</a>
        </div>

        <div className="footer-column">
          <h4>Hợp tác & Nghệ nhân</h4>
          <Link to={ROUTES.ARTISAN_REGISTER}>Đăng ký nghệ nhân</Link>
          <a href="mailto:hello@honviet.vn?subject=H%E1%BB%A3p%20t%C3%A1c%20c%C3%B9ng%20Tinh%20Hoa%20Vi%E1%BB%87t">Trở thành đối tác</a>
          <a href="mailto:hello@honviet.vn">Hỗ trợ</a>
        </div>
      </div>

      <div className="footer-bottom">
        <span>· Gìn giữ tinh hoa nghề Việt.</span>
        <div>
          <a href="#home">Điều khoản sử dụng</a>
          <a href="#home">Chính sách bảo mật</a>
        </div>
      </div>
    </footer>
  );
}

export default function HomePage() {
  const [liveArtisans, setLiveArtisans] = useState([]);
  const [liveCrafts, setLiveCrafts] = useState([]);
  const [liveProducts, setLiveProducts] = useState([]);
  const [liveStories, setLiveStories] = useState([]);
  const [liveActivities, setLiveActivities] = useState([]);

  useEffect(() => {
    let ignore = false;

    Promise.allSettled([
      touristContentService.getArtisans(),
      touristContentService.getTraditionalCrafts(),
      productService.getAll(),
      touristContentService.getStories(),
      artisanExperienceService.listPublic(),
    ]).then((results) => {
      if (ignore) return;

      const [artisansResult, craftsResult, productsResult, storiesResult, activitiesResult] = results;

      if (artisansResult.status === "fulfilled") {
        setLiveArtisans(artisansResult.value.map((artisan) => {
          const mediaImage = (artisan.media || [])
            .find((entry) => entry.type === "hinh_anh");
          return {
            id: `artisan-${artisan.id}`,
            name: artisan.name,
            craft: artisan.craft || "Nghề truyền thống",
            place: artisan.place || "Đang cập nhật địa điểm",
            rating: artisan.rating ? Number(artisan.rating).toFixed(1) : "",
            reviews: Number(artisan.reviews || 0),
            image: publicMediaUrl(artisan.image)
              || publicMediaUrl(mediaImage?.url)
              || logoImg,
          };
        }));
      }

      if (craftsResult.status === "fulfilled") {
        setLiveCrafts(craftsResult.value.map((craft) => ({
          id: `traditional-craft-${craft.id}`,
          title: craft.name,
          category: craft.villages || "Nghề truyền thống",
          location: craft.description || craft.origin || "Nghề truyền thống Việt Nam",
          image: publicMediaUrl(craft.image) || logoImg,
        })));
      }

      if (productsResult.status === "fulfilled") {
        setLiveProducts(productsResult.value.map((product) => {
          const image = (product.media || [])
            .filter((entry) => entry.type === "hinh_anh")
            .map((entry) => publicMediaUrl(entry.url))
            .find(Boolean);
          const price = Number(product.price);
          return {
            id: `product-${product.id}`,
            title: product.title,
            category: product.category || product.craft || "Sản phẩm thủ công",
            image: image || publicMediaUrl(product.artisan_image) || logoImg,
            price: Number.isFinite(price) && price > 0
              ? `${price.toLocaleString("vi-VN")}đ`
              : "Liên hệ",
          };
        }));
      }

      if (storiesResult.status === "fulfilled") {
        setLiveStories(storiesResult.value.map((story) => {
          const image = (story.media || [])
            .filter((entry) => entry.type === "hinh_anh")
            .map((entry) => publicMediaUrl(entry.url))
            .find(Boolean);
          return {
            id: `story-${story.id}`,
            tag: storyCategoryLabels[story.category] || story.category || "Câu chuyện văn hóa",
            title: story.title,
            image: image || publicMediaUrl(story.artisan_image) || logoImg,
            description: story.description || story.content || "",
          };
        }));
      }

      if (activitiesResult.status === "fulfilled") {
        setLiveActivities(activitiesResult.value.map((activity) => {
          const image = (activity.media || [])
            .filter((entry) => entry.type === "hinh_anh")
            .map((entry) => publicMediaUrl(entry.url))
            .find(Boolean);
          return {
            id: `activity-${activity.id}`,
            title: activity.title,
            place: activity.place || "Địa điểm đang cập nhật",
            price: activity.price ? `${Number(activity.price).toLocaleString("vi-VN")}đ` : "Liên hệ",
            image: publicMediaUrl(activity.image) || image || logoImg,
            description: activity.description || "",
          };
        }));
      }
    });

    return () => {
      ignore = true;
    };
  }, []);

  return (
    <div className="public-homepage">
      <Header />
      <main>
        <Hero />
        <ArtisanSection items={liveArtisans} />
        <CraftSection items={liveCrafts} />
        <ProductSection items={liveProducts} />
        <StorySection items={liveStories} />
        <ActivitySection items={liveActivities} />
      </main>
      <Footer />
    </div>
  );
}