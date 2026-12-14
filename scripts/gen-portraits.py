"""Draws the three rival leaders' portraits as painted-style SVGs (512x512).

Run:  python3 scripts/gen-portraits.py   → writes public/portraits/*.svg
Each portrait shares one face construction (shading, eyes, nose, mouth) and
differs in skin, age, hair, clothes and background.
"""
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / 'public' / 'portraits'

DEFS = '''
  <filter id="b2" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2"/></filter>
  <filter id="b4" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="4"/></filter>
  <filter id="b8" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="8"/></filter>
  <filter id="b16" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="16"/></filter>
  <filter id="b30" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="30"/></filter>
  <filter id="canvas" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" seed="4" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.55 0"/>
  </filter>
  <filter id="strokes" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.012 0.06" numOctaves="2" seed="9" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.35 0"/>
  </filter>
  <radialGradient id="vig" cx="50%" cy="45%" r="70%"><stop offset="60%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity="0.55"/></radialGradient>
'''

FACE = 'M186 212 C184 262 200 304 228 328 C243 341 262 345 277 338 C303 324 322 290 326 238 C330 186 314 148 260 142 C208 138 188 168 186 212 Z'
NECK = 'M222 300 C224 340 220 372 210 396 L304 396 C294 370 290 338 294 300 Z'


