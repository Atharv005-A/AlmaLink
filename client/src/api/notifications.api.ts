import { apiClient } from "./client";
import { getAuthToken } from "@/lib/auth-storage";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

export interface NotificationItem {
  notificationId: number;
  userId: number;
  title: string;
  message: string;
  type: string;
  link?: string;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationsResponse {
  status: string;
  data: NotificationItem[];
  unreadCount: number;
}

export const notificationsApi = {
  getNotifications: async (): Promise<NotificationsResponse> => {
    const token = getAuthToken();
    if (token?.startsWith("demo-jwt-token-")) {
      return { status: "success", data: [], unreadCount: 0 };
    }

    const res = await apiClient.get<NotificationsResponse>("/notifications");
    return res.data;
  },

  markAsRead: async (id: number): Promise<{ status: string; message: string }> => {
    const res = await apiClient.patch<{ status: string; message: string }>(
      `/notifications/${id}/read`
    );
    return res.data;
  },

  markAllAsRead: async (): Promise<{ status: string; message: string }> => {
    const res = await apiClient.post<{ status: string; message: string }>(
      "/notifications/mark-all-read"
    );
    return res.data;
  },

  deleteNotifications: async (
    ids: number[]
  ): Promise<{ status: string; deletedCount: number; message: string }> => {
    const res = await apiClient.delete<{
      status: string;
      deletedCount: number;
      message: string;
    }>("/notifications", { data: { ids } });
    return res.data;
  },
};

export const useNotifications = () => {
  return useQuery({
    queryKey: ["notifications"],
    queryFn: () => notificationsApi.getNotifications(),
    staleTime: 30_000,
    retry: false,
  });
};

export const useMarkNotificationRead = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => notificationsApi.markAsRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
};

export const useMarkAllNotificationsRead = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => notificationsApi.markAllAsRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
};

export const useDeleteNotifications = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ids: number[]) => notificationsApi.deleteNotifications(ids),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
};
