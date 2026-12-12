from pathlib import Path
import unittest, json, importlib.util
from html.parser import HTMLParser
from urllib.parse import urlsplit
ROOT=Path(__file__).resolve().parents[1]
class Doc(HTMLParser):
    def __init__(self,text):
        super().__init__();self.tags=[];self.feed(text)
    def handle_starttag(self,tag,attrs):self.tags.append((tag,dict(attrs)))
class ChronicleTests(unittest.TestCase):
    def setUp(self):
        self.blog=(ROOT/'blog/index.html').read_text('utf-8')
        self.milo=(ROOT/'milo/index.html').read_text('utf-8')
    def test_story_groups_and_legacy_links(self):
        tags=Doc(self.blog).tags
        ids=[a['id'] for _,a in tags if 'id' in a]
        self.assertEqual(len(ids),len(set(ids)))
        order=[a['id'] for t,a in tags if t=='h2' and a.get('id','').startswith('pribeh-')]
        self.assertEqual(order,[f'pribeh-{i}' for i in [1,2,3,4,5,6,7,10,11,13,12,8,9,14]])
        for i in range(1,15):self.assertIn(f'href="/blog/#pribeh-{i}"',self.blog)
        for group in ('zacatky','zakulisi','co-dal'):self.assertIn(f'id="kronika-{group}"',self.blog)
    def test_correct_stories_and_clear_satire(self):
        sonnet=self.blog.split('id="pribeh-13"',1)[1].split('id="pribeh-12"',1)[0]
        milo=self.blog.split('id="pribeh-12"',1)[1].split('id="pribeh-8"',1)[0]
        for snippet in ('koukala do skály','Celoobrazovkové upozornění se neukázalo','ztlumila zvuk celého počítače','ukončit vlastní upozornění','Až potom'):
            self.assertIn(snippet,sonnet)
        for snippet in ('ChatGPT pořád držel myš','Přijímáme sázky','Asi taky chtěl hrát DOOMa','/command-center/'):
            self.assertIn(snippet,milo)
        self.assertNotIn('class="article-ad"',milo)
        self.assertIn('href="/blog/#pribeh-12"',self.milo)
        self.assertNotIn('chatgpt.com/c/',self.blog)
        self.assertNotIn('chatgpt.com/c/',self.milo)
    def test_rating_satire_and_three_new_scenes(self):
        tags=Doc(self.blog).tags
        lead=next(i for i,(_,a) in enumerate(tags) if a.get('id')=='motivacni-oddeleni')
        start=next(i for i,(_,a) in enumerate(tags) if a.get('id')=='pribeh-1')
        self.assertLess(lead,start)
        self.assertEqual([a.get('data-chronicle-star') for t,a in tags if t=='button' and 'data-chronicle-star' in a],list('12345'))
        self.assertIn('nic se neodesílá',self.blog)
        for cid,scene in ((11,'layakolo'),(13,'sonnet'),(12,'milokosik')):
            heading=next(i for i,(_,a) in enumerate(tags) if a.get('id')==f'pribeh-{cid}')
            self.assertEqual(tags[heading+2][1].get('data-scene'),scene)
        self.assertNotIn('motivacni-oddeleni',self.milo)
    def test_article_local_links(self):
        for path,raw in [('blog/index.html',self.blog),('milo/index.html',self.milo)]:
            for tag,a in Doc(raw).tags:
                for at in ('href','src'):
                    value=a.get(at,'')
                    u=urlsplit(value)
                    if not value or u.scheme or value.startswith('//'):continue
                    f=ROOT/u.path.lstrip('/') if u.path else ROOT/path
                    if f.is_dir():f/='index.html'
                    self.assertTrue(f.is_file(),value)
                    if u.fragment:self.assertIn(u.fragment,[a.get('id') for _,a in Doc(f.read_text('utf-8')).tags],value)
    def test_article_and_milo_rebuild(self):
        spec=importlib.util.spec_from_file_location('build',ROOT/'scripts/build.py')
        build=importlib.util.module_from_spec(spec);spec.loader.exec_module(build)
        pages=json.loads((ROOT/'src/content.json').read_text('utf-8'))
        # Redirect render output into a temporary copy so running tests never rewrites live pages.
        from unittest.mock import patch
        from tempfile import TemporaryDirectory
        with TemporaryDirectory() as tmp:
            out=Path(tmp)
            for slug,expected in [('blog',self.blog),('milo',self.milo)]:
                def local_template(name,**kw):
                    value=(ROOT/'templates'/f'{name}.html').read_text('utf-8')
                    for key,text in kw.items():value=value.replace('{{'+key+'}}',str(text))
                    return value
                with patch.object(build,'template',side_effect=local_template), patch.object(build,'ROOT',out):
                    build.render(slug,pages[slug])
                self.assertEqual((out/slug/'index.html').read_text('utf-8'),expected)
if __name__=='__main__':unittest.main()

