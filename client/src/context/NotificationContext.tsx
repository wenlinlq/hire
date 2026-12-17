import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  ReactNode,
} from "react";
import userApi from "../api/userApi";
import { notificationApi } from "../api/notificationApi";
import { interviewInvitationApi } from "../api/interviewInvitationApi";

// 轮询间隔：毫秒（当前无后端推送，靠轮询拉取未读数）
const POLL_INTERVAL = 10000; // 10秒

interface NotificationContextType {
  messageCount: number;
  profileCount: number;
  totalCount: number;
  refreshNotifications: () => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(
  undefined,
);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [messageCount, setMessageCount] = useState(0);
  const [profileCount, setProfileCount] = useState(0);
  // 防止轮询与 focus/visibility 触发的请求并发堆叠
  const isFetchingRef = useRef(false);

  const fetchNotificationData = useCallback(async () => {
    if (isFetchingRef.current) return;

    const currentUser = userApi.getCurrentUser();
    if (!currentUser) {
      setMessageCount(0);
      setProfileCount(0);
      return;
    }

    isFetchingRef.current = true;
    try {
      // 两个请求并行，降低单次拉取耗时
      const [unreadNotificationData, interviewInvitationData] =
        await Promise.all([
          notificationApi.getUnreadNotifications(currentUser._id),
          interviewInvitationApi.getUserInterviewInvitations(currentUser._id),
        ]);

      setMessageCount(unreadNotificationData.data?.length || 0);
      setProfileCount(interviewInvitationData.data?.length || 0);
    } catch (error) {
      console.error("获取通知数据失败:", error);
    } finally {
      isFetchingRef.current = false;
    }
  }, []);

  useEffect(() => {
    // 首次加载时获取通知数据
    fetchNotificationData();

    // 定时轮询
    const interval = setInterval(fetchNotificationData, POLL_INTERVAL);

    // 切回标签页 / 窗口获得焦点时立即拉取一次，让新消息“瞬时”可见
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        fetchNotificationData();
      }
    };
    const handleWindowFocus = () => {
      fetchNotificationData();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleWindowFocus);

    // 清理
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleWindowFocus);
    };
  }, [fetchNotificationData]);

  const refreshNotifications = useCallback(() => {
    fetchNotificationData();
  }, [fetchNotificationData]);

  const contextValue = useMemo(
    () => ({
      messageCount,
      profileCount,
      totalCount: messageCount + profileCount,
      refreshNotifications,
    }),
    [messageCount, profileCount, refreshNotifications],
  );

  return (
    <NotificationContext.Provider value={contextValue}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (context === undefined) {
    throw new Error(
      "useNotifications must be used within a NotificationProvider",
    );
  }
  return context;
}
