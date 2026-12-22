(function () {
  'use strict';

  const button = document.querySelector('.profile-icon');
  const icon = button.querySelector('img');
  const stage = document.getElementById('author-animation');
  const canvas = stage.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!stage.showModal || !ctx || !ctx.roundRect) return;

  function enable() {
    if (icon.naturalWidth === 400 && icon.naturalHeight === 400) button.disabled = false;
  }
  if (icon.complete) enable();
  else icon.addEventListener('load', enable, { once: true });
  button.addEventListener('click', play);

  function ease(t) {
    const u = Math.min(1, Math.max(0, t));
    return u * u * (3 - 2 * u);
  }

  // 原画の3体を一緒に切り抜き、上端で見切れている緑の頭を補う。
  const outline = new Path2D(
    'M169 0H258V14H238L245 44L291 45V100H255V129H264L270 146L350 150V245L287 258V267L314 352L304 349V365L275 376V367' +
      'L261 371V380L230 390V380L215 385L188 377L183 397L150 391L156 368L142 361V289L129 292L56 275V164L174 153V103H131V43H192V12H169Z',
  );

  function drawTatt(x, y, size, squash, amount) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale((size / 400) * (1 + squash), (size / 400) * (1 - squash));
    ctx.translate(-200, -400);
    if (amount < 1) {
      ctx.globalAlpha = 1 - amount;
      ctx.drawImage(icon, 0, 0);
    }
    ctx.globalAlpha = amount;
    ctx.fillStyle = '#00bb00';
    ctx.fillRect(169, -21, 89, 22);
    ctx.fillStyle = '#058700';
    ctx.fillRect(169, -21, 22, 22);
    ctx.fillStyle = '#004800';
    ctx.fillRect(202, -12, 4, 10);
    ctx.fillRect(241, -11, 4, 10);
    ctx.clip(outline);
    ctx.globalAlpha = 1;
    ctx.drawImage(icon, 0, 0);
    ctx.restore();
  }

  function sparkle(x, y, r, t) {
    const a = Math.sin(ease(t) * Math.PI);
    if (a < 0.01) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r * a, r * a);
    ctx.fillStyle = '#f1a200';
    ctx.beginPath();
    ctx.moveTo(0, -1);
    for (let i = 0; i < 4; i++) {
      ctx.quadraticCurveTo(0, 0, 1, 0);
      ctx.rotate(Math.PI / 2);
    }
    ctx.fill();
    ctx.restore();
  }

  function play(event) {
    if (stage.open) return;
    const rect = icon.getBoundingClientRect();
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const reduced = motion.matches;
    const controller = new AbortController();
    const { signal } = controller;
    stage.classList.toggle('from-pointer', event.detail > 0);
    stage.showModal();
    const { clientWidth: width, clientHeight: height } = canvas;
    const density = Math.min(window.devicePixelRatio, 2, 2880 / Math.max(width, height));
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    const scale = Math.min(width / scene.width, height / scene.height, scene.zoom);
    const left = (width - scene.width * scale) / 2;
    const top = (height - scene.height * scale) / 2;
    const start = performance.now();
    icon.style.visibility = 'hidden';
    stage.addEventListener('click', stop, { signal });
    stage.addEventListener('cancel', stop, { signal });
    stage.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Tab') stop();
      },
      { signal },
    );
    motion.addEventListener('change', stop, { signal });
    document.addEventListener('visibilitychange', stop, { signal });
    // キーボードでのフォーカス移動に伴う、再生前の遅延したscrollイベントは無視する。
    const startScrollX = window.scrollX;
    const startScrollY = window.scrollY;
    window.addEventListener(
      'scroll',
      () => {
        if (window.scrollX !== startScrollX || window.scrollY !== startScrollY) stop();
      },
      { signal },
    );
    for (const type of ['pagehide', 'resize', 'orientationchange']) window.addEventListener(type, stop, { signal });
    let frame;
    tick(start);

    function tick(now) {
      const elapsed = Math.max(0, (now - start) / 1000);
      if (elapsed >= scene.duration) return stop();
      const t = reduced ? scene.still : elapsed;
      const amount = ease(Math.min(t, scene.duration - t) / 0.38);
      stage.style.backgroundColor = 'rgba(255,255,255,' + amount + ')';
      ctx.save();
      ctx.scale(density, density);
      ctx.clearRect(0, 0, width + 1, height + 1);
      ctx.translate(left, top);
      ctx.scale(scale, scale);
      ctx.save();
      ctx.globalAlpha = amount;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const pose = draw(t);
      ctx.restore();
      const u = 1 - amount;
      drawTatt(
        pose.x * amount + ((rect.left + rect.width / 2 - left) / scale) * u,
        pose.y * amount + ((rect.bottom - top) / scale) * u,
        pose.size * amount + (rect.width / scale) * u,
        pose.squash,
        amount,
      );
      ctx.restore();
      frame = reduced ? setTimeout(stop, 1800) : requestAnimationFrame(tick);
    }

    function stop() {
      if (reduced) clearTimeout(frame);
      else cancelAnimationFrame(frame);
      controller.abort();
      icon.style.removeProperty('visibility');
      stage.close();
      canvas.width = 0;
    }
  }

  const scene = { width: 500, height: 340, zoom: 1.44, duration: 5.65, still: 4.22 };
  const decimal = '61880';
  const hex = Number(decimal).toString(16).toUpperCase();
  const pitch = 59;
  const beat = 0.63;
  const startJump = 0.96;
  const first = 236;

  function tile(x, digit, flip, isHex, impact) {
    ctx.save();
    ctx.translate(x, 211 + 7 * impact);
    ctx.scale(flip, 1);
    ctx.fillStyle = isHex ? '#1a337d' : '#bcc9eb';
    ctx.beginPath();
    ctx.roundRect(-26, -33, 52, 71, 7);
    ctx.fill();
    ctx.fillStyle = isHex ? '#364eb4' : '#e0e7ff';
    ctx.beginPath();
    ctx.roundRect(-26, -33, 52, 66, 7);
    ctx.fill();
    ctx.fillStyle = isHex ? '#ffffff' : '#263c8c';
    ctx.font = 'bold 46px monospace';
    ctx.fillText(digit, 0, 2);
    ctx.restore();
  }

  function draw(t) {
    // 5枚を裏返して4枚へ。16で割った余りを、右の桁から順に確定する。
    const phase = (t - startJump) / beat;
    const turn = ease(phase / 0.8);
    const x0 = first - 0.5 * pitch;
    const settled = Math.max(0, Math.min(hex.length, Math.floor(phase)));
    ctx.fillStyle = '#172747';
    ctx.font = 'bold 56px monospace';
    ctx.fillText('tatt', 99 + 0.5 * pitch * turn, 214);
    if (turn < 0.5) {
      [...decimal].forEach((digit, i) => tile(x0 + i * pitch, digit, 1 - 2 * turn, false, 0));
    } else {
      [...hex].forEach((digit, i) => {
        const since = phase - (hex.length - i);
        const down = Math.sin(Math.PI * ease(since / 0.35));
        const flip = Math.cos(Math.PI * ease(since / 0.36));
        const active = flip < 0;
        const x = first + pitch * i;
        tile(x, active ? digit : '', Math.abs(flip) * (turn * 2 - 1), active, down);
        sparkle(x + 32, 168, 10, since / 0.68);
      });
    }

    const x1 = first + pitch * (hex.length - 1);
    const jump = Math.min(hex.length, Math.max(0, phase));
    const landed = phase >= 1 ? phase - settled : 0;
    const progress = phase < 1 ? jump : Math.min(1, Math.max(0, (jump - Math.floor(jump) - 0.32) / 0.68));
    const x = jump < 1 ? 324 + (x1 - 324) * ease(jump) : x1 - pitch * (Math.floor(jump) - 1 + ease(progress));
    const hop = 4 * progress * (1 - progress);
    const down = Math.sin(Math.PI * ease(landed / 0.35));
    const finish = ease((phase - hex.length - 0.7) / 0.28);
    const arrival = Math.sin(Math.PI * ease((t - 0.38) / 0.2));
    ctx.fillStyle = '#566a91';
    ctx.font = 'bold 22px sans-serif';
    if (turn < 0.5) {
      ctx.fillText('10進数', 324, 288);
    } else if (!finish) {
      if (!settled) ctx.fillText('16進数', 324, 288);
      else {
        const value = Math.floor(Number(decimal) / 16 ** (settled - 1));
        ctx.font = 'bold 24px monospace';
        ctx.fillText(value + ' ÷ 16 = ' + Math.floor(value / 16) + ' … ' + (value % 16), 250, 288);
      }
    } else {
      ctx.save();
      ctx.globalAlpha *= finish;
      ctx.font = 'bold 26px monospace';
      ctx.fillText(decimal, 155, 290);
      ctx.fillText('=', 250, 290);
      ctx.fillStyle = '#263c8c';
      ctx.fillText(hex, 326, 290);
      ctx.font = 'bold 16px monospace';
      ctx.fillStyle = '#566a91';
      ctx.fillText('10', 207, 301);
      ctx.fillText('16', 371, 301);
      ctx.restore();
    }
    sparkle(x - 69, 83, 16, (t - 3.78) / 0.88);
    sparkle(x + 69, 118, 14, (t - 3.96) / 0.72);
    sparkle(x + 55, 67, 10, (t - 4.1) / 0.7);
    return {
      x,
      y: 178 - (jump < 1 ? 48 : 32) * hop + (jump >= 1 ? 7 * down : 0),
      size: 105 + 26 * finish,
      squash: 0.15 * (arrival + down) - 0.05 * hop,
    };
  }
})();
