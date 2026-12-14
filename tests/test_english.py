from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit
import json
import re
import sys
import unittest
from xml.etree import ElementTree

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
from build_english import integrate_czech_content, render, route

class Doc(HTMLParser):
    def __init__(self,src):
        super().__init__()
        self.tags=[]
        self.feed(src)

    def handle_starttag(self,tag,attrs):
        self.tags.append((tag,dict(attrs)))

class EnglishTests(unittest.TestCase):
    def setUp(self):
        self.pages=json.loads((ROOT/'src/english.json').read_text('utf8'))

    def test_paired_pages_and_reproducible_english(self):
        urls=set(e.text for e in ElementTree.parse(ROOT/'sitemap.xml').iter()
                 if e.tag.endswith('}loc'))
        for slug,page in self.pages.items():
            cs=ROOT/slug/'index.html'
            en=ROOT/'en'/slug/'index.html'
            for path,lang,other in ((cs,'cs','en'),(en,'en','cs')):
                s=path.read_text('utf8')
                d=Doc(s)
                a=[a for t,a in d.tags if t=='a' and 'locale-toggle' in a.get('class','').split()]
                self.assertEqual(len(a),1,(path,a))
                self.assertEqual(a[0]['hreflang'],other)
                otherpath=('/en' if other=='en' else '')+route(slug)
                self.assertEqual(a[0]['href'],otherpath)
                self.assertIn(('html',{'lang':lang}),d.tags)
                self.assertIn(('link',{'rel':'alternate','hreflang':other,'href':'https://morfiai.eu'+otherpath}),d.tags)
            self.assertEqual(en.read_text('utf8'),render(slug,page))
            self.assertEqual(cs.read_text('utf8'),integrate_czech_content(slug,cs.read_text('utf8')))
            self.assertIn('https://morfiai.eu/en'+route(slug),urls)

    def test_english_media_and_links(self):
        for slug in self.pages:
            file=ROOT/'en'/slug/'index.html'
            d=Doc(file.read_text('utf8'))
            self.assertEqual(1,sum(t=='h1' for t,_ in d.tags))
            for tag,a in d.tags:
                for attr in ('src','href','poster'):
                    value=a.get(attr)
                    if not value:continue
                    u=urlsplit(value)
                    if u.scheme or value.startswith('//'):continue
                    dest=ROOT/u.path.lstrip('/') if u.path else file
                    if dest.is_dir():dest/='index.html'
                    self.assertTrue(dest.is_file(),(slug,value))
                    if u.fragment:
                        self.assertRegex(dest.read_text('utf8'),r'id=["\']'+re.escape(u.fragment)+r'["\']')
                    if tag=='a' and u.path and not u.path.startswith(('/en/','/svet/media/')):
                        self.assertEqual(a.get('hreflang'),'cs',(slug,value))
