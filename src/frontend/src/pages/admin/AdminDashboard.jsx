import {
  Activity,
  AlertTriangle,
  Archive,
  BadgeCheck,
  BookOpen,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleUserRound,
  ClipboardList,
  Eye,
  FileImage,
  Flag,
  FolderOpen,
  Leaf,
  Link2,
  Lock,
  Package,
  Pencil,
  Plus,
  Search,
  Shield,
  Sparkles,
  Star,
  Trash2,
  Unlock,
  UserCheck,
  Users,
  Video,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { adminNavigation, AdminHeader, AdminSidebar } from "../../components/common/AdminNar.jsx";
import adminAccountService from "../../services/adminAccountService.js";
import adminContentService from "../../services/adminContentService.js";
import productService from "../../services/productService.js";
import artisanProfileService, { getProfileImageUrl } from "../../services/artisanProfileService.js";
import { parseActivityRequirements } from "../../utils/experienceDetails.js";
import craftCategories from "../../utils/craftCategories.js";
import "../../styles/AdminDashboard.css";

const toastVariants = {
  success: { icon: BadgeCheck, className: "success" },
  warning: { icon: AlertTriangle, className: "warning" },
  hide: { icon: Archive, className: "hide" },
  show: { icon: Eye, className: "show" },
  lock: { icon: Lock, className: "lock" },
  unlock: { icon: Unlock, className: "unlock" },
  delete: { icon: Trash2, className: "delete" },
  approve: { icon: BadgeCheck, className: "approve" },
  reject: { icon: X, className: "reject" },
  error: { icon: X, className: "error" },
};

// eslint-disable-next-line react-refresh/only-export-components
export const pageDefinitions = {
  accounts: {
    title: "Quản lý tài khoản",
    addLabel: "Thêm tài khoản",
    description: "Theo dõi và quản lý tài khoản trên hệ thống Tinh Hoa Việt.",
    searchPlaceholder: "Tìm họ tên, email hoặc số điện thoại...",
    filterLabel: "Vai trò",
    filterKey: "role",
    filterOptions: ["Quản trị viên", "Nghệ nhân", "Du khách"],
    fields: ["name", "email", "phone", "role", "created", "status"],
    columns: [
      ["name", "Họ và tên"], ["email", "Email"], ["phone", "Số điện thoại"],
      ["role", "Vai trò"], ["created", "Ngày tạo"], ["status", "Trạng thái"],
    ],
  },
  artisans: {
    title: "Quản lý nghệ nhân",
    addLabel: "Thêm nghệ nhân",
    description: "Xem hồ sơ, xác minh và quản lý cộng đồng nghệ nhân.",
    searchPlaceholder: "Tìm nghệ nhân, nghề hoặc địa phương...",
    filterLabel: "Xác minh",
    filterKey: "verification",
    filterOptions: ["Đã xác minh", "Chờ xác minh", "Từ chối"],
    fields: ["name", "craft", "village", "location", "experience", "bio", "journey", "products", "stories", "activities", "verification", "status"],
    columns: [
      ["name", "Nghệ nhân"], ["craft", "Nghề truyền thống"], ["village", "Làng nghề"],
      ["location", "Địa phương"], ["verification", "Xác minh"], ["status", "Tài khoản"],
    ],
  },
  crafts: {
    title: "Quản lý nghề truyền thống",
    description: "Lưu giữ thông tin về nghề và những làng nghề Việt Nam.",
    searchPlaceholder: "Tìm tên nghề hoặc danh mục...",
    filterLabel: "Danh mục nghề",
    filterKey: "category",
    filterOptions: [],
    fields: ["name", "category", "description", "history", "value", "process", "characteristics", "image", "video", "villageIds"],
    columns: [
      ["code", "Mã nghề"], ["name", "Tên nghề"], ["category", "Danh mục"],
      ["village", "Làng nghề liên quan"], ["description", "Giới thiệu"], ["status", "Trạng thái"],
    ],
    addLabel: "Thêm nghề",
  },
  villages: {
    title: "Quản lý làng nghề",
    addLabel: "Thêm làng nghề",
    description: "Quản lý thông tin làng nghề, địa phương và các nghề truyền thống liên kết.",
    searchPlaceholder: "Tìm tên làng nghề hoặc địa phương...",
    filterLabel: "Trạng thái",
    filterKey: "province",
    filterOptions: [],
    fields: ["name", "commune", "province", "address", "description", "history", "craftIds", "activities", "cultural_value", "image", "video", "visitor_info"],
    columns: [
      ["code", "Mã làng nghề"], ["name", "Tên làng nghề"], ["commune", "Xã/phường"],
      ["province", "Tỉnh/thành phố"], ["crafts", "Nghề liên quan"],
    ],
  },
  craftRequests: {
    title: "Đề nghị bổ sung nghề",
    description: "Tiếp nhận, phê duyệt hoặc từ chối đề nghị thêm nghề truyền thống từ nghệ nhân.",
    searchPlaceholder: "Tìm tên nghề hoặc nghệ nhân...",
    filterLabel: "Trạng thái",
    filterKey: "status",
    filterOptions: ["Chờ duyệt", "Đã duyệt", "Từ chối"],
    fields: ["name", "artisan", "category", "description", "origin", "cultural_value", "productionProcess", "characteristics", "image", "startYear", "careerJourney", "status", "rejectionReason"],
    columns: [
      ["name", "Nghề đề nghị"], ["artisan", "Nghệ nhân"], ["category", "Danh mục"],
      ["created", "Ngày gửi"], ["status", "Trạng thái"],
    ],
  },
  products: {
    title: "Quản lý sản phẩm",
    addLabel: "Thêm sản phẩm",
    description: "Kiểm duyệt sản phẩm thủ công do nghệ nhân đăng tải.",
    searchPlaceholder: "Tìm sản phẩm hoặc nghệ nhân...",
    filterLabel: "Trạng thái",
    filterKey: "status",
    filterOptions: ["Đã duyệt", "Chờ duyệt", "Bản nháp", "Đã ẩn"],
    fields: ["name", "artisan", "category", "craft", "price", "material", "process", "description", "image", "video", "created", "status"],
    columns: [
      ["name", "Sản phẩm"], ["artisan", "Nghệ nhân"], ["category", "Danh mục"],
      ["price", "Giá tham khảo"], ["created", "Ngày đăng"], ["status", "Trạng thái"],
    ],
  },
  stories: {
    title: "Quản lý nội dung văn hóa",
    addLabel: "Thêm bài viết",
    description: "Kiểm duyệt câu chuyện và kiến thức văn hóa truyền thống.",
    searchPlaceholder: "Tìm tiêu đề, nghệ nhân hoặc chủ đề...",
    filterLabel: "Trạng thái",
    filterKey: "status",
    filterOptions: ["Đã duyệt", "Chờ duyệt", "Bản nháp", "Đã ẩn"],
    fields: ["name", "artisan", "craft", "topic", "created", "image", "summary", "content", "status"],
    columns: [
      ["name", "Tiêu đề"], ["artisan", "Nghệ nhân"], ["topic", "Chủ đề"],
      ["created", "Ngày đăng"], ["status", "Trạng thái"],
    ],
  },
  experiences: {
    title: "Quản lý hoạt động trải nghiệm",
    addLabel: "Thêm hoạt động",
    description: "Theo dõi và kiểm duyệt các hoạt động giao lưu làng nghề.",
    searchPlaceholder: "Tìm hoạt động, nghệ nhân hoặc địa điểm...",
    filterLabel: "Trạng thái",
    filterKey: "status",
    filterOptions: ["Đã duyệt", "Chờ duyệt", "Bản nháp", "Tạm ngưng", "Đã ẩn"],
    fields: ["name", "artisan", "craft", "village", "location", "duration", "schedule", "capacity", "created", "description", "requirements", "image", "status"],
    columns: [
      ["name", "Tên hoạt động"], ["artisan", "Nghệ nhân"], ["location", "Địa điểm"],
      ["duration", "Thời lượng"], ["schedule", "Thời gian"], ["capacity", "Số người"], ["status", "Trạng thái"],
    ],
  },
  media: {
    title: "Thư viện hình ảnh và video",
    description: "Quản lý hình ảnh và video do nghệ nhân hoặc du khách đăng tải.",
    searchPlaceholder: "Tìm tên tệp, người đăng hoặc nội dung liên quan...",
    filterLabel: "Loại nội dung",
    filterKey: "type",
    filterOptions: ["Hình ảnh", "Video"],
    fields: ["name", "type", "uploader", "relatedContent", "caption", "created", "status", "image", "video"],
    columns: [
      ["name", "Tệp phương tiện"], ["type", "Loại"], ["uploader", "Người đăng"],
      ["relatedContent", "Nội dung liên quan"], ["created", "Ngày tải lên"], ["status", "Trạng thái"],
    ],
  },
  reviews: {
    title: "Quản lý đánh giá",
    description: "Theo dõi phản hồi của du khách và xử lý nhận xét không phù hợp.",
    searchPlaceholder: "Tìm du khách, nghệ nhân hoặc nhận xét...",
    filterLabel: "Số sao",
    filterKey: "rating",
    filterOptions: ["5 sao", "4 sao", "3 sao", "2 sao", "1 sao"],
    fields: ["visitor", "subject", "rating", "comment", "created", "status"],
    columns: [
      ["visitor", "Du khách"], ["subject", "Được đánh giá"], ["rating", "Số sao"],
      ["comment", "Nhận xét"], ["created", "Ngày đánh giá"], ["status", "Trạng thái"],
    ],
  },
  reports: {
    title: "Kiểm duyệt nội dung vi phạm",
    description: "Tiếp nhận báo cáo và xử lý nội dung được cộng đồng phản ánh.",
    searchPlaceholder: "Tìm nội dung, người đăng hoặc lý do...",
    filterLabel: "Trạng thái",
    filterKey: "status",
    filterOptions: ["Chờ xử lý", "Đã duyệt", "Đã ẩn", "Đã xóa", "Không vi phạm"],
    fields: ["name", "type", "author", "reason", "reported", "status"],
    columns: [
      ["name", "Nội dung bị báo cáo"], ["type", "Phân loại"], ["author", "Người đăng"],
      ["reason", "Lý do báo cáo"], ["reported", "Thời gian"], ["status", "Trạng thái"],
    ],
  },
};

const initialData = {
  accounts: [],
  artisans: [],
  crafts: [
    { id: 1, code: "NN001", name: "Gốm Bát Tràng", village: "Làng gốm Bát Tràng", location: "Gia Lâm, Hà Nội", history: "Di sản gốm hơn 700 năm bên dòng sông Hồng.", process: "Tạo dáng, phơi, tráng men và nung lò.", value: "Tinh hoa đất Việt", image: "https://images.unsplash.com/photo-1565193566173-7a0ee3dbe261?auto=format&fit=crop&w=700&q=80", status: "Đang hoạt động" },
    { id: 2, code: "NN002", name: "Dệt lụa Vạn Phúc", village: "Làng lụa Vạn Phúc", location: "Hà Đông, Hà Nội", history: "Làng nghề dệt lụa lâu đời của xứ Đoài.", process: "Ươm tơ, mắc cửi và dệt lụa.", value: "Nét đẹp tơ tằm", image: "https://images.unsplash.com/photo-1600166898405-da9535204843?auto=format&fit=crop&w=700&q=80", status: "Đang hoạt động" },
    { id: 3, code: "NN003", name: "Mây tre đan Phú Vinh", village: "Làng mây tre Phú Vinh", location: "Chương Mỹ, Hà Nội", history: "Nghề đan lát được gìn giữ qua nhiều thế hệ.", process: "Chẻ nan, xử lý vật liệu và đan tạo hình.", value: "Sáng tạo từ thiên nhiên", image: "https://images.unsplash.com/photo-1452860606245-08befc0ff44b?auto=format&fit=crop&w=700&q=80", status: "Đang hoạt động" },
    { id: 4, code: "NN004", name: "Tranh Đông Hồ", village: "Làng tranh Đông Hồ", location: "Thuận Thành, Bắc Ninh", history: "Dòng tranh dân gian in mộc bản trên giấy điệp.", process: "Khắc ván, quét màu và in tranh.", value: "Tranh dân gian Việt", image: "https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=700&q=80", status: "Chờ duyệt" },
  ],
  villages: [],
  craftRequests: [],
  products: [
    { id: 1, name: "Bình gốm men tro", artisan: "Nguyễn Hoàng An", craft: "Gốm Bát Tràng", material: "Đất sét, men tro", image: "https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=700&q=80", created: "12/10/2026", status: "Đã duyệt", description: "Bình gốm tạo hình thủ công, phủ men tro truyền thống.", process: "Tạo dáng trên bàn xoay, phủ men và nung." },
    { id: 2, name: "Khăn lụa hoa sen", artisan: "Trần Thị Hương", craft: "Dệt lụa Vạn Phúc", material: "Tơ tằm tự nhiên", image: "https://images.unsplash.com/photo-1600166898405-da9535204843?auto=format&fit=crop&w=700&q=80", created: "11/10/2026", status: "Chờ duyệt", description: "Khăn lụa dệt tay với họa tiết hoa sen.", process: "Ươm tơ và dệt trên khung cửi truyền thống." },
    { id: 3, name: "Giỏ mây đan tay", artisan: "Lê Văn Bình", craft: "Mây tre đan Phú Vinh", material: "Mây tự nhiên", image: "https://images.unsplash.com/photo-1452860606245-08befc0ff44b?auto=format&fit=crop&w=700&q=80", created: "10/10/2026", status: "Đã duyệt", description: "Giỏ đan thủ công, nhẹ và bền.", process: "Chọn mây, chẻ nan và đan tạo hình." },
    { id: 4, name: "Nón lá bài thơ", artisan: "Phạm Thị Liên", craft: "Nón lá Huế", material: "Lá cọ, tre", image: "https://images.unsplash.com/photo-1493106641515-6b5631de4bb9?auto=format&fit=crop&w=700&q=80", created: "09/10/2026", status: "Đã ẩn", description: "Nón lá xứ Huế với hình ảnh ẩn hiện khi soi nắng.", process: "Vót vành tre, xếp lá và khâu nón." },
  ],
  stories: [
    { id: 1, name: "Giữ hồn đất trong từng dáng gốm", artisan: "Nguyễn Hoàng An", topic: "Nghề gốm", created: "12/10/2026", content: "Câu chuyện về tình yêu đất và lửa trong mỗi mẻ gốm Bát Tràng.", value: "Sự kiên nhẫn và tinh thần tiếp nối nghề.", status: "Đã duyệt" },
    { id: 2, name: "Tiếng thoi đưa bên khung cửi", artisan: "Trần Thị Hương", topic: "Nghề dệt", created: "11/10/2026", content: "Ký ức tuổi thơ gắn với khung cửi và tiếng thoi đưa.", value: "Gìn giữ nghề dệt lụa của quê hương.", status: "Chờ duyệt" },
    { id: 3, name: "Màu xanh từ những nan tre", artisan: "Lê Văn Bình", topic: "Nghề đan", created: "08/10/2026", content: "Câu chuyện về người thợ và nguyên liệu mây tre gần gũi.", value: "Sống hài hòa cùng thiên nhiên.", status: "Đã duyệt" },
  ],
  experiences: [
    { id: 1, name: "Một ngày làm thợ gốm", artisan: "Nguyễn Hoàng An", location: "Bát Tràng, Hà Nội", duration: "3 giờ", schedule: "Thứ 7, Chủ nhật", capacity: "12 người", status: "Đã duyệt", description: "Trải nghiệm tạo hình và trang trí gốm cùng nghệ nhân.", requirements: "Trang phục gọn gàng; trẻ em cần có người lớn đi cùng." },
    { id: 2, name: "Dệt lụa cùng nghệ nhân", artisan: "Trần Thị Hương", location: "Vạn Phúc, Hà Nội", duration: "2 giờ", schedule: "Theo lịch hẹn", capacity: "8 người", status: "Chờ duyệt", description: "Tìm hiểu tơ tằm và thử dệt trên khung cửi.", requirements: "Đăng ký trước ít nhất một ngày." },
    { id: 3, name: "Đan giỏ tre truyền thống", artisan: "Lê Văn Bình", location: "Phú Vinh, Hà Nội", duration: "2,5 giờ", schedule: "Thứ 6 hằng tuần", capacity: "10 người", status: "Đã duyệt", description: "Tự tay đan một món đồ lưu niệm từ mây tre.", requirements: "Phù hợp với khách từ 10 tuổi trở lên." },
  ],
  media: [],
  reviews: [],
  reports: [
    { id: 1, name: "Bình luận về sản phẩm gốm", type: "Đánh giá", author: "Tài khoản khách ẩn danh", reason: "Ngôn từ không phù hợp", reported: "12/10/2026 · 09:30", status: "Chờ xử lý" },
    { id: 2, name: "Video giới thiệu sản phẩm", type: "Video", author: "Tài khoản nghệ nhân", reason: "Nội dung không liên quan", reported: "11/10/2026 · 15:20", status: "Chờ xử lý" },
    { id: 3, name: "Bài viết về làng nghề", type: "Câu chuyện văn hóa", author: "Người dùng cộng đồng", reason: "Báo cáo nhầm nội dung", reported: "10/10/2026 · 11:10", status: "Không vi phạm" },
  ],
};

function formatAccountRole(value) {
  const normalized = String(value || "").toLowerCase();
  return ({
    quan_tri: "Quản trị viên",
    admin: "Quản trị viên",
    nghe_nhan: "Nghệ nhân",
    artisans: "Nghệ nhân",
    du_khach: "Du khách",
    visitor: "Du khách",
  })[normalized] || value || "Chưa rõ";
}

function formatAccountStatus(value) {
  const normalized = String(value || "").toLowerCase();
  if (["hoat_dong", "active", "hoạt động"].includes(normalized)) return "Hoạt động";
  if (["bi_khoa", "locked", "suspended", "bị khóa"].includes(normalized)) return "Bị khóa";
  return "Chưa rõ";
}

function formatAdminDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("vi-VN");
}

