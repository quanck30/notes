import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <main className="flex flex-1 flex-col justify-center px-6">
      <h1 className="mb-1 text-3xl font-bold">So giá</h1>
      <p className="mb-6 text-gray-500">Nhập mật khẩu để vào</p>
      <LoginForm />
    </main>
  );
}
