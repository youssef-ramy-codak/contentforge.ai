import { ProviderError } from "@/providers/shared";

/**
 * Normalizes any provider-related error into a safe, localized Arabic message
 * for the frontend, while logging the raw details server-side.
 */
export function normalizeProviderError(error: unknown): string {
  // Always log the raw error for backend visibility
  console.error("[Provider Error Handler]:", error);

  if (error instanceof ProviderError) {
    switch (error.code) {
      case "INVALID_KEY":
        return "مفتاح API غير صالح أو مرفوض من المزود. يرجى مراجعة إعدادات المفتاح والمحاولة مجددًا.";
      case "INSUFFICIENT_FUNDS":
        return "رصيد المفتاح غير كافٍ لدى مزود الذكاء الاصطناعي. يرجى شحن الرصيد في حساب المزود.";
      case "RATE_LIMIT":
        return "لقد تجاوزت الحد المسموح به للطلبات لدى مزود الذكاء الاصطناعي. يرجى الانتظار والمحاولة لاحقًا.";
      case "NETWORK":
        return "تعذر الاتصال بمزود الذكاء الاصطناعي بسبب مشكلة في الشبكة. يرجى المحاولة لاحقًا.";
      case "UNSUPPORTED":
        return "النموذج المطلوب غير مدعوم من قبل هذا المزود.";
      case "PROVIDER":
      default:
        return "حدث خطأ غير متوقع أثناء معالجة الطلب لدى مزود الذكاء الاصطناعي. يرجى المحاولة مرة أخرى.";
    }
  }

  // Handle standard JS errors
  if (error instanceof Error) {
    // Pass through explicit validation or system errors thrown locally
    if (
      error.message.includes("النموذج المحدد") ||
      error.message.includes("is not available") ||
      error.message.includes("Monthly generation limit reached")
    ) {
      return error.message; 
    }
  }

  return "تعذر الاتصال بمزود الذكاء الاصطناعي. يرجى التحقق من اتصالك والمحاولة لاحقًا.";
}
