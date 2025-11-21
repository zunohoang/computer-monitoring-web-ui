import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  HubConnection,
  HubConnectionBuilder,
  LogLevel,
} from "@microsoft/signalr";
import { notification } from "antd";
import { useQueryClient } from "@tanstack/react-query";
import { getHubUrl } from "../services/apiClient";
import { useAuth } from "./AuthContext";

type SignalRContextValue = {
  connection: HubConnection | null;
  isConnected: boolean;
};

const SignalRContext = createContext<SignalRContextValue | undefined>(
  undefined
);

export const SignalRProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [connection, setConnection] = useState<HubConnection | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [notify, notificationContext] = notification.useNotification();

  useEffect(() => {
    let active = true;
    let hub: HubConnection | null = null;

    const startConnection = async () => {
      if (!token) {
        setConnection(null);
        setIsConnected(false);
        return;
      }

      hub = new HubConnectionBuilder()
        .withUrl(getHubUrl(), {
          accessTokenFactory: () => token,
        })
        .withAutomaticReconnect()
        .configureLogging(LogLevel.Error)
        .build();

      hub.onclose(() => {
        if (active) {
          setIsConnected(false);
        }
      });

      // Xử lý khi connection reconnect
      hub.onreconnecting(() => {
        console.log("SignalR reconnecting...");
      });

      hub.onreconnected(async () => {
        console.log("SignalR reconnected");
        if (active && hub) {
          setIsConnected(true);
          // Join lại group admins sau khi reconnect
          try {
            await hub.invoke("AddAdminToGroup");
            console.log("Successfully rejoined admins group after reconnect");
          } catch (groupError) {
            console.warn("Failed to rejoin admins group:", groupError);
          }
        }
      });

      try {
        await hub.start();
        if (!active) {
          await hub.stop();
          return;
        }
        setConnection(hub);
        setIsConnected(true);
        
        // Tự động join group "admins" để nhận các thông báo từ backend
        try {
          await hub.invoke("AddAdminToGroup");
          console.log("Successfully joined admins group");
        } catch (groupError) {
          console.warn("Failed to join admins group:", groupError);
        }
      } catch (error) {
        console.error("SignalR connection failed", error);
        setIsConnected(false);
      }
    };

    startConnection();

    return () => {
      active = false;
      if (hub) {
        hub.stop().catch(() => null);
      }
      setConnection((existing) => (existing === hub ? null : existing));
    };
  }, [token]);

  useEffect(() => {
    if (!connection) return;

    const handleAttemptStatusUpdated = (payload: {
      attemptId: number;
      status: string;
      timestamp: string;
    }) => {
      notify.info({
        message: `Thay đổi trạng thái Attempt #${payload.attemptId}`,
        description: `Trạng thái mới: ${payload.status}`,
        placement: "bottomRight",
      });
      queryClient.invalidateQueries({ queryKey: ["attempts"] });
      queryClient.invalidateQueries({ queryKey: ["room"] });
      queryClient.invalidateQueries({ queryKey: ["violations"] });
    };

    const handleReceiveViolation = (payload: {
      attemptId: number;
      description: string;
      violationType: string;
    }) => {
      notify.warning({
        message: `Phát hiện vi phạm attempt #${payload.attemptId}`,
        description: payload.description,
        placement: "bottomRight",
      });
      queryClient.invalidateQueries({ queryKey: ["violations"] });
    };

    const handleAdminReconnected = (payload: {
      userId: string;
      connectionId: string;
      previousConnectionId?: string;
      timestamp: string;
      message: string;
    }) => {
      console.log("[SignalRContext] AdminReconnected event received:", payload);
      // Invalidate tất cả queries để refresh dữ liệu sau khi reconnect
      queryClient.invalidateQueries();
      notify.info({
        message: "Đã kết nối lại",
        description: payload.message,
        placement: "bottomRight",
        duration: 5,
      });
    };

    const handleAttemptReconnected = (payload: {
      attemptId: number;
      deviceId: string;
      deviceName: string;
      ipAddress: string;
      userId: string;
      username: string;
      connectionId: string;
      previousConnectionId?: string;
      timestamp: string;
      message: string;
    }) => {
      console.log("[SignalRContext] AttemptReconnected event received:", payload);
      // Invalidate queries liên quan đến attempt này
      queryClient.invalidateQueries({ queryKey: ["attempt-detail", payload.attemptId] });
      queryClient.invalidateQueries({ queryKey: ["attempt-processes", payload.attemptId] });
      queryClient.invalidateQueries({ queryKey: ["attempt-violations", payload.attemptId] });
      queryClient.invalidateQueries({ queryKey: ["attempt-audit-logs", payload.attemptId] });
      queryClient.invalidateQueries({ queryKey: ["attempt-screenshots", payload.attemptId] });
      queryClient.invalidateQueries({ queryKey: ["attempts"] });
      queryClient.invalidateQueries({ queryKey: ["room"] });
      
      notify.info({
        message: `Attempt #${payload.attemptId} đã kết nối lại`,
        description: payload.message,
        placement: "bottomRight",
        duration: 5,
      });
    };

    const handleScreenshotReceived = (payload: {
      attemptId: number;
      imageUrl: string;
      imageId: number;
      userId: string;
      timestamp: string;
    }) => {
      console.log("[SignalRContext] ScreenshotReceived event received:", payload);
      console.log("[SignalRContext] Invalidating queries for attemptId:", payload.attemptId);
      
      // Invalidate queries để refresh danh sách ảnh
      // Dùng exact: false để invalidate tất cả các pages
      queryClient.invalidateQueries({ 
        queryKey: ["attempt-screenshots", payload.attemptId],
        exact: false 
      });
      queryClient.invalidateQueries({ queryKey: ["attempt-detail", payload.attemptId] });
      
      console.log("[SignalRContext] Queries invalidated, showing notification");
      notify.success({
        message: `Đã nhận ảnh chụp màn hình mới`,
        description: `Attempt #${payload.attemptId} đã gửi ảnh chụp màn hình`,
        placement: "bottomRight",
        duration: 4,
      });
    };

    connection.on("AttemptStatusUpdated", handleAttemptStatusUpdated);
    connection.on("ReceiveViolation", handleReceiveViolation);
    connection.on("AdminReconnected", handleAdminReconnected);
    connection.on("AttemptReconnected", handleAttemptReconnected);
    connection.on("ScreenshotReceived", handleScreenshotReceived);
    
    console.log("[SignalRContext] All event listeners registered, including ScreenshotReceived");

    return () => {
      connection.off("AttemptStatusUpdated", handleAttemptStatusUpdated);
      connection.off("ReceiveViolation", handleReceiveViolation);
      connection.off("AdminReconnected", handleAdminReconnected);
      connection.off("AttemptReconnected", handleAttemptReconnected);
      connection.off("ScreenshotReceived", handleScreenshotReceived);
      console.log("[SignalRContext] All event listeners removed");
    };
  }, [connection, notify, queryClient]);

  const value = useMemo(
    () => ({
      connection,
      isConnected,
    }),
    [connection, isConnected]
  );

  return (
    <SignalRContext.Provider value={value}>
      {notificationContext}
      {children}
    </SignalRContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useSignalR = () => {
  const context = useContext(SignalRContext);
  if (!context) {
    throw new Error("useSignalR must be used within SignalRProvider");
  }
  return context;
};