function mapAdminCraft(item) {
  return {
    id: item.id,
    code: item.code || `NT${String(item.id).padStart(3, "0")}`,
    name: item.name || "Nghề truyền thống",
    category: item.category || "",
    description: item.description || "",
    village: item.village || "",
    villageIds: item.village_ids || [],
    location: item.location || "",
    history: item.history || "",
    process: item.process || "",
    value: item.value || "",
    characteristics: item.characteristics || "",
    image: item.image || "",
    video: item.video || "",
    submittedBy: item.submitted_by || "",
    submittedStartYear: item.submitted_start_year || "",
    submittedJourney: item.submitted_career_journey || "",
    status: ({ hoat_dong: "Đang hoạt động", tam_ngung: "Đã ẩn" })[item.status] || item.status || "Chưa rõ",
  };
}

function formatExperienceDuration(minutes) {
  const totalMinutes = Number(minutes);
  if (!Number.isFinite(totalMinutes) || totalMinutes <= 0) return "";
  const hours = Math.floor(totalMinutes / 60);
  const remainder = totalMinutes % 60;
  return [hours ? `${hours} giờ` : "", remainder ? `${remainder} phút` : ""].filter(Boolean).join(" ");
}

const overviewMetrics = [
  { label: "Tổng số tài khoản", value: "2.486", change: "+12,8%", icon: Users, tone: "brown" },
  { label: "Nghệ nhân", value: "186", change: "+8,2%", icon: UserCheck, tone: "green" },
  { label: "Du khách", value: "2.298", change: "+14,1%", icon: CircleUserRound, tone: "gold" },
  { label: "Nghề truyền thống", value: "48", change: "+3 nghề", icon: Leaf, tone: "green" },
  { label: "Sản phẩm", value: "1.352", change: "+9,6%", icon: Package, tone: "brown" },
  { label: "Câu chuyện văn hóa", value: "328", change: "+6,4%", icon: BookOpen, tone: "gold" },
  { label: "Hoạt động trải nghiệm", value: "74", change: "+5 hoạt động", icon: CalendarDays, tone: "green" },
  { label: "Đánh giá", value: "896", change: "+11,2%", icon: Star, tone: "gold" },
];

const registrationBars = [
  ["T5", 38], ["T6", 55], ["T7", 44], ["T8", 72], ["T9", 61], ["T10", 89],
];
const contentBars = [
  ["Sản phẩm", 80], ["Câu chuyện", 54], ["Trải nghiệm", 36], ["Hình ảnh", 68],
];

const initialActivity = [
  { text: "Đã xác minh hồ sơ nghệ nhân Nguyễn Hoàng An", time: "10 phút trước" },
  { text: "Đã duyệt câu chuyện “Giữ hồn đất trong từng dáng gốm”", time: "35 phút trước" },
  { text: "Tài khoản Trần Minh Châu vừa đăng ký", time: "1 giờ trước" },
  { text: "Đã ẩn một đánh giá bị báo cáo", time: "2 giờ trước" },
];

function getStatusTone(status = "") {
  if (/đã duyệt|đã xác minh|hoạt động|hiển thị|không vi phạm/i.test(status)) return "success";
  if (/chờ|đợi/i.test(status)) return "pending";
  if (/khóa|từ chối|ẩn|xóa|vi phạm/i.test(status)) return "danger";
  return "neutral";
}

// eslint-disable-next-line no-unused-vars
function DashboardOverview({ records, activities }) {
  return (
    <div className="admin-overview">
      <section className="admin-welcome">
        <div>
          <span className="admin-eyebrow"><Sparkles size={14} /> KHÔNG GIAN QUẢN TRỊ</span>
          <h2>Gìn giữ tinh hoa, kết nối cộng đồng.</h2>
          <p>Chúc bạn một ngày làm việc hiệu quả. Cùng quản lý và lan tỏa những giá trị nghề Việt.</p>
        </div>

      </section>

      <section className="admin-metrics" aria-label="Thống kê tổng quan">
        {overviewMetrics.map(({ label, value, change, icon: Icon, tone }) => (
          <article className="admin-metric-card" key={label}>
            <div className="admin-metric-top"><span>{label}</span><span className={`admin-metric-icon ${tone}`}><Icon size={18} /></span></div>
            <strong>{value}</strong>
            <small><span>↗ {change}</span> so với tháng trước</small>
          </article>
        ))}
      </section>

      <section className="admin-chart-grid">
        <article className="admin-panel admin-chart-panel">
          <div className="admin-panel-heading"><div><h3>Tài khoản đăng ký</h3><p>Tăng trưởng trong 6 tháng gần nhất</p></div><span className="admin-chart-total">+12,8%</span></div>
          <div className="admin-bar-chart" aria-label="Biểu đồ tài khoản đăng ký theo tháng">
            {registrationBars.map(([month, height]) => <div className="admin-bar-column" key={month}><span className="admin-bar-value">{height}</span><div className="admin-bar-track"><span style={{ height: `${height}%` }} /></div><small>{month}</small></div>)}
          </div>
          <div className="admin-chart-legend"><span /><small>Tài khoản mới</small></div>
        </article>
        <article className="admin-panel admin-chart-panel">
          <div className="admin-panel-heading"><div><h3>Nội dung được đăng tải</h3><p>Tổng quan nội dung cộng đồng chia sẻ</p></div><button className="admin-subtle-button" type="button">Tháng này <ChevronDown size={14} /></button></div>
          <div className="admin-content-bars">{contentBars.map(([label, percent], index) => <div className="admin-content-bar" key={label}><div><span>{label}</span><strong>{[342, 128, 74, 246][index]}</strong></div><span className="admin-progress-track"><span style={{ width: `${percent}%` }} /></span></div>)}</div>
          <div className="admin-chart-legend"><span className="admin-legend-gold" /><small>Nội dung mới trong tháng</small></div>
        </article>
      </section>

      <section className="admin-overview-lists">
        <article className="admin-panel">
          <div className="admin-panel-heading"><div><h3>Nghệ nhân mới đăng ký</h3><p>Hồ sơ đang chờ quản trị viên kiểm tra</p></div><Link to="/admin/artisans">Xem tất cả <ChevronRight size={14} /></Link></div>
          <div className="admin-compact-list">
            {records.artisans.slice(0, 3).map((person) => <div className="admin-compact-row" key={person.id}><span className="admin-avatar">{person.name.split(" ").slice(-1)[0].slice(0, 1)}</span><div><strong>{person.name}</strong><small>{person.craft} · {person.location}</small></div><span className={`admin-status ${getStatusTone(person.verification)}`}>{person.verification}</span></div>)}
          </div>
        </article>
        <article className="admin-panel">
          <div className="admin-panel-heading"><div><h3>Nội dung chờ kiểm duyệt</h3><p>Nội dung đang cần xem xét</p></div><Link to="/admin/reports">Xem tất cả <ChevronRight size={14} /></Link></div>
          <div className="admin-compact-list">
            {records.reports.filter((item) => item.status === "Chờ xử lý").slice(0, 3).map((item) => <div className="admin-compact-row" key={item.id}><span className="admin-compact-icon"><Flag size={16} /></span><div><strong>{item.name}</strong><small>{item.type} · {item.reason}</small></div><span className="admin-status pending">Chờ xử lý</span></div>)}
          </div>
        </article>
      </section>

      <section className="admin-overview-lists">
        <article className="admin-panel">
          <div className="admin-panel-heading"><div><h3>Đánh giá mới nhất</h3><p>Phản hồi gần đây từ du khách</p></div><Link to="/admin/reviews">Xem tất cả <ChevronRight size={14} /></Link></div>
          <div className="admin-review-list">{records.reviews.slice(0, 3).map((review) => <div className="admin-review-row" key={review.id}><div className="admin-review-heading"><strong>{review.visitor}</strong><span className="admin-stars">★ {review.rating}</span></div><p>{review.comment}</p><small>{review.subject} · {review.created}</small></div>)}</div>
        </article>
        <article className="admin-panel">
          <div className="admin-panel-heading"><div><h3>Hoạt động quản trị</h3><p>Các cập nhật mới nhất trên hệ thống</p></div><Activity size={17} /></div>
          <div className="admin-timeline">{activities.map((item, index) => <div className="admin-timeline-row" key={`${item.text}-${index}`}><span className="admin-timeline-dot" /><div><p>{item.text}</p><small>{item.time}</small></div></div>)}</div>
        </article>
      </section>
    </div>
  );
}