def face(p):
    """The shared head: skin, shading, ears, eyes, brows, nose and mouth."""
    s = p['skin']
    eye = p['eye']
    smile = p.get('smile', 0)       # 0 neutral … 1 smile
    smirk = p.get('smirk', 0)       # lifts the viewer's-right corner
    brow_l = p.get('brow_l', 0)     # raise of the viewer's-left brow
    brow_r = p.get('brow_r', 0)
    age = p.get('age', 0)           # 0 young … 1 old
    lid = p.get('lid', 0)           # heavier upper lids (cool, knowing)
    out = []
    a = out.append
    # Neck, with the jaw's shadow falling on it.
    # Ears.
    a(f'<path d="M190 226 C176 220 170 236 174 252 C177 266 184 276 194 278 Z" fill="{s["mid"]}"/>')
    a(f'<path d="M188 236 C181 236 180 248 183 258 C186 266 190 268 193 266" fill="none" stroke="{s["shadow"]}" stroke-width="2.4" opacity="0.6" filter="url(#b2)"/>')
    a(f'<path d="M322 226 C330 224 333 238 330 252 C328 262 324 270 318 272 Z" fill="{s["shadow"]}"/>')
    # Face base and modelling.
    a(f'<path d="{FACE}" fill="url(#skinBase)"/>')
    a('<clipPath id="faceClip"><path d="' + FACE + '"/></clipPath>')
    a('<g clip-path="url(#faceClip)">')
    a(f'<ellipse cx="318" cy="250" rx="30" ry="90" fill="{s["shadow"]}" opacity="0.55" filter="url(#b16)"/>')
    a(f'<ellipse cx="236" cy="190" rx="44" ry="30" fill="{s["light"]}" opacity="0.55" filter="url(#b16)"/>')
    a(f'<ellipse cx="214" cy="272" rx="20" ry="14" fill="{s["blush"]}" opacity="0.45" filter="url(#b8)"/>')
    a(f'<ellipse cx="298" cy="270" rx="16" ry="12" fill="{s["blush"]}" opacity="0.4" filter="url(#b8)"/>')
    a(f'<ellipse cx="262" cy="340" rx="60" ry="18" fill="{s["shadow"]}" opacity="0.5" filter="url(#b8)"/>')
    # Eye sockets.
    a(f'<ellipse cx="226" cy="232" rx="24" ry="13" fill="{s["shadow"]}" opacity="{0.35 + age * 0.2}" filter="url(#b4)"/>')
    a(f'<ellipse cx="292" cy="230" rx="21" ry="13" fill="{s["shadow"]}" opacity="{0.4 + age * 0.2}" filter="url(#b4)"/>')
    # Cheekbone light.
    a(f'<path d="M204 252 C214 246 230 248 240 256" stroke="{s["light"]}" stroke-width="8" fill="none" opacity="0.45" filter="url(#b4)"/>')
    a('</g>')
    # Age.
    if age > 0:
        o = 0.18 + age * 0.22
        lines = [
            'M200 244 C196 248 196 254 199 258', 'M318 242 C321 246 321 252 318 256',      # crow's feet
            'M244 280 C236 292 234 306 238 318', 'M282 279 C290 291 292 304 289 316',      # nasolabial
            'M214 248 C222 252 232 252 238 249', 'M282 247 C288 251 298 251 304 247',      # under-eye
        ]
        if p.get('forehead'):
            lines += ['M226 186 C244 182 262 182 280 186']
        for d in lines:
            a(f'<path d="{d}" fill="none" stroke="{s["line"]}" stroke-width="1.6" stroke-linecap="round" opacity="{o:.2f}" filter="url(#soft1)"/>')
    # Eyes.
    for (cx, cy, w, br) in ((226, 236, 19, brow_l), (291, 234, 16, brow_r)):
        top = cy - 7 + lid * 3
        a(f'<path d="M{cx-w} {cy} C{cx-w*0.5} {top-2} {cx+w*0.5} {top-2} {cx+w} {cy-1} C{cx+w*0.5} {cy+6} {cx-w*0.5} {cy+6} {cx-w} {cy} Z" fill="#efe9e2"/>')
        a(f'<clipPath id="eye{cx}"><path d="M{cx-w} {cy} C{cx-w*0.5} {top-2} {cx+w*0.5} {top-2} {cx+w} {cy-1} C{cx+w*0.5} {cy+6} {cx-w*0.5} {cy+6} {cx-w} {cy} Z"/></clipPath>')
        a(f'<g clip-path="url(#eye{cx})">')
        a(f'<circle cx="{cx+2}" cy="{cy}" r="7.6" fill="{eye[0]}"/>')
        a(f'<circle cx="{cx+2}" cy="{cy}" r="7.6" fill="none" stroke="{eye[1]}" stroke-width="1.6"/>')
        a(f'<circle cx="{cx+2}" cy="{cy+1.5}" r="4.6" fill="{eye[2]}" opacity="0.6"/>')
        a(f'<circle cx="{cx+2}" cy="{cy}" r="3.4" fill="#111"/>')
        a(f'<rect x="{cx-w}" y="{top-6}" width="{w*2}" height="7" fill="{s["shadow"]}" opacity="0.45" filter="url(#b2)"/>')
        a('</g>')
        a(f'<circle cx="{cx+4.5}" cy="{cy-2.5}" r="1.7" fill="#fff" opacity="0.9"/>')
        # Upper lid line and lashes, crease, lower lid.
        a(f'<path d="M{cx-w-1} {cy+0.5} C{cx-w*0.5} {top-3} {cx+w*0.5} {top-3} {cx+w+1} {cy-1.5}" fill="none" stroke="#2a1d18" stroke-width="2.6" stroke-linecap="round"/>')
        a(f'<path d="M{cx-w+3} {top-5-lid} C{cx-w*0.3} {top-11-lid} {cx+w*0.4} {top-11-lid} {cx+w-2} {top-5-lid}" fill="none" stroke="{s["line"]}" stroke-width="1.4" opacity="0.55"/>')
        a(f'<path d="M{cx-w+4} {cy+3} C{cx-w*0.3} {cy+7} {cx+w*0.4} {cy+7} {cx+w-3} {cy+2}" fill="none" stroke="{s["line"]}" stroke-width="1" opacity="0.45"/>')
        # Brow.
        by = cy - 22 - br
        a(f'<path d="M{cx-w-4} {by+6} C{cx-w*0.4} {by-3} {cx+w*0.4} {by-3} {cx+w+5} {by+3}" fill="none" stroke="{p["brow"]}" stroke-width="{p.get("brow_w", 5)}" stroke-linecap="round" opacity="0.9"/>')
        a(f'<path d="M{cx-w-4} {by+6} C{cx-w*0.4} {by-3} {cx+w*0.4} {by-3} {cx+w+5} {by+3}" fill="none" stroke="{p["brow"]}" stroke-width="{p.get("brow_w", 5) + 3}" stroke-linecap="round" opacity="0.25" filter="url(#b2)"/>')
    # Nose.
    a(f'<path d="M266 236 C268 254 272 270 276 284" fill="none" stroke="{s["shadow"]}" stroke-width="7" opacity="0.35" filter="url(#b4)"/>')
    a(f'<path d="M252 240 C250 258 248 272 247 282" fill="none" stroke="{s["light"]}" stroke-width="5" opacity="0.5" filter="url(#b4)"/>')
    a(f'<ellipse cx="262" cy="288" rx="15" ry="9" fill="{s["light"]}" opacity="0.35" filter="url(#b4)"/>')
    a(f'<path d="M244 290 C248 298 256 300 262 297 C268 300 276 298 280 290" fill="none" stroke="{s["shadow"]}" stroke-width="3" opacity="0.6" filter="url(#b2)"/>')
    a(f'<ellipse cx="253" cy="293" rx="4" ry="2.3" fill="{s["line"]}" opacity="0.75"/>')
    a(f'<ellipse cx="272" cy="293" rx="4" ry="2.3" fill="{s["line"]}" opacity="0.75"/>')
    # Mouth.
    lc = 312 - smile * 3            # left corner
    rc = 312 - smile * 3 - smirk * 6  # right corner
    a(f'<path d="M234 {lc} C244 {304} 254 {303} 261 306 C268 303 280 {303} {290} {rc} C278 {313 + smile * 2} 246 {313 + smile * 2} 234 {lc} Z" fill="{p["lip"]}" filter="url(#soft1)"/>')
    a(f'<path d="M234 {lc} C244 304 254 303 261 306 C268 303 280 303 290 {rc}" fill="none" stroke="{s["line"]}" stroke-width="1.2" opacity="0.35"/>')
    a(f'<path d="M234 {lc} C246 {315 + smile * 3} 278 {315 + smile * 3} {290} {rc} C282 {328 + smile} 244 {328 + smile} 234 {lc} Z" fill="{p.get("lip2", p["lip"])}" opacity="0.9" filter="url(#soft1)"/>')
    a(f'<path d="M246 318 C254 322 268 322 276 318" fill="none" stroke="#fff" stroke-width="3" opacity="0.22" filter="url(#b2)"/>')
    a(f'<path d="M234 {lc} C246 {314 + smile * 3} 278 {314 + smile * 3} {290} {rc}" fill="none" stroke="{s["line"]}" stroke-width="2" stroke-linecap="round" opacity="0.85"/>')
    a(f'<path d="M231 {lc - 2} C233 {lc + 1} 235 {lc + 2} 236 {lc + 1}" fill="none" stroke="{s["line"]}" stroke-width="1.6" opacity="0.6"/>')
    a(f'<path d="M293 {rc - 3} C291 {rc} 289 {rc + 1} 288 {rc + 1}" fill="none" stroke="{s["line"]}" stroke-width="1.6" opacity="0.6"/>')
    a(f'<ellipse cx="262" cy="336" rx="18" ry="6" fill="{s["light"]}" opacity="0.3" filter="url(#b4)"/>')
    return '\n'.join(out)


