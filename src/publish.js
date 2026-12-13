export function bindPublish(publishBtn,media) {
  publishBtn.textContent = 'Опубликовать';
  publishBtn.title = 'Загрузить на S3 и скопировать ссылку на сферу';
  publishBtn.addEventListener('click', async () => {
    if (!navigator.onLine && media.currentFile) {media.warn("Для публикации нужен интернет");return}
    const srcUrl = media.sourceUrl;
    const file = media.currentFile;

    const copyShareLink = (publicUrl) => {
      const shareUrl = location.origin + location.pathname + '?media=' + encodeURIComponent(publicUrl);
      const done = () => {
        const prev = publishBtn.textContent;
        publishBtn.textContent = 'Скопировано!';
        publishBtn.disabled = false;
        setTimeout(() => { publishBtn.textContent = prev; updatePublishBtn(); }, 1500);
      };

      function execCopy() {
        const ta = document.createElement('textarea');
        ta.value = shareUrl;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;top:0;left:0;width:2em;height:2em;padding:0;border:none;outline:none;boxShadow:none;background:transparent;opacity:0.001';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        ta.setSelectionRange(0, shareUrl.length);
        let ok = false;
        try {
          ok = document.execCommand('copy');
        } catch (_) {}
        ta.remove();
        return ok;
      }

      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(shareUrl).then(done).catch(() => {
          if (execCopy()) done();
          else showCopyFallback(shareUrl);
        });
      } else {
        if (execCopy()) done();
        else showCopyFallback(shareUrl);
      }

      function showCopyFallback(url) {
        publishBtn.disabled = false;
        const div = document.createElement('div');
        div.className = 'copy-fallback';
        div.innerHTML = '<div class="copy-fallback-inner"><label>Ссылка:</label><input type="text" readonly value=""><button>Закрыть</button></div>';
        const input = div.querySelector('input');
        const btn = div.querySelector('button');
        input.value = url;
        input.onclick = () => input.select();
        btn.onclick = () => div.remove();
        document.body.appendChild(div);
      }
    };

    if (srcUrl) {
      copyShareLink(srcUrl);
      return;
    }

    if (file) {
      const presignerUrl = import.meta.env.VITE_PRESIGNER_URL;
      if (!presignerUrl) {
        publishBtn.textContent = 'Настройте VITE_PRESIGNER_URL';
        setTimeout(() => { publishBtn.textContent = 'Опубликовать'; }, 2000);
        return;
      }
      publishBtn.disabled = true;
      const prog = showUploadProgress();
      try {
        const { putUrl, publicUrl } = await presignWithRetry(presignerUrl, file.name, file.type || 'application/octet-stream', prog.setText);
        prog.setText('Загрузка на S3...');
        prog.setPercent(0);
        let uploaded = false;
        for (let attempt = 0; attempt < 3 && !uploaded; attempt++) {
          try {
            await uploadWithProgress(putUrl, file, file.type || 'application/octet-stream', prog.setPercent);
            uploaded = true;
          } catch (e) {
            if (attempt === 2) throw new Error('S3: ' + (e.message || 'CORS или сеть'));
            prog.setText(`Повтор загрузки ${attempt + 2}/3...`);
            prog.setPercent(0);
            await new Promise(r => setTimeout(r, 1500));
          }
        }
        prog.hide();
        if(media.currentFile===file)media.setSourceUrl(publicUrl);
        updatePublishBtn();
        copyShareLink(publicUrl);
      } catch (e) {
        prog.hide();
        publishBtn.textContent = 'Ошибка: ' + (e.message || 'загрузка');
        setTimeout(() => { publishBtn.textContent = 'Опубликовать'; publishBtn.disabled = false; }, 3000);
      }
      return;
    }

    const prev = publishBtn.textContent;
    publishBtn.textContent = 'Сначала загрузите файл';
    setTimeout(() => { publishBtn.textContent = prev; }, 2500);
  });

  const updatePublishBtn = () => {
    if (media.sourceUrl) {
      publishBtn.textContent = 'Скопировать ссылку';
      publishBtn.title = 'Скопировать ссылку на сферу с контентом';
    } else {
      publishBtn.textContent = 'Опубликовать';
      publishBtn.title = 'Загрузить на S3 и скопировать ссылку на сферу';
    }
  };


  updatePublishBtn()
  return updatePublishBtn
}
function presignWithRetry(url, filename, contentType, setStatus) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({ filename, contentType });
    const tryReq = (attempt) => {
      setStatus(attempt ? `Повтор ${attempt}/3...` : 'Подготовка...');
      const xhr = new XMLHttpRequest();
      xhr.open('POST', url);
      xhr.setRequestHeader('Content-Type', 'application/json');

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const data = JSON.parse(xhr.responseText);
            if (data.putUrl && data.publicUrl) resolve(data);
            else reject(new Error(data.error || 'Нет putUrl'));
          } catch {
            reject(new Error('Неверный ответ'));
          }
        } else {
          try {
            const err = JSON.parse(xhr.responseText);
            reject(new Error(err.error || `Presigner: ${xhr.status}`));
          } catch {
            reject(new Error(`Presigner: ${xhr.status}`));
          }
        }
      };
      xhr.onerror = () => {
        if (attempt < 3) setTimeout(() => tryReq(attempt + 1), 1200);
        else reject(new Error('Сеть не отвечает (connection reset)'));
      };
      xhr.ontimeout = () => {
        if (attempt < 3) setTimeout(() => tryReq(attempt + 1), 1200);
        else reject(new Error('Таймаут'));
      };
      xhr.timeout = 15000;
      xhr.send(body);
    };
    tryReq(1);
  });
}

/* ─── Upload Progress ──────────────────────────────────── */

function showUploadProgress() {
  const overlay = el('div', 'upload-progress-overlay');
  const label = el('div', 'upload-progress-label');
  label.textContent = 'Подготовка...';
  const bar = document.createElement('div');
  bar.className = 'upload-progress-bar';
  const fill = document.createElement('div');
  fill.className = 'upload-progress-fill';
  bar.appendChild(fill);
  overlay.append(label, bar);
  document.getElementById('ui-overlay').appendChild(overlay);

  return {
    setText(t) { label.textContent = t; },
    setPercent(p) { fill.style.width = Math.min(100, Math.max(0, p)) + '%'; },
    hide() { overlay.remove(); },
  };
}

function uploadWithProgress(url, file, contentType, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('Content-Type', contentType);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress((e.loaded / e.total) * 100);
      else onProgress(50);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(`Upload: ${xhr.status}`));
    };
    xhr.onerror = () => reject(new Error('Network error'));
    xhr.send(file);
  });
}

/* ─── Helpers ──────────────────────────────────────────── */

function el(tag, className) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  return e;
}
