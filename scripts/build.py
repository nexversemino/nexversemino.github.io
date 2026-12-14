"""Render the existing published MORFIAI components into real GitHub Pages paths.

No SPA fallback, new framework, copied site, or invented visual components.
Templates are extracted verbatim from deployed commit 9dd6b7d4 (see docs/OVERENI.md).
"""
from pathlib import Path
from html import escape
import json, re
try:
    from scripts.build_english import build_english, integrate_czech_content
except ModuleNotFoundError:
    from build_english import build_english, integrate_czech_content

ROOT=Path(__file__).resolve().parents[1]
def template(name, **values):
    value=(ROOT/'templates'/f'{name}.html').read_text('utf-8')
    for key,text in values.items(): value=value.replace('{{'+key+'}}',str(text))
    return value

def cards(items):
    result=[]
    for i,item in enumerate(items):
        title,text,*link=item
        card=template('card',title=escape(title,quote=True),text=escape(text),code=f'{i+1:02}',color=['cyan','pink','lime','orange'][i%4],delay=(i%3)*120)
        if link:
            # Entire original card is the link; its original wrappers and styling stay shared.
            card='<a class="site-card-link" href="'+escape(link[0],quote=True)+'">'+card+'</a>'
        result.append(card)
    return ''.join(result)

LINK=re.compile(r'\[([^\]]+)\]\((https://[^)\s]+|/(?!/)[a-zA-Z0-9/#_-]*|#[a-zA-Z0-9_-]+)\)')
def inline(text):
    # Article text supports [label](https://url) links; everything else stays escaped plain text.
    result=[];pos=0
    for match in LINK.finditer(text):
        result.append(escape(text[pos:match.start()]))
        href=match.group(2)
        if href.startswith('#'): href='/blog/'+href
        external=' target="_blank" rel="noopener"' if href.startswith('https://') else ''
        result.append('<a href="'+escape(href,quote=True)+'"'+external+'>'+escape(match.group(1))+'</a>')
        pos=match.end()
    result.append(escape(text[pos:]))
    return ''.join(result)

# Short captions for the animated story scenes (see assets/article-scenes.js).
SCENE_LABELS={
    'androidimiminko':'Všechny AI. Skoro.',
    'projektyzatim':'Hotovo. Tedy… zatím.',
    'firma':'Firma, která se psala sama',
    'doom':'Nohy nahoru, káva a DOOM',
    'napad':'Nápady se množí',
    'rozlouceni':'Čtvrtá AI balí kufr a loučí se',
    'dcera':'Dcera má taky nápad',
    'armada':'Armáda hotových assetů',
    'nexverserig':'Od návrhu k letu: kostra, klouby křídel a přistání v herní scéně',
    'slozite':'Složité na výstup, jednoduché na vstup',
    'hobitin':'Z dílny do rozsvíceného města: Hobitín, elfí svět a modelový vlak',
    'layastones':'Laya sbírá pět kamenů',
    'mrakodrapyavesnice':'Jeřáby staví mrakodrapy hned vedle středověké vesnice s koňmi',
    'layakolo':'Laya a její druhý první pokus na kole',
    'sonnet':'Sonnetův alarm na druhý pokus',
    'milokosik':'MILO posílá košík dál',
    'pripitek':'Autorka a její AI tým si připíjejí a za nimi rozzáří oblohu ohňostroj',
}

def scene_figure(scene):
    label=escape(SCENE_LABELS.get(scene,scene))
    return ('<figure class="article-scene" data-scene="%s" tabindex="0" role="button" '
            'aria-label="Přehrát animaci: %s"><canvas aria-hidden="true"></canvas>'
            '<figcaption>%s</figcaption></figure>')%(escape(scene,quote=True),label,label)


def laya_decision_box(data):
    return ('<p class="quick-decision-lead">'+escape(data['lead'])+'</p>'
            '<details id="jedno-mysleni" class="quick-decision"><summary>'+escape(data['summary'])+'</summary>'
            '<div>'+''.join('<p>'+escape(t)+'</p>' for t in data['paragraphs'])+'</div></details>')