def skin_defs(s):
    return f'''
  <linearGradient id="skinBase" x1="0" y1="0" x2="1" y2="0.3"><stop offset="0" stop-color="{s['light']}"/><stop offset="0.45" stop-color="{s['mid']}"/><stop offset="1" stop-color="{s['shadow']}"/></linearGradient>
  <linearGradient id="skinNeck" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="{s['mid']}"/><stop offset="1" stop-color="{s['shadow']}"/></linearGradient>
  <radialGradient id="neckShade"><stop offset="0" stop-color="{s['shadow']}" stop-opacity="0.9"/><stop offset="1" stop-color="{s['shadow']}" stop-opacity="0"/></radialGradient>
  <filter id="soft1"><feGaussianBlur stdDeviation="0.6"/></filter>'''


def svg(name, defs, background, behind, body, front, rim):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
<title>{name}</title>
<defs>{DEFS}{defs}</defs>
{background}
<g transform="translate(256 262) scale(1.38) translate(-256 -262)">
{behind}
<path d="{NECK}" fill="url(#skinNeck)"/>
<ellipse cx="262" cy="336" rx="46" ry="18" fill="url(#neckShade)" filter="url(#b8)"/>
{body}
{front}
<path d="{FACE}" fill="none" stroke="{rim}" stroke-width="5" opacity="0.35" filter="url(#b4)" transform="translate(-3 0)"/>
</g>
<rect width="512" height="512" filter="url(#strokes)" style="mix-blend-mode:overlay"/>
<rect width="512" height="512" filter="url(#canvas)" opacity="0.35" style="mix-blend-mode:overlay"/>
<rect width="512" height="512" fill="url(#vig)"/>
</svg>
'''

# --- Saga Halvorsen: managing director, sixties, silver hair, navy coat ------------------------------

def halvorsen():
    s = dict(light='#f3d9c7', mid='#deb39b', shadow='#a7786a', blush='#d98c84', line='#7a4c42')
    bg = '''
