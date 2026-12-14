"""Generate the German and Polish editions from their own text and shared layouts."""
from pathlib import Path
from html import escape
import json,re

ROOT=Path(__file__).resolve().parents[1]
LANGS={'cs':'Čeština','en':'English','de':'Deutsch','pl':'Polski'}
LABELS={'cs':'CZ','en':'EN','de':'DE','pl':'PL'}
MENU_LABEL={'cs':'Jazyk','en':'Language','de':'Sprache','pl':'Język'}
ORIGIN='https://morfiai.eu'

def dest(lang,slug):
    base='' if lang=='cs' else '/'+lang
    return base+'/'+(slug+'/' if slug else '')

def menu(lang,slug):
    options=''.join(
        (f'<span lang="{k}" aria-current="true"><b>{LABELS[k]}</b> {name}</span>' if k==lang
         else f'<a lang="{k}" hreflang="{k}" href="{dest(k,slug)}"><b>{LABELS[k]}</b> {name}</a>')
        for k,name in LANGS.items())
    return (f'<details class="locale-selector" data-morfiai-locales><summary class="locale-toggle" '
            f'aria-label="{MENU_LABEL[lang]}: {LANGS[lang]}">{LABELS[lang]} <span aria-hidden="true">⌄</span></summary>'
            f'<div class="locale-options">{options}</div></details>')

def decorate(lang,slug,src):
    if 'data-morfiai-locales' in src:
        src=re.sub(r'<details class="locale-selector" data-morfiai-locales>.*?</details>',lambda m:menu(lang,slug),src,count=1)
    else:
        rx=r'<a class="locale-toggle(?: locale-toggle-cs)?" href="[^"]+" lang="(?:cs|en)" hreflang="(?:cs|en)" aria-label="[^"]+">(?:CZ|EN)</a>'
        src,n=re.subn(rx,lambda m:menu(lang,slug),src,count=1)
        if n!=1:
            raise ValueError(f'No language switch found for {lang}/{slug}')
    src=re.sub(r'<link rel="alternate" hreflang="(?:cs|en|de|pl|x-default)" href="https://morfiai\.eu/[^"]*"/>','',src)
    alt=''.join(f'<link rel="alternate" hreflang="{l}" href="{ORIGIN}{dest(l if l!="x-default" else "cs",slug)}"/>'
                for l in (*LANGS,'x-default'))
    src=src.replace('<link rel="stylesheet" href="/assets/locale-menu.css"/>','')
    return src.replace('</head>',alt+'<link rel="stylesheet" href="/assets/locale-menu.css"/></head>',1)


def translated_page(slug,lang,source,data):
    name,_,__,asset,cards=source
    ui=data['ui'][lang]
    heading,description,translated=data['entries'][slug][0 if lang=='de' else 1]
    result=[]
    assert len(cards)==len(translated),(lang,slug)
    for i,((old_title,_,*link),item) in enumerate(zip(cards,translated)):
        label,body=(ui['cards'][i],item) if not slug else item
        result.append([label,body,*link])
    return [ui['names'].get(slug,name),heading,description,asset,result]

def translate_chrome(src,slug,lang,ui):
    src=src.replace('<html lang="en">',f'<html lang="{lang}">')
    src=src.replace('https://morfiai.eu/en'+('/'+slug+'/' if slug else '/'),
                    ORIGIN+dest(lang,slug),1)
    src=src.replace('href="/en/',f'href="/{lang}/').replace('· English</p>',f'· {ui["lang"]}</p>')
    pairs=[
        ('MORFIAI · 3D creation, games and AI','MORFIAI · 3D-Kreation, Spiele und KI' if lang=='de' else 'MORFIAI · Tworzenie 3D, gry i AI'),
        ('MORFIAI English homepage',ui['brand']),('aria-label="Projects"',f'aria-label="{ui["projects"]}"'),
        ('>Skip to content<',f'>{ui["skip"]}<'),('>Explore projects<',f'>{ui["home"]}<'),
        ('>Explore this project<',f'>{ui["project"]}<'),('>Explore <',f'>{ui["explore"]} <'),
        ('Open Czech page <',ui['original']+' <'),('open Czech page"',ui['originalLabel']+'"'),
        (' – explore"',f' – {ui["explore"].lower()}"'),
        ('English project overview. Where an original demo, download or full article is available only in Czech, the link says so.',ui['note']),
        ('>Get in touch<',f'>{ui["contact"]}<'),('Questions about a project or interested in working together?',ui['question']),
        ('Contact MORFIAI <',ui['contactLink']+' <'),
        ('Recorded flyover of Laya World',ui['flyoverAria']),('Open the recorded flyover',ui['flyoverLink']),
        ('Recorded flyover',ui['flyover']),('A tour from the actual game. This video is not a live feed.',ui['flyoverDescription'])
    ]
    for old,new in pairs:
        src=src.replace(old,new)
    for i,label in enumerate(('NexVerse','Command Center','MILO','Laya World','MinoBuddy','3D prints','Chronicle')):
        src=src.replace(f'>{label}</a>',f'>{ui["nav"][i]}</a>',1)
    return src

def build_locales(render,pages):
    data=json.loads((ROOT/'src/locales.json').read_text('utf8'))
    for slug,page in pages.items():
        p=ROOT/slug/'index.html'
        updated=decorate('cs',slug,p.read_text('utf8'))
        p.write_text(updated,'utf8')
        for lang in ('en','de','pl'):
            folder=ROOT/lang/slug
            folder.mkdir(parents=True,exist_ok=True)
            out=render(slug,page if lang=='en' else translated_page(slug,lang,page,data))
            if lang!='en':out=translate_chrome(out,slug,lang,data['ui'][lang])
            (folder/'index.html').write_text(decorate(lang,slug,out),'utf8')
    path=ROOT/'sitemap.xml'
    xml=path.read_text('utf8')
    locations=''.join(f'  <url><loc>{ORIGIN}{dest(lang,slug)}</loc></url>\n'
                      for lang in ('de','pl') for slug in pages if f'<loc>{ORIGIN}{dest(lang,slug)}</loc>' not in xml)
    if locations:path.write_text(xml.replace('</urlset>',locations+'</urlset>'),'utf8')
