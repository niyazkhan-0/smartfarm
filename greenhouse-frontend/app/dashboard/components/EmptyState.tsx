"use client";

interface EmptyStateProps {
  onConnectDevice: () => void;
}

export default function EmptyState({ onConnectDevice }: EmptyStateProps) {
  return (
    <div className="flex items-center justify-center">
      <div className="w-full max-w-xl rounded-2xl border border-emerald-100 bg-white p-10 shadow-sm text-center">
        <div className="mx-auto w-16 h-16 rounded-full bg-amber-50 flex items-center justify-center mb-6">
          <svg
            className="w-9 h-9 text-amber-500"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
            />
          </svg>
        </div>
        <h2 className="text-xl font-semibold text-gray-900 mb-2">
          You don&apos;t have any devices connected
        </h2>
        <p className="text-gray-500 mb-8 max-w-sm mx-auto">
          Connect your ESP32 greenhouse device to start monitoring sensors and controls.
        </p>
        <button
          type="button"
          onClick={onConnectDevice}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 text-white font-medium hover:bg-emerald-700 focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 transition-colors shadow-md hover:shadow-lg"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
          Connect a device
        </button>
      </div>
    </div>
  );
}
