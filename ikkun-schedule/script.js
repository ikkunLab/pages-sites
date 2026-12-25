document.addEventListener('DOMContentLoaded', () => {
    initTargetUrl();
    checkAuthStatus();
    setDefaultDate();
    setupColorPicker();
    setupFormSubmit();
    setupAuthForm();
    setupSettingsModal();
});

// PC接続先URLの初期化（クエリパラメータからの自動設定 ＋ ローカルストレージ保持）
function initTargetUrl() {
    const urlParams = new URLSearchParams(window.location.search);
    const queryPc = urlParams.get('pc');
    
    if (queryPc) {
        let formatted = queryPc.trim();
        if (formatted.endsWith('/')) {
            formatted = formatted.slice(0, -1);
        }
        localStorage.setItem('deskpin_target_pc_url', formatted);
    }
}

function getTargetPcUrl() {
    const saved = localStorage.getItem('deskpin_target_pc_url');
    if (saved) return saved;
    // デフォルトは現在のオリジン（ローカル配信時など）
    return window.location.origin;
}

// 設定モーダルのハンドリング
function setupSettingsModal() {
    const toggleBtn = document.getElementById('settings-toggle-btn');
    const modal = document.getElementById('settings-modal');
    const closeBtn = document.getElementById('close-settings-btn');
    const saveBtn = document.getElementById('save-url-btn');
    const urlInput = document.getElementById('target-url-input');

    if (!toggleBtn || !modal) return;

    toggleBtn.addEventListener('click', () => {
        urlInput.value = getTargetPcUrl();
        modal.classList.remove('hidden');
    });

    closeBtn.addEventListener('click', () => {
        modal.classList.add('hidden');
    });

    saveBtn.addEventListener('click', () => {
        let val = urlInput.value.trim();
        if (val) {
            if (val.endsWith('/')) {
                val = val.slice(0, -1);
            }
            localStorage.setItem('deskpin_target_pc_url', val);
            alert('接続先PCのURLを更新したよ！');
            modal.classList.add('hidden');
            checkAuthStatus(); // 認証状態を再確認
        }
    });
}

// ローカルストレージに保存された認証トークンの検証
function checkAuthStatus() {
    const savedToken = localStorage.getItem('deskpin_auth_token');
    const authOverlay = document.getElementById('auth-overlay');

    if (savedToken) {
        authOverlay.classList.add('hidden');
    } else {
        authOverlay.classList.remove('hidden');
    }
}

// 認証フォーム（パスコード入力）の処理
function setupAuthForm() {
    const authForm = document.getElementById('auth-form');
    const pinInput = document.getElementById('pin-input');
    const authError = document.getElementById('auth-error');
    const authOverlay = document.getElementById('auth-overlay');
    const authBtn = document.getElementById('auth-btn');

    // 認証画面内URL設定トグル
    const urlToggle = document.getElementById('auth-url-toggle');
    const urlBox = document.getElementById('auth-url-box');
    const urlInput = document.getElementById('auth-target-url-input');
    const saveUrlBtn = document.getElementById('auth-save-url-btn');

    if (urlToggle && urlBox) {
        // 既存URLがあれば最初から表示しておく
        const existing = getTargetPcUrl();
        if (existing && !existing.startsWith(window.location.origin)) {
            urlInput.value = existing;
        }

        urlToggle.addEventListener('click', () => {
            urlBox.classList.toggle('hidden');
            urlToggle.classList.toggle('open');
        });

        saveUrlBtn.addEventListener('click', () => {
            let val = urlInput.value.trim();
            if (val) {
                if (val.endsWith('/')) val = val.slice(0, -1);
                localStorage.setItem('deskpin_target_pc_url', val);
                urlBox.classList.add('hidden');
                urlToggle.classList.remove('open');
                authError.classList.add('hidden');
                // 成功のフィードバック
                urlToggle.textContent = '✅ PCのURLを設定したよ！次はPINを入力してね';
            }
        });
    }

    authForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const pin = pinInput.value.trim();
        if (!pin) return;

        authBtn.disabled = true;
        authError.classList.add('hidden');

        const baseUrl = getTargetPcUrl();

        try {
            const response = await fetch(`${baseUrl}/api/verify_pin`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ pin })
            });

            const result = await response.json();

            if (result.success && result.token) {
                localStorage.setItem('deskpin_auth_token', result.token);
                authOverlay.classList.add('hidden');
            } else {
                authError.textContent = result.error || 'パスコードが違うよ！';
                authError.classList.remove('hidden');
            }
        } catch (err) {
            console.error(err);
            authError.textContent = 'PCに接続できないよ。設定（歯車⚙️）でPCのURLを確認してね！';
            authError.classList.remove('hidden');
        } finally {
            authBtn.disabled = false;
        }
    });
}

