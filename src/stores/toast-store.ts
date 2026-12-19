import { create } from "zustand";
import { createId } from "@/lib/utils/id";

export type ToastVariant = "default" | "success" | "warning" | "danger";

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
  action?: ToastAction;
  durationMs: number;
}

interface ToastState {
  toasts: ToastItem[];
  showToast: (input: {
    title: string;
    description?: string;
    variant?: ToastVariant;
    action?: ToastAction;
    durationMs?: number;
  }) => string;
  dismissToast: (id: string) => void;
  clearToasts: () => void;
}

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  showToast: ({
    title,
    description,
    variant = "default",
    action,
    durationMs = 4000,
  }) => {
    const id = createId();
    const item: ToastItem = {
      id,
      title,
      description,
      variant,
      action,
      durationMs,
    };

    set((state) => ({
      toasts: [...state.toasts.slice(-3), item],
    }));

    return id;
  },
  dismissToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((toast) => toast.id !== id),
    })),
  clearToasts: () => set({ toasts: [] }),
}));
