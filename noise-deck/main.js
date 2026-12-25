// main.js
(async function() {
    // --- DOM elements ---
    const canvas = document.getElementById('spectrum');
    const ctx = canvas.getContext('2d');
    const playBtn = document.getElementById('playBtn');
    const noiseRadios = document.querySelectorAll('input[name="noise"]');
    const volumeSlider = document.getElementById('volumeSlider');
    const modeToggle = document.getElementById('modeToggle');
    const infoDiv = document.getElementById('info');

    // --- 状態変数 ---
    let audioContext = null;
    let workletNode = null;
    let gainNode = null;
    let analyser = null;
    let isPlaying = false;
    let currentNoise = 'white';   // 初期値
    let currentMode = 'visual';    // 'visual' または 'simple'
    let animationId = null;
    let srcBufferSize = 2048;      // AnalyserNode fftSize / 2
    let frequencyData = new Uint8Array(0);

    // ノイズごとの傾き (dB/oct)
    const slopeMap = {
        white: '0 dB/oct',
        pink: '-3 dB/oct',
        brown: '-6 dB/oct',
        blue: '+3 dB/oct'
    };

    // ノイズごとの色 (線の色、ラベル色)
    const colorMap = {
        white: { line: 'rgba(255,255,255,0.9)', label: 'rgba(255,255,255,0.6)' },
        pink: { line: 'rgba(255,110,199,0.9)', label: 'rgba(255,110,199,0.6)' },
        brown: { line: 'rgba(160,82,45,0.9)', label: 'rgba(160,82,45,0.6)' },
        blue: { line: 'rgba(77,166,255,0.9)', label: 'rgba(77,166,255,0.6)' }
    };

    // --- 初期化（ユーザー操作で開始）---
    async function initAudio() {
        if (audioContext) return;

        audioContext = new (window.AudioContext || window.webkitAudioContext)();
        // AudioWorklet を追加
        await audioContext.audioWorklet.addModule('noise-processor.js');

        // ノード作成
        workletNode = new AudioWorkletNode(audioContext, 'noise-processor');
        gainNode = audioContext.createGain();
        analyser = audioContext.createAnalyser();

        // Analyser 設定
        analyser.fftSize = 2048;
        analyser.smoothingTimeConstant = 0.8;
        srcBufferSize = analyser.frequencyBinCount; // 1024
        frequencyData = new Uint8Array(srcBufferSize);

        // 接続: worklet -> gain -> analyser -> destination
        workletNode.connect(gainNode);
        gainNode.connect(analyser);
        analyser.connect(audioContext.destination);  // 音声出力

        // 初期音量
        gainNode.gain.value = parseFloat(volumeSlider.value);

        // ノイズタイプをworkletに送信
        workletNode.port.postMessage({ noiseType: currentNoise });

        // デフォルトはサスペンド状態
        await audioContext.suspend();
    }

    // --- 描画関連 ---
    function drawVisual() {
        if (!analyser) return;

        analyser.getByteFrequencyData(frequencyData);

        const width = canvas.width;
        const height = canvas.height;
        const centerY = height / 2;

        ctx.clearRect(0, 0, width, height);

        // 背景は黒 (clearRectで黒になるが念のため)
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, width, height);

        // 現在のノイズ色
        const lineColor = colorMap[currentNoise].line;

        // 対数軸マッピング: 20Hz ～ 20000Hz
        const minFreq = 20;
        const maxFreq = 20000;
        const sampleRate = audioContext ? audioContext.sampleRate : 44100;
        const nyquist = sampleRate / 2;

        // データ点をためる配列 (x, y上部)
        const points = [];

        // まず有効な周波数範囲の点を収集 (index 0 は DC なのでスキップしても良いが、0Hzは描かない)
        for (let i = 1; i < srcBufferSize; i++) {
            const freq = i * nyquist / (srcBufferSize); // 線形周波数
            if (freq < minFreq || freq > maxFreq) continue;

            // 対数変換: 周波数 -> x座標 (0〜width)
            const logMin = Math.log(minFreq);
            const logMax = Math.log(maxFreq);
            const logFreq = Math.log(freq);
            const x = ((logFreq - logMin) / (logMax - logMin)) * width;

            // 振幅値 (0〜255) を高さにマッピング (中心から上方向)
            const amp = frequencyData[i] / 255; // 0..1
            const yOffset = amp * (height / 2); // 中心からの距離

            points.push({ x, y: centerY - yOffset, amp });
        }

        if (points.length === 0) return;

        // 上下対称ミラー描画 (滑らかな曲線)
        ctx.beginPath();
        ctx.strokeStyle = lineColor;
        ctx.lineWidth = 2;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        // 上部の線 (左→右)
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) {
            const p1 = points[i-1];
            const p2 = points[i];
            // 単純な線分ではなく、二次ベジェで滑らかに
            const midX = (p1.x + p2.x) / 2;
            const midY = (p1.y + p2.y) / 2;
            if (i === 1) {
                ctx.quadraticCurveTo(p1.x, p1.y, midX, midY);
            } else {
                ctx.quadraticCurveTo(p1.x, p1.y, midX, midY);
            }
        }
        // 最後の点まで直線
        ctx.lineTo(points[points.length-1].x, points[points.length-1].y);
        ctx.stroke();

        // 下部の線 (左右反転、同じxでyを対称に)
        ctx.beginPath();
        ctx.strokeStyle = lineColor;
        ctx.lineWidth = 2;
        ctx.moveTo(points[0].x, centerY + (centerY - points[0].y));
        for (let i = 1; i < points.length; i++) {
            const p1 = points[i-1];
            const p2 = points[i];
            const midX = (p1.x + p2.x) / 2;
            const midY = centerY + (centerY - ((p1.y + p2.y) / 2));
            if (i === 1) {
                ctx.quadraticCurveTo(p1.x, centerY + (centerY - p1.y), midX, midY);
            } else {
                ctx.quadraticCurveTo(p1.x, centerY + (centerY - p1.y), midX, midY);
            }
        }
        ctx.lineTo(points[points.length-1].x, centerY + (centerY - points[points.length-1].y));
        ctx.stroke();

        // 右上情報 (Visualモードのみ)
        if (currentMode === 'visual') {
            infoDiv.style.display = 'block';
            infoDiv.innerHTML = `
                <div style="color:${colorMap[currentNoise].label}">${currentNoise.charAt(0).toUpperCase() + currentNoise.slice(1)} Noise</div>
                <div style="color:${colorMap[currentNoise].label}">Slope: ${slopeMap[currentNoise]}</div>
            `;
        } else {
            infoDiv.style.display = 'none';
        }
    }

    function drawSimple() {
        if (!analyser) return;

        analyser.getByteFrequencyData(frequencyData);

        const width = canvas.width;
        const height = canvas.height;
        const centerY = height / 2;

        ctx.clearRect(0, 0, width, height);
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, width, height);

        const lineColor = colorMap[currentNoise].line;
        ctx.strokeStyle = lineColor;
        ctx.lineWidth = 1.5;

        const sampleRate = audioContext ? audioContext.sampleRate : 44100;
        const nyquist = sampleRate / 2;
        const minFreq = 20;
        const maxFreq = 20000;
        const logMin = Math.log(minFreq);
        const logMax = Math.log(maxFreq);

        // Simpleモードでは点を間引いて折れ線で描画 (高速化)
        const step = 4; // 4点に1つ使用
        let first = true;

        ctx.beginPath();
        for (let i = 1; i < srcBufferSize; i += step) {
            const freq = i * nyquist / (srcBufferSize);
            if (freq < minFreq || freq > maxFreq) continue;

            const logFreq = Math.log(freq);
            const x = ((logFreq - logMin) / (logMax - logMin)) * width;
            const amp = frequencyData[i] / 255;
            const yOffset = amp * (height / 2);
            const yTop = centerY - yOffset;
            const yBottom = centerY + yOffset;

            if (first) {
                ctx.moveTo(x, yTop);
                first = false;
            } else {
                ctx.lineTo(x, yTop);
            }
        }
        ctx.stroke();

        // 下部
        ctx.beginPath();
        first = true;
        for (let i = 1; i < srcBufferSize; i += step) {
            const freq = i * nyquist / (srcBufferSize);
            if (freq < minFreq || freq > maxFreq) continue;

            const logFreq = Math.log(freq);
            const x = ((logFreq - logMin) / (logMax - logMin)) * width;
            const amp = frequencyData[i] / 255;
            const yOffset = amp * (height / 2);
            const yBottom = centerY + yOffset;

            if (first) {
                ctx.moveTo(x, yBottom);
                first = false;
            } else {
                ctx.lineTo(x, yBottom);
            }
        }
        ctx.stroke();
    }

    function draw() {
        if (!isPlaying || !analyser) {
            // 再生中でなければ何も描画しないか、クリアのみ
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = '#000';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            return;
        }

        if (currentMode === 'visual') {
            drawVisual();
        } else {
            drawSimple();
        }

        // 次のフレームを要求
        animationId = requestAnimationFrame(draw);
    }

    // --- canvas リサイズ ---
    function resizeCanvas() {
        const w = window.innerWidth;
        const h = window.innerHeight;
        canvas.width = w;
        canvas.height = h;
        // 即時再描画
        if (isPlaying) draw();
    }
    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();

    // --- イベントハンドラ ---
    playBtn.addEventListener('click', async () => {
        await initAudio(); // 初回またはコンテキスト再開準備

        if (audioContext.state === 'suspended' || audioContext.state === 'closed') {
            await audioContext.resume();
            isPlaying = true;
            playBtn.textContent = '⏸';
            // 描画開始
            if (!animationId) {
                draw();
            }
        } else if (audioContext.state === 'running') {
            await audioContext.suspend();
            isPlaying = false;
            playBtn.textContent = '▶';
            // 描画は止める（draw内でisPlayingがfalseならクリア）
        }
    });

    // ノイズ切り替え
    noiseRadios.forEach(radio => {
        radio.addEventListener('change', (e) => {
            if (e.target.checked) {
                currentNoise = e.target.value;
                if (workletNode) {
                    workletNode.port.postMessage({ noiseType: currentNoise });
                }
                // 即時描画更新のため次フレームで再描画
            }
        });
    });

    // 音量変更
    volumeSlider.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        if (gainNode) {
            gainNode.gain.value = val;
        }
    });

    // モード切替
    modeToggle.addEventListener('click', () => {
        if (currentMode === 'visual') {
            currentMode = 'simple';
            modeToggle.textContent = 'Visual';
            infoDiv.style.display = 'none';
        } else {
            currentMode = 'visual';
            modeToggle.textContent = 'Simple';
        }
        // 描画は継続、次フレームで新しいモードで描画
    });

    // 初期状態 (停止、描画は停止中なので最初は黒画面)
    // 何もしない
})();