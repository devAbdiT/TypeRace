export default function Loading() {
  return (
    <div className="min-h-screen bg-[#090b10] px-4 py-12">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="h-10 w-64 rounded-xl bg-[#11151e] animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="h-40 rounded-2xl bg-[#11151e] border border-[#252e40] animate-pulse" />
          <div className="h-40 rounded-2xl bg-[#11151e] border border-[#252e40] animate-pulse" />
          <div className="h-40 rounded-2xl bg-[#11151e] border border-[#252e40] animate-pulse" />
        </div>
      </div>
    </div>
  );
}