def rating_scene():
    stars=''.join(f'<button type="button" data-chronicle-star="{i}" aria-label="{label}"><span aria-hidden="true">★</span></button>'
                  for i,label in enumerate(('1 hvězdička','2 hvězdičky','3 hvězdičky','4 hvězdičky','5 hvězdiček'),1))
    return ('<aside id="motivacni-oddeleni" class="chronicle-rating" aria-labelledby="chronicle-rating-title">'
            '<span class="article-ad-label">Krátká scénka z kroniky</span>'
            '<h3 id="chronicle-rating-title">Motivační oddělení MORFIAI</h3>'
            '<p>Jak se vám líbil příběh, který jste ještě nezačali číst?</p>'
            '<figure class="article-scene is-in" data-scene="hodnoceni"><canvas aria-hidden="true"></canvas></figure>'
            '<div class="chronicle-rating-stars" role="group" aria-label="Hvězdičky pro scénku" aria-describedby="chronicle-rating-hint" style="flex-wrap:wrap" hidden>'
            '<span id="chronicle-rating-hint" style="display:grid;justify-items:center;flex:0 0 100%;color:#85f3fa;font-weight:700;line-height:1.15">'
            'Zde ohodnoť<svg aria-hidden="true" focusable="false" width="21" height="19" viewBox="0 0 21 19" fill="none" style="margin-top:3px">'
            '<path d="M10.5 2v13m-5-5 5 5 5-5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>'
            +stars+'</div>'
            '<p class="chronicle-rating-result" aria-live="polite"></p>'
            '<p class="chronicle-rating-note">Satira. Hvězdičky spouštějí scénku, nic se neodesílá.</p>'
            '<noscript><p>Čtyři hvězdičky? „Ne, ne, ne! Tudy cesta nevede!“</p></noscript></aside>')

REVEAL='transition-all duration-700 ease-out translate-y-8 opacity-0'
COLORS=['cyan','pink','lime','orange','violet']

def presentation(p):
    """Detailed product presentation (used by /engine/). Text from content.json is escaped;
    only the heading keeps the same inline <em> markup the other headings use."""
    def rv(inner,delay=0,extra=''):
        return '<div class="%s%s" style="transition-delay:%dms">%s</div>'%(REVEAL,extra,delay,inner)
    out=['<section id="prezentace" class="engine-pres relative z-10 mx-auto max-w-7xl px-6 py-28">']
    out.append(rv('<p class="font-mono text-xs uppercase tracking-[0.3em] text-neon-cyan">// %s</p>'
                  '<h2 class="mt-4 max-w-3xl font-display text-5xl font-light leading-[1.2] md:text-6xl"><span data-orb="bounce" data-orb-color="var(--neon-cyan)">%s</span></h2>'
                  '<p class="engine-pres-intro">%s</p>'%(escape(p['eyebrow']),p['heading'],escape(p['intro']))))
    steps=''.join('<li class="engine-step engine-c-%s"><span class="engine-step-num">%s</span><strong>%s</strong><span>%s</span></li>'
                  %(COLORS[i%len(COLORS)],escape(n),escape(t),escape(s)) for i,(n,t,s) in enumerate(p['pipeline']))
    out.append(rv('<ol class="engine-pipeline" aria-label="Postup od předlohy po export">'+steps+'</ol>',120))
    stats=''.join('<div class="engine-stat engine-c-%s"><span class="engine-stat-value">%s</span><span class="engine-stat-label">%s</span></div>'
                  %(COLORS[i%len(COLORS)],escape(v),escape(l)) for i,(v,l) in enumerate(p['stats']))
    out.append(rv('<div class="engine-stats">'+stats+'</div>',180))
    toc=''.join('<li><a href="/engine/#modul-%d"><span>%02d</span>%s</a></li>'%(i+1,i+1,escape(m['title'])) for i,m in enumerate(p['modules']))
    out.append(rv('<nav class="engine-toc" aria-label="Kapitoly prezentace"><p class="font-mono text-xs uppercase tracking-[0.3em] text-neon-pink">// obsah</p><ol>'+toc+'</ol></nav>'))
    for i,m in enumerate(p['modules']):
        color=COLORS[i%len(COLORS)]
        points=''.join('<li>'+escape(x)+'</li>' for x in m['points'])
        note='<p class="engine-note"><span>Dolaďujeme</span>'+escape(m['note'])+'</p>' if m.get('note') else ''
        text=('<span class="font-mono text-sm text-neon-%s">[%02d]</span>'
              '<h3 class="engine-mod-title text-neon-%s"><span data-typed-title="%s">%s</span></h3>'
              '<p class="engine-mod-lead">%s</p><ul class="engine-points">%s</ul>%s'
              %(color,i+1,color,escape(m['title'],quote=True),escape(m['title']),escape(m['lead']),points,note))
        media=''
        if m.get('build_demo'):
            b=m['build_demo']
            v=escape(b['video'],quote=True)
            steps_html=''.join('<li><img src="%s" alt="%s" loading="lazy" decoding="async" width="560" height="398"/><span>%s</span></li>'
                               %(escape(src,quote=True),escape(alt,quote=True),escape(label)) for src,label,alt in b['steps'])
            media=('<figure class="engine-shot engine-build-demo">'
                   '<video controls playsinline preload="none" width="960" height="600" poster="%s" aria-label="Jak vzniká hrázděný dům z modulů">'
                   '<source src="%s" type="video/mp4"/><p><a href="%s">Otevřít video stavby</a></p></video>'
                   '<figcaption>Ukázka přímo z Asset Enginu: od dřevěné podlahy po hotový dům.</figcaption>'
                   '<ul class="engine-build-steps" aria-label="Skutečné díly a fáze stavby">%s</ul></figure>'
                   %(escape(b['poster'],quote=True),v,v,steps_html))
        elif m.get('image'):
            src,alt,caption,w,h=m['image']
            media=('<figure class="engine-shot"><img src="%s" alt="%s" loading="lazy" decoding="async" width="%d" height="%d"/>'
                   '<figcaption>%s</figcaption></figure>'%(escape(src,quote=True),escape(alt,quote=True),w,h,escape(caption)))
        cls='engine-mod engine-c-%s%s'%(color,' has-shot' if media else '')
        out.append('<article id="modul-%d" class="%s">%s</article>'%(i+1,cls,rv('<div class="engine-mod-text">'+text+'</div>'+media)))
    private=''.join('<li>'+escape(x)+'</li>' for x in p['private'])
    out.append(rv('<div class="engine-private"><p class="font-mono text-xs uppercase tracking-[0.3em] text-neon-lime">// soukromí a bezpečnost</p>'
                  '<h3 class="engine-mod-title">Vaše data zůstávají u vás</h3><ul class="engine-points">'+private+'</ul></div>'))
    out.append('</section>')
    return ''.join(out)

