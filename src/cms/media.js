export function resolveMedia(value, folder, extension) {
  if (!value) return '';
  if (value.startsWith('/') || /^https:\/\//i.test(value)) return value;
  return `/assets/${folder}/${value}.${extension}`;
}
