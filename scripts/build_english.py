"""Generate the lightweight English pages and their Czech counterparts' language links."""
from pathlib import Path
from html import escape
import json,re

ROOT=Path(__file__).resolve().parents[1]
ORIGIN='https://morfiai.eu'
def e(t):return escape(t,quote=True)
def route(slug):return '/' + (slug+'/' if slug else '')
def alternates(slug):
    cs=ORIGIN+route(slug)
    en=ORIGIN+'/en'+route(slug)
    return ''.join(f'<link rel="alternate" hreflang="{lang}" href="{url}"/>' for lang,url in (('cs',cs),('en',en),('x-default',cs)))

def render(slug,page):
    name,heading,description,img,sections=page
    title='MORFIAI · 3D creation, games and AI' if not slug else name+' · MORFIAI'
    current=ORIGIN+'/en'+route(slug)
    en_variants=[('engine','NexVerse'),('command-center','Command Center'),('milo','MILO'),('laya','Laya World'),('minobuddy','MinoBuddy'),('3d-tisky','3D prints'),('blog','Chronicle')]
    nav=''.join(f'<a href="/en{route(s)}"'+(' aria-current="page"' if s==slug else '')+f'>{label}</a>' for s,label in en_variants)
    switch=f'<a class="locale-toggle" href="{route(slug)}" lang="cs" hreflang="cs" aria-label="Česká verze">CZ</a>'
    visual=f'<img class="en-hero-image" src="{img}" alt="" decoding="async">' if img else ''
    css='en-hero has-visual' if img else 'en-hero'
    cards=[]
    for i,(label,copy,*link) in enumerate(sections,1):
        more=''
        if link:
            href=link[0]
            is_cz=not href.startswith('/en/')
            more=f'<a class="en-card-link" href="{e(href)}"'+(' hreflang="cs"' if is_cz else '')+f' aria-label="{e(label)} – '+('open Czech page' if is_cz else 'explore')+'">'+('Open Czech page' if is_cz else 'Explore')+' <span aria-hidden="true">→</span></a>'
        cards.append(f'<article class="en-card"><p class="en-label" aria-hidden="true">{i:02}</p><h2>{e(label)}</h2><p>{e(copy)}</p>{more}</article>')
    list_=''.join(cards)
    czech_note='<p class="en-note">English project overview. Where an original demo, download or full article is available only in Czech, the link says so.</p>'
    extra = ''
    if slug == 'svet':
        extra = ('<section class="en-flyover" aria-labelledby="flyover-title"><h2 id="flyover-title">Recorded flyover</h2>'
                 '<p>A tour from the actual game. This video is not a live feed.</p>'
                 '<video controls playsinline preload="none" width="1920" height="1080" '
                 'poster="/svet/media/vybrana-mesta-fullhd.jpg" aria-label="Recorded flyover of Laya World">'
                 '<source src="/svet/media/vybrana-mesta-fullhd-v4.mp4" type="video/mp4">'
                 '<a href="/svet/media/vybrana-mesta-fullhd-v4.mp4">Open the recorded flyover</a>'
                 '</video></section>')
    return f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)}</title><meta name="description" content="{e(description)}"><meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(description)}"><meta property="og:type" content="website">
<link rel="canonical" href="{current}">{alternates(slug)}
<link rel="icon" href="/assets/morfiai-logo.svg" type="image/svg+xml"><link rel="stylesheet" href="/assets/english.css">
</head><body class="en-page"><a class="en-skip" href="#content">Skip to content</a><header class="en-header">
<div class="en-bar"><a class="en-brand" href="/en/" aria-label="MORFIAI English homepage"><img src="/assets/morfiai-logo.svg" width="38" height="38" alt=""><span>MORFIAI</span></a>
<nav class="en-nav" aria-label="Projects">{nav}</nav>{switch}</div></header>
<main id="content" class="en-shell">
<section class="{css}"><div><p class="en-label">{e(name)} · English</p><h1>{e(heading)}</h1><p class="en-intro">{e(description)}</p>
<a class="en-primary" href="#projects">{'Explore projects' if not slug else 'Explore this project'}</a></div>{visual}</section>
<div class="en-grid" id="projects">{list_}</div>{extra}
{czech_note}
<section class="en-contact"><h2>Get in touch</h2><p>Questions about a project or interested in working together?</p><a class="en-card-link" href="mailto:husapotrefen@gmail.com">Contact MORFIAI <span aria-hidden="true">↗</span></a></section>
</main><footer class="en-footer">© 2026 MORFIAI · morfiai.eu</footer></body></html>
'''

def integrate_czech_content(slug,content):
    href='/en'+route(slug)
    if 'data-morfiai-english' in content:
        return content
    content,n=re.subn(r'</head>',lambda m:alternates(slug)+'<link rel="stylesheet" href="/assets/english.css" data-morfiai-english/>'+m[0],content,count=1,flags=re.I)
    assert n==1,slug
    switch=f'<a class="locale-toggle locale-toggle-cs" href="{href}" lang="en" hreflang="en" aria-label="English version">EN</a>'
    if '<details class="site-menu">' in content:
        content=content.replace('<details class="site-menu">',switch+'<details class="site-menu">',1)
    else:
        content,n=re.subn(r'</header>',lambda m:switch+m[0],content,count=1,flags=re.I)
        if not n:
            content,n=re.subn(r'<body\b[^>]*>',lambda m:m[0]+switch,content,count=1,flags=re.I)
        assert n==1,slug
    return content

def link_czech(slug):
    path=ROOT/slug/'index.html'
    old=path.read_text('utf-8')
    content=integrate_czech_content(slug,old)
    if old!=content:
        path.write_text(content,'utf-8')

def build_english():
    pages=json.loads((ROOT/'src/english.json').read_text('utf-8'))
    for slug,page in pages.items():
        path=ROOT/'en'/slug/'index.html'
        path.parent.mkdir(parents=True,exist_ok=True)
        path.write_text(render(slug,page),'utf-8')
        link_czech(slug)
    path=ROOT/'sitemap.xml'
    xml=path.read_text('utf-8')
    if ORIGIN+'/en/' not in xml:
        items=''.join(f'  <url><loc>{ORIGIN}/en{route(slug)}</loc></url>\n' for slug in pages)
        path.write_text(xml.replace('</urlset>',items+'</urlset>'),'utf-8')

    try:
        from .build_locales import build_locales
    except ImportError:
        try:
            from scripts.build_locales import build_locales
        except ModuleNotFoundError:
            from build_locales import build_locales
    build_locales(render,pages)

if __name__=='__main__':build_english()