def live_card(l):
    return ('<a class="laya-live-frame" href="%s" aria-label="%s">'
            '<img class="laya-live-game" src="%s" alt="Náhled hry Laya World" width="640" height="360" decoding="async"/>'
            '<video class="laya-live-game laya-live-flyover" data-src="%s" poster="%s" width="640" height="360" preload="none" muted playsinline loop aria-hidden="true" hidden></video>'
            '<span class="laya-live-badge" data-live-status="%s">%s</span>'
            '<span class="laya-live-caption">%s</span></a>'
            %(escape(l['link'],quote=True),escape(l['button'],quote=True),escape(l['poster'],quote=True),
              escape(l['flyover'],quote=True),escape(l['poster'],quote=True),escape(l['status_url'],quote=True),escape(l['badge']),escape(l['caption'])))


def live_preview(l):
    """Supporting text beneath the live hero; only one player is loaded."""
    def rv(inner,delay=0):
        return '<div class="%s" style="transition-delay:%dms">%s</div>'%(REVEAL,delay,inner)
    link=escape(l['link'],quote=True)
    return ('<section id="zivy-svet-info" class="laya-live relative z-10 mx-auto max-w-7xl px-6 py-28">'
            +rv('<p class="font-mono text-xs uppercase tracking-[0.3em] text-neon-cyan">// %s</p>'
                '<h2 class="mt-4 max-w-3xl font-display text-5xl font-light leading-[1.2] md:text-6xl"><span data-orb="bounce" data-orb-color="var(--neon-cyan)">%s</span></h2>'
                '<p class="laya-live-intro">%s</p>'%(escape(l['eyebrow']),l['heading'],escape(l['text'])))
            +rv('<div class="laya-live-actions"><a href="%s" class="block bg-neon-gradient px-10 py-5 font-mono text-sm font-bold uppercase tracking-widest text-primary-foreground">%s</a>'
                '<p class="laya-live-note">%s</p></div>'%(link,escape(l['button']),escape(l['note'])),180)
            +'</section>')


