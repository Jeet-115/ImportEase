import { useEffect } from "react";
import toast from "react-hot-toast";

// Mirrors a page's { type, message } status as a toast, so results are seen even
// when the inline message at the top of a long page is scrolled away.
export const useStatusToast = (status) => {
  const { type, message } = status || {};
  useEffect(() => {
    if (!message) return;
    const show = type === "error" ? toast.error : type === "success" ? toast.success : toast;
    show(message, { id: message });
  }, [type, message]);
};