<rect width="512" height="512" fill="#0f1a26"/>
<radialGradient id="hbg" cx="72%" cy="28%" r="60%"><stop offset="0" stop-color="#3c5c78"/><stop offset="0.5" stop-color="#1c3044"/><stop offset="1" stop-color="#0c141e"/></radialGradient>
<rect width="512" height="512" fill="url(#hbg)"/>
<g filter="url(#b8)" opacity="0.9">
  <circle cx="396" cy="150" r="96" fill="#0b1520" stroke="#6f8496" stroke-width="16"/>
  <circle cx="396" cy="150" r="80" fill="#1b4a64"/>
  <circle cx="380" cy="170" r="6" fill="#ffd38a"/><circle cx="420" cy="126" r="4" fill="#ffd38a"/><circle cx="350" cy="120" r="3" fill="#9fe7ff"/>
  <path d="M330 190 C370 176 420 184 470 172" stroke="#2f7090" stroke-width="10" fill="none"/>
</g>
<rect x="0" y="380" width="512" height="132" fill="#0b1119" opacity="0.6" filter="url(#b16)"/>
<g filter="url(#b8)" opacity="0.5"><rect x="40" y="60" width="10" height="320" fill="#536a80"/><rect x="70" y="60" width="4" height="320" fill="#344a5e"/></g>'''
    behind = '''
<!-- Hair: swept back to a low bun. -->
<ellipse cx="320" cy="200" rx="30" ry="34" fill="#8f949a"/>
<ellipse cx="322" cy="196" rx="24" ry="27" fill="url(#hairS)"/>
<path d="M186 214 C178 150 214 116 262 114 C312 112 340 148 330 214 C322 176 300 154 262 150 C226 148 196 168 186 214 Z" fill="url(#hairS)"/>'''
    coat = '''
<path d="M120 512 C122 440 150 410 212 392 L256 430 L302 392 C364 408 394 440 400 512 Z" fill="url(#coat)"/>
<path d="M212 392 C214 372 222 352 230 340 L256 430 Z" fill="#162436"/>
<path d="M302 392 C298 372 292 352 286 340 L256 430 Z" fill="#0f1a28"/>
<path d="M226 338 L256 404 L288 338 C278 352 236 352 226 338 Z" fill="#e8e6e0"/>
<path d="M226 338 L256 404 L288 338" fill="none" stroke="#b9b5ad" stroke-width="2"/>
<path d="M212 392 L256 430 L302 392 L298 512 L214 512 Z" fill="#1b2b40" opacity="0.6"/>
<g fill="#c9a25a"><circle cx="242" cy="460" r="6"/><circle cx="270" cy="460" r="6"/><circle cx="242" cy="496" r="6"/><circle cx="270" cy="496" r="6"/></g>
<g fill="#fff3c8" opacity="0.7"><circle cx="240" cy="458" r="2"/><circle cx="268" cy="458" r="2"/></g>
<path d="M318 410 l10 -12 l10 12 l-10 12 z" fill="#d9b067" stroke="#7d5f2a" stroke-width="1.5"/>
<path d="M328 402 v16 M321 410 h14" stroke="#7d5f2a" stroke-width="1.6"/>
<path d="M150 470 C170 440 196 420 212 410" stroke="#3a5470" stroke-width="6" fill="none" opacity="0.6" filter="url(#b4)"/>'''
    hair_front = '''