function parseEvidenceUrl(value) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol)) return null;
    return { href: url.href, pathname: url.pathname.toLowerCase() };
  } catch {
    return null;
  }
}

function ExperienceDetailView({ record, onClose }) {
  const parsedRequirements = parseActivityRequirements(record.requirements);
  const images = [...new Set([record.image, ...(record.gallery || [])].filter(Boolean))];
  const videos = (record.media || []).filter((item) => String(item.type).toLowerCase() === "video");
  const fields = [
    ["Nghệ nhân tổ chức", record.artisan],
    ["Nghề truyền thống", record.craft],
    ["Làng nghề", record.village],
    ["Địa điểm", record.location],
    ["Thời lượng", record.duration],
    ["Số người tối đa", record.capacity],
    ["Thời gian tổ chức", record.schedule],
    ["Mô tả hoạt động", record.description],
    ["Yêu cầu tham gia", parsedRequirements.requirements || "Phù hợp mọi lứa tuổi"],
    ["Vật liệu cần chuẩn bị", parsedRequirements.preparation || "Xưởng cung cấp dụng cụ và vật liệu"],
    ["Lưu ý cho du khách", parsedRequirements.notes || "Tuân thủ hướng dẫn của nghệ nhân"],
    ["Trạng thái", record.status],
    ["Ngày tạo", record.created],
  ];

  return (
    <>
      {(images.length > 0 || videos.length > 0) ? (
        <div className="admin-experience-media" aria-label="Hình ảnh và video hoạt động">
          {images.map((url, index) => (
            <figure key={`${url}-${index}`}>
              <img src={url} alt={`${record.name} - hình ${index + 1}`} />
              <figcaption>{index === 0 ? "Ảnh đại diện" : `Ảnh ${index + 1}`}</figcaption>
            </figure>
          ))}
          {videos.map((item, index) => (
            <figure key={`${item.id || item.url}-${index}`}>
              <video controls preload="metadata" src={item.url} aria-label={`${record.name} - video ${index + 1}`} />
              <figcaption>{item.caption || `Video ${index + 1}`}</figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <p className="admin-experience-no-media">Hoạt động chưa có hình ảnh hoặc video.</p>
      )}
      <div className="admin-detail-list admin-experience-detail-list">
        {fields.map(([label, value]) => (
          <div key={label}>
            <span>{label}</span>
            <strong className={label === "Mô tả hoạt động" || label === "Yêu cầu tham gia" || label === "Vật liệu cần chuẩn bị" || label === "Lưu ý cho du khách" ? "admin-experience-copy" : ""}>
              {value || "Chưa cập nhật"}
            </strong>
          </div>
        ))}
      </div>
      <div className="admin-modal-actions">
        <button className="admin-primary-button" type="button" onClick={onClose}>Đóng</button>
      </div>
    </>
  );
}

function parseYouTubeVideoUrl(value) {
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase().replace(/^www\./, "");
    if (hostname === "youtu.be") {
      return { isYouTube: true, videoId: url.pathname.slice(1).split("/")[0] || null };
    }
    if (["youtube.com", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com"].includes(hostname)) {
      const videoId = url.searchParams.get("v")
        || (url.pathname.startsWith("/embed/") ? url.pathname.split("/")[2] : null)
        || (url.pathname.startsWith("/shorts/") ? url.pathname.split("/")[2] : null)
        || (url.pathname.startsWith("/live/") ? url.pathname.split("/")[2] : null);
      return { isYouTube: true, videoId: videoId || null };
    }
  } catch {
    return { isYouTube: false, videoId: null };
  }
  return { isYouTube: false, videoId: null };
}

function CraftDetailView({ record, onClose }) {
  const youtubeVideo = parseYouTubeVideoUrl(record.video || "");
  const detailCards = [
    ["Lịch sử, nguồn gốc", record.history],
    ["Quy trình sản xuất", record.process],
    ["Giá trị văn hóa", record.value],
    ["Đặc trưng nghề", record.characteristics],
    ["Làng nghề liên quan", record.village],
    ["Địa phương / địa điểm", record.location],
  ].filter(([, value]) => String(value || "").trim());
  const artisanDetails = [
    record.submittedBy && `Nghệ nhân đề xuất: ${record.submittedBy}`,
    record.submittedStartYear && `Năm bắt đầu gắn bó: ${record.submittedStartYear}`,
    record.submittedJourney && `Quá trình làm nghề: ${record.submittedJourney}`,
  ].filter(Boolean);

  return (
    <>
      <div className="admin-content-detail">
        <div className="admin-content-detail-intro">
          <div className="admin-content-detail-image">
            {record.image
              ? <img src={record.image} alt={record.name} />
              : <Leaf size={38} aria-hidden="true" />}
          </div>
          <div className="admin-content-detail-summary">
            <span className="admin-content-detail-kicker">{record.category || "Nghề truyền thống"}</span>
            <p>{record.description || "Chưa có mô tả cho nghề này."}</p>
            <span className={`admin-status ${record.status === "Đang hoạt động" ? "success" : "neutral"}`}>
              {record.status || "Chưa rõ trạng thái"}
            </span>
          </div>
        </div>

        <div className="admin-content-detail-grid">
          {detailCards.map(([title, value]) => (
            <article key={title}>
              <h3>{title}</h3>
              <p>{value}</p>
            </article>
          ))}
          {artisanDetails.length > 0 && (
            <article>
              <h3>Thông tin nghệ nhân đề xuất</h3>
              {artisanDetails.map((detail) => <p key={detail}>{detail}</p>)}
            </article>
          )}
          {detailCards.length === 0 && artisanDetails.length === 0 && (
            <p className="admin-content-detail-empty">Chưa có thêm thông tin cho nghề truyền thống này.</p>
          )}
        </div>

        {record.video && (
          <section className="admin-content-detail-video" aria-label="Video nghề truyền thống">
            <h3>Video nghề truyền thống</h3>
            {youtubeVideo.isYouTube ? (
              youtubeVideo.videoId ? (
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtubeVideo.videoId)}`}
                  title={`Video về ${record.name}`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              ) : (
                <p>Đường dẫn YouTube không hợp lệ.</p>
              )
            ) : (
              <video src={record.video} controls preload="metadata" aria-label={`Video về ${record.name}`}>
                Trình duyệt không hỗ trợ phát video.
              </video>
            )}
          </section>
        )}
      </div>
      <div className="admin-modal-actions">
        <button className="admin-primary-button" type="button" onClick={onClose}>Đóng</button>
      </div>
    </>
  );
}

function VillageDetailView({ record, onClose }) {
  const youtubeVideo = parseYouTubeVideoUrl(record.video || "");
  const detailCards = [
    ["Địa chỉ", record.address],
    ["Lịch sử hình thành", record.history],
    ["Nghề truyền thống liên quan", record.crafts],
    ["Hoạt động sản xuất", record.activities],
    ["Giá trị văn hóa", record.cultural_value],
    ["Thông tin tham quan", record.visitor_info],
  ].filter(([, value]) => String(value || "").trim());

  return (
    <>
      <div className="admin-content-detail">
        <div className="admin-content-detail-intro">
          <div className="admin-content-detail-image">
            {record.image
              ? <img src={record.image} alt={record.name} />
              : <Leaf size={38} aria-hidden="true" />}
          </div>
          <div className="admin-content-detail-summary">
            <span className="admin-content-detail-kicker">
              {[record.commune, record.district, record.province].filter(Boolean).join(" · ") || "Làng nghề truyền thống"}
            </span>
            <p>{record.description || "Chưa có mô tả cho làng nghề này."}</p>
          </div>
        </div>

        <div className="admin-content-detail-grid">
          {detailCards.map(([title, value]) => (
            <article key={title}>
              <h3>{title}</h3>
              <p>{value}</p>
            </article>
          ))}
          {detailCards.length === 0 && (
            <p className="admin-content-detail-empty">Chưa có thêm thông tin cho làng nghề này.</p>
          )}
        </div>

        {record.video && (
          <section className="admin-content-detail-video" aria-label="Video làng nghề">
            <h3>Video làng nghề</h3>
            {youtubeVideo.isYouTube ? (
              youtubeVideo.videoId ? (
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtubeVideo.videoId)}`}
                  title={`Video về ${record.name}`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              ) : (
                <p>Đường dẫn YouTube không hợp lệ.</p>
              )
            ) : (
              <video src={record.video} controls preload="metadata" aria-label={`Video về ${record.name}`}>
                Trình duyệt không hỗ trợ phát video.
              </video>
            )}
          </section>
        )}
      </div>
      <div className="admin-modal-actions">
        <button className="admin-primary-button" type="button" onClick={onClose}>Đóng</button>
      </div>
    </>
  );
}

function CraftVillageMediaField({ field, pageKey, value = "", onFileChange }) {
  const isImage = field.key === "image";
  const Icon = isImage ? FileImage : Video;
  const subject = pageKey === "villages" ? "làng nghề" : "nghề truyền thống";
  const label = `${isImage ? "Hình ảnh" : "Video"} ${subject}`;
  const accept = isImage ? "image/jpeg,image/png,image/webp" : "video/mp4,video/webm,video/quicktime";
  const extensions = isImage ? /\.(jpe?g|png|webp)$/i : /\.(mp4|webm|mov)$/i;
  const maxBytes = isImage ? 10 * 1024 * 1024 : 100 * 1024 * 1024;
  const inputRef = useRef(null);
  const [urlDraft, setUrlDraft] = useState(value);
  const [savedUrl, setSavedUrl] = useState(value);
  const [previewUrl, setPreviewUrl] = useState(value);
  const [selectedFileName, setSelectedFileName] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!previewUrl.startsWith("blob:")) return undefined;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const selectFile = (file) => {
    if (!file) return;
    const validMime = !file.type || (isImage ? file.type.startsWith("image/") : file.type.startsWith("video/"));
    if (!extensions.test(file.name) || !validMime) {
      setError(`Định dạng ${isImage ? "ảnh JPG, JPEG, PNG, WEBP" : "video MP4, WEBM, MOV"} không hợp lệ.`);
      return;
    }
    if (file.size > maxBytes) {
      setError(`${isImage ? "Ảnh" : "Video"} không được vượt quá ${isImage ? "10MB" : "100MB"}.`);
      return;
    }
    setSelectedFileName(file.name);
    onFileChange?.(file);
    setError("");
    if (isImage) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") setPreviewUrl(reader.result);
      };
      reader.onerror = () => setError("Không thể tạo ảnh xem trước từ tệp đã chọn.");
      reader.readAsDataURL(file);
    } else {
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const saveUrl = (value) => {
    const url = value.trim();
    if (!url) {
      setSavedUrl("");
      setPreviewUrl("");
      setSelectedFileName("");
      onFileChange?.(null);
      if (inputRef.current) inputRef.current.value = "";
      setError("");
      return true;
    }
    if (url.length > 500) {
      setError("Đường dẫn URL không được vượt quá 500 ký tự.");
      return false;
    }
    try {
      const parsed = new URL(url);
      if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("invalid URL protocol");
    } catch {
      setError("Vui lòng nhập URL hợp lệ bắt đầu bằng http:// hoặc https://.");
      return false;
    }
    setSavedUrl(url);
    setPreviewUrl(url);
    setSelectedFileName("");
    onFileChange?.(null);
    if (inputRef.current) inputRef.current.value = "";
    setError("");
    return true;
  };

  const addUrl = () => saveUrl(urlDraft);
  const youtubePreview = !isImage ? parseYouTubeVideoUrl(previewUrl) : null;

  return (
    <section className="admin-village-media-field">
      <h3><Icon size={18} />{label}</h3>
      <input type="hidden" name={field.key} value={savedUrl} />
      <div
        className="admin-village-media-uploader"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          selectFile(event.dataTransfer.files?.[0]);
        }}
      >
        <div className="admin-village-media-symbol" aria-hidden="true">
          <Icon size={37} />
          <span><Plus size={14} /></span>
        </div>
        <div className="admin-village-media-local">
          <strong>Kéo thả {isImage ? "ảnh" : "video"} vào đây hoặc</strong>
          <input
            ref={inputRef}
            className="admin-village-media-file"
            type="file"
            accept={accept}
            onChange={(event) => {
              selectFile(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
          <button type="button" onClick={() => inputRef.current?.click()}>
            <FolderOpen size={14} />Chọn {isImage ? "ảnh" : "video"} từ máy tính
          </button>
          <small>Hỗ trợ: {isImage ? "JPG, PNG, WEBP" : "MP4, WEBM, MOV"} (tối đa {isImage ? "10MB" : "100MB"})</small>
          {selectedFileName && <small className="admin-village-media-file-name">{selectedFileName}</small>}
        </div>
        <div className="admin-village-media-url">
          <label htmlFor={`${pageKey}-${field.key}-url`}>Hoặc nhập đường dẫn URL</label>
          <div className="admin-village-media-url-input">
            <Link2 size={15} />
            <input
              id={`${pageKey}-${field.key}-url`}
              type="url"
              value={urlDraft}
              onChange={(event) => {
                const nextUrl = event.target.value;
                setUrlDraft(nextUrl);
                saveUrl(nextUrl);
              }}
              placeholder={`https://example.com/${isImage ? "image" : "video"}`}
            />
          </div>
          <button type="button" onClick={addUrl}>
            <Link2 size={14} />Thêm {isImage ? "ảnh" : "video"}
          </button>
        </div>
      </div>
      {error && <p className="admin-village-media-error" role="alert">{error}</p>}
      {previewUrl && (
        <div className="admin-village-media-preview">
          {isImage
            ? <img src={previewUrl} alt={`Xem trước ${label.toLowerCase()}`} onLoad={() => setError("")} onError={() => setError("Không thể tải ảnh xem trước từ URL hoặc tệp này.")} />
            : youtubePreview.isYouTube
              ? youtubePreview.videoId
                ? <iframe
                  src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtubePreview.videoId)}`}
                  title={`Xem trước ${label.toLowerCase()}`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  onLoad={() => setError("")}
                />
                : <p className="admin-village-media-preview-message">Vui lòng nhập liên kết YouTube hợp lệ để xem trước.</p>
              : <video src={previewUrl} controls preload="auto" aria-label={`Xem trước ${label.toLowerCase()}`} onLoadedData={() => setError("")} onError={() => setError("Không thể phát video từ URL hoặc tệp này. Hãy dùng liên kết trực tiếp đến tệp video.")} />}
        </div>
      )}
    </section>
  );
}

function AccountModal({ modal, onClose, onSave, onConfirm, onReasonChange }) {
  const [uploadFiles, setUploadFiles] = useState({ image: null, video: null });

  if (!modal) return null;
  const isConfirm = modal.type === "confirm";
  const isView = modal.type === "view";
  const mediaPreview = modal.record?.preview || modal.record?.image;
  const renderEvidence = (documents) => {
    if (!Array.isArray(documents) || documents.length === 0) {
      return <strong>Chưa có minh chứng</strong>;
    }

    return (
      <div className="admin-proof-list">
        {documents.map((document, index) => {
          const parsedUrl = parseEvidenceUrl(document?.url);
          const type = String(document?.type || "").toLowerCase();
          const isImage = type !== "minh_chung_link" && parsedUrl
            && (type === "hinh_anh"
              || /\/image\/upload\//.test(parsedUrl.pathname)
              || /\.(avif|bmp|gif|jpe?g|png|webp)$/.test(parsedUrl.pathname));
          const title = document?.caption
            || (type === "minh_chung_link" ? "Liên kết minh chứng" : `Minh chứng ${index + 1}`);
          const typeLabel = type === "minh_chung_link" ? "Liên kết minh chứng"
            : type === "hinh_anh" ? "Ảnh hồ sơ"
              : isImage ? "Ảnh minh chứng" : "Tệp minh chứng";
          const uploadedAt = document?.uploaded_at
            ? new Date(document.uploaded_at).toLocaleDateString("vi-VN")
            : "";

          return (
            <article className="admin-proof-item" key={`${document?.url || title}-${index}`}>
              {isImage && (
                <a className="admin-proof-image-link" href={parsedUrl.href} target="_blank" rel="noreferrer">
                  <img className="admin-proof-image" src={parsedUrl.href} alt={title} loading="lazy" />
                </a>
              )}
              <div className="admin-proof-info">
                <strong>{title}</strong>
                <small>{typeLabel}{uploadedAt ? ` · ${uploadedAt}` : ""}</small>
                {parsedUrl
                  ? <a href={parsedUrl.href} target="_blank" rel="noreferrer">{isImage ? "Mở ảnh đầy đủ" : "Mở minh chứng"}</a>
                  : <small>Liên kết minh chứng không hợp lệ.</small>}
              </div>
            </article>
          );
        })}
      </div>
    );
  };

  return (
    <div className="admin-modal-backdrop" onMouseDown={(event) => { if (!modal.busy && event.target === event.currentTarget) onClose(); }}>
      <section className={`admin-modal${isView && ["crafts", "villages"].includes(modal.pageKey) ? " admin-modal-content-detail" : ""}`} role="dialog" aria-modal="true" aria-labelledby="admin-modal-title">
        <div className="admin-modal-heading"><div><span className="admin-eyebrow">TINH HOA VIỆT · QUẢN TRỊ</span><h2 id="admin-modal-title">{modal.title}</h2></div><button className="admin-icon-button" type="button" onClick={onClose} disabled={modal.busy} aria-label="Đóng"><X size={18} /></button></div>
        {isView && modal.pageKey === "crafts" ? (
          <CraftDetailView record={modal.record} onClose={onClose} />
        ) : isView && modal.pageKey === "villages" ? (
          <VillageDetailView record={modal.record} onClose={onClose} />
        ) : isView && modal.pageKey === "experiences" ? (
          <ExperienceDetailView record={modal.record} onClose={onClose} />
        ) : isConfirm ? (
          <>
            <p className="admin-confirm-copy">{modal.message}</p>
            {modal.error && <p className="admin-action-error" role="alert">{modal.error}</p>}
            {["reject", "warn"].includes(modal.action) && (
              <label className="admin-rejection-reason">
                <span>{modal.action === "warn" ? "Lý do cảnh báo nghệ nhân" : "Lý do từ chối hồ sơ"} <b>*</b></span>
                <textarea
                  rows="4"
                  maxLength="2000"
                  value={modal.reason || ""}
                  onChange={(event) => onReasonChange(event.target.value)}
                  placeholder={modal.action === "warn"
                    ? "Nêu rõ lý do cảnh báo để nghệ nhân nhận được trong thông báo..."
                    : "Nêu rõ thông tin cần nghệ nhân bổ sung hoặc chỉnh sửa..."}
                  required
                />
                <small>{(modal.reason || "").length}/2000 ký tự</small>
              </label>
            )}
            <div className="admin-modal-actions">
              <button className="admin-secondary-button" type="button" onClick={onClose} disabled={modal.busy}>Hủy</button>
              <button
                className="admin-danger-button"
                type="button"
                disabled={modal.busy || (["reject", "warn"].includes(modal.action) && !modal.reason?.trim())}
                onClick={onConfirm}
              >
                {modal.busy ? "Đang xóa..." : modal.confirmLabel || "Xác nhận"}
              </button>
            </div>
          </>
        ) : isView ? (
          <>
            {modal.record?.type === "Video" && modal.record.video
              ? <video className="admin-detail-media admin-detail-video" controls preload="metadata" poster={mediaPreview} aria-label={`Video: ${modal.record.name}`}><source src={modal.record.video} type="video/mp4" />Trình duyệt không hỗ trợ phát video.</video>
              : mediaPreview && <div className="admin-detail-media"><img src={mediaPreview} alt={modal.record.name} /></div>}
            <div className="admin-detail-list">
              {Object.entries(modal.record || {})
                .filter(([key]) => !["id", "preview", "image", "video", "villageIds", "craftIds"].includes(key)
                  && !(modal.pageKey === "villages" && key === "district"))
                .map(([key, value]) => (
                  <div className={key === "documents" ? "admin-detail-evidence-row" : ""} key={key}>
                    <span>{modal.labels[key] || key}</span>
                    {key === "documents" ? renderEvidence(value) : <strong>{value || "Chưa cập nhật"}</strong>}
                  </div>
                ))}
            </div>
            <div className="admin-modal-actions"><button className="admin-primary-button" type="button" onClick={onClose}>Đóng</button></div>
          </>
        ) : (
          <form onSubmit={(event) => onSave(event, uploadFiles)}>
            <div className="admin-form-grid">
              {modal.fields.map((field) => {
                if (["villages", "crafts"].includes(modal.pageKey) && ["image", "video"].includes(field.key)) {
                  return (
                    <div className="admin-form-grid-wide" key={field.key}>
                      <CraftVillageMediaField
                        field={field}
                        pageKey={modal.pageKey}
                        value={modal.record?.[field.key] || ""}
                        onFileChange={(file) => setUploadFiles((current) => ({ ...current, [field.key]: file }))}
                      />
                    </div>
                  );
                }

                return (
                  <label className={field.wide ? "wide" : ""} key={field.key}>
                    {field.options ? (
                      <>
                        <span>{field.label}</span>
                        <select
                          name={field.key}
                          multiple={field.multiple}
                          size={field.multiple ? 4 : undefined}
                          defaultValue={field.multiple
                            ? modal.record?.[field.key] || []
                            : modal.record?.[field.key] ?? (typeof field.options[0] === "string"
                              ? field.options[0]
                              : field.options[0]?.value)}
                        >
                          {field.options.map((option) => {
                            const value = typeof option === "string" ? option : option.value;
                            const label = typeof option === "string" ? option : option.label;
                            return <option key={value} value={value}>{label}</option>;
                          })}
                        </select>
                        {field.multiple && <small>Giữ Ctrl (Windows) hoặc Command (Mac) để chọn nhiều {field.key === "villageIds" ? "làng nghề" : "nghề truyền thống"}.</small>}
                      </>
                    ) : field.multiline ? (
                      <>
                        <span>{field.label}</span>
                        <textarea name={field.key} rows="3" defaultValue={modal.record?.[field.key] || ""} placeholder={field.label} />
                      </>
                    ) : (
                      <>
                        <span>{field.label}</span>
                        <input type={field.url ? "url" : "text"} name={field.key} defaultValue={modal.record?.[field.key] || ""} placeholder={field.label} />
                      </>
                    )}
                  </label>
                );
              })}
            </div>
            <div className="admin-modal-actions">
              <button className="admin-secondary-button" type="button" onClick={onClose} disabled={modal.busy}>Hủy</button>
              <button className="admin-primary-button" type="submit" disabled={modal.busy}>
                {modal.busy ? "Đang lưu..." : modal.type === "edit" ? "Lưu thay đổi" : "Thêm mới"}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}

// eslint-disable-next-line no-unused-vars
function ManagementPage({ pageKey, records, onAdd, onEdit, onView, onAction, onConfirmAction }) {
  const definition = pageDefinitions[pageKey];
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("Tất cả");
  const [page, setPage] = useState(1);
  const pageSize = 5;

  const filteredRecords = useMemo(() => records[pageKey].filter((record) => {
    const matchesQuery = Object.values(record).some((value) => String(value).toLowerCase().includes(query.toLowerCase()));
    const matchesFilter = filter === "Tất cả" || (pageKey === "reviews" ? record.rating === filter : record[definition.filterKey] === filter);
    return matchesQuery && matchesFilter;
  }), [definition.filterKey, filter, pageKey, query, records]);
  const pageCount = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const visibleRecords = filteredRecords.slice((page - 1) * pageSize, page * pageSize);
  const showApproval = ["products", "stories", "experiences"].includes(pageKey);

  const openAddForm = () => onAdd(pageKey, definition);
  const recordByName = (name) => records[pageKey].find((record) => record.name === name);
  const renderCell = (key, value) => key === "status" || key === "verification"
    ? <span className={`admin-status ${getStatusTone(value)}`}>{value}</span>
    : key === "rating" ? <span className="admin-stars">★ {value}</span>
      : key === "name" && ["accounts", "artisans"].includes(pageKey)
        ? <span className="admin-name-with-avatar"><span>{value.split(" ").slice(-2).map((part) => part[0]).join("")}</span>{value}</span>
        : key === "name" && recordByName(value)?.image
          ? <span className="admin-name-with-image"><img src={recordByName(value).image} alt="" loading="lazy" />{value}</span>
      : value || <span className="admin-empty-value">—</span>;
  const toggleLabel = (record) => {
    if (pageKey === "accounts" || pageKey === "artisans") {
      return record.status === "Bị khóa" ? "Mở khóa tài khoản" : "Khóa tài khoản";
    }
    return record.status === "Đã ẩn" ? "Hiển thị lại nội dung" : "Ẩn nội dung";
  };
  const filterOptions = pageKey === "crafts"
    ? [...new Set(records[pageKey].map((record) => record.category).filter(Boolean))]
    : definition.filterOptions;
  const renderActions = (record) => (
    <div className="admin-row-actions">
      <button type="button" title="Xem chi tiết" aria-label={`Xem ${record.name || record.visitor || record.email}`} onClick={() => onView(pageKey, record, definition)}><Eye size={15} /></button>
      <button type="button" title="Chỉnh sửa" aria-label={`Chỉnh sửa ${record.name || record.visitor || record.email}`} onClick={() => onEdit(pageKey, definition, record)}><Pencil size={15} /></button>
      {showApproval && record.status === "Chờ duyệt" && <button className="approve" type="button" title="Duyệt" aria-label={`Duyệt ${record.name}`} onClick={() => onAction(pageKey, record, "approve")}><BadgeCheck size={15} /></button>}
      {pageKey === "artisans" && record.verification === "Chờ xác minh" && <button className="approve" type="button" title="Xác minh" aria-label={`Xác minh ${record.name}`} onClick={() => onAction(pageKey, record, "verify")}><BadgeCheck size={15} /></button>}
      {pageKey === "artisans" && record.verification === "Chờ xác minh" && <button className="warning" type="button" title="Từ chối xác minh" aria-label={`Từ chối xác minh ${record.name}`} onClick={() => onAction(pageKey, record, "reject")}><X size={15} /></button>}
      {pageKey === "reports" && record.status === "Chờ xử lý" && <button className="approve" type="button" title="Không vi phạm" aria-label={`Đánh dấu không vi phạm ${record.name}`} onClick={() => onAction(pageKey, record, "clear")}><Shield size={15} /></button>}
      <button className={record.status === "Bị khóa" || record.status === "Đã ẩn" ? "approve" : "warning"} type="button" title={toggleLabel(record)} aria-label={`${toggleLabel(record)} ${record.name || record.visitor || record.email}`} onClick={() => onAction(pageKey, record, "toggle")}><Archive size={15} /></button>
      <button className="delete" type="button" title="Xóa" aria-label={`Xóa ${record.name || record.visitor || record.email}`} onClick={() => onConfirmAction(pageKey, record)}><Trash2 size={15} /></button>
    </div>
  );

  return (
    <section className="admin-management">
      <div className="admin-management-heading"><div><span className="admin-eyebrow">DỮ LIỆU HỆ THỐNG</span><h2>{definition.title}</h2><p>{definition.description}</p></div>{!["reviews", "reports"].includes(pageKey) && <button className="admin-primary-button" type="button" onClick={openAddForm}><Plus size={16} />{definition.addLabel || "Thêm nội dung"}</button>}</div>
      <div className="admin-toolbar"><label className="admin-search"><Search size={17} /><input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder={definition.searchPlaceholder} /></label><label className="admin-filter"><span>{definition.filterLabel}</span><select value={filter} onChange={(event) => { setFilter(event.target.value); setPage(1); }}><option>Tất cả</option>{filterOptions.map((option) => <option key={option}>{option}</option>)}</select></label><span className="admin-result-count">{filteredRecords.length} kết quả</span></div>
      {pageKey === "media" ? <div className="admin-media-grid">{visibleRecords.length ? visibleRecords.map((record) => <article className="admin-media-card" key={record.id}><div className="admin-media-preview"><img src={record.preview} alt={record.name} loading="lazy" />{record.type === "Video" && <span className="admin-media-play">▶</span>}<span className="admin-media-type">{record.type}</span></div><div className="admin-media-card-body"><div><strong>{record.name}</strong><small>{record.artisan} · {record.created}</small></div><span className={`admin-status ${getStatusTone(record.status)}`}>{record.status}</span><div className="admin-media-card-actions">{renderActions(record)}</div></div></article>) : <div className="admin-media-empty"><FileImage size={24} /><strong>Không tìm thấy dữ liệu phù hợp</strong><small>Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc.</small></div>}</div> : <div className="admin-table-wrap"><table className="admin-table"><thead><tr>{definition.columns.map(([key, label]) => <th key={key}>{label}</th>)}<th className="admin-actions-heading">Thao tác</th></tr></thead><tbody>
        {visibleRecords.map((record) => <tr key={record.id}>{definition.columns.map(([key]) => <td key={key} className={key === "comment" || key === "reason" ? "admin-cell-truncate" : ""}>{renderCell(key, record[key])}</td>)}<td>{renderActions(record)}</td></tr>)}
        {visibleRecords.length === 0 && <tr><td className="admin-empty-row" colSpan={definition.columns.length + 1}><span><ClipboardList size={23} /></span><strong>Không tìm thấy dữ liệu phù hợp</strong><small>Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc.</small></td></tr>}
      </tbody></table></div>}
      <div className="admin-pagination"><span>Hiển thị {filteredRecords.length ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, filteredRecords.length)} trên {filteredRecords.length} mục</span><div><button type="button" disabled={page <= 1} aria-label="Trang trước" onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft size={16} /></button><span>Trang {page} / {pageCount}</span><button type="button" disabled={page >= pageCount} aria-label="Trang sau" onClick={() => setPage((current) => Math.min(pageCount, current + 1))}><ChevronRight size={16} /></button></div></div>
    </section>
  );
}

export default function AdminDashboard() {
  const location = useLocation();
  const pageKey = location.pathname.split("/")[2];
  const currentPage = pageDefinitions[pageKey];
  const pageNavigation = adminNavigation.find((item) => item.path === `/admin/${pageKey}`);
  const PageIcon = pageNavigation?.icon || Leaf;
  const [records, setRecords] = useState(initialData);
  const [loadingPages, setLoadingPages] = useState({
    accounts: true,
    artisans: true,
    crafts: true,
    villages: true,
    craftRequests: true,
    products: true,
    stories: true,
    experiences: true,
    media: true,
    reviews: true,
  });
  const [loadErrors, setLoadErrors] = useState({});
  const [activities, setActivities] = useState(initialActivity);
  const [modal, setModal] = useState(null);
  const savingAdminMedia = useRef(false);
  const [toast, setToast] = useState(null);
  const [isSidebarOpen, setSidebarOpen] = useState(false);
  const notify = (message, type = "success") => setToast({ message, type });

  useEffect(() => {
    if (!toast) return undefined;
    const timeoutId = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(timeoutId);
  }, [toast]);

  useEffect(() => {
    let ignore = false;
    adminAccountService.getAll()
      .then((items) => {
        if (ignore) return;
        setRecords((current) => ({
          ...current,
          accounts: items.map((item) => ({
            id: Number(item.id),
            name: item.ho_ten || "Tài khoản",
            email: item.email || "",
            phone: item.sdt || "",
            role: formatAccountRole(item.vai_tro),
            created: formatAdminDate(item.ngay_tao),
            status: formatAccountStatus(item.trang_thai),
            image: item.anh_dai_dien || "",
          })),
        }));
      })
      .catch((error) => {
        if (!ignore) setLoadErrors((current) => ({ ...current, accounts: error.message }));
      })
      .finally(() => {
        if (!ignore) setLoadingPages((current) => ({ ...current, accounts: false }));
      });

    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    let ignore = false;
    artisanProfileService.getAdminArtisans()
      .then((items) => {
        if (ignore) return;
        const verificationLabels = {
          da_xac_minh: "Đã xác minh",
          cho_xac_minh: "Chờ xác minh",
          tu_choi: "Từ chối",
          chua_xac_minh: "Chưa gửi",
        };
        const getDocuments = (item) => (Array.isArray(item.tai_lieu) ? item.tai_lieu : []);
        setRecords((current) => ({
          ...current,
          artisans: items.map((item) => {
            const artisanDocuments = getDocuments(item);
            const firstImage = artisanDocuments.find((document) => document.type === "hinh_anh");
            return {
              id: Number(item.id),
              name: item.ho_ten || "Nghệ nhân",
              email: item.email || "",
              phone: item.sdt || "",
              craft: item.nghe_truyen_thong || "",
              village: item.lang_nghe || "",
              location: item.dia_chi || "",
              experience: `${item.so_nam_kn || 0} năm`,
              bio: item.gioi_thieu || "",
              journey: item.qua_trinh_lam_nghe || "",
              verification: verificationLabels[item.trang_thai_xac_minh] || "Chưa gửi",
              status: formatAccountStatus(item.trang_thai_tk),
              image: item.anh_dai_dien || firstImage?.url || "",
              documents: artisanDocuments,
            };
          }),
        }));
      })
      .catch((error) => {
        if (!ignore) setLoadErrors((current) => ({ ...current, artisans: error.message }));
      })
      .finally(() => {
        if (!ignore) setLoadingPages((current) => ({ ...current, artisans: false }));
      });

    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    let ignore = false;
    const loadPage = (key, request, mapItems) => {
      request()
        .then((items) => {
          if (ignore) return;
          if (!Array.isArray(items)) throw new Error("Máy chủ trả về dữ liệu không đúng định dạng.");
          setRecords((current) => ({ ...current, [key]: mapItems(items) }));
          setLoadErrors((current) => {
            const next = { ...current };
            delete next[key];
            return next;
          });
        })
        .catch((error) => {
          if (!ignore) setLoadErrors((current) => ({ ...current, [key]: error.message }));
        })
        .finally(() => {
          if (!ignore) setLoadingPages((current) => ({ ...current, [key]: false }));
        });
    };

    loadPage("products", () => productService.getAdminAll(), (items) => items.map((item) => {
      const statusLabels = {
        da_dang: "Đã duyệt",
        cho_duyet: "Chờ duyệt",
        nhap: "Bản nháp",
        bi_an: "Đã ẩn",
      };
      const media = Array.isArray(item.media) ? item.media : [];
      return {
        id: item.id,
        name: item.title || "Sản phẩm",
        artisan: item.artisan || "",
        category: item.category || "",
        craft: item.craft || "",
        price: item.price === null || item.price === undefined
          ? ""
          : `${Number(item.price).toLocaleString("vi-VN")} đ`,
        material: item.material || "",
        process: item.process || "",
        description: item.description || "",
        image: media.find((asset) => asset.type === "hinh_anh")?.url || "",
        video: media.find((asset) => asset.type === "video")?.url || "",
        created: formatAdminDate(item.created_at),
        status: statusLabels[item.status] || item.status || "Chưa rõ",
      };
    }));

    loadPage("media", () => adminContentService.getMedia(), (items) => items.map((item) => {
      const isVideo = item.type === "video";
      const url = item.url ? getProfileImageUrl(item.url) : "";
      const ownerGroup = item.uploader_role === "nghe_nhan" ? "Nghệ nhân" : "Du khách";
      return {
        id: String(item.id),
        ownerGroup,
        name: item.caption || item.related_content || (isVideo ? "Video" : "Hình ảnh"),
        type: isVideo ? "Video" : "Hình ảnh",
        uploader: item.uploader || "",
        relatedContent: item.related_content || "",
        caption: item.caption || "",
        created: formatAdminDate(item.uploaded_at),
        status: item.visible ? "Đang hiển thị" : "Đã ẩn",
        preview: !isVideo ? url : "",
        image: !isVideo ? url : "",
        video: isVideo ? url : "",
      };
    }));

    loadPage("crafts", () => adminContentService.getCrafts(), (items) => items.map(mapAdminCraft));

    loadPage("villages", () => adminContentService.getVillages(), (items) => items.map((item) => ({
      id: item.id,
      code: item.code || `LN${String(item.id).padStart(3, "0")}`,
      name: item.name || "Làng nghề",
      address: item.address || "",
      commune: item.commune || "",
      district: item.district || "",
      province: item.province || "",
      description: item.description || "",
      history: item.history || "",
      crafts: item.crafts || "",
      craftIds: (item.craft_ids || []).map(String),
      activities: item.activities || "",
      cultural_value: item.cultural_value || "",
      visitor_info: item.visitor_info || "",
      image: item.image || "",
      video: item.video || "",
    })));

    loadPage("craftRequests", () => adminContentService.getCraftRequests(), (items) => items.map((item) => ({
      id: item.id,
      name: item.name || "Nghề đề nghị",
      artisan: item.artisan || "",
      category: item.category || "",
      description: item.description || "",
      origin: item.origin || "",
      cultural_value: item.cultural_value || "",
      productionProcess: item.production_process || "",
      characteristics: item.characteristics || "",
      image: item.image || "",
      startYear: item.start_year || "",
      careerJourney: item.career_journey || "",
      created: formatAdminDate(item.created_at),
      status: ({ cho_duyet: "Chờ duyệt", da_duyet: "Đã duyệt", tu_choi: "Từ chối" })[item.status] || item.status,
      rejectionReason: item.rejection_reason || "",
    })));

    loadPage("stories", () => adminContentService.getStories(), (items) => items.map((item) => {
      const categoryLabels = {
        cau_chuyen_nghe: "Câu chuyện và nghề truyền thống",
        gia_tri_van_hoa: "Giá trị văn hóa",
        hanh_trinh_nghe_nhan: "Hành trình nghệ nhân",
        quy_trinh_ky_thuat: "Quy trình và kỹ thuật làm nghề",
        phong_tuc_le_hoi: "Phong tục và lễ hội",
        khac: "Khác",
      };
      const statusLabels = {
        da_dang: "Đã duyệt",
        cho_duyet: "Chờ duyệt",
        nhap: "Bản nháp",
        bi_an: "Đã ẩn",
      };
      return {
        id: item.id,
        name: item.title || "Nội dung văn hóa",
        artisan: item.artisan || "",
        craft: item.craft || "",
        topic: categoryLabels[item.category] || item.category || "Khác",
        created: formatAdminDate(item.created_at),
        image: item.image || "",
        summary: item.summary || "",
        content: item.content || "",
        status: statusLabels[item.status] || item.status || "Chưa rõ",
      };
    }));

    loadPage("experiences", () => adminContentService.getExperiences(), (items) => items.map((item) => {
      const statusLabels = {
        dang_mo: "Đã duyệt",
        cho_duyet: "Chờ duyệt",
        nhap: "Bản nháp",
        tam_ngung: "Tạm ngưng",
        bi_an: "Đã ẩn",
      };
      const media = (Array.isArray(item.media) ? item.media : [])
        .map((asset) => ({
          ...asset,
          url: asset.url ? getProfileImageUrl(asset.url) : "",
        }))
        .filter((asset) => asset.url);
      const gallery = media
        .filter((asset) => asset.type === "hinh_anh")
        .map((asset) => asset.url);
      return {
        id: item.id,
        name: item.title || "Hoạt động trải nghiệm",
        artisan: item.artisan || "",
        craft: item.craft || "",
        village: item.village || "",
        location: item.location || "",
        duration: formatExperienceDuration(item.duration),
        schedule: item.schedule || "",
        capacity: item.capacity ? `${item.capacity} người` : "",
        created: formatAdminDate(item.created_at),
        description: item.description || "",
        requirements: item.requirements || "",
        image: item.image ? getProfileImageUrl(item.image) : gallery[0] || "",
        gallery,
        media,
        status: statusLabels[item.status] || item.status || "Chưa rõ",
      };
    }));

    loadPage("reviews", () => adminContentService.getReviews(), (items) => items.map((item) => {
      const statusLabels = {
        da_duyet: "Hiển thị",
        cho_duyet: "Chờ xử lý",
        bi_an: "Đã ẩn",
        tu_choi: "Từ chối",
      };
      return {
        id: item.id,
        visitor: item.visitor || "Du khách",
        visitorAvatar: item.visitor_avatar ? getProfileImageUrl(item.visitor_avatar) : "",
        subject: item.subject || "Nội dung",
        rating: Number(item.rating),
        comment: item.comment || "",
        created: item.created_at ? formatAdminDate(item.created_at) : "—",
        status: statusLabels[item.status] || item.status || "Chưa rõ",
      };
    }));

    return () => {
      ignore = true;
    };
  }, []);
  const logActivity = (message) => setActivities((current) => [{ text: message, time: "Vừa xong" }, ...current].slice(0, 5));

  const openForm = (pageName, definition, record = null) => {
    const isCraft = pageName === "crafts";
    const fieldLabels = {
      name: "Tên làng nghề", email: "Email", phone: "Số điện thoại", role: "Vai trò", created: "Ngày tạo",
      status: "Trạng thái", craft: "Nghề truyền thống", village: "Làng nghề", location: "Địa phương / địa điểm",
      category: ["crafts", "craftRequests"].includes(pageName) ? "Danh mục nghề" : "Danh mục sản phẩm",
      description: pageName === "crafts" ? "Giới thiệu nghề" : "Mô tả",
      characteristics: "Đặc trưng nghề", price: "Giá tham khảo",
      address: "Địa chỉ bổ sung (không bắt buộc)", province: "Tỉnh/thành phố",
      commune: "Xã/phường",
      cultural_value: "Giá trị văn hóa", visitor_info: "Thông tin tham quan",
      crafts: "Nghề truyền thống liên quan",
      artisan: pageName === "craftRequests" ? "Nghệ nhân gửi đề nghị" : "Nghệ nhân đăng tải",
      origin: "Lịch sử / nguồn gốc", productionProcess: "Quy trình sản xuất",
      history: isCraft ? "Lịch sử hình thành và phát triển" : "Lịch sử hình thành",
      process: isCraft ? "Quy trình sản xuất" : "Quy trình thực hiện", value: "Giá trị văn hóa",
      experience: "Số năm kinh nghiệm", bio: "Giới thiệu bản thân", journey: "Quá trình gìn giữ nghề",
      verification: "Trạng thái xác minh", products: "Sản phẩm đã đăng",
      stories: "Câu chuyện văn hóa",
      activities: pageName === "villages" ? "Hoạt động sản xuất" : "Hoạt động trải nghiệm",
      material: "Chất liệu", topic: "Chủ đề",
      content: "Nội dung", summary: "Tóm tắt", requirements: "Yêu cầu tham gia", duration: "Thời lượng",
      schedule: "Thời gian tổ chức", capacity: "Số người tối đa", type: "Loại nội dung", visitor: "Du khách",
      subject: "Nghệ nhân / hoạt động", rating: "Số sao", comment: "Nội dung nhận xét",
      author: "Người đăng", reason: "Lý do báo cáo", reported: "Thời gian báo cáo",
      image: "Đường dẫn hình ảnh", preview: "Đường dẫn hình ảnh xem trước", video: "Đường dẫn video",
    };
    const fields = definition.fields.filter((key) => key !== "id"
      && key !== "code"
      && !(["accounts", "artisans"].includes(pageName) && key === "created")).map((key) => {
      const fieldLabel = pageName === "crafts" && key === "name"
        ? "Tên nghề"
        : pageName === "villages" && key === "description"
        ? "Giới thiệu làng nghề"
        : pageName === "villages" && key === "craftIds"
          ? "Nghề truyền thống liên quan"
          : pageName === "villages" && key === "activities"
            ? "Hoạt động sản xuất"
            : pageName === "crafts" && key === "villageIds"
              ? "Làng nghề liên quan"
              : fieldLabels[key] || key;
      const field = {
        key,
        label: fieldLabel,
        wide: ["content", "history", "process", "value", "comment", "reason", "bio", "journey", "description", "requirements", "characteristics", "activities", "cultural_value", "visitor_info", "origin", "productionProcess", "image", "preview", "video", "villageIds", "craftIds"].includes(key),
        multiline: ["content", "history", "process", "value", "comment", "reason", "bio", "journey", "description", "requirements", "characteristics", "activities", "cultural_value", "visitor_info", "origin", "productionProcess"].includes(key),
        url: key === "image" || key === "preview" || key === "video",
      };
      if (pageName === "crafts" && key === "villageIds") {
        field.multiple = true;
        field.options = records.villages.map((village) => ({
          value: String(village.id),
          label: village.name,
        }));
      }
      if (pageName === "villages" && key === "craftIds") {
        field.multiple = true;
        field.options = records.crafts.map((craft) => ({
          value: String(craft.id),
          label: craft.name,
        }));
      }
      if (pageName === "crafts" && key === "category") {
        const currentCategory = String(record?.category || "").trim();
        field.options = [
          { value: "", label: "Chọn danh mục nghề" },
          ...(currentCategory && !craftCategories.includes(currentCategory)
            ? [{ value: currentCategory, label: `${currentCategory} (hiện tại)` }]
            : []),
          ...craftCategories.map((category) => ({ value: category, label: category })),
        ];
      }
      if (key === "status") field.options = ({
        accounts: ["Hoạt động", "Bị khóa"],
        artisans: ["Hoạt động", "Bị khóa"],
        crafts: ["Đang hoạt động", "Chờ duyệt", "Đã ẩn"],
        products: ["Đã duyệt", "Chờ duyệt", "Đã ẩn"],
        stories: ["Đã duyệt", "Chờ duyệt", "Đã ẩn"],
        experiences: ["Đã duyệt", "Chờ duyệt", "Đã ẩn"],
        media: ["Đã duyệt", "Chờ duyệt", "Đã ẩn"],
        reviews: ["Hiển thị", "Chờ xử lý", "Đã ẩn"],
        reports: ["Chờ xử lý", "Đã duyệt", "Đã ẩn", "Đã xóa", "Không vi phạm"],
      })[pageName] || ["Đang hoạt động", "Chờ duyệt", "Đã ẩn"];
      if (key === "role") field.options = ["Quản trị viên", "Nghệ nhân", "Du khách"];
      if (key === "verification") field.options = ["Đã xác minh", "Chờ xác minh", "Từ chối"];
      if (key === "type") field.options = ["Sản phẩm", "Câu chuyện văn hóa", "Hoạt động trải nghiệm", "Hình ảnh", "Video", "Đánh giá"];
      if (key === "rating") field.options = ["5 sao", "4 sao", "3 sao", "2 sao", "1 sao"];
      if (isCraft && key === "status") field.options = ["Đang hoạt động", "Chờ duyệt", "Đã ẩn"];
      return field;
    });
    setModal({
      type: record ? "edit" : "add",
      title: record ? "Chỉnh sửa thông tin" : definition.addLabel || `Thêm ${isCraft ? "nghề truyền thống" : "nội dung"}`,
      pageKey: pageName,
      fields,
      record,
    });
  };

  const handleSave = (event, mediaFiles = {}) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const formData = Object.fromEntries(new FormData(formElement).entries());
    for (const fieldName of ["villageIds", "craftIds"]) {
      const multiSelect = formElement.elements.namedItem(fieldName);
      if (multiSelect?.multiple) {
        formData[fieldName] = Array.from(multiSelect.selectedOptions, (option) => option.value);
      }
    }
    const { pageKey: targetKey, record } = modal;
    const isMediaPage = ["crafts", "villages"].includes(targetKey);
    if (isMediaPage && savingAdminMedia.current) return;
    if (isMediaPage) savingAdminMedia.current = true;
    const createMediaPayload = (data) => {
      if (!mediaFiles.image && !mediaFiles.video) return data;
      const payload = new FormData();
      for (const [key, value] of Object.entries(data)) {
        if (Array.isArray(value)) {
          if (value.length) value.forEach((item) => payload.append(key, String(item)));
          else payload.append(key, "");
        } else {
          payload.append(key, value == null ? "" : String(value));
        }
      }
      if (mediaFiles.image) payload.append("imageFile", mediaFiles.image);
      if (mediaFiles.video) payload.append("videoFile", mediaFiles.video);
      return payload;
    };
    if (targetKey === "crafts") {
      const payload = createMediaPayload({
        name: formData.name,
        category: formData.category,
        description: formData.description,
        history: formData.history,
        process: formData.process,
        value: formData.value,
        characteristics: formData.characteristics,
        image: formData.image,
        video: formData.video,
        villageIds: formData.villageIds || [],
      });
      setModal((current) => current ? { ...current, busy: true } : current);
      const request = record
        ? adminContentService.updateCraft(record.id, payload)
        : adminContentService.createCraft(payload);
      request
        .then(() => {
          savingAdminMedia.current = false;
          setModal(null);
          notify(record ? "Đã cập nhật nghề truyền thống." : "Đã thêm nghề truyền thống.", "success");
          adminContentService.getCrafts().then((items) => setRecords((current) => ({
            ...current,
            crafts: items.map((item) => ({
              id: item.id, code: item.code, name: item.name, category: item.category || "", description: item.description || "",
              village: item.village || "", villageIds: item.village_ids || [], location: item.location || "", history: item.history || "",
              process: item.process || "", value: item.value || "", characteristics: item.characteristics || "",
              image: item.image || "", video: item.video || "",
              status: item.status === "hoat_dong" ? "Đang hoạt động" : "Đã ẩn",
            })),
          })));
        })
        .catch((error) => {
          savingAdminMedia.current = false;
          setModal((current) => current ? { ...current, busy: false } : current);
          notify(error.message, "error");
        });
      return;
    }
    if (targetKey === "villages") {
      const payload = createMediaPayload({
        name: formData.name,
        address: formData.address,
        commune: formData.commune,
        district: formData.district || record?.district || "",
        province: formData.province,
        description: formData.description,
        history: formData.history,
        activities: formData.activities,
        cultural_value: formData.cultural_value,
        visitor_info: formData.visitor_info,
        image: formData.image,
        video: formData.video,
        craftIds: formData.craftIds || [],
      });
      setModal((current) => current ? { ...current, busy: true } : current);
      const request = record
        ? adminContentService.updateVillage(record.id, payload)
        : adminContentService.createVillage(payload);
      request
        .then(() => {
          savingAdminMedia.current = false;
          setModal(null);
          notify(record ? "Đã cập nhật làng nghề." : "Đã thêm làng nghề.", "success");
          adminContentService.getVillages().then((items) => setRecords((current) => ({
            ...current,
            villages: items.map((item) => ({
              id: item.id, code: item.code, name: item.name, address: item.address || "",
              commune: item.commune || "", district: item.district || "",
              province: item.province || "", description: item.description || "", history: item.history || "",
              crafts: item.crafts || "", craftIds: (item.craft_ids || []).map(String), activities: item.activities || "", cultural_value: item.cultural_value || "",
              visitor_info: item.visitor_info || "", image: item.image || "", video: item.video || "",
            })),
          })));
        })
        .catch((error) => {
          savingAdminMedia.current = false;
          setModal((current) => current ? { ...current, busy: false } : current);
          notify(error.message, "error");
        });
      return;
    }
    setRecords((current) => {
      if (record) return { ...current, [targetKey]: current[targetKey].map((item) => item.id === record.id ? { ...item, ...formData } : item) };
      const nextId = Math.max(0, ...current[targetKey].map((item) => item.id)) + 1;
      const newRecord = { id: nextId, ...formData };
      if (targetKey === "accounts" || targetKey === "artisans") {
        newRecord.created = formatAdminDate(new Date());
      }
      if (targetKey === "crafts") newRecord.code = `NN${String(nextId).padStart(3, "0")}`;
      return { ...current, [targetKey]: [newRecord, ...current[targetKey]] };
    });
    const message = record ? "Đã cập nhật dữ liệu mẫu." : "Đã thêm dữ liệu mẫu.";
    setModal(null);
    notify(message);
    logActivity(message);
  };

  const updateRecord = (pageName, record, patch, message, toastType = "success") => {
    setRecords((current) => ({ ...current, [pageName]: current[pageName].map((item) => item.id === record.id ? { ...item, ...patch } : item) }));
    setModal(null);
    notify(message, toastType);
    logActivity(message);
  };

  const handleAction = (pageName, record, action) => {
    if (pageName === "craftRequests" && ["approve", "reject"].includes(action)) {
      setModal({
        type: "confirm",
        action,
        title: action === "approve" ? "Phê duyệt đề nghị nghề" : "Từ chối đề nghị nghề",
        pageKey: pageName,
        record,
        reason: action === "reject" ? "" : undefined,
        setReason: action === "reject"
          ? (value) => setModal((current) => current ? { ...current, reason: value } : current)
          : undefined,
        message: action === "approve"
          ? `Phê duyệt đề nghị “${record.name}” và bổ sung vào danh mục nghề truyền thống?`
          : `Từ chối đề nghị “${record.name}”?`,
        confirmLabel: action === "approve" ? "Phê duyệt" : "Từ chối",
      });
      return;
    }
    if (action === "toggle" || action === "reject" || action === "clear" || action === "verify" || action === "warn") {
      const actionLabel = action === "verify" ? "Xác minh hồ sơ"
        : action === "reject" ? "Từ chối xác minh"
        : action === "clear" ? "Đánh dấu không vi phạm"
          : action === "warn" ? "Gửi cảnh báo cho nghệ nhân"
          : pageName === "accounts" || pageName === "artisans"
            ? (record.status === "Bị khóa" ? "Mở khóa tài khoản" : "Khóa tài khoản")
            : pageName === "crafts"
              ? (record.status === "Đã ẩn" ? "Hiện nghề truyền thống" : "Ẩn nghề truyền thống")
              : pageName === "products"
                ? (record.status === "Đã ẩn" ? "Hiện sản phẩm" : "Ẩn sản phẩm")
                : pageName === "stories"
                  ? (record.status === "Đã ẩn" ? "Hiện nội dung văn hóa" : "Ẩn nội dung văn hóa")
                  : pageName === "experiences"
                    ? (record.status === "Đã ẩn" ? "Hiện hoạt động trải nghiệm" : "Ẩn hoạt động trải nghiệm")
                    : pageName === "media"
                      ? (record.status === "Đã ẩn" ? "Hiện tư liệu" : "Ẩn tư liệu")
                    : record.status === "Đã ẩn" ? "Hiển thị lại nội dung" : "Ẩn nội dung";
      const warningMessage = {
        crafts: `Lý do cảnh báo sẽ được gửi đến nghệ nhân đã chọn nghề “${record.name}”.`,
        products: `Lý do cảnh báo sẽ được gửi đến nghệ nhân sở hữu sản phẩm “${record.name}”.`,
        stories: `Lý do cảnh báo sẽ được gửi đến nghệ nhân sở hữu nội dung văn hóa “${record.name}”.`,
        experiences: `Lý do cảnh báo sẽ được gửi đến nghệ nhân phụ trách hoạt động “${record.name}”.`,
      }[pageName];
      setModal({
        type: "confirm",
        action,
        title: action === "warn" ? actionLabel : `Xác nhận ${actionLabel.toLowerCase()}`,
        pageKey: pageName,
        record,
        ...(["reject", "warn"].includes(action) ? { reason: "" } : {}),
        message: action === "warn"
          ? warningMessage
          : `Bạn có chắc muốn ${actionLabel.toLowerCase()} “${record.name || record.visitor || record.email}”?`,
        confirmLabel: action === "warn" ? "Gửi cảnh báo" : actionLabel,
      });
      return;
    }
    if (action === "approve") return updateRecord(pageName, record, { status: "Đã duyệt" }, `Đã duyệt ${record.name}.`);
  };

  const openDetails = (pageName, record, definition) => {
    const detailFields = pageName === "crafts"
      ? [...definition.fields, "submittedBy", "submittedStartYear", "submittedJourney"]
      : definition.fields;
    const labels = Object.fromEntries(detailFields.map((field) => [field, ({
      name: pageName === "crafts" ? "Tên nghề" : pageName === "villages" ? "Tên làng nghề" : pageName === "accounts" || pageName === "artisans" ? "Họ và tên" : pageName === "media" ? "Tên tệp" : "Tên nội dung",
      code: pageName === "villages" ? "Mã làng nghề" : "Mã nghề", email: "Email", phone: "Số điện thoại",
      role: "Vai trò", created: pageName === "media" ? "Ngày tải lên" : "Ngày tạo",
      status: pageName === "media" ? "Trạng thái hiển thị" : "Trạng thái", craft: "Nghề truyền thống",
      category: ["crafts", "craftRequests"].includes(pageName) ? "Danh mục nghề" : "Danh mục sản phẩm", price: "Giá tham khảo",
      village: pageName === "crafts" ? "Làng nghề liên quan" : "Làng nghề",
      location: "Địa phương / địa điểm",
      address: "Địa chỉ",
      commune: "Xã/phường",
      province: "Tỉnh/thành phố",
      crafts: "Nghề truyền thống liên quan",
      history: pageName === "crafts" ? "Lịch sử hình thành và phát triển" : "Lịch sử hình thành",
      process: pageName === "crafts" ? "Quy trình sản xuất" : "Quy trình thực hiện",
      value: "Giá trị văn hóa", cultural_value: "Giá trị văn hóa", characteristics: "Đặc trưng nghề",
      description: pageName === "crafts" ? "Giới thiệu nghề" : pageName === "villages" ? "Giới thiệu làng nghề" : "Mô tả",
      visitor_info: "Thông tin tham quan",
      experience: "Năm kinh nghiệm", startYear: "Năm bắt đầu gắn bó",
      submittedStartYear: "Năm bắt đầu gắn bó (nghệ nhân đề xuất)",
      submittedBy: "Nghệ nhân đề xuất", submittedJourney: "Quá trình làm nghề (nghệ nhân đề xuất)",
      careerJourney: "Quá trình làm nghề",
      verification: "Xác minh", bio: "Giới thiệu bản thân",
      journey: "Quá trình gìn giữ nghề", products: "Sản phẩm đã đăng",
      stories: "Câu chuyện văn hóa",
      activities: pageName === "villages" ? "Hoạt động sản xuất" : "Hoạt động trải nghiệm",
      artisan: "Nghệ nhân", material: "Chất liệu", topic: "Chủ đề",
      content: "Nội dung", summary: "Tóm tắt", requirements: "Yêu cầu tham gia",
      duration: "Thời lượng", schedule: "Thời gian", capacity: "Sức chứa",
      type: pageName === "media" ? "Loại tệp" : "Loại nội dung", visitor: "Du khách", subject: "Được đánh giá", rating: "Số sao",
      comment: "Nhận xét", author: "Người đăng", reason: "Lý do báo cáo", reported: "Thời gian báo cáo",
      image: "Hình ảnh", preview: "Hình ảnh xem trước", video: "Video", documents: "Minh chứng",
      uploader: "Người đăng tải", ownerGroup: "Nhóm người đăng",
      relatedContent: "Nội dung liên quan", caption: "Chú thích",
    })[field] || field]));
    labels.documents = "Minh chứng";
    labels.ownerGroup = "Nhóm người đăng";
    setModal({
      type: "view",
      title: pageName === "artisans"
        ? "Hồ sơ nghệ nhân"
        : pageName === "crafts" ? "Chi tiết nghề truyền thống"
        : pageName === "villages" ? "Chi tiết làng nghề"
        : pageName === "experiences" ? "Chi tiết hoạt động trải nghiệm"
          : pageName === "media" ? "Chi tiết tư liệu" : "Chi tiết nội dung",
      pageKey: pageName,
      record,
      labels,
    });
  };

  const confirmDelete = (pageName, record) => {
    if (["crafts", "villages"].includes(pageName)) {
      setModal({
        type: "confirm",
        action: pageName === "crafts" ? "deleteCraft" : "deleteVillage",
        title: pageName === "crafts" ? "Xóa nghề truyền thống?" : "Xóa làng nghề?",
        pageKey: pageName,
        record,
        message: `Bạn có chắc muốn xóa “${record.name}”? Hệ thống sẽ kiểm tra dữ liệu đang liên kết trước khi xóa.`,
        confirmLabel: "Xóa",
      });
      return;
    }
    if (pageName === "media") {
      setModal({
        type: "confirm",
        action: "deleteMedia",
        title: "Xóa vĩnh viễn tư liệu?",
        pageKey: pageName,
        record,
        message: `Bạn có chắc muốn xóa tư liệu “${record.name}”? Thao tác này không thể hoàn tác; tệp trên Cloudinary cũng sẽ bị xóa nếu có.`,
        confirmLabel: "Xóa vĩnh viễn",
      });
      return;
    }
    if (pageName === "accounts") {
      setModal({
        type: "confirm",
        action: "deleteAccount",
        title: "Xóa vĩnh viễn tài khoản?",
        pageKey: pageName,
        record,
        message: `Bạn có chắc muốn xóa tài khoản “${record.name || record.email}”? Thao tác này không thể hoàn tác và có thể xóa cả hồ sơ nghệ nhân, nội dung, sản phẩm cùng dữ liệu liên kết.`,
        confirmLabel: "Xóa vĩnh viễn",
      });
      return;
    }

    setModal({
      type: "confirm",
      action: "delete",
      title: "Xác nhận xóa nội dung",
      pageKey: pageName,
      record,
      message: `Bạn có chắc muốn xóa “${record.name || record.visitor || record.email}”? Thao tác này chỉ tác động lên dữ liệu mẫu của phiên hiện tại.`,
      confirmLabel: "Xóa nội dung",
    });
  };
  const confirmModalAction = () => {
    const { pageKey: targetKey, record } = modal;
    if (["approve", "reject"].includes(modal.action) && targetKey === "craftRequests") {
      if (modal.action === "reject" && !modal.reason?.trim()) {
        notify("Vui lòng nhập lý do từ chối.", "error");
        return;
      }
      const status = modal.action === "approve" ? "da_duyet" : "tu_choi";
      adminContentService.reviewCraftRequest(record.id, { status, reason: modal.reason || "" })
        .then(() => {
          setRecords((current) => ({
            ...current,
            craftRequests: current.craftRequests.map((item) => item.id === record.id
              ? { ...item, status: modal.action === "approve" ? "Đã duyệt" : "Từ chối", rejectionReason: modal.reason || "" }
              : item),
          }));
          setModal(null);
          const message = modal.action === "approve"
            ? `Đã phê duyệt đề nghị “${record.name}”.`
            : `Đã từ chối đề nghị “${record.name}”.`;
          notify(message, modal.action === "approve" ? "approve" : "reject");
          logActivity(message);
          if (modal.action === "approve") {
            adminContentService.getCrafts()
              .then((items) => {
                setRecords((current) => ({ ...current, crafts: items.map(mapAdminCraft) }));
              })
              .catch((error) => {
                notify(`Đã duyệt đề nghị nhưng không thể tải lại danh sách nghề: ${error.message}`, "warning");
              });
          }
        })
        .catch((error) => notify(error.message, "error"));
      return;
    }
    if (modal.action === "deleteCraft" || modal.action === "deleteVillage") {
      if (modal.busy) return;
      setModal((current) => current ? { ...current, busy: true, error: "" } : current);
      const request = modal.action === "deleteCraft"
        ? adminContentService.deleteCraft(record.id)
        : adminContentService.deleteVillage(record.id);
      request
        .then(() => {
          setRecords((current) => ({
            ...current,
            [targetKey]: current[targetKey].filter((item) => String(item.id) !== String(record.id)),
          }));
          setModal(null);
          notify(`Đã xóa “${record.name}”.`, "delete");
        })
        .catch(async (error) => {
          if (/liên kết|ảnh hưởng/i.test(error.message)) {
            const confirmed = window.confirm(`${error.message}\nBạn vẫn muốn tiếp tục xóa?`);
            if (confirmed) {
              try {
                if (modal.action === "deleteCraft") await adminContentService.deleteCraft(record.id, true);
                else await adminContentService.deleteVillage(record.id, true);
                setRecords((current) => ({
                  ...current,
                  [targetKey]: current[targetKey].filter((item) => String(item.id) !== String(record.id)),
                }));
                setModal(null);
                notify(`Đã xóa “${record.name}”.`, "delete");
              } catch (confirmError) {
                notify(confirmError.message, "error");
              }
            } else {
              setModal(null);
            }
          } else {
            notify(error.message, "error");
            setModal((current) => current ? { ...current, busy: false } : current);
          }
        });
      return;
    }
    if (modal.action === "deleteAccount") {
      if (modal.busy) return;
      const accountName = record.name || record.email;
      setModal((current) => current ? { ...current, busy: true, error: "" } : current);
      adminAccountService.deleteAccount(record.id)
        .then(() => {
          setRecords((current) => ({
            ...current,
            accounts: current.accounts.filter((item) => String(item.id) !== String(record.id)),
            artisans: current.artisans.filter((item) => String(item.id) !== String(record.id)),
          }));
          setModal(null);
          const message = `Đã xóa vĩnh viễn tài khoản ${accountName}.`;
          notify(message, "delete");
          logActivity(message);
        })
        .catch((error) => {
          const message = error.message || "Không thể xóa tài khoản. Vui lòng thử lại.";
          setModal((current) => current ? { ...current, busy: false, error: message } : current);
          notify(message, "error");
        });
      return;
    }
    if (modal.action === "deleteMedia") {
      if (modal.busy) return;
      const mediaName = record.name || "tư liệu";
      setModal((current) => current ? { ...current, busy: true, error: "" } : current);
      adminContentService.deleteMedia(record.id)
        .then(() => {
          setRecords((current) => ({
            ...current,
            media: current.media.filter((item) => String(item.id) !== String(record.id)),
          }));
          setModal(null);
          const message = `Đã xóa tư liệu “${mediaName}”.`;
          notify(message, "delete");
          logActivity(message);
        })
        .catch((error) => {
          const message = error.message || "Không thể xóa tư liệu. Vui lòng thử lại.";
          setModal((current) => current ? { ...current, busy: false, error: message } : current);
          notify(message, "error");
        });
      return;
    }
    if (modal.action === "warn") {
      if (!modal.reason?.trim()) {
        notify("Vui lòng nhập lý do cảnh báo.", "error");
        return;
      }
      const warningServices = {
        crafts: () => adminContentService.warnCraftArtisans(record.id, modal.reason.trim()),
        products: () => productService.warnArtisan(record.id, modal.reason.trim()),
        stories: () => adminContentService.warnStoryArtisan(record.id, modal.reason.trim()),
        experiences: () => adminContentService.warnExperienceArtisan(record.id, modal.reason.trim()),
      };
      const sendWarning = warningServices[targetKey]?.();
      if (!sendWarning) {
        notify("Không thể gửi cảnh báo cho loại nội dung này.", "error");
        return;
      }
      sendWarning
        .then((result) => {
          setModal(null);
          const recipientCount = Number(result?.recipientCount) || 0;
          const subjectTypes = {
            crafts: "nghề",
            products: "sản phẩm",
            stories: "nội dung văn hóa",
            experiences: "hoạt động trải nghiệm",
          };
          const subjectType = subjectTypes[targetKey];
          const message = `Đã gửi cảnh báo về ${subjectType} “${record.name}” đến ${recipientCount} nghệ nhân.`;
          notify(message, "warning");
          logActivity(message);
        })
        .catch((error) => notify(error.message, "error"));
      return;
    }
    if (modal.action === "verify" || modal.action === "reject") {
      if (modal.action === "reject" && !modal.reason?.trim()) {
        notify("Vui lòng nhập lý do từ chối hồ sơ.", "error");
        return;
      }
      const status = modal.action === "verify" ? "da_xac_minh" : "tu_choi";
      const message = modal.action === "verify"
        ? `Đã xác minh nghệ nhân ${record.name}.`
        : `Đã từ chối xác minh hồ sơ ${record.name}.`;
      artisanProfileService.updateVerificationStatus(record.id, status, modal.reason || "")
        .then(() => updateRecord(
          targetKey,
          record,
          { verification: modal.action === "verify" ? "Đã xác minh" : "Từ chối" },
          message,
          modal.action === "verify" ? "approve" : "reject"
        ))
        .catch((error) => notify(error.message, "error"));
      return;
    }
    if (modal.action === "clear") return updateRecord(targetKey, record, { status: "Không vi phạm" }, "Đã đóng báo cáo: nội dung không vi phạm.");
    if (modal.action === "toggle") {
      if (targetKey === "media") {
        const visible = record.status === "Đã ẩn";
        const message = visible
          ? `Đã hiển thị lại tư liệu “${record.name}”.`
          : `Đã ẩn tư liệu “${record.name}” khỏi nội dung công khai.`;
        adminContentService.updateMediaVisibility(record.id, visible)
          .then(() => updateRecord(
            targetKey,
            record,
            { status: visible ? "Đang hiển thị" : "Đã ẩn" },
            message,
            visible ? "show" : "hide"
          ))
          .catch((error) => notify(error.message, "error"));
        return;
      }
      if (targetKey === "accounts" || targetKey === "artisans") {
        const nextStatus = record.status === "Bị khóa" ? "hoat_dong" : "bi_khoa";
        const nextLabel = nextStatus === "bi_khoa" ? "Bị khóa" : "Hoạt động";
        const message = nextStatus === "bi_khoa"
          ? `Đã khóa tài khoản ${record.name}.`
          : `Đã mở khóa tài khoản ${record.name}.`;
        adminAccountService.updateStatus(record.id, nextStatus)
          .then(() => updateRecord(
            targetKey,
            record,
            { status: nextLabel },
            message,
            nextStatus === "bi_khoa" ? "lock" : "unlock"
          ))
          .catch((error) => notify(error.message, "error"));
        return;
      }
      if (targetKey === "crafts") {
        const nextStatus = record.status === "Đã ẩn" ? "hoat_dong" : "tam_ngung";
        const nextLabel = nextStatus === "hoat_dong" ? "Đang hoạt động" : "Đã ẩn";
        const message = nextStatus === "hoat_dong"
          ? `Đã hiển thị lại nghề “${record.name}”.`
          : `Đã ẩn nghề “${record.name}” khỏi danh mục chung.`;
        adminContentService.updateCraftStatus(record.id, nextStatus)
          .then(() => updateRecord(targetKey, record, { status: nextLabel }, message, nextStatus === "hoat_dong" ? "show" : "hide"))
          .catch((error) => notify(error.message, "error"));
        return;
      }
      if (targetKey === "products") {
        const nextStatus = record.status === "Đã ẩn" ? "da_dang" : "bi_an";
        const nextLabel = nextStatus === "da_dang" ? "Đã duyệt" : "Đã ẩn";
        const message = nextStatus === "da_dang"
          ? `Đã hiển thị lại sản phẩm “${record.name}”.`
          : `Đã ẩn sản phẩm “${record.name}”.`;
        productService.updateAdminVisibility(record.id, nextStatus)
          .then(() => updateRecord(targetKey, record, { status: nextLabel }, message, nextStatus === "da_dang" ? "show" : "hide"))
          .catch((error) => notify(error.message, "error"));
        return;
      }
      if (targetKey === "stories" || targetKey === "experiences") {
        const statusByPage = {
          stories: { visible: "da_dang", label: "nội dung văn hóa" },
          experiences: { visible: "dang_mo", label: "hoạt động trải nghiệm" },
        };
        const config = statusByPage[targetKey];
        const nextStatus = record.status === "Đã ẩn" ? config.visible : "bi_an";
        const nextLabel = nextStatus === "bi_an" ? "Đã ẩn" : "Đã duyệt";
        const message = nextStatus === "bi_an"
          ? `Đã ẩn ${config.label} “${record.name}”.`
          : `Đã hiển thị lại ${config.label} “${record.name}”.`;
        const updateStatus = targetKey === "stories"
          ? adminContentService.updateStoryStatus(record.id, nextStatus)
          : adminContentService.updateExperienceStatus(record.id, nextStatus);
        updateStatus
          .then(() => updateRecord(targetKey, record, { status: nextLabel }, message, nextStatus === "bi_an" ? "hide" : "show"))
          .catch((error) => notify(error.message, "error"));
        return;
      }
      if (targetKey === "reports") return updateRecord(targetKey, record, { status: "Đã ẩn" }, "Đã ẩn nội dung được báo cáo.", "hide");
      if (targetKey === "reviews") {
        const isShowing = record.status === "Đã ẩn";
        return updateRecord(
          targetKey,
          record,
          { status: isShowing ? "Hiển thị" : "Đã ẩn" },
          isShowing ? "Đã hiển thị lại đánh giá." : "Đã ẩn đánh giá.",
          isShowing ? "show" : "hide"
        );
      }
      const isShowing = record.status === "Đã ẩn";
      return updateRecord(
        targetKey,
        record,
        { status: isShowing ? "Đã duyệt" : "Đã ẩn" },
        isShowing ? "Đã hiển thị lại nội dung." : "Đã ẩn nội dung.",
        isShowing ? "show" : "hide"
      );
    }
    setRecords((current) => ({ ...current, [targetKey]: current[targetKey].filter((item) => item.id !== record.id) }));
    setModal(null);
    notify("Đã xóa nội dung mẫu.", "delete");
    logActivity("Đã xóa một nội dung mẫu.");
  };

  const toastVariant = toast ? toastVariants[toast.type] || toastVariants.success : null;
  const ToastIcon = toastVariant?.icon;

  // Giữ dữ liệu và các thao tác quản trị ở shell để điều hướng giữa các trang không làm mất trạng thái.
  const outletContext = {
    records,
    loadingPages,
    loadErrors,
    activities,
    modal,
    openForm,
    openDetails,
    handleAction,
    confirmDelete,
    closeModal: () => setModal(null),
    saveRecord: handleSave,
    confirmModalAction,
  };

  return (
    <div className={`admin-shell${isSidebarOpen ? " admin-menu-open" : ""}`}>
        <AdminSidebar
          onClose={() => setSidebarOpen(false)}
          reportsCount={records.reports.filter((item) => item.status === "Chờ xử lý").length}
        />

        <main className="admin-main">
            <AdminHeader
              onMenuOpen={() => setSidebarOpen(true)}
            />

            <div className="admin-content">
            {currentPage && (
              <section className="admin-welcome admin-page-banner" aria-labelledby="admin-page-banner-title">
                <div className="admin-welcome-copy">
                  <h2 id="admin-page-banner-title">
                    <span className="admin-welcome-seal"><PageIcon size={22} strokeWidth={2.8} /></span>
                    {currentPage.title}
                  </h2>
                  <p>{currentPage.description}</p>
                </div>
                {["accounts", "artisans", "crafts", "villages"].includes(pageKey) && (
                  <button
                    className="admin-primary-button admin-banner-action"
                    type="button"
                    onClick={() => openForm(pageKey, currentPage)}
                  >
                    <Plus size={16} />
                    {currentPage.addLabel}
                  </button>
                )}
              </section>
            )}
            <Outlet context={outletContext} />
            <footer className="admin-footer">
                <span>. Gìn giữ tinh hoa nghề Việt.</span>
                <span><i /> Hệ thống đang hoạt động</span>
            </footer>
            </div>
        </main>
        {isSidebarOpen && <button type="button" 
        className="admin-backdrop" aria-label="Đóng menu" 
        onClick={() => setSidebarOpen(false)} />
        }
      <AccountModal
        key={modal ? `${modal.pageKey}-${modal.type}-${modal.record?.id || "new"}` : "closed"}
        modal={modal}
        onClose={() => setModal(null)}
        onSave={handleSave}
        onConfirm={confirmModalAction}
        onReasonChange={(reason) => setModal((current) => current ? { ...current, reason } : current)}
      />
      {toast && (
        <div className={`admin-toast admin-toast--${toastVariant.className}`} role="status" aria-live="polite">
          <ToastIcon size={18} aria-hidden="true" />
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
