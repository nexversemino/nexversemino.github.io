from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit
from xml.etree import ElementTree
import json,re,sys,unittest

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
from build_english import render
from build_locales import LANGS, ORIGIN, decorate, dest, translate_chrome, translated_page

class Doc(HTMLParser):
    def __init__(self,src):
        super().__init__()
        self.tags=[]
        self.feed(src)

    def handle_starttag(self,tag,attrs):
        self.tags.append((tag,dict(attrs)))

class LocaleTests(unittest.TestCase):
    def setUp(self):
        self.pages=json.loads((ROOT/'src/english.json').read_text('utf8'))
        self.data=json.loads((ROOT/'src/locales.json').read_text('utf8'))

    def test_paired_pages_and_reproducibility(self):
        urls=set(e.text for e in ElementTree.parse(ROOT/'sitemap.xml').iter()
                 if e.tag.endswith('}loc'))
        for slug,page in self.pages.items():
            for lang in LANGS:
                path=ROOT/dest(lang,slug).lstrip('/')/'index.html'
                s=path.read_text('utf8')
                d=Doc(s)
                self.assertIn(('html',{'lang':lang}),d.tags)
                self.assertEqual(len([a for t,a in d.tags if t=='details' and 'data-morfiai-locales' in a]),1,(slug,lang))
                self.assertEqual(decorate(lang,slug,s),s)
                for other in LANGS:
                    route=dest(other,slug)
                    self.assertIn(('link',{'rel':'alternate','hreflang':other,'href':ORIGIN+route}),d.tags)
                    if other!=lang:
                        self.assertTrue(any(t=='a' and a.get('href')==route and a.get('hreflang')==other for t,a in d.tags))
                if lang=='cs':continue
                draft=render(slug,page if lang=='en' else translated_page(slug,lang,page,self.data))
                if lang!='en':draft=translate_chrome(draft,slug,lang,self.data['ui'][lang])
                self.assertEqual(s,decorate(lang,slug,draft))
                self.assertIn(('link',{'rel':'canonical','href':ORIGIN+dest(lang,slug)}),d.tags)
                self.assertIn(ORIGIN+dest(lang,slug),urls)

    def test_locale_media_and_links(self):
        for slug in self.pages:
            for lang in ('en','de','pl'):
                file=ROOT/dest(lang,slug).lstrip('/')/'index.html'
                d=Doc(file.read_text('utf8'))
                self.assertEqual(1,sum(t=='h1' for t,_ in d.tags))
                for tag,a in d.tags:
                    for attr in ('src','href','poster'):
                        value=a.get(attr)
                        if not value:continue
                        u=urlsplit(value)
                        if u.scheme or value.startswith('//'):continue
                        resolved=ROOT/u.path.lstrip('/') if u.path else file
                        if resolved.is_dir():resolved/='index.html'
                        self.assertTrue(resolved.is_file(),(slug,lang,value))
                        if u.fragment:
                            self.assertRegex(resolved.read_text('utf8'),r'id=["\']'+re.escape(u.fragment)+r'["\']')
                        if tag=='a' and u.path and not u.path.startswith(('/en/','/de/','/pl/','/svet/media/')):
                            self.assertEqual(a.get('hreflang'),'cs',(slug,lang,value))