<path d="M190 206 C192 166 222 140 262 140 C300 140 326 160 328 206 C318 176 296 162 270 166 C242 160 206 168 190 206 Z" fill="url(#hairS)"/>
<g fill="none" stroke="#e8ecef" stroke-width="2" opacity="0.55" stroke-linecap="round">
  <path d="M206 182 C226 160 266 150 300 166"/><path d="M214 170 C238 150 280 146 310 170"/><path d="M200 196 C214 176 236 168 256 166"/>
</g>
<path d="M282 142 C272 160 254 170 226 176" fill="none" stroke="#5f656c" stroke-width="2.4" opacity="0.6"/>
<path d="M190 206 C196 180 216 168 240 166 C222 176 208 190 200 214 Z" fill="#dfe3e6" opacity="0.8"/>
<g fill="none" stroke="#ffffff" stroke-width="1.2" opacity="0.45"><path d="M232 150 C260 144 290 150 312 170"/><path d="M220 162 C246 154 274 156 300 172"/><path d="M196 206 C200 188 214 176 232 170"/></g>
<g fill="none" stroke="#5f656c" stroke-width="1.6" opacity="0.5"><path d="M224 158 C250 150 284 152 306 172"/><path d="M196 200 C206 180 226 170 250 168"/></g>'''
    defs = skin_defs(s) + '''
  <linearGradient id="hairS" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eef1f3"/><stop offset="0.5" stop-color="#b9bec4"/><stop offset="1" stop-color="#6c727a"/></linearGradient>
  <linearGradient id="coat" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2d4664"/><stop offset="0.6" stop-color="#1a2b42"/><stop offset="1" stop-color="#0c1422"/></linearGradient>'''
    f = face(dict(skin=s, eye=('#7d9cb4', '#36506a', '#b9d2e2'), brow='#8f8b88', brow_w=4, lip='#9e5a58', lip2='#c47c74', smirk=0.5, smile=0.1, age=0.8, lid=1.2, brow_r=2))
    return svg('Saga Halvorsen', defs, bg, behind, coat, f + hair_front, '#9fc4e6')

# --- Ilo Marest: First Cantor, sixties, weathered, grey beard ----------------------------------------

