// リンクデータの読み込み
async function loadPortal() {
    try {
        const response = await fetch('./links.json');
        const links = await response.json();
        const container = document.getElementById('link-list');

        links.forEach(link => {
            const card = document.createElement('a');
            card.href = link.url;
            card.className = 'link-card';
            card.target = '_blank';
            card.innerHTML = `<span class="name">${link.name}</span>`;
            container.appendChild(card);
        });
    } catch (err) {
        console.error('Data load error:', err);
    }
}

// マウスストーカーの処理
const follower = document.getElementById('cursor-follower');
document.addEventListener('mousemove', (e) => {
    follower.style.left = e.clientX + 'px';
    follower.style.top = e.clientY + 'px';
});

// 読み込み開始
loadPortal();