def downloads(d):
    """Downloadable 3D print sets (used by /3d-tisky/). Text is escaped; files are plain links
    to release assets – no forms, accounts or checkout."""
    def rv(inner,delay=0):
        return '<div class="%s" style="transition-delay:%dms">%s</div>'%(REVEAL,delay,inner)
    out=['<section id="ke-stazeni" class="dl relative z-10 mx-auto max-w-7xl px-6 py-28">']
    out.append(rv('<p class="font-mono text-xs uppercase tracking-[0.3em] text-neon-cyan">// %s</p>'
                  '<h2 class="mt-4 max-w-3xl font-display text-5xl font-light leading-[1.2] md:text-6xl"><span data-orb="bounce" data-orb-color="var(--neon-cyan)">%s</span></h2>'
                  '<p class="dl-intro">%s</p>'%(escape(d['eyebrow']),d['heading'],escape(d['intro']))))
    for i,item in enumerate(d['items']):
        color=COLORS[i%len(COLORS)]
        specs=''.join('<li>'+escape(s)+'</li>' for s in item['specs'])
        note='<p class="dl-note"><span>poctivě</span>'+escape(item['note'])+'</p>' if item.get('note') else ''
        out.append(('<article id="%s" class="dl-item dl-c-%s">'%(escape(item['id'],quote=True),color))
                   +rv('<figure class="dl-shot"><img src="%s" alt="%s" loading="lazy" decoding="async" width="960" height="720"/></figure>'
                       '<div class="dl-text"><span class="font-mono text-sm text-neon-%s">[%02d]</span>'
                       '<h3 class="dl-title">%s</h3><p class="dl-lead">%s</p><ul class="dl-specs">%s</ul>%s'
                       '<a class="dl-button" href="%s" download>%s <span>%s</span></a></div>'
                       %(escape(item['image'],quote=True),escape(item['alt'],quote=True),color,i+1,escape(item['title']),
                         escape(item['text']),specs,note,escape(item['file'],quote=True),escape(item['button']),escape(item['size'])))
                   +'</article>')
    out.append(rv('<p class="dl-license">%s</p>'%escape(d['license'])))
    out.append('</section>')
    return ''.join(out)

def foe_preview(shot):
    def attr(key):
        return escape(shot[key], quote=True)
    label=escape('Prohlédnout ve 3D: '+shot['title'],quote=True)
    return ('<button type="button" class="foe-launch" aria-label="%s" data-foe-title="%s" '
            'data-foe-model="%s" data-animation="%s" data-orbit="%s" data-fallback="%s">'
            '<img src="%s" alt="" width="%d" height="%d" loading="lazy" decoding="async"/>'
            '<span>Prohlédnout ve 3D</span></button>'
            '<noscript><a href="%s">Přehrát video ukázky</a></noscript>'
            %(label,attr('title'),attr('model'),attr('animation'),attr('orbit'),attr('video'),
              attr('poster'),shot['width'],shot['height'],attr('video')))

def project_showcase(p):
    def group(title, rows):
        items=''.join('<li><h4>'+escape(t)+'</h4><p>'+escape(x)+'</p></li>' for t,x in rows)
        return '<div class="project-status-col"><h3>'+title+'</h3><ul>'+items+'</ul></div>'
    shots=[]
    for shot in p['shots']:
        if isinstance(shot,dict) and shot.get('model'):
            shots.append('<figure id="%s" style="scroll-margin-top:6rem">%s<figcaption>%s</figcaption></figure>'
                         %(escape(shot['id'],quote=True),foe_preview(shot),escape(shot['caption'])))
            continue
        if isinstance(shot,dict) and shot.get('video'):
            video=escape(shot['video'],quote=True)
            poster=escape(shot['poster'],quote=True)
            ident=escape(shot['id'],quote=True)
            label=escape(shot['alt'],quote=True)
            if shot.get('loop_preview'):
                shots.append('<figure id="%s" style="scroll-margin-top:6rem"><video data-preview-loop controls playsinline muted loop preload="none" style="display:block;width:100%%;height:auto;aspect-ratio:8/5;object-fit:contain;background:#000" width="%d" height="%d" poster="%s" aria-label="%s">'
                             '<source src="%s" type="video/mp4"/><p><a href="%s">Otevřít animovanou ukázku</a></p></video><figcaption>%s</figcaption></figure>'
                             %(ident,shot['width'],shot['height'],poster,label,video,video,escape(shot['caption'])))
                continue
            shots.append('<figure id="%s" style="scroll-margin-top:6rem"><video controls playsinline preload="none" style="display:block;width:100%%;height:auto" width="%d" height="%d" poster="%s" aria-label="%s">'
                         '<source src="%s" type="video/mp4"/><p><a href="%s">Otevřít video Vaelith</a></p></video><figcaption>%s</figcaption></figure>'
                         %(ident,shot['width'],shot['height'],poster,label,video,video,escape(shot['caption'])))
            continue
        src,alt,cap,w,h=shot
        src=escape(src,quote=True)
        shots.append('<figure><a href="%s" aria-label="%s"><img src="%s" alt="%s" width="%d" height="%d" loading="lazy" decoding="async"></a><figcaption>%s</figcaption></figure>'
                     %(src,escape('Zvětšit ukázku: '+alt,quote=True),src,escape(alt,quote=True),w,h,escape(cap)))
    link=''
    if p.get('story_note'):
        link='<p class="project-showcase-intro">'+escape(p['story_note'])+'</p>'
    if p.get('link'):
        href,label=p['link']
        link+='<a class="project-showcase-link" href="'+escape(href,quote=True)+'">'+escape(label)+' <span aria-hidden="true">→</span></a>'
    current=p.get('now')
    heading=('Co už funguje <em class="text-neon-gradient">a co chystáme</em>' if current
             else '<em class="text-neon-gradient">Co dolaďujeme</em>')
    groups=('<div class="project-status-grid">'+group('V současné verzi',current)+group('V plánu',p['next'])+'</div>'
            if current else '<div class="project-status-grid project-status-grid--single">'+group('Právě ve vývoji',p['next'])+'</div>')
    return ('<section id="stav-projektu" class="project-showcase relative z-10 mx-auto max-w-7xl px-6" aria-labelledby="stav-projektu-title">'
            '<p class="project-showcase-status">'+escape(p['label'])+'</p>'
            '<h2 id="stav-projektu-title">'+heading+'</h2>'
            '<p class="project-showcase-intro">'+escape(p['intro'])+'</p>'
            ''+groups+''
            '<h3 class="project-showcase-gallery-title">Přímo z projektu</h3><div class="project-showcase-gallery">'+''.join(shots)+'</div>'+link+'</section>')



