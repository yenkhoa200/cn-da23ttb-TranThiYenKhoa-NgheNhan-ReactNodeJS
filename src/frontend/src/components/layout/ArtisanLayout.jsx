import {
  BookOpen,
  Bell,
  CalendarDays,
  ChevronDown,
  CircleHelp,
  Image,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Package,
  Settings,
  Sprout,
  Sun,
  Type,
  UserRound,
  ClipboardList,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import logo from "../../assets/icons/logo_v1.png";
import ArtisanToastProvider from "../common/ArtisanToastProvider.jsx";
import { ROUTES } from "../../routes/path.js";
import notificationService from "../../services/notificationService.js";
import "../../styles/ArtisanLayout.css";
/*Chế độ cho chức năng cài đặt */
const settingsStorageKey = "artisan-ui-settings";
const defaultSettings = { fontSize: "medium", theme: "light" };

function readStoredSettings() {
  try {
    const stored = JSON.parse(window.localStorage.getItem(settingsStorageKey) || "null");
    return {
      fontSize: ["small", "medium", "large"].includes(stored?.fontSize)
        ? stored.fontSize
        : defaultSettings.fontSize,
      theme: ["light", "dark"].includes(stored?.theme)
        ? stored.theme
        : defaultSettings.theme,
    };
  } catch {
    return defaultSettings;
  }
}

const navigationGroups = [

  {
    items: [
      { label: "Tổng quan", icon: LayoutDashboard, to: ROUTES.ARTISAN_DASHBOARD },
      { label: "Nghề truyền thống", icon: Sprout, to: ROUTES.ARTISAN_CRAFTS },
      { label: "Câu chuyện văn hóa", icon: BookOpen, to: ROUTES.ARTISAN_STORY },
      { label: "Sản phẩm của tôi", icon: Package, to: ROUTES.ARTISAN_ADD_PRODUCT },
      { label: "Thư viện hình ảnh & video", icon: Image, to: ROUTES.ARTISAN_MEDIA },
      { label: "Hồ sơ cá nhân", icon: UserRound, to: ROUTES.ARTISAN_PROFILE },

      { label: "Hoạt động trải nghiệm", icon: CalendarDays, to: ROUTES.ARTISAN_EXPERIENCES },
      { label: "Danh sách đăng ký", icon: ClipboardList, to: ROUTES.ARTISAN_REGISTRATIONS },
      { label: "Đánh giá & nhận xét", icon: MessageSquare, to: ROUTES.ARTISAN_REVIEWS },
    ],
  },
  {
    items: [

    ],
  },
];

function readStoredUser() {
  try {
    const user = JSON.parse(window.localStorage.getItem("auth-user") || "null");
    return user && typeof user === "object" ? user : null;
  } catch {
    return null;
  }
}

export default function ArtisanLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const userMenuRef = useRef(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settings, setSettings] = useState(readStoredSettings);
  const [draftSettings, setDraftSettings] = useState(settings);
  const [settingsError, setSettingsError] = useState("");
  const [authUser, setAuthUser] = useState(readStoredUser);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [notificationError, setNotificationError] = useState("");
  const dateParts = new Intl.DateTimeFormat("vi-VN", {
    day: "numeric",
    month: "numeric",
    year: "numeric",
    weekday: "short",
  }).formatToParts(new Date());
  const currentDate = `${dateParts.find((part) => part.type === "weekday")?.value}, ${dateParts.find((part) => part.type === "day")?.value}/${dateParts.find((part) => part.type === "month")?.value}/${dateParts.find((part) => part.type === "year")?.value}`;
  const userName = authUser?.name || "Nghệ nhân";
  const avatarUrl = authUser?.avatarUrl || authUser?.avatar || authUser?.anh_dai_dien;
  const isDashboard = location.pathname === ROUTES.ARTISAN_DASHBOARD;
  const breadcrumbItems = location.pathname === ROUTES.ARTISAN_EXPERIENCES
    ? [
      { label: "Tổng quan", to: ROUTES.ARTISAN_DASHBOARD },
      { label: "Hoạt động trải nghiệm", to: ROUTES.ARTISAN_EXPERIENCES },
      { label: "Danh sách hoạt động", current: true },
    ]
    : location.pathname === ROUTES.ARTISAN_EXPERIENCE_CREATE
      ? [
        { label: "Tổng quan", to: ROUTES.ARTISAN_DASHBOARD },
        { label: "Hoạt động trải nghiệm", to: ROUTES.ARTISAN_EXPERIENCES },
        { label: "Thêm hoạt động mới", current: true },
      ]
      : [
        { label: "Tổng quan", to: ROUTES.ARTISAN_DASHBOARD },
        {
          label: navigationGroups.flatMap((group) => group.items)
            .find((item) => item.to === location.pathname)?.label || "Không gian nghệ nhân",
          current: true,
        },
      ];

  useEffect(() => {
    const syncUser = () => setAuthUser(readStoredUser());
    window.addEventListener("auth-user-updated", syncUser);
    return () => window.removeEventListener("auth-user-updated", syncUser);
  }, []);

  // Tải hộp thư riêng của nghệ nhân hiện đăng nhập và làm mới định kỳ.
  useEffect(() => {
    if (!authUser?.id) {
      return undefined;
    }

    let active = true;
    const loadNotifications = async () => {
      try {
        const items = await notificationService.getArtisanNotifications();
        if (active) {
          setNotifications(items);
          setNotificationError("");
        }
      } catch (error) {
        if (active) setNotificationError(error.message);
      }
    };

    loadNotifications();
    const intervalId = window.setInterval(loadNotifications, 30000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [authUser?.id]);

  useEffect(() => {
    if (!isUserMenuOpen) return undefined;

    const closeOnOutsideClick = (event) => {
      if (!userMenuRef.current?.contains(event.target)) setIsUserMenuOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setIsUserMenuOpen(false);
    };

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isUserMenuOpen]);

  useEffect(() => {
    if (!isSettingsOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setIsSettingsOpen(false);
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [isSettingsOpen]);

  const openSettings = () => {
    setDraftSettings(settings);
    setSettingsError("");
    setIsSettingsOpen(true);
  };

  const saveSettings = () => {
    try {
      window.localStorage.setItem(settingsStorageKey, JSON.stringify(draftSettings));
      setSettings(draftSettings);
      setIsSettingsOpen(false);
      setSettingsError("");
    } catch {
      setSettingsError("Không thể lưu cài đặt trên thiết bị này. Vui lòng kiểm tra quyền lưu trữ của trình duyệt.");
    }
  };

  const handleLogout = () => {
    window.localStorage.removeItem("auth-token");
    window.localStorage.removeItem("auth-user");
    setAuthUser(null);
    setNotifications([]);
    setNotificationOpen(false);
    setIsUserMenuOpen(false);
    navigate(ROUTES.ARTISAN_LOGIN, { replace: true });
  };

  const unreadNotificationCount = notifications.filter((notification) => !notification.isRead).length;
  const toggleNotifications = async () => {
    const isOpening = !notificationOpen;
    setNotificationOpen(isOpening);
    if (!isOpening) return;

    setNotificationError("");
    try {
      const currentNotifications = await notificationService.getArtisanNotifications();
      setNotifications(currentNotifications);
      await notificationService.markAllArtisanRead();
      setNotifications(currentNotifications.map((notification) => ({ ...notification, isRead: true })));
    } catch (error) {
      setNotificationError(error.message);
    }
  };

  return (
    <ArtisanToastProvider>
      <div className={`artisan-shell${isSidebarOpen ? " artisan-shell-menu-open" : ""}`} data-theme={settings.theme} data-font-size={settings.fontSize}>
        <aside className="artisan-sidebar">
          <NavLink
            className="artisan-brand"
            to={ROUTES.ARTISAN_DASHBOARD}
            aria-label="Tinh Hoa Việt - Trang tổng quan"
            onClick={() => setIsSidebarOpen(false)}
          >
            <img src={logo} alt="" />
            <span>Tinh Hoa Việt</span>
          </NavLink>

          <div className="artisan-sidebar-label">
            <span>KHÔNG GIAN NGHỆ NHÂN</span>
            <button
              className="artisan-sidebar-toggle"
              type="button"
              aria-label={isSidebarOpen ? "Đóng menu" : "Mở menu"}
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            >
              <Menu size={15} />
            </button>
          </div>

          <nav className="artisan-navigation" aria-label="Điều hướng nghệ nhân">
            {navigationGroups.map((group) => (
              <div className="artisan-nav-group" key={group.title || "overview"}>
                {group.title && <h2 className="artisan-nav-section-title">{group.title}</h2>}
                {group.items.map(({ label, icon: Icon, to, disabled }) => (
                  disabled ? (
                    <span
                      className="artisan-nav-item artisan-nav-disabled"
                      key={label}
                      aria-disabled="true"
                      title="Tính năng sẽ sớm được cập nhật"
                    >
                      <Icon size={17} aria-hidden="true" />
                      <span>{label}</span>
                    </span>
                  ) : (
                    <NavLink
                      className={({ isActive }) => `artisan-nav-item${isActive ? " active" : ""}`}
                      end={to !== ROUTES.ARTISAN_EXPERIENCES}
                      key={label}
                      to={to}
                      onClick={() => setIsSidebarOpen(false)}
                    >
                      <Icon size={17} aria-hidden="true" />
                      <span>{label}</span>
                    </NavLink>
                  )
                ))}
              </div>
            ))}
          </nav>

          <div className="artisan-sidebar-bottom">
            <button className="artisan-nav-item" type="button" onClick={openSettings}>
              <Settings size={17} aria-hidden="true" />
              <span>Cài đặt</span>
            </button>
            <button className="artisan-nav-item" type="button" onClick={handleLogout}>
              <LogOut size={17} aria-hidden="true" />
              <span>Đăng xuất</span>
            </button>
            <div className="artisan-help-link">
              <CircleHelp size={15} />
              <span>Trợ giúp &amp; hướng dẫn</span>
            </div>
          </div>
        </aside>

        <div className="artisan-main">
          <header className="artisan-header">
            <button
              className="artisan-mobile-menu"
              type="button"
              aria-label={isSidebarOpen ? "Đóng menu" : "Mở menu"}
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            >
              <Menu size={20} />
            </button>
            {isDashboard ? (
              <div className="artisan-header-greeting">
                <h1>Xin chào {userName}!</h1>
                <span>Chào mừng bạn trở lại với Tinh Hoa Việt</span>
              </div>
            ) : (
              <nav className="artisan-header-breadcrumb" aria-label="Điều hướng">
                {breadcrumbItems.map((item, index) => (
                  <span className="artisan-header-breadcrumb-part" key={`${item.label}-${index}`}>
                    {index > 0 && <span className="artisan-header-breadcrumb-separator">/</span>}
                    {item.current ? (
                      <strong aria-current="page">{item.label}</strong>
                    ) : (
                      <NavLink to={item.to}>{item.label}</NavLink>
                    )}
                  </span>
                ))}
              </nav>
            )}
            <div className="artisan-header-actions">
              {isDashboard && (
                <div className="artisan-date">
                  <CalendarDays size={15} />
                  <span>{currentDate}</span>
                </div>
              )}
              <div className="artisan-notification-wrap">
                <button
                  className="artisan-notification"
                  type="button"
                  aria-label={`Thông báo${unreadNotificationCount ? `, ${unreadNotificationCount} chưa đọc` : ""}`}
                  aria-expanded={notificationOpen}
                  onClick={toggleNotifications}
                >
                  <Bell size={17} />
                  {unreadNotificationCount > 0 && (
                    <span className="artisan-notification-count">
                      {unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}
                    </span>
                  )}
                </button>
                {notificationOpen && (
                  <section className="artisan-notification-panel" aria-label="Danh sách thông báo">
                    <div className="artisan-notification-heading">
                      <strong>Thông báo</strong>
                      <span>{unreadNotificationCount} chưa đọc</span>
                    </div>
                    {notificationError && <p className="artisan-notification-error" role="alert">{notificationError}</p>}
                    <div className="artisan-notification-list">
                      {notifications.length ? notifications.map((notification) => (
                        <NavLink
                          className={`artisan-notification-item${notification.isRead ? "" : " unread"}`}
                          key={notification.id}
                          to={notification.href || ROUTES.ARTISAN_PROFILE}
                          onClick={() => setNotificationOpen(false)}
                        >
                          <strong>{notification.title}</strong>
                          <span>{notification.message}</span>
                          <small>{new Date(notification.createdAt).toLocaleString("vi-VN")}</small>
                        </NavLink>
                      )) : !notificationError && <p className="artisan-notification-empty">Chưa có thông báo mới.</p>}
                    </div>
                  </section>
                )}
              </div>
              <div className="artisan-user-menu-wrap" ref={userMenuRef}>
                <button
                  className="artisan-user-menu"
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={isUserMenuOpen}
                  aria-label={isDashboard ? undefined : "Tài khoản nghệ nhân"}
                  onClick={() => setIsUserMenuOpen((open) => !open)}
                >
                  {avatarUrl
                    ? <img className="artisan-avatar" src={avatarUrl} alt="" />
                    : <span className="artisan-avatar artisan-avatar-fallback" aria-hidden="true">{userName.charAt(0)}</span>}
                  {isDashboard && (
                    <>
                      <span>{userName}</span>
                      <ChevronDown size={14} />
                    </>
                  )}
                </button>
                {isUserMenuOpen && (
                  <div className="artisan-user-dropdown" role="menu">
                    {isDashboard && (
                      <div className="artisan-user-dropdown-heading">
                        <strong>{userName}</strong>
                        {authUser?.email && <span>{authUser.email}</span>}
                      </div>
                    )}
                    <NavLink
                      className="artisan-user-dropdown-item"
                      to={ROUTES.ARTISAN_PROFILE}
                      role="menuitem"
                      onClick={() => setIsUserMenuOpen(false)}
                    >
                      <UserRound size={16} aria-hidden="true" />
                      Hồ sơ cá nhân
                    </NavLink>
                    <button className="artisan-user-dropdown-item" type="button" role="menuitem" onClick={handleLogout}>
                      <LogOut size={16} aria-hidden="true" />
                      Đăng xuất
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>

          <div className="artisan-layout-content">
            <Outlet />
            {/*<footer className="artisan-layout-footer">© 2026 Tinh Hoa Việt</footer>*/}
          </div>
        </div>
        {isSidebarOpen && (
          <button
            className="artisan-sidebar-backdrop"
            type="button"
            aria-label="Đóng menu"
            onClick={() => setIsSidebarOpen(false)}
          />
        )}
        {isSettingsOpen && (
          <div
            className="artisan-settings-backdrop"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setIsSettingsOpen(false);
            }}
          >
            <section
              className="artisan-settings-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="artisan-settings-title"
            >
              <header className="artisan-settings-header">
                <div>
                  <span>CÁ NHÂN HÓA KHÔNG GIAN</span>
                  <h2 id="artisan-settings-title">Cài đặt giao diện</h2>
                </div>
                <button type="button" aria-label="Đóng cài đặt" onClick={() => setIsSettingsOpen(false)}>
                  <X size={19} />
                </button>
              </header>

              <section className="artisan-settings-group" aria-labelledby="artisan-font-size-title">
                <div className="artisan-settings-group-title">
                  <Type size={18} />
                  <div>
                    <h3 id="artisan-font-size-title">Cỡ chữ</h3>
                    <p>Chọn mức dễ đọc cho nội dung.</p>
                  </div>
                </div>
                <div className="artisan-settings-options artisan-font-options">
                  {[
                    { value: "small", label: "Nhỏ", size: "14 px", sample: "Aa" },
                    { value: "medium", label: "Vừa", size: "16 px", sample: "Aa" },
                    { value: "large", label: "Lớn", size: "18 px", sample: "Aa" },
                  ].map((option) => (
                    <button
                      className={draftSettings.fontSize === option.value ? "selected" : ""}
                      type="button"
                      key={option.value}
                      aria-pressed={draftSettings.fontSize === option.value}
                      onClick={() => setDraftSettings((current) => ({ ...current, fontSize: option.value }))}
                    >
                      <strong style={{ fontSize: option.size }}>{option.sample}</strong>
                      <span>{option.label}</span>
                      <small>{option.size}</small>
                    </button>
                  ))}
                </div>
              </section>

              <section className="artisan-settings-group" aria-labelledby="artisan-theme-title">
                <div className="artisan-settings-group-title">
                  {draftSettings.theme === "light" ? <Sun size={18} /> : <Moon size={18} />}
                  <div>
                    <h3 id="artisan-theme-title">Chế độ giao diện</h3>
                    <p>Chọn giao diện sáng hoặc tối.</p>
                  </div>
                </div>
                <div className="artisan-settings-options artisan-theme-options">
                  <button
                    className={draftSettings.theme === "light" ? "selected" : ""}
                    type="button"
                    aria-pressed={draftSettings.theme === "light"}
                    onClick={() => setDraftSettings((current) => ({ ...current, theme: "light" }))}
                  >
                    <Sun size={19} />
                    <span>Sáng</span>
                  </button>
                  <button
                    className={draftSettings.theme === "dark" ? "selected" : ""}
                    type="button"
                    aria-pressed={draftSettings.theme === "dark"}
                    onClick={() => setDraftSettings((current) => ({ ...current, theme: "dark" }))}
                  >
                    <Moon size={19} />
                    <span>Tối</span>
                  </button>
                </div>
              </section>

              {settingsError && <p className="artisan-settings-error" role="alert">{settingsError}</p>}
              <footer className="artisan-settings-footer">
                <button type="button" onClick={() => setIsSettingsOpen(false)}>Hủy</button>
                <button className="artisan-settings-save" type="button" onClick={saveSettings}>Lưu cài đặt</button>
              </footer>
            </section>
          </div>
        )}
      </div>
    </ArtisanToastProvider>
  );
}
