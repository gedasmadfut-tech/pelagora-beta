# Draws the rival leader portraits as SVG into public/portraits. Run: python scripts/draw-portraits.py
import sys, os
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "..", "public", "portraits")

def svg(body, defs):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
<defs>
<filter id="paint" x="0" y="0" width="100%" height="100%">
  <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="4" result="n"/>
  <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.5  0 0 0 0 0.45  0 0 0 0 0.4  0 0 0 0.10 0" result="grain"/>
  <feBlend in="SourceGraphic" in2="grain" mode="multiply"/>
</filter>
<filter id="soft"><feGaussianBlur stdDeviation="3"/></filter>
<filter id="blur8"><feGaussianBlur stdDeviation="8"/></filter>
<radialGradient id="vig" cx="50%" cy="42%" r="70%"><stop offset="60%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity="0.55"/></radialGradient>
{defs}
</defs>
<g filter="url(#paint)">
{body}
<rect width="256" height="256" fill="url(#vig)"/>
</g>
</svg>
'''

def face(skin, shade, blush, eye, brow, lips, *, mouth='calm', browL=0, browR=0, jaw=1.0, age=0, eyelid=0):
    # Head centred at (128,112). jaw widens the lower face.
    jw = 34 * jaw
    lines = ''
    if age:
        lines = f'''<path d="M104 112 q-3 6 0 12" stroke="{shade}" stroke-width="1.4" fill="none" opacity=".55"/>
<path d="M152 112 q3 6 0 12" stroke="{shade}" stroke-width="1.4" fill="none" opacity=".55"/>
<path d="M112 86 q16 -4 32 0" stroke="{shade}" stroke-width="1.2" fill="none" opacity=".45"/>
<path d="M114 92 q14 -3 28 0" stroke="{shade}" stroke-width="1" fill="none" opacity=".35"/>'''
    mouths = {
        'calm': f'<path d="M116 142 q12 3 24 0" stroke="{lips}" stroke-width="3" fill="none" stroke-linecap="round"/>',
        'thin': f'<path d="M115 142 q13 -1 26 0" stroke="{lips}" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M118 145 q10 2 20 0" stroke="{shade}" stroke-width="1" fill="none" opacity=".5"/>',
        'smile': f'<path d="M114 140 q14 9 28 0" stroke="{lips}" stroke-width="3" fill="none" stroke-linecap="round"/>',
        'smirk': f'<path d="M114 143 q12 2 22 -2 q5 -2 8 -6" stroke="{lips}" stroke-width="3" fill="none" stroke-linecap="round"/>',
    }
    lid = f'<path d="M100 109 q10 -6 20 0" fill="{skin}" opacity=".9"/><path d="M136 109 q10 -6 20 0" fill="{skin}" opacity=".9"/>' if eyelid else ''
    return f'''
