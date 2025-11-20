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

      try {
        await hub.start();
        if (!active) {
          await hub.stop();
          return;
        }
        setConnection(hub);
        setIsConnected(true);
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

    connection.on("AttemptStatusUpdated", handleAttemptStatusUpdated);
    connection.on("ReceiveViolation", handleReceiveViolation);

    return () => {
      connection.off("AttemptStatusUpdated", handleAttemptStatusUpdated);
      connection.off("ReceiveViolation", handleReceiveViolation);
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

export const useSignalR = () => {
  const context = useContext(SignalRContext);
  if (!context) {
    throw new Error("useSignalR must be used within SignalRProvider");
  }
  return context;
};

