/** エラーの知らせ */
export function ErrorMessage({ message }: { message: string }) {
  return <p role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-800">⚠ {message}</p>;
}
