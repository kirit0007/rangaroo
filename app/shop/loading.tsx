export default function ShopLoading() {
  return (
    <div className="min-h-screen bg-[#FFFDF9] pt-28 pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-10 w-64 bg-[#EFE8DE] rounded-2xl mb-3 animate-pulse" />
        <div className="h-5 w-96 max-w-full bg-[#EFE8DE]/70 rounded-xl mb-8 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <div key={i} className="rounded-3xl border border-[#EFE8DE] bg-white overflow-hidden">
              <div className="h-[210px] w-full bg-[#EFE8DE]/70 animate-pulse" />
              <div className="p-5 space-y-3">
                <div className="h-5 w-3/4 bg-[#EFE8DE] rounded-lg animate-pulse" />
                <div className="h-4 w-full bg-[#EFE8DE]/70 rounded-lg animate-pulse" />
                <div className="h-8 w-24 bg-[#EFE8DE] rounded-lg animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
