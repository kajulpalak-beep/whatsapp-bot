'use strict';
const { Jimp, loadFont, rgbaToInt } = require('jimp');
const path = require('path');
const fs   = require('fs-extra');

const CACHE    = path.join(__dirname, '../raza/events/cache');
const FONT_DIR = path.join(__dirname, '../node_modules/@jimp/plugin-print/dist/fonts/open-sans');
fs.ensureDirSync(CACHE);

let _fonts = null;
async function getFonts() {
    if (_fonts) return _fonts;
    _fonts = {
        f64: await loadFont(path.join(FONT_DIR, 'open-sans-64-white/open-sans-64-white.fnt')),
        f32: await loadFont(path.join(FONT_DIR, 'open-sans-32-white/open-sans-32-white.fnt')),
        f16: await loadFont(path.join(FONT_DIR, 'open-sans-16-white/open-sans-16-white.fnt')),
    };
    return _fonts;
}

function makeCircle(img) {
    const w = img.width, h = img.height;
    const cx = w / 2, cy = h / 2, r = Math.min(cx, cy) - 1;
    img.scan(0, 0, w, h, function (x, y, i) {
        const dx = x - cx, dy = y - cy;
        if (Math.sqrt(dx * dx + dy * dy) > r)
            this.bitmap.data[i + 3] = 0;
    });
    return img;
}

function drawRect(img, x, y, w, h, r, g, b, a = 255) {
    const W = img.width, H = img.height;
    const x1 = Math.max(x, 0),    y1 = Math.max(y, 0);
    const x2 = Math.min(x + w, W), y2 = Math.min(y + h, H);
    img.scan(x1, y1, x2 - x1, y2 - y1, function (px, py, i) {
        this.bitmap.data[i]     = r;
        this.bitmap.data[i + 1] = g;
        this.bitmap.data[i + 2] = b;
        this.bitmap.data[i + 3] = a;
    });
}

function makeBg(W, H, r1, g1, b1, r2, g2, b2) {
    const img = new Jimp({ width: W, height: H, color: rgbaToInt(r1, g1, b1, 255) });
    img.scan(0, 0, W, H, function (x, y, i) {
        const t = x / W, s = y / H;
        this.bitmap.data[i]     = Math.floor(r1 + t * (r2 - r1));
        this.bitmap.data[i + 1] = Math.floor(g1 + s * (g2 - g1));
        this.bitmap.data[i + 2] = Math.floor(b1 + (t + s) * 0.5 * (b2 - b1));
        this.bitmap.data[i + 3] = 255;
    });
    return img;
}

function dotPattern(img, startX) {
    const W = img.width, H = img.height;
    for (let y = 18; y < H; y += 24) {
        for (let x = startX; x < W; x += 24) {
            if (x >= 0 && y >= 0 && x < W && y < H)
                img.setPixelColor(rgbaToInt(255, 255, 255, 18), x, y);
        }
    }
}

