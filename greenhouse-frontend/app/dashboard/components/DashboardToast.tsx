"use client";

interface DashboardToastProps {
  message: string | null;
  isError?: boolean;
}

export default function DashboardToast({ message, isError }: DashboardToastProps) {
  if (!message) return null;

  const isErr = isError ?? message.startsWith("Error:");
  const bgClass = isErr ? "bg-red-600" : "bg-emerald-600";

  return (
    <div
      role="alert"
      className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-3 rounded-xl ${bgClass} text-white shadow-lg toast-enter`}
    >
      <span className="flex-shrink-0 w-8 h-8 rounded-full bg-white/20 flex items-center justify-center">
        {isErr ? (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        ) : (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        )}
      </span>
      <span className="font-medium">{message}</span>
    </div>
  );
}
