export default function ProductDetailLoading() {
  return (
    <div className="min-h-screen bg-[#FFFDF9] pt-28 pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-4 w-52 bg-[#EFE8DE] rounded-full mb-8 animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-6">
            <div className="aspect-square w-full rounded-3xl bg-[#EFE8DE]/70 animate-pulse" />
            <div className="mt-4 flex gap-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="w-16 h-16 rounded-2xl bg-[#EFE8DE]/70 animate-pulse" />
              ))}
            </div>
          </div>
          <div className="lg:col-span-6 space-y-5">
            <div className="h-6 w-32 bg-[#EFE8DE] rounded-full animate-pulse" />
            <div className="h-10 w-3/4 bg-[#EFE8DE] rounded-2xl animate-pulse" />
            <div className="h-5 w-full bg-[#EFE8DE]/70 rounded-xl animate-pulse" />
            <div className="h-9 w-40 bg-[#EFE8DE] rounded-xl animate-pulse" />
            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="h-20 rounded-2xl bg-[#EFE8DE]/60 animate-pulse" />
              <div className="h-20 rounded-2xl bg-[#EFE8DE]/60 animate-pulse" />
            </div>
            <div className="h-32 rounded-2xl bg-[#EFE8DE]/60 animate-pulse" />
            <div className="h-14 rounded-2xl bg-[#EFE8DE] animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  );
}