def product_promo(p):
    title=escape(p['title'])
    path=escape(p['video'],quote=True)
    poster=escape(p['poster'],quote=True)
    return ('<section id="video-ukazka" class="product-promo relative z-10 mx-auto max-w-7xl px-6" aria-labelledby="product-promo-title">'
            '<div class="product-promo-inner"><div class="product-promo-copy">'
            '<p class="product-promo-kicker">// UKÁZKA Z APLIKACE · '+escape(p['duration'])+'</p>'
            '<h2 id="product-promo-title">'+title+'</h2>'
            '<p>'+escape(p['intro'])+'</p><p class="product-promo-caption">Titulky jsou součástí videa. Přehrávání spustíte sami.</p>'
            '<a class="product-promo-direct" href="'+path+'">Otevřít video samostatně <span aria-hidden="true">→</span></a>'
            '</div><div class="product-promo-media"><video controls playsinline preload="none" width="1280" height="720" poster="'+poster+'" aria-label="'+escape(p['title']+' – video',quote=True)+'">'
            '<source src="'+path+'" type="video/mp4"/><p>Prohlížeč video nepřehraje. <a href="'+path+'">Otevřít MP4</a>.</p>'
            '</video></div></div></section>')


def render_minobuddy(head,page):
    """Dedicated public project overview, not the private creative application."""
    groups=[]
    for group in page.get('screens',[]):
        cards=[]
        for shot in group['shots']:
            src=escape(shot['src'],quote=True)
            label=escape(shot['label'])
            alt=escape(shot['alt'],quote=True)
            width,height=int(shot['width']),int(shot['height'])
            cards.append(f'<figure class="mino-shot"><a href="{src}" aria-label="Otevřít snímek: {label}">'
                         f'<img src="{src}" alt="{alt}" loading="lazy" decoding="async" width="{width}" height="{height}"></a>'
                         f'<figcaption>{label}</figcaption></figure>')
        ident='mino-ukazka-'+group['id']
        groups.append('<section class="mino-shots" aria-labelledby="'+ident+'"><h3 id="'+ident+'">'+escape(group['title'])+
                      '</h3><div class="mino-shot-grid">'+''.join(cards)+'</div></section>')
    cover=next(group for group in page['screens'] if group['id']=='komunita')['shots'][0]
    hero=template('minobuddy-project',intro=escape(page['intro']),sample_note=escape(page['sample_note']),
                  screens=''.join(groups),hero_src=escape(cover['src'],quote=True),hero_alt=escape(cover['alt'],quote=True),
                  hero_width=str(int(cover['width'])),hero_height=str(int(cover['height'])))
    head=head.replace('</head>','<link rel="stylesheet" href="/assets/minobuddy-project.css?v=5"/></head>')
    out=head+'<body class="mino-site"><div class="min-h-screen bg-background"><div id="site-interactions"></div>'+template('header')+hero+template('foot')
    dest=ROOT/'minobuddy'/'index.html'
    dest.parent.mkdir(exist_ok=True)
    assert '{{' not in out
    dest.write_text(out,'utf-8')


