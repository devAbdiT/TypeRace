export default function SectionSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="py-10 space-y-4">
      <div className="h-6 w-44 rounded-lg bg-[#11151e] animate-pulse" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className="h-36 rounded-2xl bg-[#11151e] border border-[#252e40] animate-pulse"
          />
        ))}
      </div>
    </div>
  );
}