<path d="M{128-38} 104 C{128-40} 70 {128+40} 70 {128+38} 104 C{128+38} 132 {128+jw} 150 128 160 C{128-jw} 150 {128-38} 132 {128-38} 104 Z" fill="{skin}"/>
<path d="M{128+38} 104 C{128+38} 132 {128+jw} 150 128 160 C140 150 152 132 150 104 Z" fill="{shade}" opacity=".35"/>
<ellipse cx="104" cy="128" rx="9" ry="6" fill="{blush}" opacity=".35" filter="url(#soft)"/>
<ellipse cx="152" cy="128" rx="9" ry="6" fill="{blush}" opacity=".35" filter="url(#soft)"/>
<ellipse cx="89" cy="114" rx="5" ry="9" fill="{skin}"/><ellipse cx="167" cy="114" rx="5" ry="9" fill="{shade}" opacity=".9"/>
<path d="M128 108 q-4 14 -6 20 q6 4 12 0" stroke="{shade}" stroke-width="2" fill="none" stroke-linecap="round" opacity=".8"/>
<ellipse cx="110" cy="111" rx="8" ry="4.6" fill="#f4efe6"/><ellipse cx="146" cy="111" rx="8" ry="4.6" fill="#f4efe6"/>
<circle cx="111" cy="111" r="3.8" fill="{eye}"/><circle cx="147" cy="111" r="3.8" fill="{eye}"/>
<circle cx="111" cy="111" r="1.6" fill="#141414"/><circle cx="147" cy="111" r="1.6" fill="#141414"/>
<circle cx="112.3" cy="109.8" r="1" fill="#fff"/><circle cx="148.3" cy="109.8" r="1" fill="#fff"/>
{lid}
<path d="M101 {101+browL} q9 -6 19 -1" stroke="{brow}" stroke-width="3.4" fill="none" stroke-linecap="round"/>
<path d="M136 {100+browR} q10 -5 19 1" stroke="{brow}" stroke-width="3.4" fill="none" stroke-linecap="round"/>
{lines}
{mouths[mouth]}
'''

# --- Saga Halvorsen: cold executive in a deep-sea boardroom ------------------------------------
saga_defs = '''
<linearGradient id="sbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a2a3c"/><stop offset="1" stop-color="#0b131d"/></linearGradient>
<radialGradient id="port" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#2f6d86"/><stop offset=".75" stop-color="#14384c"/><stop offset="1" stop-color="#0c2230"/></radialGradient>
<linearGradient id="coat" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4b6888"/><stop offset="1" stop-color="#22344a"/></linearGradient>
<linearGradient id="hair1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#efe6cf"/><stop offset="1" stop-color="#a99f8c"/></linearGradient>
'''
saga = f'''
<rect width="256" height="256" fill="url(#sbg)"/>
<circle cx="190" cy="78" r="62" fill="#55606c"/><circle cx="190" cy="78" r="54" fill="url(#port)"/>
<path d="M150 112 l14 -30 l8 30 z" fill="#0d1c27" opacity=".8"/><rect x="160" y="70" width="3" height="16" fill="#0d1c27"/>
<circle cx="164" cy="70" r="2.4" fill="#f6c873"/><circle cx="210" cy="96" r="1.6" fill="#f6c873" opacity=".8"/><circle cx="222" cy="60" r="1.2" fill="#9fe6ff" opacity=".7"/>
<g opacity=".35" stroke="#9ad7f0" stroke-width="1"><path d="M150 54 q40 -10 80 6"/><path d="M146 74 q44 -8 88 4"/></g>
<rect x="0" y="182" width="256" height="74" fill="#0a1017" opacity=".4"/>
<!-- shoulders and coat -->
<path d="M30 256 C34 206 70 186 104 180 L152 180 C188 186 224 206 228 256 Z" fill="url(#coat)"/>
<path d="M104 180 L128 236 L152 180 L146 176 L128 214 L110 176 Z" fill="#6c7d8e"/>
<path d="M112 176 L128 214 L144 176 L136 170 L120 170 Z" fill="#dfe5ea"/>
<path d="M92 172 L112 176 L128 236 L104 256 L80 256 Z" fill="#33495f"/><path d="M164 172 L144 176 L128 236 L152 256 L176 256 Z" fill="#2a3d52"/>
<path d="M96 164 L112 176 L102 196 Z" fill="#3e5873"/><path d="M160 164 L144 176 L154 196 Z" fill="#344b63"/>
<g transform="translate(170 214)"><path d="M0 -7 L7 0 L0 7 L-7 0 Z" fill="#c9d6e3" stroke="#7fa3c8" stroke-width="1.5"/><path d="M0 -4 V4 M-3 0 H3" stroke="#3b5878" stroke-width="1.4"/></g>
<rect x="114" y="146" width="28" height="30" fill="#e2c3aa"/><path d="M114 150 h28 v8 q-14 6 -28 0 z" fill="#c9a68b" opacity=".7"/>
<!-- hair back: tight bun -->
<ellipse cx="128" cy="84" rx="46" ry="40" fill="url(#hair1)"/>
<circle cx="128" cy="44" r="15" fill="#d9ceb5"/><path d="M116 40 q12 -8 24 0" stroke="#b5aa94" stroke-width="2" fill="none"/>
{face('#ecd2bd', '#b98f78', '#d98c80', '#7d8f9c', '#b7a98d', '#a36c66', mouth='thin', browL=1, browR=-1, eyelid=1)}
<!-- hair front: severe centre part, swept back -->
<path d="M84 102 C80 64 108 54 128 56 C148 54 176 64 172 102 C166 82 150 70 128 68 C106 70 90 82 84 102 Z" fill="url(#hair1)"/>
<path d="M128 56 L127 70" stroke="#a89d86" stroke-width="1.5"/>
<path d="M96 80 q14 -12 30 -12 M160 80 q-14 -12 -30 -12" stroke="#c4b99f" stroke-width="1.2" fill="none" opacity=".7"/>
<circle cx="88" cy="124" r="2.2" fill="#cfd8e0"/><circle cx="168" cy="124" r="2.2" fill="#aab6c2"/>
<!-- cold rim light from the porthole -->
<path d="M166 92 C170 110 166 132 150 150" stroke="#9fd8ef" stroke-width="2.5" fill="none" opacity=".45" filter="url(#soft)"/>
'''

# --- Ilo Marest: warm reef elder in a sunlit lagoon ---------------------------------------------
ilo_defs = '''
<linearGradient id="ibg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3d79a"/><stop offset=".45" stop-color="#6fcfc3"/><stop offset="1" stop-color="#1f7f88"/></linearGradient>
<linearGradient id="robe" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e9dfc7"/><stop offset="1" stop-color="#b8aa8b"/></linearGradient>
<linearGradient id="kelp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5f9a74"/><stop offset="1" stop-color="#2f6750"/></linearGradient>
<linearGradient id="ihair" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8e6e0"/><stop offset="1" stop-color="#9d9a92"/></linearGradient>
'''
ilo = f'''
<rect width="256" height="256" fill="url(#ibg)"/>
<circle cx="56" cy="40" r="26" fill="#fff4cf" opacity=".8" filter="url(#blur8)"/>
<path d="M0 120 q32 -8 64 0 t64 0 t64 0 t64 0 V256 H0 Z" fill="#3fb0aa" opacity=".55"/>
<g fill="#e9846a" opacity=".85"><path d="M22 200 q-4 -30 6 -44 q2 16 8 20 q4 -18 14 -22 q-4 20 -10 46 z"/><path d="M216 206 q-2 -26 8 -40 q2 14 6 18 q6 -16 14 -18 q-6 22 -12 40 z"/></g>
<g stroke="#2f7b5d" stroke-width="5" fill="none" stroke-linecap="round" opacity=".7"><path d="M40 256 q-12 -40 4 -80 q14 -34 0 -70"/><path d="M226 256 q10 -50 -4 -90 q-10 -30 6 -60"/></g>
<g fill="#fffbe0"><circle cx="70" cy="90" r="1.8" opacity=".8"/><circle cx="196" cy="70" r="1.4" opacity=".7"/><circle cx="210" cy="130" r="2" opacity=".6"/><circle cx="46" cy="150" r="1.4" opacity=".7"/></g>
<!-- long hair falling behind -->
<path d="M80 96 C72 150 78 186 92 200 L164 200 C178 186 184 150 176 96 Z" fill="url(#ihair)"/>
<!-- robes -->
<path d="M26 256 C30 208 70 186 106 180 L150 180 C186 186 226 208 230 256 Z" fill="url(#robe)"/>
<path d="M106 180 C96 210 92 236 96 256 L70 256 C68 226 80 198 98 182 Z" fill="url(#kelp)"/>
<path d="M150 180 C160 210 164 236 160 256 L186 256 C188 226 176 198 158 182 Z" fill="url(#kelp)"/>
<path d="M60 220 q20 -6 34 4 M164 224 q18 -8 34 -2" stroke="#d3c6a6" stroke-width="2" fill="none" opacity=".8"/>
<rect x="114" y="144" width="28" height="34" fill="#a8714f"/>
{face('#b97d58', '#7a4a30', '#c8644f', '#3d2a1c', '#dcdad3', '#7d4234', mouth='smile', browL=2, browR=2, age=1, jaw=1.05)}
<!-- beard and moustache -->
<path d="M96 126 C98 160 114 178 128 178 C142 178 158 160 160 126 C152 140 142 148 128 148 C114 148 104 140 96 126 Z" fill="url(#ihair)"/>
<path d="M112 138 q16 -8 32 0 q-16 4 -32 0 z" fill="#dcd9d1"/>
<path d="M120 150 q8 4 16 0" stroke="#7d4234" stroke-width="2.6" fill="none" stroke-linecap="round"/>
<!-- hair front, receding, tied back -->
<path d="M84 104 C80 72 100 58 128 58 C156 58 176 72 172 104 C168 86 160 78 150 76 C140 74 116 74 106 76 C96 78 88 86 84 104 Z" fill="url(#ihair)"/>
<!-- shells and sea glass in the hair -->
<circle cx="86" cy="140" r="3" fill="#7fd3c8"/><circle cx="170" cy="146" r="3" fill="#f3b6a0"/><path d="M80 160 l4 -6 l4 6 z" fill="#f7e8d0"/><circle cx="174" cy="164" r="2.5" fill="#9ad2f0"/>
<!-- coral spiral pendant -->
<path d="M110 186 q18 18 36 0" stroke="#6b5a42" stroke-width="1.5" fill="none"/>
<circle cx="128" cy="204" r="10" fill="#e58b6c"/><path d="M128 204 m0 -6 a6 6 0 1 1 -6 6 a4 4 0 1 1 4 4 a2 2 0 1 1 -2 -2" stroke="#fff1e4" stroke-width="1.6" fill="none"/>
<path d="M86 100 C84 120 90 136 100 146" stroke="#ffe7b0" stroke-width="2.5" fill="none" opacity=".4" filter="url(#soft)"/>
'''

# --- Tamsin Vey: sly broker on a dusk harbour quay --------------------------------------------
tam_defs = '''
<linearGradient id="tbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4b2f63"/><stop offset=".55" stop-color="#b8605a"/><stop offset="1" stop-color="#2b1d2e"/></linearGradient>
<linearGradient id="leather" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a2f3a"/><stop offset="1" stop-color="#4a141f"/></linearGradient>
<linearGradient id="thair" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9773a"/><stop offset="1" stop-color="#8c3a1c"/></linearGradient>
<radialGradient id="lamp" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffe2a0"/><stop offset="1" stop-color="#ffb24a" stop-opacity="0"/></radialGradient>
'''
tam = f'''
<rect width="256" height="256" fill="url(#tbg)"/>
<g fill="#24172a" opacity=".85"><rect x="0" y="150" width="44" height="40"/><rect x="8" y="124" width="30" height="26"/><rect x="200" y="140" width="56" height="50"/><rect x="214" y="112" width="34" height="28"/></g>
<path d="M0 190 H256 V256 H0 Z" fill="#20142a"/>
<g stroke="#f0b86a" stroke-width="1" opacity=".5"><path d="M0 194 h60 M190 198 h66"/></g>
<circle cx="40" cy="70" r="22" fill="url(#lamp)"/><circle cx="40" cy="70" r="5" fill="#ffd27a"/><path d="M40 40 V64" stroke="#2a1a22" stroke-width="1.5"/>
<circle cx="222" cy="58" r="18" fill="url(#lamp)"/><circle cx="222" cy="58" r="4" fill="#ffd27a"/><path d="M222 30 V54" stroke="#2a1a22" stroke-width="1.5"/>
<path d="M60 64 q80 24 150 -6" stroke="#2a1a22" stroke-width="1.2" fill="none"/>
<!-- curls behind -->
<g fill="url(#thair)"><circle cx="82" cy="120" r="18"/><circle cx="76" cy="146" r="16"/><circle cx="174" cy="120" r="18"/><circle cx="180" cy="146" r="16"/><circle cx="88" cy="168" r="13"/><circle cx="168" cy="168" r="13"/></g>
<!-- coat -->
<path d="M28 256 C32 208 70 186 104 180 L152 180 C188 186 226 208 230 256 Z" fill="url(#leather)"/>
<path d="M104 180 C110 200 118 220 128 256 L96 256 C92 222 94 198 100 182 Z" fill="#6c1f2b"/><path d="M152 180 C146 200 138 220 128 256 L160 256 C164 222 162 198 156 182 Z" fill="#5a1824"/>
<path d="M106 172 C112 196 144 196 150 172 C156 190 150 206 128 214 C106 206 100 190 106 172 Z" fill="#b99ad6"/>
<path d="M112 190 q16 10 32 0" stroke="#8f6fb0" stroke-width="1.6" fill="none"/>
<g fill="#e0b35a"><circle cx="104" cy="226" r="3"/><circle cx="152" cy="226" r="3"/><circle cx="102" cy="246" r="3"/><circle cx="154" cy="246" r="3"/></g>
<rect x="116" y="146" width="24" height="28" fill="#e9c3a4"/>
{face('#f2d0b4', '#c48d6e', '#e08a74', '#3b2a22', '#9a4a26', '#b04a4a', mouth='smirk', browL=0, browR=-5)}
<!-- freckles and scar -->
<g fill="#c4835e" opacity=".6"><circle cx="104" cy="124" r="1"/><circle cx="110" cy="128" r="1"/><circle cx="148" cy="126" r="1"/><circle cx="154" cy="122" r="1"/><circle cx="120" cy="122" r="0.8"/><circle cx="138" cy="123" r="0.8"/></g>
<path d="M150 116 l12 14" stroke="#c77f72" stroke-width="1.6" stroke-linecap="round"/>
<!-- gold hoop -->
<circle cx="168" cy="130" r="4.5" fill="none" stroke="#e8c15a" stroke-width="1.8"/>
<!-- curls framing the face -->
<g fill="url(#thair)"><circle cx="92" cy="92" r="12"/><circle cx="88" cy="108" r="9"/><circle cx="164" cy="92" r="12"/><circle cx="168" cy="106" r="9"/></g>
<!-- captain's cap, tilted -->
<g transform="rotate(-8 128 70)">
  <path d="M82 80 C82 52 104 40 132 40 C160 40 178 54 176 80 Z" fill="#2f4a3a"/>
  <path d="M78 80 H180 q2 8 -6 10 H84 q-8 -2 -6 -10 z" fill="#1f3328"/>
  <path d="M84 90 q40 14 90 0 q-6 10 -46 12 q-38 -2 -44 -12 z" fill="#161616"/>
  <path d="M92 80 h86" stroke="#d6aa4f" stroke-width="2"/>
  <circle cx="132" cy="66" r="6" fill="none" stroke="#d6aa4f" stroke-width="1.8"/><path d="M132 60 v12 M126 66 h12" stroke="#d6aa4f" stroke-width="1.2"/>
</g>
<!-- a coin, mid-flip -->
<circle cx="196" cy="196" r="9" fill="#e8c15a"/><circle cx="196" cy="196" r="6" fill="none" stroke="#b58b2c" stroke-width="1.2"/>
<path d="M192 202 q4 -3 8 0" stroke="#fff3c2" stroke-width="1" fill="none"/>
<path d="M206 184 l4 -4 M210 192 l5 -1 M186 184 l-3 -4" stroke="#ffe7a0" stroke-width="1.4" stroke-linecap="round"/>
<path d="M168 92 C172 112 168 134 154 150" stroke="#ffcf8a" stroke-width="2.5" fill="none" opacity=".45" filter="url(#soft)"/>
'''

for name, body, defs in (('halvorsen', saga, saga_defs), ('choir', ilo, ilo_defs), ('harbors', tam, tam_defs)):
    open(os.path.join(OUT, name + '.svg'), 'w').write(svg(body, defs))
print('ok')
