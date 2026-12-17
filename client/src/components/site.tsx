import { Link, NavLink, useNavigate } from "react-router-dom";
import { useState } from "react";
import userApi from "../api/userApi";
import { useNotifications } from "../context/NotificationContext";

type SiteNavProps = {
  current?: "hall" | "profile";
};

const navItems = [{ key: "hall", label: "招新大厅", to: "/hall" }] as const;

const userNavItems = [
  { key: "notifications", label: "消息通知", to: "/notifications" },
  { key: "profile", label: "个人中心", to: "/profile" },
] as const;

export function LogoMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
    </svg>
  );
}

export function SiteNav({ current }: SiteNavProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [dropdownTimer, setDropdownTimer] = useState<NodeJS.Timeout | null>(
    null,
  );
  const [isLoggedIn] = useState(userApi.isLoggedIn());
  const [currentUser] = useState(userApi.getCurrentUser());
  const { messageCount, profileCount } = useNotifications();
  const navigate = useNavigate();

  const handleLogout = () => {
    userApi.logout();
    setIsDropdownOpen(false);
    navigate("/hall");
  };

  const handleMouseEnter = () => {
    // 清除之前的定时器
    if (dropdownTimer) {
      clearTimeout(dropdownTimer);
      setDropdownTimer(null);
    }
    // 立即显示下拉菜单
    setIsDropdownOpen(true);
  };

  const handleMouseLeave = () => {
    // 设置300ms延时后隐藏下拉菜单
    const timer = setTimeout(() => {
      setIsDropdownOpen(false);
      setDropdownTimer(null);
    }, 300);
    setDropdownTimer(timer);
  };

  return (
    <nav className="sticky top-0 z-50 bg-primary-700 text-white shadow-lg">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/hall" className="flex items-center space-x-2">
          <LogoMark />
          <span className="text-xl font-bold">人才招聘</span>
        </Link>

        <div className="hidden space-x-8 md:flex">
          {navItems.map((item) => (
            <NavLink
              key={item.key}
              to={item.to}
              className={({ isActive }) =>
                `transition-colors ${
                  isActive || current === item.key
                    ? "text-primary-200"
                    : "hover:text-primary-200"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
          {isLoggedIn &&
            userNavItems.map((item) => {
              const badgeCount =
                item.key === "notifications" ? messageCount : profileCount;
              return (
                <NavLink
                  key={item.key}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex items-center gap-1 transition-colors ${
                      isActive ? "text-primary-200" : "hover:text-primary-200"
                    }`
                  }
                >
                  {item.label}
                  {badgeCount > 0 && (
                    <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-500 px-1 text-xs font-medium text-white">
                      {badgeCount > 99 ? "99+" : badgeCount}
                    </span>
                  )}
                </NavLink>
              );
            })}
        </div>

        {isLoggedIn ? (
          <div
            className="relative"
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
          >
            <button className="flex items-center space-x-2 rounded-lg px-3 py-2 transition-colors hover:bg-white/10">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-500">
                {currentUser?.username.charAt(0).toUpperCase()}
              </div>
              <span className="hidden sm:inline">{currentUser?.username}</span>
            </button>
            {isDropdownOpen && (
              <div
                className="absolute right-0 mt-2 w-48 rounded-lg bg-white shadow-lg text-neutral-800 py-2 z-10"
                onMouseEnter={handleMouseEnter}
                onMouseLeave={handleMouseLeave}
              >
                <Link
                  to="/notifications"
                  className="block px-4 py-2 hover:bg-neutral-100 transition-colors md:hidden"
                >
                  <div className="flex items-center justify-between">
                    <span>消息通知</span>
                    {messageCount > 0 && (
                      <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-500 px-1.5 text-xs font-medium text-white">
                        {messageCount > 99 ? "99+" : messageCount}
                      </span>
                    )}
                  </div>
                </Link>
                <Link
                  to="/profile"
                  className="block px-4 py-2 hover:bg-neutral-100 transition-colors md:hidden"
                >
                  <div className="flex items-center justify-between">
                    <span>个人中心</span>
                    {profileCount > 0 && (
                      <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-500 px-1.5 text-xs font-medium text-white">
                        {profileCount > 99 ? "99+" : profileCount}
                      </span>
                    )}
                  </div>
                </Link>
                <button
                  onClick={handleLogout}
                  className="w-full text-left px-4 py-2 hover:bg-neutral-100 transition-colors"
                >
                  退出登录
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="flex space-x-4">
            <Link
              to="/login"
              className="rounded-lg border border-white/30 px-4 py-2 transition-colors hover:bg-white/10"
            >
              登录
            </Link>
            <Link
              to="/login"
              className="rounded-lg bg-primary-500 px-4 py-2 transition-colors hover:bg-primary-600"
            >
              注册
            </Link>
          </div>
        )}
      </div>
    </nav>
  );
}
