import {
  BookOpen,
  CalendarDays,
  ChevronRight,
  Flag,
  Leaf,
  Package,
  Star,
  UserCheck,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import adminContentService from "../../services/adminContentService.js";
import "../../styles/AdminDashboard.css";

const metricDefinitions = [
  { label: "Tổng số tài khoản", key: "total_accounts", icon: Users, tone: "amber" },
  { label: "Nghệ nhân", key: "artisan_count", icon: UserCheck, tone: "clay" },
  { label: "Sản phẩm", key: "product_count", icon: Package, tone: "orange" },
  { label: "Nội dung văn hóa", key: "story_count", icon: BookOpen, tone: "olive" },
  { label: "Hoạt động trải nghiệm", key: "experience_count", icon: CalendarDays, tone: "clay" },
];

function formatAdminDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("vi-VN");
}

function dateTimestamp(value) {
  const timestamp = new Date(value).getTime();
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

function formatCount(value) {
  return Number(value || 0).toLocaleString("vi-VN");
}

export default function AdminOverviewPage() {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;
    adminContentService.getOverview()
      .then((data) => {
        if (!data || !data.metrics) {
          throw new Error("Máy chủ trả về dữ liệu tổng quan không đúng định dạng.");
        }
        if (!ignore) setOverview(data);
      })
      .catch((requestError) => {
        if (!ignore) setError(requestError.message || "Không thể tải dữ liệu tổng quan.");
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, []);

  const monthlyRows = overview?.monthlyRegistrations || [];
  const monthlyMap = new Map();
  monthlyRows.forEach((row) => {
    const month = monthlyMap.get(row.month_key) || {
      month: row.month_key,
      visitors: 0,
      artisans: 0,
    };
    if (row.role === "du_khach") month.visitors = Number(row.count) || 0;
    if (row.role === "nghe_nhan") month.artisans = Number(row.count) || 0;
    monthlyMap.set(row.month_key, month);
  });
  const months = Array.from(monthlyMap.values());
  const highestRegistrationCount = Math.max(
    0,
    ...months.map((month) => month.visitors + month.artisans)
  );
  const registrationStep = Math.max(1, Math.ceil(highestRegistrationCount / 4));
  const registrationScale = registrationStep * 4;
  const registrationLabels = [
    registrationScale,
    registrationStep * 3,
    registrationStep * 2,
    registrationStep,
    0,
  ];

  const topCrafts = overview?.topCrafts || [];
  const highestCraftCount = Math.max(0, ...topCrafts.map((craft) => Number(craft.artisan_count) || 0));
  const newArtisans = overview?.newArtisans || [];
  const pendingContent = overview?.pendingContent || [];
  const recentActivities = [
    ...newArtisans.map((person) => ({
      id: `artisan-${person.id}`,
      icon: UserCheck,
      kind: "artisan",
      title: `Nghệ nhân ${person.name} vừa đăng ký`,
      detail: [person.craft, person.village, person.location].filter(Boolean).join(" · ") || "Hồ sơ nghệ nhân mới",
      createdAt: person.created_at,
    })),
    ...pendingContent.map((item) => ({
      id: `pending-${item.category}-${item.id}`,
      icon: Flag,
      kind: "pending",
      title: `${item.category}: “${item.name}” chờ duyệt`,
      detail: `Đăng bởi: ${item.artisan || "Nghệ nhân"}`,
      createdAt: item.created_at,
    })),
  ].sort((first, second) => dateTimestamp(second.createdAt) - dateTimestamp(first.createdAt)).slice(0, 4);

  return (
    <div className="admin-overview">
      {error && <p className="admin-overview-error" role="alert">{error}</p>}

      <section className="admin-welcome">
        <div className="admin-welcome-copy">
          <h2><span className="admin-welcome-seal"><Leaf size={22} strokeWidth={2.8} /></span>Cùng gìn giữ và lan tỏa giá trị văn hóa Việt</h2>
          <p>Kết nối du khách, nghệ nhân và làng nghề truyền thống</p>
        </div>
      </section>

      <section className="admin-metrics" aria-label="Thống kê tổng quan">
        {metricDefinitions.map(({ label, key, icon: Icon, tone }) => (
          <article className="admin-metric-card" key={key}>
            <span className={`admin-metric-icon ${tone}`}><Icon size={20} /></span>
            <div className="admin-metric-copy">
              <span className="admin-metric-label">{label}</span>
              <strong>{overview ? formatCount(overview.metrics[key]) : "—"}</strong>
              {loading && <small>Đang tải...</small>}
            </div>
          </article>
        ))}
      </section>

      <section className="admin-overview-middle">
        <article className="admin-panel admin-registration-panel">
          <div className="admin-panel-heading">
            <h3><span className="admin-heading-icon"><Users size={15} /></span>Thống kê tổng quan</h3>
            <span className="admin-subtle-button">12 tháng gần nhất</span>
          </div>
          <div
            className="admin-registration-chart"
            role="img"
            aria-label={`Đăng ký theo tháng: ${months.reduce((sum, month) => sum + month.visitors + month.artisans, 0)} tài khoản mới trong 12 tháng gần nhất`}
          >
            <div className="admin-chart-y-labels">
              {registrationLabels.map((label, index) => <span key={`${label}-${index}`}>{formatCount(label)}</span>)}
            </div>
            <div className="admin-registration-plot">
              <div className="admin-chart-legend">
                <span><i className="visitor-dot" />Du khách</span>
                <span><i className="artisan-dot" />Nghệ nhân</span>
              </div>
              <div className="admin-chart-gridlines"><i /><i /><i /><i /><i /></div>
              <div className="admin-month-columns">
                {months.map((month) => (
                  <div className="admin-month-column" key={month.month}>
                    <span
                      className="admin-stacked-bar"
                      style={{
                        "--visitor-height": `${(month.visitors / registrationScale) * 100}%`,
                        "--artisan-height": `${(month.artisans / registrationScale) * 100}%`,
                      }}
                      title={`${month.month}: ${month.visitors} du khách, ${month.artisans} nghệ nhân`}
                    >
                      <i />
                      <b />
                    </span>
                    <small>T{Number(month.month.slice(5, 7))}</small>
                  </div>
                ))}
              </div>
            </div>
          </div>
          {!loading && months.length === 0 && (
            <p className="admin-overview-empty">{error ? "Không thể tải biểu đồ." : "Chưa có dữ liệu đăng ký."}</p>
          )}
        </article>

        <article className="admin-panel admin-craft-panel">
          <div className="admin-panel-heading">
            <div>
              <h3><span className="admin-heading-icon gold"><Star size={15} /></span>Nghề có nhiều nghệ nhân</h3>
              <p>Thống kê theo hồ sơ liên kết trong cơ sở dữ liệu</p>
            </div>
          </div>
          <div className="admin-popular-list">
            {topCrafts.map((craft) => {
              const count = Number(craft.artisan_count) || 0;
              const width = highestCraftCount ? (count / highestCraftCount) * 100 : 0;
              return (
                <div className="admin-popular-row" key={craft.id}>
                  {craft.image
                    ? <img src={craft.image} alt="" loading="lazy" />
                    : <span className="admin-popular-placeholder"><Leaf size={15} /></span>}
                  <strong>{craft.name}</strong>
                  <span className="admin-popular-track"><i style={{ width: `${width}%` }} /></span>
                  <b>{formatCount(count)}</b>
                </div>
              );
            })}
            {!loading && topCrafts.length === 0 && (
              <p className="admin-overview-empty">{error ? "Không thể tải dữ liệu nghề." : "Chưa có nghề truyền thống."}</p>
            )}
          </div>
        </article>
      </section>

      <section className="admin-overview-bottom">
        <article className="admin-panel">
          <div className="admin-panel-heading">
            <h3><span className="admin-heading-icon"><Users size={15} /></span>Hoạt động gần đây</h3>
            <Link to="/admin/artisans">Xem nghệ nhân <ChevronRight size={13} /></Link>
          </div>
          <div className="admin-activity-list">
            {recentActivities.map((activity) => {
              const ActivityIcon = activity.icon;
              return (
                <div className="admin-activity-row" key={activity.id}>
                  <span className={`admin-activity-icon ${activity.kind}`}><ActivityIcon size={15} /></span>
                  <div><strong>{activity.title}</strong><small>{activity.detail}</small></div>
                  <time>{formatAdminDate(activity.createdAt)}</time>
                </div>
              );
            })}
            {!loading && recentActivities.length === 0 && (
              <p className="admin-overview-empty">{error ? "Không thể tải hoạt động." : "Chưa có hoạt động gần đây."}</p>
            )}
          </div>
        </article>

        <article className="admin-panel">
          <div className="admin-panel-heading">
            <h3><span className="admin-heading-icon gold"><Star size={15} /></span>Danh sách nhanh</h3>
          </div>
          <div className="admin-quick-links">
            <Link to="/admin/artisans"><UserCheck size={18} /><span>Quản lý nghệ nhân</span><ChevronRight size={15} /></Link>
            <Link to="/admin/products"><Package size={18} /><span>Quản lý sản phẩm</span><ChevronRight size={15} /></Link>
            <Link to="/admin/stories"><BookOpen size={18} /><span>Kiểm duyệt nội dung</span><ChevronRight size={15} /></Link>
            <Link to="/admin/reviews"><Star size={18} /><span>Quản lý đánh giá</span><ChevronRight size={15} /></Link>
          </div>
        </article>
      </section>
    </div>
  );
}
