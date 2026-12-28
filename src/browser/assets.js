// Đọc mô hình đã nén ngay trong tệp HTML. Không cần máy chủ.
export async function unpack(id) {
  const raw = atob(document.getElementById(id).textContent.trim());
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return new Uint8Array(
    await new Response(
      new Blob([out]).stream().pipeThrough(new DecompressionStream('gzip')),
    ).arrayBuffer(),
  );
}