def render(slug,page):
    title=page['title']+' — MORFIAI' if slug else 'MORFIAI — české projekty pro 3D tvorbu, AI a hry'
    head=template('head')
    if slug:
        # The GLB character preview belongs to the homepage only.
        for tag in ('<link rel="stylesheet" href="assets/dragon-viewer.css?v=6"/>',
                    '<link rel="stylesheet" href="assets/laya-controls.css?v=11"/>',
                    '<script type="module" src="assets/dragon-viewer.js?v=52"></script>',
                    '<link rel="stylesheet" href="assets/dragon-loading.css?v=1"/>'):
            assert tag in head, tag
            head=head.replace(tag,'')
    head=re.sub(r'<title>.*?</title>','<title>'+escape(title)+'</title>',head)
    for attr,key,value in [('name','description',page['description']),('property','og:title',title),('property','og:description',page['description']),('name','twitter:title',title),('name','twitter:description',page['description'])]:
        head=re.sub(r'(<meta\s+'+attr+'="'+re.escape(key)+r'"\s+content=")[^"]*',lambda m:m[1]+escape(value,quote=True),head)
    canonical='https://morfiai.eu/'+(slug+'/' if slug else '')
    seo='<link rel="canonical" href="'+canonical+'"/><meta property="og:url" content="'+canonical+'"/><meta property="og:site_name" content="MORFIAI"/>'
    if not slug:
        seo+='<link rel="icon" type="image/png" sizes="192x192" href="/favicon.png"/>'
        org_id=canonical+'#morfiai'
        website={"@context":"https://schema.org","@type":"WebSite","name":"MORFIAI","alternateName":page["alternate_names"],"url":canonical,"inLanguage":"cs","publisher":{"@id":org_id}}
        organization={"@context":"https://schema.org","@type":"Organization","@id":org_id,"name":"MORFIAI","alternateName":page["alternate_names"],"url":canonical,
                      "logo":{"@type":"ImageObject","url":canonical+"favicon.png","width":192,"height":192}}
        for entry in (website,organization):
            seo+='<script type="application/ld+json">'+json.dumps(entry,ensure_ascii=False,separators=(',',':'))+'</script>'
        seo+='<meta name="google-site-verification" content="pFOgoUUxXpVIQScUc7Yyd4X-kJipDjxIxF2wGQvLwmE"/>'
    head=head.replace('</head>',seo+'</head>')
    if slug=='minobuddy':
        render_minobuddy(head,page)
        return
    promo=''
    if page.get('promo'):
        head=head.replace('</head>','<link rel="stylesheet" href="assets/product-promo.css?v=1"/></head>')
        promo=product_promo(page['promo'])
    hero=template('hero')
    hero=hero.replace('<section ',f'<section data-title-line1="{escape(page["lines"][0],quote=True)}" data-title-line2="{escape(page["lines"][1],quote=True)}" ',1)
    hero=hero.replace('system.init(nexverse)','system.init('+('morfiai' if not slug else slug)+')')
    hero=re.sub(r'<p class="mt-8 max-w-md text-lg text-muted-foreground">.*?</p>','<p class="mt-8 max-w-md text-lg text-muted-foreground">'+escape(page['description'])+'</p>',hero,flags=re.S)
    hero=hero.replace('href="#kontakt"', 'href="#funkce"').replace('Začít tvořit',page['cta'])
    hero=hero.replace('href="#engine"','href="/engine/"' if not slug else 'href="/'+slug+'/#kontakt"').replace('Ukázka enginu','Asset Engine' if not slug else 'Kontakt')
    hero=hero.replace('href="#funkce"','href="/'+(slug+'/' if slug else '')+'#funkce"')
    for old,new in zip(['12×','rychlejší produkce','40k+','vygenerovaných assetů','60 fps','realtime náhled'],page['stats']):hero=hero.replace(old,escape(new))
    # Sample mesh caption is a real visual demo, not a product benchmark.
    hero=hero.replace('MESH: dragon_v3.fbx','UKÁZKA: neonový drak').replace('polys 48 210 · rig ✓ · anim 24','animovaná ukázka · 3D náhled')
    features=template('features',eyebrow=page['eyebrow'],heading=page['heading'],cards=cards(page['cards']))
    if page.get('card_groups'):
        grouped=[]
        for i,(label,numbers) in enumerate(page['card_groups'],1):
            ident=f'kronika-karty-{i}'
            grouped.append(f'<section class="chronicle-card-group" aria-labelledby="{ident}"><h3 id="{ident}">{escape(label)}</h3>'
                           '<div data-orb="cards" class="grid gap-8 md:grid-cols-2 lg:grid-cols-3">'
                           +cards([page['cards'][n-1] for n in numbers])+'</div></section>')
        features,n=re.subn(r'<div data-orb="cards"[^>]*>.*?</div></section>\s*$',lambda _:''.join(grouped)+'</section>',features,flags=re.S)
        assert n==1, 'Story cards template changed'
    split=template('split',eyebrow=page['split'][0],heading=page['split'][1],text=escape(page['split'][2]),workflow=escape('\n'.join(page['workflow'])))
    live=''
    if page.get('live'):
        head=head.replace('</head>','<link rel="stylesheet" href="assets/laya-live.css?v=flyover-1"/><script type="module" src="assets/laya-live.js?v='+('flyover-1' if page['live']['status_url'] else 'training-pause-1')+'"></script></head>')
        live=live_preview(page['live'])
        if slug == 'laya':
            if page.get('training_notice') and not page['live']['status_url']:
                hero, count = re.subn(r'<p class="mb-6 font-mono[^"]*">.*?</p>', lambda _: '<p id="stav-treninku" class="mb-6 max-w-md border-l-2 border-neon-pink pl-3 font-mono text-sm text-neon-pink">'+escape(page['training_notice'])+'</p>', hero, count=1)
                assert count == 1
            head=re.sub(r'<link[^>]*href="assets/hero-(?:CWIhvXXv[.]png|video[.]css[^"]*)"[^>]*>', '', head)
            head=head.replace('https://morfiai.eu/assets/hero-CWIhvXXv.png','https://morfiai.eu'+page['live']['poster'])
            marker='<div class="relative min-h-[60vh] overflow-hidden">'
            assert hero.count(marker)==1 and hero.endswith('</section>')
            hero=hero.split(marker,1)[0]+'<div id="zivy-svet" class="laya-live laya-live-hero">'+live_card(page['live'])+'<button type="button" class="laya-offline-button" data-offline-pause hidden>Přehrát záznam</button></div></section>'
    dl=''
    if page.get('downloads'):
        head=head.replace('</head>','<link rel="stylesheet" href="assets/downloads.css?v=1"/></head>')
        dl=downloads(page['downloads'])
    pres=''
    if page.get('presentation'):
        head=head.replace('</head>','<link rel="stylesheet" href="assets/engine-presentation.css?v=2"/></head>')
        pres=presentation(page['presentation'])
    showcase=''
    if page.get('showcase'):
        head=head.replace('</head>','<link rel="stylesheet" href="assets/project-showcase.css?v=1"/></head>')
        showcase=project_showcase(page['showcase'])
    article=''
    if slug == 'laya':
        head=head.replace('</head>','<link rel="stylesheet" href="assets/quick-decision.css?v=1"/><script type="module" src="/assets/laya-motion.js?v=1"></script><link rel="stylesheet" href="/assets/laya-foes-3d.css?v=1"/><script type="module" src="/assets/laya-foes-3d.js?v=1"></script></head>')
        all_pages=json.loads((ROOT/'src/content.json').read_text('utf-8'))
        showcase=showcase.replace('<h3 class="project-showcase-gallery-title">',laya_decision_box(all_pages['blog']['laya_decision'])+'<h3 class="project-showcase-gallery-title">',1)
    if page.get('article'):
        head=head.replace('</head>','<link rel="stylesheet" href="assets/article-story.css?v=4"/><script type="module" src="assets/article-story.js?v=3"></script><script type="module" src="assets/article-scenes.js?v=13"></script><link rel="stylesheet" href="assets/quick-decision.css?v=1"/></head>')
        parts=[]
        section=0
        for i,item in enumerate(page['article']):
            tag,text,*extra=item
            if tag=='laya-decision':
                parts.append(laya_decision_box(page['laya_decision']))
                continue
            if tag=='ad':
                paragraphs=''.join('<p>'+escape(line)+'</p>' for line in extra[0])
                parts.append('<aside class="article-ad" aria-label="Vymyšlená reklama">'
                             '<span class="article-ad-label">Vymyšlená reklama z kroniky</span>'
                             '<h3>'+escape(text)+'</h3>'+paragraphs+'</aside>')
                continue
            scene=extra[0] if extra else None
            scene_attr=' data-scene="%s"'%scene if scene else ''
            delay=(i%4)*70
            reveal='transition-all duration-700 ease-out translate-y-8 opacity-0' if tag in ('h2','h3') else 'transition-all duration-700 ease-out opacity-0'
            style=' style="transition-delay:%dms"'%delay
            if tag=='h2':
                section+=1
                heading='<span class="article-num" aria-hidden="true">// %02d</span>'%section+escape(text)
                parts.append('<h2 id="pribeh-%d" data-chapter="%s" data-orb="bounce" data-orb-color="var(--neon-cyan)" class="%s"%s%s>%s</h2>'%(section,escape(text,quote=True),reveal,style,scene_attr,heading))
            elif tag=='h3':
                parts.append('<h3 class="%s"%s%s>%s</h3>'%(reveal,style,scene_attr,escape(text)))
            else:
                # The closing signature types itself out through the shared typed-title effect.
                typed=' data-typed-title="%s"'%escape(text,quote=True) if text.startswith('MORFIAI –') else ''
                parts.append('<p class="text-lg text-foreground/85 %s"%s%s%s>%s</p>'%(reveal,typed,style,scene_attr,inline(text)))
            if scene:
                parts.append(scene_figure(scene))
        intro=('<p class="article-eyebrow transition-all duration-700 ease-out opacity-0" style="transition-delay:0ms">// příběh morfiai</p>'
               '<h2 class="article-title transition-all duration-700 ease-out translate-y-8 opacity-0" data-orb="drop" data-orb-color="var(--neon-pink)" style="transition-delay:70ms">Každý nápad je začátek nového světa…</h2>'
               '<div class="article-rule transition-all duration-700 ease-out opacity-0" style="transition-delay:140ms" aria-hidden="true"></div>')
        if page.get('article_groups'):
            split_chapters=re.split(r'(?=<h2 id="pribeh-[0-9]+")',''.join(parts))
            toc=[]; blocks=[]; pos=0
            chapter_names=[text for tag,text,*_ in page['article'] if tag=='h2']
            assert len(split_chapters)==len(chapter_names)+1
            included=[]
            for g in page['article_groups']:
                key='kronika-'+g['id']
                label=escape(g['title'])
                links=[]; body=[]
                for cid in g['chapters']:
                    included.append(cid)
                    pos+=1
                    chapter=re.sub(r'(class="article-num" aria-hidden="true">// )[0-9]+',lambda a:a[1]+f'{pos:02}',split_chapters[cid],count=1)
                    body.append(chapter)
                    links.append(f'<li><a href="/blog/#pribeh-{cid}">{escape(chapter_names[cid-1])}</a></li>')
                toc.append(f'<div><a class="chronicle-toc-title" href="/blog/#{key}">{label}</a><ul>'+''.join(links)+'</ul></div>')
                blocks.append(f'<section class="chronicle-chapter-group" aria-labelledby="{key}"><h2 class="chronicle-group-label" id="{key}">{label}</h2>'
                              +''.join(body)+'</section>')
            assert sorted(included)==list(range(1,len(chapter_names)+1)), included
            navigation=('<nav class="chronicle-toc" aria-label="Obsah kroniky">'+''.join(toc)+'</nav>'
                        if page.get('article_toc',True) else '')
            parts=[split_chapters[0],navigation,*blocks]
        article='<section id="pribeh" class="site-article relative z-10 mx-auto max-w-3xl px-6 py-28">'+intro+(rating_scene() if page.get('rating_scene') else '')+''.join(parts)+'</section>'
    contact=template('contact',heading=page.get('contact_heading','Máte nápad? <em class="text-neon-gradient">Ozvěte se.</em>'),text=escape(page.get('contact_text','Zajímá vás některý z projektů nebo spolupráce? Napište nám.')))
    out=head+'<body><div class="min-h-screen bg-background"><div id="site-interactions"></div>'+template('header')+hero+'<div class="h-px bg-neon-gradient"></div>'+promo+features+dl+live+pres+showcase+split+article+contact+template('foot')
    # Content must remain available if JS is disabled. Reveal animation is progressive.
    out=out.replace('</head>','<noscript><style>.opacity-0{opacity:1!important}.translate-y-8{transform:none!important}</style></noscript></head>')
    path=ROOT/slug/'index.html' if slug else ROOT/'index.html'
    path.parent.mkdir(exist_ok=True)
    path.write_text(integrate_czech_content(slug,out),'utf-8')
    assert '{{' not in out, f'Unresolved template token: {slug}'

if __name__=='__main__':
    pages=json.loads((ROOT/'src/content.json').read_text('utf-8'))
    for slug,page in pages.items():render(slug,page)
    build_english()
    print('Built '+', '.join('/'+slug for slug in pages)+' using shared deployed components.')
