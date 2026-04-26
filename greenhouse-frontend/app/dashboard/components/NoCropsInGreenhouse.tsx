"use client";

interface NoCropsInGreenhouseProps {
  onAddCrops: () => void;
  /** Compact inline style when used above readings/summary */
  compact?: boolean;
}

export default function NoCropsInGreenhouse({ onAddCrops, compact }: NoCropsInGreenhouseProps) {
  if (compact) {
    return (
      <div className="rounded-2xl border border-amber-100 bg-gradient-to-r from-amber-50 to-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0">
              <svg className="w-5 h-5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 2v4m0 12v4M2 12h4m12 0h4M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83M4.93 19.07l2.83-2.83m8.48-8.48l2.83-2.83M19.07 4.93l-2.83 2.83m-8.48 8.48l-2.83 2.83" />
              </svg>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-gray-900">No crop linked</h3>
              <p className="text-xs text-gray-500">Add a crop to see ideal ranges and compare with sensor data.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onAddCrops}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
            Add crops
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center flex-1 min-h-[320px]">
      <div className="w-full max-w-xl rounded-2xl border border-emerald-100 bg-white p-10 shadow-sm text-center">
        <div className="mx-auto w-16 h-16 rounded-full bg-emerald-50 flex items-center justify-center mb-6">
          <svg
            className="w-9 h-9 text-emerald-600"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 2v4m0 12v4M2 12h4m12 0h4M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83M4.93 19.07l2.83-2.83m8.48-8.48l2.83-2.83M19.07 4.93l-2.83 2.83m-8.48 8.48l-2.83 2.83"
            />
          </svg>
        </div>
        <h2 className="text-xl font-semibold text-gray-900 mb-2">
          No crops in your greenhouse
        </h2>
        <p className="text-gray-500 mb-8 max-w-sm mx-auto">
          Add a crop to this device to track ideal temperature, humidity, and moisture for your plants.
        </p>
        <button
          type="button"
          onClick={onAddCrops}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 text-white font-medium hover:bg-emerald-700 focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 transition-colors shadow-md hover:shadow-lg"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
          Add crops
        </button>
      </div>
    </div>
  );
}