function getHDUrl(url) {
    if (!url) return url;
    url = url.replace(/\/p\d+x\d+\//g, '/p720x720/');
    url = url.replace(/\/s\d+x\d+\//g, '/s720x720/');
    url = url.replace(/_s\.jpg/, '_b.jpg');
    url = url.replace(/_n\.jpg/, '_b.jpg');
    return url;
}

async function buildAvatar(url, size, bR, bG, bB) {
    const border = 6, total = size + border * 2;
    const ring = new Jimp({ width: total, height: total, color: rgbaToInt(bR, bG, bB, 255) });
    makeCircle(ring);
    const hdUrl = getHDUrl(url);
    try {
        if (!hdUrl) throw new Error('no url');
        const av = await Jimp.read(hdUrl);
        av.resize({ w: size, h: size });
        makeCircle(av);
        ring.composite(av, border, border);
    } catch {
        try {
            if (url && url !== hdUrl) {
                const av2 = await Jimp.read(url);
                av2.resize({ w: size, h: size });
                makeCircle(av2);
                ring.composite(av2, border, border);
            } else throw new Error('no fallback');
        } catch {
            const fallback = new Jimp({ width: size, height: size, color: rgbaToInt(40, 40, 80, 255) });
            makeCircle(fallback);
            ring.composite(fallback, border, border);
        }
    }
    return ring;
}

function truncate(str, max) {
    if (!str) return '';
    return str.length > max ? str.substring(0, max) + '...' : str;
}

function cleanOldCache() {
    try {
        const now = Date.now();
        for (const f of fs.readdirSync(CACHE)) {
            const fp   = path.join(CACHE, f);
            const stat = fs.statSync(fp);
            if (now - stat.mtimeMs > 60 * 60 * 1000) fs.unlinkSync(fp);
        }
    } catch {}
}

module.exports.generateWelcomeCard = async function ({ name, groupName, avatarUrl, uid }) {
    cleanOldCache();
    const W = 900, H = 400;

    const card = makeBg(W, H, 13, 13, 28, 24, 10, 50);
    dotPattern(card, 230);

    drawRect(card, 0,   0,   W,   6,   255, 71,  87);
    drawRect(card, 0,   6,   10,  H-6, 255, 71,  87);
    drawRect(card, 0,   H-5, W,   5,   18,  10,  38);
    drawRect(card, 220, 0,   2,   H,   40,  20,  80, 120);

    const av = await buildAvatar(avatarUrl, 150, 255, 71, 87);
    card.composite(av, 32, 105);

    drawRect(card, 240, 28,  640, 2,   255, 71,  87);
    drawRect(card, 240, 115, 640, 1,   80,  60,  120, 160);
    drawRect(card, 240, 225, 640, 1,   80,  60,  120, 160);
    drawRect(card, 240, 370, 640, 1,   60,  40,  100, 120);

    const f = await getFonts();

    card.print({ font: f.f64, x: 248, y: 32,  text: 'WELCOME!'                         });
    card.print({ font: f.f32, x: 248, y: 128, text: truncate(name, 20)                  });
    card.print({ font: f.f16, x: 248, y: 180, text: 'has joined the group'              });
    card.print({ font: f.f16, x: 248, y: 202, text: truncate(groupName || 'this group', 40) });
    card.print({ font: f.f16, x: 248, y: 242, text: 'We are so glad to have you here!' });
    card.print({ font: f.f16, x: 248, y: 268, text: 'Type .help to see bot commands.'  });
    card.print({ font: f.f16, x: 248, y: 294, text: 'Feel free to ask anything!'       });
    card.print({ font: f.f16, x: 640, y: H-35,text: 'DeadlyDev Bot'                   });

    const out = path.join(CACHE, `welcome_${uid}_${Date.now()}.png`);
    await card.write(out);
    return out;
};

module.exports.generateJoinCard = async function ({ botname, groupName }) {
    cleanOldCache();
    const W = 900, H = 400;

    const card = makeBg(W, H, 5, 20, 50, 10, 40, 80);
    dotPattern(card, 230);

    drawRect(card, 0,   0,   W,   6,   0,   150, 255);
    drawRect(card, 0,   6,   10,  H-6, 0,   150, 255);
    drawRect(card, 0,   H-5, W,   5,   0,   80,  180);
    drawRect(card, 220, 0,   2,   H,   0,   100, 200, 120);

    const f = await getFonts();

    card.print({ font: f.f64, x: 40,  y: 32,  text: 'JOINED!'                                   });
    card.print({ font: f.f32, x: 40,  y: 128, text: truncate(botname || 'DeadlyDev Bot', 20)     });
    card.print({ font: f.f16, x: 40,  y: 180, text: 'has joined the group'                       });
    card.print({ font: f.f16, x: 40,  y: 202, text: truncate(groupName || 'this group', 40)      });
    card.print({ font: f.f16, x: 40,  y: 242, text: 'Ready to serve! Type .help for commands.'  });
    card.print({ font: f.f16, x: 40,  y: 268, text: 'Made with love by Kashif Raza'             });
    card.print({ font: f.f16, x: 640, y: H-35,text: 'DeadlyDev Bot'                            });

    const out = path.join(CACHE, `join_${Date.now()}.png`);
    await card.write(out);
    return out;
};

module.exports.generateLeaveCard = async function ({ name, groupName, avatarUrl, uid }) {
    cleanOldCache();
    const W = 900, H = 400;

    const card = makeBg(W, H, 20, 8, 22, 30, 8, 28);
    dotPattern(card, 230);

    drawRect(card, 0,   0,   W,   6,   180, 50,  65);
    drawRect(card, 0,   6,   10,  H-6, 180, 50,  65);
    drawRect(card, 0,   H-5, W,   5,   18,  10,  38);
    drawRect(card, 220, 0,   2,   H,   60,  20,  50, 120);

    const av = await buildAvatar(avatarUrl, 150, 180, 50, 65);
    card.composite(av, 32, 105);

    drawRect(card, 240, 28,  640, 2,   180, 50,  65);
    drawRect(card, 240, 115, 640, 1,   80,  40,  80,  160);
    drawRect(card, 240, 225, 640, 1,   80,  40,  80,  160);
    drawRect(card, 240, 370, 640, 1,   60,  30,  60,  120);

    const f = await getFonts();

    card.print({ font: f.f64, x: 248, y: 32,  text: 'GOODBYE!'                               });
    card.print({ font: f.f32, x: 248, y: 128, text: truncate(name, 20)                        });
    card.print({ font: f.f16, x: 248, y: 180, text: 'has left the group'                      });
    card.print({ font: f.f16, x: 248, y: 202, text: truncate(groupName || 'this group', 40)   });
    card.print({ font: f.f16, x: 248, y: 242, text: 'It was great having you with us!'        });
    card.print({ font: f.f16, x: 248, y: 268, text: 'We hope to see you again soon.'          });
    card.print({ font: f.f16, x: 248, y: 294, text: 'Take care and stay safe out there!'      });
    card.print({ font: f.f16, x: 640, y: H-35,text: 'DeadlyDev Bot'                          });

    const out = path.join(CACHE, `leave_${uid}_${Date.now()}.png`);
    await card.write(out);
    return out;
};
