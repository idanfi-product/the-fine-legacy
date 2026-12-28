// The big telescope at Eilat, worked by hand: turn it, sharpen it, and find one star in the whole sky.
// createTelescope({ box, chart, start, onLock, onMove }) draws in `box` until it is taken off the page.
(function () {
    'use strict';
    const W = 2880, H = 720, VIEW = 240, SHARP = 63;            // the sky: 360 degrees round, 90 up, 8 squares to a degree
    const FIG = { x: 1440, y: 236, k: 1.3 };                     // the figure on Poppy's chart stands due south; this is what it holds
    const at = (x, y) => [FIG.x + (x - 150) * FIG.k, FIG.y + (y - 34) * FIG.k];
    const wrap = d => ((d + W / 2) % W + W) % W - W / 2;
    let seed = 40; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

    const stars = [], named = [];
    const add = (x, y, r, c, id) => { stars.push({ x: (x + W) % W, y, r, c }); if (id) named.push({ id, x, y }); };
    const trio = (x, y, side) => { for (const i of [-5, 0, 5]) add(x + i, y + side, 0.5, '#dfe8ff'); };
    // The figure: feet, hips, chest, hands
    for (const [x, y, r, id] of [[118, 196, 1.3, 'foot'], [182, 196, 1.3, 'foot'], [136, 150, 1, 'body'], [164, 150, 1, 'body'], [150, 104, 1.5, 'heart'], [140, 104, 1, 'body'], [160, 104, 1, 'body'], [116, 58, 1.9, 'hand'], [184, 58, 1.9, 'hand']]) add(...at(x, y), r, '#fff4d6', id);
    // Above its hands, where the chart shows only one
    add(FIG.x, FIG.y, 2.4, '#ffffff', 'held'); trio(FIG.x, FIG.y, 9);
    add(FIG.x - 27, FIG.y + 5, 2.3, '#ff8a66', 'red');
    add(FIG.x + 27, FIG.y + 3, 2, '#cfe0ff', 'pair'); add(FIG.x + 32, FIG.y + 5, 1.8, '#ffe9b8');
    add(FIG.x + 7, FIG.y - 27, 2.4, '#ffffff', 'white'); trio(FIG.x + 7, FIG.y - 27, -9);
    add(FIG.x - 17, FIG.y - 24, 2.3, '#ffffff', 'white'); add(FIG.x - 20, FIG.y - 15, 0.5, '#dfe8ff'); add(FIG.x - 14, FIG.y - 15, 0.5, '#dfe8ff');
    for (const [x, y] of [[0, 0], [34, 8], [62, 22], [92, 34], [100, 66], [146, 74], [152, 40]]) add(2700 + x, 230 + y, 2, '#e8f0ff', 'spoon');
    const clear = (x, y) => Math.hypot(wrap(x - FIG.x), y - FIG.y) > 46;
    for (let i = 0; i < 1500; i++) {                             // everything else, thicker along the Milky Way
        let x = rnd() * W, y = 8 + rnd() * 650;
        if (i % 3 === 0) y = Math.min(660, Math.max(6, 330 + 190 * Math.sin(x / W * Math.PI * 2 + 2.2) + (rnd() + rnd() - 1) * 90));
        const b = rnd(); if (clear(x, y)) add(x, y, b > .985 ? 1.6 : b > .9 ? 1 : 0.5, ['#dfe8ff', '#fff1cf', '#ffffff', '#ffd9c2'][i % 4]);
    }
    const plane = t => [1990 + (t * 7) % 420, 400 - ((t * 7) % 420) * .12];
    const hills = x => 668 - 16 * Math.sin(x / W * Math.PI * 14) - 9 * Math.sin(x / W * Math.PI * 38 + 1) - 5 * Math.sin(x / W * Math.PI * 90);

    window.createTelescope = function ({ box, chart, start, onLock, onMove }) {
        box.innerHTML = `
            <div class="scope">
                <div class="scope-chart">${chart}</div>
                <div class="scope-eye"><canvas width="${VIEW}" height="${VIEW}" tabindex="0" aria-label="Through the telescope. Drag the sky, or use the arrow keys."></canvas><div class="scope-dial" aria-live="off"></div></div>
                <div class="scope-wheels">
                    <div class="scope-turn" role="group" aria-label="Turn the telescope">
                        <button class="ed-btn up" data-turn="0,-1" aria-label="Up"><i></i></button><button class="ed-btn left" data-turn="-1,0" aria-label="Left"><i></i></button><button class="ed-btn right" data-turn="1,0" aria-label="Right"><i></i></button><button class="ed-btn down" data-turn="0,1" aria-label="Down"><i></i></button>
                    </div>
                    <label class="scope-focus">Focus<input type="range" min="0" max="100" step="1" aria-label="Focus"></label>
                </div>
            </div>
            <p class="scope-says" aria-live="polite"></p>
            <div class="modal-btns"><button class="ed-btn primary scope-lock">This one</button><button class="ed-btn" data-close>Step back</button></div>`;
        const cv = box.querySelector('canvas'), c = cv.getContext('2d'), dial = box.querySelector('.scope-dial'), focus = box.querySelector('input'), says = box.querySelector('.scope-says');
        const s = Object.assign({ x: 300, y: 380, focus: 14 }, start), keys = new Set(); let held = null, vx = 0, vy = 0, last = 0, drag = null;
        focus.value = s.focus;
        focus.addEventListener('input', () => { s.focus = +focus.value; onMove(s); });
        const blur = () => Math.abs(s.focus - SHARP) / 6;
        function draw(t) {
            const g = c.createLinearGradient(0, -s.y + VIEW / 2, 0, 700 - s.y + VIEW / 2);
            g.addColorStop(0, '#050a1c'); g.addColorStop(.7, '#0b1330'); g.addColorStop(1, '#1c2146');
            c.globalAlpha = 1; c.fillStyle = g; c.fillRect(0, 0, VIEW, VIEW);
            const b = blur(), dot = (x, y, r, col) => {
                const X = wrap(x - s.x) + VIEW / 2, Y = y - s.y + VIEW / 2, R = r + b; if (X < -R || X > VIEW + R || Y < -R || Y > VIEW + R) return;
                c.fillStyle = col; c.globalAlpha = Math.min(1, 1.5 * (r + .35) * (r + .35) / (R * R) + .02);
                if (R < 1.2) c.fillRect(Math.round(X), Math.round(Y), R < .8 ? 1 : 2, R < .8 ? 1 : 2);
                else { const q = Math.round(R); for (let j = -q; j <= q; j++) { const w = Math.round(Math.sqrt(Math.max(0, R * R - j * j))); c.fillRect(Math.round(X) - w, Math.round(Y) + j, w * 2 + 1, 1); } }
                if (r > 1.8 && b < .8) { c.globalAlpha = .5; c.fillRect(Math.round(X) - 5, Math.round(Y), 11, 1); c.fillRect(Math.round(X), Math.round(Y) - 5, 1, 11); }
            };
            for (const o of stars) dot(o.x, o.y, o.r * (o.r < .7 || Math.sin(t * 3 + o.x) > -.85 ? 1 : .8), o.c);
            const [px, py] = plane(t); if (t % 1.2 < .6) dot(px, py, 1.8, '#ff4a3a'); dot(px + 6, py, .6, '#ffffff');
            c.globalAlpha = 1; c.fillStyle = '#04060f';
            for (let i = 0; i < VIEW; i += 2) { const y = Math.round(hills(s.x + i - VIEW / 2) - s.y + VIEW / 2); if (y < VIEW) c.fillRect(i, y, 2, VIEW - y); }
            // The eyepiece: a round hole, and a fine cross with a gap in the middle
            c.fillStyle = 'rgba(255, 214, 140, .55)'; const m = VIEW / 2;
            for (const [x, y, w, h] of [[m - 70, m, 58, 1], [m + 13, m, 58, 1], [m, m - 70, 1, 58], [m, m + 13, 1, 58]]) c.fillRect(x, y, w, h);
            c.fillStyle = '#000'; for (let y = 0; y < VIEW; y++) { const w = Math.round(Math.sqrt(Math.max(0, 118 * 118 - (y - m) * (y - m)))); c.fillRect(0, y, m - w, 1); c.fillRect(m + w, y, m - w, 1); }
            const deg = ((s.x / 8) % 360 + 360) % 360, names = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
            dial.textContent = `${names[Math.round(deg / 45) % 8]}, ${Math.max(0, Math.round((668 - s.y) / 7.4))}\u00b0 up`;
        }
        let blurred = '';
        function frame(now) {
            if (!cv.isConnected) return stop();
            const t = now / 1000, dt = Math.min(.05, t - (last || t)); last = t;
            const d = [0, 0]; for (const k of [...keys, held].filter(Boolean)) { const [x, y] = k.split(',').map(Number); d[0] += x; d[1] += y; }
            const ease = 1 - Math.exp(-dt * 7); vx += (Math.sign(d[0]) * 170 - vx) * ease; vy += (Math.sign(d[1]) * 130 - vy) * ease;
            if (Math.abs(vx) + Math.abs(vy) > .5) move(vx * dt, vy * dt);
            if (blurred && blur() <= 1.1) { if (says.textContent === blurred) says.textContent = ''; blurred = ''; } // sharp now: no need to complain any more
            draw(t); requestAnimationFrame(frame);
        }
        function move(x, y) { s.x = ((s.x + x) % W + W) % W; s.y = Math.min(640, Math.max(60, s.y + y)); onMove(s); }
        const ARROWS = { ArrowUp: '0,-1', ArrowDown: '0,1', ArrowLeft: '-1,0', ArrowRight: '1,0' };
        const down = e => { const k = ARROWS[e.code]; if (!k || document.activeElement === focus) return; e.preventDefault(); e.stopPropagation(); if (!keys.has(k)) { keys.add(k); const [x, y] = k.split(',').map(Number); move(x * 2, y * 2); } }, up = e => keys.delete(ARROWS[e.code]), drop = () => { held = null; keys.clear(); };
        window.addEventListener('keydown', down, true); window.addEventListener('keyup', up, true); window.addEventListener('blur', drop); window.addEventListener('pointerup', drop);
        function stop() { window.removeEventListener('keydown', down, true); window.removeEventListener('keyup', up, true); window.removeEventListener('blur', drop); window.removeEventListener('pointerup', drop); }
        for (const b of box.querySelectorAll('[data-turn]')) {
            b.addEventListener('pointerdown', () => { held = b.dataset.turn; const [x, y] = held.split(',').map(Number); move(x * 20, y * 20); }); // one click is a step, holding it keeps turning
            b.addEventListener('click', e => { if (e.detail === 0) { const [x, y] = b.dataset.turn.split(',').map(Number); move(x * 16, y * 16); } }); // from the keyboard
        }
        cv.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); });
        cv.addEventListener('pointermove', e => { if (!drag) return; const k = VIEW / cv.getBoundingClientRect().width; move((drag[0] - e.clientX) * k, (drag[1] - e.clientY) * k); drag = [e.clientX, e.clientY]; });
        for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { drag = null; });
        cv.addEventListener('wheel', e => { e.preventDefault(); s.focus = Math.min(100, Math.max(0, s.focus + Math.sign(e.deltaY) * 2)); focus.value = s.focus; onMove(s); }, { passive: false });
        // What stands in the middle of the cross
        function target() {
            if (blur() > 1.1) return 'blur';
            const near = (x, y) => Math.hypot(wrap(x - s.x), y - s.y), [px, py] = plane(last);
            if (near(px, py) < 18) return 'plane';
            const best = named.map(n => ({ id: n.id, d: near(n.x, n.y) })).sort((a, b) => a.d - b.d)[0];
            if (best.d < 10) return best.id === 'body' ? 'star' : best.id;
            return stars.some(o => o.r >= .9 && near(o.x, o.y) < 8) ? 'star' : 'nothing';
        }
        box.querySelector('.scope-lock').addEventListener('click', () => { const id = target(), line = onLock(id); if (line) says.textContent = line; blurred = line && id === 'blur' ? line : ''; });
        requestAnimationFrame(frame);
        return { s, target, say: t => { says.textContent = t; }, draw, named, SHARP };
    };
})();
