import { create } from "zustand";
import type { TripFormValues, TripPlan } from "@/types";
import { ApiError, planTrip } from "@/lib/api";

interface TripStore {
  isLoading: boolean;
  error: string | null;
  plan: TripPlan | null;
  /** Last submitted form values (kept so the form can re-render with them). */
  lastValues: TripFormValues | null;

  submit(values: TripFormValues): Promise<void>;
  reset(): void;
}

export const useTripStore = create<TripStore>((set) => ({
  isLoading: false,
  error: null,
  plan: null,
  lastValues: null,

  async submit(values) {
    set({ isLoading: true, error: null, lastValues: values });
    try {
      const plan = await planTrip(values);
      set({ plan, isLoading: false, error: null });
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Something went wrong while planning your trip.";
      set({ error: message, isLoading: false, plan: null });
    }
  },

  reset() {
    set({ plan: null, error: null, isLoading: false });
  },
}));
