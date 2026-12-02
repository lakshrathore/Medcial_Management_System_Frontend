export function getFileUrl(filePath) {
  if (!filePath) return '';
  if (/^https?:\/\//i.test(filePath)) return filePath;

  const apiUrl = (process.env.REACT_APP_API_URL || '').replace(/\/+$/, '');
  const uploadPath = String(filePath).replace(/^\/+/, '');
  return `${apiUrl}/uploads/${uploadPath}`;
}
