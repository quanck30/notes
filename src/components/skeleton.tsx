// Khung xương lấp lánh, vẽ theo đúng hình nội dung của từng trang.

function Bone({ className }: { className: string }) {
  return <div className={`shimmer rounded-md ${className}`} />;
}

/** Danh sách sản phẩm ở trang chủ */
export function ListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div aria-busy className="divide-y divide-gray-100">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3">
          <Bone className="size-16 shrink-0 rounded-xl" />
          <div className="flex-1 space-y-2">
            <Bone className="h-4 w-3/4" />
            <Bone className="h-3 w-1/3" />
            <Bone className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Trang chi tiết sản phẩm: ảnh, tên, bảng giá */
export function ProductSkeleton() {
  return (
    <div aria-busy>
      <div className="shimmer aspect-square w-full" />
      <div className="space-y-2 p-4">
        <Bone className="h-6 w-2/3" />
        <Bone className="h-4 w-1/4" />
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] gap-x-3 gap-y-4 px-4">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="contents">
            <Bone className="h-5" />
            <Bone className="h-5 w-16" />
            <Bone className="h-5" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Các trang form: nhãn + ô nhập, cuối là nút */
export function FormSkeleton({ fields = 3, image = false }: { fields?: number; image?: boolean }) {
  return (
    <div aria-busy className="space-y-5 p-4">
      {image && <Bone className="aspect-[4/3] w-full rounded-xl" />}
      {Array.from({ length: fields }, (_, i) => (
        <div key={i} className="space-y-2">
          <Bone className="h-4 w-24" />
          <Bone className="h-12 w-full rounded-xl" />
        </div>
      ))}
      <Bone className="h-12 w-full rounded-xl" />
    </div>
  );
}