def choir():
    s = dict(light='#c98e66', mid='#a26a48', shadow='#6b4230', blush='#b0604c', line='#4a2a1e')
    bg = '''
<rect width="512" height="512" fill="#0c2a2e"/>
<radialGradient id="cbg" cx="40%" cy="15%" r="80%"><stop offset="0" stop-color="#7fd0c4"/><stop offset="0.35" stop-color="#2a7f80"/><stop offset="1" stop-color="#0a2328"/></radialGradient>
<rect width="512" height="512" fill="url(#cbg)"/>
<g opacity="0.35" filter="url(#b8)" fill="#d8fff4">
  <path d="M150 0 L210 0 L120 420 L80 420 Z"/><path d="M280 0 L310 0 L260 380 L236 380 Z"/><path d="M400 0 L450 0 L420 400 L380 400 Z"/>
</g>
<g filter="url(#b8)">
  <path d="M40 512 C40 430 60 380 70 330 C78 300 96 300 92 340 C88 380 110 400 104 512 Z" fill="#e5785c" opacity="0.8"/>
  <path d="M84 360 C70 330 50 320 46 300" stroke="#f09a74" stroke-width="10" fill="none" stroke-linecap="round"/>
  <path d="M420 512 C430 440 470 420 470 360 C470 330 490 330 492 360 C496 420 470 450 470 512 Z" fill="#d96a5a" opacity="0.8"/>
  <circle cx="440" cy="330" r="16" fill="#f4a07a"/><circle cx="466" cy="300" r="10" fill="#f4a07a"/>
</g>
<g fill="#e9fffa" opacity="0.7"><circle cx="120" cy="200" r="3"/><circle cx="130" cy="160" r="2"/><circle cx="400" cy="230" r="3"/><circle cx="410" cy="190" r="2"/><circle cx="380" cy="120" r="2.5"/></g>'''
    behind = '''
<path d="M186 214 C182 160 212 128 260 126 C310 124 334 160 330 214 C324 178 302 156 262 154 C226 152 196 170 186 214 Z" fill="url(#hairC)"/>'''
    robe = '''
<path d="M108 512 C112 440 150 404 214 388 C236 404 282 404 304 388 C368 404 404 440 410 512 Z" fill="url(#robe)"/>
<path d="M214 388 C220 430 240 470 250 512 L196 512 C190 470 196 420 214 388 Z" fill="#245e52"/>
<path d="M304 388 C298 430 280 470 270 512 L326 512 C330 470 324 420 304 388 Z" fill="#1a4a40"/>
<path d="M150 512 C170 450 220 440 300 420 C340 410 370 420 380 440 C360 440 330 450 300 470 C260 494 240 504 236 512 Z" fill="url(#sash)"/>
<g>
  <path d="M210 380 C224 420 292 420 306 380" fill="none" stroke="#3d2418" stroke-width="2"/>
  <g fill="#e86d55" stroke="#8e3424" stroke-width="1"><circle cx="214" cy="390" r="6"/><circle cx="224" cy="402" r="6"/><circle cx="238" cy="410" r="6"/><circle cx="276" cy="410" r="6"/><circle cx="290" cy="402" r="6"/><circle cx="300" cy="390" r="6"/></g>
  <path d="M248 412 C252 432 264 432 268 412 C262 418 254 418 248 412 Z" fill="#f2e6d6" stroke="#a08a72" stroke-width="1.5"/>
  <g fill="#fff" opacity="0.6"><circle cx="212" cy="388" r="1.8"/><circle cx="222" cy="400" r="1.8"/><circle cx="288" cy="400" r="1.8"/></g>
</g>'''
    beard = '''
<path d="M192 262 C196 300 212 336 236 352 C250 362 274 362 288 352 C310 336 324 300 324 262 C318 292 304 312 290 318 C278 304 248 302 232 318 C218 312 200 292 192 262 Z" fill="url(#beard)"/>
<path d="M232 312 C242 300 252 298 262 302 C272 298 284 300 292 312 C282 310 272 308 262 312 C252 308 242 310 232 312 Z" fill="#cfcac4"/>
<g fill="none" stroke="#f2efea" stroke-width="1.5" opacity="0.6" stroke-linecap="round">
  <path d="M210 300 C214 318 224 334 236 344"/><path d="M222 330 C230 344 244 352 256 354"/><path d="M300 310 C296 326 288 338 278 346"/><path d="M262 330 L262 356"/><path d="M244 336 L246 354"/><path d="M280 336 L278 352"/>
</g>
<g fill="none" stroke="#6d6964" stroke-width="1.2" opacity="0.6"><path d="M216 316 C222 330 232 342 244 348"/><path d="M306 300 C302 320 292 336 282 344"/></g>
<path d="M190 206 C194 172 222 150 262 150 C300 150 326 172 328 206 C312 190 296 182 276 180 C252 176 214 184 190 206 Z" fill="url(#hairC)"/>
<path d="M188 196 C230 180 290 178 330 194 L330 206 C290 190 230 192 188 208 Z" fill="#c9a35e"/>
<path d="M188 196 C230 180 290 178 330 194" fill="none" stroke="#7a5a2a" stroke-width="1.5" stroke-dasharray="4 3"/>
<circle cx="258" cy="188" r="6" fill="#e86d55" stroke="#7a2a1c" stroke-width="1.5"/>'''
    defs = skin_defs(s) + '''
  <linearGradient id="hairC" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e5e2dc"/><stop offset="1" stop-color="#7d7872"/></linearGradient>
  <linearGradient id="beard" x1="0" y1="0" x2="0.6" y2="1"><stop offset="0" stop-color="#dcd8d2"/><stop offset="0.6" stop-color="#b3aea8"/><stop offset="1" stop-color="#7f7a74"/></linearGradient>
  <linearGradient id="robe" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4fa08c"/><stop offset="0.5" stop-color="#2f7564"/><stop offset="1" stop-color="#173c34"/></linearGradient>
  <linearGradient id="sash" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f08a62"/><stop offset="1" stop-color="#b44a36"/></linearGradient>'''
    f = face(dict(skin=s, eye=('#6b4a2c', '#2e1d10', '#a87d4e'), brow='#d8d3cc', brow_w=6, lip='#7a4034', lip2='#9a5a4a', smile=0.4, age=1.0, lid=0.6))
    return svg('Ilo Marest', defs, bg, behind, robe, f + beard, '#a8fff0')