// 今日の日付をデフォルトで自動設定（YYYY-MM-DD）
function setDefaultDate() {
    const dateInput = document.getElementById('date');
    if (dateInput) {
        const today = new Date();
        const yyyy = today.getFullYear();
        const mm = String(today.getMonth() + 1).padStart(2, '0');
        const dd = String(today.getDate()).padStart(2, '0');
        dateInput.value = `${yyyy}-${mm}-${dd}`;
    }
}

// カラーピッカーのビジュアル切り替え
function setupColorPicker() {
    const options = document.querySelectorAll('.color-option');
    options.forEach(opt => {
        opt.addEventListener('click', () => {
            options.forEach(o => o.classList.remove('active'));
            opt.classList.add('active');
        });
    });
}

// 予定フォームの送信処理
function setupFormSubmit() {
    const form = document.getElementById('schedule-form');
    const submitBtn = document.getElementById('submit-btn');

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const title = document.getElementById('title').value.trim();
        const date = document.getElementById('date').value;
        const startTime = document.getElementById('start-time').value;
        const endTime = document.getElementById('end-time').value;
        const description = document.getElementById('description').value.trim();
        
        const token = localStorage.getItem('deskpin_auth_token') || '';
        const baseUrl = getTargetPcUrl();

        let time = '';
        if (startTime && endTime) {
            time = `${startTime} ~ ${endTime}`;
        } else if (startTime) {
            time = `${startTime}`;
        } else if (endTime) {
            time = `~ ${endTime}`;
        }

        const selectedColorInput = document.querySelector('input[name="color"]:checked');
        const color = selectedColorInput ? selectedColorInput.value : '#ff5e7e';

        if (!title) return;

        submitBtn.disabled = true;
        const origText = submitBtn.querySelector('span').textContent;
        submitBtn.querySelector('span').textContent = '送信中...';

        try {
            const response = await fetch(`${baseUrl}/api/schedule`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    title,
                    date,
                    time,
                    color,
                    description,
                    token
                })
            });

            const result = await response.json();

            if (result.success) {
                if (navigator.vibrate) {
                    navigator.vibrate([100, 50, 100]);
                }

                form.reset();
                setDefaultDate();
                resetColorPicker();
                showSuccessToast();
            } else {
                if (result.error && result.error.includes('認証')) {
                    localStorage.removeItem('deskpin_auth_token');
                    checkAuthStatus();
                }
                alert('送信エラー: ' + result.error);
            }
        } catch (err) {
            console.error(err);
            alert('PCへ接続できなかったよ。設定（歯車⚙️）でPCのURLが正しいか確認してね！');
        } finally {
            submitBtn.disabled = false;
            submitBtn.querySelector('span').textContent = origText;
        }
    });
}

function resetColorPicker() {
    const options = document.querySelectorAll('.color-option');
    options.forEach(o => o.classList.remove('active'));
    
    const firstOption = options[0];
    if (firstOption) {
        firstOption.classList.add('active');
        const input = firstOption.querySelector('input');
        if (input) input.checked = true;
    }
}

function showSuccessToast() {
    const toast = document.getElementById('success-toast');
    toast.classList.remove('hidden');

    setTimeout(() => {
        toast.classList.add('hidden');
    }, 2500);
}
