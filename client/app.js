const input = document.querySelector('#file');
const button = document.querySelector('#send');
const status = document.querySelector('#status');
const preview = document.querySelector('#preview');
const figure = document.querySelector('#figure');
const max = 2 * 1024 * 1024;
let file, objectUrl, revision = 0;

input.addEventListener('change', () => {
  revision++;
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  objectUrl = undefined;
  preview.removeAttribute('src');
  figure.hidden = true;
  file = input.files?.[0];
  if (!file || !['image/png', 'image/jpeg'].includes(file.type) || !file.size || file.size > max) {
    status.textContent = file ? 'Нужен PNG или JPEG до 2 МБ.' : 'Файл не выбран.';
    file = undefined;
    button.disabled = true;
    return;
  }
  objectUrl = URL.createObjectURL(file);
  preview.src = objectUrl;
  figure.hidden = false;
  status.textContent = 'Файл выбран. Пока он не отправлен.';
  button.disabled = false;
});

button.addEventListener('click', async () => {
  if (!file || button.disabled) return;
  const submitted = file;
  const ticket = revision;
  button.disabled = true;
  status.textContent = 'Проверяю на локальном сервере…';
  try {
    const result = await fetch('/api/image-check', {method: 'POST', headers: {'Content-Type': submitted.type}, body: submitted});
    const info = await result.json();
    if (revision !== ticket) return;
    status.textContent = result.ok ? 'Проверено: ' + info.bytes.toLocaleString('ru') + ' байт. Файл не сохранён.' : 'Сервер отклонил файл. Проверьте размер и формат.';
  } catch {
    if (revision === ticket) status.textContent = 'Не удалось связаться с локальным сервером.';
  } finally {
    if (revision === ticket) button.disabled = !file;
  }
});
addEventListener('pagehide', () => { if (objectUrl) URL.revokeObjectURL(objectUrl); });