# --- Tamsin Vey: broker, mid-thirties, dark curls, plum jacket --------------------------------------

def harbors():
    s = dict(light='#ecc29e', mid='#cf9a74', shadow='#8f5f45', blush='#d47a6a', line='#5e3626')
    bokeh = ''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}" opacity="{o}"/>' for x, y, r, c, o in [
        (60, 120, 22, '#ffcf7a', 0.8), (130, 70, 14, '#ffe2a6', 0.7), (420, 90, 26, '#ffbf66', 0.8), (470, 200, 16, '#ffe2a6', 0.6),
        (380, 260, 12, '#ff9f6a', 0.5), (90, 250, 10, '#ffd28a', 0.5), (200, 40, 10, '#ffe2a6', 0.5), (330, 40, 12, '#ffcf7a', 0.6)])
    bg = f'''
<rect width="512" height="512" fill="#1b1028"/>
<radialGradient id="vbg" cx="50%" cy="20%" r="80%"><stop offset="0" stop-color="#6a3e70"/><stop offset="0.5" stop-color="#34203f"/><stop offset="1" stop-color="#120a1a"/></radialGradient>
<rect width="512" height="512" fill="url(#vbg)"/>
<g filter="url(#b8)" opacity="0.7" fill="#0d0814">
  <rect x="20" y="300" width="70" height="212"/><rect x="380" y="270" width="110" height="242"/><path d="M430 270 L430 40 L436 40 L436 270 Z"/><path d="M60 300 L60 80 L64 80 L64 300 Z"/>
  <path d="M436 60 L500 120 L496 124 L436 70 Z"/>
</g>
<g filter="url(#b8)">{bokeh}</g>'''
    behind = '''
<g filter="url(#b2)">
  <circle cx="190" cy="180" r="40" fill="#1e120e"/><circle cx="330" cy="180" r="40" fill="#1e120e"/><circle cx="260" cy="128" r="56" fill="#1e120e"/>
  <circle cx="176" cy="240" r="34" fill="#1e120e"/><circle cx="346" cy="236" r="34" fill="#1e120e"/><circle cx="170" cy="296" r="28" fill="#1a0f0b"/><circle cx="352" cy="290" r="28" fill="#1a0f0b"/>
  <circle cx="190" cy="340" r="22" fill="#150c09"/><circle cx="336" cy="336" r="22" fill="#150c09"/>
</g>'''
    jacket = '''
<path d="M112 512 C116 444 150 408 212 392 L256 452 L302 392 C364 408 398 444 402 512 Z" fill="url(#jacket)"/>
<path d="M226 340 C228 380 240 420 256 452 C272 420 284 380 290 340 C276 356 240 356 226 340 Z" fill="#efe6d8"/>
<path d="M212 392 C220 372 226 356 230 344 L256 452 Z" fill="#b391d0"/>
<path d="M302 392 C296 372 290 356 286 344 L256 452 Z" fill="#8a6aaa"/>
<path d="M212 392 L256 452 L302 392" fill="none" stroke="#e2b65a" stroke-width="3"/>
<path d="M150 512 C160 460 186 424 212 404" fill="none" stroke="#e2b65a" stroke-width="3" opacity="0.8"/>
<path d="M366 512 C356 460 330 424 302 404" fill="none" stroke="#e2b65a" stroke-width="3" opacity="0.8"/>
<path d="M230 360 C238 380 274 380 284 360" fill="none" stroke="#e8c26a" stroke-width="2.5"/>
<circle cx="257" cy="382" r="5" fill="#f0cf74" stroke="#9a7428" stroke-width="1.2"/>
<g fill="#e8c26a"><circle cx="232" cy="482" r="5"/><circle cx="282" cy="482" r="5"/></g>
<path d="M120 500 C130 460 160 430 196 410" stroke="#a37ac4" stroke-width="8" fill="none" opacity="0.4" filter="url(#b4)"/>'''
    curls = []
    import random
    rnd = random.Random(7)
    for (cx, cy, rr) in [(200, 158, 26), (232, 140, 26), (266, 134, 26), (300, 142, 26), (326, 162, 24), (190, 192, 20), (336, 196, 20), (214, 160, 18), (286, 152, 18), (250, 150, 16)]:
        curls.append(f'<circle cx="{cx}" cy="{cy}" r="{rr}" fill="url(#curl)"/>')
        for _ in range(3):
            ox, oy = rnd.uniform(-rr * 0.5, rr * 0.5), rnd.uniform(-rr * 0.5, rr * 0.3)
            curls.append(f'<path d="M{cx+ox-8:.0f} {cy+oy:.0f} c4 -9 14 -9 16 0 c1 6 -6 9 -10 5" fill="none" stroke="#8a5a3e" stroke-width="1.3" opacity="0.32" stroke-linecap="round"/>')
    side = []
    for (cx, cy, rr) in [(184, 228, 18), (180, 262, 16), (186, 296, 14), (338, 230, 16), (342, 262, 14)]:
        side.append(f'<circle cx="{cx}" cy="{cy}" r="{rr}" fill="url(#curl)"/>')
        side.append(f'<path d="M{cx-7} {cy} c3 -8 12 -8 14 0 c1 5 -5 8 -9 4" fill="none" stroke="#8a5a3e" stroke-width="1.2" opacity="0.32"/>')
    front = '\n'.join(curls + side) + '''
<path d="M296 170 C318 188 324 214 316 236 C312 248 318 256 324 252 C314 262 302 252 306 236 C312 214 306 192 290 176 Z" fill="url(#curl)"/>
<!-- Gold hoops. -->
<ellipse cx="180" cy="290" rx="9" ry="13" fill="none" stroke="#e6c06a" stroke-width="3"/>
<ellipse cx="180" cy="290" rx="9" ry="13" fill="none" stroke="#fff2c0" stroke-width="1" opacity="0.7" stroke-dasharray="6 30"/>
<ellipse cx="327" cy="284" rx="7" ry="12" fill="none" stroke="#b8923e" stroke-width="3"/>
<path d="M226 346 C236 360 280 360 290 346" fill="none" stroke="#e6c06a" stroke-width="1.6"/>'''
    defs = skin_defs(s) + '''
  <radialGradient id="curl" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#6a4030"/><stop offset="0.5" stop-color="#3a2218"/><stop offset="1" stop-color="#1c100b"/></radialGradient>
  <linearGradient id="jacket" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8e4f90"/><stop offset="0.55" stop-color="#5e2e64"/><stop offset="1" stop-color="#2c1232"/></linearGradient>'''
    f = face(dict(skin=s, eye=('#5e7a3a', '#2a3a18', '#a8b86a'), brow='#2a1812', brow_w=5, lip='#9a4446', lip2='#c46a66', smirk=1.0, smile=0.35, age=0, brow_l=0, brow_r=5))
    return svg('Tamsin Vey', defs, bg, behind, jacket, f + front, '#ffcf8a')


if __name__ == '__main__':
    for name, fn in (('halvorsen', halvorsen), ('choir', choir), ('harbors', harbors)):
        (OUT / f'{name}.svg').write_text(fn())
        print('wrote', name)
