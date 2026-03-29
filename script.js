document.addEventListener('DOMContentLoaded', () => {
    const urlInput = document.getElementById('url-input');
    const searchBtn = document.getElementById('search-btn');
    const loadingEl = document.getElementById('loading');
    const resultSection = document.getElementById('result-section');
    const errorAlert = document.getElementById('error-alert');
    const errorMessage = document.getElementById('error-message');
    const downloadBtn = document.getElementById('download-btn');
    
    // Preview Elements
    const mediaThumbnail = document.getElementById('media-thumbnail');
    const mediaTitle = document.getElementById('media-title');
    const mediaDuration = document.getElementById('media-duration').querySelector('span');
    
    // Store current video URL to pass to download method
    let currentUrl = '';

    const formatDuration = (seconds) => {
        if (!seconds) return 'Desconhecido';
        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = seconds % 60;
        
        if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
        return `${m}:${s.toString().padStart(2, '0')}`;
    };

    const showError = (message) => {
        errorMessage.textContent = message;
        errorAlert.classList.remove('hidden');
        loadingEl.classList.add('hidden');
        resultSection.classList.add('hidden');
    };

    const hideError = () => {
        errorAlert.classList.add('hidden');
    };

    searchBtn.addEventListener('click', async () => {
        const url = urlInput.value.trim();
        if (!url) {
            showError('Por favor, insira uma URL válida.');
            return;
        }

        hideError();
        resultSection.classList.add('hidden');
        loadingEl.classList.remove('hidden');
        searchBtn.disabled = true;

        try {
            const response = await fetch('/api/info', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Falha ao obter informações do vídeo.');
            }

            // Populate preview
            currentUrl = data.url;
            mediaTitle.textContent = data.title;
            mediaThumbnail.src = data.thumbnail || 'https://via.placeholder.com/200x120?text=Sem+Thumbnail';
            mediaDuration.textContent = formatDuration(data.duration);

            // Show Result Section
            loadingEl.classList.add('hidden');
            resultSection.classList.remove('hidden');

        } catch (error) {
            showError(error.message);
        } finally {
            searchBtn.disabled = false;
        }
    });

    // Handle Enter Key
    urlInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            searchBtn.click();
        }
    });

    // Handle Download
    downloadBtn.addEventListener('click', async () => {
        if (!currentUrl) return;

        const format = document.querySelector('input[name="format"]:checked').value;
        const originalText = downloadBtn.innerHTML;
        
        downloadBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Preparando...';
        downloadBtn.disabled = true;
        hideError();
        
        try {
            const response = await fetch('/api/download', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url: currentUrl, format })
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || 'Falha ao iniciar o download.');
            }

            // To trigger the file download from the received blob
            const blob = await response.blob();
            const downloadUrl = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.style.display = 'none';
            a.href = downloadUrl;
            
            // Extract filename from Content-Disposition header if possible
            const disposition = response.headers.get('Content-Disposition');
            let filename = `download.${format}`;
            if (disposition && disposition.indexOf('attachment') !== -1) {
                const filenameRegex = /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/;
                const matches = filenameRegex.exec(disposition);
                if (matches != null && matches[1]) filename = matches[1].replace(/['"]/g, '');
            }
            
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            
            // Cleanup
            window.URL.revokeObjectURL(downloadUrl);
            a.remove();
            
        } catch (error) {
            showError(`Erro no download: ${error.message}`);
        } finally {
            downloadBtn.innerHTML = originalText;
            downloadBtn.disabled = false;
        }
    });
});
