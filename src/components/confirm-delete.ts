// Hộp xác nhận xoá dùng SweetAlert2 (MIT). Chỉ tải thư viện khi cần.
export async function confirmDelete(title: string, text: string): Promise<boolean> {
  const { default: Swal } = await import("sweetalert2");
  const result = await Swal.fire({
    title,
    text,
    icon: "warning",
    showCancelButton: true,
    confirmButtonText: "Xoá",
    cancelButtonText: "Huỷ",
    confirmButtonColor: "#dc2626", // đỏ
    cancelButtonColor: "#6b7280", // xám
    reverseButtons: true, // Huỷ bên trái, Xoá bên phải
    focusCancel: true, // lỡ bấm Enter thì là Huỷ, không xoá nhầm
    heightAuto: false, // không đụng vào chiều cao trang
    customClass: { popup: "swal-app" },
  });
  return result.isConfirmed;
}
